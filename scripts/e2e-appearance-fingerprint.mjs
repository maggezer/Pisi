// The appearance fingerprint (docs/theme-removal-plan.md §3.3, TV10): what the user sees, as computed styles.
//
// The Tezhip E2E scripts call `capture(name, root)` on every surface they open, under Tezhip and Tezhip
// gece. With PISI_APPEARANCE_FINGERPRINT=<dir> set, each script writes `<dir>/<script>.json`: for every
// element under `root` (and its ::before and ::after), its colours, borders, fonts, spacing and box, and the
// surface's markup (`dom`, with its ancestors' opening tags in `chain`, and the stylesheets loaded in `sheets`).
// Without it, capture does nothing. `scripts/compare-appearance-fingerprint.mjs` compares two such
// directories: a CSS clean-up (TK2, TK3) runs the scripts on main and on its branch, on the same machine
// and day, and the two must be the same.

import fs from 'node:fs/promises';
import path from 'node:path';

export const FINGERPRINT_PROPERTIES = [
    'display',
    'visibility',
    'opacity',
    'color',
    'background-color',
    'background-image',
    'border-top-style',
    'border-top-width',
    'border-top-color',
    'border-right-style',
    'border-right-width',
    'border-right-color',
    'border-bottom-style',
    'border-bottom-width',
    'border-bottom-color',
    'border-left-style',
    'border-left-width',
    'border-left-color',
    'border-radius',
    'box-shadow',
    'outline-style',
    'outline-width',
    'outline-color',
    'font-family',
    'font-size',
    'font-weight',
    'font-style',
    'font-variant-caps',
    'letter-spacing',
    'line-height',
    'text-transform',
    'text-decoration-line',
    'text-decoration-color',
    'text-decoration-style',
    'padding',
    'gap',
    'fill',
    'stroke',
    'stroke-dasharray',
    'filter'
];

const PSEUDO_PROPERTIES = ['content', 'width', 'height', ...FINGERPRINT_PROPERTIES];

// Runs in the renderer: finishes running transitions (a colour read mid-transition is not what the user
// ends up seeing), then reads the subtree of `root`.
const CAPTURE = `((root, properties, pseudoProperties) => {
    for (const animation of document.getAnimations()) {
        try {
            const timing = animation.effect?.getComputedTiming?.();
            if (timing && Number.isFinite(timing.endTime)) animation.finish();
        } catch {}
    }
    const host = root === 'document' ? document.body : document.querySelector(root);
    if (!host) return null;
    // Asset URLs are written relative to the app folder, so two checkouts of the same code compare equal.
    const appBase = new URL('.', location.href).href;
    const read = (style, list) => list.map((name) => style.getPropertyValue(name)).join('|').split(appBase).join('app:');
    const elements = {};
    const walk = (element, key) => {
        const style = getComputedStyle(element);
        if (style.display === 'none') {
            elements[key] = 'none';
            return;
        }
        const box = element.getBoundingClientRect();
        const entry = { s: read(style, properties), b: [box.x, box.y, box.width, box.height].map(Math.round).join(',') };
        for (const pseudo of ['::before', '::after']) {
            const pseudoStyle = getComputedStyle(element, pseudo);
            if (pseudoStyle.content && pseudoStyle.content !== 'none' && pseudoStyle.content !== 'normal') entry[pseudo] = read(pseudoStyle, pseudoProperties);
        }
        elements[key] = entry;
        Array.from(element.children).forEach((child, index) => {
            const classes = typeof child.className === 'string' && child.className.trim() ? '.' + child.className.trim().split(/\\s+/).sort().join('.') : '';
            walk(child, key + '>' + index + ':' + child.tagName.toLowerCase() + (child.id ? '#' + child.id : '') + classes);
        });
    };
    walk(host, root);
    // The markup itself, with the opening tags of its ancestors: scripts/css-move-check.mjs (--dom) matches selectors against it.
    const opening = (element) => element.cloneNode(false).outerHTML.replace(/<\\/[^>]+>$/, '');
    const chain = [];
    for (let parent = host.parentElement; parent; parent = parent.parentElement) chain.unshift(opening(parent));
    const sheets = [...document.querySelectorAll('link[rel="stylesheet"]')].map((link) => link.getAttribute('href'));
    return { elements, dom: host.outerHTML, chain, sheets };
})`;

/** `capture(name, root)` records one surface; `save()` writes the file. Both are no-ops without the variable. */
export function createPisiAppearanceFingerprint(run, scriptName) {
    const directory = process.env.PISI_APPEARANCE_FINGERPRINT || '';
    const surfaces = {};
    return {
        enabled: Boolean(directory),
        async capture(name, root = 'document') {
            if (!directory) return;
            const result = await run(`${CAPTURE}(${JSON.stringify(root)}, ${JSON.stringify(FINGERPRINT_PROPERTIES)}, ${JSON.stringify(PSEUDO_PROPERTIES)})`);
            surfaces[name] = { root, elements: result?.elements ?? null, dom: result?.dom ?? '', chain: result?.chain ?? [], sheets: result?.sheets ?? [] };
        },
        async save() {
            if (!directory) return;
            await fs.mkdir(directory, { recursive: true });
            await fs.writeFile(path.join(directory, scriptName + '.json'), JSON.stringify({ properties: FINGERPRINT_PROPERTIES, surfaces }), 'utf8');
        }
    };
}
