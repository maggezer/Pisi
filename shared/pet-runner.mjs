// Runs Pisi (docs/design-plan.md §3.5) for both platforms: takes the steps of
// shared/pet-model.mjs and the drag of shared/pet-drag.mjs, keeps the pet's
// place on the line and tells the owner what to draw. It knows no DOM: the
// clock, the timers, the animation frames and `draw` are the caller's.
//
// Nothing runs while the pet is not active (hidden window, other tab; TV5).
// A sitting pet costs one timer; frames are asked for only while it moves.

import {
    createPisiPetState,
    getPisiPetCycles,
    getPisiPetMoveX,
    isPisiPetMoving,
    notePisiPetCheer,
    notePisiPetInteraction,
    notePisiPetTyping,
    stepPisiPet
} from './pet-model.mjs';
import { PISI_PET_DRAG_START_PX, createPisiPetDrag, dropPisiPetDrag, fallPisiPetDrag, getPisiPetDragAnimation, movePisiPetDrag } from './pet-drag.mjs';

/**
 * `sheet` is the sprite sheet's description. `draw` gets `{ animation, rounds,
 * turn, x, y, flip, held }`: `turn` grows each time the frames start anew;
 * `x` and `y` place the frame's bottom left corner on the line, in px.
 */
export function createPisiPetRunner({ sheet, now, random, setTimer, clearTimer, requestFrame, cancelFrame, draw }) {
    const cycles = getPisiPetCycles(sheet);
    let state = createPisiPetState({ now: now(), random });
    let active = false;
    let still = false;
    let timer = null;
    let frame = null;
    // Where the pet stands. Before the line's length is known, its share of it.
    const place = random() * 0.6 + 0.1;
    let maxX = null;
    let x = 0;
    let size = Number(sheet.displayScale) || 1;
    let step = { animation: 'idle', rounds: null, durationMs: 0 };
    let stepAt = 0;
    let drag = null;
    let dragAt = 0;
    let press = null;
    let shown = '';
    let turn = 0;

    const scale = () => size / 2;
    // Whole sheet pixels, so the pixels of the pet stay on one grid.
    const snap = (value) => Math.round(value / size) * size;

    function show(animation, rounds, { restart = false } = {}) {
        if (restart || animation !== shown) turn += 1;
        shown = animation;
        const direction = drag ? drag.direction : state.direction;
        draw({
            animation,
            rounds,
            turn,
            x: snap(drag ? drag.x : x),
            y: snap(drag ? drag.y : 0),
            flip: direction < 0 && sheet.animations[animation]?.side === true,
            held: drag?.mode === 'held'
        });
    }

    function stop() {
        if (timer !== null) clearTimer(timer);
        if (frame !== null) cancelFrame(frame);
        timer = null;
        frame = null;
    }

    /** The next step. A held or falling pet goes on; its landing asks again. */
    function next() {
        if (drag) return;
        stop();
        if (!active || maxX === null) return;
        const result = stepPisiPet(state, { now: now(), random, cycles, x, maxX, scale: scale(), still });
        state = result.state;
        step = result.step;
        stepAt = now();
        show(step.animation, step.rounds, { restart: true });
        if (step.durationMs !== null) timer = setTimer(endStep, step.durationMs);
        if (isPisiPetMoving(step)) frame = requestFrame(moveFrame);
    }

    function endStep() {
        timer = null;
        if (step.move) x = step.move.to;
        next();
    }

    function moveFrame() {
        x = getPisiPetMoveX(step.move, now() - stepAt);
        show(step.animation, step.rounds);
        frame = requestFrame(moveFrame);
    }

    /** Ends what it does where it is now. */
    function halt() {
        if (step.move && !drag) x = getPisiPetMoveX(step.move, now() - stepAt);
        state = { ...state, queue: [] };
        step = { animation: 'idle', rounds: null, durationMs: 0 };
    }

    // ----- held by the pointer -----

    const targetOf = (point) => ({ x: point.x - sheet.gripX * size, y: point.y + (sheet.frameHeight - sheet.gripY) * size });

    function dragFrame() {
        frame = null;
        const dt = Math.min(now() - dragAt, 100);
        dragAt = now();
        if (drag.mode === 'held') drag = movePisiPetDrag(drag, { dt, target: targetOf(press.point), scale: scale() });
        else drag = fallPisiPetDrag(drag, { dt, maxX, scale: scale() });
        if (drag.mode === 'land') return land();
        show(getPisiPetDragAnimation(drag, { still }), null);
        frame = requestFrame(dragFrame);
    }

    function land() {
        stop();
        x = Math.max(0, Math.min(maxX, drag.x));
        state = { ...notePisiPetInteraction(state, { now: now(), random }), direction: drag.direction, nextAt: now() + cycles.land + 2500 };
        drag = null;
        press = null;
        if (still || !active) {
            show('idle', null);
            return next();
        }
        step = { animation: 'land', rounds: 1, durationMs: cycles.land };
        show('land', 1, { restart: true });
        timer = setTimer(endStep, cycles.land);
    }

    show('idle', null);

    return {
        /** The line's length and the pet's size on screen (a whole number: sheet pixels to px). The pet stays on the line. */
        setLine({ width, size: nextSize = size }) {
            if (!(width > 0)) return;
            size = nextSize;
            const end = Math.max(0, width - sheet.frameWidth * size);
            if (end === maxX && !drag) return;
            const first = maxX === null;
            if (!first && !drag) halt();
            x = first ? place * end : Math.min(x, end);
            maxX = end;
            if (drag) return;
            show('idle', null);
            next();
        },
        /** Plays while `on` (it can be seen and the app is in front); stands still otherwise. A held pet is put down. */
        setActive(on) {
            if (on === active) return;
            active = on;
            if (on) return next();
            if (drag) land();
            else halt();
            stop();
        },
        /** Reduced motion: it sits on one frame, and a dropped pet is on the line at once. */
        setStill(on) {
            if (on === still) return;
            still = on;
            if (drag) return;
            halt();
            next();
        },
        /** The user did something: a sleeping pet wakes. */
        interact() {
            const asleep = state.asleep;
            state = notePisiPetInteraction(state, { now: now(), random });
            if (asleep) next();
        },
        /** The user types: a pet on its way sits down and stays. */
        typing() {
            const asleep = state.asleep;
            const moving = isPisiPetMoving(step) || state.queue.length > 0;
            state = notePisiPetTyping(state, { now: now(), random });
            if (drag || !(asleep || moving)) return;
            halt();
            next();
        },
        /** A task was completed: `happy` plays now, or as soon as the pet can be seen or is back on the line. */
        cheer() {
            if (!drag) halt();
            state = notePisiPetCheer(state, { now: now(), random });
            next();
        },
        /** The pointer went down on the pet; `point` is against the line's left end, `y` negative above it. */
        press(point) {
            if (!active || press || maxX === null) return false;
            press = { start: point, point, dragged: false };
            return true;
        },
        /** The pointer moved. A few px still make a tap; more picks the pet up. */
        moveTo(point) {
            if (!press) return;
            press.point = point;
            if (drag?.mode === 'held' || Math.hypot(point.x - press.start.x, point.y - press.start.y) < PISI_PET_DRAG_START_PX) return;
            stop();
            const from = drag ?? (halt(), { x, y: 0, direction: state.direction });
            drag = createPisiPetDrag(from);
            press.dragged = true;
            dragAt = now();
            show(getPisiPetDragAnimation(drag, { still }), 1);
            frame = requestFrame(dragFrame);
        },
        /** The pointer let go. Returns whether the pet had been picked up (then the click that follows is not a tap). */
        release() {
            const dragged = press?.dragged === true;
            press = null;
            if (drag?.mode !== 'held') return dragged;
            if (still) land();
            else drag = dropPisiPetDrag(drag, { scale: scale() });
            return dragged;
        },
        getState: () => ({ animation: shown, x: drag ? drag.x : x, y: drag ? drag.y : 0, maxX: maxX ?? 0, held: drag?.mode === 'held', active }),
        destroy() {
            active = false;
            stop();
        }
    };
}
