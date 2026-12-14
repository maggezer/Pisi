import { registerModule } from '../core/module-registry.mjs';
import { ensurePisiCanvasSectionHeader } from './pisi-editor-canvas-section-ui.mjs';
import { selectPisiCompositeAlignmentBlock } from './pisi-editor-composite-blocks.mjs';

function getPisiToolbarEditor(toolbar) {
    if (!toolbar) return null;

    const targetId = toolbar.dataset.editorTarget;
    return targetId ? document.getElementById(targetId) : null;
}

function notifyPisiEditorChanged(editor, rehydrate = true) {
    if (!editor) return;

    if (rehydrate && typeof ensurePisiEditorBlocks === 'function') {
        ensurePisiEditorBlocks(editor);
    }

    if (rehydrate && typeof initializePisiAdvancedEditorContent === 'function') {
        initializePisiAdvancedEditorContent(editor);
    }

    editor.dispatchEvent(
        new InputEvent('input', {
            bubbles: true,
            inputType: 'formatSet'
        })
    );

    if (typeof refreshPisiTagsPanelSoon === 'function') {
        refreshPisiTagsPanelSoon();
    }
}

function runPisiEditorCommand(toolbar, command, value = null) {
    const editor = getPisiToolbarEditor(toolbar);
    if (!editor) return;

    const activeElement = document.activeElement;
    if (!activeElement || !editor.contains(activeElement)) {
        editor.focus({ preventScroll: true });
    }
    document.execCommand(command, false, value);
    notifyPisiEditorChanged(editor);
}

function setupPisiRichToolbars() {
    document.querySelectorAll('.pisi-editor-toolbar, .pisi-word-toolbar').forEach((toolbar) => {
        setupPisiUnifiedToolbar(toolbar);
    });

    bindPisiAdvancedEditorDropTargets();
}

function getPisiPaintState() {
    if (!window.__pisiPaintState) {
        window.__pisiPaintState = {
            tool: 'pencil',
            color: '#f39c12',
            size: 4,
            activeCanvas: null
        };
    }

    return window.__pisiPaintState;
}

function updatePisiPaintStateFromToolbar(toolbar) {
    const state = getPisiPaintState();
    const color = toolbar.querySelector('[data-pisi-paint-color]')?.value;
    const size = Number(toolbar.querySelector('[data-pisi-paint-size]')?.value || 4);

    if (color) state.color = color;
    if (Number.isFinite(size) && size > 0) state.size = size;
}

function setPisiPaintTool(toolbar, tool) {
    const state = getPisiPaintState();
    state.tool = tool || 'pencil';
    updatePisiPaintStateFromToolbar(toolbar);

    toolbar.querySelectorAll('[data-pisi-paint-tool]').forEach((button) => {
        button.classList.toggle('active', button.dataset.pisiPaintTool === state.tool);
    });
}

function getPisiToolbarNumber(toolbar, selector, fallback) {
    const value = Number(toolbar.querySelector(selector)?.value || fallback);
    return Number.isFinite(value) && value > 0 ? value : fallback;
}

function runPisiPaintAction(toolbar, action) {
    updatePisiPaintStateFromToolbar(toolbar);

    if (action === 'createCanvas') {
        insertPisiCanvasFromToolbar(toolbar);
        return;
    }

    if (action === 'clearCanvas') {
        const canvas = getPisiPaintState().activeCanvas;
        if (!canvas) return;
        if (pisiPendingPaintImages.has(canvas)) return;

        resetPisiCanvasToWhite(canvas);
        pisiDirtyPaintCanvases.add(canvas);
        savePisiCanvasData(canvas);
        notifyPisiEditorChanged(getEditorForPisiElement(canvas));
    }
}

function insertPisiCanvasFromToolbar(toolbar) {
    const editor = getPisiToolbarEditor(toolbar);
    if (!editor) return;

    const width = Math.max(80, Math.min(1600, getPisiToolbarNumber(toolbar, '[data-pisi-paint-width]', 520)));
    const height = Math.max(60, Math.min(1200, getPisiToolbarNumber(toolbar, '[data-pisi-paint-height]', 320)));

    insertPisiCanvas(editor, width, height);
}

function insertPisiCanvas(editor, width = 520, height = 320) {
    if (!editor) return null;

    const block = document.createElement('div');
    const canvas = document.createElement('canvas');

    block.className = 'pisi-canvas-block';
    block.contentEditable = 'false';
    block.dataset.pisiCanvasBlock = '1';
    block.dataset.pisiCanvasTitle = 'Canvas';
    block.dataset.pisiCanvasCollapsed = '0';
    block.dataset.pisiCompositeAlign = 'center';

    canvas.className = 'pisi-paint-canvas';
    canvas.dataset.pisiCanvas = '1';
    canvas.width = Number(width);
    canvas.height = Number(height);

    block.appendChild(canvas);

    const selection = window.getSelection?.();
    const anchorNode = selection?.anchorNode || null;
    const anchorElement = anchorNode?.nodeType === Node.ELEMENT_NODE ? anchorNode : anchorNode?.parentElement;
    const currentBlock = anchorElement?.closest?.('.pisi-editor-block');
    const canUseCurrentBlock = Boolean(currentBlock && editor.contains(currentBlock) && !currentBlock.closest('.pisi-canvas-block'));

    if (canUseCurrentBlock) {
        const isEmpty = !String(currentBlock.textContent || '').trim();

        if (isEmpty) {
            currentBlock.replaceWith(block);
        } else {
            currentBlock.after(block);
        }
    } else {
        editor.appendChild(block);
    }

    if (selection) {
        const range = document.createRange();

        range.setStartAfter(block);
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
    }

    initializePisiAdvancedEditorContent(editor);
    notifyPisiEditorChanged(editor, false);
    return block;
}

function bindPisiAdvancedEditorDropTargets() {
    document.querySelectorAll('.pisi-rich-editor').forEach((editor) => {
        if (editor.dataset.pisiAdvancedDropBound === '1') return;

        editor.dataset.pisiAdvancedDropBound = '1';

        editor.addEventListener('dragover', (event) => {
            if (event.dataTransfer?.types?.includes('text/x-pisi-paint-canvas')) {
                event.preventDefault();
                event.dataTransfer.dropEffect = 'copy';
            }
        });

        editor.addEventListener('drop', (event) => {
            if (!event.dataTransfer?.types?.includes('text/x-pisi-paint-canvas')) return;

            event.preventDefault();
            movePisiCaretToPoint(editor, event.clientX, event.clientY);

            const toolbar = document.querySelector(`.pisi-editor-toolbar[data-editor-target="${editor.id}"]`);
            const width = toolbar ? getPisiToolbarNumber(toolbar, '[data-pisi-paint-width]', 520) : 520;
            const height = toolbar ? getPisiToolbarNumber(toolbar, '[data-pisi-paint-height]', 320) : 320;

            insertPisiCanvas(editor, width, height);
        });
    });
}

function movePisiCaretToPoint(editor, x, y) {
    let range = null;

    if (document.caretRangeFromPoint) {
        range = document.caretRangeFromPoint(x, y);
    } else if (document.caretPositionFromPoint) {
        const position = document.caretPositionFromPoint(x, y);
        if (position) {
            range = document.createRange();
            range.setStart(position.offsetNode, position.offset);
            range.collapse(true);
        }
    }

    if (!range || !editor.contains(range.startContainer)) {
        editor.focus({ preventScroll: true });
        return;
    }

    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
}

function initializePisiAdvancedEditorContent(editor) {
    if (!editor) return;

    bindPisiAdvancedEditorDropTargets();
    hydratePisiPaintCanvases(editor);
    hydratePisiSheets(editor);
}

const pisiBoundPaintCanvases = new WeakSet();

const pisiLoadedPaintImages = new WeakMap();

const pisiPendingPaintImages = new WeakMap();

const pisiDirtyPaintCanvases = new WeakSet();

function resetPisiCanvasToWhite(canvas) {
    const context = canvas?.getContext?.('2d');
    if (!context) return;

    context.save();
    context.globalCompositeOperation = 'source-over';
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.restore();
}

function ensurePisiCanvasWhiteBackground(canvas) {
    const context = canvas?.getContext?.('2d');
    if (!context) return;

    context.save();
    context.globalCompositeOperation = 'destination-over';
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.restore();
}

function hydratePisiPaintCanvases(root = document) {
    root.querySelectorAll('canvas[data-pisi-canvas]').forEach((canvas) => {
        canvas.removeAttribute('data-pisi-canvas-bound');
        canvas.removeAttribute('data-image-loaded');
        ensurePisiCanvasSectionHeader(canvas);

        if (!pisiBoundPaintCanvases.has(canvas)) {
            bindPisiCanvas(canvas);
        }

        const storedImage = canvas.dataset.image || '';

        if (!storedImage) {
            pisiLoadedPaintImages.delete(canvas);
            pisiPendingPaintImages.delete(canvas);
            resetPisiCanvasToWhite(canvas);
            return;
        }

        if (pisiLoadedPaintImages.get(canvas) === storedImage || pisiPendingPaintImages.get(canvas) === storedImage) {
            return;
        }

        const image = new Image();
        pisiPendingPaintImages.set(canvas, storedImage);

        image.onload = () => {
            if (pisiPendingPaintImages.get(canvas) !== storedImage) return;

            const context = canvas.getContext('2d');
            resetPisiCanvasToWhite(canvas);
            context.save();
            context.globalCompositeOperation = 'source-over';
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            context.restore();

            pisiLoadedPaintImages.set(canvas, storedImage);
            pisiPendingPaintImages.delete(canvas);
            pisiDirtyPaintCanvases.delete(canvas);
        };

        image.onerror = () => {
            if (pisiPendingPaintImages.get(canvas) === storedImage) {
                pisiPendingPaintImages.delete(canvas);
            }
        };

        image.src = storedImage;
    });
}

function bindPisiCanvas(canvas) {
    if (pisiBoundPaintCanvases.has(canvas)) return;

    pisiBoundPaintCanvases.add(canvas);
    let drawing = false;
    let start = null;
    let snapshot = null;

    canvas.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        event.stopPropagation();

        const state = getPisiPaintState();
        const wasSelected = canvas.classList.contains('selected') && state.activeCanvas === canvas;

        selectPisiCanvas(canvas);

        if (!wasSelected) {
            return;
        }

        if (pisiPendingPaintImages.has(canvas)) return;

        const context = canvas.getContext('2d');
        drawing = true;
        start = getPisiCanvasPoint(canvas, event);
        const paintTool = getPisiPaintState().tool;
        snapshot = ['line', 'rect', 'ellipse'].includes(paintTool) ? context.getImageData(0, 0, canvas.width, canvas.height) : null;
        pisiDirtyPaintCanvases.add(canvas);

        if (canvas.setPointerCapture) {
            try {
                canvas.setPointerCapture(event.pointerId);
            } catch {
                // Synthetic or interrupted pointers may not be capturable.
            }
        }

        if (['pencil', 'brush', 'eraser'].includes(getPisiPaintState().tool)) {
            context.beginPath();
            context.moveTo(start.x, start.y);
        }
    });

    canvas.addEventListener('pointermove', (event) => {
        if (!drawing || !start) return;

        event.preventDefault();
        const state = getPisiPaintState();
        const context = canvas.getContext('2d');
        const point = getPisiCanvasPoint(canvas, event);

        if (['pencil', 'brush', 'eraser'].includes(state.tool)) {
            context.lineCap = 'round';
            context.lineJoin = 'round';
            context.lineWidth = state.size;
            context.strokeStyle = state.tool === 'eraser' ? '#ffffff' : state.color;
            context.globalCompositeOperation = 'source-over';
            context.lineTo(point.x, point.y);
            context.stroke();
            context.globalCompositeOperation = 'source-over';
            return;
        }

        if (snapshot) {
            context.putImageData(snapshot, 0, 0);
        }
        drawPisiCanvasShape(context, state, start, point);
    });

    function finish(event) {
        if (!drawing) return;

        if (event) {
            event.preventDefault();
            event.stopPropagation();
        }

        drawing = false;
        start = null;
        snapshot = null;
        savePisiCanvasData(canvas);
        notifyPisiEditorChanged(getEditorForPisiElement(canvas));
    }

    canvas.addEventListener('pointerup', finish);
    canvas.addEventListener('pointercancel', finish);

    canvas.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        selectPisiCanvas(canvas);
    });
}

function selectPisiCanvas(canvas) {
    document.querySelectorAll('.pisi-paint-canvas.selected').forEach((existing) => {
        existing.classList.remove('selected');
    });

    canvas.classList.add('selected');
    getPisiPaintState().activeCanvas = canvas;

    selectPisiCompositeAlignmentBlock(canvas.closest('.pisi-canvas-block'));
}

function getPisiCanvasPoint(canvas, event) {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (event.clientY - rect.top) * (canvas.height / rect.height);

    return { x, y };
}

function drawPisiCanvasShape(context, state, start, point) {
    context.lineWidth = state.size;
    context.strokeStyle = state.color;
    context.fillStyle = 'transparent';
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();

    if (state.tool === 'line') {
        context.moveTo(start.x, start.y);
        context.lineTo(point.x, point.y);
    } else if (state.tool === 'rect') {
        context.rect(start.x, start.y, point.x - start.x, point.y - start.y);
    } else if (state.tool === 'ellipse') {
        const centerX = (start.x + point.x) / 2;
        const centerY = (start.y + point.y) / 2;
        const radiusX = Math.abs(point.x - start.x) / 2;
        const radiusY = Math.abs(point.y - start.y) / 2;
        context.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, Math.PI * 2);
    }

    context.stroke();
}

function savePisiCanvasData(canvas) {
    canvas.removeAttribute('data-pisi-canvas-bound');
    canvas.removeAttribute('data-image-loaded');

    try {
        const storedImage = canvas.dataset.image || '';
        const loadedImage = pisiLoadedPaintImages.get(canvas) || '';

        if (storedImage && loadedImage !== storedImage && !pisiDirtyPaintCanvases.has(canvas)) {
            return storedImage;
        }

        ensurePisiCanvasWhiteBackground(canvas);
        const imageData = canvas.toDataURL('image/png');
        canvas.dataset.image = imageData;

        pisiLoadedPaintImages.set(canvas, imageData);
        pisiPendingPaintImages.delete(canvas);
        pisiDirtyPaintCanvases.delete(canvas);

        return imageData;
    } catch (error) {
        console.warn('[PISI] Tuval görüntüsü kaydedilemedi:', error);
        return canvas.dataset.image || '';
    }
}

function getEditorForPisiElement(element) {
    return element?.closest?.('.pisi-rich-editor') || null;
}

const moduleApi = {};
Object.defineProperties(moduleApi, {
    getPisiToolbarEditor: {
        enumerable: true,
        get() {
            return getPisiToolbarEditor;
        }
    },
    notifyPisiEditorChanged: {
        enumerable: true,
        get() {
            return notifyPisiEditorChanged;
        }
    },
    runPisiEditorCommand: {
        enumerable: true,
        get() {
            return runPisiEditorCommand;
        }
    },
    setupPisiRichToolbars: {
        enumerable: true,
        get() {
            return setupPisiRichToolbars;
        }
    },
    getPisiPaintState: {
        enumerable: true,
        get() {
            return getPisiPaintState;
        }
    },
    updatePisiPaintStateFromToolbar: {
        enumerable: true,
        get() {
            return updatePisiPaintStateFromToolbar;
        }
    },
    setPisiPaintTool: {
        enumerable: true,
        get() {
            return setPisiPaintTool;
        }
    },
    getPisiToolbarNumber: {
        enumerable: true,
        get() {
            return getPisiToolbarNumber;
        }
    },
    runPisiPaintAction: {
        enumerable: true,
        get() {
            return runPisiPaintAction;
        }
    },
    insertPisiCanvasFromToolbar: {
        enumerable: true,
        get() {
            return insertPisiCanvasFromToolbar;
        }
    },
    insertPisiCanvas: {
        enumerable: true,
        get() {
            return insertPisiCanvas;
        }
    },
    bindPisiAdvancedEditorDropTargets: {
        enumerable: true,
        get() {
            return bindPisiAdvancedEditorDropTargets;
        }
    },
    movePisiCaretToPoint: {
        enumerable: true,
        get() {
            return movePisiCaretToPoint;
        }
    },
    initializePisiAdvancedEditorContent: {
        enumerable: true,
        get() {
            return initializePisiAdvancedEditorContent;
        }
    },
    pisiBoundPaintCanvases: {
        enumerable: true,
        get() {
            return pisiBoundPaintCanvases;
        }
    },
    pisiLoadedPaintImages: {
        enumerable: true,
        get() {
            return pisiLoadedPaintImages;
        }
    },
    pisiPendingPaintImages: {
        enumerable: true,
        get() {
            return pisiPendingPaintImages;
        }
    },
    pisiDirtyPaintCanvases: {
        enumerable: true,
        get() {
            return pisiDirtyPaintCanvases;
        }
    },
    resetPisiCanvasToWhite: {
        enumerable: true,
        get() {
            return resetPisiCanvasToWhite;
        }
    },
    ensurePisiCanvasWhiteBackground: {
        enumerable: true,
        get() {
            return ensurePisiCanvasWhiteBackground;
        }
    },
    hydratePisiPaintCanvases: {
        enumerable: true,
        get() {
            return hydratePisiPaintCanvases;
        }
    },
    bindPisiCanvas: {
        enumerable: true,
        get() {
            return bindPisiCanvas;
        }
    },
    selectPisiCanvas: {
        enumerable: true,
        get() {
            return selectPisiCanvas;
        }
    },
    getPisiCanvasPoint: {
        enumerable: true,
        get() {
            return getPisiCanvasPoint;
        }
    },
    drawPisiCanvasShape: {
        enumerable: true,
        get() {
            return drawPisiCanvasShape;
        }
    },
    savePisiCanvasData: {
        enumerable: true,
        get() {
            return savePisiCanvasData;
        }
    },
    getEditorForPisiElement: {
        enumerable: true,
        get() {
            return getEditorForPisiElement;
        }
    }
});
registerModule('editor.paint', moduleApi);
