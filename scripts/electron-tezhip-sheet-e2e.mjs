import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getPisiTodayIsoDate } from '../shared/task-model.mjs';
import { assert, assertIntegrityClean, createPisiTasksE2E, sleep } from './e2e-tasks-app.mjs';
import { createPisiTezhipMeasure } from './e2e-tezhip-measure.mjs';
import { generatePisiProjectFixture } from './generate-project-fixture.mjs';

// Tezhip Sheet and Paint (docs/design-plan.md TD8) in the real app over CDP. A note gets a
// sheet with a formula and two conditional colour rules, a Rollup block and a canvas. Under
// Tezhip and Tezhip gece:
// - the sheet, its column menu, view rules window, cell menu, the Rollup block and editor,
//   the canvas and the Paint toolbar popovers use only the theme colours (the conditional
//   tints and the colour swatches are the user's), text reads at 4.5:1, field edges at 3:1;
// - headers are Garamond, the chosen header and the active cell are lapis, not orange;
// - the column menu, view rules and Rollup editor carry the gold double rule of TD7;
// - the canvas keeps its white page;
// - scrolled under the sticky editor toolbar, the sheet's search row stays under it.
// Koyu keeps its orange sheet (TV7). Açık now shows the conditional colours, the block title
// and the column menu actions, which were white on white before; its column menu and view
// rules read at 4.5:1 with 3:1 field edges and no dark type box (pisi-error.md §5o).

const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'pisi-electron-tezhip-sheet-')));
const projectPath = path.join(tempRoot, 'project');
const pisi = createPisiTasksE2E({ tempRoot, port: 9327, inspectPort: 9328 });
const { waitUntil } = pisi;

let app = null;
const run = (expression) => app.cdp.evaluate(expression);
const json = (value) => JSON.stringify(value);
const measure = createPisiTezhipMeasure(run);

const TABLE = "document.querySelector('#center-node-editor table[data-pisi-sheet]')";
const USER_COLOURS = '[data-pisi-conditional-color], .pisi-sheet-option-chip, .pisi-sheet-option-dot, .pisi-office-color-swatch';

const caretAtEnd = `(() => {
    const editor = document.getElementById('center-node-editor-content');
    editor.focus();
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    return true;
})()`;

const closeMenus = `(() => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    document.querySelector('.pisi-rollup-block-overlay:not([hidden]) .pisi-rollup-block-dialog-close')?.click();
    document.querySelectorAll('.pisi-sheet-column-menu, .pisi-sheet-view-rules-panel, .pisi-sheet-context-menu, .pisi-office-popover').forEach((element) => element.remove());
    return true;
})()`;

// A real click: the sheet listens to mousedown, mouseup and click (or contextmenu).
const press = (selector, type = 'click') => `(() => {
    const element = ${selector};
    if (!element) return false;
    const rect = element.getBoundingClientRect();
    const init = { bubbles: true, cancelable: true, button: ${type === 'contextmenu' ? 2 : 0}, clientX: rect.left + 10, clientY: rect.top + 8 };
    element.dispatchEvent(new MouseEvent('mousedown', init));
    element.dispatchEvent(new MouseEvent('mouseup', init));
    element.dispatchEvent(new MouseEvent(${json(type)}, init));
    return true;
})()`;

const showSheet = async () => {
    await run(closeMenus);
    await run(TABLE + ".closest('.pisi-sheet-block').scrollIntoView({ block: 'center' }), true");
    await sleep(150);
};

// Each surface: how to open it, its root, its title, whether it carries the double rule.
const SURFACES = [
    {
        name: 'sheet',
        open: async () => {
            await showSheet();
            await run(press(TABLE + '.querySelector(\'td[data-cell="B2"]\')'));
        },
        root: '#center-node-editor .pisi-sheet-block'
    },
    {
        name: 'column menu',
        open: async () => {
            await showSheet();
            await run(press(TABLE + '.querySelector(\'thead th[data-col-header="2"]\')'));
        },
        root: '.pisi-sheet-column-menu',
        double: true
    },
    {
        name: 'view rules',
        open: async () => {
            await showSheet();
            await run(press(TABLE + '.querySelector(\'thead th[data-col-header="2"]\')'));
            await run('document.querySelector(\'.pisi-sheet-column-menu [data-pisi-sheet-column-action="viewRules"]\').click(), true');
        },
        root: '.pisi-sheet-view-rules-panel',
        title: '.pisi-sheet-view-rules-heading strong',
        double: true
    },
    {
        name: 'cell menu',
        open: async () => {
            await showSheet();
            await run(press(TABLE + '.querySelector(\'td[data-cell="A2"]\')', 'contextmenu'));
        },
        root: '.pisi-sheet-context-menu'
    },
    {
        name: 'Rollup block',
        open: async () => {
            await run(closeMenus);
            await run("document.querySelector('#center-node-editor .pisi-rollup-block').scrollIntoView({ block: 'center' }), true");
        },
        root: '#center-node-editor .pisi-rollup-block'
    },
    {
        name: 'Rollup editor',
        open: async () => {
            await run(closeMenus);
            await run("void window.openPisiRollupDialog(document.querySelector('#center-node-editor .pisi-rollup-block')), true");
        },
        ready: "Boolean(document.querySelector('.pisi-rollup-block-editor-form'))",
        root: '.pisi-rollup-block-overlay:not([hidden]) .pisi-rollup-block-dialog',
        title: 'header strong',
        double: true
    },
    {
        name: 'canvas',
        open: async () => {
            await run(closeMenus);
            await run("document.querySelector('#center-node-editor .pisi-canvas-block').scrollIntoView({ block: 'center' }), true");
        },
        root: '#center-node-editor .pisi-canvas-block'
    },
    {
        name: 'shape popover',
        open: async () => {
            await run(closeMenus);
            await run("document.querySelector('#center-node-editor [data-pisi-shape-menu]').click(), true");
        },
        root: '.pisi-office-shape-popover',
        title: '.pisi-office-popover-title'
    },
    {
        name: 'pen size popover',
        open: async () => {
            await run(closeMenus);
            await run('document.querySelector(\'#center-node-editor [data-pisi-size-trigger="Pen"]\').click(), true');
        },
        root: '.pisi-office-size-popover',
        title: '.pisi-office-popover-title'
    }
];

async function openSurface(surface) {
    await surface.open();
    await waitUntil(surface.name + ' open', () => run(`Boolean(document.querySelector(${json(surface.root)})?.getClientRects().length)`));
    if (surface.ready) await waitUntil(surface.name + ' ready', () => run(surface.ready));
    await sleep(200);
}

// The colours the sheet draws with, read in the renderer.
const SHEET_STATE = `(() => {
    const table = ${TABLE};
    const style = (element) => (element ? getComputedStyle(element) : null);
    const header = table.querySelector('thead th[data-col-header="1"]');
    const probe = document.createElement('span');
    document.body.append(probe);
    const variable = (name) => {
        probe.style.color = 'var(--pisi-theme-' + name + ')';
        return getComputedStyle(probe).color;
    };
    const state = {
        headerColor: style(header).color,
        headerFont: style(header).fontFamily,
        activeShadow: style(table.querySelector('td.pisi-sheet-cell-active'))?.boxShadow || '',
        redRow: style(table.querySelector('tbody td[data-pisi-conditional-color="red"]'))?.backgroundColor || '',
        greenCell: style(table.querySelector('tbody td[data-pisi-conditional-color="green"]'))?.backgroundColor || '',
        title: style(table.closest('.pisi-sheet-block').querySelector('.pisi-sheet-section-title')).color,
        canvas: style(document.querySelector('#center-node-editor .pisi-paint-canvas')).backgroundColor,
        canvasEdge: style(document.querySelector('#center-node-editor .pisi-paint-canvas')).borderTopColor,
        accent: variable('accent'),
        borderStrong: variable('border-strong')
    };
    probe.remove();
    return state;
})()`;

async function choose(id) {
    await run("window.openPisiCommandCenter('preferences')");
    await waitUntil('appearance card ' + id, () => run(`Boolean(document.querySelector('.pisi-theme-option[data-theme="${id}"]'))`));
    await run(`document.querySelector('.pisi-theme-option[data-theme="${id}"]').click()`);
    await waitUntil('appearance ' + id, () => run(`document.querySelector('.pisi-theme-option[data-theme="${id}"]').getAttribute('aria-pressed') === 'true'`));
    await run('window.closePisiCommandCenter(), true');
    await sleep(150);
}

// Contrast of the text of `selector` on the first opaque background under it.
const READABLE = (selector) => `(() => {
    const element = document.querySelector(${json(selector)});
    const parse = (value) => String(value).match(/rgba?\\(([^)]+)\\)/)?.[1].split(/[ ,/]+/).filter(Boolean).map(Number) || null;
    const luminance = ([r, g, b]) => [r, g, b].map((value) => { const c = value / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
    let back = null;
    for (let node = element; node && !back; node = node.parentElement) {
        const color = parse(getComputedStyle(node).backgroundColor);
        if (color && (color[3] ?? 1) > 0.5) back = color;
    }
    back ||= [255, 255, 255];
    const [high, low] = [luminance(parse(getComputedStyle(element).color)), luminance(back)].sort((a, b) => b - a);
    return Math.round(((high + 0.05) / (low + 0.05)) * 100) / 100;
})()`;

try {
    await generatePisiProjectFixture(projectPath, { notes: 4, perMap: 2, tasks: 2, taskModel: 2, relationships: false, today: getPisiTodayIsoDate() });
    const folder = (await fs.readdir(projectPath)).find((name) => name.startsWith('nd_'));
    const notePath = path.join(
        projectPath,
        folder,
        (await fs.readdir(path.join(projectPath, folder))).find((name) => name.endsWith('.node'))
    );
    app = await pisi.launch(projectPath);
    await app.cdp.request('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await run(`window.openPisiFileTab({ fullPath: ${json(notePath)}, name: ${json(path.basename(notePath))}, isFile: true }), true`);
    await waitUntil('note open', () => run("Boolean(document.querySelector('#center-node-editor-content')?.textContent.trim())"));

    // A sheet with values, a formula and two conditional colour rules.
    await run(caretAtEnd);
    await run("document.querySelector('#center-node-editor [data-pisi-table-trigger]').click(), true");
    await waitUntil('sheet inserted', () => run(`Boolean(${TABLE}?.querySelector('td[data-cell]'))`));
    const fields = await run(`(async () => {
        const { setPisiSheetViewConditionalColors } = await import('./renderer/editor/pisi-editor-sheet-view-query.mjs');
        const table = ${TABLE};
        const rows = [['Ders', 'Puan', 'Not'], ['Tarih', '82', 'iyi'], ['Kimya', '45', 'zayıf'], ['Edebiyat', '91', 'iyi'], ['Fizik', '67', 'orta']];
        rows.forEach((row, r) => row.forEach((value, c) => window.setPisiSheetCellSource(table, r, c, { value, formula: null })));
        window.setPisiSheetCellSource(table, 1, 3, { value: '', formula: '=B2+B3' });
        window.renderPisiSheetDatabase(table);
        window.recalcPisiSheet(table);
        const database = window.getPisiSheetDatabase(table);
        const fieldId = database.fields[2].id;
        setPisiSheetViewConditionalColors(table, [
            { fieldId, operator: 'is', value: 'zayıf', target: 'row', tone: 'red' },
            { fieldId, operator: 'is', value: 'iyi', target: 'cell', tone: 'green' }
        ]);
        return document.querySelectorAll('#center-node-editor [data-pisi-conditional-color]').length;
    })()`);
    assert(fields > 0, 'The conditional colour rules mark cells', fields);

    // A Rollup block (kept as it is) and a canvas with a stroke.
    await run(caretAtEnd);
    await run("document.querySelector('#center-node-editor [data-pisi-rollup-trigger]').click(), true");
    await waitUntil('Rollup editor open', () =>
        run("Boolean(document.querySelector('.pisi-rollup-block-overlay:not([hidden]) .pisi-rollup-block-editor-form'))")
    );
    await run("(window.pisiRollupBlockState.isNew = false, document.querySelector('.pisi-rollup-block-dialog-close').click(), true)");
    await run(caretAtEnd);
    await run('document.querySelector(\'#center-node-editor [data-pisi-paint-action="createCanvas"]\').click(), true');
    await waitUntil('canvas inserted', () => run("Boolean(document.querySelector('#center-node-editor .pisi-paint-canvas'))"));
    await run(`(() => {
        const context = document.querySelector('#center-node-editor .pisi-paint-canvas').getContext('2d');
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(40, 60);
        context.bezierCurveTo(140, 10, 240, 200, 380, 80);
        context.stroke();
        return true;
    })()`);
    await openSurface(SURFACES[0]);

    // Koyu keeps its sheet (TV7): orange letters, the orange active cell, the red row.
    const dark = await run(SHEET_STATE);
    assert(dark.headerColor === 'rgb(243, 156, 18)' && !/EB Garamond/.test(dark.headerFont), 'Koyu keeps its orange sheet headers', dark);
    assert(/rgb\(243, 156, 18\)/.test(dark.activeShadow), 'Koyu keeps its orange active cell', dark);
    assert(dark.redRow === 'rgba(239, 83, 80, 0.2)' && dark.canvas === 'rgb(255, 255, 255)', 'Koyu shows the red row and the white canvas', dark);

    // Açık shows what was white on white: the conditional colours, the block title and the
    // column menu actions.
    await choose('light');
    await openSurface(SURFACES[0]);
    const light = await run(SHEET_STATE);
    assert(light.redRow === 'rgba(239, 83, 80, 0.2)' && light.greenCell === 'rgba(102, 187, 106, 0.2)', 'Açık shows the conditional colours', light);
    const lightTitle = await run(READABLE('#center-node-editor .pisi-sheet-section-title'));
    assert(lightTitle >= 4.5, 'Açık shows the sheet title', lightTitle);
    await openSurface(SURFACES[1]);
    const lightAction = await run(READABLE('.pisi-sheet-column-menu [data-pisi-sheet-column-action="viewRules"]'));
    assert(lightAction >= 4.5, 'Açık shows the column menu actions', lightAction);
    // The column menu and the view rules read on the light paper (pisi-error.md §5o): labels at 4.5:1,
    // field edges at 3:1 and no dark type box. Açık keeps its own orange and blue, so only these are checked.
    for (const surface of SURFACES.filter((item) => ['column menu', 'view rules'].includes(item.name))) {
        await openSurface(surface);
        const state = await measure(surface.root, surface.title || '', USER_COLOURS);
        assert(state.lowText.length === 0, 'Açık ' + surface.name + ' text reaches 4.5:1', state.lowText);
        assert(state.lowEdges.length === 0, 'Açık ' + surface.name + ' field edges reach 3:1', state.lowEdges);
    }
    await openSurface(SURFACES[1]);
    const typeBox = await run("getComputedStyle(document.querySelector('.pisi-sheet-column-menu .pisi-sheet-column-type-icon')).backgroundColor");
    assert(typeBox === 'rgb(255, 255, 255)', 'Açık draws the column type box on the light paper', typeBox);
    await run(closeMenus);

    for (const appearance of ['tezhip', 'tezhip-night']) {
        await choose(appearance);
        await openSurface(SURFACES[0]);
        const sheet = await run(SHEET_STATE);
        assert(
            /EB Garamond/.test(sheet.headerFont) && sheet.headerColor !== 'rgb(243, 156, 18)',
            'Under ' + appearance + ' the sheet headers are Garamond, not orange',
            sheet
        );
        assert(sheet.activeShadow.includes(sheet.accent), 'Under ' + appearance + ' the active cell is lapis', sheet);
        assert(
            sheet.redRow === 'rgba(239, 83, 80, 0.2)' && sheet.greenCell === 'rgba(102, 187, 106, 0.2)',
            'Under ' + appearance + ' the conditional colours show',
            sheet
        );
        assert(
            sheet.canvas === 'rgb(255, 255, 255)' && sheet.canvasEdge === sheet.borderStrong,
            'Under ' + appearance + ' the canvas keeps its white page in a thin frame',
            sheet
        );

        for (const surface of SURFACES) {
            await openSurface(surface);
            const state = await measure(surface.root, surface.title || '', USER_COLOURS);
            const where = surface.name + ' under ' + appearance;
            assert(state, where + ' is open');
            if (surface.double) assert(state.border === 'double', where + ' has the gold double rule along its top', state.border);
            if (surface.title) assert(/EB Garamond/.test(state.titleFont), where + ' has a Garamond title', state.titleFont);
            assert(state.offPalette.length === 0, where + ' uses only the theme colours', state.offPalette);
            assert(state.lowText.length === 0, where + ' text reaches 4.5:1', state.lowText);
            assert(state.lowEdges.length === 0, where + ' field edges reach 3:1', state.lowEdges);
        }
        await run(closeMenus);

        // The whole editor scrolls under its sticky toolbar: the sheet passes under it.
        await run(`(() => {
            const editor = document.getElementById('center-node-editor');
            const toolbar = editor.querySelector('.pisi-node-toolbar-frame');
            const search = ${TABLE}.closest('.pisi-sheet-block').querySelector('.pisi-sheet-search-row');
            editor.scrollTop += search.getBoundingClientRect().top - toolbar.getBoundingClientRect().top - 10;
            return true;
        })()`);
        await sleep(200);
        const covered = await run(`(() => {
            const toolbar = document.querySelector('#center-node-editor .pisi-node-toolbar-frame');
            const search = ${TABLE}.closest('.pisi-sheet-block').querySelector('.pisi-sheet-search-row').getBoundingClientRect();
            const top = document.elementFromPoint(search.left + 20, search.top + search.height / 2);
            return { underToolbar: search.top < toolbar.getBoundingClientRect().bottom, onTop: top?.closest('.pisi-node-toolbar-frame') ? 'toolbar' : top?.className || '' };
        })()`);
        assert(covered.underToolbar && covered.onTop === 'toolbar', 'Under ' + appearance + ' the sheet search row passes under the toolbar', covered);
    }

    await choose('dark');
    await assertIntegrityClean(app, 'Tezhip sheet');
    console.log('Tezhip Sheet E2E passed: ' + SURFACES.length + ' surfaces under Tezhip and Tezhip gece, Koyu unchanged, Açık fixed.');
} finally {
    await pisi.stop();
    await fs.rm(tempRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
