import { registerModule } from '../core/module-registry.mjs';
import { canHandlePisiEditorTextEvent } from './pisi-editor-input-policy.mjs';
import { PISI_INLINE_CLIPBOARD_ATTRIBUTE } from '../tags/pisi-paste-blocks.mjs';

// Copy and cut of note text (docs/editor-paste-rules.md). The browser would put
// the computed style of the copied text on the clipboard: the theme's text
// and background colors, the font and the size. Pasted back, that reads as a
// highlight and as text that no longer follows the theme. Pisi writes the
// note's own HTML instead. Text selected inside one block is copied as inline
// text (pasted, it joins the block at the caret); a selection that reaches
// into the next block copies blocks, with their types. Selections with
// task, image, file, sheet, canvas or rollup blocks keep their own handlers
// (renderer/tasks/pisi-task-clipboard.mjs, the image and file block modules)
// or the browser's copy.

const PISI_CLIPBOARD_OWN_SELECTOR =
    '.pisi-task-block, .pisi-diary-tasks, .pisi-image-block, .pisi-file-block, .pisi-sheet-block, .pisi-canvas-block, [data-pisi-rollup-relation], [contenteditable="false"]';

function getPisiTopBlock(editor, node) {
    let element = node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
    while (element && element.parentElement !== editor) element = element.parentElement;
    return element || null;
}

/** The first and last block a range touches; a range on the editor itself points between blocks. */
function getPisiRangeBlocks(editor, range) {
    const start = range.startContainer === editor ? editor.children[range.startOffset] : getPisiTopBlock(editor, range.startContainer);
    let end = range.endContainer === editor ? editor.children[range.endOffset - 1] : getPisiTopBlock(editor, range.endContainer);
    if (!start || !end) return null;
    // A triple click selects up to the start of the next block: nothing of that block is copied.
    const head = document.createRange();
    head.selectNodeContents(end);
    head.setEnd(range.endContainer, range.endOffset);
    let reachesNext = false;
    if (end !== start && !head.toString() && !head.cloneContents().querySelector('img')) {
        end = end.previousElementSibling;
        reachesNext = true;
    }
    return end ? { start, end, reachesNext } : null;
}

function listPisiBlocksBetween(start, end) {
    const blocks = [];
    for (let block = start; block; block = block.nextElementSibling) {
        blocks.push(block);
        if (block === end) return blocks;
    }
    return [];
}

function makePisiClipboardText(root) {
    const lines = [];
    let line = '';
    const visit = (node) => {
        if (node.nodeType === Node.TEXT_NODE) line += String(node.nodeValue || '').replace(/​/g, '');
        else if (node.nodeName === 'BR') {
            lines.push(line);
            line = '';
        } else node.childNodes.forEach(visit);
    };
    visit(root);
    lines.push(line);
    return lines.join('\n');
}

function cleanPisiClipboardHtml(container) {
    container.querySelectorAll('.pisi-block-active').forEach((element) => element.classList.remove('pisi-block-active'));
    const html = container.innerHTML;
    return typeof window.sanitizePisiEditorHtml === 'function' ? window.sanitizePisiEditorHtml(html) : html;
}

/**
 * The clipboard of a note selection: `{ html, plain, blocks, reachesNext }`,
 * or null when Pisi leaves the copy to another handler or to the browser.
 */
function makePisiEditorClipboard(editor, range) {
    const bounds = getPisiRangeBlocks(editor, range);
    if (!bounds) return null;
    const blocks = listPisiBlocksBetween(bounds.start, bounds.end);
    if (!blocks.length || blocks.some((block) => !block.matches('.pisi-editor-block') || block.matches(PISI_CLIPBOARD_OWN_SELECTOR))) return null;
    const container = document.createElement('div');
    if (blocks.length === 1 && !bounds.reachesNext) {
        const part = document.createRange();
        part.selectNodeContents(blocks[0]);
        if (blocks[0].contains(range.startContainer)) part.setStart(range.startContainer, range.startOffset);
        if (blocks[0].contains(range.endContainer)) part.setEnd(range.endContainer, range.endOffset);
        container.appendChild(part.cloneContents());
        if (container.querySelector(PISI_CLIPBOARD_OWN_SELECTOR)) return null;
        const plain = makePisiClipboardText(container);
        const inline = document.createElement('div');
        inline.setAttribute(PISI_INLINE_CLIPBOARD_ATTRIBUTE, 'inline');
        inline.innerHTML = cleanPisiClipboardHtml(container);
        return { html: inline.outerHTML, plain, blocks, reachesNext: false };
    }
    for (const block of blocks) {
        const part = document.createRange();
        part.selectNodeContents(block);
        if (block === bounds.start && block.contains(range.startContainer)) part.setStart(range.startContainer, range.startOffset);
        if (block === bounds.end && block.contains(range.endContainer)) part.setEnd(range.endContainer, range.endOffset);
        const shell = /** @type {HTMLElement} */ (block.cloneNode(false));
        shell.appendChild(part.cloneContents());
        if (!shell.childNodes.length) shell.appendChild(document.createElement('br'));
        container.appendChild(shell);
    }
    if (container.querySelector(PISI_CLIPBOARD_OWN_SELECTOR)) return null;
    const plain = Array.from(container.children, (block) => makePisiClipboardText(block)).join('\n');
    return { html: cleanPisiClipboardHtml(container), plain, blocks, reachesNext: bounds.reachesNext };
}

/** Cut: the selected text goes, the two ends of a cross-block selection join, a block cut whole goes with its line. */
function deletePisiEditorSelection(editor, range, clipboard) {
    const { blocks, reachesNext } = clipboard;
    const first = blocks[0];
    const last = blocks.at(-1);
    const next = last.nextElementSibling;
    const remove = document.createRange();
    remove.setStart(range.startContainer, range.startOffset);
    if (reachesNext || !last.contains(range.endContainer)) remove.setEnd(last, last.childNodes.length);
    else remove.setEnd(range.endContainer, range.endOffset);
    remove.deleteContents();
    if (first !== last && last.isConnected) {
        first.append(...last.childNodes);
        last.remove();
    }
    const empty = !String(first.textContent || '').replace(/​/g, '') && !first.querySelector('img, table, canvas');
    const caret = document.createRange();
    if (reachesNext && empty && next?.matches?.('.pisi-editor-block') && remove.startContainer === first && remove.startOffset === 0) {
        first.remove();
        caret.setStart(next, 0);
    } else {
        if (empty) first.replaceChildren(document.createElement('br'));
        if (empty) caret.setStart(first, 0);
        else caret.setStart(remove.startContainer, remove.startOffset);
    }
    caret.collapse(true);
    const selection = window.getSelection?.();
    selection?.removeAllRanges();
    selection?.addRange(caret);
    editor.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'deleteByCut' }));
}

function handlePisiEditorClipboardCopy(event) {
    if (!event.clipboardData || event.defaultPrevented) return;
    const selection = window.getSelection?.();
    if (!selection?.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    const anchor = range.commonAncestorContainer;
    const editor = /** @type {HTMLElement | null} */ (
        (anchor.nodeType === Node.ELEMENT_NODE ? /** @type {Element} */ (anchor) : anchor.parentElement)?.closest?.('.pisi-rich-editor') || null
    );
    if (!editor || !editor.contains(range.startContainer) || !editor.contains(range.endContainer)) return;
    if (!canHandlePisiEditorTextEvent(editor, { target: event.target === document.body ? editor : event.target })) return;
    if (event.type === 'cut' && !editor.isContentEditable) return;
    const clipboard = makePisiEditorClipboard(editor, range);
    if (!clipboard) return;
    event.clipboardData.setData('text/html', clipboard.html);
    event.clipboardData.setData('text/plain', clipboard.plain);
    event.preventDefault();
    if (event.type === 'cut') deletePisiEditorSelection(editor, range, clipboard);
}

document.addEventListener('copy', handlePisiEditorClipboardCopy);
document.addEventListener('cut', handlePisiEditorClipboardCopy);

const moduleApi = { makePisiEditorClipboard };

registerModule('editor.clipboard', moduleApi);
