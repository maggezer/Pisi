import { PISI_DIARY_FOLDER, getPisiDiaryDateFromFileName } from '../../shared/diary-rules.mjs';

// The note heading of the Tezhip editor (docs/design-plan.md TD3), pure: what
// the heading above the text says for an open note or diary day. It is only
// shown, never written to the note (TV1).

/** The date of a diary day (`diary/YYYY-MM-DD.node`), '' for any other path. */
export function getPisiDiaryDayOfPath(notePath) {
    const parts = String(notePath || '').split(/[\\/]+/);
    if (parts.length < 2 || parts.at(-2) !== PISI_DIARY_FOLDER) return '';
    return getPisiDiaryDateFromFileName(parts.at(-1)) || '';
}

/** True for a day of the project's diary. */
export function isPisiDiaryNotePath(notePath) {
    return Boolean(getPisiDiaryDayOfPath(notePath));
}

function getPisiNoteHeadingLocale(language) {
    return language === 'eng' ? 'en-GB' : 'tr-TR';
}

function getPisiNoteFileTitle(notePath) {
    return String(
        String(notePath || '')
            .split(/[\\/]+/)
            .at(-1) || ''
    ).replace(/\.node$/i, '');
}

/**
 * @param {{ path?: string, title?: string, createdAt?: string, language?: string, labels?: { note: string, diary: string } }} input
 * @returns {{ kind: 'note' | 'diary', label: string, date: string, title: string }}
 */
export function getPisiNoteHeadingModel({ path = '', title = '', createdAt = '', language = 'tr', labels = { note: 'Not', diary: 'Günlük' } } = {}) {
    const locale = getPisiNoteHeadingLocale(language);
    const day = getPisiDiaryDayOfPath(path);
    if (day) {
        const [year, month, date] = day.split('-').map(Number);
        const when = new Date(Date.UTC(year, month - 1, date));
        return {
            kind: 'diary',
            label: labels.diary,
            date: '',
            title: new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(when)
        };
    }
    const created = createdAt ? new Date(createdAt) : null;
    const date =
        created && !Number.isNaN(created.getTime()) ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(created) : '';
    return {
        kind: 'note',
        label: labels.note,
        date,
        title: String(title || '').trim() || getPisiNoteFileTitle(path)
    };
}
