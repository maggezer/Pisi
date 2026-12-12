import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getPisiTodayIsoDate } from '../shared/task-model.mjs';
import { assert, assertIntegrityClean, createPisiTasksE2E } from './e2e-tasks-app.mjs';

// Pisi's corner (docs/design-plan.md TD6) in the real app over CDP:
// - on a fresh device (Tezhip, docs/theme-removal-plan.md R5) a 168 px
//   quarter circle at the right end of the day ruler,
//   the pet in it from the sprite sheet; the right panel (its list and the
//   calendar), the ruler's controls and the center (map, editor) all end
//   outside it;
// - a click plays `happy` and leads nowhere (K8), then the pet goes on;
// - completing a task plays `happy`; renaming one does not;
// - reduced motion stands the frames still (TV5); a small window hides it;
// - Preferences → "Show Pisi" turns it off (no room kept) and on again, and
//   the choice survives a restart;
// - Tezhip gece keeps the corner; with the day ruler off there is no corner.

const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'pisi-electron-pet-corner-')));
const projectPath = path.join(tempRoot, 'project');
const pisi = createPisiTasksE2E({ tempRoot, port: 9323, inspectPort: 9324 });
const { waitUntil } = pisi;

let app = null;
const run = (expression) => app.cdp.evaluate(expression);
const json = (value) => JSON.stringify(value);
const click = (selector) => run(`(() => { const element = document.querySelector(${json(selector)}); element?.click(); return Boolean(element); })()`);

async function command(name, payload) {
    const result = await run(`window.runPisiTaskCommand(${json(name)}, ${json(payload)})`);
    assert(result?.ok, name, result);
    return result;
}

const CORNER = `(() => {
    const corner = document.getElementById('pisi-pet-corner');
    const box = (element) => {
        const rect = element?.getBoundingClientRect();
        return rect && rect.width ? { left: Math.round(rect.left), top: Math.round(rect.top), right: Math.round(rect.right), bottom: Math.round(rect.bottom), width: Math.round(rect.width), height: Math.round(rect.height) } : null;
    };
    const shown = Boolean(corner && !corner.hidden && getComputedStyle(corner).display !== 'none');
    const sprite = corner?.firstElementChild;
    const rulerControls = Array.from(document.querySelectorAll('#pisi-day-ruler > *')).filter((element) => !element.hidden).map(box).filter(Boolean);
    return {
        shown,
        appMode: document.getElementById('pisi-app').dataset.pisiPet || '',
        state: window.getPisiPetCornerState(),
        animation: corner?.dataset.petAnimation || '',
        paused: corner?.hasAttribute('data-pet-paused') ?? null,
        label: corner?.getAttribute('aria-label') || '',
        corner: shown ? box(corner) : null,
        window: { width: innerWidth, height: innerHeight },
        border: corner ? getComputedStyle(corner).borderTopStyle : '',
        sprite: sprite ? { image: getComputedStyle(sprite).backgroundImage, animation: getComputedStyle(sprite).animationName, width: getComputedStyle(sprite).width, rendering: getComputedStyle(sprite).imageRendering } : null,
        panelContent: box(document.getElementById('right-panel-content')),
        calendar: box(document.getElementById('pisi-calendar')),
        rightPanel: box(document.getElementById('right-panel')),
        center: box(document.getElementById('center-panel')),
        rulerRight: Math.max(0, ...rulerControls.map((item) => item.right)),
        panelPadding: getComputedStyle(document.getElementById('right-panel')).paddingBottom
    };
})()`;

const corner = () => run(CORNER);

async function choose(id) {
    await run("window.openPisiCommandCenter('preferences')");
    await waitUntil('appearance card ' + id, () => run(`Boolean(document.querySelector('.pisi-theme-option[data-theme="${id}"]'))`));
    await click(`.pisi-theme-option[data-theme="${id}"]`);
    await waitUntil('appearance ' + id, () => run(`document.querySelector('.pisi-theme-option[data-theme="${id}"]').getAttribute('aria-pressed') === 'true'`));
}

// A test window may be behind other windows and smaller than a desktop (Windows CI):
// it counts as in front, so the pet plays, and is as large as a laptop screen.
const LARGE = { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false };
async function prepareWindow() {
    await app.cdp.request('Emulation.setDeviceMetricsOverride', LARGE);
    await app.cdp.request('Emulation.setFocusEmulationEnabled', { enabled: true });
    await run("window.dispatchEvent(new Event('focus')), true");
}

/** Waits for the corner to be as `accept` wants; on a timeout the last state is in the error. */
async function waitForCorner(label, accept, timeoutMs) {
    let last = null;
    try {
        return await waitUntil(
            label,
            async () => {
                last = await corner();
                return accept(last) ? last : null;
            },
            timeoutMs
        );
    } catch (error) {
        throw new Error(error.message + ' State: ' + json(last));
    }
}

function assertCornerClear(state, label) {
    const { corner: box } = state;
    assert(box && box.width === 168 && box.height === 168, label + ': a 168 px corner', state);
    assert(box.right === state.window.width && box.bottom === state.window.height, label + ': at the bottom right of the window', state);
    assert(state.panelContent.bottom <= box.top && (!state.calendar || state.calendar.bottom <= box.top), label + ': the right panel ends above it', state);
    assert(state.rulerRight <= box.left, label + ': the day ruler ends left of it', state);
    assert(state.center.right <= state.rightPanel.left + 1 && state.rightPanel.left < box.left, label + ': the map and the editor end left of it', state);
}

try {
    await fs.mkdir(projectPath, { recursive: true });
    app = await pisi.launch(projectPath);
    await prepareWindow();

    // 1-2. A fresh device opens Tezhip: the corner at the right end of the day ruler, Pisi in it.
    let state = await waitForCorner('the corner under Tezhip', (value) => value.shown && value.state.playing);
    assertCornerClear(state, 'Tezhip');
    assert(state.label === 'Pisi' && state.border === 'double', 'Tezhip: the corner is a button named Pisi with the double rule', state);
    assert(
        /pisi-pet-sheet\.png/.test(state.sprite.image) && state.sprite.width === '112px' && state.sprite.rendering === 'pixelated',
        'Pisi is drawn from the sheet, twice its size, sharp',
        state
    );
    assert(['idle', 'blink', 'tail'].includes(state.animation) && !state.paused, 'Pisi is awake and playing', state);

    // 3. A click plays `happy` and leads nowhere; then Pisi goes on.
    const before = await run('window.Pisi.state.activeCenterTabId ?? document.querySelector(".center-tab.active")?.textContent ?? ""');
    await click('#pisi-pet-corner');
    state = await corner();
    assert(state.animation === 'happy', 'a click: happy', state);
    assert(
        (await run('window.Pisi.state.activeCenterTabId ?? document.querySelector(".center-tab.active")?.textContent ?? ""')) === before,
        'a click opens nothing'
    );
    await waitForCorner('happy over', (value) => value.animation !== 'happy', 6000);

    // 4. Completing a task cheers Pisi; renaming one does not.
    const today = getPisiTodayIsoDate(new Date());
    const created = await command('task.create.v1', { task: { title: 'Pisi sevinsin' }, target: { diaryDate: today } });
    const taskId = created.task?.id || created.tasks?.[0]?.id;
    assert(taskId, 'the task has an id', created);
    await command('task.update.v1', { taskId, patch: { title: 'Pisi sevinsin mi' } });
    await new Promise((resolve) => setTimeout(resolve, 400));
    assert((await corner()).animation !== 'happy', 'a new or renamed task does not cheer');
    await command('task.complete.v1', { taskId });
    await waitForCorner('happy after a completion', (value) => value.animation === 'happy');
    await waitForCorner('happy over again', (value) => value.animation !== 'happy', 6000);

    // 5. Reduced motion: the frames stand still.
    await app.cdp.request('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    assert((await corner()).sprite.animation === 'none', 'reduced motion: one frame');
    await app.cdp.request('Emulation.setEmulatedMedia', { features: [] });

    // 6. A small window: no corner, no room kept.
    await app.cdp.request('Emulation.setDeviceMetricsOverride', { width: 1180, height: 820, deviceScaleFactor: 1, mobile: false });
    state = await waitForCorner('no corner in a small window', (value) => !value.shown && value.window.width === 1180);
    assert(state.appMode === '' && !state.state.playing, 'a small window: hidden and still', state);
    await app.cdp.request('Emulation.setDeviceMetricsOverride', LARGE);
    state = await waitForCorner('the corner back', (value) => value.shown);
    assertCornerClear(state, 'back in a large window');

    // 7. Preferences: off (no room kept), and on again; kept after a restart.
    await run("window.openPisiCommandCenter('preferences')");
    await waitUntil('the Pisi preference', () => run("Boolean(document.querySelector('#pisi-preference-pet button'))"));
    assert(await run("document.querySelector('#pisi-preference-pet button').getAttribute('aria-pressed') === 'true'"), 'Pisi is on by default');
    await click('#pisi-preference-pet button');
    state = await waitForCorner('no corner after turning it off', (value) => !value.shown);
    assert(state.appMode === '' && state.panelPadding === '12px', 'off: the right panel takes its room back', state);
    assert((await run("localStorage.getItem('pisi.pet.v1')")) === 'off', 'the choice is stored on the device');
    await pisi.stop({ graceful: true });
    app = await pisi.launch(projectPath, { keepSettings: true });
    await prepareWindow();
    await waitUntil('Tezhip after a restart', () => run("document.documentElement.dataset.pisiSkin === 'tezhip'"));
    state = await waitForCorner('the corner set up after a restart', (value) => value.label);
    assert(!state.shown, 'still off after a restart', state);
    await run("window.openPisiCommandCenter('preferences')");
    await waitUntil('the Pisi preference again', () => run("Boolean(document.querySelector('#pisi-preference-pet button'))"));
    await click('#pisi-preference-pet button');
    await run('window.closePisiCommandCenter()');
    state = await waitForCorner('the corner on again', (value) => value.shown && value.state.playing);
    assertCornerClear(state, 'on again');

    // 8. Tezhip gece keeps the corner; the day ruler turned off takes the corner with it.
    await choose('tezhip-night');
    await run('window.closePisiCommandCenter()');
    state = await waitForCorner('the corner under Tezhip gece', (value) => value.shown && value.state.playing);
    assertCornerClear(state, 'Tezhip gece');
    await run("window.openPisiCommandCenter('preferences')");
    await waitUntil('the day ruler preference', () => run("Boolean(document.querySelector('#pisi-preference-day-ruler button'))"));
    await click('#pisi-preference-day-ruler button');
    await run('window.closePisiCommandCenter()');
    state = await waitForCorner('no corner without the day ruler', (value) => !value.shown);
    assert(state.appMode === '' && state.panelPadding === '12px', 'no ruler: no corner, the right panel takes its room back', state);

    await assertIntegrityClean(app, 'pet corner');
    console.log(
        '[E2E] Pet corner passed: the 168 px corner on a fresh device (Tezhip) clear of the right panel, ruler and center, a click and a completed task play happy, reduced motion, a small window, Preferences off and on, kept after a restart, Tezhip gece keeps it, none without the day ruler.'
    );
} finally {
    await pisi.stop();
    await fs.rm(tempRoot, { recursive: true, force: true }).catch(() => {});
}
