// The caret in the note editor's blocks (note-editor.mjs): where it is, putting
// it somewhere, and typing at it. Each block is an editing field of its own;
// `itemOf(node)` gives the block a node is in. Typing goes through the
// browser's editing commands where there are any, so that the keyboard's undo
// and composition keep working; tests have none and get the same result by hand.

/** `itemOf(node)` → the block item of a node; `isEmpty(item)` → true when the block holds no text. */
export function createNoteCaret({ document, itemOf, isEmpty }) {
    function caret() {
        const selection = document.getSelection?.();
        if (!selection?.rangeCount) return null;
        const range = selection.getRangeAt(0);
        const item = itemOf(range.startContainer);
        return item && item.el.contains(range.endContainer) ? { selection, range, item } : null;
    }

    function select(range) {
        const selection = document.getSelection?.();
        if (!selection) return;
        selection.removeAllRanges();
        selection.addRange(range);
    }

    function place(item, atEnd = false) {
        item.el.focus();
        const range = document.createRange();
        range.selectNodeContents(item.el);
        // After the last character, which is before the block's closing line break.
        const last = item.el.lastChild;
        if (atEnd && last?.nodeName === 'BR' && !isEmpty(item)) range.setEndBefore(last);
        range.collapse(!atEnd || isEmpty(item));
        select(range);
    }

    /** What lies between the caret and the start (`before`) or the end of its block, as a fragment. */
    function around({ range, item }, before) {
        const part = document.createRange();
        part.selectNodeContents(item.el);
        if (before) part.setEnd(range.startContainer, range.startOffset);
        else part.setStart(range.endContainer, range.endOffset);
        return part.cloneContents();
    }

    /** True when nothing a reader would see lies between the start of the block and the caret. */
    function atStart(at) {
        if (!at.range.collapsed) return false;
        const fragment = around(at, true);
        return !fragment.textContent && !fragment.querySelector?.('br, a');
    }

    /** True when nothing but the block's closing line break lies after the caret. */
    function atEnd(at) {
        const fragment = around(at, false);
        return !fragment.textContent && !fragment.querySelector?.('a') && (fragment.querySelectorAll?.('br').length ?? 0) <= 1;
    }

    /** True when the caret is at the end of its block, on a line of its own that is still empty. */
    function onEmptyLastLine(at) {
        if (!at.range.collapsed || !atEnd(at)) return false;
        // Cutting text at the caret can leave empty text nodes behind; they are not a line's text.
        const leaves = (node) => (node.nodeName === 'BR' || node.nodeType === 3 ? [node] : [...node.childNodes].flatMap(leaves));
        const last = leaves(around(at, true))
            .filter((node) => node.nodeName === 'BR' || node.nodeValue.replace(/\u200b/g, ''))
            .at(-1);
        return last?.nodeName === 'BR';
    }

    function insertText(text) {
        if (!text) return;
        if (document.execCommand?.('insertText', false, text)) return;
        // No editing commands (tests): the text goes in at the caret.
        const at = caret();
        if (!at) return;
        at.range.deleteContents();
        const node = document.createTextNode(text);
        at.range.insertNode(node);
        at.range.setStartAfter(node);
        at.range.collapse(true);
        select(at.range);
        if (isEmpty(at.item)) return;
        for (const br of [...at.item.el.querySelectorAll('br')]) if (br === at.item.el.lastChild && br.previousSibling === node) br.remove();
    }

    /**
     * A line break in the block at the caret (the soft line of quote and code
     * blocks). At the very end of a block a second break keeps the new line
     * visible, as a browser does.
     */
    function insertBreak() {
        const at = caret();
        if (!at) return;
        at.range.deleteContents();
        const br = document.createElement('br');
        at.range.insertNode(br);
        const range = document.createRange();
        range.setStartAfter(br);
        range.collapse(true);
        const fragment = around({ range, item: at.item }, false);
        if (!fragment.textContent && !fragment.querySelector?.('br, a')) at.item.el.append(document.createElement('br'));
        select(range);
    }

    /** Where the caret is, as nodes and offsets, so that it can be put back if its block had to move. */
    function save() {
        const at = caret();
        if (!at) return null;
        const { startContainer, startOffset, endContainer, endOffset } = at.range;
        return { item: at.item, startContainer, startOffset, endContainer, endOffset };
    }

    function restore(saved) {
        if (!saved?.item.el.isConnected || !saved.item.el.contains(saved.startContainer) || !saved.item.el.contains(saved.endContainer)) return;
        if (document.activeElement !== saved.item.el) saved.item.el.focus();
        const range = document.createRange();
        try {
            range.setStart(saved.startContainer, saved.startOffset);
            range.setEnd(saved.endContainer, saved.endOffset);
        } catch {
            return;
        }
        select(range);
    }

    /** The caret right after `node`, in the block it is in. */
    function after(node) {
        const range = document.createRange();
        range.setStartAfter(node);
        range.collapse(true);
        select(range);
    }

    return { caret, place, atStart, atEnd, onEmptyLastLine, insertText, insertBreak, save, restore, after };
}
