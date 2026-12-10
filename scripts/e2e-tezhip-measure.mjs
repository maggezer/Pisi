// Tezhip measurements shared by the Tezhip E2E scripts (docs/design-plan.md TD7, TD8): the colours of a
// surface come only from the theme (TV2), text reads at 4.5:1 and field edges at 3:1 (TV3), nothing scrolls
// sideways, and the primary button is the ink pill. Runs in the renderer over CDP.

const json = (value) => JSON.stringify(value);

export const PALETTE_VARIABLES = [
    'accent',
    'accent-fill',
    'on-accent',
    'primary',
    'on-primary',
    'primary-edge',
    'danger-text',
    'ornament',
    'bg',
    'surface',
    'surface-alt',
    'surface-strong',
    'border',
    'border-strong',
    'text',
    'muted',
    'faint',
    'hover',
    'selected',
    'map-hub',
    'map-stream',
    'map-peer',
    'overlay',
    'shadow'
];

// Measures one open surface. `root` is the surface, `title` its heading (or ''), `extraExempt` a selector whose
// elements carry the user's own colours (left out of every check).
export const MEASURE = `((root, title, extraExempt) => {
    const dialog = document.querySelector(root);
    if (!dialog || !dialog.getClientRects().length) return null;
    // Computed colours are rgb()/rgba(), or color(srgb …) for a color-mix().
    const parse = (value) => {
        const text = String(value);
        const srgb = text.match(/color\\(srgb ([^)]+)\\)/);
        if (srgb) {
            const parts = srgb[1].split(/[ /]+/).filter(Boolean).map(Number);
            return { r: Math.round(parts[0] * 255), g: Math.round(parts[1] * 255), b: Math.round(parts[2] * 255), a: parts[3] ?? 1 };
        }
        const match = text.match(/rgba?\\(([^)]+)\\)/);
        if (!match) return null;
        const parts = match[1].split(/[ ,/]+/).filter(Boolean).map(Number);
        return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 };
    };
    const key = (color) => color.r + ',' + color.g + ',' + color.b;
    const luminance = (color) => {
        const channel = (value) => {
            const c = value / 255;
            return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
    };
    const contrast = (a, b) => {
        const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
        return Math.round(((high + 0.05) / (low + 0.05)) * 100) / 100;
    };
    const saturation = (color) => {
        const max = Math.max(color.r, color.g, color.b);
        const min = Math.min(color.r, color.g, color.b);
        return max === 0 ? 0 : (max - min) / max;
    };
    const probe = document.createElement('span');
    document.body.append(probe);
    const palette = new Set();
    for (const name of ${json(PALETTE_VARIABLES)}) {
        probe.style.color = 'var(--pisi-theme-' + name + ')';
        const color = parse(getComputedStyle(probe).color);
        if (color) palette.add(key(color));
    }
    probe.remove();
    const label = (element) => element.tagName.toLowerCase() + (typeof element.className === 'string' && element.className.trim() ? '.' + element.className.trim().split(/\\s+/).join('.') : '');
    const backgroundOf = (element) => {
        for (let node = element; node; node = node.parentElement) {
            const color = parse(getComputedStyle(node).backgroundColor);
            if (color && color.a > 0.5) return color;
        }
        return parse(getComputedStyle(document.body).backgroundColor);
    };
    const visible = (element) => element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden';
    const exempt = (element) => element.closest('.pisi-theme-preview, input[type="color"], svg' + (extraExempt ? ', ' + extraExempt : ''));
    const offPalette = [];
    const lowText = [];
    const lowEdges = [];
    const overflow = [];
    for (const element of [dialog, ...dialog.querySelectorAll('*')]) {
        if (!visible(element) || exempt(element)) continue;
        const style = getComputedStyle(element);
        const checks = [['color', style.color], ['background', style.backgroundColor]];
        if (style.borderTopStyle !== 'none' && parseFloat(style.borderTopWidth) > 0) checks.push(['border', style.borderTopColor]);
        if (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) checks.push(['outline', style.outlineColor]);
        for (const match of String(style.boxShadow).matchAll(/(?:rgba?|color)\\([^)]+\\)/g)) checks.push(['shadow', match[0]]);
        for (const [property, value] of checks) {
            const color = parse(value);
            if (color && color.a > 0.05 && saturation(color) > 0.3 && !palette.has(key(color))) offPalette.push(label(element) + ' ' + property + ' ' + value);
        }
        const ownText = Array.from(element.childNodes).some((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
        const disabled = element.closest(':disabled, [aria-disabled="true"]');
        if (ownText && !disabled && parse(style.color)) {
            const ratio = contrast(parse(style.color), backgroundOf(element));
            if (ratio < 4.5) lowText.push(label(element) + ' ' + ratio + ' "' + element.textContent.trim().slice(0, 30) + '"');
        }
        const field = element.matches('input:not([type="checkbox"]):not([type="radio"]):not([type="color"]):not([type="range"]), select, textarea');
        if (field && !disabled && parseFloat(style.borderTopWidth) > 0 && style.borderTopStyle !== 'none' && parse(style.borderTopColor)) {
            const ratio = contrast(parse(style.borderTopColor), backgroundOf(element.parentElement));
            if (ratio < 3) lowEdges.push(label(element) + ' ' + ratio);
        }
        if (/auto|scroll/.test(style.overflowX) && element.scrollWidth > element.clientWidth + 1) overflow.push(label(element) + ' ' + element.scrollWidth + '>' + element.clientWidth);
    }
    const heading = title ? dialog.querySelector(title) : null;
    const primaries = Array.from(dialog.querySelectorAll('.pisi-primary-button:not(:disabled)')).filter(visible).map((button) => {
        const style = getComputedStyle(button);
        return { text: button.textContent.trim(), background: style.backgroundColor, color: style.color, radius: parseFloat(style.borderTopLeftRadius), contrast: contrast(parse(style.color), parse(style.backgroundColor)) };
    });
    probe.style.color = 'var(--pisi-theme-primary)';
    document.body.append(probe);
    const primary = getComputedStyle(probe).color;
    probe.style.color = 'var(--pisi-theme-on-primary)';
    const onPrimary = getComputedStyle(probe).color;
    probe.remove();
    return {
        border: getComputedStyle(dialog).borderTopStyle,
        titleFont: heading ? getComputedStyle(heading).fontFamily : '',
        primaries,
        primary,
        onPrimary,
        offPalette,
        lowText,
        lowEdges,
        overflow
    };
})`;

export function createPisiTezhipMeasure(run) {
    return (root, title = '', extraExempt = '') => run(`${MEASURE}(${json(root)}, ${json(title)}, ${json(extraExempt)})`);
}
