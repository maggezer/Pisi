import { registerModule } from '../core/module-registry.mjs';

// Moving a block with the mouse (pisi-error.md §5). Hovering a block shows a grip in the editor's right margin (the
// left margin holds the heading fold arrow, the bullets and the task checkbox). Dragging the grip moves the block, with
// its heading section or nested bullets like Alt+Shift+↑/↓, above or below the block under the pointer; a line shows
// where it lands. The grip and the line live in <body>, never in the note's content.

const PISI_BLOCK_DRAG_TYPE = 'application/x-pisi-block';
const PISI_BLOCK_DRAG_SKIP = '.pisi-diary-tasks';
const pisiBlockDragState = { handle: null, line: null, editor: null, block: null, dragged: null, drop: null };

function pisiBlockDragTranslate(value) {
    return window.pisiT?.(value) ?? String(value ?? '');
}

function getPisiBlockDragEditor(target) {
    const editor = target?.closest?.('.pisi-rich-editor.pisi-block-system');
    return editor && editor.isContentEditable ? editor : null;
}

function getPisiDraggableBlock(editor, target) {
    const block = target?.closest?.('.pisi-editor-block');
    if (!block || block.parentElement !== editor || block.matches(PISI_BLOCK_DRAG_SKIP)) return null;
    return block;
}

function ensurePisiBlockDragHandle() {
    if (pisiBlockDragState.handle?.isConnected) return pisiBlockDragState.handle;
    const handle = document.createElement('button');
    handle.type = 'button';
    handle.className = 'pisi-block-drag-handle';
    handle.draggable = true;
    handle.hidden = true;
    handle.tabIndex = -1;
    handle.setAttribute('aria-label', pisiBlockDragTranslate('Bloğu sürükleyerek taşı'));
    handle.title = pisiBlockDragTranslate('Bloğu sürükleyerek taşı');
    handle.addEventListener('mousedown', (event) => event.stopPropagation());
    handle.addEventListener('dragstart', handlePisiBlockDragStart);
    handle.addEventListener('dragend', endPisiBlockDrag);
    handle.addEventListener('mouseleave', (event) => {
        if (!pisiBlockDragState.dragged && !pisiBlockDragState.editor?.contains(event.relatedTarget)) hidePisiBlockDragHandle();
    });
    document.body.appendChild(handle);
    pisiBlockDragState.handle = handle;
    return handle;
}

function ensurePisiBlockDropLine() {
    if (pisiBlockDragState.line?.isConnected) return pisiBlockDragState.line;
    const line = document.createElement('div');
    line.className = 'pisi-block-drop-line';
    line.hidden = true;
    document.body.appendChild(line);
    pisiBlockDragState.line = line;
    return line;
}

function showPisiBlockDragHandle(editor, block) {
    const handle = ensurePisiBlockDragHandle();
    const rect = block.getBoundingClientRect();
    const bounds = editor.getBoundingClientRect();
    if (rect.bottom < bounds.top || rect.top > bounds.bottom) {
        hidePisiBlockDragHandle();
        return;
    }
    const lineHeight = Math.min(rect.height, parseFloat(getComputedStyle(block).lineHeight) || 22);
    handle.hidden = false;
    handle.style.left = `${Math.round(Math.min(rect.right + 4, bounds.right - handle.offsetWidth - 2))}px`;
    handle.style.top = `${Math.round(rect.top + (lineHeight - handle.offsetHeight) / 2)}px`;
    pisiBlockDragState.editor = editor;
    pisiBlockDragState.block = block;
}

/** Hides the grip (the editor's content was replaced, scrolled or left). */
function hidePisiBlockDragHandle() {
    if (pisiBlockDragState.dragged) return;
    if (pisiBlockDragState.handle) pisiBlockDragState.handle.hidden = true;
    pisiBlockDragState.editor = null;
    pisiBlockDragState.block = null;
}

function handlePisiBlockDragHover(event) {
    if (pisiBlockDragState.dragged || event.buttons) return;
    if (event.target === pisiBlockDragState.handle) return;
    const editor = getPisiBlockDragEditor(event.target);
    if (!editor) {
        if (pisiBlockDragState.editor) hidePisiBlockDragHandle();
        return;
    }
    const block = getPisiDraggableBlock(editor, event.target) || getPisiBlockDropTarget(editor, event.clientY)?.block;
    if (!block || block.matches(PISI_BLOCK_DRAG_SKIP)) hidePisiBlockDragHandle();
    else if (block !== pisiBlockDragState.block || pisiBlockDragState.handle?.hidden) showPisiBlockDragHandle(editor, block);
}

function handlePisiBlockDragStart(event) {
    const { editor, block } = pisiBlockDragState;
    if (!editor || !block?.isConnected || !window.getPisiBlockMoveSection?.(editor, block)?.length) {
        event.preventDefault();
        return;
    }
    pisiBlockDragState.dragged = block;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData(PISI_BLOCK_DRAG_TYPE, block.dataset.pisiBlockId || '');
    const rect = block.getBoundingClientRect();
    event.dataTransfer.setDragImage(block, Math.min(24, rect.width / 2), Math.min(12, rect.height / 2));
    block.classList.add('pisi-block-dragging');
}

/** The top-level block nearest to `clientY` and whether the pointer is on its upper half. */
function getPisiBlockDropTarget(editor, clientY) {
    let best = null;
    for (const block of editor.children) {
        if (!block.classList.contains('pisi-editor-block')) continue;
        const rect = block.getBoundingClientRect();
        if (!rect.height) continue;
        const distance = clientY < rect.top ? rect.top - clientY : clientY > rect.bottom ? clientY - rect.bottom : 0;
        if (!best || distance < best.distance) best = { block, rect, distance, before: clientY < rect.top + rect.height / 2 };
        if (!distance) break;
    }
    if (!best) return null;
    // The diary's task section stays the last block: nothing lands after it.
    if (best.block.matches(PISI_BLOCK_DRAG_SKIP)) best.before = true;
    return best;
}

function handlePisiBlockDragOver(event) {
    const dragged = pisiBlockDragState.dragged;
    if (!dragged || !event.dataTransfer?.types?.includes(PISI_BLOCK_DRAG_TYPE)) return;
    const editor = getPisiBlockDragEditor(event.target);
    const line = ensurePisiBlockDropLine();
    const target = editor === pisiBlockDragState.editor ? getPisiBlockDropTarget(editor, event.clientY) : null;
    const section = target ? window.getPisiBlockMoveSection?.(editor, dragged) || [] : [];
    if (!target || section.includes(target.block)) {
        line.hidden = true;
        pisiBlockDragState.drop = null;
        return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    event.dataTransfer.dropEffect = 'move';
    const bounds = editor.getBoundingClientRect();
    const y = target.before ? target.rect.top : target.rect.bottom;
    line.hidden = false;
    line.style.left = `${Math.round(target.rect.left)}px`;
    line.style.width = `${Math.round(Math.min(target.rect.width, bounds.right - target.rect.left))}px`;
    line.style.top = `${Math.round(y - 1)}px`;
    pisiBlockDragState.drop = { editor, block: target.block, before: target.before };
}

function handlePisiBlockDragDrop(event) {
    const { dragged, drop } = pisiBlockDragState;
    if (!dragged || !event.dataTransfer?.types?.includes(PISI_BLOCK_DRAG_TYPE)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (drop) window.movePisiBlockSectionTo?.(drop.editor, dragged, drop.block, drop.before);
    endPisiBlockDrag();
}

function endPisiBlockDrag() {
    pisiBlockDragState.dragged?.classList.remove('pisi-block-dragging');
    pisiBlockDragState.dragged = null;
    pisiBlockDragState.drop = null;
    if (pisiBlockDragState.line) pisiBlockDragState.line.hidden = true;
    hidePisiBlockDragHandle();
}

function initializePisiBlockDrag() {
    document.addEventListener('mousemove', handlePisiBlockDragHover, true);
    document.addEventListener('dragover', handlePisiBlockDragOver, true);
    document.addEventListener('drop', handlePisiBlockDragDrop, true);
    document.addEventListener('scroll', hidePisiBlockDragHandle, true);
    document.addEventListener('keydown', hidePisiBlockDragHandle, true);
}

const moduleApi = {
    hidePisiBlockDragHandle
};

registerModule('editor.block-drag', moduleApi);
initializePisiBlockDrag();

export { hidePisiBlockDragHandle };
