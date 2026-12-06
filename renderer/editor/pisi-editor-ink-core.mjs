/**
 * Theme-readable ink in the note editor (pure, no DOM).
 *
 * The note keeps every color exactly as picked; only the screen adapts it.
 * Text colors are mirrored in CSS (styles/40-editor.css). What CSS cannot read
 * is decided here: whether a highlight (an inline background) is light or
 * dark, so the text on it is drawn dark or light.
 */
import { parsePisiPasteColor } from '../tags/pisi-paste-style-core.mjs';

// The inks the two highlight tones draw (styles/40-editor.css): a near black
// for a light highlight, a near white for a dark one.
const PISI_INK_ON_LIGHT = [26, 26, 26];
const PISI_INK_ON_DARK = [242, 242, 242];

function toLinear(channel) {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance of `[r, g, b]` (0–255). */
export function getPisiRgbLuminance([r, g, b]) {
    return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/** WCAG contrast ratio of two `[r, g, b]` colors. */
export function getPisiContrastRatio(a, b) {
    const x = getPisiRgbLuminance(a);
    const y = getPisiRgbLuminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/**
 * The tone of a highlight color: 'light' when dark text reads better on it,
 * 'dark' when light text does, '' when it is not an opaque color (transparent,
 * mostly see-through, or a value Pisi does not read): the theme's own text
 * color applies then.
 */
export function getPisiHighlightTone(value = '') {
    const color = parsePisiPasteColor(value);
    if (!color || color[3] < 0.5) return '';
    const rgb = color.slice(0, 3);
    return getPisiContrastRatio(rgb, PISI_INK_ON_LIGHT) >= getPisiContrastRatio(rgb, PISI_INK_ON_DARK) ? 'light' : 'dark';
}
