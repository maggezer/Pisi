// What the Notes tab lists (docs/mobile-plan.md M7): the notes, as the tree
// (note-tree.mjs), or the diary days, as the diary feed. A search narrows both
// and keeps the search index's order: title matches first.

export const PISI_NOTE_FILTERS = Object.freeze(['notes', 'diary']);
export const PISI_DEFAULT_NOTE_FILTER = 'notes';

/**
 * The index entries (`project.notes.list()`) each filter shows: `{ notes, diary }`.
 * `search(text)` is the search index's query; a blank query keeps everything.
 * A diary day with only tasks is not in the feed and is not counted.
 */
export function groupNotes({ notes, query = '', search }) {
    const found = String(query).trim() ? search(query) : notes;
    return { notes: found.filter((note) => note.kind === 'note'), diary: found.filter((note) => note.kind === 'diary' && note.written) };
}

/** The day a diary note is for (`YYYY-MM-DD`, from its `diary/<day>.node` key), or null. */
export function getDiaryDay(note) {
    const match = /^diary\/(\d{4}-\d{2}-\d{2})\.node$/.exec(String(note?.key ?? ''));
    return match ? match[1] : null;
}

/** A note's preview on one line: the blocks of the note are apart, never run together (G7). */
export const getNotePreview = (note) => String(note?.preview ?? '').replace(/\s*\n\s*/g, ' ');
