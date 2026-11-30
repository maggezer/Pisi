// Shared set-up of the project merge tests (docs/project-merge-plan.md PB1, PB2);
// not a test file itself. It loads the main-process modules the merge and the
// desktop's Project Integrity need, in main.mjs order, with Electron stubbed, and
// makes the two projects every test merges:
// - the source is the project the desktop itself made (tests/fixtures/desktop-project),
//   in a folder named `Kaynak`;
// - the target is built with the data layer whose bytes the desktop is known to
//   accept (mobile-desktop-compat): a note with the source's title, today's diary
//   with text and a task, a note task, a relationship.

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import Module, { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { PISI_MERGE_STORE_PATHS } from '../main/functions/project-merge-core.js';
import { createNodeFsDriver } from '../mobile/src/data/drivers/node-fs-driver.mjs';
import { createProject } from '../mobile/src/data/project-repo.mjs';
import { makePisiTaskBlockHtml } from '../shared/task-blocks.mjs';

const require = createRequire(import.meta.url);
const repoRoot = path.resolve(import.meta.dirname, '..');

export const fixture = path.join(import.meta.dirname, 'fixtures', 'desktop-project');
export const NOW = new Date(2026, 10, 14, 9, 30);
export const TODAY = '2026-11-14';
export const SOURCE_NOTE = 'Proje Planı.node';
export const SOURCE_NOTE_ID = 'node_6b1f4641-ced1-4209-9f5e-bd293355a74d';
export const SOURCE_DIARY_14_ID = 'node_243c5041-0f3a-473e-b42f-6e932f713945';
export const SOURCE_MAP = 'Yol Haritası.map';

// The modules main.mjs loads, in its order, up to the domain dispatcher; then the merge's own.
const MAIN_CHAIN = [
    'path-security',
    'logger',
    'i18n',
    'filesystem-core',
    'storage',
    'atomic-mutation',
    'atomic-recovery-hardening',
    'document-store',
    'map-store',
    'project-operations',
    'relationship-store',
    'map-semantic-core',
    'map-operational-store',
    'task-store',
    'trash-store',
    'task-service',
    'structured-nodes',
    'property-schema-store',
    'property-schema-mutations',
    'project-integrity',
    'electron-ipc'
];
// main.mjs loads the storage bridge last: in the open project, fs reads and writes go through project storage.
const DOMAIN_CHAIN = ['domain-command-query', 'external-backup', 'project-merge-domain', 'storage-project-fs-bridge'];

let loaded = null;

/**
 * The main-process modules (registry `modules`), loaded once per test process.
 * `withDomain` also loads the domain dispatcher and the merge contracts.
 * The user data folder (settings) is a temporary folder: `userData`.
 */
export function loadPisiMergeMain({ withDomain = false } = {}) {
    if (!loaded) {
        const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'pisi-merge-userdata-'));
        process.on('exit', () => fs.rmSync(userData, { recursive: true, force: true }));
        const quiet = () => new Proxy(function () {}, { get: (_target, name) => (name === 'then' ? undefined : quiet()), apply: () => undefined });
        const electronStub = {
            app: new Proxy(
                {},
                {
                    get(_target, name) {
                        if (name === 'isPackaged') return false;
                        if (name === 'getPath') return () => userData;
                        if (name === 'getAppPath') return () => repoRoot;
                        if (name === 'getName') return () => 'Pisi';
                        if (name === 'getVersion') return () => '0.0.0';
                        if (name === 'getLocale') return () => 'tr';
                        if (name === 'whenReady') return () => new Promise(() => {});
                        return quiet();
                    }
                }
            ),
            BrowserWindow: class BrowserWindow {
                static getAllWindows() {
                    return [];
                }
            },
            ipcMain: quiet(),
            Menu: quiet(),
            nativeImage: quiet(),
            dialog: quiet(),
            shell: quiet(),
            net: { fetch: async () => ({ ok: false, status: 500 }) }
        };
        const originalLoad = Module._load;
        Module._load = function pisiTestElectronStub(request, parent, isMain) {
            if (request === 'electron') return electronStub;
            return originalLoad.call(this, request, parent, isMain);
        };
        try {
            for (const name of MAIN_CHAIN) require(`../main/functions/${name}.js`);
            require('../main/runtime.js');
        } finally {
            Module._load = originalLoad;
        }
        loaded = { modules: require('../main/module-registry.js').modules, userData, electronStub, domain: false };
    }
    if (withDomain && !loaded.domain) {
        const originalLoad = Module._load;
        Module._load = function pisiTestElectronStub(request, parent, isMain) {
            if (request === 'electron') return loaded.electronStub;
            return originalLoad.call(this, request, parent, isMain);
        };
        try {
            for (const name of DOMAIN_CHAIN) require(`../main/functions/${name}.js`);
        } finally {
            Module._load = originalLoad;
        }
        loaded.domain = true;
    }
    return loaded;
}

/** The findings of the desktop's own Project Integrity, as sortable keys. */
export function auditKeys(root) {
    const report = loadPisiMergeMain().modules['main.projectIntegrity'].auditPisiProjectIntegrity(root);
    return report.issues.map((issue) => [issue.code, issue.path, issue.entityId ?? ''].join(' | ')).sort();
}

export const readJson = (root, key) => JSON.parse(fs.readFileSync(path.join(root, key), 'utf8'));
export const writeJson = (root, key, value) => fs.writeFileSync(path.join(root, key), `${JSON.stringify(value, null, 2)}\n`);

export function tempFolder(t, name) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), `pisi-merge-${name}-`));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    return root;
}

/** The desktop's project, in a folder named `Kaynak`; `change(root)` alters it before the test reads it. */
export function makeSource(t, change = null) {
    const root = path.join(tempFolder(t, 'source'), 'Kaynak');
    fs.cpSync(fixture, root, { recursive: true });
    for (const folder of JSON.parse(fs.readFileSync(`${fixture}.directories.json`, 'utf8'))) fs.mkdirSync(path.join(root, folder), { recursive: true });
    // The map also shows the standalone note: a reference that holds a path.
    const map = readJson(root, SOURCE_MAP);
    map.map.references = [{ id: SOURCE_NOTE_ID, path: SOURCE_NOTE }];
    map.map.nodes.push({ id: SOURCE_NOTE_ID, x: 400, y: 80, width: 220, height: 92 });
    writeJson(root, SOURCE_MAP, map);
    change?.(root);
    return root;
}

/** Today's source diary with a line of text and an image in its sidecar: merged into the target's diary of that day. */
export function addSourceDiaryContent(root) {
    const diary = readJson(root, `diary/${TODAY}.node`);
    diary.content = `<div class="pisi-editor-block" data-pisi-block-id="blk_src-1" data-pisi-block-type="paragraph">Kaynakta bugün.</div><div class="pisi-editor-block pisi-image-block" data-pisi-block-id="blk_src-2" data-pisi-block-type="image"><img data-pisi-image-asset="image/abc.png" alt=""></div>${diary.content.replace('<div><br></div>', '')}`;
    writeJson(root, `diary/${TODAY}.node`, diary);
    fs.mkdirSync(path.join(root, 'diary', diary.pisi.sidecar, 'image'), { recursive: true });
    fs.writeFileSync(path.join(root, 'diary', diary.pisi.sidecar, 'image/abc.png'), 'png-bytes');
}

/** Another project in a folder named `Hedef`; `change(root, { note, other })` alters it at the end. */
export async function makeTarget(t, change = null) {
    const root = path.join(tempFolder(t, 'target'), 'Hedef');
    fs.mkdirSync(root);
    const project = createProject({ driver: createNodeFsDriver(root), now: () => new Date(NOW), makeUuid: () => crypto.randomUUID() });
    await project.open();
    const note = await project.notes.create({ title: 'Proje Planı', text: 'Hedefteki plan.' });
    const other = await project.notes.create({ title: 'Okuma Listesi', text: 'Kitaplar.' });
    await project.diary.setText(TODAY, 'Hedefte bugün yazılan.');
    await project.tasks.create({ title: 'Hedefin günlük görevi', dueDate: TODAY }, { diaryDate: TODAY });
    const noteTask = await project.tasks.create({ title: 'Hedefin not görevi' }, { noteId: note.id });
    await project.flush();
    // The note editor puts the task's block into the note; here it is written directly.
    const noteData = readJson(root, note.key);
    noteData.content += makePisiTaskBlockHtml({ blockId: `blk_${crypto.randomUUID()}`, taskId: noteTask.task.id });
    writeJson(root, note.key, noteData);
    writeJson(root, PISI_MERGE_STORE_PATHS.relationships, {
        version: 1,
        relationships: [
            {
                id: `edge_${crypto.randomUUID()}`,
                sourceId: note.id,
                targetId: other.id,
                type: 'co-level',
                sourceRole: 'co-level',
                targetRole: 'co-level',
                direction: 'undirected',
                createdAt: NOW.toISOString(),
                updatedAt: NOW.toISOString()
            }
        ]
    });
    await change?.(root, { note, other });
    return { root, note, other };
}

/** Every file of a folder and its bytes (base64), by project-relative path. */
export function snapshotBytes(root) {
    const files = new Map();
    const walk = (folder) => {
        for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
            const full = path.join(folder, entry.name);
            if (entry.isDirectory()) walk(full);
            else files.set(path.relative(root, full).split(path.sep).join('/'), fs.readFileSync(full).toString('base64'));
        }
    };
    walk(root);
    return files;
}

/** Every folder of a folder, by project-relative path. */
export function listFolders(root) {
    const folders = [];
    const walk = (folder) => {
        for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
            if (!entry.isDirectory()) continue;
            const full = path.join(folder, entry.name);
            folders.push(path.relative(root, full).split(path.sep).join('/'));
            walk(full);
        }
    };
    walk(root);
    return folders.sort();
}

/** Asserts two `snapshotBytes` results name the same files with the same bytes. */
export function assertSameBytes(actual, expected, message) {
    assert.deepEqual([...actual.keys()].sort(), [...expected.keys()].sort(), `${message}: dosyalar`);
    for (const [key, value] of expected) assert.equal(actual.get(key), value, `${message}: ${key}`);
}
