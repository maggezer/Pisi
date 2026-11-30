// The service of "Başka bir Pisi projesini bu projeye ekle" (docs/project-merge-plan.md
// PB2). It reads both project folders into the snapshots project-merge-core.js plans
// from, and applies the plan to the open project in one atomic mutation (BV2).
//
// - The source folder is only read: no lock, journal, history or sync state is
//   written there (BV1). A symbolic link or junction in it stops the merge.
// - The preview (inspect) and the apply plan from the same snapshots. Its
//   fingerprint covers what the plan reads; when the source or the open project
//   changed after the preview, apply stops and returns the new preview (BV3).
// - Inside the mutation every path the plan creates is checked to be free and
//   every file it rewrites to be as the preview read it; then the diaries that
//   change get a "before-project-merge" version in the note history (§3.4),
//   folders, copies and documents are written, and the stores last through their
//   own writers. Writes are marked as Pisi's own (the watcher does not reload).
// - `onProgress(done, total)` follows the writes; a fault hook cuts the apply at
//   any write or right before the commit (tests).

import crypto from 'node:crypto';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { modules } from '../module-registry.js';
import { getPisiFileExt } from '../../shared/document-naming.mjs';
import { isPisiMergeSkippedPath, PISI_MERGE_STORE_PATHS, planPisiProjectMerge } from './project-merge-core.js';
import * as storageLayer from './storage.js';
import { snapshotPisiNodeVersionBounded } from './version-history-core.js';

export const PISI_MERGE_MAX_ENTRIES = 200000;
// Room kept free on the disk besides what the merge adds (the journal and the stores' backups).
const PISI_MERGE_SPACE_MARGIN_BYTES = 64 * 1024 * 1024;
const READ_BATCH = 32;
const SAMPLE_LIMIT = 20;
const CASE_INSENSITIVE = process.platform === 'win32' || process.platform === 'darwin';
// Folders whose content the plan never needs: not walked (the store files of .pisi are read by name).
const UNWALKED_FOLDERS = new Set(['.git', 'node_modules']);
const UNWALKED_ROOT_FOLDERS = new Set(['.pisi', '.pisi-sync']);

let pisiMergeFaultHook = null;

/** Test hook: `hook(operation, index)` runs before each write and once more (`{ op: 'commit' }`) before the commit; a throw cuts the apply there. */
export function setPisiProjectMergeFaultHook(hook) {
    pisiMergeFaultHook = typeof hook === 'function' ? hook : null;
}

function mergeError(code, message, extra = {}) {
    return Object.assign(new Error(message), { code, ...extra });
}

/** An absolute path of `relative` ('/'-separated) that stays inside `root`. */
function resolveInside(root, relative) {
    const absolute = path.resolve(root, ...String(relative).split('/'));
    const back = path.relative(root, absolute);
    if (!back || back.startsWith('..') || path.isAbsolute(back)) throw mergeError('PATH_UNSAFE', `Proje dışı yol: ${relative}`);
    return absolute;
}

function isProcessAlive(pid) {
    const shared = modules['main.electronIpc']?.isProcessAlive;
    if (shared) return shared(pid);
    try {
        process.kill(pid, 0);
        return true;
    } catch (error) {
        return error?.code === 'EPERM';
    }
}

/** Whether `.pisi.lock` belongs to another Pisi process that is still running. */
async function isLockedByOther(root) {
    try {
        const lock = JSON.parse(await fsPromises.readFile(path.join(root, '.pisi.lock'), 'utf8'));
        const pid = Number(lock?.pid);
        return Number.isInteger(pid) && pid > 0 && pid !== process.pid && isProcessAlive(pid);
    } catch {
        return false;
    }
}

/** Whether `.pisi/mutations` holds a journal that is not committed: only Pisi's recovery may finish it, and it writes. */
async function hasPendingMutations(root) {
    let names;
    try {
        names = await fsPromises.readdir(path.join(root, '.pisi', 'mutations'), { withFileTypes: true });
    } catch {
        return false;
    }
    for (const entry of names) {
        if (!entry.isDirectory() || !entry.name.startsWith('mut_')) continue;
        try {
            const manifest = JSON.parse(await fsPromises.readFile(path.join(root, '.pisi', 'mutations', entry.name, 'manifest.json'), 'utf8'));
            if (manifest?.phase !== 'committed') return true;
        } catch {
            return true;
        }
    }
    return false;
}

/**
 * What the planner reads from one folder (project-merge-core.js): every entry with
 * its size and time, the text of every note, map and store, and the journal and
 * lock state. `role` 'source' also lists symbolic links; for the open project
 * ('target') a link only takes its name, and the history is listed one level deep.
 */
export async function readPisiProjectMergeSnapshot(folder, { role = 'source' } = {}) {
    const root = await fsPromises.realpath(path.resolve(String(folder || '')));
    if (!(await fsPromises.stat(root)).isDirectory()) throw mergeError('NOT_A_DIRECTORY', 'Seçilen yol bir klasör değil.');
    const entries = [];
    const symlinks = [];
    const unreadable = [];
    let truncated = false;

    const walk = async (relative, depth) => {
        let dirents;
        try {
            dirents = await fsPromises.readdir(relative ? resolveInside(root, relative) : root, { withFileTypes: true });
        } catch (error) {
            if (!relative) throw error;
            unreadable.push(relative);
            return;
        }
        dirents.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
        for (const dirent of dirents) {
            if (entries.length >= PISI_MERGE_MAX_ENTRIES) {
                truncated = true;
                return;
            }
            const child = relative ? `${relative}/${dirent.name}` : dirent.name;
            const name = dirent.name.toLowerCase();
            if (dirent.isSymbolicLink()) {
                if (role === 'source' && !isPisiMergeSkippedPath(child)) symlinks.push(child);
                else entries.push({ path: child, kind: 'file', size: 0, mtimeMs: 0 });
                continue;
            }
            if (dirent.isDirectory()) {
                entries.push({ path: child, kind: 'dir', size: 0, mtimeMs: 0 });
                if (UNWALKED_FOLDERS.has(name) || (!relative && UNWALKED_ROOT_FOLDERS.has(name))) continue;
                // The open project's note history: only its folders' names matter (ids are unique, BV5).
                if (role === 'target' && child.split('/')[0] === '.pisi-history' && depth >= 1) continue;
                await walk(child, depth + 1);
                continue;
            }
            if (!dirent.isFile()) continue;
            try {
                const stat = await fsPromises.lstat(resolveInside(root, child));
                entries.push({ path: child, kind: 'file', size: stat.size, mtimeMs: Math.floor(stat.mtimeMs) });
            } catch {
                unreadable.push(child);
            }
        }
    };
    await walk('', 0);

    const textPaths = entries.filter((entry) => entry.kind === 'file' && getPisiFileExt(entry.path)).map((entry) => entry.path);
    for (const storePath of Object.values(PISI_MERGE_STORE_PATHS)) {
        if (!storePath.startsWith('.pisi/')) continue;
        try {
            const stat = await fsPromises.lstat(resolveInside(root, storePath));
            if (!stat.isFile()) continue;
            entries.push({ path: storePath, kind: 'file', size: stat.size, mtimeMs: Math.floor(stat.mtimeMs) });
        } catch {
            continue;
        }
    }
    for (const entry of entries) if (Object.values(PISI_MERGE_STORE_PATHS).includes(entry.path) && entry.kind === 'file') textPaths.push(entry.path);
    const texts = {};
    for (let offset = 0; offset < textPaths.length; offset += READ_BATCH) {
        const batch = textPaths.slice(offset, offset + READ_BATCH);
        const read = await Promise.all(batch.map((relative) => fsPromises.readFile(resolveInside(root, relative), 'utf8').catch(() => null)));
        // A store that cannot be read stays in as text no JSON reader takes: the planner stops (BV4).
        batch.forEach((relative, index) => {
            if (read[index] !== null) texts[relative] = read[index];
            else if (Object.values(PISI_MERGE_STORE_PATHS).includes(relative)) texts[relative] = '\u0000';
        });
    }
    return {
        root,
        name: path.basename(root),
        entries,
        texts,
        symlinks,
        unreadable,
        truncated,
        pendingMutations: await hasPendingMutations(root),
        lockedByOther: role === 'source' ? await isLockedByOther(root) : false
    };
}

/** What the preview was made from: a change to any of it after the preview stops the apply (BV3). */
function fingerprintPisiMerge(source, target, options) {
    const hash = crypto.createHash('sha256');
    const add = (value) => hash.update(JSON.stringify(value)).update('\n');
    add([options.placement, options.folderName ?? '']);
    for (const [side, snapshot] of [
        ['source', source],
        ['target', target]
    ]) {
        add([side, snapshot.root, snapshot.pendingMutations, snapshot.lockedByOther, snapshot.symlinks, snapshot.unreadable, snapshot.truncated]);
        // In the open project only the names and the texts the plan reads matter; in the source every byte that is copied.
        for (const entry of snapshot.entries) add(side === 'source' ? [entry.path, entry.kind, entry.size, entry.mtimeMs] : [entry.path, entry.kind]);
        for (const key of Object.keys(snapshot.texts).sort()) add([key, snapshot.texts[key]]);
    }
    return hash.digest('hex');
}

function getFreeBytes(folder) {
    try {
        const stats = fs.statfsSync?.(folder);
        return stats ? Number(stats.bavail) * Number(stats.bsize) : null;
    } catch {
        return null;
    }
}

/** The service's own stopping reasons, before the planner's: links, unreadable folders, size, disk space. */
function checkPisiMergeSnapshots(source, target, plan) {
    const blockers = [];
    if (source.symlinks.length) blockers.push({ code: 'symlinks', count: source.symlinks.length, paths: source.symlinks.slice(0, SAMPLE_LIMIT) });
    for (const [project, snapshot] of [
        ['source', source],
        ['target', target]
    ]) {
        if (snapshot.unreadable.length)
            blockers.push({ code: 'folder-unreadable', project, count: snapshot.unreadable.length, paths: snapshot.unreadable.slice(0, SAMPLE_LIMIT) });
        if (snapshot.truncated) blockers.push({ code: 'too-many-entries', project, limit: PISI_MERGE_MAX_ENTRIES });
    }
    if (plan.ok) {
        // Relationships the desktop's own store would drop on write are not dropped silently (BV4).
        const planned = plan.stores.relationships?.relationships;
        if (planned) {
            const normalized = modules['main.relationshipStore']?.normalizeRelationshipCollection(planned);
            const kept = new Set((normalized?.relationships || planned).map((record) => record.id));
            const dropped = planned.filter((record) => !kept.has(record.id)).map((record) => String(record?.id || ''));
            if (dropped.length) blockers.push({ code: 'relationship-invalid', count: dropped.length, ids: dropped.slice(0, SAMPLE_LIMIT) });
        }
        const documentBytes = plan.operations
            .filter((operation) => operation.op === 'document')
            .reduce((sum, item) => sum + JSON.stringify(item.data).length, 0);
        const needed = plan.summary.bytes + documentBytes + PISI_MERGE_SPACE_MARGIN_BYTES;
        const available = getFreeBytes(target.root);
        if (available !== null && available < needed) blockers.push({ code: 'not-enough-space', needed, available });
    }
    return blockers;
}

/**
 * The preview of adding `sourceFolder` to the open project `targetFolder`
 * (docs/project-merge-plan.md §3.1): `{ canMerge, blockers, warnings, summary,
 * folder, placement, source: { folder, name }, fingerprint }`. Options:
 * `placement` 'folder' | 'root', `folderName`, `separatorTitle`.
 */
export async function inspectPisiProjectMerge(targetFolder, sourceFolder, options = {}) {
    const prepared = await preparePisiProjectMerge(targetFolder, sourceFolder, options);
    return prepared.preview;
}

async function preparePisiProjectMerge(targetFolder, sourceFolder, options = {}) {
    const placement = options.placement === 'root' ? 'root' : 'folder';
    const folderName = typeof options.folderName === 'string' ? options.folderName : '';
    let source;
    try {
        source = await readPisiProjectMergeSnapshot(sourceFolder, { role: 'source' });
    } catch (error) {
        const blockers = [{ code: 'source-missing', error: error?.message || String(error) }];
        return { preview: { canMerge: false, blockers, warnings: [], summary: null, folder: null, placement, source: null, fingerprint: null } };
    }
    const target = await readPisiProjectMergeSnapshot(targetFolder, { role: 'target' });
    const separatorTitle = typeof options.separatorTitle === 'function' ? options.separatorTitle(source.name) : options.separatorTitle;
    const plan = planPisiProjectMerge({
        source,
        target,
        options: {
            placement,
            folderName,
            separatorTitle,
            now: new Date().toISOString(),
            makeUuid: () => crypto.randomUUID(),
            caseInsensitive: CASE_INSENSITIVE
        }
    });
    const blockers = [...checkPisiMergeSnapshots(source, target, plan), ...plan.blockers];
    const preview = {
        canMerge: plan.ok && blockers.length === 0,
        blockers,
        warnings: plan.warnings,
        summary: plan.summary,
        folder: plan.folder,
        placement,
        source: { folder: source.root, name: source.name },
        fingerprint: fingerprintPisiMerge(source, target, { placement, folderName })
    };
    return { preview, plan, source, target };
}

/** Copies one source file next to its place as a temporary file and renames it in (a rename the atomic journal records). */
function copyPisiMergeFile(fromAbsolute, toAbsolute) {
    const pathSecurity = modules['main.pathSecurity'];
    const stat = fs.lstatSync(fromAbsolute);
    if (!stat.isFile()) throw mergeError('MERGE_SOURCE_CHANGED', `Kaynak dosya değişti: ${fromAbsolute}`);
    const temp = path.join(path.dirname(toAbsolute), `.${path.basename(toAbsolute)}.${process.pid}.${crypto.randomUUID()}.tmp`);
    pathSecurity.markInternalFileChange(toAbsolute, temp);
    try {
        fs.copyFileSync(fromAbsolute, temp, fs.constants.COPYFILE_EXCL);
        const descriptor = fs.openSync(temp, 'r+');
        try {
            fs.fsyncSync(descriptor);
        } finally {
            fs.closeSync(descriptor);
        }
        pathSecurity.renamePathInternal(temp, toAbsolute);
    } catch (error) {
        fs.rmSync(temp, { force: true });
        throw error;
    }
}

/**
 * The text of a file of the open project, or null when there is none. Asked with
 * existsSync first: in the app the storage bridge (storage-project-fs-bridge.js)
 * answers a missing file with STORAGE_NOT_FOUND, not ENOENT.
 */
function readTextOrNull(absolute) {
    if (!fs.existsSync(absolute)) return null;
    return fs.readFileSync(absolute, 'utf8');
}

/** Every path the plan creates is still free and every file it rewrites is as the preview read it. */
function verifyPisiMergeTarget(plan, target) {
    const changed = (relative) => mergeError('MERGE_TARGET_CHANGED', `Proje önizlemeden sonra değişti: ${relative}`);
    for (const operation of plan.operations) {
        if (operation.op === 'copy' && fs.existsSync(resolveInside(target.root, operation.to))) throw changed(operation.to);
        if (operation.op !== 'document') continue;
        const current = readTextOrNull(resolveInside(target.root, operation.path));
        if (operation.existing ? current !== target.texts[operation.path] : current !== null) throw changed(operation.path);
    }
    for (const [key, data] of Object.entries(plan.stores)) {
        if (!data) continue;
        const relative = PISI_MERGE_STORE_PATHS[key];
        if (readTextOrNull(resolveInside(target.root, relative)) !== (Object.hasOwn(target.texts, relative) ? target.texts[relative] : null))
            throw changed(relative);
    }
}

/** The list `key` of a store's text (the planner has read it already). */
function readStoreList(text, key) {
    try {
        const list = JSON.parse(String(text ?? ''))?.[key];
        return Array.isArray(list) ? list : [];
    } catch {
        return [];
    }
}

function writePisiMergeStores(projectRoot, stores, now) {
    const written = [];
    if (stores.tasks) {
        const taskStore = modules['main.taskStore'];
        const state = taskStore.readPisiTaskStoreState(projectRoot, { fresh: true });
        if (state.readOnly) throw mergeError('TASK_STORE_READ_ONLY', state.error || 'Görev deposu okunamadı.');
        taskStore.writePisiTaskStore(projectRoot, state, stores.tasks.tasks, { now: new Date(now) });
        written.push('tasks');
    }
    if (stores.relationships) {
        const result = modules['main.relationshipStore'].writePisiRelationshipStore(projectRoot, stores.relationships.relationships);
        if (!result.ok) throw mergeError('RELATIONSHIP_STORE_WRITE_FAILED', result.error || 'İlişkiler yazılamadı.');
        written.push('relationships');
    }
    if (stores.properties) {
        const contract = modules['main.propertySchemaStore'].propertySchemaContract;
        const storage = storageLayer.getPisiProjectStorage(projectRoot);
        const data = {
            version: contract.PISI_PROPERTY_SCHEMA_VERSION,
            definitions: stores.properties.definitions.map((item) => contract.normalizePropertyDefinition(item)).filter(Boolean),
            conflicts: Array.isArray(stores.properties.conflicts) ? stores.properties.conflicts : [],
            updatedAt: now
        };
        const ensured = storage.ensureDirectory('.pisi', { hidden: true });
        if (!ensured.ok) throw mergeError('PROPERTY_SCHEMA_WRITE_FAILED', ensured.error || 'Özellik klasörü oluşturulamadı.');
        const result = storage.writeJson(PISI_MERGE_STORE_PATHS.properties, data, { backup: true, newline: false, hiddenParent: true });
        if (!result.ok) throw mergeError('PROPERTY_SCHEMA_WRITE_FAILED', result.error || 'Özellikler yazılamadı.');
        written.push('properties');
    }
    for (const key of ['views', 'templates']) {
        if (!stores[key]) continue;
        modules['main.filesystemCore'].writeFileAtomic(resolveInside(projectRoot, PISI_MERGE_STORE_PATHS[key]), JSON.stringify(stores[key], null, 2));
        written.push(key);
    }
    return written;
}

/** The plan written into the open project; runs inside the atomic mutation. */
function writePisiMergePlan({ plan, source, target, onProgress }) {
    verifyPisiMergeTarget(plan, target);
    const now = new Date().toISOString();
    const filesystemCore = modules['main.filesystemCore'];
    const storeCount = Object.values(plan.stores).filter(Boolean).length;
    const total = plan.operations.length + storeCount;
    let done = 0;
    const step = () => {
        done += 1;
        onProgress?.(done, total);
    };

    // The diaries that change keep their state before the merge in the note history (§3.4).
    const updated = [];
    for (const operation of plan.operations) {
        if (operation.op !== 'document' || !operation.existing) continue;
        const absolute = resolveInside(target.root, operation.path);
        if (getPisiFileExt(absolute) === '.node') {
            const snapshot = snapshotPisiNodeVersionBounded(absolute, 'before-project-merge', { projectFolder: target.root });
            if (!snapshot?.ok) throw mergeError('MERGE_HISTORY_FAILED', snapshot?.error || 'Not geçmişi yazılamadı.');
        }
        updated.push(absolute);
    }

    const pathSecurity = modules['main.pathSecurity'];
    for (const [index, operation] of plan.operations.entries()) {
        pisiMergeFaultHook?.(operation, index);
        if (operation.op === 'mkdir') {
            const absolute = resolveInside(target.root, operation.path);
            pathSecurity.markInternalFileChange(absolute);
            fs.mkdirSync(absolute, { recursive: true });
        } else if (operation.op === 'copy') {
            copyPisiMergeFile(resolveInside(source.root, operation.from), resolveInside(target.root, operation.to));
        } else if (operation.op === 'document') {
            filesystemCore.writePisiDocument(resolveInside(target.root, operation.path), operation.data);
        } else {
            throw mergeError('MERGE_PLAN_INVALID', `Bilinmeyen işlem: ${operation.op}`);
        }
        step();
    }

    pisiMergeFaultHook?.({ op: 'stores' }, plan.operations.length);
    const stores = writePisiMergeStores(target.root, plan.stores, now);
    for (let index = 0; index < storeCount; index += 1) step();

    if (plan.stores.tasks) {
        // The renderer's task store learns the added tasks once the mutation is committed.
        const before = new Set(readStoreList(target.texts[PISI_MERGE_STORE_PATHS.tasks], 'tasks').map((task) => task?.id));
        modules['main.taskService']?.emitPisiTasksChanged(target.root, {
            source: 'merge',
            changed: plan.stores.tasks.tasks.filter((task) => !before.has(task?.id))
        });
    }
    pisiMergeFaultHook?.({ op: 'commit' }, total);
    return {
        ok: true,
        folder: plan.folder ? resolveInside(target.root, plan.folder) : null,
        summary: plan.summary,
        warnings: plan.warnings,
        stores,
        updatedPaths: updated
    };
}

/**
 * Adds `sourceFolder` to the open project `targetFolder` as the preview with
 * `fingerprint` showed it. Options: `placement`, `folderName`, `separatorTitle`
 * (as for the preview), `backup()` (an async backup taken first; a failed one
 * stops the merge) and `onProgress(done, total)`.
 * Returns `{ ok: true, folder, summary, warnings, stores, updatedPaths }`, or
 * `{ ok: false, code, error, preview? }` with nothing written.
 */
export async function applyPisiProjectMerge(targetFolder, sourceFolder, options = {}) {
    const prepared = await preparePisiProjectMerge(targetFolder, sourceFolder, options);
    const { preview } = prepared;
    if (!preview.canMerge) return { ok: false, code: 'MERGE_BLOCKED', error: 'Proje eklenemez.', preview };
    if (!options.fingerprint || options.fingerprint !== preview.fingerprint) {
        return { ok: false, code: 'MERGE_PREVIEW_STALE', error: 'Önizlemeden sonra projelerden biri değişti.', preview };
    }
    if (typeof options.backup === 'function') {
        const backup = await options.backup();
        if (!backup?.ok) return { ok: false, code: 'MERGE_BACKUP_FAILED', error: backup?.error || 'Yedek alınamadı.', backup };
    }
    const atomic = modules['main.atomicMutation'];
    try {
        return await atomic.runPisiAtomicMutation(prepared.target.root, 'project.merge.apply.v1', () =>
            writePisiMergePlan({ plan: prepared.plan, source: prepared.source, target: prepared.target, onProgress: options.onProgress })
        );
    } catch (error) {
        return { ok: false, code: error?.code || 'MERGE_FAILED', error: error?.message || String(error) };
    }
}
