// The body of an open note (docs/mobile-plan.md M7). The note's content is a
// row of segments (shared/note-blocks.mjs). Each editable block (paragraph,
// heading 1–5, quote, code, list item) is its own small editing field; every
// other block is drawn by `renderProtected` and cannot be typed in, removed or
// moved. The caret helpers are in note-caret.mjs.
//
// Nothing here writes HTML of its own making to the note: a save is a list of
// block operations (data/note-patch.mjs) that names only the blocks the user
// changed, added or removed (rules V2, V4, V8). `takePatch()` builds that
// list, `rebase()` takes the content the write left on disk, and
// `applyContent()` takes content that came from outside (sync) in place,
// block by block (note-rebase.mjs).

import { PISI_EDITABLE_BLOCK_TYPES, splitNoteBlocks } from '../../../../shared/note-blocks.mjs';
import { inlineToHtml, parseInlineHtml } from '../../data/note-inline.mjs';
import { PISI_MAX_BULLET_INDENT, makeBlockHtml } from '../../data/note-patch.mjs';
import { h } from '../../ui/dom.mjs';
import { buildInlineDom, getLinkNode, readInlineDom } from './inline-dom.mjs';
import { createNoteCaret } from './note-caret.mjs';
import { planNoteRebase } from './note-rebase.mjs';

// The heading button goes paragraph → H1 → H2 → H3 → paragraph; a desktop H4 goes on to H5, then paragraph.
const NEXT_HEADING = Object.freeze({ paragraph: 'heading1', heading1: 'heading2', heading2: 'heading3', heading4: 'heading5' });
const isList = (type) => type === 'bullet' || type === 'number';
const isHeading = (type) => /^heading[1-5]$/.test(type);
// In a quote or code block Enter is a line in the same block; Enter on an empty last line leaves it (as on the desktop).
const hasSoftLines = (type) => type === 'quote' || type === 'code';
const segmentIndent = (segment) => (segment.blockType === 'bullet' ? Number(segment.attributes['data-pisi-bullet-indent']) || 0 : 0);

/**
 * `content` is the note's HTML; `newBlockId()` gives the id of a new block;
 * `renderProtected(segment)` returns the element of a block mobile does not
 * edit (or null for nothing); `getLabel(type)` names a block type for screen
 * readers. `onChange()` runs after every edit, `onState()` when the caret
 * moves, `onLink(node)` when a link is tapped. With `readOnly` nothing can be
 * typed. `placeholder` is shown in the empty paragraph of a note with no text block.
 */
export function createNoteEditor({
    document,
    content,
    newBlockId,
    renderProtected,
    getLabel,
    readOnly = false,
    placeholder = '',
    onChange,
    onState = () => {},
    onLink = () => {}
}) {
    const element = h('div', { class: 'pisi-note-editor', dataset: { editor: readOnly ? 'read-only' : 'editable' } });
    const byElement = new WeakMap();
    let items = [];
    // Blocks taken out of the note that are (or are about to be) in the file.
    let removed = [];
    let current = null;

    const serialize = (item) => inlineToHtml(readInlineDom(item.el));
    const isEmpty = (item) => serialize(item) === '<br>';

    function applyType(item) {
        item.el.dataset.type = item.type;
        item.el.setAttribute('aria-label', getLabel(item.type));
        if (item.indent > 0) item.el.style.setProperty('--pisi-note-indent', String(item.indent));
        else item.el.style.removeProperty('--pisi-note-indent');
    }

    function makeField(item, nodes) {
        const el = h('div', {
            class: 'pisi-note-block',
            role: 'textbox',
            'aria-multiline': 'true',
            contenteditable: readOnly ? null : 'true',
            spellcheck: 'true'
        });
        el.append(buildInlineDom(nodes, document));
        if (!el.firstChild) el.append(document.createElement('br'));
        item.el = el;
        byElement.set(el, item);
        applyType(item);
        return el;
    }

    function fromSegment(segment, index) {
        const item = { segment, index, el: null, type: segment.blockType, indent: 0, dirty: false, saving: false, id: segment.blockId ?? null };
        if (segment.kind === 'element' && segment.editable) {
            item.indent = segmentIndent(segment);
            const nodes = parseInlineHtml(segment.inner);
            item.baseHtml = inlineToHtml(nodes);
            makeField(item, nodes);
        } else {
            item.el = renderProtected(segment);
        }
        return item;
    }

    items = splitNoteBlocks(content).map(fromSegment);
    element.append(...items.map((item) => item.el).filter(Boolean));

    /**
     * A paragraph to type in at the end of the note. It is "blank": while
     * nothing has been typed in it, it exists on screen only and is not saved.
     */
    function appendBlank() {
        const item = { segment: null, index: -1, el: null, type: 'paragraph', indent: 0, dirty: false, saving: false, blank: true, id: newBlockId() };
        makeField(item, []);
        items.push(item);
        element.append(item.el);
        return item;
    }
    // A note with nothing to type in (new, or only desktop blocks) gets its first line.
    if (!readOnly && !items.some((item) => item.el && byElement.get(item.el) === item)) {
        const first = appendBlank();
        if (placeholder && !items.some((item) => item.el && item !== first)) first.el.dataset.placeholder = placeholder;
    }

    const itemOf = (node) => {
        const el = node?.nodeType === 1 ? node.closest('.pisi-note-block') : node?.parentElement?.closest('.pisi-note-block');
        return (el && byElement.get(el)) || null;
    };
    const isField = (item) => Boolean(item?.el && byElement.get(item.el) === item);
    const caretTools = createNoteCaret({ document, itemOf, isEmpty });
    const { caret, atStart, insertText } = caretTools;

    function placeCaret(item, atEnd = false) {
        caretTools.place(item, atEnd);
        current = item;
    }

    function changed(...touched) {
        for (const item of touched) {
            item.dirty = true;
            item.blank = false;
            delete item.el.dataset.placeholder;
        }
        onChange();
        onState();
    }

    function insertAfter(anchor, item) {
        items.splice(items.indexOf(anchor) + 1, 0, item);
        anchor.el.after(item.el);
    }

    function addBlock(anchor, type, nodes = [], before = false) {
        const item = { segment: null, index: -1, el: null, type, indent: type === 'bullet' ? anchor.indent : 0, dirty: true, saving: false, id: newBlockId() };
        makeField(item, nodes);
        if (before) {
            items.splice(items.indexOf(anchor), 0, item);
            anchor.el.before(item.el);
        } else insertAfter(anchor, item);
        return item;
    }

    function removeBlock(item) {
        items.splice(items.indexOf(item), 1);
        item.el.remove();
        if (item.segment || item.saving) removed.push(item);
        if (current === item) current = null;
    }

    function setType(item, type) {
        if (item.type === type) return;
        item.type = type;
        if (type !== 'bullet') item.indent = 0;
        applyType(item);
        changed(item);
    }

    /** Enter in a quote or code block: a new line in it; on an empty last line (or in an empty block) the block ends. */
    function softLine(at) {
        const { item } = at;
        if (isEmpty(item)) {
            setType(item, 'paragraph');
            return true;
        }
        if (!caretTools.onEmptyLastLine(at)) {
            caretTools.insertBreak();
            changed(item);
            return true;
        }
        const nodes = readInlineDom(item.el);
        while (nodes.at(-1)?.type === 'br') nodes.pop();
        item.el.replaceChildren(buildInlineDom(nodes, document));
        if (!item.el.firstChild) item.el.append(document.createElement('br'));
        const next = addBlock(item, 'paragraph');
        changed(item, next);
        placeCaret(next);
        return true;
    }

    /** Enter: the block is cut at the caret. An empty list item ends the list instead. */
    function splitBlock() {
        const at = caret();
        if (!at) return false;
        const { range, item } = at;
        if (hasSoftLines(item.type)) return softLine(at);
        if (isList(item.type) && isEmpty(item)) {
            setType(item, 'paragraph');
            return true;
        }
        if (!range.collapsed) range.deleteContents();
        // Enter at the start of a block with text opens an empty line above it; the block keeps its type.
        if (atStart({ range, item }) && !isEmpty(item)) {
            const above = addBlock(item, isList(item.type) ? item.type : 'paragraph', [], true);
            changed(above);
            placeCaret(item);
            return true;
        }
        const tail = document.createRange();
        tail.selectNodeContents(item.el);
        tail.setStart(range.startContainer, range.startOffset);
        const moved = h('div', {});
        moved.append(tail.extractContents());
        if (!item.el.firstChild) item.el.append(document.createElement('br'));
        const next = addBlock(item, isList(item.type) ? item.type : 'paragraph', readInlineDom(moved));
        changed(item, next);
        placeCaret(next);
        return true;
    }

    /**
     * Backspace at the start of a block: a heading or list item becomes a
     * paragraph; a paragraph joins the editable block above it. A protected
     * block above is never touched.
     */
    function mergeBackward() {
        const at = caret();
        if (!at || !atStart(at)) return false;
        const { item } = at;
        if (item.type !== 'paragraph') {
            setType(item, 'paragraph');
            return true;
        }
        const above = items.slice(0, items.indexOf(item)).findLast((other) => other.el);
        if (!isField(above)) return true;
        const moved = isEmpty(item) ? [] : readInlineDom(item.el);
        if (isEmpty(above)) above.el.replaceChildren();
        const mark = document.createTextNode('');
        above.el.append(mark, buildInlineDom(moved, document));
        if (!above.el.textContent && !above.el.querySelector('br, a')) above.el.append(document.createElement('br'));
        removeBlock(item);
        above.el.focus();
        caretTools.after(mark);
        mark.remove();
        current = above;
        changed(above);
        return true;
    }

    /**
     * Lines the browser itself put into a block (an Enter that could not be
     * stopped) become blocks of their own; in a quote or code block they are
     * its lines, which reading the block already makes line breaks.
     */
    function liftLines(item) {
        if (hasSoftLines(item.type)) return;
        const lines = [...item.el.children].filter((child) => child.tagName === 'DIV' || child.tagName === 'P');
        if (!lines.length) return;
        let anchor = item;
        for (const line of lines) {
            const nodes = readInlineDom(line);
            line.remove();
            anchor = addBlock(anchor, isList(item.type) ? item.type : 'paragraph', nodes);
        }
        if (!item.el.firstChild) item.el.append(document.createElement('br'));
        placeCaret(anchor);
    }

    /**
     * Pasted text goes in as plain text; each further line becomes a block of
     * its own. In a quote or code block the lines stay in the block (code
     * keeps its empty lines and indents).
     */
    function pasteText(text) {
        const inBlock = caret()?.item;
        if (inBlock && hasSoftLines(inBlock.type)) {
            const lines = String(text).replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n');
            const kept = inBlock.type === 'code' ? lines : lines.map((line) => line.trim()).filter(Boolean);
            kept.forEach((line, index) => {
                if (index) caretTools.insertBreak();
                insertText(line);
            });
            // A closing break after a line with text shows nothing; it is not kept.
            const last = inBlock.el.lastChild;
            if (last?.nodeName === 'BR' && last.previousSibling && last.previousSibling.nodeName !== 'BR') last.remove();
            if (kept.length) changed(inBlock);
            return;
        }
        const lines = String(text)
            .replace(/\r\n?/g, '\n')
            .split('\n')
            .map((line) => line.replace(/\s+$/, ''))
            .filter((line) => line.trim());
        if (!lines.length || !caret()) return;
        insertText(lines[0]);
        for (const line of lines.slice(1)) {
            // An empty list item would end the list; pasted lines always continue it.
            const at = caret();
            if (!at) break;
            const next = addBlock(at.item, isList(at.item.type) ? at.item.type : 'paragraph', [{ type: 'text', text: line }]);
            placeCaret(next, true);
        }
        const at = caret();
        if (at) changed(...items.filter((item) => isField(item) && (!item.segment || item === at.item)));
    }

    if (!readOnly) {
        element.addEventListener('beforeinput', (event) => {
            const handled =
                event.inputType === 'insertParagraph' || event.inputType === 'insertLineBreak'
                    ? splitBlock()
                    : event.inputType === 'deleteContentBackward' && caret() && atStart(caret())
                      ? mergeBackward()
                      : event.inputType?.startsWith('format')
                        ? true
                        : false;
            if (handled) event.preventDefault();
        });
        element.addEventListener('input', (event) => {
            const item = itemOf(event.target) ?? caret()?.item;
            if (!item) return;
            liftLines(item);
            changed(item);
        });
        element.addEventListener('paste', (event) => {
            event.preventDefault();
            pasteText(event.clipboardData?.getData('text/plain') ?? '');
        });
        element.addEventListener('drop', (event) => event.preventDefault());
    }
    element.addEventListener('click', (event) => {
        const link = event.target.closest?.('.pisi-note-link');
        const node = link && getLinkNode(link);
        if (!node) return;
        event.preventDefault();
        onLink(node);
    });
    element.addEventListener('keydown', (event) => {
        const link = event.key === 'Enter' && event.target.closest?.('.pisi-note-link');
        const node = link && event.target === link && getLinkNode(link);
        if (!node) return;
        event.preventDefault();
        onLink(node);
    });
    element.addEventListener('focusin', (event) => {
        current = itemOf(event.target) ?? current;
        onState();
    });

    const active = () => caret()?.item ?? (current && items.includes(current) ? current : null);

    /** The block a segment from outside now shows: the same field with new text, or a new element when it changed kind. */
    function refresh(item, segment, index) {
        if (!isField(item) || segment.kind !== 'element' || !segment.editable) return fromSegment(segment, index);
        const nodes = parseInlineHtml(segment.inner);
        item.el.replaceChildren(buildInlineDom(nodes, document));
        if (!item.el.firstChild) item.el.append(document.createElement('br'));
        Object.assign(item, { segment, index, type: segment.blockType, dirty: false, baseHtml: inlineToHtml(nodes) });
        item.indent = segmentIndent(segment);
        applyType(item);
        return item;
    }

    return {
        element,

        /**
         * The block the caret is in: `{ type, canBold, bold, canItalic, italic, canIndent, canOutdent }`,
         * or null when no editable block has the focus.
         */
        getState() {
            const item = active();
            if (!item || readOnly) return null;
            const query = (command) => {
                try {
                    return Boolean(document.queryCommandState?.(command));
                } catch {
                    return false;
                }
            };
            // A heading is bold as a whole, so "bold" inside one has nothing to switch; code has no formatting.
            const canBold = !isHeading(item.type) && item.type !== 'code';
            const canItalic = item.type !== 'code';
            const bullet = item.type === 'bullet';
            return {
                type: item.type,
                canBold,
                bold: canBold && query('bold'),
                canItalic,
                italic: canItalic && query('italic'),
                canIndent: bullet && item.indent < PISI_MAX_BULLET_INDENT,
                canOutdent: bullet && item.indent > 0
            };
        },

        /** Bold or italic on the selection. */
        format(command) {
            const item = active();
            if (!item || readOnly || item.type === 'code' || (command === 'bold' && isHeading(item.type))) return;
            if (!caret()) placeCaret(item, true);
            document.execCommand?.(command);
            changed(item);
        },

        /** Heading button: paragraph → H1 → H2 → H3 → paragraph (H4 → H5 → paragraph); another block becomes H1. */
        cycleHeading() {
            const item = active();
            if (!item || readOnly) return;
            setType(item, NEXT_HEADING[item.type] ?? (isHeading(item.type) ? 'paragraph' : 'heading1'));
        },

        /** Indent buttons: a list item one level in (`1`) or out (`-1`), as far as the desktop goes. */
        indent(delta) {
            const item = active();
            if (!item || readOnly || item.type !== 'bullet') return;
            const level = Math.max(0, Math.min(PISI_MAX_BULLET_INDENT, item.indent + Math.sign(delta)));
            if (level === item.indent) return;
            item.indent = level;
            applyType(item);
            changed(item);
        },

        /** List, quote and code buttons: the block becomes a list item, quote or code block of `type`, or a paragraph again. */
        toggleList(type) {
            const item = active();
            if (!item || readOnly || !(isList(type) || hasSoftLines(type))) return;
            setType(item, item.type === type ? 'paragraph' : type);
        },

        /**
         * Where a new task goes (docs/task-plan.md §3.3): the block the caret is
         * in, whose text becomes the task's title. Returns null in a read-only
         * note, else `{ title, place(html) }`: `place` puts the task block
         * (shared/task-blocks.mjs, made once the task exists in tasks.json) in
         * that block's stead, or at the end when no block had the caret, and
         * marks it to be saved with the next patch.
         */
        taskTarget() {
            if (readOnly) return null;
            const item = active();
            const field = isField(item) ? item : null;
            const title = field ? field.el.textContent.replace(/\s+/g, ' ').trim() : '';
            return {
                title,
                place(html) {
                    const [segment] = splitNoteBlocks(html);
                    const block = {
                        segment: null,
                        index: -1,
                        el: renderProtected(segment),
                        type: segment.blockType,
                        dirty: true,
                        saving: false,
                        id: segment.blockId
                    };
                    block.newHtml = html;
                    if (field && items.includes(field)) {
                        insertAfter(field, block);
                        removeBlock(field);
                    } else {
                        items.push(block);
                        element.append(block.el);
                    }
                    onChange();
                    onState();
                }
            };
        },

        /**
         * Puts the caret at the end of the note. When the last block is one
         * mobile does not edit, a blank paragraph is opened under it.
         */
        focusEnd() {
            if (readOnly) return;
            const last = items.findLast((item) => item.el);
            placeCaret(isField(last) ? last : appendBlank(), true);
        },

        /**
         * The block operations for everything changed since the last patch,
         * or null when there is nothing to write. The patch is handed back to
         * `rebase` when it has been written, or to `restore` when it failed.
         */
        takePatch() {
            const operations = [];
            const gone = removed.filter((item) => item.segment);
            for (const item of gone) operations.push({ op: 'remove', index: item.index, blockId: item.segment.blockId });
            const edited = [];
            let anchor = -1;
            for (const item of items) {
                if (item.segment) {
                    anchor = item.index;
                    if (!isField(item) || !item.dirty) continue;
                    edited.push(item);
                    const html = serialize(item);
                    const operation = { op: 'replace', index: item.index, blockId: item.segment.blockId };
                    if (html !== item.baseHtml) operation.html = html;
                    if (item.type !== item.segment.blockType && PISI_EDITABLE_BLOCK_TYPES.includes(item.type)) operation.type = item.type;
                    if (item.type === 'bullet' && item.indent !== segmentIndent(item.segment)) operation.indent = item.indent;
                    if ('html' in operation || 'type' in operation || 'indent' in operation) operations.push(operation);
                } else if (isField(item) && !item.blank) {
                    edited.push(item);
                    operations.push({ op: 'insert', afterIndex: anchor, html: makeBlockHtml(item.type, item.id, serialize(item), { indent: item.indent }) });
                } else if (item.newHtml) {
                    // A block made outside the editor (a task block): its HTML goes in as it was given.
                    edited.push(item);
                    operations.push({ op: 'insert', afterIndex: anchor, html: item.newHtml });
                }
            }
            for (const item of edited) {
                item.dirty = false;
                item.saving = true;
            }
            if (!operations.length) {
                for (const item of edited) item.saving = false;
                return null;
            }
            return { operations, edited, gone, order: items.filter((item) => item.segment || edited.includes(item)) };
        },

        /** The patch is on disk and the note now holds `content`: every block takes its new place in it. */
        rebase(patch, nextContent) {
            const segments = splitNoteBlocks(nextContent);
            if (segments.length !== patch.order.length) return false;
            patch.order.forEach((item, index) => {
                item.segment = segments[index];
                item.index = index;
                item.saving = false;
                delete item.newHtml;
                if (isField(item)) item.baseHtml = inlineToHtml(parseInlineHtml(segments[index].inner));
            });
            removed = removed.filter((item) => !patch.gone.includes(item));
            return true;
        },

        /** True while something typed, added or removed is not on disk yet. */
        hasPending: () => items.some((item) => item.dirty || item.saving) || removed.some((item) => item.segment),

        /**
         * The note's file now holds `nextContent`, written by someone else. The
         * blocks it did not change keep their elements (and the caret); changed
         * blocks show the new text; new ones appear in the file's order; blocks
         * it removed go. An edit that is not saved yet is never overwritten: when
         * the file changed that block too, the edit stays as a block of its own
         * after the file's version, to be saved as new. Returns `{ conflicts }`,
         * the number of edits kept that way.
         */
        applyContent(nextContent) {
            const saved = caretTools.save();
            const plan = planNoteRebase({
                items,
                removed: removed.filter((item) => item.segment),
                segments: splitNoteBlocks(nextContent),
                isDirty: (item) => item.dirty || item.saving
            });
            items = plan.order.map((entry) => {
                if (entry.kind === 'local') return entry.item;
                if (entry.kind === 'new') return fromSegment(entry.segment, entry.index);
                if (entry.kind === 'update') return refresh(entry.item, entry.segment, entry.index);
                return Object.assign(entry.item, { segment: entry.segment, index: entry.index });
            });
            for (const item of plan.detached) Object.assign(item, { segment: null, index: -1, id: newBlockId(), dirty: true, saving: false, blank: false });
            for (const entry of plan.removed) Object.assign(entry.item, { segment: entry.segment, index: entry.index });
            removed = plan.removed.map((entry) => entry.item);

            // Elements that stay are not moved unless the order changed, so a focused block keeps its caret.
            const wanted = items.map((item) => item.el).filter(Boolean);
            const keep = new Set(wanted);
            for (const child of [...element.childNodes]) if (!keep.has(child)) child.remove();
            let cursor = element.firstChild;
            for (const el of wanted) {
                if (el === cursor) cursor = cursor.nextSibling;
                else element.insertBefore(el, cursor);
            }
            if (current && !items.includes(current)) current = null;
            if (saved && caret()?.item !== saved.item) caretTools.restore(saved);
            onState();
            return { conflicts: plan.detached.length };
        },

        /** The patch was not written: what it held is still to be saved. */
        restore(patch) {
            for (const item of patch.edited) {
                item.dirty = true;
                item.saving = false;
            }
            removed = removed.filter((item) => item.segment);
        }
    };
}
