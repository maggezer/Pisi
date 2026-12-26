// The Pisi tab, the start screen: the selected day's diary and tasks, the
// day ruler along the bottom and the menu button in the top right
// (docs/mobile-plan.md M5, docs/design-plan.md TM2, TM3). The
// tasks are the day's diary section, shown as soon as the app opens without
// another tap (docs/task-plan.md §1.3, G8); a late task stays on its own day.
//
// Unlike the other screens it is built once and then updated in place: the
// diary is typed into directly and the ruler is scrolled, and neither would
// survive being drawn again from scratch. Tasks come from the shared task
// controller, which reads `.pisi/tasks.json` directly, and the diary from the
// day's own file, so the screen fills before the project index has been built.
//
// The diary field holds a lease on the day's file (data/open-documents.mjs),
// dirty while typed text is not on disk, so a change from outside waits for
// it (SV4). A day changed from outside is read again when nothing is waiting;
// a save that finds the day changed under it keeps both texts (SV3).

import { getPisiDiaryDateFromFileName, getPisiDiaryNodeKey, PISI_DIARY_FOLDER } from '../../../../shared/diary-rules.mjs';
import { baseName, parentKey } from '../../data/drivers/keys.mjs';
import { PisiReadOnlyError } from '../../data/json-file.mjs';
import { renderDatePicker } from '../../ui/date-picker.mjs';
import { formatDayTitle, formatShortDay, shiftIsoDate, shiftMonth } from '../../ui/dates.mjs';
import { h } from '../../ui/dom.mjs';
import { icon } from '../../ui/icons.mjs';
import { createDayRuler } from './day-ruler.mjs';
import { createPet } from './pet.mjs';
import { getDayMarks, groupDayTasks, mergeDiaryText, parseTaskDraft } from './day-model.mjs';
import { createDiaryAutosave } from './diary-autosave.mjs';
import { createDiarySection } from './diary-section.mjs';
import { createTaskAddRow } from '../../ui/task-add.mjs';
import { renderMenuSheet } from './sheets.mjs';
import { renderTaskGroups } from './task-section.mjs';

export const PISI_OVERLAY_DATE = 'pisi-date';
export const PISI_OVERLAY_MENU = 'pisi-menu';
// A sideways swipe on the content changes the day when it is long and clearly horizontal.
const SWIPE_MIN_PX = 72;
const SWIPE_RATIO = 2.5;

/**
 * `project` is the data layer (null in a bare shell); `tasks` the task
 * controller shared with the Tasks tab; `snackbar` the app's snackbar
 * controller. The app owns navigation: the screen asks for a day
 * (`onSelectDate`), a sheet (`onOpenOverlay` / `onCloseOverlay`), a task's
 * detail (`onOpenTask`), another screen (`onMenu`) or a redraw of the open
 * sheet (`onChange`).
 */
export function createPisiScreen({
    project = null,
    tasks,
    platform,
    snackbar,
    now,
    setTimer,
    clearTimer,
    onError = () => {},
    onSelectDate,
    onOpenOverlay,
    onCloseOverlay,
    onOpenTask,
    onMenu,
    onChange = () => {},
    pet: petChoice = 'off'
}) {
    const element = h('section', { class: 'pisi-home', dataset: { screen: 'pisi' } });
    const state = {
        opened: !project,
        diaryDates: [],
        completedOpen: false,
        pickerMonth: null,
        day: { date: null, text: '', loaded: false, readOnly: false, otherBlocks: 0 }
    };
    let context = null;
    let parts = null;
    let loadToken = 0;
    let destroyed = false;
    let swipe = null;
    // Pisi on the ruler (TM6) plays while the tab is on screen and the app is in front.
    let pet = null;
    let petKind = petChoice;
    let onScreen = false;
    let appActive = true;
    // The tasks changed while the tab was off screen; they are drawn when it comes back.
    let tasksDirty = false;
    // The lease on the selected day's file, and each day's text as it is on disk (what a save starts from).
    let lease = null;
    const onDisk = new Map();

    const autosave = createDiaryAutosave({
        save: (date, text) => (project ? project.diary.setText(date, text, { expectedText: onDisk.get(date) }) : { ok: true, changed: false }),
        setTimer,
        clearTimer,
        onBusy: (busy) => lease?.setDirty(busy),
        onSaved(job, result) {
            if (typeof result?.text === 'string') onDisk.set(job.date, result.text);
            if (result?.created && !state.diaryDates.includes(job.date)) {
                state.diaryDates = [...state.diaryDates, job.date];
                if (!destroyed) drawRuler();
            }
        },
        onError(error, job) {
            onError(error);
            if (destroyed) return;
            if (error?.code === 'NOTE_CHANGED') return void mergeChangedDay(job);
            if (job.date === state.day.date && error instanceof PisiReadOnlyError) {
                state.day = { ...state.day, readOnly: true };
                showDiary();
            }
            snackbar.show({ message: context.t('pisi.diarySaveFailed') });
        }
    });

    const marks = () => getDayMarks(tasks.getTasks(), state.diaryDates);
    const dayLabels = () => ({
        close: context.t('action.close'),
        previousMonth: context.t('date.previousMonth'),
        nextMonth: context.t('date.nextMonth'),
        today: context.t('pisi.today'),
        goToday: context.t('pisi.goToday'),
        hasTasks: context.t('date.hasTasks'),
        hasDiary: context.t('date.hasDiary'),
        legendTasks: context.t('date.legendTasks'),
        legendDiary: context.t('date.legendDiary')
    });

    function syncPet() {
        pet?.setActive(onScreen && appActive);
    }

    /** Puts the chosen cat on the ruler, or takes it away; a new one is made when the language changes (its name). */
    function placePet() {
        pet?.destroy();
        pet = petKind === 'off' ? null : createPet({ kind: petKind, label: context.t('pisi.pet'), now: () => performance.now(), setTimer, clearTimer });
        parts.ruler.setPet(pet?.element ?? null);
        syncPet();
    }

    function openDatePicker() {
        state.pickerMonth = null;
        onOpenOverlay(PISI_OVERLAY_DATE);
    }

    function selectDate(isoDate, direction = null) {
        if (isoDate === context.selectedDate) return;
        parts.scroll.dataset.enter = direction ?? (isoDate > context.selectedDate ? 'next' : 'previous');
        onSelectDate(isoDate);
    }

    // ----- drawing -----

    // The screen's heading names the selected day for screen readers only (design-plan K2); the ruler shows it.
    function drawHeader() {
        const { locale, selectedDate, today } = context;
        parts.time.textContent = formatDayTitle(selectedDate, locale, today);
        parts.time.setAttribute('datetime', selectedDate);
    }

    // A task row names the note the task lives in; a task of a diary needs no name there.
    const placeTitle = (task) => {
        const place = tasks.getPlace(task);
        return place?.kind === 'note' ? place.title : null;
    };

    function drawTasks() {
        const { t, locale, selectedDate, today } = context;
        const groups = groupDayTasks(tasks.getTasks(), { selectedDate });
        const open = tasks.isLoaded() ? groups.day.length : 0;
        parts.openCount.textContent = open ? t('pisi.openCount', { count: open }) : '';
        parts.openCount.hidden = !open;
        parts.groups.replaceChildren(
            renderTaskGroups({
                t,
                locale,
                groups,
                selectedDate,
                today,
                loaded: tasks.isLoaded(),
                readOnly: tasks.isReadOnly(),
                completedOpen: state.completedOpen,
                getPlaceTitle: placeTitle,
                onToggle: (id, day) => void tasks.toggle(id, { day }),
                onOpen: onOpenTask,
                onToggleCompleted() {
                    state.completedOpen = !state.completedOpen;
                    drawTasks();
                    parts.groups.querySelector('[data-action="toggle-completed"]')?.focus();
                }
            })
        );
        parts.addRow.setReadOnly(tasks.isReadOnly() || !tasks.isLoaded());
    }

    function drawRuler() {
        const { t, locale, selectedDate, today } = context;
        const labels = {
            ...dayLabels(),
            late: t('date.hasLateTasks'),
            pickDate: t('pisi.pickDateLabel', { date: formatDayTitle(selectedDate, locale, today) })
        };
        parts.ruler.show({ selected: selectedDate, today, locale, marks: marks(), labels });
    }

    function describeDraft(text) {
        const { t, locale, selectedDate, today } = context;
        const draft = parseTaskDraft(text, { selectedDate, now: now() });
        if (!draft) return [];
        const day = draft.day === today ? t('pisi.today') : formatShortDay(draft.day, locale, today);
        return [
            { kind: 'date', icon: 'calendar', text: day },
            draft.time ? { kind: 'time', icon: 'clock', text: draft.time } : null,
            draft.repeat !== 'none' ? { kind: 'repeat', icon: 'repeat', text: t(`repeat.${draft.repeat}`) } : null
        ].filter(Boolean);
    }

    function build() {
        const { t } = context;
        parts?.ruler.destroy();
        const time = h('time');
        const diary = createDiarySection({
            t,
            onInput(text) {
                state.day = { ...state.day, text };
                autosave.edit(state.day.date, text);
            }
        });
        const addRow = createTaskAddRow({ t, describe: describeDraft, onSubmit: (text) => void addTask(text) });
        const groups = h('div', { class: 'pisi-home-groups' });
        const openCount = h('span', { class: 'pisi-home-count', dataset: { tasks: 'open-count' }, hidden: true });
        const scroll = h(
            'div',
            { class: 'pisi-home-scroll', dataset: { home: 'scroll' } },
            diary.element,
            h(
                'section',
                { class: 'pisi-home-section pisi-home-tasks', 'aria-labelledby': 'pisi-tasks-title' },
                h(
                    'div',
                    { class: 'pisi-home-tasks-head' },
                    h('h2', { class: 'pisi-home-heading pisi-home-heading-tasks', id: 'pisi-tasks-title' }, t('pisi.tasks')),
                    openCount
                ),
                groups,
                addRow.element
            )
        );
        scroll.addEventListener('animationend', () => delete scroll.dataset.enter);
        scroll.addEventListener('touchstart', onTouchStart, { passive: true });
        scroll.addEventListener('touchend', onTouchEnd, { passive: true });
        scroll.addEventListener('touchcancel', () => (swipe = null), { passive: true });

        const ruler = createDayRuler({
            label: t('pisi.ruler'),
            onSelect: (day) => selectDate(day),
            onPickDate: openDatePicker,
            onToday: () => selectDate(context.today)
        });
        const launcher = h(
            'button',
            {
                type: 'button',
                class: 'pisi-launcher',
                'aria-label': t('pisi.openMenu'),
                'aria-haspopup': 'dialog',
                dataset: { action: 'launcher' },
                onClick: () => onOpenOverlay(PISI_OVERLAY_MENU)
            },
            icon('pisi')
        );
        const title = h('h1', { class: 'pisi-visually-hidden', dataset: { home: 'title' } }, time);
        parts = { time, diary, addRow, groups, openCount, scroll, ruler };
        placePet();
        // The menu button floats at the top right, beside the diary's label (design-plan K3): it is the one control of the screen that is not in its
        // lower half. The day's controls are on the ruler (K2).
        element.replaceChildren(h('header', { class: 'pisi-home-header' }, title, launcher), scroll, ruler.element);
    }

    // ----- swipe -----

    function onTouchStart(event) {
        const touch = event.touches.length === 1 ? event.touches[0] : null;
        // A finger in the field that is being typed in moves the caret or selects text; it never changes the day.
        const field = event.target.closest?.('textarea, input');
        swipe = touch && !(field && field === element.ownerDocument.activeElement) ? { x: touch.clientX, y: touch.clientY } : null;
    }

    function onTouchEnd(event) {
        const touch = event.changedTouches[0];
        if (!swipe || !touch) return;
        const dx = touch.clientX - swipe.x;
        const dy = touch.clientY - swipe.y;
        swipe = null;
        if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * SWIPE_RATIO) return;
        platform.haptic();
        selectDate(shiftIsoDate(context.selectedDate, dx < 0 ? 1 : -1));
    }

    // ----- data -----

    async function readDay(date) {
        const token = (loadToken += 1);
        try {
            // What was typed for a day is on disk before that day is read again.
            await autosave.flush();
            const result = project ? await project.diary.read(date) : { text: '', readOnly: false, otherBlocks: 0 };
            if (destroyed || token !== loadToken) return;
            if (result.ok) onDisk.set(date, result.text);
            else onDisk.delete(date);
            state.day = { date, text: result.text, loaded: true, readOnly: Boolean(result.readOnly), otherBlocks: result.otherBlocks ?? 0 };
        } catch (error) {
            onError(error);
            if (destroyed || token !== loadToken) return;
            state.day = { date, text: '', loaded: true, readOnly: true, otherBlocks: 0 };
        }
        showDiary();
    }

    /** The diary field for the shown day, with a note when a change from outside waits for the text typed here. */
    function showDiary(day = state.day) {
        const deferred = Boolean(day.date && project?.documents.isDeferred(getPisiDiaryNodeKey(day.date)));
        parts.diary.show({ ...day, deferred });
    }

    /**
     * A save found the day changed on disk since it was read (another device).
     * The day is read again and the text typed here is laid over it without
     * losing either side (mergeDiaryText); the result is saved again.
     */
    async function mergeChangedDay(job) {
        try {
            const result = await project.diary.read(job.date);
            if (destroyed || !result.ok) return;
            const local = autosave.getPending(job.date) ?? job.text;
            const merged = mergeDiaryText({ base: onDisk.get(job.date) ?? '', local, remote: result.text });
            onDisk.set(job.date, result.text);
            if (job.date === state.day.date) {
                state.day = { ...state.day, text: merged, otherBlocks: result.otherBlocks ?? 0 };
                showDiary();
            }
            if (merged !== result.text || autosave.getPending(job.date) !== null) autosave.edit(job.date, merged);
            snackbar.show({ message: context.t('pisi.diaryChangedElsewhere') });
        } catch (error) {
            onError(error);
        }
    }

    function holdDay(date) {
        const key = project ? getPisiDiaryNodeKey(date) : null;
        if (lease?.key === key) return;
        lease?.release();
        lease = key ? project.documents.hold(key, { flush: () => autosave.flush() }) : null;
        lease?.setDirty(autosave.isBusy());
    }

    function showDay() {
        state.day = { date: context.selectedDate, text: '', loaded: false, readOnly: false, otherBlocks: 0 };
        state.completedOpen = false;
        holdDay(context.selectedDate);
        showDiary();
        parts.scroll.scrollTop = 0;
        if (state.opened) void readDay(context.selectedDate);
    }

    async function reloadDiaryDates() {
        if (!project) return;
        try {
            state.diaryDates = await project.diary.listDates();
        } catch (error) {
            onError(error);
        }
        if (!destroyed) drawRuler();
    }

    async function addTask(text) {
        const draft = parseTaskDraft(text, { selectedDate: context.selectedDate, now: now() });
        if (!draft) return;
        // The task lives in the selected day's diary (docs/task-plan.md §1.4); it is due on the day the line names, else that day.
        const result = await tasks.add(draft.payload, { diaryDate: context.selectedDate });
        if (destroyed || !result?.ok) return;
        if (draft.day !== context.selectedDate) {
            snackbar.show({ message: context.t('pisi.taskAddedOn', { date: formatShortDay(draft.day, context.locale, context.today) }) });
        }
    }

    const stopDeferred = project?.documents.subscribeDeferred((key) => {
        if (!destroyed && parts && state.day.date && key === getPisiDiaryNodeKey(state.day.date)) {
            showDiary({ ...state.day, text: autosave.getPending(state.day.date) ?? state.day.text });
        }
    });
    // Any touch on the screen is an interaction: a sleeping pet wakes. A completed task makes it happy.
    element.addEventListener('pointerdown', () => pet?.interact(), { capture: true, passive: true });
    element.addEventListener('input', () => pet?.typing(), { capture: true, passive: true });
    const stopCompleted = tasks.onComplete(() => pet?.cheer());
    const stopTasks = tasks.subscribe(() => {
        if (destroyed) return;
        // A task joining a day creates that day's diary (docs/task-plan.md §3.2.2): the ruler marks it.
        if (state.opened) void reloadDiaryDates();
        if (!context || !element.isConnected) {
            tasksDirty = true;
            return;
        }
        drawTasks();
        drawRuler();
    });

    return {
        element,

        /** Draws the screen for `{ t, locale, selectedDate, today }`. Only what changed is touched. */
        update(next) {
            const rebuilt = !context || context.t !== next.t;
            const dayChanged = !context || context.selectedDate !== next.selectedDate;
            const todayChanged = !context || context.today !== next.today;
            context = next;
            if (rebuilt) build();
            if (dayChanged) showDay();
            else if (rebuilt) showDiary({ ...state.day, text: autosave.getPending(state.day.date) ?? state.day.text });
            if (!rebuilt && !dayChanged && !todayChanged && !tasksDirty) return;
            tasksDirty = false;
            drawHeader();
            drawTasks();
            drawRuler();
        },

        /** After the project has been opened: reads the diary days and the selected day. The task controller reads the tasks. */
        async load() {
            state.opened = true;
            await Promise.all([reloadDiaryDates(), context ? readDay(context.selectedDate) : null]);
        },

        /** After files changed outside this screen (the sample project). Text being typed is kept. */
        async reload() {
            const typing = context && autosave.getPending(context.selectedDate) !== null;
            await Promise.all([reloadDiaryDates(), context && !typing ? readDay(context.selectedDate) : null]);
        },

        /**
         * A file changed outside the app (sync; `info.removed` when deleted). A
         * diary day: the days with a diary are listed again, and the shown day
         * is read again unless text typed here is waiting (the change then waits
         * for it, SV4). Resolves when done.
         */
        async handleExternal(key) {
            if (parentKey(key) !== PISI_DIARY_FOLDER || !getPisiDiaryDateFromFileName(baseName(key))) return;
            const date = getPisiDiaryDateFromFileName(baseName(key));
            const shown = context && state.opened && date === context.selectedDate && !autosave.isBusy();
            await Promise.all([reloadDiaryDates(), shown ? readDay(date) : null]);
        },

        /** The screen is in the document again (the tab was opened): the ruler and the diary height need its layout. */
        attach() {
            parts?.ruler.recentre();
            parts?.diary.fit();
            onScreen = true;
            syncPet();
        },

        /** Another tab or screen took the place of this one: the pet stands still. */
        detach() {
            onScreen = false;
            syncPet();
        },

        /** The app went to the background (TV5). */
        pause() {
            appActive = false;
            syncPet();
        },

        /** The app is in front again; coming back counts as an interaction. */
        resume() {
            appActive = true;
            syncPet();
            pet?.interact();
        },

        /** Settings chose a cat, or 'off'. */
        setPet(choice) {
            if (choice === petKind) return;
            petKind = choice;
            if (parts) placePet();
        },

        /** Writes diary text that is still waiting. */
        flush: () => autosave.flush(),

        /** The sheet for one of this screen's overlay ids, or null when the id is not ours. */
        renderOverlay(id) {
            if (!context) return null;
            const { t, locale, selectedDate, today } = context;
            if (id === PISI_OVERLAY_MENU) return renderMenuSheet({ t, onSelect: onMenu, onClose: onCloseOverlay });
            if (id === PISI_OVERLAY_DATE) {
                const month = state.pickerMonth ?? selectedDate.slice(0, 7);
                return renderDatePicker({
                    id: PISI_OVERLAY_DATE,
                    title: t('pisi.pickDate'),
                    month,
                    selected: selectedDate,
                    today,
                    locale,
                    marks: marks(),
                    labels: dayLabels(),
                    onClose: onCloseOverlay,
                    onMonth(delta) {
                        state.pickerMonth = shiftMonth(month, delta);
                        onChange();
                    },
                    onSelect(day) {
                        onCloseOverlay();
                        selectDate(day, 'jump');
                    }
                });
            }
            return null;
        },

        /** Selector of the control that opened an overlay of this screen; focus returns to it. */
        getOverlayOpener(id) {
            if (id === PISI_OVERLAY_MENU) return '[data-action="launcher"]';
            if (id === PISI_OVERLAY_DATE) return '[data-action="pick-date"]';
            return null;
        },

        destroy() {
            destroyed = true;
            stopTasks();
            stopCompleted();
            stopDeferred?.();
            pet?.destroy();
            autosave.cancel();
            lease?.release();
            parts?.ruler.destroy();
        }
    };
}
