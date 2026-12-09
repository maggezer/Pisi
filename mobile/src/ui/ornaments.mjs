// Tezhip ornaments (docs/design-plan.md §3.1): the gold double rule and the
// almond ("badem"). They decorate and carry no meaning of their own, so both
// are hidden from screen readers; whatever they mark (the active tab, the
// selected item) is also said by an attribute such as aria-current.
// A screen shows at most one almond.

import { h } from './dom.mjs';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** The thin gold double rule (two 1 px lines, 1 px apart), as wide as its container. */
export function renderDoubleRule({ className = '' } = {}) {
    return h('span', { class: `pisi-rule-double${className ? ` ${className}` : ''}`, 'aria-hidden': 'true' });
}

/**
 * The almond: a lapis vesica with a gold edge. `size` is `sm` (the mark of the
 * active tab, 14×9 px) or `md` (18×12 px); its colours come from the
 * `.pisi-badem` rules in components.css.
 */
export function renderBadem({ size = 'md', className = '' } = {}) {
    if (size !== 'sm' && size !== 'md') throw new Error(`Unknown almond size: ${size}`);
    const svg = document.createElementNS(SVG_NS, 'svg');
    const attributes = {
        class: `pisi-badem pisi-badem-${size}${className ? ` ${className}` : ''}`,
        viewBox: '0 0 18 12',
        'aria-hidden': 'true',
        focusable: 'false'
    };
    for (const [key, value] of Object.entries(attributes)) svg.setAttribute(key, value);
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', 'M1 6 Q9 -2.5 17 6 Q9 14.5 1 6 Z');
    path.setAttribute('vector-effect', 'non-scaling-stroke');
    svg.append(path);
    return svg;
}
