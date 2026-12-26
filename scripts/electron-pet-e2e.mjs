import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getPisiTodayIsoDate } from '../shared/task-model.mjs';
import { assert, assertIntegrityClean, createPisiTasksE2E } from './e2e-tasks-app.mjs';

// Pisi (docs/design-plan.md TD10) in the real app over CDP:
// - on a fresh device Misket stands on the day ruler's top line, drawn from
//   its sheet; the ruler and the right panel keep their whole room;
// - only the cat takes clicks, the map's controls lie above it, and what
//   scrolls behind it can be scrolled clear of it (TV6);
// - a click plays `happy` and leads nowhere (K8); completing a task plays it
//   too, renaming one does not;
// - dragged with the mouse it hangs from the pointer, and it falls back onto
//   the line when let go, also from below the line;
// - typing makes it sit and leaves the editor its focus; reduced motion
//   stands the frames still (TV5);
// - Preferences chooses Misket, Van or none, and the choice survives a
//   restart; without the day ruler there is no cat.

const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'pisi-electron-pet-')));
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

const PET = `(() => {
    const lane = document.getElementById('pisi-pet');
    const body = lane?.querySelector('.pisi-pet-body');
    const sprite = lane?.querySelector('.pisi-pet-sprite');
    const box = (element) => {
        const rect = element?.getBoundingClientRect();
        return rect && rect.width ? { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height } : null;
    };
    const style = sprite ? getComputedStyle(sprite) : null;
    return {
        ...window.getPisiPetState(),
        kind: lane?.dataset.petKind || '',
        paused: lane?.hasAttribute('data-pet-paused') ?? null,
        label: body?.getAttribute('aria-label') || '',
        body: box(body),
        sprite: style ? { image: style.backgroundImage, animation: style.animationName, width: style.width, height: style.height, rendering: style.imageRendering } : null,
        ruler: box(document.getElementById('pisi-day-ruler')),
        window: { width: innerWidth, height: innerHeight },
        panelPadding: getComputedStyle(document.getElementById('right-panel')).paddingBottom,
        scrollWidth: document.documentElement.scrollWidth
    };
})()`;

const pet = () => run(PET);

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

/** Waits for the pet to be as `accept` wants; on a timeout the last state is in the error. */
async function waitForPet(label, accept, timeoutMs) {
    let last = null;
    try {
        return await waitUntil(
            label,
            async () => {
                last = await pet();
                return accept(last) ? last : null;
            },
            timeoutMs
        );
    } catch (error) {
        throw new Error(error.message + ' State: ' + json(last));
    }
}

const mouse = (type, x, y, buttons = 1) => app.cdp.request('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const CAPTURE = process.env.PISI_PET_CAPTURE || '';
async function shot(name) {
    if (!CAPTURE) return;
    const { data } = await app.cdp.request('Page.captureScreenshot', { format: 'png' });
    await fs.mkdir(CAPTURE, { recursive: true });
    await fs.writeFile(path.join(CAPTURE, name + '.png'), Buffer.from(data, 'base64'));
}

function assertOnLine(state, label) {
    assert(state.body && Math.abs(state.body.bottom - state.ruler.top) <= 1 && state.y === 0, label + ": on the ruler's top line", state);
    assert(state.body.left >= 0 && state.body.right <= state.window.width, label + ': inside the window', state);
    assert(state.scrollWidth <= state.window.width, label + ': the window does not scroll', state);
}

/** Picks Pisi up in the middle of its body, moves it over `points` and lets go. */
async function drag(points, { check = async (_held) => {} } = {}) {
    const { body } = await pet();
    const [x, y] = [body.left + body.width / 2, body.top + body.height / 2];
    await mouse('mousePressed', x, y);
    for (const point of points) await mouse('mouseMoved', point.x, point.y);
    await pause(600);
    await check(await pet());
    await mouse('mouseReleased', points.at(-1).x, points.at(-1).y, 0);
}

try {
    await fs.mkdir(projectPath, { recursive: true });
    app = await pisi.launch(projectPath);
    await prepareWindow();

    // 1. A fresh device: Misket on the ruler's top line; no room is kept for it.
    let state = await waitForPet('Misket on the ruler', (value) => value.shown && value.playing && value.maxX === value.window.width - 84);
    assertOnLine(state, 'a fresh device');
    assert(state.label === 'Pisi' && state.choice === 'misket' && !state.paused, 'a button named Pisi', state);
    assert(
        /pisi-pet-misket\.png/.test(state.sprite.image) &&
            state.sprite.width === '84px' &&
            state.sprite.height === '76px' &&
            state.sprite.rendering === 'pixelated',
        'drawn from its sheet, one pixel to a px, sharp',
        state
    );
    assert(state.panelPadding === '12px' && state.maxX === state.window.width - 84, 'the panel keeps its room and the line is as wide as the window', state);
    await shot('1-line');

    // 2. Only the cat takes clicks; the map's controls lie above it.
    const hits = await run(`(() => {
        const body = document.querySelector('.pisi-pet-body').getBoundingClientRect();
        const at = (x, y) => Boolean(document.elementFromPoint(x, y)?.closest('#pisi-pet'));
        const zoom = document.getElementById('map-zoom-controls');
        return {
            cat: at(body.left + body.width / 2, body.top + body.height / 2),
            above: at(body.left + body.width / 2, body.top - 12),
            beside: at(body.right + 14, body.top + body.height / 2),
            zoom: Number(getComputedStyle(zoom).zIndex) > Number(getComputedStyle(document.getElementById('pisi-pet')).zIndex)
        };
    })()`);
    assert(hits.cat && !hits.above && !hits.beside && hits.zoom, 'only the cat takes clicks', hits);

    // 3. A click plays `happy` and leads nowhere; then Pisi goes on.
    const openTab = () => run('window.Pisi.state.activeCenterTabId ?? document.querySelector(".center-tab.active")?.textContent ?? ""');
    const before = await openTab();
    await click('.pisi-pet-body');
    state = await pet();
    assert(state.animation === 'happy', 'a click: happy', state);
    assert((await openTab()) === before, 'a click opens nothing');
    await waitForPet('happy over', (value) => value.animation !== 'happy', 6000);

    // 4. Completing a task cheers Pisi; renaming one does not.
    const today = getPisiTodayIsoDate(new Date());
    const created = await command('task.create.v1', { task: { title: 'Pisi sevinsin' }, target: { diaryDate: today } });
    const taskId = created.task?.id || created.tasks?.[0]?.id;
    assert(taskId, 'the task has an id', created);
    await command('task.update.v1', { taskId, patch: { title: 'Pisi sevinsin mi' } });
    await pause(400);
    assert((await pet()).animation !== 'happy', 'a new or renamed task does not cheer');
    await command('task.complete.v1', { taskId });
    await waitForPet('happy after a completion', (value) => value.animation === 'happy');
    await waitForPet('happy over again', (value) => value.animation !== 'happy', 6000);

    // 5. Dragged with the mouse it hangs from the pointer; let go, it falls onto the line there.
    await drag(
        [
            { x: 700, y: 500 },
            { x: 640, y: 300 }
        ],
        {
            check: async (held) => {
                assert(held.held && ['lift', 'held', 'swing', 'fling'].includes(held.animation), 'held by the pointer', held);
                assert(held.body.left < 640 && held.body.right > 640 && held.body.bottom > 300 && held.body.bottom < 460, 'it hangs from the pointer', held);
                await shot('2-held');
            }
        }
    );
    state = await waitForPet('landed', (value) => !value.held && value.y === 0);
    assertOnLine(state, 'dropped');
    assert(Math.abs(state.body.left + state.body.width / 2 - 640) < 60, 'it lands where it was let go', state);
    assert(state.animation !== 'happy', 'a drag is not a click', state);
    await shot('3-landed');
    await drag([
        { x: 500, y: 700 },
        { x: 420, y: 880 }
    ]);
    state = await waitForPet('back from below the line', (value) => !value.held && value.y === 0);
    assertOnLine(state, 'dropped on the ruler');

    // 6. Typing: Pisi sits, and a click on it leaves the editor its focus. The note scrolls clear of the cat.
    await run(`window.openPisiDiaryForDate(${json(today)})`);
    const EDITOR = "document.querySelector('#center-node-editor-content')";
    await waitUntil('the diary', () => run(`Boolean(${EDITOR}?.isContentEditable && ${EDITOR}.getClientRects().length)`), 20000);
    await run(`${EDITOR}.focus()`);
    for (let index = 0; index < 5; index += 1) {
        await app.cdp.request('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Shift', code: 'ShiftLeft' });
        await app.cdp.request('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Shift', code: 'ShiftLeft' });
        state = await pet();
        assert(!['walk', 'run', 'dash', 'jump'].includes(state.animation), 'it does not walk while the user types', state);
        await pause(200);
    }
    await mouse('mousePressed', state.body.left + state.body.width / 2, state.body.top + state.body.height / 2);
    await mouse('mouseReleased', state.body.left + state.body.width / 2, state.body.top + state.body.height / 2, 0);
    assert((await pet()).animation === 'happy', 'a real click: happy');
    assert(await run(`${EDITOR}.contains(document.activeElement)`), 'the editor keeps its focus');
    const clear = await run(`(() => {
        const scroller = document.getElementById('center-node-editor');
        return parseFloat(getComputedStyle(scroller, '::after').height);
    })()`);
    assert(clear >= state.body.height, 'the note can be scrolled clear of the cat', { clear, state });
    await shot('4-editor');

    // 7. Reduced motion: the frames stand still.
    await app.cdp.request('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    state = await waitForPet('it sits', (value) => value.animation === 'idle');
    assert(state.sprite.animation === 'none', 'reduced motion: one frame', state);
    await app.cdp.request('Emulation.setEmulatedMedia', { features: [] });

    // 8. A small window: Pisi stays on the shorter line.
    await app.cdp.request('Emulation.setDeviceMetricsOverride', { width: 900, height: 600, deviceScaleFactor: 1, mobile: false });
    state = await waitForPet('the shorter line', (value) => value.maxX === 900 - 84);
    assertOnLine(state, 'a small window');
    await app.cdp.request('Emulation.setDeviceMetricsOverride', LARGE);

    // 9. Preferences: Van, then none; kept after a restart; and Misket again.
    const choice = (name) => `#pisi-preference-pet button[data-pet="${name}"]`;
    const openPreferences = async () => {
        await run("window.openPisiCommandCenter('preferences')");
        await waitUntil('the Pisi preference', () => run(`Boolean(document.querySelector(${json(choice('off'))}))`));
    };
    await openPreferences();
    assert((await run(`document.querySelector(${json(choice('misket'))}).getAttribute('aria-pressed')`)) === 'true', 'Misket is chosen by default');
    await shot('5-preferences');
    await click(choice('van'));
    state = await waitForPet('Van', (value) => value.kind === 'van' && /pisi-pet-van\.png/.test(value.sprite.image));
    await click(choice('off'));
    state = await waitForPet('no cat after turning it off', (value) => !value.shown && !value.body);
    assert(!state.playing && (await run("document.getElementById('pisi-app').dataset.pisiPet ?? ''")) === '', 'off: nothing runs', state);
    assert((await run("localStorage.getItem('pisi.pet.v1')")) === 'off', 'the choice is stored on the device');
    await pisi.stop({ graceful: true });
    app = await pisi.launch(projectPath, { keepSettings: true });
    await prepareWindow();
    state = await waitForPet('set up after a restart', (value) => value.label);
    assert(!state.shown, 'still off after a restart', state);
    await openPreferences();
    await click(choice('van'));
    await run('window.closePisiCommandCenter()');
    state = await waitForPet('Van on the line', (value) => value.shown && value.playing && value.maxX === value.window.width - 84);
    assertOnLine(state, 'on again');

    // 10. Tezhip gece keeps the cat; the day ruler turned off takes it along.
    await choose('tezhip-night');
    await run('window.closePisiCommandCenter()');
    assertOnLine(await waitForPet('Van under Tezhip gece', (value) => value.shown && value.playing), 'Tezhip gece');
    await shot('6-night');
    await run("window.openPisiCommandCenter('preferences')");
    await waitUntil('the day ruler preference', () => run("Boolean(document.querySelector('#pisi-preference-day-ruler button'))"));
    await click('#pisi-preference-day-ruler button');
    await run('window.closePisiCommandCenter()');
    await waitForPet('no cat without the day ruler', (value) => !value.shown && !value.body);

    await assertIntegrityClean(app, 'pet');
    console.log(
        "[E2E] Pet passed: Misket on the day ruler's line on a fresh device, only the cat takes clicks, a click and a completed task play happy, dragged and dropped with the mouse, sits while typing, reduced motion, a small window, Van and none in Preferences kept after a restart, Tezhip gece, none without the day ruler."
    );
} finally {
    await pisi.stop();
    await fs.rm(tempRoot, { recursive: true, force: true }).catch(() => {});
}
