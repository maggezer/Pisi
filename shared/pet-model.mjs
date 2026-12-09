// Pisi, the pet in the corner (docs/design-plan.md §3.5): which animation it
// plays and for how long. The phone (mobile/src/screens/pisi/pet-corner.mjs)
// and later the desktop (TD6) draw it; both use these rules.
//
// - After a task is completed, or the pet is tapped, `happy` plays once.
// - Five minutes without any interaction: `sleep`, until the next one.
// - Otherwise `idle`, with a `blink` every 4–8 s and a `tail` every 15–30 s.
//
// The state is a few instants and whether a cheer waits for its `happy` (a
// flag, not a time, so a cheer in the same millisecond as the last `happy`
// still plays). The caller passes the clock (`now`, ms) and randomness
// (`random`, a function giving [0, 1)); nothing here reads them itself. The pet's state is a device's, never the project's (TV1).

export const PISI_PET_ANIMATIONS = Object.freeze(['idle', 'blink', 'tail', 'sleep', 'happy']);
export const PISI_PET_SLEEP_AFTER_MS = 5 * 60 * 1000;
export const PISI_PET_BLINK_EVERY_MS = Object.freeze([4000, 8000]);
export const PISI_PET_TAIL_EVERY_MS = Object.freeze([15000, 30000]);
// `happy` is short; it plays its frames this many times.
export const PISI_PET_HAPPY_CYCLES = 2;

/** @param {readonly number[]} range */
const between = (range, random) => {
    const [min, max] = range;
    const value = Number(random());
    const share = Number.isFinite(value) ? Math.min(Math.max(value, 0), 0.999999) : 0;
    return min + Math.floor(share * (max - min + 1));
};

/**
 * The length of one round of each animation's frames, in ms, from a sprite
 * sheet description (the JSON next to the PNG: `animations[name]` with
 * `frames` and `frameDurationMs`). An animation the sheet lacks is 0.
 */
export function getPisiPetCycles(sheet) {
    return Object.fromEntries(
        PISI_PET_ANIMATIONS.map((name) => {
            const entry = sheet?.animations?.[name];
            const length = Number(entry?.frames) * Number(entry?.frameDurationMs);
            return [name, Number.isFinite(length) && length > 0 ? length : 0];
        })
    );
}

/** A pet that has just appeared: awake, with its first blink and tail ahead. */
export function createPisiPetState({ now, random }) {
    return {
        interactionAt: now,
        cheer: false,
        blinkAt: now + between(PISI_PET_BLINK_EVERY_MS, random),
        tailAt: now + between(PISI_PET_TAIL_EVERY_MS, random)
    };
}

export function isPisiPetAsleep(state, { now }) {
    return now - state.interactionAt >= PISI_PET_SLEEP_AFTER_MS;
}

/** The user did something (touched the screen, came back to the app). A sleeping pet wakes and starts its blinks and tail anew. */
export function notePisiPetInteraction(state, { now, random }) {
    if (!isPisiPetAsleep(state, { now })) return { ...state, interactionAt: Math.max(state.interactionAt, now) };
    return {
        ...state,
        interactionAt: now,
        blinkAt: now + between(PISI_PET_BLINK_EVERY_MS, random),
        tailAt: now + between(PISI_PET_TAIL_EVERY_MS, random)
    };
}

/** A task was completed or the pet was tapped: `happy` plays at the next step. It is an interaction too. */
export function notePisiPetCheer(state, { now, random }) {
    return { ...notePisiPetInteraction(state, { now, random }), cheer: true };
}

/**
 * What the pet plays now. `cycles` is `getPisiPetCycles(sheet)`. Returns the
 * next state, the animation and how long it plays before the next step
 * (`durationMs`); `null` for `sleep`, which lasts until an interaction.
 */
export function stepPisiPet(state, { now, random, cycles }) {
    if (state.cheer) return { state: { ...state, cheer: false }, animation: 'happy', durationMs: cycles.happy * PISI_PET_HAPPY_CYCLES };
    const sleepAt = state.interactionAt + PISI_PET_SLEEP_AFTER_MS;
    if (now >= sleepAt) return { state, animation: 'sleep', durationMs: null };
    if (now >= state.tailAt) {
        return { state: { ...state, tailAt: now + between(PISI_PET_TAIL_EVERY_MS, random) }, animation: 'tail', durationMs: cycles.tail };
    }
    if (now >= state.blinkAt) {
        return { state: { ...state, blinkAt: now + between(PISI_PET_BLINK_EVERY_MS, random) }, animation: 'blink', durationMs: cycles.blink };
    }
    return { state, animation: 'idle', durationMs: Math.max(1, Math.min(state.blinkAt, state.tailAt, sleepAt) - now) };
}
