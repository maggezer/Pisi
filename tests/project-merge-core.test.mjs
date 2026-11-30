// The pure planner of "Başka bir Pisi projesini bu projeye ekle"
// (docs/project-merge-plan.md PB1). The source is the project the desktop
// itself made (tests/fixtures/desktop-project); the target is built with the
// data layer whose bytes the desktop is known to accept (mobile-desktop-compat).
// The plan is applied the plain way (mkdir, copy, write) and the desktop's own
// Project Integrity judges the result: it must report nothing.

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import Module, { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { PISI_MERGE_STORE_PATHS, planPisiProjectMerge } from '../main/functions/project-merge-core.js';
import { createNodeFsDriver } from '../mobile/src/data/drivers/node-fs-driver.mjs';
import { createProject } from '../mobile/src/data/project-repo.mjs';
import { makePisiTaskBlockHtml } from '../shared/task-blocks.mjs';
import { listPisiDiaryTaskIds, readPisiDiaryTaskSection } from '../shared/task-diary.mjs';
import { readPisiTask } from '../shared/task-model.mjs';

const require = createRequire(import.meta.url);
const originalLoad = Module._load;
const electronUserData = fs.mkdtempSync(path.join(os.tmpdir(), 'pisi-merge-userdata-'));
process.on('exit', () => fs.rmSync(electronUserData, { recursive: true, force: true }));
const quiet = () => new Proxy(function () {}, { get: (_target, name) => (name === 'then' ? undefined : quiet()), apply: () => undefined });
const electronStub = {
    app: new Proxy(
        {},
        {
            get(_target, name) {
                if (name === 'isPackaged') return false;
                if (name === 'getPath' || name === 'getAppPath') return () => electronUserData;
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
Module._load = function pisiTestElectronStub(request, parent, isMain) {
    if (request === 'electron') return electronStub;
    return originalLoad.call(this, request, parent, isMain);
};
// The modules main.mjs loads before Project Integrity, in its order.
for (const name of [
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
    'project-integrity'
]) {
    require(`../main/functions/${name}.js`);
}
require('../main/runtime.js');
Module._load = originalLoad;
const { modules } = require('../main/module-registry.js');
const desktopAudit = modules['main.projectIntegrity'].auditPisiProjectIntegrity;

const fixture = path.join(import.meta.dirname, 'fixtures', 'desktop-project');
const NOW = new Date(2026, 10, 14, 9, 30);
const TODAY = '2026-11-14';
const SOURCE_NOTE = 'Proje Planı.node';
const SOURCE_NOTE_ID = 'node_6b1f4641-ced1-4209-9f5e-bd293355a74d';
const SOURCE_DIARY_14_ID = 'node_243c5041-0f3a-473e-b42f-6e932f713945';
const SOURCE_MAP = 'Yol Haritası.map';

const issueKeys = (report) => report.issues.map((issue) => [issue.code, issue.path, issue.entityId ?? ''].join(' | ')).sort();
const readJson = (root, key) => JSON.parse(fs.readFileSync(path.join(root, key), 'utf8'));
const writeJson = (root, key, value) => fs.writeFileSync(path.join(root, key), `${JSON.stringify(value, null, 2)}\n`);

function tempFolder(t, name) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), `pisi-merge-${name}-`));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    return root;
}

/** The desktop's project, in a folder named `Kaynak`; `change(root)` alters it before the test reads it. */
function makeSource(t, change = null) {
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

/** Another project: a note with the source's title, today's diary with text and a task, a note task, a property. */
async function makeTarget(t, change = null) {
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

/** What project-merge.js reads from a folder: every entry, and the text of the documents and stores. */
function readSnapshot(root) {
    const entries = [];
    const texts = {};
    const walk = (folder) => {
        for (const entry of fs.readdirSync(path.join(root, folder), { withFileTypes: true })) {
            const relative = folder ? `${folder}/${entry.name}` : entry.name;
            if (entry.isDirectory()) {
                entries.push({ path: relative, kind: 'dir', size: 0 });
                walk(relative);
                continue;
            }
            entries.push({ path: relative, kind: 'file', size: fs.statSync(path.join(root, relative)).size });
            if (/\.(?:node|map)$/i.test(entry.name) || Object.values(PISI_MERGE_STORE_PATHS).includes(relative)) {
                texts[relative] = fs.readFileSync(path.join(root, relative), 'utf8');
            }
        }
    };
    walk('');
    return { root, name: path.basename(root), entries, texts, pendingMutations: false, lockedByOther: false };
}

function snapshotBytes(root) {
    const files = new Map();
    const walk = (folder) => {
        for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
            const full = path.join(folder, entry.name);
            if (entry.isDirectory()) walk(full);
            else files.set(path.relative(root, full), fs.readFileSync(full).toString('base64'));
        }
    };
    walk(root);
    return files;
}

let uuidCounter = 0;
const sequentialUuid = () => `00000000-0000-4000-8000-${String((uuidCounter += 1)).padStart(12, '0')}`;

function plan(source, target, options = {}) {
    uuidCounter = 0;
    return planPisiProjectMerge({
        source: readSnapshot(source),
        target: readSnapshot(target),
        options: { now: NOW.toISOString(), makeUuid: sequentialUuid, separatorTitle: 'Kaynak projesinden', ...options }
    });
}

/** Applies a plan the plain way: folders, byte copies, documents and stores as JSON. */
function apply(result, source, target) {
    assert.equal(result.ok, true, JSON.stringify(result.blockers));
    for (const operation of result.operations) {
        if (operation.op === 'mkdir') fs.mkdirSync(path.join(target, operation.path), { recursive: true });
        else if (operation.op === 'copy') {
            assert.equal(fs.existsSync(path.join(target, operation.to)), false, `copy must not overwrite ${operation.to}`);
            fs.copyFileSync(path.join(source, operation.from), path.join(target, operation.to));
        } else if (operation.op === 'document') {
            assert.equal(fs.existsSync(path.join(target, operation.path)), operation.existing, `existing flag of ${operation.path}`);
            writeJson(target, operation.path, operation.data);
        } else assert.fail(`unknown operation ${operation.op}`);
    }
    for (const [key, data] of Object.entries(result.stores)) if (data) writeJson(target, PISI_MERGE_STORE_PATHS[key], data);
}

const titleOf = (root, key) => readJson(root, key).pisi.title;
const tasksOf = (root) => readJson(root, PISI_MERGE_STORE_PATHS.tasks).tasks;

test('kaynak proje alt klasöre eklenir; Project Integrity yeni bulgu bulmaz; kaynak değişmez', async (t) => {
    const source = makeSource(t);
    const { root: target, note } = await makeTarget(t);
    assert.deepEqual(issueKeys(desktopAudit(source)), [], 'kaynak temiz');
    assert.deepEqual(issueKeys(desktopAudit(target)), [], 'hedef temiz');
    const sourceBefore = snapshotBytes(source);
    const targetTasksBefore = tasksOf(target);

    const result = plan(source, target);
    assert.equal(result.folder, 'Kaynak');
    assert.deepEqual(
        { ...result.summary, bytes: undefined, files: undefined },
        {
            notes: 4,
            maps: 1,
            diaryDaysAdded: 3,
            diaryDaysMerged: 1,
            diarySectionsRewritten: 0,
            tasks: 6,
            relationships: 1,
            properties: 0,
            propertiesRenamed: 0,
            views: 0,
            templates: 0,
            historyFolders: 4,
            bytes: undefined,
            files: undefined
        }
    );
    assert.deepEqual(
        result.warnings.map((warning) => warning.code),
        ['ambiguous-titles']
    );
    assert.deepEqual(result.warnings[0].titles, ['Proje Planı']);
    apply(result, source, target);

    assert.deepEqual(issueKeys(desktopAudit(target)), [], 'birleşik proje temiz');
    assert.deepEqual(snapshotBytes(source), sourceBefore, 'kaynağa dokunulmadı');

    // Notes and the map are in Kaynak/; the map's reference follows the note; the target's own note is where it was.
    assert.equal(titleOf(target, 'Kaynak/Proje Planı.node'), 'Proje Planı');
    assert.equal(readJson(target, 'Proje Planı.node').pisi.id, note.id);
    assert.deepEqual(readJson(target, `Kaynak/${SOURCE_MAP}`).map.references, [{ id: SOURCE_NOTE_ID, path: `Kaynak/${SOURCE_NOTE}` }]);
    assert.ok(fs.statSync(path.join(target, 'Kaynak/nd_Yol Haritası__map_9475c33d-2ebd-4ef7-8637-2108fc0d4e55')).isDirectory());
    // The notes' version history comes along (ids are unique); the store history, mutations, the lock and the reminder state stay behind.
    assert.deepEqual(
        fs.readdirSync(path.join(target, '.pisi-history/node_6b1f4641-ced1-4209-9f5e-bd293355a74d')).sort(),
        fs.readdirSync(path.join(source, '.pisi-history/node_6b1f4641-ced1-4209-9f5e-bd293355a74d')).sort()
    );
    assert.equal(fs.existsSync(path.join(target, 'Kaynak/.pisi')), false);
    assert.equal(fs.existsSync(path.join(target, '.pisi-history/stores')), false);

    // Tasks: the target's first, then the source's; the merged diary lists the day's tasks of both, as the rule gives.
    const tasks = tasksOf(target);
    assert.deepEqual(tasks.slice(0, targetTasksBefore.length), targetTasksBefore);
    assert.equal(tasks.length, targetTasksBefore.length + 6);
    const diary = readJson(target, `diary/${TODAY}.node`);
    const section = readPisiDiaryTaskSection(diary.content);
    assert.equal(section.last, true);
    assert.deepEqual(section.taskIds, listPisiDiaryTaskIds(TODAY, tasks.map(readPisiTask)));
    assert.ok(section.taskIds.length > 2);
    // The source's 14th has only an empty line: nothing to add, so no separator.
    assert.equal(diary.content.includes('Kaynak projesinden'), false);
    assert.ok(diary.content.includes('Hedefte bugün yazılan.'));
    // The other source days came over as they were, sections included.
    for (const day of ['2026-11-12', '2026-11-13', '2026-11-20']) {
        assert.deepEqual(readJson(target, `diary/${day}.node`).content, readJson(source, `diary/${day}.node`).content, day);
    }
});

test('aynı günün iki günlüğü ayraçla birleşir; kaynak günlüğe giden bağlantı ve ilişki hedef günlüğe döner; ekler gelir', async (t) => {
    const source = makeSource(t, (root) => {
        const diary = readJson(root, `diary/${TODAY}.node`);
        diary.content = `<div class="pisi-editor-block" data-pisi-block-id="blk_src-1" data-pisi-block-type="paragraph">Kaynakta bugün.</div><div class="pisi-editor-block pisi-image-block" data-pisi-block-id="blk_src-2" data-pisi-block-type="image"><img data-pisi-image-asset="image/abc.png" alt=""></div>${diary.content.replace('<div><br></div>', '')}`;
        writeJson(root, `diary/${TODAY}.node`, diary);
        fs.mkdirSync(path.join(root, 'diary', diary.pisi.sidecar, 'image'), { recursive: true });
        fs.writeFileSync(path.join(root, 'diary', diary.pisi.sidecar, 'image/abc.png'), 'png-bytes');
        const note = readJson(root, SOURCE_NOTE);
        note.content += `<div class="pisi-editor-block" data-pisi-block-id="blk_src-3" data-pisi-block-type="paragraph"><a class="pisi-wiki-link" data-pisi-node-id="${SOURCE_DIARY_14_ID}" data-pisi-node-title="14-11-2026">14-11-2026</a></div>`;
        writeJson(root, SOURCE_NOTE, note);
        const store = readJson(root, PISI_MERGE_STORE_PATHS.relationships);
        store.relationships.push({
            id: 'edge_11111111-1111-4111-8111-111111111111',
            sourceId: SOURCE_NOTE_ID,
            targetId: SOURCE_DIARY_14_ID,
            type: 'co-level',
            sourceRole: 'co-level',
            targetRole: 'co-level',
            direction: 'undirected',
            createdAt: NOW.toISOString(),
            updatedAt: NOW.toISOString()
        });
        writeJson(root, PISI_MERGE_STORE_PATHS.relationships, store);
    });
    const { root: target } = await makeTarget(t);
    const targetDiary = readJson(target, `diary/${TODAY}.node`);

    const result = plan(source, target);
    apply(result, source, target);
    assert.deepEqual(issueKeys(desktopAudit(target)), []);

    const diary = readJson(target, `diary/${TODAY}.node`);
    assert.equal(diary.pisi.id, targetDiary.pisi.id, 'hedef günlüğün kimliği kalır');
    const separatorAt = diary.content.indexOf('Kaynak projesinden');
    assert.ok(separatorAt > diary.content.indexOf('Hedefte bugün yazılan.'));
    assert.ok(diary.content.indexOf('Kaynakta bugün.') > separatorAt);
    assert.match(diary.content, /<h2 class="pisi-editor-block" data-pisi-block-id="blk_[^"]+" data-pisi-block-type="heading2">Kaynak projesinden<\/h2>/);
    assert.equal(fs.readFileSync(path.join(target, 'diary', targetDiary.pisi.sidecar, 'image/abc.png'), 'utf8'), 'png-bytes');
    // The source diary of that day is not copied, nor its sidecar.
    assert.equal(fs.readdirSync(path.join(target, 'diary')).filter((name) => name.includes(SOURCE_DIARY_14_ID)).length, 0);

    assert.match(readJson(target, `Kaynak/${SOURCE_NOTE}`).content, new RegExp(`data-pisi-node-id="${targetDiary.pisi.id}"`));
    const edge = readJson(target, PISI_MERGE_STORE_PATHS.relationships).relationships.find((item) => item.id === 'edge_11111111-1111-4111-8111-111111111111');
    assert.equal(edge.targetId, targetDiary.pisi.id);
});

test('köke eklenince aynı adlı not uygulamanın kuralıyla Başlık__kimlik adını alır; görünen başlık değişmez', async (t) => {
    const source = makeSource(t);
    const { root: target } = await makeTarget(t);
    const result = plan(source, target, { placement: 'root' });
    assert.equal(result.folder, null);
    apply(result, source, target);
    assert.deepEqual(issueKeys(desktopAudit(target)), []);

    const renamed = `Proje Planı__${SOURCE_NOTE_ID}.node`;
    assert.equal(titleOf(target, renamed), 'Proje Planı');
    assert.deepEqual(readJson(target, SOURCE_MAP).map.references, [{ id: SOURCE_NOTE_ID, path: renamed }]);
    assert.ok(fs.existsSync(path.join(target, 'Toplantı Notları.node')));
});

test('hedefte aynı adlı klasör varsa yeni klasör numaralanır; ad elle de verilebilir', async (t) => {
    const source = makeSource(t);
    const { root: target } = await makeTarget(t, (root) => fs.mkdirSync(path.join(root, 'Kaynak')));
    assert.equal(plan(source, target).folder, 'Kaynak (2)');
    assert.equal(plan(source, target, { folderName: 'Eski proje' }).folder, 'Eski proje');
    assert.deepEqual(plan(source, target, { folderName: 'diary' }).blockers, [{ code: 'folder-name-invalid', name: 'diary' }]);
});

test('özellik: aynı ad ve tür tek tanım kalır; aynı adlı başka türdeki tanım kaynak adıyla ayrılır', async (t) => {
    const definitions = (root) => readJson(root, PISI_MERGE_STORE_PATHS.properties).definitions;
    const source = makeSource(t, (root) => {
        writeJson(root, PISI_MERGE_STORE_PATHS.properties, {
            version: 1,
            definitions: [
                { id: 'prop_status', name: 'Durum', type: 'multiselect' },
                { id: 'prop_shared', name: 'Kaynak', type: 'text' }
            ],
            conflicts: [],
            updatedAt: NOW.toISOString()
        });
        const note = readJson(root, SOURCE_NOTE);
        note.properties = {
            prop_status: { id: 'prop_status', name: 'Durum', type: 'multiselect', value: ['Açık'] },
            prop_shared: { id: 'prop_shared', name: 'Kaynak', type: 'text', value: 'kitap' }
        };
        writeJson(root, SOURCE_NOTE, note);
    });
    const { root: target } = await makeTarget(t, (root) =>
        writeJson(root, PISI_MERGE_STORE_PATHS.properties, {
            version: 1,
            definitions: [
                { id: 'prop_status_text', name: 'Durum', type: 'text' },
                { id: 'prop_shared', name: 'Kaynak', type: 'text' }
            ],
            conflicts: [],
            updatedAt: NOW.toISOString()
        })
    );
    const result = plan(source, target);
    assert.equal(result.summary.properties, 1);
    assert.equal(result.summary.propertiesRenamed, 1);
    apply(result, source, target);
    assert.deepEqual(issueKeys(desktopAudit(target)), []);
    assert.deepEqual(definitions(target), [
        { id: 'prop_status_text', name: 'Durum', type: 'text' },
        { id: 'prop_shared', name: 'Kaynak', type: 'text' },
        { id: 'prop_status', name: 'Durum (Kaynak)', type: 'multiselect' }
    ]);
    assert.equal(readJson(target, `Kaynak/${SOURCE_NOTE}`).properties.prop_status.name, 'Durum (Kaynak)');
});

test('durduran durumlar: aynı proje, iç içe, proje olmayan klasör, kimlik çakışması, okunamayan görevler, ikinci ebeveyn', async (t) => {
    const source = makeSource(t);
    const { root: target } = await makeTarget(t);
    const codes = (result) => result.blockers.map((blocker) => blocker.code);

    assert.deepEqual(codes(plan(source, source)), ['same-project']);
    const nested = path.join(target, 'Alt');
    fs.cpSync(source, nested, { recursive: true });
    assert.deepEqual(codes(plan(nested, target)), ['nested-project']);
    fs.rmSync(nested, { recursive: true });
    const plain = tempFolder(t, 'plain');
    fs.writeFileSync(path.join(plain, 'not.txt'), 'metin');
    assert.deepEqual(codes(plan(plain, target)), ['not-a-project']);

    // A copy of the target (a backup opened elsewhere) shares every id: refused, and the count is told.
    const copy = path.join(tempFolder(t, 'copy'), 'Kopya');
    fs.cpSync(target, copy, { recursive: true });
    const collided = plan(copy, target);
    assert.deepEqual(codes(collided), ['id-collision']);
    assert.ok(collided.blockers[0].count >= 5);

    const broken = makeSource(t, (root) => fs.writeFileSync(path.join(root, PISI_MERGE_STORE_PATHS.tasks), '{bozuk'));
    assert.deepEqual(plan(broken, target).blockers, [{ code: 'store-unreadable', project: 'source', path: '.pisi/tasks.json' }]);
    const brokenTarget = await makeTarget(t, (root) => fs.writeFileSync(path.join(root, PISI_MERGE_STORE_PATHS.relationships), '{bozuk'));
    assert.deepEqual(plan(source, brokenTarget.root).blockers, [{ code: 'store-unreadable', project: 'target', path: '.pisi/relationships.json' }]);

    const pending = readSnapshot(source);
    pending.pendingMutations = true;
    assert.deepEqual(
        planPisiProjectMerge({ source: pending, target: readSnapshot(target), options: { makeUuid: sequentialUuid } }).blockers.map((item) => item.code),
        ['pending-mutations']
    );

    // Both projects give today's diary a hierarchy parent: merged into one diary, it would have two.
    const hierarchy = (id, parentId, childId) => ({
        id,
        sourceId: parentId,
        targetId: childId,
        type: 'down-hub',
        sourceRole: 'down-hub',
        targetRole: 'up-hub',
        direction: 'directed',
        createdAt: NOW.toISOString(),
        updatedAt: NOW.toISOString()
    });
    const parented = makeSource(t, (root) => {
        const store = readJson(root, PISI_MERGE_STORE_PATHS.relationships);
        store.relationships.push(hierarchy('edge_22222222-2222-4222-8222-222222222222', SOURCE_NOTE_ID, SOURCE_DIARY_14_ID));
        writeJson(root, PISI_MERGE_STORE_PATHS.relationships, store);
    });
    const parentedTarget = await makeTarget(t, (root, { note }) => {
        const store = readJson(root, PISI_MERGE_STORE_PATHS.relationships);
        store.relationships.push(hierarchy('edge_33333333-3333-4333-8333-333333333333', note.id, readJson(root, `diary/${TODAY}.node`).pisi.id));
        writeJson(root, PISI_MERGE_STORE_PATHS.relationships, store);
    });
    assert.deepEqual(plan(parented, parentedTarget.root).blockers, [
        { code: 'relationship-conflict', id: 'edge_22222222-2222-4222-8222-222222222222', violation: 'second-parent' }
    ]);
});

test('aynı girdi aynı planı verir; plan klasörü içindekilerden önce kurar ve hiçbir hedef dosyasını kopyayla ezmez', async (t) => {
    const source = makeSource(t);
    const { root: target } = await makeTarget(t);
    const first = plan(source, target);
    const second = plan(source, target);
    assert.deepEqual(first, second);
    const made = new Set(['']);
    const targetPaths = new Set(readSnapshot(target).entries.map((entry) => entry.path.toLowerCase()));
    for (const operation of first.operations) {
        const where = operation.op === 'copy' ? operation.to : operation.path;
        const parent = where.includes('/') ? where.slice(0, where.lastIndexOf('/')) : '';
        assert.ok(made.has(parent) || targetPaths.has(parent.toLowerCase()), `${operation.op} ${where}: klasörü önce kurulmalı`);
        if (operation.op === 'mkdir') made.add(where);
        if (operation.op === 'copy') assert.equal(targetPaths.has(where.toLowerCase()), false, where);
    }
});
