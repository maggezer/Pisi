// Pure rules of the day ruler (docs/design-plan.md TD5): which two weeks it
// shows, how the month above them is named, how each day is marked and
// whether the ruler is shown at all. Dates are `YYYY-MM-DD` strings; the
// caller passes today, so nothing here reads the clock.

export const PISI_DAY_RULER_DAYS = 14;
export const PISI_DAY_RULER_STORAGE_KEY = 'pisi.dayRuler.v1';

const PISI_DAY_RULER_WEEKDAYS = Object.freeze({
    tr: Object.freeze(['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz']),
    eng: Object.freeze(['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'])
});

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parsePisiIsoDay(isoDate) {
    const match = ISO_DATE.exec(String(isoDate || ''));
    if (!match) return null;
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    return date.toISOString().slice(0, 10) === match[0] ? date : null;
}

function toPisiIsoDay(date) {
    return date.toISOString().slice(0, 10);
}

/** `isoDate` moved by `days` (negative goes back); null for an invalid date. */
export function shiftPisiIsoDay(isoDate, days) {
    const date = parsePisiIsoDay(isoDate);
    if (!date) return null;
    date.setUTCDate(date.getUTCDate() + Math.trunc(Number(days) || 0));
    return toPisiIsoDay(date);
}

/** The Monday of the week holding `isoDate` (weeks start on Monday, as in the calendar). */
export function getPisiDayRulerWeekStart(isoDate) {
    const date = parsePisiIsoDay(isoDate);
    if (!date) return null;
    return shiftPisiIsoDay(isoDate, -((date.getUTCDay() + 6) % 7));
}

/** The days on the ruler: two weeks from the Monday `start`. */
export function getPisiDayRulerDays(start, count = PISI_DAY_RULER_DAYS) {
    const monday = getPisiDayRulerWeekStart(start);
    if (!monday) return [];
    return Array.from({ length: count }, (_, index) => shiftPisiIsoDay(monday, index));
}

/** Short weekday name of a day, Monday first: "Pt" … "Pz" in Turkish, "Mo" … "Su" in English. */
export function getPisiDayRulerWeekday(isoDate, language = 'tr') {
    const date = parsePisiIsoDay(isoDate);
    if (!date) return '';
    const names = PISI_DAY_RULER_WEEKDAYS[language === 'eng' ? 'eng' : 'tr'];
    return names[(date.getUTCDay() + 6) % 7];
}

function formatPisiDayRulerParts(isoDate, language, options) {
    const date = parsePisiIsoDay(isoDate);
    if (!date) return '';
    return new Intl.DateTimeFormat(language === 'eng' ? 'en-GB' : 'tr-TR', { timeZone: 'UTC', ...options }).format(date);
}

/**
 * The month over the ruler: "Kasım 2026"; two months "Kasım – Aralık 2026";
 * across a new year "Aralık 2026 – Ocak 2027".
 */
export function getPisiDayRulerMonthLabel(days, language = 'tr') {
    const first = days?.[0];
    const last = days?.[days.length - 1];
    if (!parsePisiIsoDay(first) || !parsePisiIsoDay(last)) return '';
    const month = (day) => formatPisiDayRulerParts(day, language, { month: 'long' });
    const year = (day) => day.slice(0, 4);
    if (first.slice(0, 7) === last.slice(0, 7)) return `${month(first)} ${year(first)}`;
    if (year(first) === year(last)) return `${month(first)} – ${month(last)} ${year(last)}`;
    return `${month(first)} ${year(first)} – ${month(last)} ${year(last)}`;
}

/** The day's full name for screen readers: "Cumartesi, 14 Kasım 2026". */
export function getPisiDayRulerDayName(isoDate, language = 'tr') {
    return formatPisiDayRulerParts(isoDate, language, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * The marks of one day, from the calendar's task summary of that day
 * (`getPisiTaskCalendarSummary`, shared/task-diary.mjs) and whether it has a
 * diary: open tasks, all tasks done, a diary without tasks, and late (before
 * today with an open task, the phone's `isLateDay`).
 * @param {string} isoDate
 * @param {{ today?: string, summary?: { total?: number, open?: number } | null, hasDiary?: boolean }} [options]
 */
export function getPisiDayRulerMarks(isoDate, { today = '', summary = null, hasDiary = false } = {}) {
    const open = Number(summary?.open) > 0;
    const done = !open && Number(summary?.total) > 0;
    return {
        today: isoDate === today,
        open,
        done,
        diary: Boolean(hasDiary) && !open && !done,
        late: open && Boolean(today) && isoDate < today
    };
}

/** Whether today is among the days on the ruler. */
export function isPisiDayRulerShowingDay(days, isoDate) {
    return Array.isArray(days) && days.includes(isoDate);
}

/** The stored choice: 'on', 'off', or '' when the user has not chosen (the ruler then follows the appearance). */
export function normalizePisiDayRulerPreference(value) {
    return value === 'on' || value === 'off' ? value : '';
}

/**
 * Whether the ruler is shown. Until the user chooses, it comes with Tezhip
 * and stays off under Koyu and Açık, so they look as before (TV7).
 */
export function isPisiDayRulerShown(preference, skin) {
    const choice = normalizePisiDayRulerPreference(preference);
    if (choice) return choice === 'on';
    return skin === 'tezhip';
}
