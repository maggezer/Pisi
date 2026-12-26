// Pisi (docs/design-plan.md TM6, §3.5): a pixel cat on the day ruler's top
// line. What it does and where it goes is shared/pet-runner.mjs's, as on the
// desktop; the frames are one sprite sheet per cat (assets/pet/), stepped
// through by a CSS `steps()` animation, so a new sheet that keeps the
// contract needs no code (TV9).
//
// Tapping it plays `happy` and leads nowhere (K8); held, it can be dragged
// over the screen and falls back onto the line. It plays only while it can be
// seen: the owner turns it off when the tab is left or the app pauses, and
// then nothing runs (TV5). With reduced motion it sits on one frame.

import { createPisiPetRunner } from '../../../../shared/pet-runner.mjs';
import misketUrl from '../../assets/pet/pisi-pet-misket.png';
import vanUrl from '../../assets/pet/pisi-pet-van.png';
import sheet from '../../assets/pet/pisi-pet-sheet.json';
import { h } from '../../ui/dom.mjs';

const sheets = { misket: misketUrl, van: vanUrl };

/**
 * `kind` is the cat, `label` the button's name ("Pisi"); `now` a clock
 * that only goes forward (ms), `random` gives [0, 1); `setTimer`/`clearTimer` are the app's timers.
 */
export function createPet({ kind, label, now, random = Math.random, setTimer, clearTimer }) {
    const sprite = h('span', { class: 'pisi-pet-sprite', 'aria-hidden': 'true' });
    const body = h('button', { type: 'button', class: 'pisi-pet-body', 'aria-label': label, dataset: { action: 'pet' } }, sprite);
    const place = h('div', { class: 'pisi-pet-place' }, body);
    const element = h('div', { class: 'pisi-pet', dataset: { petKind: kind, petPaused: '' } }, place);
    const view = element.ownerDocument.defaultView;
    const style = (name, value) => element.style.setProperty(`--pisi-pet-${name}`, String(value));
    style('sheet', `url("${sheets[kind]}")`);
    style('frame-w', `${sheet.frameWidth}px`);
    style('frame-h', `${sheet.frameHeight}px`);
    style('columns', sheet.columns);
    style('sheet-rows', sheet.rows);
    style('pivot', `${sheet.pivotX}px`);
    style('body-left', `${sheet.body.left}px`);
    style('body-w', `${sheet.body.width}px`);
    style('body-h', `${sheet.body.height}px`);
    let drawn = 0;

    const runner = createPisiPetRunner({
        sheet,
        now,
        random,
        setTimer,
        clearTimer,
        requestFrame: (callback) => view.requestAnimationFrame(callback),
        cancelFrame: (frame) => view.cancelAnimationFrame(frame),
        draw({ animation, rounds, turn, x, y, flip }) {
            place.style.transform = `translate(${x}px, ${y}px)`;
            body.style.transform = flip ? 'scaleX(-1)' : '';
            if (turn === drawn) return;
            drawn = turn;
            const entry = sheet.animations[animation];
            body.dataset.petAnimation = animation;
            style('row', entry.row);
            style('start', entry.start);
            style('frames', entry.frames);
            style('frame-ms', entry.frameDurationMs);
            style('rounds', rounds ?? 'infinite');
            // The animation starts at its first frame.
            sprite.style.animationName = 'none';
            void sprite.offsetWidth;
            sprite.style.animationName = '';
        }
    });

    // The line is as long as the screen is wide; on a short screen (landscape) the cat is half its size.
    const short = view.matchMedia?.('(max-height: 30rem)');
    const motion = view.matchMedia?.('(prefers-reduced-motion: reduce)');
    const fit = () => {
        const size = short?.matches ? 1 : sheet.displayScale;
        style('size', size);
        runner.setLine({ width: element.clientWidth, size });
    };
    const applyMotion = () => runner.setStill(Boolean(motion?.matches));
    const resize = view.ResizeObserver ? new view.ResizeObserver(fit) : null;
    resize?.observe(element);
    short?.addEventListener?.('change', fit);
    motion?.addEventListener?.('change', applyMotion);
    fit();
    applyMotion();

    // ----- the finger -----

    const pointOf = (event) => {
        const line = element.getBoundingClientRect();
        return { x: event.clientX - line.left, y: event.clientY - line.bottom };
    };
    let dragged = false;
    const release = () => {
        dragged = runner.release() || dragged;
    };
    body.addEventListener('pointerdown', (event) => {
        dragged = false;
        if (event.button === 0 && runner.press(pointOf(event))) body.setPointerCapture?.(event.pointerId);
    });
    body.addEventListener('pointermove', (event) => runner.moveTo(pointOf(event)));
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) body.addEventListener(type, release);
    body.addEventListener('contextmenu', (event) => event.preventDefault());
    body.addEventListener('click', () => {
        if (!dragged) runner.cheer();
        dragged = false;
    });

    return {
        element,
        /** Plays while `on` (the tab is shown and the app is in front); stands still otherwise. */
        setActive(on) {
            element.toggleAttribute('data-pet-paused', !on);
            if (on) fit();
            runner.setActive(on);
        },
        /** The user touched the screen or came back to the app: a sleeping pet wakes. */
        interact: () => runner.interact(),
        /** The user types: the pet sits. */
        typing: () => runner.typing(),
        /** A task was completed: `happy` plays now, or as soon as the pet is shown. */
        cheer: () => runner.cheer(),
        destroy() {
            resize?.disconnect();
            short?.removeEventListener?.('change', fit);
            motion?.removeEventListener?.('change', applyMotion);
            runner.destroy();
        }
    };
}
