import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getPisiTodayIsoDate } from '../shared/task-model.mjs';
import { assert, assertIntegrityClean, createPisiTasksE2E, sleep } from './e2e-tasks-app.mjs';
import { createPisiAppearanceFingerprint } from './e2e-appearance-fingerprint.mjs';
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
// - the chip windows of a task in the note (date, priority, repeat, reminder, tags) and the row menu are
//   paper menus: theme colours only, 4.5:1 text, 3:1 field edges, "Tamam" is the ink pill;
// - scrolled under the sticky editor toolbar, the sheet's search row stays under it.

const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'pisi-electron-tezhip-sheet-')));
const projectPath = path.join(tempRoot, 'project');
const pisi = createPisiTasksE2E({ tempRoot, port: 9327, inspectPort: 9328 });
const { waitUntil } = pisi;

let app = null;
const run = (expression) => app.cdp.evaluate(expression);
const json = (value) => JSON.stringify(value);
const measure = createPisiTezhipMeasure(run);
const fingerprint = createPisiAppearanceFingerprint(run, 'tezhip-sheet');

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
    document.querySelector('.pisi-task-popover')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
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

const TASK = "document.querySelector('#center-node-editor .pisi-task-block[data-pisi-task-id]:not(.pisi-task-pending)')";

// A chip window of the task, opened from its chip with the empty chips shown.
const chipWindow = (kind) => ({
    name: 'task ' + kind + ' window',
    open: async () => {
        await run(closeMenus);
        await run(`(() => {
            const block = ${TASK};
            block.scrollIntoView({ block: 'center' });
            block.classList.add('pisi-task-chips-open');
            block.querySelector('[data-pisi-task-chip="${kind}"]').click();
            return true;
        })()`);
    },
    root: `.pisi-task-popover[data-pisi-task-popover="${kind}"]`
});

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
    },
    chipWindow('date'),
    chipWindow('priority'),
    chipWindow('repeat'),
    chipWindow('reminder'),
    chipWindow('tags'),
    {
        name: 'task row menu',
        open: async () => {
            await run(closeMenus);
            await run(`(async () => {
                const { openPisiTaskPopover } = await import('./renderer/tasks/pisi-task-popover.mjs');
                const items = [
                    { label: window.pisiT('Ayrıntılar…'), run: () => {} },
                    { label: window.pisiT('Görevi sil'), danger: true, run: () => {} }
                ];
                openPisiTaskPopover(${TASK}.querySelector('.pisi-task-title'), { kind: 'menu', items });
                return true;
            })()`);
        },
        root: '.pisi-task-popover[data-pisi-task-popover="menu"]'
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

try {
    await generatePisiProjectFixture(projectPath, { notes: 4, perMap: 2, tasks: 2, relationships: false, today: getPisiTodayIsoDate() });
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

    // A task in the note with a priority and two tags, for the chip windows.
    await run(caretAtEnd);
    await run("document.querySelector('#center-node-editor [data-pisi-todo-trigger]').click(), true");
    await waitUntil('task inserted', () => run(`Boolean(${TASK}?.dataset.pisiTaskId)`));
    const taskId = await run(`${TASK}.dataset.pisiTaskId`);
    await run(`window.runPisiTaskCommand('task.update.v1', ${json({ taskId, patch: { title: 'Tezhip görevi', priority: 4, tags: ['okul', 'ödev'] } })})`);
    await waitUntil('task tags shown', () => run(`${TASK}.querySelector('[data-pisi-task-chip="tags"]').textContent.includes('okul')`));
    await run('window.flushPisiPendingSaves?.()');
    await openSurface(SURFACES[0]);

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
            await fingerprint.capture(where, surface.root);
            assert(state, where + ' is open');
            if (surface.double) assert(state.border === 'double', where + ' has the gold double rule along its top', state.border);
            if (surface.title) assert(/EB Garamond/.test(state.titleFont), where + ' has a Garamond title', state.titleFont);
            assert(state.offPalette.length === 0, where + ' uses only the theme colours', state.offPalette);
            assert(state.lowText.length === 0, where + ' text reaches 4.5:1', state.lowText);
            assert(state.lowEdges.length === 0, where + ' field edges reach 3:1', state.lowEdges);
            if (surface.root.includes('pisi-task-popover')) {
                const look = await run(`(() => {
                    const pop = document.querySelector(${json(surface.root)});
                    const primary = pop.querySelector('.pisi-task-popover-primary');
                    const probe = document.createElement('span');
                    document.body.append(probe);
                    probe.style.color = 'var(--pisi-theme-surface)';
                    const surface = getComputedStyle(probe).color;
                    probe.style.color = 'var(--pisi-theme-primary)';
                    const ink = getComputedStyle(probe).color;
                    probe.remove();
                    return { background: getComputedStyle(pop).backgroundColor, surface, ink, primary: primary ? getComputedStyle(primary).backgroundColor : ink };
                })()`);
                assert(look.background === look.surface && look.primary === look.ink, where + ' is paper with the ink "Tamam"', look);
            }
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

    await assertIntegrityClean(app, 'Tezhip sheet');
    await fingerprint.save();
    console.log('Tezhip Sheet E2E passed: ' + SURFACES.length + ' surfaces (task chip windows included) under Tezhip and Tezhip gece.');
} finally {
    await pisi.stop();
    await fs.rm(tempRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
