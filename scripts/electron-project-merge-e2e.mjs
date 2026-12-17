import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { makePisiTaskBlockHtml } from '../shared/task-blocks.mjs';
import { getPisiTaskCalendarSummary, readPisiDiaryTaskSection } from '../shared/task-diary.mjs';
import { readPisiTask } from '../shared/task-model.mjs';
import { assert, assertIntegrityClean, createPisiTasksE2E, diaryPath, readJson, storedTasks } from './e2e-tasks-app.mjs';

// Settings → "Başka bir Pisi projesini bu projeye ekle" in the real app over CDP
// (docs/project-merge-plan.md PB3). Two real projects:
// - the source is the project the desktop itself made (tests/fixtures/desktop-project):
//   tasks in notes and in diaries, a map whose notes are related, a note with an
//   image and a PDF, and here also a property and a line of text in its diary of
//   14 November;
// - the open project (the target) is made by the data layer the desktop accepts
//   (mobile-desktop-compat): a note with a task, and its own diary of 14 November
//   with text and a task, open in the editor while the merge runs.
// A copy of the source with a broken tasks.json and a copy of the target (every id
// taken) are refused in the preview with their reason, and nothing is written.
// The merge itself: the preview's counts, a changed folder name, the progress
// strip, the result window with a clean Project Integrity; then the Explorer, the
// task panel, the day ruler, the map's lines, the one diary of 14 November with
// both texts (in the open editor too), the image and the PDF of the copied note,
// the property, Project Integrity, and the source's bytes are checked. The source
// also has a task whose reminder is a minute or two away: once it is added, the
// desktop plans and shows it (docs/project-merge-plan.md §3.3, PB4).

// The data layer whose bytes the desktop accepts (tests/mobile-desktop-compat.test.mjs) makes the open project.
// It is loaded by path: the mobile package has its own checks, the root checkJs does not cover it.
const mobileData = (file) => import(pathToFileURL(path.resolve(import.meta.dirname, '..', 'mobile', 'src', 'data', file)).href);
const { createNodeFsDriver } = await mobileData('drivers/node-fs-driver.mjs');
const { createProject } = await mobileData('project-repo.mjs');

const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'pisi-electron-project-merge-')));
const fixture = path.resolve(import.meta.dirname, '..', 'tests', 'fixtures', 'desktop-project');
const targetPath = path.join(tempRoot, 'Hedef');
const sourcePath = path.join(tempRoot, 'Kaynak');
const brokenPath = path.join(tempRoot, 'Bozuk');
const copyPath = path.join(tempRoot, 'Hedef kopyası');
const DAY = '2026-11-14';
const SOURCE_DIARY_TEXT = 'Kaynakta 14 Kasım yazılan.';
const TARGET_DIARY_TEXT = 'Hedefte 14 Kasım yazılan.';
const FOLDER = 'Eski proje';
// The source note with an image and a PDF in its sidecar.
const MEETING_NOTE = 'Toplantı Notları.node';
const MEETING_PDF = 'file/c0b5e49c4f24f5964ca1fd17270bb24279aaf87fdfa35a62bf2e6f1f038488ae.pdf';
const REMINDER_TITLE = 'Kaynaktaki hatırlatma';
process.env.PISI_TEST_CAPTURE_EXTERNAL = '1';
const pisi = createPisiTasksE2E({ tempRoot, port: 9311, inspectPort: 9312 });
const { waitUntil } = pisi;

let app = null;
const run = (expression) => app.cdp.evaluate(expression);
const json = (value) => JSON.stringify(value);
const writeJson = (filePath, value) => fs.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`);

/** Every file under `root` with its bytes (base64), by relative path. */
async function snapshotBytes(root) {
    const files = new Map();
    const walk = async (folder) => {
        for (const entry of await fs.readdir(folder, { withFileTypes: true })) {
            const full = path.join(folder, entry.name);
            if (entry.isDirectory()) await walk(full);
            else files.set(path.relative(root, full).split(path.sep).join('/'), (await fs.readFile(full)).toString('base64'));
        }
    };
    await walk(root);
    return files;
}

async function makeSource() {
    await fs.cp(fixture, sourcePath, { recursive: true });
    for (const folder of await readJson(`${fixture}.directories.json`)) await fs.mkdir(path.join(sourcePath, folder), { recursive: true });
    const diary = await readJson(path.join(sourcePath, 'diary', `${DAY}.node`));
    diary.content = `<div class="pisi-editor-block" data-pisi-block-id="blk_${crypto.randomUUID()}" data-pisi-block-type="paragraph">${SOURCE_DIARY_TEXT}</div>${diary.content.replace('<div><br></div>', '')}`;
    await writeJson(path.join(sourcePath, 'diary', `${DAY}.node`), diary);
    await writeJson(path.join(sourcePath, '.pisi', 'properties.json'), {
        version: 1,
        definitions: [{ id: 'prop_asama', name: 'Aşama', type: 'text' }],
        conflicts: [],
        updatedAt: new Date().toISOString()
    });
    const note = await readJson(path.join(sourcePath, 'Proje Planı.node'));
    note.properties = { prop_asama: { id: 'prop_asama', name: 'Aşama', type: 'text', value: 'Taslak' } };
    await writeJson(path.join(sourcePath, 'Proje Planı.node'), note);
    // A task in the diary of 14 November whose reminder is the first whole minute a minute from now.
    const project = createProject({ driver: createNodeFsDriver(sourcePath), now: () => new Date(), makeUuid: () => crypto.randomUUID() });
    await project.open();
    const at = new Date(Math.ceil((Date.now() + 60000) / 60000) * 60000);
    const pad = (value) => String(value).padStart(2, '0');
    const reminderAt = `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}T${pad(at.getHours())}:${pad(at.getMinutes())}`;
    const created = await project.tasks.create({ title: REMINDER_TITLE, reminderAt }, { diaryDate: DAY });
    assert(created.ok, 'the source task with a reminder', created);
    await project.flush();
    return created.task.id;
}

/** The desktop's notifications, written to the log in test mode (PISI_TEST_CAPTURE_EXTERNAL=1). */
async function readNotifications() {
    return fs
        .readFile(path.join(tempRoot, 'user-data', 'pisi-notifications.log'), 'utf8')
        .then((text) =>
            text
                .split('\n')
                .filter(Boolean)
                .map((line) => JSON.parse(line))
        )
        .catch(() => []);
}

async function makeTarget() {
    await fs.mkdir(targetPath, { recursive: true });
    const project = createProject({ driver: createNodeFsDriver(targetPath), now: () => new Date(), makeUuid: () => crypto.randomUUID() });
    await project.open();
    const note = await project.notes.create({ title: 'Hedef notu', text: 'Hedefteki not.' });
    await project.diary.setText(DAY, TARGET_DIARY_TEXT);
    await project.tasks.create({ title: 'Hedefin günlük görevi', dueDate: DAY }, { diaryDate: DAY });
    const noteTask = await project.tasks.create({ title: 'Hedefin not görevi' }, { noteId: note.id });
    await project.flush();
    // The note editor puts the task's block into the note; here it is written directly.
    const noteData = await readJson(path.join(targetPath, note.key));
    noteData.content += makePisiTaskBlockHtml({ blockId: `blk_${crypto.randomUUID()}`, taskId: noteTask.task.id });
    await writeJson(path.join(targetPath, note.key), noteData);
}

const dialogStage = () => run(`document.querySelector('.pisi-project-merge-dialog')?.dataset.stage || null`);

/** Settings → the merge section → "Başka bir Pisi projesini bu projeye ekle" with `folder` as the dialog's answer; returns the preview's verdict. */
async function openMergeWindow(folder) {
    await app.main.evaluate(`(process.env.PISI_TEST_MERGE_SOURCE_DIR = ${json(folder)}, true)`, { page: false });
    await run("window.openPisiCommandCenter('settings')");
    await waitUntil('merge section in Settings', () => run(`Boolean(document.querySelector('[data-pisi-merge-action="start"]:not([disabled])'))`));
    await run(`document.querySelector('[data-pisi-merge-action="start"]').click()`);
    return waitUntil('merge preview', () =>
        run(`(() => {
            const dialog = document.querySelector('.pisi-project-merge-dialog');
            if (dialog?.dataset.stage !== 'preview') return null;
            return dialog.querySelector('[data-pisi-merge-part="preview"] [data-pisi-merge-verdict]')?.dataset.pisiMergeVerdict || null;
        })()`)
    );
}

async function closeMergeWindow() {
    await run(`document.querySelector('.pisi-project-merge-dialog [data-pisi-merge-action="cancel"]').click()`);
    await waitUntil('merge window closed', () => run(`!document.querySelector('.pisi-project-merge-overlay')`));
}

const previewCodes = (kind) =>
    run(
        `Array.from(document.querySelectorAll('[data-pisi-merge-part="preview"] [data-pisi-merge-${kind}]')).map((item) => item.dataset.pisiMerge${kind === 'blocker' ? 'Blocker' : 'Warning'})`
    );

const treeNode = (itemPath) => `Array.from(document.querySelectorAll('.tree-node[data-path]')).find((n) => n.dataset.path === ${json(itemPath)})`;

/** Opens a note or map of the Explorer; its folder is expanded first. */
async function openTreeItem(itemPath) {
    const folder = path.dirname(itemPath);
    if (folder !== targetPath && !(await run(`Boolean(${treeNode(folder)}?.classList.contains('expanded'))`))) {
        await run(`(${treeNode(folder)}?.querySelector(':scope > .tree-row')?.click(), true)`);
    }
    await waitUntil('tree item ' + itemPath, () => run(`Boolean(${treeNode(itemPath)})`));
    await run(
        `(() => { const node = Array.from(document.querySelectorAll('.tree-node[data-path]')).find((n) => n.dataset.path === ${json(
            itemPath
        )}); node?.querySelector(':scope > .tree-row')?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, detail: 1 })); })()`
    );
}

async function readOpenLog() {
    return fs
        .readFile(path.join(tempRoot, 'user-data', 'pisi-file-open.log'), 'utf8')
        .then((text) => text.split('\n').filter(Boolean))
        .catch(() => []);
}

try {
    const reminderTaskId = await makeSource();
    await makeTarget();
    await fs.cp(sourcePath, brokenPath, { recursive: true });
    await fs.writeFile(path.join(brokenPath, '.pisi', 'tasks.json'), '{ "version": 2, "tasks": [');
    await fs.cp(targetPath, copyPath, { recursive: true });
    const sourceBefore = await snapshotBytes(sourcePath);

    app = await pisi.launch(targetPath);
    await assertIntegrityClean(app, 'the target before the merge');
    const targetDiary = diaryPath(targetPath, DAY);
    const targetDiaryId = (await readJson(targetDiary)).pisi.id;
    // The target's diary of the day is open in the editor while the merge runs.
    await run(`window.openPisiDiaryForDate(${json(DAY)})`);
    await waitUntil('diary open', () => run(`window.activeCenterNode?.path === ${json(targetDiary)}`));
    await waitUntil('diary text in the editor', () =>
        run(`document.getElementById('center-node-editor-content')?.textContent.includes(${json(TARGET_DIARY_TEXT)})`)
    );
    await run('window.flushPisiPendingSaves()');
    const targetNames = async () => (await fs.readdir(targetPath)).filter((name) => name !== '.pisi.lock').sort();
    const namesBefore = await targetNames();

    // ---- 1. A source whose tasks.json cannot be read is refused (BV4); nothing is written.
    assert((await openMergeWindow(brokenPath)) === 'blocked', 'a broken tasks.json is refused');
    assert(json(await previewCodes('blocker')) === json(['store-unreadable']), 'the reason is the unreadable store', await previewCodes('blocker'));
    assert(await run(`document.querySelector('[data-pisi-merge-action="apply"]').disabled === true`), '"Ekle" cannot be pressed');
    assert(await run(`document.querySelector('[data-pisi-merge-blocker="store-unreadable"]').textContent.includes('.pisi/tasks.json')`), 'the file is named');
    await closeMergeWindow();

    // ---- 2. A copy of the open project is refused: every id is taken (BV5).
    assert((await openMergeWindow(copyPath)) === 'blocked', 'a copy of the project is refused');
    assert(json(await previewCodes('blocker')) === json(['id-collision']), 'the reason is the id collision', await previewCodes('blocker'));
    await closeMergeWindow();
    assert(json(await targetNames()) === json(namesBefore), 'a refused preview writes nothing', await targetNames());

    // ---- 3. The preview of the source; another folder name.
    assert((await openMergeWindow(sourcePath)) === 'ok', 'the source can be added', await previewCodes('blocker'));
    const counts = await run(
        `Object.fromEntries(Array.from(document.querySelectorAll('[data-pisi-merge-part="preview"] [data-pisi-merge-count]')).map((row) => [row.dataset.pisiMergeCount, row.querySelector('dd').textContent]))`
    );
    assert(
        counts.notes === '4' && counts.maps === '1' && counts.diaryDaysAdded === '3' && counts.diaryDaysMerged === '1' && counts.tasks === '7',
        'the preview counts what is added',
        counts
    );
    assert((await previewCodes('warning')).includes('no-backup-folder'), 'no backup folder: the preview says so');
    assert(
        (await run(`document.querySelector('[data-pisi-merge-where="folder"] strong')?.textContent`)) === 'Kaynak',
        'by default the source goes into a folder of its name'
    );
    await run(`(() => {
        const input = document.querySelector('[data-pisi-merge-folder-name]');
        input.value = ${json(FOLDER)};
        input.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
    })()`);
    await waitUntil('preview of the new folder name', () =>
        run(
            `document.querySelector('.pisi-project-merge-dialog')?.dataset.stage === 'preview' && document.querySelector('[data-pisi-merge-where="folder"] strong')?.textContent === ${json(FOLDER)}`
        )
    );

    // ---- 4. "Ekle": the progress strip, the result, Project Integrity in the window.
    await run(`(() => {
        window.__pisiMergeProgress = [];
        new MutationObserver((records) => {
            for (const record of records) {
                const strip = record.target;
                if (strip.dataset?.pisiProgress === 'merge') window.__pisiMergeProgress.push(strip.textContent);
            }
        }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-pisi-progress'] });
        document.querySelector('[data-pisi-merge-action="apply"]').click();
        return true;
    })()`);
    // A wait, not a time limit: a slowed Windows runner once needed more than 30 s (04-12-2026).
    await waitUntil('merge done', async () => (await dialogStage()) === 'done', 120000);
    const integrity = await waitUntil(
        'integrity in the result',
        () =>
            run(`(() => {
                const state = document.querySelector('.pisi-project-merge-integrity')?.dataset.pisiMergeIntegrity;
                return state && state !== 'running' ? state : null;
            })()`),
        30000
    );
    assert(
        integrity === 'clean',
        'the result window: no new Project Integrity finding',
        await run(`document.querySelector('.pisi-project-merge-integrity')?.textContent`)
    );
    assert((await run(`document.querySelector('[data-pisi-merge-result-folder]')?.textContent`)) === FOLDER, 'the result names the folder');
    const progress = await run('window.__pisiMergeProgress');
    assert(progress.length > 0 && progress.every((text) => text.startsWith('Proje ekleme:')), 'the progress strip follows the merge', progress);
    await closeMergeWindow();
    await run('(window.closePisiCommandCenter(), true)');

    // ---- 5. The surfaces show what was added.
    const folderPath = path.join(targetPath, FOLDER);
    await waitUntil('the folder in the Explorer', () =>
        run(`Array.from(document.querySelectorAll('.tree-node[data-path]')).some((n) => n.dataset.path === ${json(folderPath)})`)
    );
    const sourceTaskIds = (await readJson(path.join(sourcePath, '.pisi', 'tasks.json'))).tasks.map((task) => task.id);
    await waitUntil('the source tasks in the task store', () =>
        run(`(() => { const ids = new Set(window.getPisiTasks().map((task) => task.id)); return ${json(sourceTaskIds)}.every((id) => ids.has(id)); })()`)
    );
    await run(`document.querySelector('.right-panel-tab[data-right-tab="missions"]')?.click()`);
    await waitUntil('task panel', () => run(`Boolean(document.querySelector('#pisi-todo-panel-actions-host [data-pisi-task-toolbar="side"]'))`));
    await run(`(() => {
        const button = document.querySelector('[data-pisi-task-toolbar="side"] [data-pisi-task-toggle-completed]');
        if (button && button.getAttribute('aria-pressed') !== 'true') button.click();
        return true;
    })()`);
    await waitUntil('the source tasks in the task panel', () =>
        run(`(() => {
            const cards = new Set(Array.from(document.querySelectorAll('#pisi-missions-list [data-pisi-task-card]')).map((card) => card.dataset.pisiTaskCard));
            return ${json(sourceTaskIds)}.every((id) => cards.has(id));
        })()`)
    );

    // The day ruler on the merged day: the diary days and the task marks by the diary section rule.
    const diaryDates = await waitUntil('the merged diary days', async () => {
        const dates = await run('window.getPisiDiaryDates()');
        return ['2026-11-12', '2026-11-13', DAY].every((day) => dates.includes(day)) ? dates : null;
    });
    assert(diaryDates.includes(DAY), 'the diary day list has the merged days', diaryDates);
    await waitUntil('the merged day on the day ruler', () =>
        run(`(() => {
            if (document.querySelector('#pisi-day-ruler .pisi-day-ruler-day[data-date=${json(DAY)}]')) return true;
            document.querySelector('#pisi-day-ruler [data-day-ruler-action="previous"]')?.click();
            return false;
        })()`)
    );
    const tasks = (await storedTasks(targetPath)).map(readPisiTask).filter(Boolean);
    const summary = getPisiTaskCalendarSummary(tasks);
    const marks = await waitUntil('day ruler marks of the merged days', async () => {
        const days =
            await run(`Object.fromEntries(Array.from(document.querySelectorAll('#pisi-day-ruler .pisi-day-ruler-day[data-date]')).map((button) => [button.dataset.date, {
            diary: button.classList.contains('has-diary'),
            open: button.classList.contains('has-open-tasks'),
            done: button.classList.contains('has-done-tasks')
        }]))`);
        if (!days[DAY]) return null;
        for (const [day, entry] of summary) {
            if (!days[day]) continue;
            if (Boolean(entry.open > 0) !== days[day].open || Boolean(entry.total > 0 && entry.open === 0) !== days[day].done) return null;
        }
        return days;
    });
    assert(marks[DAY].open || marks[DAY].done, 'the merged day is marked', marks[DAY]);

    // The diary of 14 November: one file, its id kept, both texts with the separator; the open editor shows it.
    const diary = await readJson(targetDiary);
    assert(diary.pisi.id === targetDiaryId, 'the diary keeps its id');
    const order = [TARGET_DIARY_TEXT, '>Kaynak projesinden</h2>', SOURCE_DIARY_TEXT].map((text) => diary.content.indexOf(text));
    assert(
        order.every((at, index) => at >= 0 && (index === 0 || at > order[index - 1])),
        'the diary holds both texts',
        order
    );
    const sectionIds = readPisiDiaryTaskSection(diary.content).taskIds;
    assert(
        sourceTaskIds.some((id) => sectionIds.includes(id)) && sectionIds.length > sourceTaskIds.filter((id) => sectionIds.includes(id)).length,
        'the diary section lists the tasks of both projects',
        sectionIds
    );
    assert(!(await fs.readdir(path.join(targetPath, 'diary'))).some((name) => name.startsWith(DAY) && name !== `${DAY}.node`), 'one diary of the day');
    await waitUntil('the open diary shows the merged text', () =>
        run(
            `window.activeCenterNode?.path === ${json(targetDiary)} && document.getElementById('center-node-editor-content').textContent.includes(${json(SOURCE_DIARY_TEXT)})`
        )
    );

    // The map: its notes and its relationship line.
    const mapPath = path.join(folderPath, 'Yol Haritası.map');
    await openTreeItem(mapPath);
    await waitUntil('map open', () => run(`window.activeMapPath === ${json(mapPath)} && document.getElementById('map-canvas')?.hidden === false`));
    await waitUntil('the map draws its notes and its relationship', () =>
        run(`document.querySelectorAll('#map-board .map-node-box').length >= 2 && document.querySelectorAll('#map-connections .map-edge-group').length >= 1`)
    );

    // The copied note: its image loads and its PDF opens from the new place.
    const meetingPath = path.join(folderPath, MEETING_NOTE);
    await openTreeItem(meetingPath);
    await waitUntil('meeting note open', () => run(`window.activeCenterNode?.path === ${json(meetingPath)}`));
    await waitUntil('the image loads', () =>
        run(`Array.from(document.querySelectorAll('#center-node-editor-content img')).some((image) => image.complete && image.naturalWidth > 0)`)
    );
    await waitUntil('the PDF block', () => run(`Boolean(document.querySelector('#center-node-editor-content .pisi-file-block'))`));
    await run(`(() => {
        const block = document.querySelector('#center-node-editor-content .pisi-file-block');
        block.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }));
        block.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
        return true;
    })()`);
    const meeting = await readJson(meetingPath);
    const pdfPath = path.join(folderPath, meeting.pisi.sidecar, ...MEETING_PDF.split('/'));
    await waitUntil('the PDF opens', async () => (await readOpenLog()).includes('opened ' + pdfPath));

    // The property and its value came over.
    const properties = await readJson(path.join(targetPath, '.pisi', 'properties.json'));
    assert(
        properties.definitions.some((definition) => definition.id === 'prop_asama' && definition.name === 'Aşama'),
        'the property definition',
        properties
    );
    assert((await readJson(path.join(folderPath, 'Proje Planı.node'))).properties?.prop_asama?.value === 'Taslak', 'the property value');

    // The added task's reminder is planned by the desktop and shown when its time comes (§3.3).
    const reminder = await waitUntil(
        'the reminder of the added task',
        async () => (await readNotifications()).find((record) => record.taskId === reminderTaskId) || null,
        180000
    );
    assert(reminder.body === REMINDER_TITLE, 'the notification names the task', reminder);

    await assertIntegrityClean(app, 'the merge');
    const sourceAfter = await snapshotBytes(sourcePath);
    assert(json([...sourceAfter.keys()].sort()) === json([...sourceBefore.keys()].sort()), 'the source has the same files (BV1)');
    for (const [key, value] of sourceBefore) assert(sourceAfter.get(key) === value, 'the source file is unchanged (BV1): ' + key);

    console.log(
        '[E2E] Project merge passed: broken tasks.json and id collision refused without writes; preview counts, folder name, progress strip, clean Integrity in the result; Explorer, task panel, day ruler, map lines, one merged diary (open editor too), image and PDF, property, the reminder of the added task; source unchanged.'
    );
} finally {
    await pisi.stop();
    await fs.rm(tempRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
}
