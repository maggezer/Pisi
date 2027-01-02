// What the Notes tab and the Diary tab list (docs/mobile-plan.md M7): the
// notes, as the tree (note-tree.mjs), and the diary days, as the diary feed.
// A search keeps the search index's order: title matches first.

const find = ({ notes, query = '', search }) => (String(query).trim() ? search(query) : notes);

/** The notes among the index entries (`project.notes.list()`). `search(text)` is the search index's query; a blank query keeps everything. */
export const findNotes = (options) => find(options).filter((note) => note.kind === 'note');

/** The written diary days, in the same way. A day with only tasks is not in the feed. */
export const findDiaryDays = (options) => find(options).filter((note) => note.kind === 'diary' && note.written);

/** The day a diary note is for (`YYYY-MM-DD`, from its `diary/<day>.node` key), or null. */
export function getDiaryDay(note) {
    const match = /^diary\/(\d{4}-\d{2}-\d{2})\.node$/.exec(String(note?.key ?? ''));
    return match ? match[1] : null;
}

/** A note's preview on one line: the blocks of the note are apart, never run together (G7). */
export const getNotePreview = (note) => String(note?.preview ?? '').replace(/\s*\n\s*/g, ' ');
