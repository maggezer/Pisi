// The inside of a text block as a small tree, so that the editor can show it
// and write it back without the browser's own serializer deciding what goes
// to disk (rule V2). A tree holds text, line breaks, formatting (bold, italic,
// underline, strike, code, sub, sup), kept spans and fonts and links. A link
// keeps the exact HTML it was read with and a kept span or font its exact
// opening tag: mobile shows them and moves them around but never rewrites them.

import { decodeEntities, parseTagAttributes, walkTags } from '../../../shared/html-tokens.mjs';
import { isPisiKeptInlineTag } from '../../../shared/note-blocks.mjs';

export const PISI_INLINE_FORMAT_TAGS = Object.freeze(['b', 'em', 'i', 's', 'strong', 'u', 'code', 'sub', 'sup']);
// Tags kept with their exact opening tag (shared/note-blocks.mjs isPisiKeptInlineTag).
const KEPT_TAGS = Object.freeze(['span', 'font']);

/** Text as the browser would show it. Unlike `decodeEntities`' default, a no-break space stays a no-break space. */
export const decodeInlineText = (text) => decodeEntities(text, { nbsp: '\u00a0' });

/** Text as the desktop editor's HTML holds it (what `innerHTML` writes). */
export function escapeInlineText(text) {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/ /g, '&nbsp;');
}

/**
 * Reads inline HTML into nodes:
 * `{ type: 'text', text }`, `{ type: 'br' }`, `{ type: 'format', tag, children }`,
 * `{ type: 'span', tag, open, style, children }` (a kept span or font: `tag` is `span` or `font`,
 * `open` its opening tag as read, `style` what it shows: its `style` attribute, for a font its
 * colour) and `{ type: 'link', html, text, attributes }`.
 * Tags it does not know are dropped and what they hold is kept, so the text of
 * any block can be shown; only blocks shared/note-blocks.mjs calls editable are written back.
 */
export function parseInlineHtml(html) {
    const source = String(html ?? '');
    const root = [];
    const stack = [{ tag: null, children: root }];
    let cursor = 0;
    let link = null;

    const pushText = (end) => {
        if (end > cursor) stack.at(-1).children.push({ type: 'text', text: decodeInlineText(source.slice(cursor, end)) });
    };

    walkTags(source, (token) => {
        if (link) {
            if (token.name !== 'a' || !token.closing) return;
            const inner = source.slice(link.openEnd, token.start).replace(/<[^>]*>/g, '');
            stack.at(-1).children.push({
                type: 'link',
                html: source.slice(link.start, token.end),
                text: decodeInlineText(inner),
                attributes: parseTagAttributes(source.slice(link.start, link.openEnd))
            });
            link = null;
            cursor = token.end;
            return;
        }
        pushText(token.start);
        cursor = token.end;
        if (token.comment) return;
        if (token.name === 'a') {
            if (!token.closing) link = { start: token.start, openEnd: token.end };
        } else if (token.name === 'br') {
            if (!token.closing) stack.at(-1).children.push({ type: 'br' });
        } else if (PISI_INLINE_FORMAT_TAGS.includes(token.name)) {
            if (!token.closing) {
                const node = { type: 'format', tag: token.name, children: [] };
                stack.at(-1).children.push(node);
                stack.push(node);
            } else if (stack.at(-1).tag === token.name) stack.pop();
        } else if (KEPT_TAGS.includes(token.name)) {
            const open = source.slice(token.start, token.end);
            const node = !token.closing && !token.selfClosing ? makeKeptNode(open) : null;
            if (node) {
                stack.at(-1).children.push(node);
                stack.push(node);
            } else if (token.closing && stack.at(-1).tag === token.name) stack.pop();
        }
    });
    // A link that never closes is shown as its text.
    if (link) cursor = link.openEnd;
    stack.length = Math.max(stack.length, 1);
    if (cursor < source.length) stack.at(-1).children.push({ type: 'text', text: decodeInlineText(source.slice(cursor).replace(/<[^>]*>/g, '')) });
    return root;
}

/** The node of a kept span or font for its opening tag (with no children yet), or null when the tag is not kept. */
export function makeKeptNode(open) {
    if (!isPisiKeptInlineTag(open)) return null;
    const tag = /^<([a-z]+)/i.exec(open)[1].toLowerCase();
    return { type: 'span', tag, open, style: shownStyle(tag, open), children: [] };
}

/** The style a kept tag shows: a span's `style`; a font's colour (its `size` and `face` are not shown on the phone). */
function shownStyle(tag, open) {
    const attributes = parseTagAttributes(open);
    if (tag !== 'font') return attributes.style ?? '';
    const color = /^#?[0-9a-z]{1,20}$/i.test(attributes.color ?? '') ? `color: ${attributes.color};` : '';
    return `${color}${attributes.style ?? ''}`;
}

function write(nodes) {
    return nodes
        .map((node) => {
            if (node.type === 'text') return escapeInlineText(node.text);
            if (node.type === 'br') return '<br>';
            if (node.type === 'link') return node.html;
            if (node.type === 'span') {
                const inner = write(node.children);
                return inner ? `${node.open}${inner}</${node.tag}>` : '';
            }
            const inner = PISI_INLINE_FORMAT_TAGS.includes(node.tag) ? write(node.children) : '';
            return inner ? `<${node.tag}>${inner}</${node.tag}>` : '';
        })
        .join('');
}

/** Inner HTML of a text block for the nodes. An empty block holds one `<br>`, as on the desktop. */
export function inlineToHtml(nodes) {
    const html = write(nodes);
    return html && html !== '<br>' ? html : '<br>';
}

/** The nodes as plain text; a line break is a new line. */
export function inlineToText(nodes) {
    return nodes.map((node) => (node.type === 'br' ? '\n' : node.children ? inlineToText(node.children) : node.text)).join('');
}
