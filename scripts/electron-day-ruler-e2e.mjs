import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getPisiTodayIsoDate } from '../shared/task-model.mjs';
import { assert, assertIntegrityClean, createPisiTasksE2E } from './e2e-tasks-app.mjs';

// The day ruler (docs/design-plan.md TD5) in the real app over CDP:
// - on a fresh device (Tezhip, docs/theme-removal-plan.md R5) it is along
//   the bottom of the window, two weeks from this week's Monday, today marked;
// - a click on a day opens that day's diary, and the day shows as selected;
// - a new task marks its day in place (the day buttons are not rebuilt), a
//   late open task marks its day late;
// - the previous/next week, "Today" and "Open calendar" (the task
//   workspace's calendar view);
// - Preferences turn it off (no space); the choice holds under Tezhip gece and
//   after a restart, and it comes back when turned on again.

const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'pisi-electron-day-ruler-')));
const projectPath = path.join(tempRoot, 'project');
const pisi = createPisiTasksE2E({ tempRoot, port: 9321, inspectPort: 9322 });
const { waitUntil } = pisi;

let app = null;
const run = (expression) => app.cdp.evaluate(expression);
const json = (value) => JSON.stringify(value);

const addDays = (day, days) => {
    const date = new Date(`${day}T12:00:00`);
    date.setDate(date.getDate() + days);
    return getPisiTodayIsoDate(date);
};

async function command(name, payload) {
    const result = await run(`window.runPisiTaskCommand(${json(name)}, ${json(payload)})`);
    assert(result?.ok, name, result);
    return result;
}

const RULER = `(() => {
    const app = document.getElementById('pisi-app');
    const ruler = document.getElementById('pisi-day-ruler');
    const layout = document.getElementById('main-layout');
    const box = (element) => {
        const rect = element?.getBoundingClientRect();
        return rect ? { top: Math.round(rect.top), bottom: Math.round(rect.bottom), height: Math.round(rect.height) } : null;
    };
    const days = Array.from(ruler?.querySelectorAll('.pisi-day-ruler-day') || []);
    return {
        shown: Boolean(ruler && !ruler.hidden && getComputedStyle(ruler).display !== 'none'),
        appMode: app.dataset.pisiDayRuler || '',
        app: box(app),
        layout: box(layout),
        ruler: ruler && !ruler.hidden ? box(ruler) : null,
        background: ruler ? getComputedStyle(ruler).backgroundColor : '',
        border: ruler ? getComputedStyle(ruler).borderTopStyle : '',
        month: ruler?.querySelector('.pisi-day-ruler-month')?.textContent || '',
        todayHidden: ruler?.querySelector('[data-day-ruler-action="today"]')?.hidden ?? null,
        calendarText: ruler?.querySelector('[data-day-ruler-action="calendar"]')?.textContent || '',
        days: days.map((day) => ({
            date: day.dataset.date,
            weekday: day.querySelector('.pisi-day-ruler-weekday')?.textContent || '',
            number: day.querySelector('.pisi-day-ruler-number')?.textContent || '',
            current: day.getAttribute('aria-current'),
            pressed: day.getAttribute('aria-pressed'),
            label: day.getAttribute('aria-label') || '',
            classes: Array.from(day.classList)
        }))
    };
})()`;

const ruler = () => run(RULER);
const day = (state, date) => state.days.find((item) => item.date === date);
const click = (selector) => run(`(() => { const element = document.querySelector(${json(selector)}); element?.click(); return Boolean(element); })()`);

async function choose(id) {
    await run("window.openPisiCommandCenter('preferences')");
    await waitUntil('appearance card ' + id, () => run(`Boolean(document.querySelector('.pisi-theme-option[data-theme="${id}"]'))`));
    await click(`.pisi-theme-option[data-theme="${id}"]`);
    await waitUntil('appearance ' + id, () => run(`document.querySelector('.pisi-theme-option[data-theme="${id}"]').getAttribute('aria-pressed') === 'true'`));
}

function assertNoSpace(state, label) {
    assert(!state.shown && state.appMode === '', `${label}: the ruler is not shown`, state);
    assert(state.layout.height === state.app.height, `${label}: the panels take the whole height (no space for the ruler)`, state);
}

function assertShown(state, label) {
    assert(state.shown && state.appMode === 'shown', `${label}: the ruler is shown`, state);
    assert(state.ruler.height >= 50 && state.ruler.top >= state.layout.bottom, `${label}: the ruler is under the panels`, state);
    assert(state.ruler.bottom <= state.app.bottom + 1, `${label}: the ruler is inside the window`, state);
}

try {
    await fs.mkdir(projectPath, { recursive: true });
    app = await pisi.launch(projectPath);
    const today = await run('window.getPisiTaskToday()');

    // 1-2. A fresh device opens Tezhip with the ruler: two weeks from this week's Monday, today marked, under a gold double rule.
    let state = await waitUntil('the ruler under Tezhip', () => ruler().then((value) => (value.shown ? value : null)));
    assertShown(state, 'Tezhip');
    assert(state.border === 'double', 'Tezhip: a double rule over the ruler', state);
    assert(state.days.length === 14, 'two weeks of days', state.days);
    assert(state.days[0].weekday === 'Pt' && state.days[6].weekday === 'Pz', 'the weeks start on Monday', state.days);
    assert(day(state, today)?.current === 'date', 'today is marked', state.days);
    assert(state.todayHidden === true, '"Today" is not offered while today is shown', state);
    assert(/\d{4}/.test(state.month) && state.calendarText === 'Takvimi aç', 'the month and "Open calendar"', state);
    assert(day(state, today).label.includes('Bugün'), "today's name says so", day(state, today));

    // 2b. The two weeks sit in the middle of the window: exactly when both sides have room, and only as far left as the
    // links and Pisi's corner need otherwise. The month, the arrows and the links never overlap.
    const CENTER = `(() => {
        const box = (selector) => {
            const rect = document.querySelector(selector)?.getBoundingClientRect();
            return rect ? { left: rect.left, right: rect.right } : null;
        };
        const controls = Array.from(document.querySelectorAll('#pisi-day-ruler .pisi-day-ruler-month, #pisi-day-ruler button'))
            .filter((element) => !element.hidden && element.getClientRects().length > 0 && !element.matches('.pisi-day-ruler-day'))
            .map((element) => element.getBoundingClientRect())
            .sort((a, b) => a.left - b.left);
        const corner = document.getElementById('pisi-pet-corner');
        return {
            width: innerWidth,
            track: box('#pisi-day-ruler .pisi-day-ruler-track'),
            days: box('#pisi-day-ruler .pisi-day-ruler-days'),
            overlaps: controls.some((rect, index) => index > 0 && rect.left < controls[index - 1].right),
            lastRight: Math.max(...controls.map((rect) => rect.right)),
            cornerLeft: corner && !corner.hidden ? corner.getBoundingClientRect().left : null
        };
    })()`;
    for (const width of [1760, 1440, 1100]) {
        await app.cdp.request('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        const placed = await waitUntil(`the ruler at ${width} px`, () => run(CENTER).then((value) => (value.width === width ? value : null)));
        const offset = (placed.days.left + placed.days.right) / 2 - width / 2;
        assert(!placed.overlaps, `${width} px: the month, the arrows and the links do not overlap`, placed);
        assert(placed.cornerLeft === null || placed.lastRight <= placed.cornerLeft, `${width} px: the links end left of Pisi's corner`, placed);
        if (width === 1760) assert(Math.abs(offset) <= 1, '1760 px: the two weeks are in the middle of the window', { offset, placed });
        if (width === 1440) assert(offset <= 0 && offset >= -40, '1440 px: the two weeks are in the middle, a little left for the corner', { offset, placed });
    }
    await app.cdp.request('Emulation.clearDeviceMetricsOverride');

    // 3. A click on a day opens that day's diary; the day shows as selected.
    const later = state.days.find((item) => item.date > today)?.date || state.days.at(-1).date;
    await click(`#pisi-day-ruler .pisi-day-ruler-day[data-date="${later}"]`);
    await waitUntil("the day's diary", () => run(`String(window.activeCenterNode?.path || '').replace(/\\\\/g, '/').includes(${json(later)})`), 20000);
    state = await waitUntil('the selected day', () => ruler().then((value) => (day(value, later)?.pressed === 'true' ? value : null)));
    assert(day(state, later).classes.includes('is-selected'), 'the open diary day is selected', day(state, later));

    // 4. A new task marks its day in place; a late open task marks its day late.
    await run(`document.querySelector('#pisi-day-ruler .pisi-day-ruler-day[data-date="${later}"]').dataset.e2eSame = '1'`);
    await command('task.create.v1', { task: { title: 'Cetvelde görünen iş', dueDate: later }, target: { diaryDate: later } });
    state = await waitUntil('the open-task mark', () => ruler().then((value) => (day(value, later)?.classes.includes('has-open-tasks') ? value : null)));
    assert(
        await run(`document.querySelector('#pisi-day-ruler .pisi-day-ruler-day[data-date="${later}"]').dataset.e2eSame === '1'`),
        'only the marks change: the day is not drawn again'
    );
    assert(day(state, later).label.includes('Açık görev var'), "the day's name tells the open task", day(state, later));
    const yesterday = addDays(today, -1);
    await command('task.create.v1', { task: { title: 'Dün kalan iş', dueDate: yesterday }, target: { diaryDate: yesterday } });
    if (!day(await ruler(), yesterday)) {
        await click('#pisi-day-ruler [data-day-ruler-action="previous"]');
        state = await waitUntil('the previous week', () => ruler().then((value) => (day(value, yesterday) ? value : null)));
        // On a Monday the week before still holds today (the two weeks start on this week's Monday), so "Today" stays hidden then.
        assert(state.todayHidden === Boolean(day(state, today)), '"Today" is offered exactly when today is not shown', state);
    }
    state = await waitUntil('the late mark', () => ruler().then((value) => (day(value, yesterday)?.classes.includes('is-late') ? value : null)));
    assert(day(state, yesterday).label.includes('Gecikmiş görev var'), "the late day's name says so", day(state, yesterday));

    // 5. Next and previous week, and "Today" back.
    const firstBefore = (await ruler()).days[0].date;
    await click('#pisi-day-ruler [data-day-ruler-action="next"]');
    await click('#pisi-day-ruler [data-day-ruler-action="next"]');
    await click('#pisi-day-ruler [data-day-ruler-action="next"]');
    state = await ruler();
    assert(state.days[0].date === addDays(firstBefore, 21), 'three weeks on', { firstBefore, first: state.days[0].date });
    assert(!day(state, today) && state.todayHidden === false, '"Today" is offered three weeks on', state);
    await click('#pisi-day-ruler [data-day-ruler-action="today"]');
    state = await ruler();
    assert(day(state, today)?.current === 'date' && state.todayHidden === true, '"Today" brings back this week', state);
    assert(await run("document.activeElement?.getAttribute('aria-current') === 'date'"), 'the focus goes to today');

    // 6. "Open calendar": the task workspace in its calendar view.
    await click('#pisi-day-ruler [data-day-ruler-action="calendar"]');
    await waitUntil('the task workspace calendar', () =>
        run(
            "document.getElementById('pisi-task-workspace')?.hidden === false && document.querySelector('#pisi-task-workspace [data-pisi-task-view-button=\"calendar\"]')?.getAttribute('aria-pressed') === 'true'"
        )
    );
    await run('window.closePisiTaskWorkspace()');

    // 7. Preferences turn it off (no space); off stays off under Tezhip gece and after a restart.
    await run("window.openPisiCommandCenter('preferences')");
    await waitUntil('the day ruler preference', () => run("Boolean(document.querySelector('#pisi-preference-day-ruler button'))"));
    assert(
        await run("document.querySelector('#pisi-preference-day-ruler button').getAttribute('aria-pressed') === 'true'"),
        'the preference shows the ruler on'
    );
    await click('#pisi-preference-day-ruler button');
    await waitUntil('the ruler off', () => ruler().then((value) => !value.shown));
    assertNoSpace(await ruler(), 'turned off');
    assert((await run("localStorage.getItem('pisi.dayRuler.v1')")) === 'off', 'the choice is stored on the device');
    await choose('tezhip-night');
    assert(await run("document.querySelector('#pisi-preference-day-ruler button').getAttribute('aria-pressed') === 'false'"), 'still off under Tezhip gece');
    await run('window.closePisiCommandCenter()');
    assertNoSpace(await ruler(), 'Tezhip gece, turned off');

    // A restart keeps the choice (closed like a user would, so the device preference reaches the disk).
    await pisi.stop({ graceful: true });
    app = await pisi.launch(projectPath, { keepSettings: true });
    await waitUntil('the ruler set up after a restart', () => run("Boolean(document.getElementById('pisi-day-ruler'))"));
    assertNoSpace(await ruler(), 'after a restart, turned off');

    // Turned on again, it is back under Tezhip gece with its double rule.
    await run("window.openPisiCommandCenter('preferences')");
    await waitUntil('the day ruler preference again', () => run("Boolean(document.querySelector('#pisi-preference-day-ruler button'))"));
    await click('#pisi-preference-day-ruler button');
    await run('window.closePisiCommandCenter()');
    state = await waitUntil('the ruler turned on again', () => ruler().then((value) => (value.shown ? value : null)));
    assertShown(state, 'Tezhip gece, turned on');
    assert(state.border === 'double', 'Tezhip gece: a double rule over the ruler', state);

    await assertIntegrityClean(app, 'day ruler');
    console.log(
        '[E2E] Day ruler passed: on a fresh device two weeks under Tezhip, a day opens its diary and shows selected, a task marks its day in place, a late day, weeks and Today, Open calendar, Preferences off (no space) under Tezhip gece and after a restart, on again.'
    );
} finally {
    await pisi.stop();
    await fs.rm(tempRoot, { recursive: true, force: true }).catch(() => {});
}
