import { registerModule } from '../core/module-registry.mjs';
import { PISI_PET_ANIMATIONS, normalizePisiPetChoice } from '../../shared/pet-model.mjs';
import { createPisiPetRunner } from '../../shared/pet-runner.mjs';
import { PISI_PET_STORAGE_KEY, isPisiPetPlaying, isPisiPetShown, isPisiTaskNewlyCompleted } from './pisi-pet-core.mjs';

// Pisi (docs/design-plan.md TD10, §3.5): a pixel cat on the day ruler's top
// line. It sits, walks, plays and sleeps there; what it does and where it
// goes is shared/pet-runner.mjs's, as on the phone. The frames are one sprite
// sheet per cat (assets/pet/) with one description, read at run time and
// stepped through by a CSS `steps()` animation, so a new sheet that keeps the
// contract needs no code (TV9).
//
// - It lies over the bottom of the panels and takes no room; only the cat's
//   own body takes clicks, and the map's controls lie above it.
// - A click plays `happy` and leads nowhere (K8); a task completed here plays
//   it too. Held and dragged it hangs from the pointer anywhere in the window
//   and falls back onto the line when let go.
// - While the user types it sits still. It plays only while the window can be
//   seen and is in front (TV5). With reduced motion it sits on one frame.
// - Preferences → "Pisi" chooses the cat or none; the choice is the device's
//   (`pisi.pet.v1`), never the project's (TV1).

const PISI_PET_SHEET_URL = 'assets/pet/pisi-pet-sheet.json';

const pisiPetState = { runner: null, body: null, lane: null, shown: false, playing: false, turn: 0, tasks: new Map() };

function readPisiPetStoredChoice() {
    try {
        return localStorage.getItem(PISI_PET_STORAGE_KEY);
    } catch {
        return null;
    }
}

/** The cat the user chose, or 'off'. The pet also needs the day ruler. */
function getPisiPetChoice() {
    return normalizePisiPetChoice(readPisiPetStoredChoice());
}

/** Stores the user's choice and applies it. */
function setPisiPetChoice(choice) {
    try {
        localStorage.setItem(PISI_PET_STORAGE_KEY, normalizePisiPetChoice(choice));
    } catch (error) {
        console.warn('[PISI] Pisi tercihi kaydedilemedi:', error);
    }
    syncPisiPet();
    return getPisiPetChoice();
}

function applyPisiPetLabel() {
    pisiPetState.body?.setAttribute('aria-label', window.pisiI18n?.translate?.('Pisi') || 'Pisi');
}

/** Shows what the runner says: the pet's place and the animation's row and frames as CSS variables. */
function drawPisiPet(sheet, { animation, rounds, turn, x, y, flip, held }) {
    const { body } = pisiPetState;
    const place = body.parentElement;
    place.style.transform = `translate(${x}px, ${y}px)`;
    body.style.transform = flip ? 'scaleX(-1)' : '';
    pisiPetState.lane.classList.toggle('is-held', held);
    if (turn === pisiPetState.turn) return;
    pisiPetState.turn = turn;
    const entry = sheet.animations[animation];
    const sprite = body.firstElementChild;
    body.dataset.petAnimation = animation;
    sprite.style.setProperty('--pisi-pet-row', String(entry.row));
    sprite.style.setProperty('--pisi-pet-start', String(entry.start));
    sprite.style.setProperty('--pisi-pet-frames', String(entry.frames));
    sprite.style.setProperty('--pisi-pet-frame-ms', String(entry.frameDurationMs));
    sprite.style.setProperty('--pisi-pet-rounds', rounds === null ? 'infinite' : String(rounds));
    // The animation starts at its first frame.
    sprite.style.animationName = 'none';
    void sprite.offsetWidth;
    sprite.style.animationName = '';
}

/** Taps, and picking the pet up with the pointer. */
function bindPisiPetPointer(lane, body, runner) {
    const pointOf = (event) => {
        const line = lane.getBoundingClientRect();
        return { x: event.clientX - line.left, y: event.clientY - line.bottom };
    };
    let dragged = false;
    // The editor keeps its caret: a pointer on the pet takes no focus.
    body.addEventListener('mousedown', (event) => event.preventDefault());
    body.addEventListener('pointerdown', (event) => {
        dragged = false;
        if (event.button === 0 && runner.press(pointOf(event))) body.setPointerCapture(event.pointerId);
    });
    body.addEventListener('pointermove', (event) => runner.moveTo(pointOf(event)));
    const release = () => {
        dragged = runner.release() || dragged;
    };
    body.addEventListener('pointerup', release);
    body.addEventListener('pointercancel', release);
    body.addEventListener('lostpointercapture', release);
    body.addEventListener('click', () => {
        if (!dragged) runner.cheer();
        dragged = false;
    });
}

function createPisiPetElements(sheet) {
    const lane = document.createElement('div');
    lane.id = 'pisi-pet';
    lane.className = 'pisi-pet';
    lane.hidden = true;
    lane.dataset.petPaused = '';
    const place = document.createElement('div');
    place.className = 'pisi-pet-place';
    const body = document.createElement('button');
    body.type = 'button';
    body.className = 'pisi-pet-body';
    const sprite = document.createElement('span');
    sprite.className = 'pisi-pet-sprite';
    sprite.setAttribute('aria-hidden', 'true');
    body.append(sprite);
    place.append(body);
    lane.append(place);
    const size = Math.max(1, Math.round(Number(sheet.displayScale) || 1));
    const sizes = {
        size,
        'frame-w': `${sheet.frameWidth}px`,
        'frame-h': `${sheet.frameHeight}px`,
        columns: sheet.columns,
        'sheet-rows': sheet.rows,
        pivot: `${sheet.pivotX}px`,
        'body-left': `${sheet.body.left}px`,
        'body-w': `${sheet.body.width}px`,
        'body-h': `${sheet.body.height}px`
    };
    for (const [name, value] of Object.entries(sizes)) lane.style.setProperty(`--pisi-pet-${name}`, String(value));
    return { lane, body, size };
}

/** Shows or hides the pet (the choice, the day ruler) and starts or stops it. */
function syncPisiPet() {
    const { lane, runner } = pisiPetState;
    if (!runner) return;
    const choice = getPisiPetChoice();
    const shown = isPisiPetShown({ choice, rulerShown: window.getPisiDayRulerShown?.() === true });
    const app = document.getElementById('pisi-app');
    if (shown) app.dataset.pisiPet = 'shown';
    else delete app.dataset.pisiPet;
    if (choice !== 'off') lane.dataset.petKind = choice;
    lane.hidden = !shown;
    pisiPetState.shown = shown;
    const playing = isPisiPetPlaying({ shown, visible: document.visibilityState === 'visible', focused: document.hasFocus() });
    pisiPetState.playing = playing;
    lane.toggleAttribute('data-pet-paused', !playing);
    runner.setActive(playing);
}

/** Completing a task here cheers Pisi; a whole reload or a change that came from sync does not. */
function handlePisiPetTaskStoreUpdated(event) {
    const detail = event?.detail || {};
    const { tasks } = pisiPetState;
    if (detail.reset) return rememberPisiPetTasks();
    let cheer = false;
    for (const id of Array.isArray(detail.changedIds) ? detail.changedIds : []) {
        const after = window.getPisiTask?.(id) ?? null;
        if (detail.source !== 'sync' && isPisiTaskNewlyCompleted(tasks.get(id), after)) cheer = true;
        if (after) tasks.set(id, after);
    }
    for (const id of Array.isArray(detail.removedIds) ? detail.removedIds : []) tasks.delete(id);
    if (cheer) pisiPetState.runner?.cheer();
}

/** Knows every task, so a later change can tell a new completion. */
function rememberPisiPetTasks() {
    const tasks = window.isPisiTaskStoreLoaded?.() ? window.getPisiTasks() : [];
    pisiPetState.tasks = new Map(tasks.filter((task) => task?.id).map((task) => [task.id, task]));
}

/** Reads the sheets' description (frame size, scale, each animation's row, frames and frame length). */
async function loadPisiPetSheet() {
    try {
        const response = await fetch(new URL(PISI_PET_SHEET_URL, window.location.href));
        const sheet = await response.json();
        if (!PISI_PET_ANIMATIONS.every((name) => Number(sheet?.animations?.[name]?.frames) > 0)) throw new Error('eksik animasyon');
        return sheet;
    } catch (error) {
        console.warn('[PISI] Pisi kare dizisi okunamadı:', error);
        return null;
    }
}

function isPisiPetTypingTarget(target) {
    return target instanceof HTMLElement && (target.isContentEditable || target.matches('input, textarea'));
}

async function setupPisiPet() {
    rememberPisiPetTasks();
    const app = document.getElementById('pisi-app');
    const sheet = await loadPisiPetSheet();
    if (!app || !sheet) return;
    const { lane, body, size } = createPisiPetElements(sheet);
    Object.assign(pisiPetState, { lane, body });
    const runner = createPisiPetRunner({
        sheet,
        now: () => performance.now(),
        random: () => Math.random(),
        setTimer: (callback, delay) => window.setTimeout(callback, delay),
        clearTimer: (timer) => window.clearTimeout(timer),
        requestFrame: (callback) => window.requestAnimationFrame(callback),
        cancelFrame: (frame) => window.cancelAnimationFrame(frame),
        draw: (view) => drawPisiPet(sheet, view)
    });
    pisiPetState.runner = runner;
    applyPisiPetLabel();
    bindPisiPetPointer(lane, body, runner);
    app.append(lane);

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    motion.addEventListener('change', () => runner.setStill(motion.matches));
    runner.setStill(motion.matches);
    // A hidden line has no width; the pet keeps its place then.
    new ResizeObserver(() => runner.setLine({ width: lane.clientWidth, size })).observe(lane);

    document.addEventListener('pisi:day-ruler-changed', syncPisiPet);
    document.addEventListener('visibilitychange', syncPisiPet);
    window.addEventListener('blur', syncPisiPet);
    window.addEventListener('focus', () => {
        syncPisiPet();
        runner.interact();
    });
    document.addEventListener('pointerdown', () => runner.interact(), { capture: true, passive: true });
    document.addEventListener('keydown', (event) => (isPisiPetTypingTarget(event.target) ? runner.typing() : runner.interact()), {
        capture: true,
        passive: true
    });
    window.pisiI18n?.onLanguageChanged?.(applyPisiPetLabel);
    syncPisiPet();
}

document.addEventListener('pisi:task-store-updated', handlePisiPetTaskStoreUpdated);

// After the day ruler's own set-up, so the pet follows it.
if (document.readyState === 'complete') void setupPisiPet();
else document.addEventListener('DOMContentLoaded', () => void setupPisiPet(), { once: true });

/** What the pet does now (for tests and diagnostics). */
function getPisiPetState() {
    return { shown: pisiPetState.shown, playing: pisiPetState.playing, choice: getPisiPetChoice(), ...pisiPetState.runner?.getState() };
}

const moduleApi = {};
Object.defineProperties(moduleApi, {
    getPisiPetChoice: {
        enumerable: true,
        get() {
            return getPisiPetChoice;
        }
    },
    setPisiPetChoice: {
        enumerable: true,
        get() {
            return setPisiPetChoice;
        }
    },
    getPisiPetState: {
        enumerable: true,
        get() {
            return getPisiPetState;
        }
    }
});

registerModule('shell.pet', moduleApi);
