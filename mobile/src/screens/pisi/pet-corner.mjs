// Pisi's corner (docs/design-plan.md TM4, §3.5): the pet at the end of the
// day ruler. What it plays is shared/pet-model.mjs's choice; the frames are
// one sprite sheet (assets/pet/), stepped through by a CSS `steps()`
// animation, so a new sheet that keeps the contract needs no code (TV9).
//
// Tapping it plays `happy` and leads nowhere (K8). It plays only while it can
// be seen: the owner turns it off when the tab is left or the app pauses, and
// then no timer runs and the frames stand still (TV5). With reduced motion it
// shows one frame (pisi.css).

import {
    PISI_PET_ANIMATIONS,
    createPisiPetState,
    getPisiPetCycles,
    notePisiPetCheer,
    notePisiPetInteraction,
    stepPisiPet
} from '../../../../shared/pet-model.mjs';
import sheetUrl from '../../assets/pet/pisi-pet-sheet.png';
import sheet from '../../assets/pet/pisi-pet-sheet.json';
import { h } from '../../ui/dom.mjs';

const cycles = getPisiPetCycles(sheet);
const columns = Math.max(...PISI_PET_ANIMATIONS.map((name) => sheet.animations[name].frames));

/** `label` is the button's name ("Pisi"); `now` the clock (ms), `random` gives [0, 1); `setTimer`/`clearTimer` are the app's timers. */
export function createPetCorner({ label, now, random = Math.random, setTimer, clearTimer }) {
    const sprite = h('span', { class: 'pisi-pet-sprite', 'aria-hidden': 'true' });
    const element = h('button', { type: 'button', class: 'pisi-pet', 'aria-label': label, dataset: { action: 'pet' } }, sprite);
    const style = (name, value) => sprite.style.setProperty(name, value);
    style('--pisi-pet-sheet', `url("${sheetUrl}")`);
    style('--pisi-pet-frame-w', `${sheet.frameWidth}px`);
    style('--pisi-pet-frame-h', `${sheet.frameHeight}px`);
    style('--pisi-pet-columns', String(columns));
    style('--pisi-pet-rows', String(PISI_PET_ANIMATIONS.length));

    let state = createPisiPetState({ now: now(), random });
    let active = false;
    let timer = null;
    let shown = null;

    function show(animation) {
        const entry = sheet.animations[animation];
        element.dataset.petAnimation = animation;
        style('--pisi-pet-row', String(entry.row));
        style('--pisi-pet-frames', String(entry.frames));
        style('--pisi-pet-frame-ms', String(entry.frameDurationMs));
        if (animation === shown) return;
        shown = animation;
        // A new animation starts at its first frame.
        sprite.style.animationName = 'none';
        void sprite.offsetWidth;
        sprite.style.animationName = '';
    }

    function stop() {
        if (timer !== null) clearTimer(timer);
        timer = null;
    }

    /** Plays what the model chooses now, and asks again when it is over. */
    function step() {
        stop();
        if (!active) return;
        const next = stepPisiPet(state, { now: now(), random, cycles });
        state = next.state;
        show(next.animation);
        if (next.durationMs !== null) timer = setTimer(step, next.durationMs);
    }

    element.addEventListener('click', () => {
        state = notePisiPetCheer(state, { now: now(), random });
        step();
    });

    // The first frame is there before the pet first plays.
    show('idle');
    element.dataset.petPaused = '';

    return {
        element,
        /** Plays while `on` (the tab is shown and the app is in front); stands still otherwise. */
        setActive(on) {
            if (on === active) return;
            active = on;
            if (on) delete element.dataset.petPaused;
            else element.dataset.petPaused = '';
            if (on) step();
            else stop();
        },
        /** The user touched the screen or came back to the app: a sleeping pet wakes. */
        interact() {
            const sleeping = timer === null;
            state = notePisiPetInteraction(state, { now: now(), random });
            if (sleeping) step();
        },
        /** A task was completed: `happy` plays now, or as soon as the pet is shown. */
        cheer() {
            state = notePisiPetCheer(state, { now: now(), random });
            step();
        },
        destroy() {
            active = false;
            stop();
        }
    };
}
