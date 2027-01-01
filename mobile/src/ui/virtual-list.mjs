// A long list that draws only the rows near the visible part (docs/mobile-plan.md
// M7: 2,000 notes scroll smoothly). A row is `--pisi-virtual-row` tall, a short
// one `--pisi-virtual-row-short` (CSS lengths in rem, so they follow the text
// size). The list is as tall as all its rows; a row sits below the rows before it.

import { h } from './dom.mjs';

// Used when the layout cannot be measured (the list is not on screen yet).
const FALLBACK_ROW_PX = 88;
const FALLBACK_VIEW_PX = 800;

/**
 * `renderRow(item, index)` returns the content of one row. `overscan` is how
 * many rows beyond each edge are kept drawn; `isShort(item)` picks the short rows. Call `attach(scroller)` once the
 * list is inside the element that scrolls.
 */
export function createVirtualList({ label, renderRow, isShort = () => false, overscan = 6 }) {
    const element = h('ul', { class: 'pisi-virtual', 'aria-label': label });
    const makeProbe = (short) => h('li', { class: `pisi-virtual-row pisi-virtual-probe${short ? ' pisi-virtual-short' : ''}`, 'aria-hidden': 'true' });
    const probes = [makeProbe(false), makeProbe(true)];
    const drawn = new Map();
    let items = [];
    // How many short rows come before each row; the last value is their total.
    let shortBefore = [0];
    let scroller = null;
    let observer = null;
    let frame = null;
    let heights = [FALLBACK_ROW_PX, FALLBACK_ROW_PX];

    function measure() {
        element.append(...probes);
        heights = probes.map((probe) => probe.getBoundingClientRect().height || FALLBACK_ROW_PX);
        for (const probe of probes) probe.remove();
    }

    const getTop = (index) => (index - shortBefore[index]) * heights[0] + shortBefore[index] * heights[1];

    /** The row that `px` from the top of the list falls in (`items.length` past the end). */
    function findRow(px) {
        let low = 0;
        let high = items.length;
        while (low < high) {
            const middle = (low + high) >> 1;
            if (getTop(middle + 1) <= px) low = middle + 1;
            else high = middle;
        }
        return low;
    }

    const getPlace = (index) => `--pisi-virtual-index:${index - shortBefore[index]};--pisi-virtual-short-index:${shortBefore[index]}`;

    function draw() {
        frame = null;
        const view = scroller?.getBoundingClientRect();
        const viewHeight = view?.height || FALLBACK_VIEW_PX;
        // How far the top of the list has scrolled above the top of the scroller.
        const above = view ? Math.max(0, view.top - element.getBoundingClientRect().top) : 0;
        const first = Math.max(0, findRow(above) - overscan);
        const last = Math.min(items.length, findRow(above + viewHeight) + 1 + overscan);

        for (const [index, row] of drawn) {
            if (index >= first && index < last && row.item === items[index]) {
                // The rows above it can have changed.
                row.element.setAttribute('style', getPlace(index));
                row.element.setAttribute('aria-setsize', String(items.length));
                continue;
            }
            row.element.remove();
            drawn.delete(index);
        }
        for (let index = first; index < last; index += 1) {
            if (drawn.has(index)) continue;
            const row = h(
                'li',
                {
                    class: `pisi-virtual-row${isShort(items[index]) ? ' pisi-virtual-short' : ''}`,
                    style: getPlace(index),
                    'aria-setsize': items.length,
                    'aria-posinset': index + 1
                },
                renderRow(items[index], index)
            );
            drawn.set(index, { item: items[index], element: row });
            element.append(row);
        }
    }

    function schedule() {
        const view = element.ownerDocument.defaultView;
        if (frame !== null || !view?.requestAnimationFrame) return frame === null && draw();
        frame = view.requestAnimationFrame(draw);
    }

    const refresh = () => {
        measure();
        draw();
    };

    return {
        element,

        /** Replaces the rows. A row whose item is the same object as before is kept as it is drawn. */
        setItems(next) {
            items = next;
            shortBefore = [0];
            for (const item of items) shortBefore.push(shortBefore.at(-1) + (isShort(item) ? 1 : 0));
            element.style.setProperty('--pisi-virtual-count', String(items.length - shortBefore.at(-1)));
            element.style.setProperty('--pisi-virtual-short-count', String(shortBefore.at(-1)));
            draw();
        },

        /** The list is in the document, inside `scroller`: it can be measured and follows the scrolling. */
        attach(next) {
            if (scroller !== next) {
                scroller?.removeEventListener('scroll', schedule);
                scroller = next;
                scroller?.addEventListener('scroll', schedule, { passive: true });
                observer?.disconnect();
                const Observer = globalThis.ResizeObserver;
                // The row height follows the text size and the visible part follows the window (and the keyboard).
                if (Observer && scroller) {
                    observer = new Observer(refresh);
                    observer.observe(scroller);
                    observer.observe(element);
                }
            }
            refresh();
        },

        /** Rows currently drawn, for tests. */
        getDrawnCount: () => drawn.size,

        destroy() {
            scroller?.removeEventListener('scroll', schedule);
            observer?.disconnect();
            scroller = null;
        }
    };
}
