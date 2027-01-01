// App preferences (theme, language, reminders, the pet) and the phone's last day with
// Pisi open (the task day rollover, docs/task-plan.md §3.2.3). They are device
// settings, not project data, so they live in the WebView's localStorage and
// never in the project.

import { normalizePisiPetChoice } from '../../../shared/pet-model.mjs';
import { PISI_REMINDER_DEFAULT_TIME, normalizePisiReminderTimeOfDay } from '../../../shared/reminder-schedule.mjs';

export const PISI_THEME_PREFERENCES = Object.freeze(['system', 'light', 'dark']);

const THEME_KEY = 'pisi.mobile.theme';
const LANGUAGE_KEY = 'pisi.mobile.language';
const REMINDERS_KEY = 'pisi.mobile.reminders';
const REMINDER_TIME_KEY = 'pisi.mobile.reminderTime';
const REMINDER_ASKED_KEY = 'pisi.mobile.reminderPermissionAsked';
const TASK_ACTIVE_DAY_KEY = 'pisi.mobile.taskActiveDay';
const PET_KEY = 'pisi.mobile.pet';
const NOTE_TREE_KEY = 'pisi.mobile.noteTreeOpen';
const NOTE_TREE_LIMIT = 500;

export function createPreferences(storage, languages) {
    const read = (key) => {
        try {
            return storage?.getItem(key) ?? null;
        } catch {
            return null;
        }
    };
    const write = (key, value) => {
        try {
            storage?.setItem(key, value);
        } catch {
            // Storage can be unavailable (private mode, quota); the choice then lasts for this run only.
        }
    };

    return {
        getTheme() {
            const stored = read(THEME_KEY);
            return PISI_THEME_PREFERENCES.includes(stored) ? stored : 'system';
        },
        setTheme(theme) {
            if (PISI_THEME_PREFERENCES.includes(theme)) write(THEME_KEY, theme);
        },
        /** The stored language, or null when the user has not chosen one. */
        getLanguage() {
            const stored = read(LANGUAGE_KEY);
            return languages.includes(stored) ? stored : null;
        },
        setLanguage(language) {
            if (languages.includes(language)) write(LANGUAGE_KEY, language);
        },
        /** Task reminders as notifications: on unless the user turned them off. */
        getRemindersEnabled: () => read(REMINDERS_KEY) !== 'off',
        setRemindersEnabled(enabled) {
            write(REMINDERS_KEY, enabled ? 'on' : 'off');
        },
        /** The cat on the Pisi tab's day ruler, or 'off' (docs/design-plan.md K8): there unless the user turned it off. */
        getPet: () => normalizePisiPetChoice(read(PET_KEY)),
        setPet(choice) {
            write(PET_KEY, normalizePisiPetChoice(choice));
        },
        /** The time of day of a reminder set relative to the due day (due morning, the day before…). */
        getReminderTime: () => normalizePisiReminderTimeOfDay(read(REMINDER_TIME_KEY) ?? PISI_REMINDER_DEFAULT_TIME),
        setReminderTime(time) {
            write(REMINDER_TIME_KEY, normalizePisiReminderTimeOfDay(time));
        },
        /** Android is asked for the notification permission by itself once; after that only from Settings. */
        wasReminderPermissionAsked: () => read(REMINDER_ASKED_KEY) === 'yes',
        markReminderPermissionAsked() {
            write(REMINDER_ASKED_KEY, 'yes');
        },
        /** The branches left open in the Notes tab's tree (ids of screens/notes/note-tree.mjs). */
        getNoteTreeOpen() {
            try {
                const stored = JSON.parse(read(NOTE_TREE_KEY) ?? '[]');
                return Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : [];
            } catch {
                return [];
            }
        },
        setNoteTreeOpen(ids) {
            // Branches that are gone stay in the list until newer ones push them out.
            write(NOTE_TREE_KEY, JSON.stringify([...ids].slice(-NOTE_TREE_LIMIT)));
        },
        /** `{ day, previous, due, previousDue }` of the task day rollover (shared/task-model.mjs stepPisiTaskActiveDay), or null. */
        getTaskActiveDay() {
            try {
                const stored = JSON.parse(read(TASK_ACTIVE_DAY_KEY) ?? 'null');
                return stored && typeof stored === 'object' ? stored : null;
            } catch {
                return null;
            }
        },
        setTaskActiveDay(state) {
            write(
                TASK_ACTIVE_DAY_KEY,
                JSON.stringify({
                    day: state?.day ?? null,
                    previous: state?.previous ?? null,
                    due: Array.isArray(state?.due) ? state.due : [],
                    previousDue: Array.isArray(state?.previousDue) ? state.previousDue : []
                })
            );
        }
    };
}
