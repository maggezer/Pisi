// Pisi, the pet on the day ruler's top line (docs/design-plan.md §3.5): what
// it does next, for how long and how far it goes. The phone and the desktop
// draw it; both use these rules through shared/pet-runner.mjs.
//
// - After a task is completed, or the pet is tapped, `happy` plays.
// - Five minutes without any interaction: a yawn, then `sleep`, until the next one.
// - Otherwise it sits (`idle`) for a few seconds between small things: mostly
//   blinks and looks around, sometimes a walk, now and then a run or a dash.
// - While the user types it stays where it is and only blinks.
//
// The caller passes the clock (`now`, ms) and randomness (`random`, a function
// giving [0, 1)); nothing here reads them itself. Which cat is shown and
// everything the pet does is the device's, never the project's (TV1).

export const PISI_PET_KINDS = Object.freeze(['misket', 'van']);
/** What Settings offers: a cat, or none. */
export const PISI_PET_CHOICES = Object.freeze(['misket', 'van', 'off']);

/** The stored choice as a cat or 'off'. The older 'on' and a device without a choice get the first cat (K8: on by default). */
export function normalizePisiPetChoice(value) {
    const text = String(value ?? '')
        .trim()
        .toLowerCase();
    return PISI_PET_CHOICES.includes(text) ? text : PISI_PET_KINDS[0];
}

/** The animations a sprite sheet must have (TV9). */
// prettier-ignore
export const PISI_PET_ANIMATIONS = Object.freeze([
    'walk', 'idle', 'blink', 'tail', 'sleep', 'happy', 'look', 'groom', 'yawn', 'stretch', 'run', 'jump', 'play',
    'ready', 'dash', 'skid', 'lift', 'held', 'swing', 'fling', 'fall', 'land'
]);
export const PISI_PET_SLEEP_AFTER_MS = 5 * 60 * 1000;
/** After the last key the pet still sits for this long. */
export const PISI_PET_QUIET_MS = 4000;
const PISI_PET_SIT_MS = Object.freeze([2500, 6000]);
const PISI_PET_HAPPY_ROUNDS = 2;

// How often each thing is chosen, and for how many rounds of its frames (`rounds`) or how long (`ms`) it lasts.
// `speed` is in px per ms at the usual 2× size.
/** @type {readonly Readonly<{ animation: string, weight: number, rounds?: number[], ms?: number[], speed?: number }>[]} */
const PISI_PET_ACTIONS = Object.freeze([
    Object.freeze({ animation: 'blink', weight: 34, rounds: [1, 1] }),
    Object.freeze({ animation: 'look', weight: 14, rounds: [1, 1] }),
    Object.freeze({ animation: 'tail', weight: 14, rounds: [1, 2] }),
    Object.freeze({ animation: 'walk', weight: 16, ms: [4000, 11000], speed: 0.026 }),
    Object.freeze({ animation: 'groom', weight: 8, rounds: [2, 3] }),
    Object.freeze({ animation: 'stretch', weight: 4, rounds: [1, 1] }),
    Object.freeze({ animation: 'play', weight: 4, rounds: [2, 4] }),
    Object.freeze({ animation: 'yawn', weight: 2, rounds: [1, 1] }),
    Object.freeze({ animation: 'jump', weight: 2, rounds: [1, 2], speed: 0.05 }),
    Object.freeze({ animation: 'run', weight: 2, ms: [1800, 3600], speed: 0.105 }),
    Object.freeze({ animation: 'dash', weight: 2 })
]);

// A dash: it crouches, sprints most of the way and slides the rest while braking.
const PISI_PET_DASH = Object.freeze({ readyRounds: 1, sprintMs: 1000, slideMs: 575, distance: 560, minDistance: 200, sprintShare: 0.76 });
// Less room than this ahead and the pet turns around first.
const PISI_PET_MIN_ROOM = 60;

const share = (random) => {
    const value = Number(random());
    return Number.isFinite(value) ? Math.min(Math.max(value, 0), 0.999999) : 0;
};
/** @param {readonly number[]} range */
const between = ([min, max], random) => min + Math.floor(share(random) * (max - min + 1));

/** The length of one round of each animation's frames, in ms, from the sheet's description. An animation the sheet lacks is 0. */
export function getPisiPetCycles(sheet) {
    return Object.fromEntries(
        PISI_PET_ANIMATIONS.map((name) => {
            const entry = sheet?.animations?.[name];
            const length = Number(entry?.frames) * Number(entry?.frameDurationMs);
            return [name, Number.isFinite(length) && length > 0 ? length : 0];
        })
    );
}

/** A pet that has just appeared: awake and sitting. */
export function createPisiPetState({ now, random }) {
    return { interactionAt: now, cheer: false, asleep: false, quietUntil: 0, nextAt: now + between(PISI_PET_SIT_MS, random), direction: 1, queue: [] };
}

/** The user did something (touched the screen, came back to the app): the pet wakes, or stays awake longer. */
export function notePisiPetInteraction(state, { now, random }) {
    const next = { ...state, interactionAt: Math.max(state.interactionAt, now) };
    if (!state.asleep) return next;
    return { ...next, asleep: false, queue: [], nextAt: now + between(PISI_PET_SIT_MS, random) };
}

/** A task was completed or the pet was tapped: `happy` plays at the next step. It is an interaction too. */
export function notePisiPetCheer(state, { now, random }) {
    return { ...notePisiPetInteraction(state, { now, random }), cheer: true };
}

/** The user types: an interaction after which the pet sits for a while. */
export function notePisiPetTyping(state, { now, random }) {
    return { ...notePisiPetInteraction(state, { now, random }), quietUntil: now + PISI_PET_QUIET_MS };
}

/** Whether the pet leaves its place with this step. */
export const isPisiPetMoving = (step) => Boolean(step?.move);

/** The pet's place `elapsed` ms into a move. */
export function getPisiPetMoveX(move, elapsed) {
    const done = move.ms > 0 ? Math.min(Math.max(elapsed / move.ms, 0), 1) : 1;
    return move.from + (move.to - move.from) * (move.slide ? 1 - (1 - done) ** 2.4 : done);
}

const pick = (actions, random) => {
    let left = share(random) * actions.reduce((sum, action) => sum + action.weight, 0);
    return actions.find((action) => (left -= action.weight) < 0) ?? actions[0];
};

/** The steps of a chosen action, from where the pet stands. */
function planPisiPetAction(action, { random, cycles, x, maxX, scale, direction }) {
    const name = action.animation;
    const rounds = (count) => ({ animation: name, rounds: count, durationMs: cycles[name] * count });
    if (name === 'dash') {
        // Towards the side with more room.
        const way = x < maxX / 2 ? 1 : -1;
        const distance = Math.min(PISI_PET_DASH.distance * scale, way > 0 ? maxX - x : x);
        const turn = x + way * distance * PISI_PET_DASH.sprintShare;
        const { readyRounds, sprintMs, slideMs } = PISI_PET_DASH;
        return {
            direction: way,
            steps: [
                { animation: 'ready', rounds: readyRounds, durationMs: cycles.ready * readyRounds },
                { animation: 'dash', rounds: null, durationMs: sprintMs, move: { from: x, to: turn, ms: sprintMs } },
                { animation: 'skid', rounds: 1, durationMs: cycles.skid, move: { from: turn, to: x + way * distance, ms: slideMs, slide: true } }
            ]
        };
    }
    if (!action.speed) return { direction, steps: [rounds(between(action.rounds, random))] };
    const room = (way) => (way > 0 ? maxX - x : x);
    let way = share(random) < 0.5 ? -direction : direction;
    if (room(way) < PISI_PET_MIN_ROOM * scale) way = room(1) > room(-1) ? 1 : -1;
    const speed = action.speed * scale;
    // A jump always ends its rounds, at the edge on the spot; a walk or a run ends at the edge.
    if (action.rounds) {
        const step = rounds(between(action.rounds, random));
        const to = x + way * Math.min(room(way), speed * step.durationMs);
        return { direction: way, steps: [{ ...step, move: { from: x, to, ms: step.durationMs } }] };
    }
    const distance = Math.min(room(way), speed * between(action.ms, random));
    const ms = Math.max(1, Math.round(distance / speed));
    return { direction: way, steps: [{ animation: name, rounds: null, durationMs: ms, move: { from: x, to: x + way * distance, ms } }] };
}

/**
 * What the pet does now. `cycles` is `getPisiPetCycles(sheet)`, `x` where it
 * stands, `maxX` the end of the line, `scale` its size against the usual 2×.
 * With `still` (reduced motion) it only sits, sleeps and cheers.
 *
 * Returns the next state and the step: the animation, the rounds of its
 * frames (`null`: on repeat), how long it lasts (`durationMs`, `null` for
 * `sleep`, which lasts until an interaction) and, when it goes somewhere,
 * `move`.
 */
export function stepPisiPet(state, { now, random, cycles, x = 0, maxX = 0, scale = 1, still = false }) {
    if (state.cheer) {
        const rounds = PISI_PET_HAPPY_ROUNDS;
        return {
            state: { ...state, cheer: false, queue: [], nextAt: now + between(PISI_PET_SIT_MS, random) },
            step: { animation: 'happy', rounds, durationMs: cycles.happy * rounds }
        };
    }
    if (state.queue.length > 0) return { state: { ...state, queue: state.queue.slice(1) }, step: state.queue[0] };

    const sleepAt = state.interactionAt + PISI_PET_SLEEP_AFTER_MS;
    const sleep = { animation: 'sleep', rounds: null, durationMs: null };
    if (now >= sleepAt) {
        if (state.asleep || still) return { state: { ...state, asleep: true }, step: sleep };
        return { state: { ...state, asleep: true, queue: [sleep] }, step: { animation: 'yawn', rounds: 1, durationMs: cycles.yawn } };
    }
    if (still) return { state, step: { animation: 'idle', rounds: null, durationMs: sleepAt - now } };
    if (now < state.nextAt) return { state, step: { animation: 'idle', rounds: null, durationMs: Math.max(1, Math.min(state.nextAt, sleepAt) - now) } };

    const quiet = now < state.quietUntil;
    const roomy = maxX >= PISI_PET_MIN_ROOM * 2 * scale;
    const actions = PISI_PET_ACTIONS.filter(({ animation, speed }) => {
        if (quiet) return animation === 'blink';
        if (animation === 'dash') return Math.max(x, maxX - x) >= PISI_PET_DASH.minDistance * scale;
        return !speed || roomy;
    });
    const plan = planPisiPetAction(pick(actions, random), { random, cycles, x, maxX, scale, direction: state.direction });
    const [step, ...queue] = plan.steps;
    const lasts = plan.steps.reduce((sum, item) => sum + item.durationMs, 0);
    return { state: { ...state, direction: plan.direction, queue, nextAt: now + lasts + between(PISI_PET_SIT_MS, random) }, step };
}
