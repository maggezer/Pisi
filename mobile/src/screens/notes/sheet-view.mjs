// A Sheet block of the desktop as a read-only table on the phone (pisi-error
// §5f). The desktop writes the table it shows into the note: column letters in
// the head, row numbers in the first cell of each row and the cells' shown
// values (formulas already worked out). Mobile reads those rows as text and
// never writes the block back (rule V8).

import { walkTags } from '../../../../shared/html-tokens.mjs';
import { htmlToText } from '../../../../shared/note-blocks.mjs';
import { h } from '../../ui/dom.mjs';

// A very large sheet is cut off on the phone; the desktop shows all of it.
export const PISI_SHEET_ROW_LIMIT = 500;

/**
 * The rows of a Sheet block's HTML: `{ rows: [{ head, cells: [{ text, header }] }], more }`.
 * `head` marks the rows of the table's head; `more` is true when rows past the limit were left out.
 */
export function readSheetRows(html, { limit = PISI_SHEET_ROW_LIMIT } = {}) {
    const source = String(html ?? '');
    const rows = [];
    let row = null;
    let cell = null;
    let section = '';
    let more = false;
    walkTags(source, (token) => {
        if (token.comment) return;
        if (token.name === 'thead' || token.name === 'tbody' || token.name === 'tfoot') section = token.closing ? '' : token.name;
        else if (token.name === 'tr') {
            if (!token.closing) row = { head: section === 'thead', cells: [] };
            else if (row) {
                if (rows.length < limit) rows.push(row);
                else more = true;
                row = null;
            }
        } else if (token.name === 'td' || token.name === 'th') {
            if (!token.closing) cell = { start: token.end, header: token.name === 'th' };
            else if (cell && row) {
                const text = htmlToText(source.slice(cell.start, token.start)).replace(/\s+/g, ' ').trim();
                row.cells.push({ text, header: cell.header });
                cell = null;
            }
        }
    });
    return { rows, more };
}

/** The table element for a Sheet block, or null when it holds no cell with text. */
export function renderSheetTable(segment, { t, label }) {
    const { rows, more } = readSheetRows(segment.inner ?? segment.html);
    if (!rows.some((row) => !row.head && row.cells.some((cell) => !cell.header && cell.text))) return null;
    const draw = (row) =>
        h(
            'tr',
            {},
            row.cells.map((cell) => h(cell.header ? 'th' : 'td', cell.header ? { scope: row.head ? 'col' : 'row' } : {}, cell.text))
        );
    const head = rows.filter((row) => row.head);
    const body = rows.filter((row) => !row.head);
    return h(
        'div',
        { class: 'pisi-note-sheet', role: 'region', 'aria-label': label, tabindex: '0' },
        h('table', {}, head.length ? h('thead', {}, head.map(draw)) : null, h('tbody', {}, body.map(draw))),
        more ? h('p', { class: 'pisi-note-sheet-more' }, t('note.sheet.more', { count: PISI_SHEET_ROW_LIMIT })) : null
    );
}
