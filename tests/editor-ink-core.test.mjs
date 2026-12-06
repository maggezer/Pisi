import assert from 'node:assert/strict';
import test from 'node:test';

import { getPisiContrastRatio, getPisiHighlightTone, getPisiRgbLuminance } from '../renderer/editor/pisi-editor-ink-core.mjs';

test('WCAG luminance and contrast of the ink colors', () => {
    assert.equal(getPisiRgbLuminance([0, 0, 0]), 0);
    assert.equal(getPisiRgbLuminance([255, 255, 255]), 1);
    assert.equal(getPisiContrastRatio([0, 0, 0], [255, 255, 255]), 21);
    assert.equal(getPisiContrastRatio([255, 255, 255], [0, 0, 0]), 21);
});

test('a highlight is light when dark text reads better on it, dark otherwise', () => {
    for (const color of ['#ffff00', 'rgb(255, 255, 0)', '#ffc000', '#92d050', '#00b0f0', '#fff2cc', '#ffffff', '#d9d9d9']) {
        assert.equal(getPisiHighlightTone(color), 'light', color);
    }
    for (const color of ['#002060', 'rgb(0, 32, 96)', '#000000', '#404040', '#7030a0', '#c00000', 'rgb(30, 30, 30)']) {
        assert.equal(getPisiHighlightTone(color), 'dark', color);
    }
});

test('a see-through or unknown background has no tone: the theme text color applies', () => {
    for (const color of ['', 'transparent', 'rgba(255, 255, 0, 0.2)', 'rgba(0, 0, 0, 0)', 'inherit', 'var(--x)', 'oklab(0 0 0 / 0)']) {
        assert.equal(getPisiHighlightTone(color), '', color);
    }
    assert.equal(getPisiHighlightTone('rgba(255, 255, 0, 0.8)'), 'light', 'a mostly opaque highlight still has a tone');
    // Named colors other than black and white are resolved by the browser first (pisi-editor-ink.mjs).
    assert.equal(getPisiHighlightTone('yellow'), '');
});
