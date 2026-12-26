// Pisi on the desktop (docs/design-plan.md TD10, §3.5): the pure rules of
// renderer/shell/pisi-pet.mjs. What the pet does is shared/pet-model.mjs's
// choice, the same as on the phone; these rules decide when it is there, when
// it plays and when a task change is a cheer.

import { normalizePisiPetChoice } from '../../shared/pet-model.mjs';

export const PISI_PET_STORAGE_KEY = 'pisi.pet.v1';

/** Pisi walks on the day ruler's top line, so it is there only with the ruler, unless the user turned it off (K8). */
export function isPisiPetShown({ choice = '', rulerShown = false } = {}) {
    return normalizePisiPetChoice(choice) !== 'off' && rulerShown === true;
}

/** The pet plays only while it is shown, the window can be seen and the app is in front (TV5). */
export function isPisiPetPlaying({ shown = false, visible = false, focused = false } = {}) {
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
