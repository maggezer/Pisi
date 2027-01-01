// Starts the app: preferences, language, theme, navigation and the platform
// hooks (back button, pause). Everything that touches the device comes in
// through `platform`, so the same code runs in tests and in a browser.

import { getPisiTodayIsoDate } from '../../../shared/task-model.mjs';
import { PISI_LANGUAGES, createI18n, detectLanguage } from '../i18n/index.mjs';
import { createCalendarScreen } from '../screens/calendar/index.mjs';
import { createDiariesScreen } from '../screens/diaries/index.mjs';
import { createMapsScreen } from '../screens/maps/index.mjs';
import { createMapViewer } from '../screens/maps/map-viewer.mjs';
import { createNotesScreen } from '../screens/notes/index.mjs';
import { createNoteScreen } from '../screens/notes/note.mjs';
import { createAttachments } from '../sync/attachments.mjs';
import { createPisiScreen } from '../screens/pisi/index.mjs';
import { renderSettingsScreen } from '../screens/settings/index.mjs';
import { renderRemindersSheet } from '../screens/settings/reminders-section.mjs';
import { renderConflictRows } from '../screens/settings/sync-section.mjs';
import { createSyncPairScreen } from '../screens/sync/pair.mjs';
import { createTasksScreen } from '../screens/tasks/index.mjs';
import { createTaskController } from '../screens/tasks/task-controller.mjs';
import { createTaskSheets } from '../screens/tasks/task-sheets.mjs';
import { watchKeyboard } from '../ui/keyboard.mjs';
import { renderChoiceSheet, renderDialog, renderSheet as renderBottomSheet } from '../ui/overlay.mjs';
import { createShell, renderHomeShell, renderShell } from '../ui/shell.mjs';
import { createSnackbarController, renderSnackbar } from '../ui/snackbar.mjs';
import { watchExternalChanges } from './external-changes.mjs';
import { createLifecycle } from './lifecycle.mjs';
import { createPreferences } from './preferences.mjs';
import { getSettingsChoices } from './settings-choices.mjs';
import { createReminderScheduler } from './reminders.mjs';
import { createTaskRollover } from './task-rollover.mjs';
import { PISI_TASK_STORE_KEY } from '../data/task-repo.mjs';
import { PISI_HOME_TAB, PISI_TABS, createRouter } from './router.mjs';
import { PISI_THEME_BACKGROUNDS, resolveTheme } from './theme.mjs';

/**
 * `project` is the data layer (data/project-repo.mjs) over whatever storage the
 * platform gives; `loadSample` fills it with sample data and `loadSampleMap`
 * adds a sample map. Both are passed only in debug builds, where they show up
 * as the developer section of Settings. `version` is `{ name, build }`: the
 * app's version and the APK's version code, shown in Settings. `sync` is the
 * sync service (sync/sync-service.mjs) and `qrScanner` the camera's QR reader
 * (null in a browser); without `sync` Settings has no sync section.
 * `fileOpener` (platform/file-opener.mjs) opens a note's file attachment in another app.
 * `notifier` (platform/notifications.mjs) shows task reminders as notifications; null where there are none.
 */
export function createApp({
    root,
    platform,
    storage,
    deviceLanguage,
    systemTheme,
    project = null,
    loadSample = null,
    loadSampleMap = null,
    version = null,
    sync = null,
    qrScanner = null,
    fileOpener = null,
    notifier = null,
    now = () => new Date(),
    onError = () => {}
}) {
    const documentRoot = root.ownerDocument.documentElement;
    const preferences = createPreferences(storage, PISI_LANGUAGES);
    const lifecycle = createLifecycle({ onError });
    let today = getPisiTodayIsoDate(now());
    const router = createRouter({ today });
    let i18n = createI18n(preferences.getLanguage() ?? detectLanguage(deviceLanguage));
    let focusAfterRender = null;
    let focusedOverlay = null;
    let focusedDepth = 0;
    let destroyed = false;
    // The chrome of the Pisi tab, and of a screen that is built once (Tasks, Notes, Calendar, Maps, a map, a note), while it is on
    // screen; it is kept between redraws so that what is being typed keeps its focus.
    let home = null;
    let kept = null;
    // What Settings shows about the project; `counts` is null until the files have been read.
    const projectState = { counts: null, readOnlyFiles: [] };
    const view = root.ownerDocument.defaultView;
    const snackbar = createSnackbarController({
        onChange: () => !destroyed && render(),
        setTimer: (callback, delay) => view.setTimeout(callback, delay),
        clearTimer: (timer) => view.clearTimeout(timer)
    });

    // One task list for both tabs that show tasks, and the task sheets either of them opens.
    const tasks = createTaskController({ project, platform, snackbar, now, getT: () => i18n.t, onError });
    // A late repeating task moves on to today; the phone's last open day keeps an open row (docs/task-plan.md §3.2.3).
    const rollover = project
        ? createTaskRollover({
              tasks,
              preferences,
              now,
              setTimer: (callback, delay) => view.setTimeout(callback, delay),
              clearTimer: (timer) => view.clearTimeout(timer),
              onNewDay: (day) => moveToday(day)
          })
        : null;
    // Task reminders as notifications (app/reminders.mjs), planned again whenever the tasks change.
    const reminders = createReminderScheduler({
        notifier,
        tasks,
        preferences,
        getT: () => i18n.t,
        now,
        setTimer: (callback, delay) => view.setTimeout(callback, delay),
        clearTimer: (timer) => view.clearTimeout(timer),
        onError
    });
    const taskSheets = createTaskSheets({
        tasks,
        getContext: () => ({ t: i18n.t, locale: i18n.locale, today }),
        onOpenOverlay: (overlay) => router.openOverlay(overlay),
        onCloseOverlay: () => closeOverlay(),
        onOpenNote: (note) => openNote(note),
        onOpenDay: (isoDate) => navigate(() => router.openDay(isoDate)),
        onMessage: (message) => snackbar.show({ message })
    });

    // The start screen and the Tasks tab are built once and updated in place.
    const pisi = createPisiScreen({
        project,
        tasks,
        platform,
        snackbar,
        now,
        setTimer: (callback, delay) => view.setTimeout(callback, delay),
        clearTimer: (timer) => view.clearTimeout(timer),
        onError,
        onSelectDate: (isoDate) => router.setSelectedDate(isoDate),
        onOpenOverlay: (overlay) => router.openOverlay(overlay),
        onCloseOverlay: () => closeOverlay(),
        onOpenTask: taskSheets.open,
        onMenu: (screen) => navigate(() => (screen === 'settings' || screen === 'diaries' ? router.push(screen) : router.selectTab(screen))),
        onChange: () => !destroyed && render(),
        pet: preferences.getPet()
    });
    const tasksScreen = createTasksScreen({
        tasks,
        snackbar,
        now,
        onOpenTask: taskSheets.open,
        onOpenOverlay: (overlay) => router.openOverlay(overlay),
        onCloseOverlay: () => closeOverlay()
    });
    // A day tapped on the Calendar is shown on the Pisi tab, the one place a day is shown (M8).
    const calendarScreen = createCalendarScreen({ project, tasks, platform, onOpenDay: (isoDate) => navigate(() => router.openDay(isoDate)), onError });
    const openNote = (note) => navigate(() => router.openNote(note));
    const notesScreen = createNotesScreen({
        project,
        snackbar,
        preferences,
        fileOpener,
        onOpenNote: openNote,
        onOpenDay: (day) => navigate(() => router.openDay(day)),
        onOpenOverlay: (overlay) => router.openOverlay(overlay),
        onCloseOverlay: () => closeOverlay(),
        onError
    });
    const noteScreen = createNoteScreen({
        project,
        // Images and files of a note that are not on the phone yet come down through sync (S6).
        attachments: project ? createAttachments({ project, sync, opener: fileOpener }) : null,
        openUrl: (url) => fileOpener?.openUrl?.(url) ?? Promise.resolve({ ok: false }),
        tasks,
        snackbar,
        setTimer: (callback, delay) => view.setTimeout(callback, delay),
        clearTimer: (timer) => view.clearTimeout(timer),
        onOpenTask: taskSheets.open,
        onOpenNote: openNote,
        // A diary day edited as a note is the same file the Pisi tab shows.
        onSaved: (key) => key.startsWith('diary/') && void pisi.reload(),
        // The note was deleted on the desktop: the screen it was opened from comes back (S4).
        onDeleted: () => router.closeNote(),
        onError
    });
    // Maps are only viewed (M9): the list, and the viewer a note on the map is opened from.
    const mapsScreen = createMapsScreen({ project, onOpenMap: (map) => navigate(() => router.openMap(map)), onError });
    const mapViewer = createMapViewer({ project, onOpenNote: openNote, onError });
    // The diary feed (shared/diary-feed.mjs), from the Pisi tab's menu: a day's date opens that day on the Pisi tab.
    const diariesScreen = createDiariesScreen({ project, fileOpener, onOpenDay: (day) => navigate(() => router.openDay(day)), onOpenNote: openNote, onError });
    // Pairing with the desktop (S5): a screen of its own under Settings, built once.
    const pairScreen = sync ? createSyncPairScreen({ service: sync, scanner: qrScanner, onDone: () => navigate(() => router.back()), onError }) : null;
    const openerOf = (overlay) =>
        taskSheets.getOverlayOpener(overlay) ??
        tasksScreen.getOverlayOpener(overlay) ??
        notesScreen.getOverlayOpener(overlay) ??
        pisi.getOverlayOpener(overlay) ??
        `[data-setting="${overlay}"]`;

    async function refreshProject({ redraw = true } = {}) {
        await project.index.build();
        const listed = await project.tasks.list();
        const documents = project.notes.list();
        const diary = documents.filter((note) => note.kind === 'diary').length;
        projectState.counts = { tasks: listed.tasks.length, notes: documents.length - diary, diary, maps: project.index.getMaps().length };
        projectState.readOnlyFiles = project.getIntegrity().readOnlyFiles;
        if (!destroyed && redraw) render();
    }

    // After a change from outside the counts in Settings are taken again; only Settings is drawn again for it.
    const settingsShown = () => router.getState().stack.at(-1) === 'settings' && !router.getState().overlays.length;
    const recount = () => refreshProject({ redraw: settingsShown() }).catch(onError);

    async function openProject() {
        try {
            await project.open();
            // The start screen reads its own two files and shows them before the whole project has been walked (M5).
            // What Android allows for reminders is waited for a moment only: the notes and the sync pairing never wait on it.
            await Promise.all([tasks.reload(), pisi.load(), reminders.ready(), calendarScreen.reload()]);
            await rollover.run();
            await refreshProject();
            // A file that cannot be read is never overwritten; the user is told (rule V7).
            if (projectState.readOnlyFiles.length) snackbar.show({ message: i18n.t('project.readOnlyNotice', { count: projectState.readOnlyFiles.length }) });
            // The first sync turn runs once the Pisi tab shows its day (§3.6).
            if (sync) {
                await sync.init();
                void sync.sync('open');
            }
        } catch (error) {
            onError(error);
            if (!destroyed) snackbar.show({ message: i18n.t('project.openFailed') });
        }
    }

    async function handleUnpair() {
        closeOverlay();
        const { remote } = await sync.unpair();
        snackbar.show({ message: remote === 'ok' ? i18n.t('sync.unpaired') : i18n.t('sync.unpairedOffline') });
    }

    async function handleRejoin() {
        closeOverlay();
        const result = await sync.rejoin();
        if (result?.ok) snackbar.show({ message: i18n.t('sync.rejoined') });
    }

    /** A tapped reminder opens its task, once the project is open; a task deleted since then is said so. */
    async function openReminder(taskId) {
        await ready;
        if (destroyed) return;
        if (tasks.find(taskId)) navigate(() => taskSheets.open(taskId));
        else snackbar.show({ message: i18n.t('reminders.taskMissing') });
    }

    // What the sync service reports: Settings is drawn again; events the user must know of become a snackbar.
    function handleSyncEvent(event) {
        if (destroyed) return;
        if (event.type === 'revoked') snackbar.show({ message: i18n.t(event.code === 'TOKEN_INVALID' ? 'sync.tokenInvalidNotice' : 'sync.revokedNotice') });
        else if (event.type === 'conflict-copy') snackbar.show({ message: i18n.t('sync.conflictCopy', { count: event.count }) });
        else if (event.type === 'rollback') snackbar.show({ message: i18n.t('sync.stoppedNotice') });
        else if (event.type === 'set-aside') snackbar.show({ message: i18n.t('sync.setAside', { name: event.name }) });
        else if (event.type === 'status' && settingsShown()) render();
    }

    async function handleLoadSample() {
        try {
            const added = await loadSample(project, { now });
            await Promise.all([refreshProject(), tasks.reload(), pisi.reload(), calendarScreen.reload()]);
            snackbar.show({ message: i18n.t('developer.sampleLoaded', added) });
        } catch (error) {
            onError(error);
            snackbar.show({ message: i18n.t('developer.sampleFailed') });
        }
    }

    async function handleLoadSampleMap() {
        try {
            const added = await loadSampleMap(project, { now, makeUuid: project.makeUuid });
            await refreshProject();
            snackbar.show({ message: added ? i18n.t('developer.sampleMapLoaded') : i18n.t('developer.sampleMapExists') });
        } catch (error) {
            onError(error);
            snackbar.show({ message: i18n.t('developer.sampleMapFailed') });
        }
    }

    function applyLanguage() {
        documentRoot.lang = i18n.language === 'tr' ? 'tr' : 'en';
        root.ownerDocument.title = i18n.t('app.name');
    }

    function applyTheme() {
        const theme = resolveTheme(preferences.getTheme(), systemTheme.prefersDark());
        documentRoot.dataset.theme = theme;
        const view = root.ownerDocument.defaultView;
        const background = view?.getComputedStyle(documentRoot).getPropertyValue('--pisi-bg').trim() || PISI_THEME_BACKGROUNDS[theme];
        root.ownerDocument.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
        platform.setSystemBars({ dark: theme === 'dark', color: background });
    }

    // A screen change is one of the moments pending saves are written (§3.3).
    function navigate(action) {
        void lifecycle.flush();
        action();
    }

    function handleBack() {
        void lifecycle.flush();
        const closing = router.getState().overlays.at(-1);
        const result = router.back();
        if (result === 'overlay-closed') focusAfterRender = openerOf(closing);
        if (result === 'minimize') platform.minimizeApp();
        if (result !== 'minimize') render();
        return result;
    }

    function closeOverlay() {
        focusAfterRender = openerOf(router.getState().overlays.at(-1));
        router.closeOverlay();
    }

    function applyChoice(id, value) {
        if (id === 'theme') applyTheme();
        if (id === 'pet') pisi.setPet(value);
        if (id !== 'language') return;
        i18n = createI18n(value);
        applyLanguage();
        // The notifications already scheduled take the new language.
        reminders.refresh();
    }

    function renderSheet(state) {
        const overlay = state.overlays.at(-1);
        const choice = getSettingsChoices({ t: i18n.t, language: i18n.language, preferences, onChange: applyChoice })[overlay];
        if (choice) {
            return renderChoiceSheet({
                id: overlay,
                title: i18n.t(`settings.${overlay}`),
                options: choice.options,
                selected: choice.selected,
                closeLabel: i18n.t('action.close'),
                onClose: closeOverlay,
                onSelect(value) {
                    choice.apply(value);
                    closeOverlay();
                }
            });
        }
        if (sync && overlay === 'sync-conflicts') {
            return renderBottomSheet({
                id: 'sync-conflicts',
                title: i18n.t('sync.conflicts'),
                closeLabel: i18n.t('action.close'),
                onClose: closeOverlay,
                children: renderConflictRows({ t: i18n.t, locale: i18n.locale, conflicts: sync.getStatus().conflicts })
            });
        }
        if (sync && overlay === 'sync-rejoin') {
            return renderDialog({
                id: 'sync-rejoin',
                title: i18n.t('sync.rejoinTitle'),
                message: i18n.t('sync.rejoinMessage'),
                confirmLabel: i18n.t('sync.rejoinConfirm'),
                cancelLabel: i18n.t('action.cancel'),
                onConfirm: () => void handleRejoin().catch(onError),
                onCancel: closeOverlay
            });
        }
        if (sync && overlay === 'sync-unpair') {
            return renderDialog({
                id: 'sync-unpair',
                title: i18n.t('sync.unpairTitle'),
                message: i18n.t('sync.unpairMessage'),
                confirmLabel: i18n.t('sync.unpairConfirm'),
                cancelLabel: i18n.t('action.cancel'),
                danger: true,
                onConfirm: () => void handleUnpair().catch(onError),
                onCancel: closeOverlay
            });
        }
        const reminderSheet = renderRemindersSheet({
            overlay,
            t: i18n.t,
            status: reminders.getStatus(),
            onClose: closeOverlay,
            onSetEnabled(enabled) {
                closeOverlay();
                void reminders.setEnabled(enabled);
            },
            onSetTime(time) {
                closeOverlay();
                void reminders.setDefaultTime(time);
            }
        });
        if (reminderSheet) return reminderSheet;
        // The Notes tab is always asked, so that it lets go of its sheet once that has closed.
        const notesSheet = notesScreen.renderOverlay(overlay);
        return taskSheets.renderOverlay(overlay, state.overlays, render) ?? tasksScreen.renderOverlay(overlay) ?? notesSheet ?? pisi.renderOverlay(overlay);
    }

    function render() {
        const state = router.getState();
        const subScreen = state.stack.at(-1);
        const context = { t: i18n.t, locale: i18n.locale, selectedDate: state.selectedDate, today };
        const sheet = renderSheet(state);
        const snack = snackbar.getCurrent() ? renderSnackbar(snackbar.getCurrent()) : null;

        const chrome = {
            t: i18n.t,
            tabs: PISI_TABS.map((id) => ({ id, icon: id, label: i18n.t(`tab.${id}`) })),
            activeTab: state.tab,
            onSelectTab: (tab) => navigate(() => router.selectTab(tab)),
            onOpenSettings: () => navigate(() => router.push('settings')),
            onBack: handleBack
        };

        // A screen that is built once: its shell is made when it comes on screen and only its layer is replaced after that.
        const keep = (key, title, screen, layer) => {
            screen.update(context);
            if (kept?.key !== key || kept.t !== i18n.t) {
                kept = { key, t: i18n.t, ...createShell({ ...chrome, title, inSubScreen: Boolean(subScreen), body: screen.element }) };
                root.replaceChildren(kept.element);
                screen.attach?.(kept.element.querySelector('.pisi-main'));
            }
            kept.setLayer(typeof layer === 'function' ? layer() : layer);
            focusAfterDraw(state);
        };

        if (state.tab === PISI_HOME_TAB && !subScreen) {
            kept = null;
            pisi.update(context);
            if (!home) {
                home = renderHomeShell({ body: pisi.element });
                root.replaceChildren(home.element);
                pisi.attach();
            }
            home.setLayer({ sheet, snackbar: snack });
            focusAfterDraw(state);
            return;
        }
        // Leaving the Pisi tab: the pet stands still (TV5).
        if (home) pisi.detach();
        home = null;

        if (subScreen === 'sync-pair' && pairScreen) {
            context.serverUrl = sync.getStatus().serverUrl;
            return keep('sync-pair', i18n.t('screen.syncPair'), pairScreen, { sheet, snackbar: snack });
        }
        if (subScreen === 'note') {
            const title = state.note.title || i18n.t('screen.note');
            context.note = state.note;
            return keep(`note:${state.note.path ?? ''}:${title}`, title, noteScreen, { sheet, snackbar: snack });
        }
        if (subScreen === 'diaries') return keep('diaries', i18n.t('screen.diaries'), diariesScreen, { sheet, snackbar: snack });
        if (state.tab === 'tasks' && !subScreen) return keep('tasks', i18n.t('tab.tasks'), tasksScreen, { sheet, snackbar: snack });
        if (state.tab === 'calendar' && !subScreen) return keep('calendar', i18n.t('tab.calendar'), calendarScreen, { sheet, snackbar: snack });
        if (state.tab === 'maps' && !subScreen) return keep('maps', i18n.t('tab.maps'), mapsScreen, { sheet, snackbar: snack });
        if (subScreen === 'map') {
            context.map = state.map;
            return keep(`map:${state.map.key}`, state.map.title || i18n.t('tab.maps'), mapViewer, { sheet, snackbar: snack });
        }
        if (state.tab === 'notes' && !subScreen) {
            return keep('notes', i18n.t('tab.notes'), notesScreen, () => ({ sheet, snackbar: snack, fab: sheet ? null : notesScreen.renderFab() }));
        }
        kept = null;

        // Settings: the one screen that is drawn again from scratch.
        const body = renderSettingsScreen({
            ...context,
            themePreference: preferences.getTheme(),
            language: i18n.language,
            pet: preferences.getPet(),
            openOverlay: router.openOverlay,
            version,
            project: project ? { ...projectState, aside: sync?.getStatus().aside ?? [] } : null,
            developer: Boolean(loadSample || loadSampleMap),
            onLoadSample: loadSample ? handleLoadSample : null,
            onLoadSampleMap: loadSampleMap ? handleLoadSampleMap : null,
            sync: sync
                ? {
                      status: sync.getStatus(),
                      onPair: () => navigate(() => router.push('sync-pair')),
                      onSyncNow: () => void sync.sync('manual'),
                      onOpenConflicts: () => router.openOverlay('sync-conflicts'),
                      onUnpair: () => router.openOverlay('sync-unpair'),
                      onRejoin: () => router.openOverlay('sync-rejoin')
                  }
                : null,
            reminders: {
                status: reminders.getStatus(),
                openOverlay: router.openOverlay,
                onRequestPermission: () => void reminders.requestPermission(),
                onOpenExactAlarms: () => void reminders.openExactAlarmSettings()
            }
        });
        root.replaceChildren(renderShell({ ...chrome, title: i18n.t('screen.settings'), inSubScreen: true, body, sheet, snackbar: snack }));

        focusAfterDraw(state);
    }

    // A sheet that has just opened takes the focus; when it closes, the focus returns to what opened it,
    // which may be a row of the sheet under it.
    function focusAfterDraw(state) {
        const overlay = state.overlays.at(-1) ?? null;
        const depth = state.overlays.length;
        const opened = overlay && (depth > focusedDepth || (depth === focusedDepth && overlay !== focusedOverlay));
        focusedOverlay = overlay;
        focusedDepth = depth;
        const target = opened ? '.pisi-sheet-option[aria-checked="true"], [data-sheet] [data-autofocus]' : focusAfterRender;
        if (!opened) focusAfterRender = null;
        if (target) root.querySelector(target)?.focus();
    }

    function handleResume() {
        applyTheme();
        pisi.resume();
        sync?.handleResume();
        // Time has passed and the permission may have been changed in Android's settings.
        reminders.refresh();
        // Midnight may have passed in the background. The selected day stays; what counts as today moves on.
        if (moveToday(getPisiTodayIsoDate(now()))) void rollover?.run();
    }

    /** What counts as today moves on to `day`; true when it changed. */
    function moveToday(day) {
        if (destroyed || day === today) return false;
        today = day;
        render();
        return true;
    }

    // Files changed outside the app (sync) are shown where they are on screen, without opening the project again (SV5).
    const external = project
        ? watchExternalChanges({
              project,
              tasks,
              handlers: [
                  (key) => pisi.handleExternal(key),
                  (key) => calendarScreen.handleExternal(key),
                  (key, info) => noteScreen.handleExternal(key, info),
                  (key, info) => mapViewer.handleExternal(key, info),
                  (key) => diariesScreen.handleExternal(key),
                  (key) => notesScreen.handleExternal(key),
                  // Tasks from another device may be late here (it did not roll them over yet).
                  (key) => {
                      if (key === PISI_TASK_STORE_KEY) void rollover.run();
                  },
                  () => recount()
              ],
              onError
          })
        : null;
    const stops = [
        external,
        router.subscribe(render),
        // The task sheets show a task as it is stored; they are drawn again when the tasks change.
        tasks.subscribe(() => !destroyed && render()),
        reminders.subscribe(() => !destroyed && settingsShown() && render()),
        reminders.onOpen((taskId) => void openReminder(taskId).catch(onError)),
        systemTheme.subscribe(applyTheme),
        platform.onBackButton(handleBack),
        platform.onPause(() => {
            pisi.pause();
            return lifecycle.flush();
        }),
        platform.onResume(handleResume),
        sync?.subscribe(handleSyncEvent),
        // Leaving the pairing screen gives the pairing up on this phone.
        pairScreen ? router.subscribe((state) => !state.stack.includes('sync-pair') && pairScreen.leave()) : null,
        // The field being typed in stays above the keyboard; what is pinned to the bottom steps aside (M10).
        watchKeyboard(view),
        // Diary and note text still waiting and writes still in the queue are finished when the app pauses,
        // the screen changes or back is pressed (§3.3). The text goes first so that its write is in the queue.
        lifecycle.registerFlush(async () => {
            await Promise.all([pisi.flush(), noteScreen.flush()]);
            await project?.flush();
        })
    ];

    applyLanguage();
    applyTheme();
    render();
    const ready = project ? openProject() : Promise.resolve();

    return {
        router,
        lifecycle,
        handleBack,
        /** Resolves when the project has been opened and counted (or opening failed). */
        ready,
        /** Resolves when the reminders asked for so far have been planned. */
        remindersSettled: () => reminders.settled(),
        /** Resolves when every change from outside seen so far is on screen. */
        whenExternalSettled: () => external?.settled() ?? Promise.resolve(),
        destroy() {
            destroyed = true;
            snackbar.dismiss();
            for (const screen of [pisi, tasksScreen, calendarScreen, notesScreen, noteScreen, mapsScreen, mapViewer, diariesScreen]) screen.destroy();
            pairScreen?.destroy();
            reminders.destroy();
            rollover?.stop();
            tasks.destroy();
            for (const stop of stops) stop?.();
            root.replaceChildren();
        }
    };
}
