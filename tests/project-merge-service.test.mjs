// The main service and the contracts of "Başka bir Pisi projesini bu projeye ekle"
// (docs/project-merge-plan.md PB2), on real folders: the source the desktop made,
// the target the data layer made (tests/project-merge-harness.mjs). The merge runs
// through project.merge.source.choose.v1 → project.merge.inspect.v1 →
// project.merge.apply.v1; the desktop's own Project Integrity judges the result.
// Fault injection cuts the apply at its first write, in the middle, before the
// stores and right before the commit: the project is each time exactly as before.
// The source's bytes never change (BV1).

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { after } from 'node:test';
import { applyPisiProjectMerge, inspectPisiProjectMerge, setPisiProjectMergeFaultHook } from '../main/functions/project-merge.js';
import { PISI_MERGE_STORE_PATHS } from '../main/functions/project-merge-core.js';
import { listPisiNodeHistoryBounded, getPisiNodeHistoryVersionBounded } from '../main/functions/version-history-core.js';
import { listPisiDiaryTaskIds, readPisiDiaryTaskSection } from '../shared/task-diary.mjs';
import { readPisiTask } from '../shared/task-model.mjs';
import { classifyPisiMergeFindings } from '../renderer/portability/pisi-project-merge-core.mjs';
import {
    addSourceDiaryContent,
    assertSameBytes,
    auditKeys,
    listFolders,
    loadPisiMergeMain,
    makeSource,
    makeTarget,
    readJson,
    snapshotBytes,
    SOURCE_NOTE,
    SOURCE_NOTE_ID,
    tempFolder,
    TODAY,
    writeJson
} from './project-merge-harness.mjs';

const { modules } = loadPisiMergeMain({ withDomain: true });
const domain = modules['main.domainCommandQuery'];
const pathSecurity = modules['main.pathSecurity'];
// The backup runs in the project read worker; it would keep the test process alive.
after(() => modules['main.projectRead'].stopPisiReadWorker());

/** A window that keeps what main sends to the renderer. */
function fakeWindow(t) {
    const sent = [];
    globalThis.mainWindow = { isDestroyed: () => false, webContents: { send: (channel, payload) => sent.push({ channel, payload }) } };
    t.after(() => {
        globalThis.mainWindow = null;
    });
    return sent;
}

function setSettings(t, patch) {
    pathSecurity.writeSettings({ ...pathSecurity.readSettings(), ...patch });
    t.after(() => {
        const settings = pathSecurity.readSettings();
        for (const key of Object.keys(patch)) delete settings[key];
        pathSecurity.writeSettings(settings);
    });
}

/** The open project is `target`; `source` is chosen in the (test) folder dialog. */
async function openAndChoose(t, target, source) {
    globalThis.activeProjectFolder = target;
    const previous = process.env.PISI_TEST_MERGE_SOURCE_DIR;
    process.env.PISI_TEST_MERGE_SOURCE_DIR = source;
    t.after(() => {
        if (previous === undefined) delete process.env.PISI_TEST_MERGE_SOURCE_DIR;
        else process.env.PISI_TEST_MERGE_SOURCE_DIR = previous;
        setPisiProjectMergeFaultHook(null);
    });
    const chosen = await domain.executePisiDomainCommand('project.merge.source.choose.v1', { projectFolder: target });
    assert.equal(chosen.ok, true, chosen.error);
    assert.equal(chosen.name, path.basename(source));
    return chosen.sourceFolder;
}

const inspect = (target, sourceFolder, extra = {}) =>
    domain.executePisiDomainQuery('project.merge.inspect.v1', { projectFolder: target, sourceFolder, ...extra });
const applyMerge = (target, sourceFolder, fingerprint, extra = {}) =>
    domain.executePisiDomainCommand('project.merge.apply.v1', { projectFolder: target, sourceFolder, fingerprint, ...extra });
const mutationJournals = (root) => (fs.existsSync(path.join(root, '.pisi', 'mutations')) ? fs.readdirSync(path.join(root, '.pisi', 'mutations')) : []);

test('seç, önizle, ekle: tek atomik mutation; Integrity temiz; günlük geçmişte birleştirmeden önceki hâliyle durur; kaynak baytları aynı', async (t) => {
    const source = makeSource(t, addSourceDiaryContent);
    const { root: target } = await makeTarget(t);
    const sourceBefore = snapshotBytes(source);
    const sourceFoldersBefore = listFolders(source);
    const diaryPath = path.join(target, 'diary', `${TODAY}.node`);
    const diaryBefore = readJson(target, `diary/${TODAY}.node`);
    const sent = fakeWindow(t);

    const sourceFolder = await openAndChoose(t, target, source);
    const preview = await inspect(target, sourceFolder);
    assert.equal(preview.ok, true, preview.error);
    assert.equal(preview.canMerge, true, JSON.stringify(preview.blockers));
    assert.equal(preview.folder, 'Kaynak');
    assert.equal(preview.placement, 'folder');
    assert.deepEqual(preview.source, { folder: sourceFolder, name: 'Kaynak' });
    assert.deepEqual(
        preview.warnings.map((warning) => warning.code),
        ['ambiguous-titles', 'no-backup-folder']
    );
    assert.deepEqual(preview.backup, { folderSet: false });
    assert.equal(preview.summary.notes, 4);
    assert.equal(preview.summary.diaryDaysMerged, 1);
    assert.match(preview.fingerprint, /^[0-9a-f]{64}$/);
    assertSameBytes(snapshotBytes(source), sourceBefore, 'önizleme kaynağa yazmaz');
    assertSameBytes(snapshotBytes(target), snapshotBytes(target), 'önizleme');
    assert.equal(fs.existsSync(path.join(target, 'Kaynak')), false, 'önizleme hedefe yazmaz');

    const result = await applyMerge(target, sourceFolder, preview.fingerprint);
    assert.equal(result.ok, true, result.error);
    assert.equal(result.folder, path.join(target, 'Kaynak'));
    assert.deepEqual(result.updatedPaths, [diaryPath]);
    assert.deepEqual(result.stores, ['tasks', 'relationships']);
    assert.ok(result.atomic?.committed, 'tek atomik mutation');
    assert.deepEqual(mutationJournals(target), [], 'günlük kapandı');

    assert.deepEqual(auditKeys(target), [], 'birleşik proje temiz');
    assertSameBytes(snapshotBytes(source), sourceBefore, 'kaynağa dokunulmadı (BV1)');
    assert.deepEqual(listFolders(source), sourceFoldersBefore, 'kaynakta klasör açılmadı');
    assert.equal(fs.existsSync(path.join(source, '.pisi.lock')), false);

    // The diary of the day: the target's text, the separator in the app's language, the source's text; its section from the merged tasks.
    const diary = readJson(target, `diary/${TODAY}.node`);
    assert.equal(diary.pisi.id, diaryBefore.pisi.id);
    const order = ['Hedefte bugün yazılan.', '>Kaynak projesinden</h2>', 'Kaynakta bugün.'].map((text) => diary.content.indexOf(text));
    assert.ok(
        order.every((at, index) => at > 0 && (index === 0 || at > order[index - 1])),
        JSON.stringify(order)
    );
    const tasks = readJson(target, PISI_MERGE_STORE_PATHS.tasks).tasks;
    assert.deepEqual(readPisiDiaryTaskSection(diary.content).taskIds, listPisiDiaryTaskIds(TODAY, tasks.map(readPisiTask)));
    assert.equal(fs.readFileSync(path.join(target, 'diary', diaryBefore.pisi.sidecar, 'image', 'abc.png'), 'utf8'), 'png-bytes');

    // The diary's state before the merge is in its note history (§3.4).
    const history = listPisiNodeHistoryBounded(diaryPath, { projectFolder: target });
    assert.equal(history.ok, true, history.error);
    const before = history.versions.find((version) => version.reason === 'before-project-merge');
    assert.ok(before, JSON.stringify(history.versions));
    const version = getPisiNodeHistoryVersionBounded(diaryPath, before.historyId, { projectFolder: target });
    assert.equal(version.ok, true, version.error);
    assert.equal(version.data.content, diaryBefore.content);

    // The renderer hears the added tasks (after the commit) and the progress of the writes.
    await new Promise((resolve) => setImmediate(resolve));
    const taskEvents = sent.filter((item) => item.channel === 'pisi:tasks-changed');
    assert.equal(taskEvents.length, 1);
    assert.equal(taskEvents[0].payload.source, 'merge');
    assert.equal(taskEvents[0].payload.changedIds.length, preview.summary.tasks);
    const progress = sent.filter((item) => item.channel === 'pisi:progress').map((item) => item.payload);
    assert.ok(progress.length >= 1);
    assert.ok(progress.every((item) => item.operation === 'merge'));
    assert.equal(progress.at(-1).done, progress.at(-1).total);

    // The same source again: every id is taken now (BV5).
    const again = await inspect(target, sourceFolder);
    assert.equal(again.canMerge, false);
    assert.deepEqual(
        again.blockers.map((blocker) => blocker.code),
        ['id-collision']
    );
});

test('fault injection: ilk yazmadan sonra, yarıda, depolardan önce ve commit’ten hemen önce kesilen ekleme projeyi tam önceki hâline döndürür', async (t) => {
    const source = makeSource(t, addSourceDiaryContent);
    const { root: target } = await makeTarget(t);
    const sourceFolder = await openAndChoose(t, target, source);
    const preview = await inspect(target, sourceFolder);
    assert.equal(preview.canMerge, true, JSON.stringify(preview.blockers));
    const sourceBefore = snapshotBytes(source);
    const targetBefore = snapshotBytes(target);
    const foldersBefore = listFolders(target);

    const count = (await inspectPisiProjectMerge(target, sourceFolder)).summary.files;
    assert.ok(count > 10, 'çok adımlı bir ekleme');
    const cuts = [
        { name: 'ilk yazmadan sonra', at: (operation, index) => index === 1 },
        { name: 'yarıda', at: (operation, index) => index === Math.floor(count / 2) },
        { name: 'depolardan önce', at: (operation) => operation.op === 'stores' },
        { name: 'commit’ten hemen önce', at: (operation) => operation.op === 'commit' }
    ];
    for (const cut of cuts) {
        let reached = false;
        setPisiProjectMergeFaultHook((operation, index) => {
            if (!cut.at(operation, index)) return;
            reached = true;
            throw Object.assign(new Error(`Test: ${cut.name} kesildi.`), { code: 'TEST_FAULT' });
        });
        const result = await applyMerge(target, sourceFolder, preview.fingerprint);
        assert.equal(reached, true, cut.name);
        assert.equal(result.ok, false, cut.name);
        assert.equal(result.code, 'TEST_FAULT', cut.name);
        assertSameBytes(snapshotBytes(target), targetBefore, cut.name);
        assert.deepEqual(
            listFolders(target).filter((folder) => !folder.startsWith('.pisi/')),
            foldersBefore.filter((folder) => !folder.startsWith('.pisi/')),
            cut.name
        );
        assert.deepEqual(mutationJournals(target), [], `${cut.name}: günlük geri alındı`);
        assertSameBytes(snapshotBytes(source), sourceBefore, `${cut.name}: kaynak`);
    }

    // A cut apply leaves the preview valid: the merge goes through afterwards.
    setPisiProjectMergeFaultHook(null);
    const result = await applyMerge(target, sourceFolder, preview.fingerprint);
    assert.equal(result.ok, true, result.error);
    assert.deepEqual(auditKeys(target), []);
});

test('önizlemeden sonra kaynak ya da açık proje değişirse ekleme durur ve yeni önizlemeyi döndürür', async (t) => {
    const source = makeSource(t);
    const { root: target, other } = await makeTarget(t);
    const sourceFolder = await openAndChoose(t, target, source);
    const first = await inspect(target, sourceFolder);

    const note = readJson(source, SOURCE_NOTE);
    note.content += '<div class="pisi-editor-block" data-pisi-block-id="blk_yeni" data-pisi-block-type="paragraph">Sonradan.</div>';
    writeJson(source, SOURCE_NOTE, note);
    const staleSource = await applyMerge(target, sourceFolder, first.fingerprint);
    assert.equal(staleSource.code, 'MERGE_PREVIEW_STALE');
    assert.notEqual(staleSource.preview.fingerprint, first.fingerprint);
    assert.equal(staleSource.preview.canMerge, true);
    assert.equal(fs.existsSync(path.join(target, 'Kaynak')), false);

    const second = await inspect(target, sourceFolder);
    assert.equal(second.fingerprint, staleSource.preview.fingerprint, 'aynı girdi aynı parmak izi');
    const otherData = readJson(target, other.key);
    otherData.content += '<div class="pisi-editor-block" data-pisi-block-id="blk_hedef" data-pisi-block-type="paragraph">Hedefte de.</div>';
    writeJson(target, other.key, otherData);
    const staleTarget = await applyMerge(target, sourceFolder, second.fingerprint);
    assert.equal(staleTarget.code, 'MERGE_PREVIEW_STALE');
    assert.equal(fs.existsSync(path.join(target, 'Kaynak')), false);

    // Another folder name is another plan: the preview's fingerprint names it.
    const third = await inspect(target, sourceFolder);
    const renamed = await applyMerge(target, sourceFolder, third.fingerprint, { folderName: 'Eski proje' });
    assert.equal(renamed.code, 'MERGE_PREVIEW_STALE');
    const named = await inspect(target, sourceFolder, { folderName: 'Eski proje' });
    assert.equal(named.folder, 'Eski proje');
    const done = await applyMerge(target, sourceFolder, named.fingerprint, { folderName: 'Eski proje' });
    assert.equal(done.ok, true, done.error);
    assert.ok(fs.existsSync(path.join(target, 'Eski proje', SOURCE_NOTE)));
    assert.deepEqual(auditKeys(target), []);
});

test('sözleşmeler: bilinmeyen alan reddedilir; seçilmeyen klasör okunmaz; yalnız açık projede çalışır', async (t) => {
    const source = makeSource(t);
    const { root: target } = await makeTarget(t);
    const other = makeSource(t);
    const sourceFolder = await openAndChoose(t, target, source);
    const fingerprint = (await inspect(target, sourceFolder)).fingerprint;
    const refused = (result) => [result.ok, result.code, result.field];

    assert.deepEqual(refused(await inspect(target, sourceFolder, { force: true })), [false, 'INVALID_FIELD', 'force']);
    assert.deepEqual(refused(await applyMerge(target, sourceFolder, fingerprint, { openPaths: [] })), [false, 'INVALID_FIELD', 'openPaths']);
    assert.deepEqual(refused(await inspect(target, sourceFolder, { placement: 'beside' })), [false, 'INVALID_FIELD', 'placement']);
    assert.deepEqual(refused(await inspect(target, sourceFolder, { folderName: 7 })), [false, 'INVALID_FIELD', 'folderName']);
    assert.deepEqual(refused(await applyMerge(target, sourceFolder, 'abc')), [false, 'INVALID_FIELD', 'fingerprint']);
    assert.deepEqual(refused(await inspect(source, sourceFolder)), [false, 'INVALID_FIELD', 'projectFolder']);
    assert.deepEqual(refused(await domain.executePisiDomainCommand('project.merge.source.choose.v1', { projectFolder: target, folder: source })), [
        false,
        'INVALID_FIELD',
        'folder'
    ]);
    // A folder the dialog did not give is never read.
    assert.equal((await inspect(target, other)).code, 'MERGE_SOURCE_NOT_CHOSEN');
    assert.equal((await applyMerge(target, other, fingerprint)).code, 'MERGE_SOURCE_NOT_CHOSEN');
    assert.equal(fs.existsSync(path.join(target, 'Kaynak')), false);
});

test('kaynakta sembolik bağlantı, bitmemiş mutation ya da canlı kilit eklemeyi durdurur; kaynağın günlüğü kurtarılmaz', async (t) => {
    const { root: target } = await makeTarget(t);
    const codes = (preview) => preview.blockers.map((blocker) => blocker.code);

    const linked = makeSource(t, (root) => fs.symlinkSync(path.join(root, SOURCE_NOTE), path.join(root, 'Kısayol.node')));
    let sourceFolder = await openAndChoose(t, target, linked);
    const symlinks = await inspect(target, sourceFolder);
    assert.deepEqual(codes(symlinks), ['symlinks']);
    assert.deepEqual(symlinks.blockers[0].paths, ['Kısayol.node']);
    assert.equal((await applyMerge(target, sourceFolder, symlinks.fingerprint)).code, 'MERGE_BLOCKED');

    const journal = { version: 1, id: 'mut_yarim', phase: 'running', entries: [] };
    const pending = makeSource(t, (root) => {
        fs.mkdirSync(path.join(root, '.pisi', 'mutations', 'mut_yarim'), { recursive: true });
        fs.writeFileSync(path.join(root, '.pisi', 'mutations', 'mut_yarim', 'manifest.json'), JSON.stringify(journal));
    });
    const pendingBefore = snapshotBytes(pending);
    sourceFolder = await openAndChoose(t, target, pending);
    assert.deepEqual(codes(await inspect(target, sourceFolder)), ['pending-mutations']);
    assertSameBytes(snapshotBytes(pending), pendingBefore, 'kaynağın günlüğüne dokunulmadı');

    // The test runner that started this process is a live process other than this one.
    const locked = makeSource(t, (root) => fs.writeFileSync(path.join(root, '.pisi.lock'), JSON.stringify({ pid: process.ppid, instanceId: 'baska' })));
    sourceFolder = await openAndChoose(t, target, locked);
    assert.deepEqual(codes(await inspect(target, sourceFolder)), ['locked']);

    // A relationship the desktop's store would drop on write is not dropped silently (BV4).
    const broken = makeSource(t, (root) => {
        const store = readJson(root, PISI_MERGE_STORE_PATHS.relationships);
        store.relationships.push({ id: 'edge_44444444-4444-4444-8444-444444444444', sourceId: SOURCE_NOTE_ID, type: 'co-level' });
        writeJson(root, PISI_MERGE_STORE_PATHS.relationships, store);
    });
    sourceFolder = await openAndChoose(t, target, broken);
    const invalid = await inspect(target, sourceFolder);
    assert.deepEqual(codes(invalid), ['relationship-invalid']);
    assert.deepEqual(invalid.blockers[0].ids, ['edge_44444444-4444-4444-8444-444444444444']);
    assert.equal(fs.existsSync(path.join(target, 'Kaynak')), false);
});

test('yedek klasörü tanımlıysa önce yedek alınır; yedek alınamazsa ekleme başlamaz', async (t) => {
    const source = makeSource(t);
    const { root: target } = await makeTarget(t);
    const sourceFolder = await openAndChoose(t, target, source);
    const backups = tempFolder(t, 'backups');

    // A backup folder that is gone: no backup, no merge.
    const missing = path.join(backups, 'yok');
    setSettings(t, { backups: { folder: missing, projects: {} } });
    let preview = await inspect(target, sourceFolder);
    assert.deepEqual(preview.backup, { folderSet: true });
    assert.equal(
        preview.warnings.some((warning) => warning.code === 'no-backup-folder'),
        false
    );
    const failed = await applyMerge(target, sourceFolder, preview.fingerprint);
    assert.equal(failed.code, 'MERGE_BACKUP_FAILED');
    assert.equal(fs.existsSync(path.join(target, 'Kaynak')), false);

    setSettings(t, { backups: { folder: backups, projects: {} } });
    preview = await inspect(target, sourceFolder);
    const result = await applyMerge(target, sourceFolder, preview.fingerprint);
    assert.equal(result.ok, true, result.error);
    const zips = fs.readdirSync(backups).filter((name) => name.endsWith('.zip'));
    assert.equal(zips.length, 1, 'birleştirmeden önce bir yedek');
    assert.match(zips[0], /^Pisi-Hedef-/);
    assert.deepEqual(auditKeys(target), []);
});

test('ayraç başlığı uygulamanın dilindedir; köke eklemede yalnız çakışan not Başlık__kimlik adını alır', async (t) => {
    const source = makeSource(t, addSourceDiaryContent);
    const { root: target } = await makeTarget(t);
    setSettings(t, { language: 'eng' });
    const sourceFolder = await openAndChoose(t, target, source);
    const preview = await inspect(target, sourceFolder, { placement: 'root' });
    assert.equal(preview.folder, null);
    const result = await applyMerge(target, sourceFolder, preview.fingerprint, { placement: 'root' });
    assert.equal(result.ok, true, result.error);
    assert.equal(result.folder, null);
    assert.match(readJson(target, `diary/${TODAY}.node`).content, />From the Kaynak project<\/h2>/);
    assert.ok(fs.existsSync(path.join(target, 'Toplantı Notları.node')));
    assert.ok(fs.readdirSync(target).some((name) => /^Proje Planı__node_.+\.node$/.test(name)));
    assert.deepEqual(auditKeys(target), []);
});

test('ekleme kaynağın kendi Integrity bulgularını da döndürür: kaynakta olan bulgu “kaynaktan geldi” sayılır, yeni bulgu yok (BV8)', async (t) => {
    // The source has a task whose note is gone: the desktop's Project Integrity finds it there already.
    const lostTask = 'task_7d1c9a52-2f4e-4c0b-9a51-0c4c2e6f1b11';
    const source = makeSource(t, (root) => {
        const store = readJson(root, PISI_MERGE_STORE_PATHS.tasks);
        store.tasks.push({
            ...store.tasks[0],
            id: lostTask,
            title: 'Notu silinmiş görev',
            dueDate: null,
            dueTime: null,
            noteId: 'node_0f6b2d41-9c1e-4a7e-8d0b-5a3f2c1e9b77'
        });
        writeJson(root, PISI_MERGE_STORE_PATHS.tasks, store);
    });
    assert.ok(
        auditKeys(source).some((key) => key.startsWith('task-note-missing') && key.endsWith(lostTask)),
        'kaynakta bulgu var'
    );
    const { root: target } = await makeTarget(t);
    const sourceBefore = snapshotBytes(source);
    const sourceFolder = await openAndChoose(t, target, source);
    const preview = await inspect(target, sourceFolder);
    assert.equal(preview.canMerge, true, JSON.stringify(preview.blockers));
    const before = modules['main.projectIntegrity'].auditPisiProjectIntegrity(target).issues;

    const result = await applyMerge(target, sourceFolder, preview.fingerprint);
    assert.equal(result.ok, true, result.error);
    assert.ok(Array.isArray(result.sourceFindings), 'kaynağın bulguları gelir');
    assert.ok(result.sourceFindings.some((finding) => finding.code === 'task-note-missing' && finding.entityId === lostTask));
    assert.ok(result.sourceFindings.every((finding) => Object.keys(finding).sort().join() === 'code,entityId,path'));
    assertSameBytes(snapshotBytes(source), sourceBefore, 'kaynağın denetimi kaynağa yazmaz (BV1)');

    // What the window shows: the finding came with the source; the merge made none.
    const after = modules['main.projectIntegrity'].auditPisiProjectIntegrity(target).issues;
    const sorted = classifyPisiMergeFindings({ before, after, sourceFindings: result.sourceFindings });
    assert.deepEqual(sorted.fresh, [], JSON.stringify(sorted.fresh));
    assert.deepEqual(
        sorted.fromSource.map((finding) => [finding.code, finding.entityId]),
        [['task-note-missing', lostTask]]
    );
});

test('servis doğrudan da çağrılabilir: ilerleme her yazmayı sayar', async (t) => {
    const source = makeSource(t);
    const { root: target } = await makeTarget(t);
    globalThis.activeProjectFolder = target;
    const preview = await inspectPisiProjectMerge(target, source);
    const steps = [];
    const result = await applyPisiProjectMerge(target, source, { fingerprint: preview.fingerprint, onProgress: (done, total) => steps.push([done, total]) });
    assert.equal(result.ok, true, result.error);
    assert.ok(steps.length > 10);
    assert.deepEqual(
        steps.map(([done]) => done),
        steps.map((_step, index) => index + 1)
    );
    assert.ok(steps.every(([, total]) => total === steps.length));
});
