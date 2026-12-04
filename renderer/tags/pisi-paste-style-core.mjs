// Pure rules of the note editor paste (docs/editor-paste-rules.md): which
// styles of clipboard HTML are kept, how colors are read, how HTML whitespace
// collapses and how Word list paragraphs are recognized. No DOM here: the
// callers in pisi-paste-sanitize.mjs and pisi-paste-blocks.mjs pass values in.

const HEADING_TAG = /^H[1-6]$/;
const BLOCK_TAGS = new Set(
    'ADDRESS ARTICLE ASIDE BLOCKQUOTE DD DIV DL DT FIGCAPTION FOOTER H1 H2 H3 H4 H5 H6 HEADER HR LI MAIN OL P PRE SECTION TABLE TBODY TD TFOOT TH THEAD TR UL'.split(
        ' '
    )
);
const NAMED_COLORS = { black: [0, 0, 0], white: [255, 255, 255], windowtext: [0, 0, 0], window: [255, 255, 255] };

export function isPisiPasteBlockTag(tag = '') {
    return BLOCK_TAGS.has(String(tag).toUpperCase());
}

/**
 * Chromium writes the computed style of the copied text into the clipboard
 * HTML (the source page's colors, font and background). Such a style always
 * carries properties nobody sets by hand on text: `orphans`, `widows` or
 * `-webkit-text-stroke-width`.
 */
export function isPisiComputedStyleDump(cssText = '') {
    return /(?:^|;)\s*(?:orphans|widows|-webkit-text-stroke-width)\s*:/i.test(String(cssText));
}

/** Reads a CSS color as `[r, g, b, alpha]`, or null for a color it does not know. */
export function parsePisiPasteColor(value = '') {
    const text = String(value).trim().toLowerCase();
    if (!text) return null;
    if (text === 'transparent') return [0, 0, 0, 0];
    if (NAMED_COLORS[text]) return [...NAMED_COLORS[text], 1];
    const hex = text.match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/);
    if (hex) {
        const digits = hex[1].length <= 4 ? hex[1].replace(/./g, '$&$&') : hex[1];
        const channels = digits.match(/../g).map((pair) => parseInt(pair, 16));
        return [channels[0], channels[1], channels[2], channels.length === 4 ? channels[3] / 255 : 1];
    }
    const rgb = text.match(/^rgba?\(\s*([\d.]+%?)[\s,]+([\d.]+%?)[\s,]+([\d.]+%?)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
    if (!rgb) return null;
    const channel = (part) => Math.round(Math.min(255, Math.max(0, part.endsWith('%') ? (parseFloat(part) * 255) / 100 : parseFloat(part))));
    const alpha = rgb[4] === undefined ? 1 : rgb[4].endsWith('%') ? parseFloat(rgb[4]) / 100 : parseFloat(rgb[4]);
    return [channel(rgb[1]), channel(rgb[2]), channel(rgb[3]), Math.min(1, Math.max(0, alpha))];
}

/**
 * A background that is a page surface, not a text highlight: transparent, or
 * a grey between black and white. Highlights (yellow, green ...) have a hue.
 */
export function isPisiPageSurfaceColor(value = '') {
    const color = parsePisiPasteColor(value);
    if (!color) return /^(?:initial|inherit|unset|revert|none|currentcolor|canvas|window)$/i.test(String(value).trim());
    if (color[3] === 0) return true;
    return Math.max(color[0], color[1], color[2]) - Math.min(color[0], color[1], color[2]) <= 12;
}

/** Plain black (or near black) text: every document editor's default, so it is not kept. */
export function isPisiDefaultTextColor(value = '') {
    const text = String(value).trim().toLowerCase();
    if (/^(?:initial|inherit|unset|revert|currentcolor|canvastext|windowtext)$/.test(text)) return true;
    const color = parsePisiPasteColor(text);
    return Boolean(color && (color[3] === 0 || Math.max(color[0], color[1], color[2]) <= 16));
}

/**
 * The value for `<font color>`: hex for RGB colors (the HTML attribute does
 * not read `rgb()`), a named color as it is, '' for a color that is dropped.
 */
export function toPisiFontColor(value = '') {
    const text = String(value).trim().toLowerCase();
    if (!text || isPisiDefaultTextColor(text)) return '';
    const color = parsePisiPasteColor(text);
    if (color)
        return (
            '#' +
            color
                .slice(0, 3)
                .map((channel) => channel.toString(16).padStart(2, '0'))
                .join('')
        );
    return /^[a-z]{3,20}$/.test(text) ? text : '';
}

function isPisiBoldWeight(value = '') {
    const text = String(value).trim().toLowerCase();
    return text === 'bold' || text === 'bolder' || (Number(text) >= 600 && Number(text) <= 1000);
}

/**
 * Which styles of one clipboard element survive. `props` holds the element's
 * resolved style values (`background-color`, `color`, `font-weight`,
 * `font-style`, `text-decoration-line` or `text-decoration`, `text-align`,
 * `white-space`); `dump` says the style is Chromium's computed style.
 *
 * Kept: bold, italic, underline and strike, alignment other than the start,
 * a highlight (a background with a hue, on inline text), and a text color,
 * returned as `fontColor` for a `<font color>` so the theme keeps it readable.
 * Dropped: font family and size (the note's own font applies), page
 * backgrounds, block backgrounds and the look of headings.
 *
 * @returns {{ style: Record<string, string>, fontColor: string, preserveWhitespace: boolean }}
 */
export function filterPisiPasteStyle(props = {}, { tag = 'SPAN', dump = false } = {}) {
    const upper = String(tag).toUpperCase();
    const heading = HEADING_TAG.test(upper);
    const block = isPisiPasteBlockTag(upper);
    /** @type {Record<string, string>} */
    const style = {};
    const background = props['background-color'];
    if (background && !dump && !heading && !block && !isPisiPageSurfaceColor(background)) style['background-color'] = background;
    const weight = props['font-weight'];
    if (weight && !heading) {
        if (isPisiBoldWeight(weight)) style['font-weight'] = 'bold';
        else if (!dump && ['B', 'STRONG'].includes(upper) && /^(?:normal|[1-5]00)$/.test(String(weight).trim())) style['font-weight'] = 'normal';
    }
    const fontStyle = String(props['font-style'] || '').trim();
    if (/^(?:italic|oblique)/i.test(fontStyle)) style['font-style'] = 'italic';
    else if (!dump && fontStyle === 'normal' && ['I', 'EM'].includes(upper)) style['font-style'] = 'normal';
    const decoration = String(props['text-decoration-line'] || props['text-decoration'] || '').toLowerCase();
    const lines = ['underline', 'line-through'].filter((line) => decoration.includes(line));
    if (lines.length) style['text-decoration'] = lines.join(' ');
    const align = String(props['text-align'] || '')
        .trim()
        .toLowerCase();
    if (['center', 'right', 'justify'].includes(align)) style['text-align'] = align;
    const fontColor = dump || heading ? '' : toPisiFontColor(props.color || '');
    const preserveWhitespace = /^(?:pre|pre-wrap|pre-line|break-spaces)$/i.test(String(props['white-space'] || '').trim());
    return { style, fontColor, preserveWhitespace };
}

/**
 * HTML whitespace, collapsed the way a browser shows text that is not `pre`:
 * every run of spaces, tabs and line breaks becomes one space, and a space at
 * the start or end of a line goes. The editor shows spaces as they are
 * (`white-space: break-spaces`), so this is done once, on paste.
 *
 * `tokens` is the clipboard content in document order: `{ kind: 'text', value,
 * preserve }` for a text node, `{ kind: 'break' }` for a line break or a block
 * edge, `{ kind: 'content' }` for anything else visible (an image). Returns
 * the new value of every text token, in order.
 *
 * @param {Array<{ kind: 'text', value: string, preserve?: boolean } | { kind: 'break' } | { kind: 'content' }>} tokens
 * @returns {string[]}
 */
export function collapsePisiWhitespaceTokens(tokens = []) {
    const values = [];
    const textIndex = [];
    tokens.forEach((token, index) => {
        if (token.kind !== 'text') return;
        textIndex[index] = values.length;
        values.push(token.preserve ? String(token.value) : String(token.value).replace(/[ \t\n\r\f]+/g, ' '));
    });
    // A space after a line start or after another space goes.
    let lineStart = true;
    let afterSpace = false;
    tokens.forEach((token, index) => {
        if (token.kind === 'break') {
            lineStart = true;
            afterSpace = false;
            return;
        }
        if (token.kind === 'content') {
            lineStart = false;
            afterSpace = false;
            return;
        }
        const at = textIndex[index];
        if (token.preserve) {
            if (values[at]) {
                lineStart = false;
                afterSpace = false;
            }
            return;
        }
        if (values[at].startsWith(' ') && (lineStart || afterSpace)) values[at] = values[at].slice(1);
        if (values[at]) {
            lineStart = false;
            afterSpace = values[at].endsWith(' ');
        }
    });
    // A space before a line end goes.
    let lineEnd = true;
    for (let index = tokens.length - 1; index >= 0; index -= 1) {
        const token = tokens[index];
        if (token.kind === 'break') {
            lineEnd = true;
            continue;
        }
        if (token.kind === 'content') {
            lineEnd = false;
            continue;
        }
        const at = textIndex[index];
        if (!token.preserve && lineEnd && values[at].endsWith(' ')) values[at] = values[at].slice(0, -1);
        if (values[at]) lineEnd = false;
    }
    return values;
}

/** The list level of a Word list paragraph (`mso-list: l0 level2 lfo1`), or 0. */
export function readPisiWordListLevel(cssText = '') {
    const match = String(cssText).match(/mso-list\s*:\s*l\d+\s+level(\d+)/i);
    return match ? Math.min(7, Math.max(1, Number(match[1]))) : 0;
}

/** Whether the marker Word writes before a list paragraph numbers it (`1.`, `a)`, `iv.`). */
export function isPisiNumberedListMarker(text = '') {
    return /^\s*(?:\d+|[a-z]|[ivxlcdm]+)[.)]/i.test(String(text).replace(/ /g, ' '));
}
