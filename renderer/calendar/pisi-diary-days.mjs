import { registerModule } from '../core/module-registry.mjs';

// The diary days of the open project and opening a day's diary. The day ruler
// marks the days that have a diary from this list; the diary feed, the task
// views, the reminders panel and the task actions open a day with
// openPisiDiaryForDate. A change of the list sends pisi:diary-dates-changed.

const pisiDiaryDaysState = {
    projectKey: null,
    dates: [],
    requestId: 0
};

function normalizePisiDiaryDaysProjectKey(folderPath) {
    const normalized = String(folderPath || '')
        .replace(/[\\/]+/g, '/')
        .replace(/\/+$/g, '');
    return window.pisiEnvironment?.platform === 'win32' ? normalized.toLowerCase() : normalized;
}

function getPisiDiaryDaysProjectKey() {
    return normalizePisiDiaryDaysProjectKey(window.currentProjectFolder);
}

function setPisiDiaryDates(dates) {
    const next = Array.isArray(dates) ? [...dates] : [];
    const same = next.length === pisiDiaryDaysState.dates.length && next.every((date, index) => date === pisiDiaryDaysState.dates[index]);
    pisiDiaryDaysState.dates = next;
    if (!same) document.dispatchEvent(new CustomEvent('pisi:diary-dates-changed', { detail: { dates: [...next] } }));
}

/** The days (YYYY-MM-DD) that have a diary in the open project, as last read. */
function getPisiDiaryDates() {
    if (pisiDiaryDaysState.projectKey !== getPisiDiaryDaysProjectKey()) return [];
    return [...pisiDiaryDaysState.dates];
}

/** A new project: the old project's days go, and a late answer for it is ignored. */
function resetPisiDiaryDatesForProject(folderPath) {
    pisiDiaryDaysState.projectKey = normalizePisiDiaryDaysProjectKey(folderPath);
    pisiDiaryDaysState.requestId += 1;
    setPisiDiaryDates([]);
}

async function refreshPisiDiaryDates() {
    const projectFolder = window.currentProjectFolder;
    const projectKey = getPisiDiaryDaysProjectKey();
    const requestId = ++pisiDiaryDaysState.requestId;
    if (pisiDiaryDaysState.projectKey !== projectKey) {
        pisiDiaryDaysState.projectKey = projectKey;
        setPisiDiaryDates([]);
    }

    if (!projectFolder || !window.pisiProject?.listDiaryDates) {
        setPisiDiaryDates([]);
        return null;
    }

    try {
        const result = await window.pisiProject.listDiaryDates(projectFolder);
        const current = requestId === pisiDiaryDaysState.requestId && projectKey === getPisiDiaryDaysProjectKey();
        if (!current) return { ok: false, stale: true, error: 'Eski projeye ait günlük yanıtı yok sayıldı.' };
        if (result?.ok) setPisiDiaryDates(result.dates);
        return result;
    } catch (error) {
        console.error('[PISI] Diary tarihleri okunamadı:', error);
        return { ok: false, error: error.message };
    }
}

/** Opens (and creates, if missing) the diary of a day in the editor. */
async function openPisiDiaryForDate(isoDate) {
    if (!window.currentProjectFolder) {
        window.showProjectModal?.();
        return;
    }

    const result = await window.pisiProject?.getOrCreateDiaryNode?.(window.currentProjectFolder, isoDate);
    if (!result?.ok) {
        pisiNotifyError(result?.error || 'Günlük notu oluşturulamadı.');
        return;
    }

    await refreshPisiDiaryDates();

    const nodeItem = {
        name: result.fileName || result.name,
        fileName: result.fileName || result.name,
        fullPath: result.fullPath,
        type: 'file',
        isDirectory: false,
        isFile: true,
        displayName: result.displayName || result.metadata?.title || result.fileName,
        metadata: result.metadata || null,
        sidecarPath: result.sidecarPath || null
    };

    if (typeof openPisiFileTab === 'function') await openPisiFileTab(nodeItem);
    else if (typeof openCenterNodeEditor === 'function') await openCenterNodeEditor(nodeItem);
}

function getPisiTodayIsoDate(now = new Date()) {
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
}

/** Today's diary: the way to it when the day ruler is turned off. */
function openPisiTodayDiary() {
    return openPisiDiaryForDate(getPisiTodayIsoDate());
}

// The removed panel calendar kept its month and dock per project under these keys; nothing reads them.
function removePisiLegacyCalendarStorage() {
    try {
        const keys = [];
        for (let index = 0; index < localStorage.length; index += 1) {
            const key = localStorage.key(index);
            if (key?.startsWith('pisiCalendarState:')) keys.push(key);
        }
        keys.forEach((key) => localStorage.removeItem(key));
    } catch {
        // A device without storage has nothing to clean up.
    }
}

removePisiLegacyCalendarStorage();

registerPisiCommand({
    id: 'diary.today',
    label: 'Bugünün günlüğü',
    description: 'Bugünün günlüğünü açın; yoksa oluşturulur.',
    category: 'Gezinme',
    handler: openPisiTodayDiary
});

const moduleApi = {
    getPisiDiaryDates,
    resetPisiDiaryDatesForProject,
    refreshPisiDiaryDates,
    openPisiDiaryForDate,
    openPisiTodayDiary
};

registerModule('calendar.diary-days', moduleApi);

export { getPisiDiaryDates, resetPisiDiaryDatesForProject, refreshPisiDiaryDates, openPisiDiaryForDate, openPisiTodayDiary };
