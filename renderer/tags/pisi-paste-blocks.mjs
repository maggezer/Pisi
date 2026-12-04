import { normalizePisiClipboardStyleDumps, sanitizePisiPasteHtml } from './pisi-paste-sanitize.mjs';
import { parsePisiPlainPaste } from './pisi-paste-plain.mjs';

const blockTags = new Set('DIV P SECTION ARTICLE MAIN HEADER FOOTER ASIDE BLOCKQUOTE PRE UL OL LI H1 H2 H3 H4 H5 H6 DD DT DL FIGCAPTION TABLE'.split(' '));
const internalTypes = /^(?:paragraph|heading[1-5]|quote|code|bullet|number)$/;
const blockSelector = Array.from(blockTags, (tag) => tag.toLowerCase()).join(', ');

/** The attribute that marks text Pisi copied from inside one block (renderer/editor/pisi-editor-clipboard.mjs). */
export const PISI_INLINE_CLIPBOARD_ATTRIBUTE = 'data-pisi-clipboard';

export function isPisiInternalPaste(html = '') {
    const template = document.createElement('template');
    template.innerHTML = html;
    return Boolean(template.content.querySelector('.pisi-editor-block[data-pisi-block-id][data-pisi-block-type]'));
}

function resolvePisiPastedBlockMeta(element, internal) {
    const base = { tag: 'div', type: 'paragraph', indent: 0, attributes: {} };
    if (internal && internalTypes.test(element.dataset.pisiBlockType || '')) {
        base.type = element.dataset.pisiBlockType;
        base.indent = Math.min(6, Math.max(0, Number(element.dataset.pisiBulletIndent) || 0));
        base.attributes = Object.fromEntries(
            Array.from(element.attributes)
                .filter((attr) => attr.name.startsWith('data-pisi-'))
                .map((attr) => [attr.name, attr.value])
        );
    } else if (/^H[1-6]$/.test(element.tagName)) base.type = 'heading' + Math.min(5, Number(element.tagName.slice(1)));
    else if (element.tagName === 'BLOCKQUOTE') base.type = 'quote';
    else if (element.tagName === 'PRE') base.type = 'code';
    else if (element.tagName === 'LI') {
        base.type = element.parentElement?.tagName === 'OL' ? 'number' : 'bullet';
        let depth = 0;
        for (let curr = element.parentElement; curr; curr = curr.parentElement) if (['UL', 'OL'].includes(curr.tagName)) depth += 1;
        base.indent = base.type === 'bullet' ? Math.min(6, Math.max(0, depth - 1)) : 0;
    }
    base.tag = base.type.startsWith('heading') ? 'h' + base.type.slice(-1) : base.type === 'code' ? 'pre' : base.type === 'quote' ? 'blockquote' : 'div';
    return { ...base, style: element.getAttribute('style') || '' };
}

function preText(node) {
    if (node.nodeType === Node.TEXT_NODE) return node.nodeValue || '';
    if (node.nodeName === 'BR') return '\n';
    return Array.from(node.childNodes).map(preText).join('');
}

function sanitizePisiInternalHtml(html) {
    return typeof window.sanitizePisiEditorHtml === 'function' ? window.sanitizePisiEditorHtml(html) : sanitizePisiPasteHtml(html, true);
}

export function extractPisiPasteBlocks(html = '', plain = '') {
    const plainBlocks = () =>
        parsePisiPlainPaste(plain).map((item) =>
            item.html ? { ...item, html: sanitizePisiPasteHtml(item.html, false, { collapseWhitespace: false }) } : item
        );
    if (!String(html).trim()) return plainBlocks();
    const source = document.createElement('template');
    source.innerHTML = String(html);
    // Text Pisi copied from inside one block is inline text: it joins the block it is pasted into.
    const inline = source.content.querySelector(`[${PISI_INLINE_CLIPBOARD_ATTRIBUTE}="inline"]`);
    if (inline) {
        normalizePisiClipboardStyleDumps(inline);
        const inlineHtml = sanitizePisiInternalHtml(inline.innerHTML);
        return inlineHtml ? [{ tag: 'div', type: 'paragraph', indent: 0, attributes: {}, style: '', html: inlineHtml }] : plainBlocks();
    }
    const internal = isPisiInternalPaste(html);
    const template = document.createElement('template');
    if (internal) {
        // A native copy (one with composite blocks) carries Chromium's computed styles: they are not kept.
        source.content.querySelectorAll('br.Apple-interchange-newline').forEach((element) => element.remove());
        normalizePisiClipboardStyleDumps(source.content);
        template.innerHTML = sanitizePisiInternalHtml(source.innerHTML);
    } else template.innerHTML = sanitizePisiPasteHtml(html, false);
    const blocks = [];
    const base = { tag: 'div', type: 'paragraph', indent: 0, attributes: {} };
    const emit = (nodes, meta, explicit = false) => {
        const wrapper = document.createElement('div');
        nodes.forEach((node) => wrapper.appendChild(node.cloneNode(true)));
        if (!explicit && !wrapper.textContent.trim() && !wrapper.querySelector('br, hr, img, table')) return;
        blocks.push(meta.type === 'code' ? { ...meta, text: preText(wrapper).replace(/\r\n?/g, '\n') } : { ...meta, html: wrapper.innerHTML });
    };
    const walk = (container, inherited = base) => {
        let buffer = [];
        const flush = () => {
            if (buffer.length) emit(buffer, inherited);
            buffer = [];
        };
        for (const child of Array.from(container.childNodes)) {
            // An inline wrapper around blocks (Google Docs wraps everything in <b>) is not a block of its own.
            if (child.nodeType === Node.ELEMENT_NODE && !blockTags.has(child.tagName) && child.querySelector(blockSelector)) {
                flush();
                walk(child, inherited);
                continue;
            }
            if (child.nodeType !== Node.ELEMENT_NODE || !blockTags.has(child.tagName)) {
                buffer.push(child);
                continue;
            }
            flush();
            // A Pisi task block is pasted as it is; its task is copied or brought back afterwards (docs/editor-paste-rules.md).
            if (internal && child.matches('.pisi-task-block[data-pisi-task-id]')) {
                blocks.push({ ...base, composite: true, task: true, html: child.outerHTML });
                continue;
            }
            if (internal && child.matches('.pisi-diary-tasks, .pisi-task-block')) continue;
            if (internal && child.matches('.pisi-sheet-block, .pisi-canvas-block, [data-pisi-rollup-relation], .pisi-image-block, .pisi-file-block')) {
                blocks.push({ ...base, composite: true, html: child.outerHTML });
                continue;
            }
            if (child.tagName === 'TABLE') {
                emit([child], base, true);
                continue;
            }
            const meta = resolvePisiPastedBlockMeta(child, internal);
            if (meta.type === 'code') {
                emit(Array.from(child.childNodes), meta, true);
                continue;
            }
            const nested = Array.from(child.children).some((el) => blockTags.has(el.tagName));
            if (nested || ['UL', 'OL', 'DL'].includes(child.tagName)) walk(child, ['UL', 'OL', 'DL'].includes(child.tagName) ? inherited : meta);
            else emit(Array.from(child.childNodes), meta, true);
        }
        flush();
    };
    walk(template.content);
    return blocks.length ? blocks : plainBlocks();
}
