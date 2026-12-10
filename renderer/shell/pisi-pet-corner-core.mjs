// Pisi's corner on the desktop (docs/design-plan.md TD6, §3.5): the pure
// rules of renderer/shell/pisi-pet-corner.mjs. What the pet plays is
// shared/pet-model.mjs's choice, the same as on the phone; these rules decide
// when the corner is there, when it plays and when a task change is a cheer.

export const PISI_PET_CORNER_STORAGE_KEY = 'pisi.pet.v1';
/** The quarter circle's radius in px (§3.5: desktop 168). */
export const PISI_PET_CORNER_SIZE = 168;
/**
 * Below this window the corner goes: narrower, and the day ruler's two weeks,
 * "Today" and "Open calendar" no longer fit beside it; lower, and the room it
 * keeps under the right panel takes too much of the task list.
 */
export const PISI_PET_CORNER_MIN_WIDTH = 1280;
export const PISI_PET_CORNER_MIN_HEIGHT = 700;

/** 'on' or 'off' for a stored choice; '' when the user has not chosen. */
export function normalizePisiPetCornerPreference(value) {
    const text = String(value ?? '')
        .trim()
        .toLowerCase();
    return text === 'on' || text === 'off' ? text : '';
}

/** Pisi is shown unless the user turned it off (K8: on by default). */
export function isPisiPetCornerWanted(preference) {
    return normalizePisiPetCornerPreference(preference) !== 'off';
}

/**
 * Whether the corner is on the window now. It sits at the right end of the
 * day ruler, so it is there only with the ruler (which keeps Koyu and Açık
 * as they were, TV7), and only in a window large enough for both.
 */
export function isPisiPetCornerShown({ preference = '', rulerShown = false, width = 0, height = 0 } = {}) {
    return isPisiPetCornerWanted(preference) && rulerShown === true && width >= PISI_PET_CORNER_MIN_WIDTH && height >= PISI_PET_CORNER_MIN_HEIGHT;
}

/** The pet plays only while it is shown, the window can be seen and the app is in front (TV5). */
export function isPisiPetCornerPlaying({ shown = false, visible = false, focused = false } = {}) {
    return shown === true && visible === true && focused === true;
}

/** How many times a task has been completed: a done one-off counts once, each completion of a repeat once. */
export function countPisiTaskCompletions(task) {
    if (!task || typeof task !== 'object') return 0;
    const completions = Array.isArray(task.completions) ? task.completions.length : 0;
    return completions + (task.status === 'done' ? 1 : 0);
}

/** A task change is a cheer when the task was known before and has been completed once more. */
export function isPisiTaskNewlyCompleted(before, after) {
    if (!before || !after) return false;
    return countPisiTaskCompletions(after) > countPisiTaskCompletions(before);
}
