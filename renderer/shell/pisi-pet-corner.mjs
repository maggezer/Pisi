import { registerModule } from '../core/module-registry.mjs';
import { PISI_PET_ANIMATIONS, createPisiPetState, getPisiPetCycles, notePisiPetCheer, notePisiPetInteraction, stepPisiPet } from '../../shared/pet-model.mjs';
import {
    PISI_PET_CORNER_STORAGE_KEY,
    isPisiPetCornerPlaying,
    isPisiPetCornerShown,
    isPisiPetCornerWanted,
    isPisiTaskNewlyCompleted,
    normalizePisiPetCornerPreference
} from './pisi-pet-corner-core.mjs';

// Pisi's corner (docs/design-plan.md TD6, §3.5): a quarter circle at the
// right end of the day ruler with the pet in it. What it plays is
// shared/pet-model.mjs's choice, as on the phone; the frames are one sprite
// sheet (assets/pet/), read at run time and stepped through by a CSS
// `steps()` animation, so a new sheet that keeps the contract needs no code
// (TV9).
//
// - It is there with the day ruler, in a window large enough
//   (pisi-pet-corner-core.mjs); the right panel and the ruler keep room for
//   it, so it covers no content, map control or editor scrolling.
// - A click plays `happy` and leads nowhere (K8); a task completed here
//   plays it too. A click or key anywhere wakes a sleeping pet.
// - It plays only while the window can be seen and is in front: otherwise no
//   timer runs and the frames stand still (TV5). With reduced motion it shows
//   one frame (styles/00-foundation.css).
// - Preferences → "Show Pisi" turns it off; the choice is the device's
//   (`pisi.pet.v1`), never the project's (TV1).

const PISI_PET_SHEET_URL = 'assets/pet/pisi-pet-sheet.json';

const pisiPetCornerState = {
    sheet: null,
    cycles: null,
    pet: null,
    shown: false,
    playing: false,
    timer: 0,
    animation: '',
    completions: new Map(),
    resizeFrame: 0
};

const pisiPetNow = () => Date.now();
const pisiPetRandom = () => Math.random();

function pisiPetCornerTranslate(value) {
    return window.pisiI18n?.translate?.(value) || value;
}

function readPisiPetCornerPreference() {
    try {
        return normalizePisiPetCornerPreference(localStorage.getItem(PISI_PET_CORNER_STORAGE_KEY));
    } catch {
        return '';
    }
}

/** Whether the user wants Pisi (on unless turned off); the corner also needs the day ruler and room. */
function getPisiPetCornerWanted() {
    return isPisiPetCornerWanted(readPisiPetCornerPreference());
}

/** Stores the user's choice and applies it. */
function setPisiPetCornerPreference(wanted) {
    try {
        localStorage.setItem(PISI_PET_CORNER_STORAGE_KEY, wanted ? 'on' : 'off');
    } catch (error) {
        console.warn('[PISI] Pisi tercihi kaydedilemedi:', error);
    }
    syncPisiPetCorner();
    return getPisiPetCornerWanted();
}

function ensurePisiPetCorner() {
    let corner = document.getElementById('pisi-pet-corner');
    if (corner) return corner;
    const app = document.getElementById('pisi-app');
    if (!app) return null;
    corner = document.createElement('button');
    corner.type = 'button';
    corner.id = 'pisi-pet-corner';
    corner.className = 'pisi-pet-corner';
    corner.hidden = true;
    corner.dataset.petPaused = '';
    const sprite = document.createElement('span');
    sprite.className = 'pisi-pet-corner-sprite';
    sprite.setAttribute('aria-hidden', 'true');
    corner.append(sprite);
    corner.addEventListener('click', () => cheerPisiPet());
    app.append(corner);
    applyPisiPetCornerLabel();
    return corner;
}

function applyPisiPetCornerLabel() {
    const corner = document.getElementById('pisi-pet-corner');
    if (corner) corner.setAttribute('aria-label', pisiPetCornerTranslate('Pisi'));
}

/** The sheet's frame size and the animation playing go to the sprite as CSS variables. */
function showPisiPetAnimation(animation) {
    const corner = document.getElementById('pisi-pet-corner');
    const sheet = pisiPetCornerState.sheet;
    const entry = sheet?.animations?.[animation];
    if (!corner || !entry) return;
    const sprite = corner.firstElementChild;
    const style = (name, value) => sprite.style.setProperty(name, value);
    corner.dataset.petAnimation = animation;
    style('--pisi-pet-row', String(entry.row));
    style('--pisi-pet-frames', String(entry.frames));
    style('--pisi-pet-frame-ms', String(entry.frameDurationMs));
    if (animation === pisiPetCornerState.animation) return;
    pisiPetCornerState.animation = animation;
    // A new animation starts at its first frame.
    sprite.style.animationName = 'none';
    void sprite.offsetWidth;
    sprite.style.animationName = '';
}

function stopPisiPetTimer() {
    window.clearTimeout(pisiPetCornerState.timer);
    pisiPetCornerState.timer = 0;
}

/** Plays what the model chooses now and asks again when it is over; nothing runs while the pet does not play. */
function stepPisiPetCorner() {
    stopPisiPetTimer();
    if (!pisiPetCornerState.playing || !pisiPetCornerState.pet) return;
    const next = stepPisiPet(pisiPetCornerState.pet, { now: pisiPetNow(), random: pisiPetRandom, cycles: pisiPetCornerState.cycles });
    pisiPetCornerState.pet = next.state;
    showPisiPetAnimation(next.animation);
    if (next.durationMs !== null) pisiPetCornerState.timer = window.setTimeout(stepPisiPetCorner, next.durationMs);
}

/** A click on Pisi or a task completed: `happy` plays now, or as soon as the pet plays again. */
function cheerPisiPet() {
    if (!pisiPetCornerState.pet) return;
    pisiPetCornerState.pet = notePisiPetCheer(pisiPetCornerState.pet, { now: pisiPetNow(), random: pisiPetRandom });
    stepPisiPetCorner();
}

/** The user did something: a sleeping pet wakes. */
function notePisiPetCornerInteraction() {
    if (!pisiPetCornerState.pet) return;
    const sleeping = pisiPetCornerState.timer === 0;
    pisiPetCornerState.pet = notePisiPetInteraction(pisiPetCornerState.pet, { now: pisiPetNow(), random: pisiPetRandom });
    if (sleeping) stepPisiPetCorner();
}

/** Shows or hides the corner (the preference, the day ruler, the window size) and starts or stops the pet. */
function syncPisiPetCorner() {
    const corner = ensurePisiPetCorner();
    if (!corner) return false;
    const rulerShown = typeof window.getPisiDayRulerShown === 'function' && window.getPisiDayRulerShown() === true;
    const shown =
        Boolean(pisiPetCornerState.sheet) &&
        isPisiPetCornerShown({ preference: readPisiPetCornerPreference(), rulerShown, width: window.innerWidth, height: window.innerHeight });
    const app = document.getElementById('pisi-app');
    if (shown) app.dataset.pisiPet = 'shown';
    else delete app.dataset.pisiPet;
    corner.hidden = !shown;
    pisiPetCornerState.shown = shown;
    const playing = isPisiPetCornerPlaying({ shown, visible: document.visibilityState === 'visible', focused: document.hasFocus() });
    if (playing === pisiPetCornerState.playing) return shown;
    pisiPetCornerState.playing = playing;
    if (playing) {
        delete corner.dataset.petPaused;
        stepPisiPetCorner();
    } else {
        corner.dataset.petPaused = '';
        stopPisiPetTimer();
    }
    return shown;
}

/** Knows every task's completion count, so a later change can tell a new completion. */
function rememberPisiPetTaskCompletions(tasks) {
    pisiPetCornerState.completions = new Map(tasks.filter((task) => task?.id).map((task) => [task.id, task]));
}

/** Completing a task here cheers Pisi; a whole reload or a change that came from sync does not. */
function handlePisiPetTaskStoreUpdated(event) {
    const detail = event?.detail || {};
    const getTask = (id) => (typeof window.getPisiTask === 'function' ? window.getPisiTask(id) : null);
    if (detail.reset) {
        rememberPisiPetTaskCompletions(typeof window.getPisiTasks === 'function' ? window.getPisiTasks() : []);
        return;
    }
    let cheer = false;
    for (const id of Array.isArray(detail.changedIds) ? detail.changedIds : []) {
        const after = getTask(id);
        if (detail.source !== 'sync' && isPisiTaskNewlyCompleted(pisiPetCornerState.completions.get(id), after)) cheer = true;
        if (after) pisiPetCornerState.completions.set(id, after);
    }
    for (const id of Array.isArray(detail.removedIds) ? detail.removedIds : []) pisiPetCornerState.completions.delete(id);
    if (cheer) cheerPisiPet();
}

function schedulePisiPetCornerSync() {
    if (pisiPetCornerState.resizeFrame) return;
    pisiPetCornerState.resizeFrame = window.requestAnimationFrame(() => {
        pisiPetCornerState.resizeFrame = 0;
        syncPisiPetCorner();
    });
}

/** Reads the sprite sheet's description (frame size, scale, each animation's row, frames and frame length). */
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

async function setupPisiPetCorner() {
    const corner = ensurePisiPetCorner();
    if (!corner) return;
    const sheet = await loadPisiPetSheet();
    if (sheet) {
        pisiPetCornerState.sheet = sheet;
        pisiPetCornerState.cycles = getPisiPetCycles(sheet);
        pisiPetCornerState.pet = createPisiPetState({ now: pisiPetNow(), random: pisiPetRandom });
        const sprite = corner.firstElementChild;
        const columns = Math.max(...PISI_PET_ANIMATIONS.map((name) => Number(sheet.animations[name].frames)));
        const scale = Math.max(1, Math.round(Number(sheet.displayScale) || 1));
        sprite.style.setProperty('--pisi-pet-frame-w', `${Number(sheet.frameWidth)}px`);
        sprite.style.setProperty('--pisi-pet-frame-h', `${Number(sheet.frameHeight)}px`);
        sprite.style.setProperty('--pisi-pet-columns', String(columns));
        sprite.style.setProperty('--pisi-pet-rows', String(PISI_PET_ANIMATIONS.length));
        sprite.style.setProperty('--pisi-pet-scale', String(scale));
        // The first frame is there before the pet first plays.
        showPisiPetAnimation('idle');
    }
    if (typeof window.getPisiTasks === 'function' && window.isPisiTaskStoreLoaded?.()) rememberPisiPetTaskCompletions(window.getPisiTasks());
    syncPisiPetCorner();
}

document.addEventListener('pisi:day-ruler-changed', () => syncPisiPetCorner());
document.addEventListener('pisi:task-store-updated', handlePisiPetTaskStoreUpdated);
document.addEventListener('visibilitychange', () => syncPisiPetCorner());
window.addEventListener('focus', () => {
    syncPisiPetCorner();
    notePisiPetCornerInteraction();
});
window.addEventListener('blur', () => syncPisiPetCorner());
window.addEventListener('resize', schedulePisiPetCornerSync);
document.addEventListener('pointerdown', notePisiPetCornerInteraction, { capture: true, passive: true });
document.addEventListener('keydown', notePisiPetCornerInteraction, { capture: true, passive: true });
window.pisiI18n?.onLanguageChanged?.(() => applyPisiPetCornerLabel());

// After the day ruler's own set-up, so the corner follows it.
if (document.readyState === 'complete') void setupPisiPetCorner();
else document.addEventListener('DOMContentLoaded', () => void setupPisiPetCorner(), { once: true });

/** What the corner shows now (for tests and diagnostics). */
function getPisiPetCornerState() {
    return { shown: pisiPetCornerState.shown, playing: pisiPetCornerState.playing, animation: pisiPetCornerState.animation };
}

const moduleApi = {};
Object.defineProperties(moduleApi, {
    getPisiPetCornerWanted: {
        enumerable: true,
        get() {
            return getPisiPetCornerWanted;
        }
    },
    setPisiPetCornerPreference: {
        enumerable: true,
        get() {
            return setPisiPetCornerPreference;
        }
    },
    getPisiPetCornerState: {
        enumerable: true,
        get() {
            return getPisiPetCornerState;
        }
    }
});

registerModule('shell.pet-corner', moduleApi);
