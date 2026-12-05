import { isPisiImageBlockAttributeAllowed, isPisiImageElementAttributeAllowed, isPisiImageReference } from '../editor/pisi-editor-image-policy.mjs';
import { isPisiFileBlockAttributeAllowed } from '../editor/pisi-editor-file-policy.mjs';
import {
    collapsePisiWhitespaceTokens,
    filterPisiPasteStyle,
    isPisiComputedStyleDump,
    isPisiNumberedListMarker,
    isPisiPasteBlockTag,
    readPisiWordListLevel
} from './pisi-paste-style-core.mjs';

const pasteTags = new Set(
    'A B BLOCKQUOTE BR CODE DIV EM FONT H1 H2 H3 H4 H5 H6 HR I IMG LI OL P PRE S SPAN STRONG SUB SUP TABLE TBODY TD TH THEAD TFOOT TR U UL SECTION ARTICLE MAIN HEADER FOOTER ASIDE DD DT DL FIGCAPTION'.split(
        ' '
    )
);
const blockSelector =
    'address, article, aside, blockquote, dd, div, dl, dt, figcaption, footer, h1, h2, h3, h4, h5, h6, header, hr, li, main, ol, p, pre, section, table, ul';
const styleProps = ['background-color', 'color', 'font-style', 'font-weight', 'text-align', 'text-decoration', 'text-decoration-line', 'white-space'];
const internalData =
    /^data-pisi-(?:block-id|block-type|task-id|tag|done-for|heading-parent|section-break|section-exit|bullet-indent|bullet-collapsed|todo-(?:checkbox|for|parent|status|repeat|order|scheduled-at|deadline|reminder-at|duration-minutes|actual-minutes|completion-offset-days))$/;

export function safePisiPasteHref(value = '') {
    const href = String(value).trim();
    return !/[\u0000-\u0020\u007f]/.test(href) && /^(?:https?:|mailto:|#)/i.test(href) ? href : '';
}

function readPisiElementStyle(element) {
    /** @type {Record<string, string>} */
    const props = {};
    for (const property of styleProps) {
        const value = element.style.getPropertyValue(property);
        if (value && !/url\s*\(|expression\s*\(|@import|[<>]/i.test(value)) props[property] = value;
    }
    return props;
}

/**
 * Chromium's computed style on copied text (the source page's colors, font
 * and background) is not formatting: only bold, italic, underline, strike,
 * alignment and pre whitespace stay. Used for Pisi and external HTML alike.
 */
export function normalizePisiClipboardStyleDumps(root) {
    for (const element of /** @type {HTMLElement[]} */ (Array.from(root.querySelectorAll('[style]')))) {
        if (!isPisiComputedStyleDump(element.getAttribute('style') || '')) continue;
        const { style, preserveWhitespace } = filterPisiPasteStyle(readPisiElementStyle(element), { tag: element.tagName, dump: true });
        const whiteSpace = preserveWhitespace ? element.style.whiteSpace : '';
        element.removeAttribute('style');
        for (const [property, value] of Object.entries(style)) element.style.setProperty(property, value);
        if (whiteSpace) element.style.whiteSpace = whiteSpace;
        if (!element.style.cssText) element.removeAttribute('style');
    }
}

/**
 * Word writes a list item as a paragraph with `mso-list: l0 level1` and the
 * marker (`·`, `1.`) as text between `<![if !supportLists]>` and `<![endif]>`.
 * The marker goes and the paragraph becomes a list item of its level.
 */
function convertPisiWordLists(root) {
    const comments = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_COMMENT);
    while (walker.nextNode()) comments.push(walker.currentNode);
    const markers = new Map();
    for (const start of comments) {
        if (!start.isConnected && !root.contains(start)) continue;
        if (!/^\[if !supportLists\]/i.test(String(start.nodeValue).trim())) continue;
        const removed = [start];
        let node = start.nextSibling;
        while (node && !(node.nodeType === Node.COMMENT_NODE && /^\[endif\]/i.test(String(node.nodeValue).trim()))) {
            removed.push(node);
            node = node.nextSibling;
        }
        if (!node) continue;
        removed.push(node);
        const owner = start.parentElement?.closest('[style*="mso-list"]');
        if (owner)
            markers.set(
                owner,
                (markers.get(owner) || '') + removed.map((item) => (item.nodeType === Node.COMMENT_NODE ? '' : item.textContent || '')).join('')
            );
        removed.forEach((item) => item.parentNode?.removeChild(item));
    }
    for (const element of Array.from(root.querySelectorAll('[style*="mso-list"]'))) {
        if (!/mso-list\s*:\s*ignore/i.test(element.getAttribute('style') || '')) continue;
        const owner = element.parentElement?.closest('[style*="mso-list"]');
        if (owner) markers.set(owner, (markers.get(owner) || '') + element.textContent);
        element.remove();
    }
    for (const paragraph of Array.from(root.querySelectorAll('[style*="mso-list"]'))) {
        const level = readPisiWordListLevel(paragraph.getAttribute('style') || '');
        if (!level || !markers.has(paragraph)) continue;
        const numbered = isPisiNumberedListMarker(markers.get(paragraph));
        const item = document.createElement(String('li'));
        item.append(...paragraph.childNodes);
        const tag = numbered ? 'ol' : 'ul';
        const outer = document.createElement(tag);
        let inner = outer;
        for (let depth = numbered ? 1 : level; depth > 1; depth -= 1) {
            const nested = document.createElement(tag);
            inner.append(nested);
            inner = nested;
        }
        inner.append(item);
        paragraph.replaceWith(outer);
    }
}

/** Collapses HTML whitespace (see collapsePisiWhitespaceTokens): `preserved` text nodes and `pre` keep theirs. */
function collapsePisiPasteWhitespace(root, preserved) {
    /** @type {Array<{ kind: 'text', value: string, preserve?: boolean } | { kind: 'break' } | { kind: 'content' }>} */
    const tokens = [];
    const texts = [];
    const visit = (node) => {
        if (node.nodeType === Node.TEXT_NODE) {
            tokens.push({ kind: 'text', value: node.nodeValue || '', preserve: preserved.has(node) || Boolean(node.parentElement?.closest('pre')) });
            texts.push(node);
            return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        if (node.tagName === 'BR') return void tokens.push({ kind: 'break' });
        if (['IMG', 'HR'].includes(node.tagName)) return void tokens.push({ kind: 'content' });
        const block = isPisiPasteBlockTag(node.tagName);
        if (block) tokens.push({ kind: 'break' });
        Array.from(node.childNodes).forEach(visit);
        if (block) tokens.push({ kind: 'break' });
    };
    Array.from(root.childNodes).forEach(visit);
    const values = collapsePisiWhitespaceTokens(tokens);
    texts.forEach((node, index) => {
        if (values[index]) node.nodeValue = values[index];
        else node.remove();
    });
}

/**
 * Sanitizes clipboard HTML for the editor (docs/editor-paste-rules.md).
 * External HTML (`internal` false) also has its whitespace collapsed unless
 * `collapseWhitespace` is false (plain text turned into Markdown HTML).
 */
export function sanitizePisiPasteHtml(html = '', internal = false, { collapseWhitespace = !internal } = {}) {
    const template = document.createElement('template');
    template.innerHTML = String(html);
    template.content
        .querySelectorAll('script, style, meta, link, base, title, head, svg, math, iframe, object, embed, form, input, button, select, textarea, template')
        .forEach((el) => el.remove());
    template.content.querySelectorAll('br.Apple-interchange-newline').forEach((el) => el.remove());
    normalizePisiClipboardStyleDumps(template.content);
    if (!internal) convertPisiWordLists(template.content);
    // Text whose source keeps whitespace (`pre`, `pre-wrap`, `break-spaces`) keeps its spaces and line breaks.
    const preserved = new Set();
    for (const element of /** @type {HTMLElement[]} */ (Array.from(template.content.querySelectorAll('*')))) {
        if (element.tagName === 'PRE' || !/^(?:pre|break-spaces)/.test(element.style.whiteSpace)) continue;
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        const texts = [];
        while (walker.nextNode()) texts.push(/** @type {Text} */ (walker.currentNode));
        for (const node of texts) {
            const lines = node.textContent.replace(/\r\n?/g, '\n').split('\n');
            const parts = lines.flatMap((line, index) =>
                index ? [document.createElement('br'), document.createTextNode(line)] : [document.createTextNode(line)]
            );
            parts.forEach((part) => part.nodeType === Node.TEXT_NODE && preserved.add(part));
            node.replaceWith(...parts);
        }
    }
    for (let element of /** @type {HTMLElement[]} */ (Array.from(template.content.querySelectorAll('*')))) {
        if (!template.content.contains(element)) continue;
        if (['DEL', 'STRIKE', 'TT'].includes(element.tagName)) {
            const replacement = document.createElement(element.tagName === 'TT' ? 'code' : 's');
            replacement.append(...element.childNodes);
            element.replaceWith(replacement);
            element = replacement;
        }
        if (!pasteTags.has(element.tagName)) {
            element.replaceWith(...element.childNodes);
            continue;
        }
        // Pisi image blocks keep their sidecar reference; their blob: src is runtime only.
        const pisiImage = internal && element.tagName === 'IMG' && isPisiImageReference(element.getAttribute('data-pisi-image-asset'));
        if (
            element.tagName === 'IMG' &&
            !pisiImage &&
            !/^(?:data:image\/(?:png|jpeg|gif|webp);base64,|\.{0,2}\/?assets\/)/i.test(element.getAttribute('src') || '')
        ) {
            element.replaceWith(document.createTextNode(element.getAttribute('alt') || ''));
            continue;
        }
        const props = readPisiElementStyle(element);
        if (element.tagName === 'FONT' && element.getAttribute('color')) props.color = element.getAttribute('color');
        const { style, fontColor } = filterPisiPasteStyle(props, { tag: element.tagName });
        const attrs = Array.from(element.attributes).map((attr) => [attr.name, attr.value]);
        for (const attr of Array.from(element.attributes)) element.removeAttribute(attr.name);
        for (const [name, value] of attrs) {
            if (name === 'title') element.setAttribute(name, value);
            if (element.tagName === 'A' && name === 'href' && safePisiPasteHref(value)) element.setAttribute('href', safePisiPasteHref(value));
            if (
                element.tagName === 'IMG' &&
                (pisiImage ? isPisiImageElementAttributeAllowed(name, value, true) : ['src', 'alt', 'width', 'height'].includes(name))
            )
                element.setAttribute(name, value);
            if (internal && element.tagName === 'DIV' && (isPisiImageBlockAttributeAllowed(name, value) || isPisiFileBlockAttributeAllowed(name, value)))
                element.setAttribute(name, value);
            if (['TD', 'TH'].includes(element.tagName) && ['rowspan', 'colspan'].includes(name) && /^\d{1,3}$/.test(value) && Number(value) > 0)
                element.setAttribute(name, value);
            if (internal && internalData.test(name)) element.setAttribute(name, value);
            if (internal && name === 'class')
                element.className = value
                    .split(/\s+/)
                    .filter((value) => /^pisi-[\w-]+$/.test(value))
                    .join(' ');
        }
        for (const [property, value] of Object.entries(style)) element.style.setProperty(property, value);
        // A text color goes into <font color>, the toolbar's form, so the theme keeps it readable.
        if (fontColor && element.tagName === 'FONT') element.setAttribute('color', fontColor);
        else if (
            fontColor &&
            !['IMG', 'BR', 'HR'].includes(element.tagName) &&
            !(isPisiPasteBlockTag(element.tagName) && element.querySelector(blockSelector))
        ) {
            const font = document.createElement('font');
            font.setAttribute('color', fontColor);
            font.append(...element.childNodes);
            element.append(font);
        }
        if (internal && element.matches('.pisi-block-task-marker, .pisi-task-metadata, .pisi-image-block, .pisi-file-block'))
            element.setAttribute('contenteditable', 'false');
    }
    // A span left without attributes carries nothing.
    template.content.querySelectorAll('span:not([class]):not([style]):not([title])').forEach((span) => {
        if (!span.attributes.length) span.replaceWith(...span.childNodes);
    });
    if (collapseWhitespace) collapsePisiPasteWhitespace(template.content, preserved);
    else {
        const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const node = walker.currentNode;
            if (!preserved.has(node) && !node.parentElement?.closest('pre')) node.nodeValue = node.nodeValue.replace(/\r?\n/g, ' ');
        }
    }
    return template.innerHTML;
}
