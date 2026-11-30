// Pure rules of adding another Pisi project to the open one (docs/project-merge-plan.md
// PB1). Nothing here touches the disk: project-merge.js (PB2) reads both projects
// into snapshots, asks this module for a plan and applies the plan in one atomic
// mutation; the preview shows the same plan's report (BV3).
//
// A snapshot is what the caller read from one project folder:
//   {
//     root: '/abs/folder',            // only compared, never opened
//     name: 'Folder name',
//     entries: [{ path: 'a/b.node', kind: 'file' | 'dir', size }],   // project-relative, '/'-separated
//     texts: { [path]: string },      // every .node and .map, and the stores that exist
//     pendingMutations: false,        // an unfinished .pisi/mutations journal
//     lockedByOther: false            // .pisi.lock held by another live Pisi
//   }
// The plan:
//   {
//     ok, blockers: [{ code, … }], warnings: [{ code, … }], summary, folder,
//     operations: [{ op: 'mkdir', path } | { op: 'copy', from, to, size } | { op: 'document', path, data, existing }],
//     stores: { tasks, relationships, properties, views, templates }   // data to write, or null when unchanged
//   }
// Operations are in the order they are applied: a folder before what it holds.
// `copy` takes the bytes of a source file as they are; `document` writes a note or
// map whose content changed (a merged diary, a rewritten path or id).

import {
    getPisiFileExt,
    getPisiPhysicalFileName,
    getPisiSidecarName,
    getPisiVisibleTitleFromBaseName,
    isPisiManagedSidecarFolder,
    sanitizePisiBaseName
} from '../../shared/document-naming.mjs';
import { getPisiDiaryDateFromFileName } from '../../shared/diary-rules.mjs';
import { formatPisiBlockId } from '../../shared/ids.mjs';
import { getNotePlainText } from '../../shared/note-blocks.mjs';
import { getPisiSyncRelationshipSemanticKey, isPisiSyncHierarchyRelationship } from '../../shared/sync-merge-authority.mjs';
import { getPisiTaskDays, listPisiDiaryTaskIds, replacePisiDiaryTaskSection } from '../../shared/task-diary.mjs';
import { readPisiTask } from '../../shared/task-model.mjs';
import { normalizePropertyNameKey } from './property-schema-core.js';

export const PISI_MERGE_STORE_PATHS = Object.freeze({
    tasks: '.pisi/tasks.json',
    relationships: '.pisi/relationships.json',
    properties: '.pisi/properties.json',
    views: '.pisi-views.json',
    templates: '.pisi-templates.json'
});
const DIARY_FOLDER = 'diary';
const DIARY_MARKER = 'diary/.pisi-diary';
const HISTORY_FOLDER = '.pisi-history';
// Files of the system or of a Pisi write that never finished; they are not the user's content.
const SKIPPED_NAMES = new Set(['.ds_store', 'thumbs.db', 'desktop.ini', '.pisi.lock']);
// Folders no Pisi surface reads (Project Integrity and sync leave them out too), wherever they are.
const SKIPPED_FOLDERS = new Set(['.git', 'node_modules']);
// Temporary files of an atomic write or an Office lock file (shared/sync-paths.mjs leaves them out too).
const SKIPPED_FILE_PATTERNS = Object.freeze([/\.tmp$/i, /^~\$/]);
const SIDECAR_ID = /__((?:node|map)_[A-Za-z0-9_-]{1,96})$/;
const NODE_LINK_ID = /(\bdata-pisi-node-id=")(node_[A-Za-z0-9_-]+)(")/g;
const PATH_MARKERS = /\bdata-pisi-(?:block-ref|diary-node-path)=/;
const SAMPLE_LIMIT = 20;
// What a diary holds besides text: media and blocks that are not plain text.
const NON_TEXT_CONTENT = /<(?:img|canvas|svg|table|iframe|video|audio)\b|data-pisi-block-type="(?!paragraph"|heading[1-5]"|bullet"|number")/;

const lower = (value) => String(value).toLowerCase();
const parentOf = (filePath) => (filePath.includes('/') ? filePath.slice(0, filePath.lastIndexOf('/')) : '');
const baseOf = (filePath) => filePath.slice(filePath.lastIndexOf('/') + 1);
const join = (folder, name) => (folder ? `${folder}/${name}` : name);
const clone = (value) => JSON.parse(JSON.stringify(value));
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

/** A project-relative path in one form: '/'-separated, no leading './' or '/', no empty or '.' parts. */
export function normalizePisiMergePath(value) {
    const parts = String(value ?? '')
        .replace(/\\/g, '/')
        .split('/')
        .filter((part) => part && part !== '.');
    if (parts.includes('..')) return '';
    return parts.join('/');
}

function normalizeRoot(value, caseInsensitive) {
    const root = String(value ?? '')
        .replace(/\\/g, '/')
        .replace(/\/+$/, '');
    return caseInsensitive ? root.toLowerCase() : root;
}

/** Whether a diary's blocks hold nothing: no text and nothing but text blocks (an empty line is `<div><br></div>`). */
function isEmptyBody(html) {
    return !getNotePlainText(html).trim() && !NON_TEXT_CONTENT.test(html);
}

/** Whether `inner` is `outer` or inside it (absolute folders, '/' or '\' separated). */
function isSameOrInside(inner, outer) {
    return inner === outer || inner.startsWith(`${outer}/`);
}

function parseJson(text) {
    try {
        return { ok: true, data: JSON.parse(String(text)) };
    } catch {
        return { ok: false, data: null };
    }
}

/** A store of `snapshot`: its data, the default when the file is missing, or null when it cannot be read. */
function readStore(snapshot, key, listKey, fallback) {
    const storePath = PISI_MERGE_STORE_PATHS[key];
    if (!Object.hasOwn(snapshot.texts, storePath)) return { exists: false, data: fallback() };
    const parsed = parseJson(snapshot.texts[storePath]);
    if (!parsed.ok || !parsed.data || typeof parsed.data !== 'object' || Array.isArray(parsed.data)) return null;
    if (parsed.data[listKey] !== undefined && !Array.isArray(parsed.data[listKey])) return null;
    return { exists: true, data: { ...parsed.data, [listKey]: Array.isArray(parsed.data[listKey]) ? parsed.data[listKey] : [] } };
}

const STORE_SHAPES = Object.freeze({
    tasks: { list: 'tasks', fallback: () => ({ version: 2, updatedAt: null, tasks: [] }) },
    relationships: { list: 'relationships', fallback: () => ({ version: 1, relationships: [] }) },
    properties: { list: 'definitions', fallback: () => ({ version: 1, definitions: [], conflicts: [], updatedAt: null }) },
    views: { list: 'views', fallback: () => ({ version: 1, views: [] }) },
    templates: { list: 'templates', fallback: () => ({ version: 1, templates: [] }) }
});

/** Every .node and .map of a snapshot that can be read: path → { data, id, type, title }. */
function readDocuments(snapshot) {
    const documents = new Map();
    const unreadable = [];
    for (const entry of snapshot.entries) {
        if (entry.kind !== 'file' || !getPisiFileExt(entry.path)) continue;
        const parsed = Object.hasOwn(snapshot.texts, entry.path) ? parseJson(snapshot.texts[entry.path]) : { ok: false };
        const pisi = parsed.ok ? parsed.data?.pisi : null;
        if (!pisi || typeof pisi.id !== 'string' || !/^(?:node|map)_[A-Za-z0-9_-]+$/.test(pisi.id)) {
            unreadable.push(entry.path);
            continue;
        }
        documents.set(entry.path, { data: parsed.data, id: pisi.id, type: pisi.type, title: String(pisi.title || '') });
    }
    return { documents, unreadable };
}

/** Whether a source path is left out of the merge: the stores, history and journals, and what is not the user's content. */
export function isPisiMergeSkippedPath(filePath) {
    const parts = String(filePath).split('/');
    const first = parts[0];
    const name = lower(parts[parts.length - 1]);
    if (first === '.pisi' || first === '.pisi-sync' || first === HISTORY_FOLDER) return true;
    if (filePath === PISI_MERGE_STORE_PATHS.views || filePath === PISI_MERGE_STORE_PATHS.templates) return true;
    if (parts.some((part) => SKIPPED_FOLDERS.has(lower(part)))) return true;
    if (SKIPPED_NAMES.has(name) || name.endsWith('.pisi-backup') || name.startsWith('.pisi-delete-') || name.startsWith('.pisi-transaction-')) return true;
    return SKIPPED_FILE_PATTERNS.some((pattern) => pattern.test(name));
}

function isPisiProject(snapshot) {
    return snapshot.entries.some(
        (entry) => entry.path === '.pisi' || entry.path === DIARY_MARKER || (entry.kind === 'file' && Boolean(getPisiFileExt(entry.path)))
    );
}

/** `Name (2).ext`, `Name (3).ext`, … for a plain file or folder name that is taken. */
function numberedName(name, attempt, isFolder) {
    if (isFolder) return `${name} (${attempt})`;
    const dot = name.lastIndexOf('.');
    return dot > 0 ? `${name.slice(0, dot)} (${attempt})${name.slice(dot)}` : `${name} (${attempt})`;
}

function chooseFolderName(snapshot, options, taken) {
    const wanted = String(options.folderName ?? '').trim();
    const name = sanitizePisiBaseName(wanted || snapshot.name || 'Eklenen proje');
    const invalid = name.startsWith('.') || lower(name) === DIARY_FOLDER || isPisiManagedSidecarFolder(name);
    if (invalid) return { error: true, name };
    let candidate = name;
    for (let attempt = 2; taken.has(lower(candidate)); attempt += 1) candidate = numberedName(name, attempt, true);
    return { error: false, name: candidate };
}

/**
 * Where every source file and folder goes. Notes and maps keep their title: a
 * taken name becomes `Title__<id>.ext` (the app's own rule); a plain file
 * `name (2).ext`; a user folder of the same name is shared. Diaries are not
 * placed here.
 */
function placeEntries({ entries, sourceDocuments, base, targetKinds, taken }) {
    const folders = new Map([['', base]]);
    const placed = [];
    for (const entry of entries) {
        const parent = folders.get(parentOf(entry.path));
        if (parent === undefined) continue;
        const name = baseOf(entry.path);
        if (entry.kind === 'dir') {
            let candidate = join(parent, name);
            const existing = targetKinds.get(lower(candidate));
            if (existing === 'dir' && !isPisiManagedSidecarFolder(name)) {
                folders.set(entry.path, candidate);
                continue;
            }
            for (let attempt = 2; taken.has(lower(candidate)); attempt += 1) candidate = join(parent, numberedName(name, attempt, true));
            taken.add(lower(candidate));
            folders.set(entry.path, candidate);
            placed.push({ entry, to: candidate });
            continue;
        }
        let candidate = join(parent, name);
        const document = sourceDocuments.get(entry.path);
        const ext = getPisiFileExt(name);
        for (let attempt = 1; taken.has(lower(candidate)); attempt += 1) {
            candidate =
                document && ext
                    ? join(parent, getPisiPhysicalFileName(getPisiVisibleTitleFromBaseName(name.slice(0, -ext.length), document.id), ext, document.id, attempt))
                    : join(parent, numberedName(name, attempt + 1, false));
        }
        taken.add(lower(candidate));
        placed.push({ entry, to: candidate });
    }
    return placed;
}

/** The ids two projects share: documents, tasks and relationships. */
function findIdCollisions(sourceDocuments, targetDocuments, sourceTasks, targetTasks, sourceRelationships, targetRelationships) {
    const shared = [];
    const targetIds = new Set([...targetDocuments.values()].map((document) => document.id));
    for (const document of sourceDocuments.values()) if (targetIds.has(document.id)) shared.push(document.id);
    const targetTaskIds = new Set(targetTasks.map((task) => task?.id));
    for (const task of sourceTasks) if (task?.id && targetTaskIds.has(task.id)) shared.push(task.id);
    const targetEdgeIds = new Set(targetRelationships.map((relationship) => relationship?.id));
    for (const relationship of sourceRelationships) if (relationship?.id && targetEdgeIds.has(relationship.id)) shared.push(relationship.id);
    return [...new Set(shared)];
}

/** Property definitions of the source added to the target; a name the target uses for another property gets `(source)`. */
function mergeProperties(targetSchema, sourceSchema, sourceName, blockers) {
    const definitions = [...targetSchema.definitions];
    const byId = new Map(definitions.map((definition) => [definition?.id, definition]));
    const names = new Set(definitions.map((definition) => normalizePropertyNameKey(definition?.name || '')));
    const renamed = new Map();
    let added = 0;
    for (const definition of sourceSchema.definitions) {
        if (!definition?.id) continue;
        const existing = byId.get(definition.id);
        if (existing) {
            if (existing.type !== definition.type) blockers.push({ code: 'property-conflict', id: definition.id, name: definition.name });
            continue;
        }
        let name = String(definition.name || '');
        if (names.has(normalizePropertyNameKey(name))) {
            const wanted = `${name} (${sourceName})`;
            name = wanted;
            for (let attempt = 2; names.has(normalizePropertyNameKey(name)); attempt += 1) name = `${wanted} (${attempt})`;
            renamed.set(definition.id, name);
        }
        names.add(normalizePropertyNameKey(name));
        const copy = { ...definition, name };
        definitions.push(copy);
        byId.set(copy.id, copy);
        added += 1;
    }
    return { definitions, renamed, added };
}

/** Records of two id lists (views, templates): an identical record once; a different one with the same id gets a new id. */
function mergeById(targetList, sourceList, makeId) {
    const list = [...targetList];
    const byId = new Map(list.map((item) => [item?.id, item]));
    let added = 0;
    for (const item of sourceList) {
        if (!item?.id) continue;
        const existing = byId.get(item.id);
        if (existing && JSON.stringify(existing) === JSON.stringify(item)) continue;
        const copy = existing ? { ...item, id: makeId(item.id) } : { ...item };
        list.push(copy);
        byId.set(copy.id, copy);
        added += 1;
    }
    return { list, added };
}

/** The relationships of the source joined to the target's under the desktop's graph rules; the ones that break them are reported. */
function mergeRelationships(targetRecords, sourceRecords, remapId, blockers) {
    const keys = new Map();
    const parents = new Map();
    const admit = (record) => {
        const key = getPisiSyncRelationshipSemanticKey(record);
        if (key && !keys.has(key)) keys.set(key, record.id);
        if (isPisiSyncHierarchyRelationship(record) && !parents.has(record.targetId)) parents.set(record.targetId, record.sourceId);
    };
    const createsCycle = (parentId, childId) => {
        const seen = new Set();
        for (let current = parentId; current && !seen.has(current); current = parents.get(current)) {
            if (current === childId) return true;
            seen.add(current);
        }
        return false;
    };
    for (const record of targetRecords) admit(record);
    const added = [];
    for (const original of sourceRecords) {
        const record = { ...original, sourceId: remapId(original?.sourceId), targetId: remapId(original?.targetId) };
        const key = getPisiSyncRelationshipSemanticKey(record);
        let violation = '';
        if (key && keys.has(key)) violation = 'semantic-duplicate';
        else if (isPisiSyncHierarchyRelationship(record)) {
            const parent = parents.get(record.targetId);
            if (parent && parent !== record.sourceId) violation = 'second-parent';
            else if (!parent && createsCycle(record.sourceId, record.targetId)) violation = 'hierarchy-cycle';
        }
        if (violation) {
            blockers.push({ code: 'relationship-conflict', id: record.id, violation });
            continue;
        }
        admit(record);
        added.push(record);
    }
    return [...targetRecords, ...added];
}

/** A note's or map's data with the merged diaries' ids, the moved paths and the renamed properties; null when nothing changes. */
function rewriteDocument(data, { remapId, remapPath, renamedProperties }) {
    const copy = clone(data);
    let changed = false;
    if (typeof copy.content === 'string') {
        const content = copy.content.replace(NODE_LINK_ID, (match, open, id, close) => `${open}${remapId(id)}${close}`);
        if (content !== copy.content) {
            copy.content = content;
            changed = true;
        }
    }
    if (copy.properties && typeof copy.properties === 'object') {
        for (const [id, property] of Object.entries(copy.properties)) {
            if (!property || typeof property !== 'object') continue;
            if (renamedProperties.has(id) && property.name !== renamedProperties.get(id)) {
                property.name = renamedProperties.get(id);
                changed = true;
            }
            if (property.type === 'relation' && Array.isArray(property.value)) {
                // A value names a note by its path or by its id (renderer resolvePisiRelationDocuments): both follow the merge.
                const value = property.value.map((item) => remapPath(item) ?? (typeof item === 'string' ? remapId(item) : item));
                if (value.some((item, index) => item !== property.value[index])) {
                    property.value = value;
                    changed = true;
                }
            }
        }
    }
    const map = copy.map;
    if (map && typeof map === 'object') {
        for (const node of Array.isArray(map.nodes) ? map.nodes : []) {
            if (node?.id && remapId(node.id) !== node.id) {
                node.id = remapId(node.id);
                changed = true;
            }
        }
        for (const reference of Array.isArray(map.references) ? map.references : []) {
            if (!reference || typeof reference !== 'object') continue;
            const moved = remapPath(reference.path);
            if (moved !== null && moved !== reference.path) {
                reference.path = moved;
                changed = true;
            }
            if (reference.id && remapId(reference.id) !== reference.id) {
                reference.id = remapId(reference.id);
                changed = true;
            }
        }
    }
    return changed ? copy : null;
}

/**
 * The plan for adding `source` to `target` (docs/project-merge-plan.md §3).
 * `options`: `placement` 'folder' (default) or 'root'; `folderName` (else the
 * source folder's name); `separatorTitle`, the heading put between two diaries
 * of one day; `now` (ISO time); `makeUuid()`; `caseInsensitive`, true where the
 * file system folds case (Windows, macOS).
 * @param {{ source: Record<string, any>, target: Record<string, any>, options?: Record<string, any> }} input
 */
export function planPisiProjectMerge({ source, target, options = {} }) {
    const blockers = [];
    const warnings = [];
    const now = String(options.now || new Date(0).toISOString());
    const makeUuid = options.makeUuid;
    if (typeof makeUuid !== 'function') throw new TypeError('makeUuid is required');
    const caseInsensitive = options.caseInsensitive === true;
    const sourceName = String(source.name || 'Kaynak');
    const empty = () => ({ ok: false, blockers, warnings, summary: null, folder: null, operations: [], stores: {} });

    const sourceRoot = normalizeRoot(source.root, caseInsensitive);
    const targetRoot = normalizeRoot(target.root, caseInsensitive);
    if (sourceRoot && targetRoot && (isSameOrInside(sourceRoot, targetRoot) || isSameOrInside(targetRoot, sourceRoot))) {
        blockers.push({ code: sourceRoot === targetRoot ? 'same-project' : 'nested-project' });
        return empty();
    }
    if (!isPisiProject(source)) {
        blockers.push({ code: 'not-a-project' });
        return empty();
    }
    if (source.pendingMutations) blockers.push({ code: 'pending-mutations', project: 'source' });
    if (target.pendingMutations) blockers.push({ code: 'pending-mutations', project: 'target' });
    if (source.lockedByOther) blockers.push({ code: 'locked' });

    const stores = { source: {}, target: {} };
    for (const [key, shape] of Object.entries(STORE_SHAPES)) {
        for (const [side, snapshot] of [
            ['source', source],
            ['target', target]
        ]) {
            const read = readStore(snapshot, key, shape.list, shape.fallback);
            if (!read) blockers.push({ code: 'store-unreadable', project: side, path: PISI_MERGE_STORE_PATHS[key] });
            stores[side][key] = read ?? { exists: false, data: shape.fallback() };
        }
    }

    const sourceRead = readDocuments(source);
    const targetRead = readDocuments(target);
    const sourceDocuments = sourceRead.documents;
    const targetDocuments = targetRead.documents;
    if (sourceRead.unreadable.length)
        warnings.push({ code: 'source-document-unreadable', count: sourceRead.unreadable.length, paths: sourceRead.unreadable.slice(0, SAMPLE_LIMIT) });

    const sourceTasks = stores.source.tasks.data.tasks;
    const targetTasks = stores.target.tasks.data.tasks;
    const collisions = findIdCollisions(
        sourceDocuments,
        targetDocuments,
        sourceTasks,
        targetTasks,
        stores.source.relationships.data.relationships,
        stores.target.relationships.data.relationships
    );
    if (collisions.length) blockers.push({ code: 'id-collision', count: collisions.length, ids: collisions.slice(0, SAMPLE_LIMIT) });
    if (stores.source.tasks.exists && stores.source.tasks.data.version !== 2) warnings.push({ code: 'tasks-legacy-version' });
    if (blockers.length) return empty();

    // ---- Where things go ------------------------------------------------------------
    const targetKinds = new Map(target.entries.map((entry) => [lower(entry.path), entry.kind]));
    const taken = new Set(targetKinds.keys());
    const placement = options.placement === 'root' ? 'root' : 'folder';
    let folder = null;
    if (placement === 'folder') {
        const chosen = chooseFolderName(source, options, taken);
        if (chosen.error) {
            blockers.push({ code: 'folder-name-invalid', name: chosen.name });
            return empty();
        }
        folder = chosen.name;
        taken.add(lower(folder));
    }
    /** @type {Array<Record<string, any>>} */
    const operations = folder ? [{ op: 'mkdir', path: folder }] : [];

    const sourceEntries = [...source.entries].map((entry) => ({ ...entry, path: normalizePisiMergePath(entry.path) })).filter((entry) => entry.path);
    sourceEntries.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
    const byPath = new Map(sourceEntries.map((entry) => [entry.path, entry]));

    // Diaries: a day both projects have is merged into the target's diary, whose id the source diary's id becomes.
    const targetDiaries = new Map();
    for (const [docPath, document] of targetDocuments) {
        const day = parentOf(docPath) === DIARY_FOLDER ? getPisiDiaryDateFromFileName(baseOf(docPath)) : null;
        if (day) targetDiaries.set(day, { path: docPath, document });
    }
    const idMap = new Map();
    const mergedDiaries = new Map();
    const diarySidecars = new Map();
    for (const [docPath, document] of sourceDocuments) {
        const day = parentOf(docPath) === DIARY_FOLDER ? getPisiDiaryDateFromFileName(baseOf(docPath)) : null;
        if (!day || !targetDiaries.has(day)) continue;
        const into = targetDiaries.get(day);
        idMap.set(document.id, into.document.id);
        const targetSidecar = String(into.document.data.pisi.sidecar || getPisiSidecarName(into.document.title, '.node', into.document.id) || '');
        mergedDiaries.set(day, { sourcePath: docPath, source: document, into, sidecar: targetSidecar ? join(DIARY_FOLDER, targetSidecar) : null });
        diarySidecars.set(document.id, targetSidecar ? join(DIARY_FOLDER, targetSidecar) : null);
    }
    const remapId = (id) => idMap.get(id) ?? id;
    const mergedSourcePaths = new Set([...mergedDiaries.values()].map((item) => item.sourcePath));
    const mergedDiaryIds = new Set([...mergedDiaries.values()].map((item) => item.source.id));

    // Placement of everything but the stores, the history and the merged diaries.
    const sidecarOwner = (entryPath) => {
        const match = SIDECAR_ID.exec(baseOf(entryPath));
        return match ? match[1] : null;
    };
    const inMergedSidecar = (entryPath) => {
        const parts = entryPath.split('/');
        return parts[0] === DIARY_FOLDER && parts.length >= 2 && mergedDiaryIds.has(sidecarOwner(join(DIARY_FOLDER, parts[1])));
    };
    const diaryMarkerNeeded = !targetKinds.has(lower(DIARY_MARKER));
    const regular = [];
    const diaryEntries = [];
    for (const entry of sourceEntries) {
        if (isPisiMergeSkippedPath(entry.path) || mergedSourcePaths.has(entry.path) || inMergedSidecar(entry.path)) continue;
        if (entry.path === DIARY_MARKER && !diaryMarkerNeeded) continue;
        if (entry.path === DIARY_FOLDER || entry.path.startsWith(`${DIARY_FOLDER}/`)) diaryEntries.push(entry);
        else regular.push(entry);
    }
    // The diary folder keeps its place and its name; whatever is in it follows the same collision rules.
    const diaryBase = targetKinds.get(DIARY_FOLDER) === 'dir' ? DIARY_FOLDER : null;
    const placedDiary = placeEntries({
        entries: diaryEntries.filter((entry) => entry.path !== DIARY_FOLDER).map((entry) => ({ ...entry, path: entry.path.slice(DIARY_FOLDER.length + 1) })),
        sourceDocuments: new Map(
            [...sourceDocuments].filter(([docPath]) => docPath.startsWith(`${DIARY_FOLDER}/`)).map(([docPath, doc]) => [docPath.slice(6), doc])
        ),
        base: DIARY_FOLDER,
        targetKinds,
        taken
    }).map(({ entry, to }) => ({ entry: byPath.get(join(DIARY_FOLDER, entry.path)), to }));
    if (!diaryBase && diaryEntries.length) {
        taken.add(DIARY_FOLDER);
        operations.push({ op: 'mkdir', path: DIARY_FOLDER });
    }
    const placedRegular = placeEntries({ entries: regular, sourceDocuments, base: folder ?? '', targetKinds, taken });
    const placed = [...placedRegular, ...placedDiary];

    const pathMap = new Map();
    for (const { entry, to } of placed) if (entry.kind === 'file' && getPisiFileExt(entry.path)) pathMap.set(lower(entry.path), to);
    for (const item of mergedDiaries.values()) pathMap.set(lower(item.sourcePath), item.into.path);
    const sourceRootRaw = normalizeRoot(source.root, false);
    const remapPath = (value) => {
        if (typeof value !== 'string' || !value) return null;
        let relative = value.replace(/\\/g, '/');
        if (sourceRootRaw && lower(relative).startsWith(`${lower(sourceRootRaw)}/`)) relative = relative.slice(sourceRootRaw.length + 1);
        const moved = pathMap.get(lower(normalizePisiMergePath(relative)));
        return moved ?? null;
    };

    // ---- Stores -------------------------------------------------------------------------
    const propertyMerge = mergeProperties(stores.target.properties.data, stores.source.properties.data, sourceName, blockers);
    const relationships = mergeRelationships(stores.target.relationships.data.relationships, stores.source.relationships.data.relationships, remapId, blockers);
    if (blockers.length) return empty();
    const views = mergeById(stores.target.views.data.views, stores.source.views.data.views, () => `view_${makeUuid()}`);
    const templates = mergeById(stores.target.templates.data.templates, stores.source.templates.data.templates, () => `template_${makeUuid()}`);
    const mergedTasks = [...targetTasks, ...sourceTasks];
    const readTasks = mergedTasks.map((task) => readPisiTask(task)).filter(Boolean);
    const context = { remapId, remapPath, renamedProperties: propertyMerge.renamed };

    // ---- Files and documents --------------------------------------------------------------
    const finalDocuments = new Map();
    let bytes = 0;
    let files = 0;
    const counts = { notes: 0, maps: 0, diaryDaysAdded: 0, diaryDaysMerged: mergedDiaries.size, diarySectionsRewritten: 0 };
    const titles = new Set([...targetDocuments.values()].map((document) => lower(document.title)));
    const ambiguous = [];
    let pathMarkers = 0;
    for (const { entry, to } of placed) {
        if (entry.kind === 'dir') {
            operations.push({ op: 'mkdir', path: to });
            continue;
        }
        const document = sourceDocuments.get(entry.path);
        if (document) {
            const isDiary = parentOf(entry.path) === DIARY_FOLDER && getPisiDiaryDateFromFileName(baseOf(entry.path));
            if (isDiary) counts.diaryDaysAdded += 1;
            else if (document.type === 'map') counts.maps += 1;
            else counts.notes += 1;
            if (!isDiary && titles.has(lower(document.title))) ambiguous.push(document.title);
            if (PATH_MARKERS.test(String(document.data.content || ''))) pathMarkers += 1;
            const rewritten = rewriteDocument(document.data, context);
            if (rewritten || isDiary) {
                finalDocuments.set(to, { data: rewritten ?? clone(document.data), existing: false, copyOf: rewritten ? null : entry });
                continue;
            }
        }
        operations.push({ op: 'copy', from: entry.path, to, size: Number(entry.size) || 0 });
        bytes += Number(entry.size) || 0;
        files += 1;
    }

    // Merged diaries: the target's blocks, the separator, the source's blocks; the attachments go to the target's sidecar.
    for (const [day, item] of mergedDiaries) {
        const data = clone(item.into.document.data);
        const sourceData = rewriteDocument(item.source.data, context) ?? item.source.data;
        const targetBody = replacePisiDiaryTaskSection(String(data.content || ''), day, []);
        const sourceBody = replacePisiDiaryTaskSection(String(sourceData.content || ''), day, []);
        if (targetBody === null || sourceBody === null) {
            blockers.push({ code: 'diary-markup', day });
            continue;
        }
        if (PATH_MARKERS.test(sourceBody)) pathMarkers += 1;
        if (!isEmptyBody(sourceBody)) {
            const title = String(options.separatorTitle || `${sourceName} projesinden`);
            const separator = `<h2 class="pisi-editor-block" data-pisi-block-id="${formatPisiBlockId(makeUuid())}" data-pisi-block-type="heading2">${escapeHtml(title)}</h2>`;
            data.content = targetBody + separator + sourceBody;
        } else {
            data.content = targetBody;
        }
        finalDocuments.set(item.into.path, { data, existing: true, copyOf: null });
        if (!item.sidecar) continue;
        // The source diary's sidecar is the diary folder's managed folder that ends with its id.
        const sidecarPrefix = sourceEntries.find(
            (entry) => entry.kind === 'dir' && parentOf(entry.path) === DIARY_FOLDER && sidecarOwner(entry.path) === item.source.id
        )?.path;
        if (!sidecarPrefix) continue;
        if (!targetKinds.has(lower(item.sidecar))) operations.push({ op: 'mkdir', path: item.sidecar });
        for (const entry of sourceEntries) {
            if (!entry.path.startsWith(`${sidecarPrefix}/`)) continue;
            const to = join(item.sidecar, entry.path.slice(sidecarPrefix.length + 1));
            if (targetKinds.has(lower(to))) continue;
            targetKinds.set(lower(to), entry.kind);
            if (entry.kind === 'dir') operations.push({ op: 'mkdir', path: to });
            else {
                operations.push({ op: 'copy', from: entry.path, to, size: Number(entry.size) || 0 });
                bytes += Number(entry.size) || 0;
                files += 1;
            }
        }
    }
    if (blockers.length) return empty();

    // Every diary of a day the merge touches follows the rule from the merged tasks (BV6); no diary is created.
    const touchedDays = new Set([...mergedDiaries.keys()]);
    for (const task of sourceTasks) for (const day of getPisiTaskDays(readPisiTask(task))) touchedDays.add(day);
    for (const to of finalDocuments.keys()) {
        const day = parentOf(to) === DIARY_FOLDER ? getPisiDiaryDateFromFileName(baseOf(to)) : null;
        if (day) touchedDays.add(day);
    }
    const diaryAt = new Map();
    for (const [day, item] of targetDiaries) diaryAt.set(day, item.path);
    for (const to of finalDocuments.keys()) {
        const day = parentOf(to) === DIARY_FOLDER ? getPisiDiaryDateFromFileName(baseOf(to)) : null;
        if (day) diaryAt.set(day, to);
    }
    for (const day of [...touchedDays].sort()) {
        const at = diaryAt.get(day);
        if (!at) continue;
        const current = finalDocuments.get(at) ?? { data: clone(targetDiaries.get(day).document.data), existing: true, copyOf: null };
        const content = replacePisiDiaryTaskSection(String(current.data.content || ''), day, listPisiDiaryTaskIds(day, readTasks));
        if (content === null) {
            blockers.push({ code: 'diary-markup', day });
            continue;
        }
        if (content === current.data.content && !finalDocuments.has(at)) continue;
        if (content !== current.data.content) current.data.content = content;
        if (!finalDocuments.has(at)) counts.diarySectionsRewritten += 1;
        finalDocuments.set(at, current);
    }
    if (blockers.length) return empty();
    for (const [to, item] of finalDocuments) {
        // A copied diary whose bytes did not change is copied as it is.
        if (item.copyOf && JSON.stringify(item.data) === JSON.stringify(sourceDocuments.get(item.copyOf.path).data)) {
            operations.push({ op: 'copy', from: item.copyOf.path, to, size: Number(item.copyOf.size) || 0 });
            bytes += Number(item.copyOf.size) || 0;
            files += 1;
            continue;
        }
        if (item.data.pisi && typeof item.data.pisi === 'object') item.data.pisi.updatedAt = now;
        operations.push({ op: 'document', path: to, data: item.data, existing: item.existing });
    }

    // The version history of every note and map that came over as itself (not of a diary merged into another).
    const importedIds = new Set([...sourceDocuments.values()].map((document) => document.id).filter((id) => !mergedDiaryIds.has(id)));
    const historyFolders = new Set();
    for (const entry of sourceEntries) {
        const parts = entry.path.split('/');
        if (parts[0] !== HISTORY_FOLDER || parts.length < 2 || !importedIds.has(parts[1])) continue;
        if (SKIPPED_FILE_PATTERNS.some((pattern) => pattern.test(lower(parts[parts.length - 1])))) continue;
        historyFolders.add(parts[1]);
        if (entry.kind === 'dir') operations.push({ op: 'mkdir', path: entry.path });
        else {
            operations.push({ op: 'copy', from: entry.path, to: entry.path, size: Number(entry.size) || 0 });
            bytes += Number(entry.size) || 0;
            files += 1;
        }
    }
    if (historyFolders.size && !targetKinds.has(HISTORY_FOLDER)) operations.unshift({ op: 'mkdir', path: HISTORY_FOLDER });

    if (ambiguous.length) warnings.push({ code: 'ambiguous-titles', count: ambiguous.length, titles: ambiguous.slice(0, SAMPLE_LIMIT) });
    if (pathMarkers) warnings.push({ code: 'path-markers', count: pathMarkers });
    if (!sourceDocuments.size && !sourceTasks.length) warnings.push({ code: 'empty-source' });

    const changedProperties = propertyMerge.added > 0;
    const result = {
        tasks: sourceTasks.length ? { ...stores.target.tasks.data, version: 2, updatedAt: now, tasks: mergedTasks } : null,
        relationships:
            relationships.length !== stores.target.relationships.data.relationships.length ? { ...stores.target.relationships.data, relationships } : null,
        properties: changedProperties ? { ...stores.target.properties.data, definitions: propertyMerge.definitions, updatedAt: now } : null,
        views: views.added ? { ...stores.target.views.data, views: views.list } : null,
        templates: templates.added ? { ...stores.target.templates.data, templates: templates.list } : null
    };
    return {
        ok: true,
        blockers,
        warnings,
        folder,
        operations: sortOperations(operations),
        stores: result,
        summary: {
            ...counts,
            tasks: sourceTasks.length,
            relationships: relationships.length - stores.target.relationships.data.relationships.length,
            properties: propertyMerge.added,
            propertiesRenamed: propertyMerge.renamed.size,
            views: views.added,
            templates: templates.added,
            historyFolders: historyFolders.size,
            files,
            bytes
        }
    };
}

/** A folder before anything in it; otherwise the order the plan made. */
function sortOperations(operations) {
    const folders = operations.filter((operation) => operation.op === 'mkdir');
    folders.sort((a, b) => a.path.split('/').length - b.path.split('/').length || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
    const seen = new Set();
    const uniqueFolders = folders.filter((operation) => !seen.has(lower(operation.path)) && seen.add(lower(operation.path)));
    return [...uniqueFolders, ...operations.filter((operation) => operation.op !== 'mkdir')];
}
