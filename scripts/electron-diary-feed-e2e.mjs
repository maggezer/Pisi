import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { assert, assertIntegrityClean, createPisiTasksE2E, diaryPath, readJson } from './e2e-tasks-app.mjs';

// The diary feed (shared/diary-feed.mjs, renderer/calendar/pisi-diary-feed.mjs) in the real app over CDP:
// - "Günlükler" on the day ruler opens it as a center tab of its own;
// - the days are newest first with their long date, only what the user wrote:
//   the task section is not shown, a day with only tasks is left out, a Sheet
//   is a card;
// - scrolling or "Older diary days" loads the next page;
// - the command palette's "Günlükleri aç" opens it too;
// - a day's date opens that day's diary in the editor and the feed closes;
// - nothing is written: every diary file stays byte for byte as it was.
// The panel calendar is gone (docs: pisi-update.md 17-12-2026):
// - no calendar and no dock zone in the side panels; the right panel's content
//   reaches down to the panel's own bottom padding;
// - "Bugünün günlüğü" in the command palette opens (and creates) today's diary,
//   and the day ruler marks today's diary without being drawn again;
// - the old calendar's per-project device settings are removed at start-up.

const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'pisi-electron-diary-feed-')));
const projectPath = path.join(tempRoot, 'project');
const pisi = createPisiTasksE2E({ tempRoot, port: 9351, inspectPort: 9352 });
const { waitUntil } = pisi;

let app = null;
const run = (expression) => app.cdp.evaluate(expression);
const json = (value) => JSON.stringify(value);
const click = (selector) => run(`(() => { const element = document.querySelector(${json(selector)}); element?.click(); return Boolean(element); })()`);
const paragraph = (id, text) => `<div class="pisi-editor-block" data-pisi-block-id="blk_${id}" data-pisi-block-type="paragraph">${text}</div>`;
// 25 written days (more than one page of 20) in December 2026, the 10th with only a task.
const writtenDays = Array.from({ length: 25 }, (_, index) => `2026-12-${String(index + 1).padStart(2, '0')}`).filter((day) => day !== '2026-12-10');

const FEED = `(() => {
    const feed = document.getElementById('pisi-diary-feed');
    const days = Array.from(feed?.querySelectorAll('.pisi-diary-feed-day') || []);
    return {
        open: Boolean(feed && !feed.hidden),
        busy: feed?.querySelector('.pisi-diary-feed-list')?.getAttribute('aria-busy') || '',
        tab: document.querySelector('#center-tabs .pisi-diary-feed-tab.active .center-tab-title')?.textContent || '',
        more: Boolean(feed && !feed.querySelector('.pisi-diary-feed-more').hidden),
        days: days.map((day) => ({
            date: day.dataset.date,
            title: day.querySelector('.pisi-diary-feed-date')?.textContent || '',
            text: day.querySelector('.pisi-diary-feed-body')?.textContent || '',
            tasks: day.querySelectorAll('.pisi-diary-tasks, [data-pisi-task-ref]').length,
            cards: day.querySelectorAll('.pisi-diary-feed-placeholder').length,
            editable: day.querySelectorAll('[contenteditable]').length
        }))
    };
})()`;
const feed = () => run(FEED);
const loaded = (count) => () => feed().then((value) => (value.open && value.busy === 'false' && value.days.length === count ? value : null));

async function readDiaries() {
    const names = (await fs.readdir(path.join(projectPath, 'diary'))).filter((name) => name.endsWith('.node')).sort();
    return Promise.all(names.map(async (name) => [name, await fs.readFile(path.join(projectPath, 'diary', name), 'utf8')]));
}

try {
    await fs.mkdir(projectPath, { recursive: true });
    app = await pisi.launch(projectPath);

    // The days are written through the app (diaries made by the app), then their content is set on disk.
    const task = await run(
        `window.runPisiTaskCommand('task.create.v1', { task: { title: 'Yalnız görev günü', dueDate: '2026-12-10' }, target: { diaryDate: '2026-12-10' } })`
    );
    assert(task?.ok, 'a task on the 10th', task);
    for (const day of writtenDays) {
        const made = await run(`window.pisiProject.getOrCreateDiaryNode(window.currentProjectFolder, ${json(day)})`);
        assert(made?.ok, `diary ${day}`, made);
        const data = await readJson(diaryPath(projectPath, day));
        let content = paragraph('a', `Yazı ${day}`);
        if (day === '2026-12-24')
            content += `<div class="pisi-editor-block pisi-sheet-block" data-pisi-block-id="blk_s"><table data-pisi-sheet=""><tr><td>1</td></tr></table></div>`;
        if (day === '2026-12-25') content += '<h2 class="pisi-editor-block" data-pisi-block-id="blk_h" data-pisi-block-type="heading2">Noel</h2>';
        await fs.writeFile(
            diaryPath(projectPath, day),
            JSON.stringify({ ...data, content: content + String(data.content).replace(/^<div><br><\/div>/, '') }),
            'utf8'
        );
    }
    const tenth = await readJson(diaryPath(projectPath, '2026-12-10'));
    assert(String(tenth.content).includes('data-pisi-task-ref'), 'the 10th holds only its task section', tenth.content);
    await run('window.refreshPisiDiaryDates()');
    const before = await readDiaries();

    // 1. "Günlükler" on the day ruler opens the feed as a tab of its own, newest first, one page.
    await waitUntil('the ruler', () => run(`Boolean(document.querySelector('#pisi-day-ruler [data-day-ruler-action="diaries"]'))`));
    assert((await run(`document.querySelector('#pisi-day-ruler [data-day-ruler-action="diaries"]').textContent`)) === 'Günlükler', 'the ruler names it');
    await click('#pisi-day-ruler [data-day-ruler-action="diaries"]');
    let state = await waitUntil('the first page', loaded(20));
    assert(state.tab === 'Günlükler', 'the feed has its own active tab', state);
    assert(state.days[0].date === '2026-12-25' && state.days[0].title === '25 Aralık 2026 Cuma', 'newest first, with its long date', state.days[0]);
    assert(state.days[0].text.includes('Noel'), 'a heading of the day is shown', state.days[0]);
    assert(state.days[1].date === '2026-12-24' && state.days[1].cards === 1, 'a Sheet is a card', state.days[1]);
    assert(
        state.days.every((item) => item.tasks === 0 && item.editable === 0),
        'no task section and nothing editable',
        state.days
    );
    assert(!state.days.some((item) => item.date === '2026-12-10'), 'a day with only tasks is left out', state.days);
    assert(state.more, 'older days are offered', state);

    // 2. The next page: scrolling to the end (or the button) brings the older days.
    await run(`document.querySelector('#pisi-diary-feed').scrollTop = 1e6`);
    state = await waitUntil('the second page', loaded(24)).catch(async () => {
        await click('#pisi-diary-feed [data-pisi-diary-feed-action="more"]');
        return waitUntil('the second page by the button', loaded(24));
    });
    assert(state.days.at(-1).date === '2026-12-01' && !state.more, 'down to the oldest day, nothing more offered', state);

    // 3. A day's date opens that day in the editor; the feed closes.
    await click('#pisi-diary-feed [data-pisi-diary-feed-date="2026-12-15"]');
    await waitUntil("the day's diary", () => run(`String(window.activeCenterNode?.path || '').replace(/\\\\/g, '/').endsWith('diary/2026-12-15.node')`), 20000);
    state = await feed();
    assert(!state.open && !state.tab, 'the feed closed with its tab', state);

    // 4. The command palette opens it again.
    await run("window.runPisiCommand('diary.feed')");
    await waitUntil('the feed from the command palette', loaded(20));

    // 5. The task workspace takes its place; nothing was written.
    await run('window.openPisiTaskWorkspace()');
    state = await feed();
    assert(!state.open, 'the task workspace closes the feed', state);
    await run('window.closePisiTaskWorkspace()');
    const after = await readDiaries();
    assert(
        json(after.filter(([name]) => name !== '2026-12-15.node')) === json(before.filter(([name]) => name !== '2026-12-15.node')),
        'the feed writes no diary'
    );

    await assertIntegrityClean(app, 'diary feed');

    // 6. No panel calendar: nothing of it in the side panels, the right panel's content fills the panel.
    const panels = await run(`(() => {
        const panel = document.getElementById('right-panel').getBoundingClientRect();
        const content = document.getElementById('right-panel-content').getBoundingClientRect();
        const padding = parseFloat(getComputedStyle(document.getElementById('right-panel')).paddingBottom);
        return {
            calendar: document.querySelectorAll('#pisi-calendar, .pisi-calendar-dock-zone, [data-calendar-action]').length,
            gap: Math.round(panel.bottom - padding - content.bottom)
        };
    })()`);
    assert(panels.calendar === 0, 'no panel calendar and no dock zone', panels);
    assert(Math.abs(panels.gap) <= 1, 'the right panel content reaches the panel bottom', panels);

    // 7. "Bugünün günlüğü" opens today's diary; the ruler marks it in place.
    const today = await run(
        `(() => { const now = new Date(); return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-'); })()`
    );
    const rulerDay = `#pisi-day-ruler .pisi-day-ruler-day[data-date=${json(today)}]`;
    const hadDiary = (await run('window.getPisiDiaryDates()')).includes(today);
    await run(`(document.querySelector(${json(rulerDay)}).dataset.e2eKeep = '1', true)`);
    await run("window.runPisiCommand('diary.today')");
    await waitUntil(
        "today's diary",
        () => run(`String(window.activeCenterNode?.path || '').replace(/\\\\/g, '/').endsWith(${json(`diary/${today}.node`)})`),
        20000
    );
    assert((await run('window.getPisiDiaryDates()')).includes(today), 'today is among the diary days', today);
    if (!hadDiary)
        await waitUntil("today's diary mark on the ruler", () =>
            run(`(() => {
                const button = document.querySelector(${json(rulerDay)});
                return button.dataset.e2eKeep === '1' && ['has-diary', 'has-open-tasks', 'has-done-tasks'].some((name) => button.classList.contains(name));
            })()`)
        );
    await assertIntegrityClean(app, "today's diary");

    // 8. The old calendar's device settings are removed at start-up.
    await run(`(localStorage.setItem('pisiCalendarState:' + encodeURIComponent(window.currentProjectFolder), '{"dock":"right"}'), true)`);
    await pisi.stop({ graceful: true });
    app = await pisi.launch(projectPath, { keepSettings: true });
    await waitUntil('the app again', () => run(`Boolean(document.getElementById('pisi-day-ruler'))`));
    const legacy = await run(`Object.keys(localStorage).filter((key) => key.startsWith('pisiCalendarState:'))`);
    assert(legacy.length === 0, 'the old calendar settings are gone', legacy);

    console.log(
        '[E2E] Diary feed passed: the ruler opens a tab of its own, newest first with long dates, no task section, task-only day left out, Sheet as a card, next page on scroll, a date opens its day, the command palette, nothing written; no panel calendar, "Bugünün günlüğü" with the ruler mark in place, old calendar settings removed.'
    );
} finally {
    await pisi.stop();
    await fs.rm(tempRoot, { recursive: true, force: true }).catch(() => {});
}
