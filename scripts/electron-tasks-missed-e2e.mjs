import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { readPisiDiaryTaskSection } from '../shared/task-diary.mjs';
import { getPisiTodayIsoDate } from '../shared/task-model.mjs';
import { assert, assertIntegrityClean, countNodeIo, createPisiTasksE2E, diaryPath, readJson, sleep, storedTask } from './e2e-tasks-app.mjs';

// A late task stays on its own day (docs/task-plan.md §3.2.3, the day
// rollover), in the real app over CDP. A repeating task created three days ago
// is seen on that day and yesterday, not the day between; Pisi then opens
// today. At the opening the task comes to today, the days Pisi was open
// (its own day and yesterday) keep an open row in their diaries, the day it
// was not open gets nothing. Today's diary shows no late task. A missed day
// ticked in its own diary counts on that day: the task stays on today, and no
// diary is written. A late task that does not repeat stays on its day and,
// ticked there, is done on that day. After every step Project Integrity must
// report nothing new (GV14).

const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'pisi-electron-tasks-missed-')));
const projectPath = path.join(tempRoot, 'project');
const pisi = createPisiTasksE2E({ tempRoot, port: 9277, inspectPort: 9278 });
const { waitUntil } = pisi;

const addDays = (day, days) => {
    const date = new Date(`${day}T12:00:00`);
    date.setDate(date.getDate() + days);
    return getPisiTodayIsoDate(date);
};

let app = null;
const run = (expression) => app.cdp.evaluate(expression);
const command = (name, payload) => run(`window.runPisiTaskCommand(${JSON.stringify(name)}, ${JSON.stringify(payload)})`);
const setMainClock = (day) =>
    app.main.evaluate(day ? `(setPisiTaskServiceClock(() => new Date(${JSON.stringify(day + 'T12:00:00')})), true)` : '(setPisiTaskServiceClock(null), true)', {
        page: false
    });
const EDITOR = "document.getElementById('center-node-editor-content')";
const row = (taskId) => `${EDITOR}.querySelector('[data-pisi-task-row="${taskId}"]')`;
const box = (taskId) => `${EDITOR}.querySelector('[data-pisi-task-check="${taskId}"]')`;
const sectionIds = async (day) => {
    try {
        return readPisiDiaryTaskSection((await readJson(diaryPath(projectPath, day))).content).taskIds;
    } catch {
        return [];
    }
};

async function openDiary(day) {
    await run(`window.openPisiDiaryForDate(${JSON.stringify(day)})`);
    await waitUntil('diary ' + day, () => run(`window.activeCenterNode?.metadata?.diaryDate === ${JSON.stringify(day)}`));
    await waitUntil('diary section drawn', () => run(`Boolean(${EDITOR}.querySelector(':scope > .pisi-diary-tasks .pisi-diary-task-add'))`));
}

const rowState = (taskId) =>
    run(`(() => {
        const row = ${row(taskId)};
        const box = ${box(taskId)};
        return row ? { missed: row.classList.contains('pisi-task-missed'), done: row.classList.contains('pisi-task-done'), mark: box?.textContent, disabled: box?.getAttribute('aria-disabled') === 'true' } : null;
    })()`);

try {
    await fs.mkdir(projectPath, { recursive: true });
    app = await pisi.launch(projectPath);
    const today = await run('window.getPisiTaskToday()');
    const [threeDaysAgo, twoDaysAgo, yesterday] = [addDays(today, -3), addDays(today, -2), addDays(today, -1)];

    // Three days ago: a daily task and a task that does not repeat (due two days ago) are made.
    await setMainClock(threeDaysAgo);
    const daily = (await command('task.create.v1', { task: { title: 'Spor', repeat: 'daily', dueDate: threeDaysAgo }, target: { diaryDate: threeDaysAgo } }))
        .task;
    const once = (await command('task.create.v1', { task: { title: 'Ödev', dueDate: twoDaysAgo }, target: { diaryDate: twoDaysAgo } })).task;
    // Yesterday Pisi was open (the day before, it was not): the task came to yesterday; its own day, seen when it was made, stays.
    await setMainClock(yesterday);
    const first = await command('task.rollover.v1', {});
    assert(first?.ok && first.changed && first.activeDay === null, 'the first rollover knows no earlier day', first);
    let stored = await storedTask(projectPath, daily.id);
    assert(stored.dueDate === yesterday && JSON.stringify(stored.missed) === JSON.stringify([threeDaysAgo]), 'yesterday: the task came to yesterday', stored);
    await setMainClock(null);
    await assertIntegrityClean(app, 'yesterday');

    // Today Pisi opens: the rollover runs by itself and the last day Pisi was open (yesterday) keeps its row.
    await pisi.stop();
    app = await pisi.launch(projectPath, { keepSettings: true });
    stored = await waitUntil('the rollover at the opening', async () => {
        const task = await storedTask(projectPath, daily.id);
        return task?.dueDate === today ? task : null;
    });
    assert(JSON.stringify(stored.missed) === JSON.stringify([threeDaysAgo, yesterday]), 'the days Pisi was open are missed, not the day between', stored);
    assert(stored.status === 'todo' && stored.completions.length === 0, 'nothing is completed', stored);
    assert((await storedTask(projectPath, once.id)).dueDate === twoDaysAgo, 'a task that does not repeat stays on its day');
    assert((await sectionIds(yesterday)).includes(daily.id) && (await sectionIds(threeDaysAgo)).includes(daily.id), 'the missed days list the task');
    assert(!(await sectionIds(twoDaysAgo)).includes(daily.id), 'the day Pisi was not open does not list it');
    assert(JSON.stringify(await sectionIds(today)) === JSON.stringify([daily.id]), "today's section is only today's occurrence", await sectionIds(today));
    await assertIntegrityClean(app, 'the opening');
    {
        const { result, io } = await countNodeIo(app, () => command('task.rollover.v1', {}));
        assert(result?.ok && !result.changed && result.activeDay === yesterday, 'a second rollover the same day finds nothing', result);
        assert(io.writes.length === 0 && io.taskStoreWrites.length === 0, 'a rollover that finds nothing writes nothing', io);
    }

    // Today's diary: today's occurrence, open; no late task.
    await openDiary(today);
    let state = await rowState(daily.id);
    assert(state && !state.done && !state.missed && state.mark === '☐', "today's row is open", state);
    assert(!(await run(`Boolean(${row(once.id)})`)), "today's diary does not show the late task");
    assert(!(await run(`Boolean(${EDITOR}.querySelector('.pisi-diary-overdue'))`)), 'there is no overdue group');

    // Yesterday's diary: the missed row is open; ticked there it counts on yesterday, the task stays on today, no diary is written.
    await openDiary(yesterday);
    state = await rowState(daily.id);
    assert(state && state.missed && !state.done && !state.disabled, "yesterday's row is open and can be ticked", state);
    {
        const { io } = await countNodeIo(app, async () => {
            await run(`${box(daily.id)}.click()`);
            return waitUntil('the missed day completed', async () => (await storedTask(projectPath, daily.id)).completions.length === 1);
        });
        stored = await storedTask(projectPath, daily.id);
        const entry = stored.completions[0];
        assert(
            entry.date === yesterday && entry.dueDate === yesterday && stored.dueDate === today,
            'the completion is on yesterday, the task stays on today',
            stored
        );
        assert(io.writes.length === 0, 'a missed day completion writes no diary', io);
    }
    state = await waitUntil('the row is ticked', async () => ((await rowState(daily.id))?.done ? rowState(daily.id) : null));
    assert(state.mark === '☑' && !state.disabled, 'a missed day completion can be taken back', state);
    await assertIntegrityClean(app, 'missed day ticked');
    await run(`${box(daily.id)}.click()`);
    await waitUntil('the missed day open again', async () => (await storedTask(projectPath, daily.id)).completions.length === 0);
    stored = await storedTask(projectPath, daily.id);
    assert(stored.dueDate === today && stored.missed.includes(yesterday), 'taking it back opens the day again; the task stays on today', stored);
    await assertIntegrityClean(app, 'missed day taken back');

    // The task that does not repeat: ticked in its own diary, it is done on that day.
    await openDiary(twoDaysAgo);
    assert(!(await run(`Boolean(${row(daily.id)})`)), 'the day Pisi was not open has no row for the repeat');
    await run(`${box(once.id)}.click()`);
    stored = await waitUntil('the late task done', async () => {
        const task = await storedTask(projectPath, once.id);
        return task?.status === 'done' ? task : null;
    });
    assert(stored.completedOn === twoDaysAgo, 'it is done on its own day', stored);
    await sleep(200);
    await assertIntegrityClean(app, 'late task done on its day');

    console.log('[E2E] Late tasks stay on their day: rollover at the opening, missed rows, completion on the row day; Integrity clean after each step.');
} catch (error) {
    console.error(pisi.logs().slice(-6000));
    throw error;
} finally {
    await pisi.stop();
    await fs.rm(tempRoot, { recursive: true, force: true }).catch(() => {});
}
