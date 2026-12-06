import { registerModule } from '../core/module-registry.mjs';
import { toPisiFontColor } from '../tags/pisi-paste-style-core.mjs';
import { getPisiHighlightTone } from './pisi-editor-ink-core.mjs';

// Theme-readable ink in the note editor. The note keeps every color as picked;
// only the screen adapts it (styles/40-editor.css):
// - a text color is a <font color>, mirrored by the theme rules;
// - an inline `color` of older notes (pasted before 04-12-2026) becomes a
//   <font color> when the note is read (sanitizePisiEditorHtml), so the theme
//   rules reach it too; plain black is dropped and follows the theme;
// - a highlight (an inline background, a filled Sheet cell) is marked light or
//   dark with data-pisi-hl-tone, and the text on it is drawn dark or light.
//   The mark is screen only: sanitizePisiEditorHtml does not save it.

const PISI_INK_TONE_ATTRIBUTE = 'data-pisi-hl-tone';
const PISI_INK_LIFT_SKIP = 'table, td, th, [contenteditable="false"]';
const PISI_INK_BLOCK_CONTENT = 'div, p, h1, h2, h3, h4, h5, h6, ul, ol, li, table, blockquote, pre, hr, img, canvas';
const pisiInkObservedEditors = new WeakSet();

/**
 * Moves the inline `color` of the elements under `root` into a <font color>.
 * Sheet tables (their cells are drawn from the Sheet model), non-editable
 * parts and elements that hold whole blocks are left as they are.
 *
 * @param {ParentNode} root
 * @returns {number} the number of elements changed
 */
function liftPisiInlineTextColors(root) {
    let changed = 0;
    root?.querySelectorAll?.('[style*="color"]').forEach((element) => {
        const color = element.style?.getPropertyValue('color');
        if (!color || element.closest(PISI_INK_LIFT_SKIP) || element.querySelector(PISI_INK_BLOCK_CONTENT)) return;

        const fontColor = toPisiFontColor(color);
        element.style.removeProperty('color');
        if (!element.getAttribute('style')?.trim()) element.removeAttribute('style');
        changed += 1;
        if (!fontColor) return;

        if (element.tagName === 'FONT') {
            element.setAttribute('color', fontColor);
            return;
        }
        const font = element.ownerDocument.createElement('font');
        font.setAttribute('color', fontColor);
        font.append(...Array.from(element.childNodes));
        element.append(font);
    });
    return changed;
}

// The inline background as written, or as the browser resolves it (a named
// color such as `yellow`) when Pisi does not read the written value.
function readPisiHighlightTone(element) {
    const background = element.style?.getPropertyValue('background-color') || '';
    if (!background) return '';
    return getPisiHighlightTone(background) || (element.isConnected ? getPisiHighlightTone(getComputedStyle(element).backgroundColor) : '');
}

function markPisiHighlightTone(element) {
    const tone = readPisiHighlightTone(element);
    if (tone) {
        if (element.getAttribute(PISI_INK_TONE_ATTRIBUTE) !== tone) element.setAttribute(PISI_INK_TONE_ATTRIBUTE, tone);
    } else if (element.hasAttribute(PISI_INK_TONE_ATTRIBUTE)) {
        element.removeAttribute(PISI_INK_TONE_ATTRIBUTE);
    }
}

/**
 * Marks every highlight under `root` (and `root` itself) light or dark, and
 * clears the mark of an element that is no longer highlighted.
 *
 * @param {Element} root
 */
function applyPisiHighlightTones(root) {
    if (!root || root.nodeType !== 1) return;
    markPisiHighlightTone(root);
    root.querySelectorAll(`[style*="background"], [${PISI_INK_TONE_ATTRIBUTE}]`).forEach(markPisiHighlightTone);
}

function handlePisiInkMutations(mutations) {
    for (const mutation of mutations) {
        if (mutation.type === 'attributes') {
            markPisiHighlightTone(mutation.target);
            continue;
        }
        mutation.addedNodes.forEach((node) => applyPisiHighlightTones(node));
    }
}

// The two note editors are fixed elements of index.html; their content is
// replaced, not the editors, so one observer each covers loading, typing,
// toolbar commands, paste, undo and Sheet drawing.
function observePisiEditorInk() {
    document.querySelectorAll('#center-node-editor-content, #node-modal-content').forEach((editor) => {
        if (pisiInkObservedEditors.has(editor)) return;
        pisiInkObservedEditors.add(editor);
        applyPisiHighlightTones(editor);
        new MutationObserver(handlePisiInkMutations).observe(editor, { subtree: true, childList: true, attributes: true, attributeFilter: ['style'] });
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', observePisiEditorInk, { once: true });
} else {
    observePisiEditorInk();
}

const moduleApi = {};
Object.defineProperties(moduleApi, {
    liftPisiInlineTextColors: {
        enumerable: true,
        get() {
            return liftPisiInlineTextColors;
        }
    },
    applyPisiHighlightTones: {
        enumerable: true,
        get() {
            return applyPisiHighlightTones;
        }
    }
});
registerModule('editor.ink', moduleApi);
