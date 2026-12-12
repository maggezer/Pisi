// Reading HTML as text, tag by tag, without building a DOM. The note modules
// use it to cut a note's content by position, so that whatever is not edited
// can be copied back as the very same characters.

import { getPisiHtmlNamedEntity } from './html-entities.mjs';

const TAG_NAME = /^<\/?([A-Za-z][A-Za-z0-9-]*)/;

/** End index (exclusive) of the tag that starts at `start`, honouring quoted attribute values; -1 when unterminated. */
export function findTagEnd(html, start) {
    let quote = '';
    for (let index = start + 1; index < html.length; index += 1) {
        const char = html[index];
        if (quote) {
            if (char === quote) quote = '';
        } else if (char === '"' || char === "'") {
            quote = char;
        } else if (char === '>') {
            return index + 1;
        }
    }
    return -1;
}

const ENTITY = /&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi;

/** The character a named or numeric reference stands for, or null for one this code does not know. */
function decodeReference(name, { nbsp }) {
    if (name[0] === '#') {
        const code = name[1].toLowerCase() === 'x' ? Number.parseInt(name.slice(2), 16) : Number.parseInt(name.slice(1), 10);
        return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : null;
    }
    if (name === 'nbsp') return nbsp;
    if (name === 'apos') return "'";
    return getPisiHtmlNamedEntity(name);
}

/**
 * Text for HTML text: every reference a browser knows (HTML 4 names, `&apos;`
 * and numeric ones) becomes its character, an unknown one stays as it is.
 * A no-break space becomes a plain space unless `nbsp` says otherwise.
 */
export function decodeEntities(value, { nbsp = ' ' } = {}) {
    return String(value).replace(ENTITY, (entity, name) => decodeReference(name, { nbsp }) ?? entity);
}

/** Attributes of an opening tag as a plain object (values entity-decoded; valueless attributes are ''). */
export function parseTagAttributes(openTag) {
    const attributes = {};
    const body = openTag.replace(/^<[A-Za-z][A-Za-z0-9-]*/, '').replace(/\/?>$/, '');
    const pattern = /([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    for (let match = pattern.exec(body); match; match = pattern.exec(body)) {
        const name = match[1].toLowerCase();
        if (!(name in attributes)) attributes[name] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? '');
    }
    return attributes;
}

/**
 * Walks the tags of `html` from `from`. Calls `onTag({ start, end, name, closing, selfClosing })`
 * for every tag and returns false when the markup cannot be followed (an
 * unterminated tag or comment).
 */
export function walkTags(html, onTag) {
    let index = 0;
    while (index < html.length) {
        const open = html.indexOf('<', index);
        if (open < 0) return true;
        if (html.startsWith('<!--', open)) {
            const close = html.indexOf('-->', open + 4);
            if (close < 0) return false;
            onTag({ start: open, end: close + 3, comment: true });
            index = close + 3;
            continue;
        }
        const name = TAG_NAME.exec(html.slice(open, open + 64));
        if (!name) {
            // A lone `<` in text.
            index = open + 1;
            continue;
        }
        const end = findTagEnd(html, open);
        if (end < 0) return false;
        onTag({ start: open, end, name: name[1].toLowerCase(), closing: html[open + 1] === '/', selfClosing: html[end - 2] === '/' });
        index = end;
    }
    return true;
}

/** False when the text has a named reference this code does not know, so could not write back as the same text. */
export function hasOnlyKnownEntities(html) {
    for (const match of String(html).matchAll(ENTITY)) if (decodeReference(match[1], { nbsp: ' ' }) === null) return false;
    return true;
}
