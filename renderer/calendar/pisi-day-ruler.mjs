import { registerModule } from '../core/module-registry.mjs';
import { getPisiTaskCalendarSummary } from '../../shared/task-diary.mjs';
import { getPisiDiaryDayOfPath } from '../editor/pisi-note-heading-core.mjs';
import {
    PISI_DAY_RULER_STORAGE_KEY,
    getPisiDayRulerDayName,
    getPisiDayRulerDays,
    getPisiDayRulerMarks,
    getPisiDayRulerMonthLabel,
    getPisiDayRulerWeekday,
    getPisiDayRulerWeekStart,
    isPisiDayRulerShowingDay,
    isPisiDayRulerShown,
    normalizePisiDayRulerPreference,
    shiftPisiIsoDay
} from './pisi-day-ruler-core.mjs';

// The day ruler (docs/design-plan.md TD5): two weeks along the bottom of the
// window, under every panel. On the left the month, then the previous week,
// the days, the next week, "Today" when today is not shown, and "Open
// calendar" (the task workspace's calendar). A click on a day opens that
// day's diary (openPisiDiaryForDate). The marks are the calendar rule's
// (getPisiTaskCalendarSummary) and the diary days (pisi-diary-days.mjs); a task change updates
// only the marks. It is shown until the user turns it off in Preferences.
// It writes nothing to the project (TV1).

const pisiDayRulerState = { start: '', today: '', midnightTimer: 0 };

function pisiDayRulerTranslate(value) {
    return window.pisiI18n?.translate?.(value) || value;
}

function getPisiDayRulerLanguage() {
    return window.pisiI18n?.getLanguage?.() === 'eng' ? 'eng' : 'tr';
}

function getPisiLocalToday() {
    const now = new Date();
    const pad = (value) => String(value).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function readPisiDayRulerPreference() {
    try {
        return normalizePisiDayRulerPreference(localStorage.getItem(PISI_DAY_RULER_STORAGE_KEY));
    } catch {
        return '';
    }
}

/** Whether the ruler is shown now: the user's choice, else on. */
function getPisiDayRulerShown() {
    return isPisiDayRulerShown(readPisiDayRulerPreference());
}

/** Stores the user's choice (true shows the ruler, false hides it) and applies it. */
function setPisiDayRulerPreference(shown) {
    try {
        localStorage.setItem(PISI_DAY_RULER_STORAGE_KEY, shown ? 'on' : 'off');
    } catch (error) {
        console.warn('[PISI] Gün cetveli tercihi kaydedilemedi:', error);
    }
    syncPisiDayRulerVisibility();
    return getPisiDayRulerShown();
}

function createPisiDayRulerControl(className, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    if (action) button.dataset.dayRulerAction = action;
    return button;
}

function ensurePisiDayRuler() {
    let ruler = document.getElementById('pisi-day-ruler');
    if (ruler) return ruler;
    const app = document.getElementById('pisi-app');
    if (!app) return null;
    ruler = document.createElement('nav');
    ruler.id = 'pisi-day-ruler';
    ruler.className = 'pisi-day-ruler';
    ruler.hidden = true;

    const month = document.createElement('span');
    month.className = 'pisi-day-ruler-month';
    const previous = createPisiDayRulerControl('pisi-day-ruler-step', 'previous');
    previous.textContent = '‹';
    const days = document.createElement('div');
    days.className = 'pisi-day-ruler-days';
    days.setAttribute('role', 'group');
    const next = createPisiDayRulerControl('pisi-day-ruler-step', 'next');
    next.textContent = '›';
    const today = createPisiDayRulerControl('pisi-day-ruler-link pisi-day-ruler-today', 'today');
    const calendar = createPisiDayRulerControl('pisi-day-ruler-link pisi-day-ruler-calendar', 'calendar');
    const diaries = createPisiDayRulerControl('pisi-day-ruler-link pisi-day-ruler-diaries', 'diaries');
    // Three columns: the month, the two weeks between their arrows in the middle, the links at the end.
    const track = document.createElement('div');
    track.className = 'pisi-day-ruler-track';
    track.append(previous, days, next);
    const links = document.createElement('div');
    links.className = 'pisi-day-ruler-links';
    links.append(today, calendar, diaries);
    ruler.append(month, track, links);

    ruler.addEventListener('click', (event) => {
        const target = event.target instanceof Element ? event.target.closest('button') : null;
        if (!target || !ruler.contains(target)) return;
        if (target.dataset.date) {
            void window.openPisiDiaryForDate?.(target.dataset.date);
            return;
        }
        const action = target.dataset.dayRulerAction;
        if (action === 'previous' || action === 'next') {
            pisiDayRulerState.start = shiftPisiIsoDay(pisiDayRulerState.start, action === 'next' ? 7 : -7);
            renderPisiDayRuler();
        } else if (action === 'today') {
            pisiDayRulerState.start = getPisiDayRulerWeekStart(pisiDayRulerState.today);
            renderPisiDayRuler();
            ruler.querySelector('.pisi-day-ruler-day[aria-current="date"]')?.focus();
        } else if (action === 'calendar') {
            openPisiDayRulerCalendar();
        } else if (action === 'diaries') {
            window.openPisiDiaryFeed?.();
        }
    });

    app.appendChild(ruler);
    return ruler;
}

/** "Open calendar": the task workspace in its calendar view. */
function openPisiDayRulerCalendar() {
    if (!window.openPisiTaskWorkspace?.()) return;
    document.querySelector('#pisi-task-workspace [data-pisi-task-view-button="calendar"]:not([aria-pressed="true"])')?.click();
}

function getPisiDayRulerSelectedDay() {
    return getPisiDiaryDayOfPath(window.activeCenterNode?.path || '') || '';
}

function getPisiDayRulerDiaryDays() {
    return new Set(window.getPisiDiaryDates?.() || []);
}

/** The marks and the accessible name of the drawn days, in place. */
function updatePisiDayRulerMarks() {
    const ruler = document.getElementById('pisi-day-ruler');
    if (!ruler || ruler.hidden) return false;
    const language = getPisiDayRulerLanguage();
    const summary = getPisiTaskCalendarSummary(window.getPisiTasks?.() || []);
    const diaryDays = getPisiDayRulerDiaryDays();
    const selected = getPisiDayRulerSelectedDay();
    for (const button of ruler.querySelectorAll('.pisi-day-ruler-day[data-date]')) {
        const day = button.dataset.date;
        const marks = getPisiDayRulerMarks(day, { today: pisiDayRulerState.today, summary: summary.get(day), hasDiary: diaryDays.has(day) });
        button.classList.toggle('has-open-tasks', marks.open);
        button.classList.toggle('has-done-tasks', marks.done);
        button.classList.toggle('has-diary', marks.diary);
        button.classList.toggle('is-late', marks.late);
        button.classList.toggle('is-selected', day === selected);
        if (marks.today) button.setAttribute('aria-current', 'date');
        else button.removeAttribute('aria-current');
        button.setAttribute('aria-pressed', day === selected ? 'true' : 'false');
        const name = [
            getPisiDayRulerDayName(day, language),
            marks.today ? pisiDayRulerTranslate('Bugün') : '',
            marks.late ? pisiDayRulerTranslate('Gecikmiş görev var') : marks.open ? pisiDayRulerTranslate('Açık görev var') : '',
            marks.done ? pisiDayRulerTranslate('Bütün görevler tamamlandı') : '',
            marks.diary ? pisiDayRulerTranslate('Günlük var') : ''
        ]
            .filter(Boolean)
            .join(', ');
        if (button.getAttribute('aria-label') !== name) button.setAttribute('aria-label', name);
    }
    return true;
}

/** Draws the two weeks from the remembered Monday (the week of today when the ruler starts). */
function renderPisiDayRuler() {
    const ruler = ensurePisiDayRuler();
    if (!ruler || ruler.hidden) return;
    const language = getPisiDayRulerLanguage();
    pisiDayRulerState.today = getPisiLocalToday();
    if (!pisiDayRulerState.start) pisiDayRulerState.start = getPisiDayRulerWeekStart(pisiDayRulerState.today);
    const days = getPisiDayRulerDays(pisiDayRulerState.start);

    ruler.setAttribute('aria-label', pisiDayRulerTranslate('Gün cetveli'));
    ruler.querySelector('.pisi-day-ruler-month').textContent = getPisiDayRulerMonthLabel(days, language);
    const previous = ruler.querySelector('[data-day-ruler-action="previous"]');
    const next = ruler.querySelector('[data-day-ruler-action="next"]');
    previous.setAttribute('aria-label', pisiDayRulerTranslate('Önceki hafta'));
    previous.title = previous.getAttribute('aria-label');
    next.setAttribute('aria-label', pisiDayRulerTranslate('Sonraki hafta'));
    next.title = next.getAttribute('aria-label');
    const today = ruler.querySelector('[data-day-ruler-action="today"]');
    today.textContent = pisiDayRulerTranslate('Bugün');
    today.hidden = isPisiDayRulerShowingDay(days, pisiDayRulerState.today);
    ruler.querySelector('[data-day-ruler-action="calendar"]').textContent = pisiDayRulerTranslate('Takvimi aç');
    ruler.querySelector('[data-day-ruler-action="diaries"]').textContent = pisiDayRulerTranslate('Günlükler');

    const list = ruler.querySelector('.pisi-day-ruler-days');
    list.setAttribute('aria-label', pisiDayRulerTranslate('Günler'));
    list.replaceChildren(
        ...days.map((day) => {
            const button = createPisiDayRulerControl('pisi-day-ruler-day');
            button.dataset.date = day;
            const weekday = document.createElement('span');
            weekday.className = 'pisi-day-ruler-weekday';
            weekday.setAttribute('aria-hidden', 'true');
            weekday.textContent = getPisiDayRulerWeekday(day, language);
            const number = document.createElement('span');
            number.className = 'pisi-day-ruler-number';
            number.setAttribute('aria-hidden', 'true');
            number.textContent = String(Number(day.slice(8, 10)));
            button.append(weekday, number);
            return button;
        })
    );
    updatePisiDayRulerMarks();
}

/** Shows or hides the ruler by the preference and the appearance; a hidden ruler takes no space. */
function syncPisiDayRulerVisibility() {
    const ruler = ensurePisiDayRuler();
    if (!ruler) return false;
    const shown = getPisiDayRulerShown();
    const app = document.getElementById('pisi-app');
    if (shown) app.dataset.pisiDayRuler = 'shown';
    else delete app.dataset.pisiDayRuler;
    if (ruler.hidden === !shown) {
        if (shown) renderPisiDayRuler();
        return shown;
    }
    ruler.hidden = !shown;
    if (shown) renderPisiDayRuler();
    // Pisi's corner sits at the ruler's right end (renderer/shell/pisi-pet-corner.mjs).
    document.dispatchEvent(new CustomEvent('pisi:day-ruler-changed', { detail: { shown } }));
    return shown;
}

/** At midnight today moves on: the ruler is drawn again (and the day after that, again). */
function schedulePisiDayRulerMidnight() {
    window.clearTimeout(pisiDayRulerState.midnightTimer);
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5);
    pisiDayRulerState.midnightTimer = window.setTimeout(() => {
        const previousWeek = getPisiDayRulerWeekStart(pisiDayRulerState.today);
        if (pisiDayRulerState.start === previousWeek) pisiDayRulerState.start = '';
        renderPisiDayRuler();
        schedulePisiDayRulerMidnight();
    }, midnight.getTime() - now.getTime());
}

let pisiDayRulerMarksFrame = 0;
function schedulePisiDayRulerMarks() {
    if (pisiDayRulerMarksFrame) return;
    pisiDayRulerMarksFrame = window.requestAnimationFrame(() => {
        pisiDayRulerMarksFrame = 0;
        updatePisiDayRulerMarks();
    });
}

function setupPisiDayRuler() {
    if (!ensurePisiDayRuler()) return;
    syncPisiDayRulerVisibility();
    schedulePisiDayRulerMidnight();
    // The appearance (Tezhip) decides while the user has not chosen.
    document.addEventListener('pisi:theme-changed', () => syncPisiDayRulerVisibility());
    document.addEventListener('pisi:task-store-updated', schedulePisiDayRulerMarks);
    document.addEventListener('pisi:active-node-changed', schedulePisiDayRulerMarks);
    // The diary days arrive after the project opens and change when a diary is made (pisi-diary-days.mjs).
    document.addEventListener('pisi:diary-dates-changed', schedulePisiDayRulerMarks);
    document.addEventListener('pisi:project-loaded', () => {
        pisiDayRulerState.start = '';
        renderPisiDayRuler();
    });
    window.pisiI18n?.onLanguageChanged?.(() => renderPisiDayRuler());
}

if (document.readyState === 'complete') setupPisiDayRuler();
else document.addEventListener('DOMContentLoaded', setupPisiDayRuler, { once: true });

const moduleApi = {};
Object.defineProperties(moduleApi, {
    getPisiDayRulerShown: {
        enumerable: true,
        get() {
            return getPisiDayRulerShown;
        }
    },
    setPisiDayRulerPreference: {
        enumerable: true,
        get() {
            return setPisiDayRulerPreference;
        }
    }
});

registerModule('calendar.day-ruler', moduleApi);
