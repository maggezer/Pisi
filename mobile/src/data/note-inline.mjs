// The inside of a text block as a small tree, so that the editor can show it
// and write it back without the browser's own serializer deciding what goes
// to disk (rule V2). A tree holds text, line breaks, formatting (bold, italic,
// underline, strike), the desktop's styled spans and links. A link keeps the
// exact HTML it was read with and a styled span its exact opening tag: mobile
// shows them and moves them around but never rewrites them.

import { decodeEntities, parseTagAttributes, walkTags } from '../../../shared/html-tokens.mjs';
import { isPisiStyledSpanTag } from '../../../shared/note-blocks.mjs';

export const PISI_INLINE_FORMAT_TAGS = Object.freeze(['b', 'em', 'i', 's', 'strong', 'u']);

/** Text as the browser would show it. Unlike `decodeEntities`' default, a no-break space stays a no-break space. */
export const decodeInlineText = (text) => decodeEntities(text, { nbsp: '\u00a0' });

/** Text as the desktop editor's HTML holds it (what `innerHTML` writes). */
export function escapeInlineText(text) {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/ /g, '&nbsp;');
}

/**
 * Reads inline HTML into nodes:
 * `{ type: 'text', text }`, `{ type: 'br' }`, `{ type: 'format', tag, children }`,
 * `{ type: 'span', open, style, children }` (a styled span: `open` is its opening tag as read,
 * `style` its `style` attribute) and `{ type: 'link', html, text, attributes }`.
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
        } else if (token.name === 'span') {
            const open = source.slice(token.start, token.end);
            if (!token.closing && !token.selfClosing && isPisiStyledSpanTag(open)) {
                const node = { type: 'span', tag: 'span', open, style: parseTagAttributes(open).style ?? '', children: [] };
                stack.at(-1).children.push(node);
                stack.push(node);
            } else if (token.closing && stack.at(-1).tag === 'span') stack.pop();
        }
    });
    // A link that never closes is shown as its text.
    if (link) cursor = link.openEnd;
    stack.length = Math.max(stack.length, 1);
    if (cursor < source.length) stack.at(-1).children.push({ type: 'text', text: decodeInlineText(source.slice(cursor).replace(/<[^>]*>/g, '')) });
    return root;
}

function write(nodes) {
    return nodes
        .map((node) => {
            if (node.type === 'text') return escapeInlineText(node.text);
            if (node.type === 'br') return '<br>';
            if (node.type === 'link') return node.html;
            if (node.type === 'span') {
                const inner = write(node.children);
                return inner ? `${node.open}${inner}</span>` : '';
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
