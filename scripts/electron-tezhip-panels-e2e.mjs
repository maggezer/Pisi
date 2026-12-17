import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getPisiTodayIsoDate } from '../shared/task-model.mjs';
import { assert, assertIntegrityClean, createPisiTasksE2E, sleep } from './e2e-tasks-app.mjs';
import { createPisiAppearanceFingerprint } from './e2e-appearance-fingerprint.mjs';
import { createPisiTezhipMeasure } from './e2e-tezhip-measure.mjs';
import { generatePisiProjectFixture } from './generate-project-fixture.mjs';

// Tezhip Bases, the right panel and the task workspace (docs/design-plan.md TD9) in the real
// app over CDP. Under Tezhip and Tezhip gece the Bases table and cards, the node properties
// (the right panel list, the editor under the toolbar and its template menu), the right panel
// tabs (mind map with its toolbar layout, tags, links, search), every task workspace view and the diary feed use only the theme
// colours, text reads at 4.5:1 and field edges at 3:1, nothing scrolls sideways, the headings
// are Garamond and the records sit on the page between thin lines (no filled cards).

const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'pisi-electron-tezhip-panels-')));
const projectPath = path.join(tempRoot, 'project');
const pisi = createPisiTasksE2E({ tempRoot, port: 9329, inspectPort: 9330 });
const { waitUntil } = pisi;

let app = null;
const run = (expression) => app.cdp.evaluate(expression);
const json = (value) => JSON.stringify(value);
const measure = createPisiTezhipMeasure(run);
const fingerprint = createPisiAppearanceFingerprint(run, 'tezhip-panels');

let notePath = '';
let mapPath = '';

const closeAll = `(() => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    window.closePisiSyncPairingDialog?.();
    window.closePisiBasesDialog?.();
    window.closePisiTaskWorkspace?.();
    window.closePisiDiaryFeed?.();
    window.closePisiCommandCenter?.();
    return true;
})()`;

const openFile = async (fullPath) => {
    await run(`window.openPisiFileTab({ fullPath: ${json(fullPath)}, name: ${json(path.basename(fullPath))}, isFile: true }), true`);
    await waitUntil('tab ' + path.basename(fullPath), () =>
        run(`document.querySelector('.tab.active, .pisi-tab.active')?.textContent.includes(${json(path.basename(fullPath, path.extname(fullPath)))}) ?? true`)
    );
    await sleep(400);
};

const rightTab = async (name) => {
    await waitUntil('right tab ' + name, () => run(`Boolean(document.querySelector('.right-panel-tab[data-right-tab="${name}"]:not(:disabled)'))`));
    await run(`document.querySelector('.right-panel-tab[data-right-tab="${name}"]').click(), true`);
    await waitUntil('right page ' + name, () => run(`document.getElementById('right-tab-${name}')?.classList.contains('active') === true`));
    await sleep(250);
};

// The properties editor under the note toolbar (it stays open between surfaces).
const openDrawer = async () => {
    await run(`(() => {
        const drawer = document.querySelector('#center-node-editor .pisi-node-properties-drawer');
        if (!drawer?.getClientRects().length) window.togglePisiNodePropertiesDrawer(document.querySelector('#center-node-editor .pisi-node-properties-toggle'));
        return true;
    })()`);
};

const basesLayout = (label) => `(() => {
    const button = Array.from(document.querySelectorAll('.pisi-bases-dialog .pisi-base-layout-button')).find((item) => item.textContent.trim() === ${json(label)});
    button?.click();
    return Boolean(button);
})()`;

const taskView = (view) => async () => {
    await run('window.openPisiTaskWorkspace(), true');
    await waitUntil('task workspace', () => run(`Boolean(document.querySelector('#pisi-task-workspace [data-pisi-task-view-button="${view}"]'))`));
    await run(`document.querySelector('#pisi-task-workspace [data-pisi-task-view-button="${view}"]').click(), true`);
    await waitUntil('task view ' + view, () =>
        run(`document.querySelector('#pisi-task-workspace [data-pisi-task-view-button="${view}"]').getAttribute('aria-pressed') === 'true'`)
    );
};

// Each surface: how to open it, its root, its heading (Garamond) and its records (no filled card).
const SURFACES = [
    {
        name: 'Bases table',
        open: async () => {
            await openFile(mapPath);
            await run('window.openPisiBasesDialog(), true');
            await waitUntil('Bases open', () => run("Boolean(document.querySelector('.pisi-bases-dialog .pisi-base-layout-button'))"));
            await run(basesLayout('Tablo'));
        },
        ready: "Boolean(document.querySelector('.pisi-bases-dialog .pisi-base-table td'))",
        root: '.pisi-bases-dialog',
        title: '.pisi-base-table th'
    },
    {
        name: 'Bases cards',
        open: async () => {
            await openFile(mapPath);
            await run('window.openPisiBasesDialog(), true');
            await waitUntil('Bases open', () => run("Boolean(document.querySelector('.pisi-bases-dialog .pisi-base-layout-button'))"));
            await run(basesLayout('Kart'));
        },
        ready: "Boolean(document.querySelector('.pisi-bases-dialog .pisi-base-card'))",
        root: '.pisi-bases-dialog',
        title: '.pisi-base-card .pisi-base-open',
        records: '.pisi-base-card'
    },
    {
        name: 'properties list',
        open: async () => {
            await openFile(notePath);
            await rightTab('properties');
        },
        ready: "Boolean(document.querySelector('#right-tab-properties .pisi-properties-info-row'))",
        root: '#right-tab-properties',
        title: '.pisi-properties-info-row-heading strong',
        records: '.pisi-properties-info-row'
    },
    {
        name: 'properties editor',
        open: async () => {
            await openFile(notePath);
            await openDrawer();
        },
        ready: "Boolean(document.querySelector('#center-node-editor .pisi-node-properties-drawer .pisi-property-row'))",
        root: '#center-node-editor .pisi-node-properties-drawer'
    },
    {
        name: 'property template menu',
        open: async () => {
            await openFile(notePath);
            await openDrawer();
            await waitUntil('template trigger', () =>
                run("Boolean(document.querySelector('#center-node-editor .pisi-property-template-trigger:not(:disabled)'))")
            );
            await run("document.querySelector('#center-node-editor .pisi-property-template-trigger').click(), true");
        },
        root: '#center-node-editor .pisi-property-template-menu:not([hidden])'
    },
    {
        name: 'mind map tab',
        open: async () => {
            await openFile(mapPath);
            await rightTab('mindmap');
        },
        root: '#right-tab-mindmap'
    },
    {
        name: 'tags tab',
        open: async () => {
            await openFile(mapPath);
            await rightTab('tags');
        },
        ready: "Boolean(document.querySelector('#pisi-tag-block-results .pisi-tag-result-card'))",
        root: '#right-tab-tags',
        title: '.pisi-tag-result-node',
        records: '.pisi-tag-result-card'
    },
    {
        name: 'tag picker',
        open: async () => {
            await openFile(mapPath);
            await rightTab('tags');
            await waitUntil('tag picker', () => run("document.getElementById('pisi-tag-picker-button')?.textContent.trim().startsWith('#') === true"));
            await sleep(300);
            await run("document.getElementById('pisi-tag-picker-menu').hidden && document.getElementById('pisi-tag-picker-button').click(), true");
        },
        root: '#pisi-tag-picker-menu:not([hidden])'
    },
    {
        name: 'links tab',
        open: async () => {
            await openFile(notePath);
            await rightTab('links');
        },
        ready: "Boolean(document.querySelector('#right-tab-links .pisi-links-item'))",
        root: '#right-tab-links',
        title: '.pisi-links-section-title',
        records: '.pisi-links-item'
    },
    {
        name: 'search tab',
        open: async () => {
            await openFile(notePath);
            await rightTab('search');
            await run(`(() => {
                const input = document.getElementById('pisi-right-search-input');
                input.focus();
                input.value = 'Not';
                input.dispatchEvent(new Event('input', { bubbles: true }));
                return true;
            })()`);
        },
        ready: "document.querySelectorAll('#pisi-right-search-results > *').length > 1",
        root: '#right-tab-search',
        records: '.pisi-right-search-result:not(.selected)'
    },
    { name: 'task list', open: taskView('list'), root: '#pisi-task-workspace', title: '#pisi-task-workspace-title' },
    { name: 'task kanban', open: taskView('kanban'), root: '#pisi-task-workspace', title: '.pisi-task-kanban-header', records: '.pisi-task-kanban-card' },
    {
        name: 'task calendar',
        open: taskView('calendar'),
        root: '#pisi-task-workspace',
        title: '.pisi-task-calendar-title',
        records: '.pisi-task-calendar-task'
    },
    {
        name: 'task timeline',
        open: taskView('timeline'),
        root: '#pisi-task-workspace',
        title: '.pisi-task-timeline-header strong',
        records: '.pisi-task-timeline-label'
    },
    { name: 'task progress', open: taskView('stats'), root: '#pisi-task-workspace', title: '.pisi-task-stat-card strong', records: '.pisi-task-stat-card' },
    {
        name: 'diary feed',
        open: () => run('window.openPisiDiaryFeed(), true'),
        ready: "Boolean(document.querySelector('#pisi-diary-feed .pisi-diary-feed-day'))",
        root: '#pisi-diary-feed',
        title: '.pisi-diary-feed-date',
        records: '.pisi-diary-feed-day'
    }
];

async function openSurface(surface) {
    await run(closeAll);
    await sleep(150);
    await surface.open();
    await waitUntil(surface.name + ' open', () => run(`Boolean(document.querySelector(${json(surface.root)})?.getClientRects().length)`));
    if (surface.ready) await waitUntil(surface.name + ' ready', () => run(surface.ready));
    await sleep(250);
}

async function choose(id) {
    await run("window.openPisiCommandCenter('preferences')");
    await waitUntil('appearance card ' + id, () => run(`Boolean(document.querySelector('.pisi-theme-option[data-theme="${id}"]'))`));
    await run(`document.querySelector('.pisi-theme-option[data-theme="${id}"]').click()`);
    await waitUntil('appearance ' + id, () => run(`document.querySelector('.pisi-theme-option[data-theme="${id}"]').getAttribute('aria-pressed') === 'true'`));
    await run('window.closePisiCommandCenter(), true');
    await sleep(150);
}

// The record boxes of a surface: their background against the surface's own page.
const RECORDS = (root, records) => `(() => {
    const host = document.querySelector(${json(root)});
    const backgroundOf = (element) => {
        for (let node = element; node; node = node.parentElement) {
            const color = getComputedStyle(node).backgroundColor;
            if (!/rgba\\(0, 0, 0, 0\\)|transparent/.test(color)) return color;
        }
        return '';
    };
    const record = host.querySelector(${json(records)});
    return record ? { record: getComputedStyle(record).backgroundColor, page: backgroundOf(record.parentElement) } : null;
})()`;

// The mind map toolbar: the seven primary actions are one row of 30 px slots spread over the
// panel's width, and Reset has its own second-row slot at the far right of the layout row.
const MIND_MAP_TOOLBAR = `(() => {
    const panel = document.querySelector('#right-tab-mindmap .pisi-map-operational-right-panel');
    const actions = panel?.querySelector(':scope > .pisi-mindmap-icon-actions');
    const row = panel?.querySelector(':scope > .pisi-mindmap-layout-row');
    const reset = row?.querySelector('#pisi-map-operational-reset');
    const layout = row?.querySelector('#pisi-map-operational-layout');
    if (!actions || !row || !reset || !layout) return null;
    const buttons = [...actions.children].filter((item) => item.getClientRects().length).map((item) => item.getBoundingClientRect());
    const first = buttons.filter((item) => Math.round(item.top) === Math.round(buttons[0].top));
    const box = actions.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    const resetBox = reset.getBoundingClientRect();
    return {
        count: buttons.length,
        firstRow: first.length,
        widths: [...new Set(buttons.map((item) => Math.round(item.width)))],
        firstLeft: Math.round(first[0].left - box.left),
        firstRowRight: Math.round(box.right - first[first.length - 1].right),
        resetBelow: resetBox.top >= layout.getBoundingClientRect().bottom - 1,
        resetRight: Math.round(rowBox.right - resetBox.right)
    };
})()`;

// Dim filtered sits in the filter menu: hidden until the menu opens, and it still toggles there.
// The menu's labels stay the same after its actions (one module writes them).
const DIM_IN_FILTER_MENU = `(async () => {
    const filter = document.getElementById('pisi-mindmap-filter-button');
    const menu = document.getElementById('pisi-mindmap-filter-menu');
    const dim = document.getElementById('pisi-map-dim-filtered');
    if (!filter || !menu || !dim) return null;
    const shown = () => dim.getClientRects().length > 0;
    const labels = () => ({
        freeze: document.getElementById('pisi-map-freeze-scope')?.textContent.trim(),
        saved: document.querySelector('#pisi-map-saved-scope option[value=""]')?.textContent.trim(),
        add: document.getElementById('pisi-map-add-property-filter')?.textContent.trim(),
        save: document.getElementById('pisi-map-save-scope')?.textContent.trim()
    });
    const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));
    const result = { inMenu: menu.contains(dim), hiddenWhileClosed: menu.hidden && !shown() };
    filter.click();
    await frame();
    result.shownWhenOpen = !menu.hidden && shown();
    result.labelsBefore = labels();
    const before = dim.getAttribute('aria-pressed');
    dim.click();
    await frame();
    result.toggled = dim.getAttribute('aria-pressed');
    dim.click();
    await frame();
    result.restored = dim.getAttribute('aria-pressed');
    result.labelsAfter = labels();
    if (before !== 'false') result.before = before;
    filter.click();
    await frame();
    return result;
})()`;

const failures = [];
const check = (condition, message, detail) => {
    if (!condition) failures.push(message + (detail === undefined ? '' : ': ' + JSON.stringify(detail)));
};

try {
    await generatePisiProjectFixture(projectPath, { notes: 6, perMap: 3, tasks: 6, diaryDays: 2, relationships: false, today: getPisiTodayIsoDate() });
    const files = await fs.readdir(projectPath);
    const folder = files.find((name) => name.startsWith('nd_'));
    mapPath = path.join(
        projectPath,
        files.find((name) => name.endsWith('.map'))
    );
    notePath = path.join(
        projectPath,
        folder,
        (await fs.readdir(path.join(projectPath, folder))).find((name) => name.endsWith('.node'))
    );
    app = await pisi.launch(projectPath);
    await app.cdp.request('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

    // A note with properties of every kind and a saved property template.
    const saved = await run(`(async () => {
        const properties = [
            { id: 'durum', name: 'Durum', type: 'text', value: 'Devam ediyor' },
            { id: 'puan', name: 'Puan', type: 'number', value: 4 },
            { id: 'konu', name: 'Konu', type: 'multiselect', value: ['tarih', 'kimya'] }
        ];
        const result = await window.pisiProject.saveNodeProperties(${json(notePath)}, properties);
        const template = await window.pisiProject.saveDatabaseTemplate(window.currentProjectFolder, { id: 'ders', name: 'Ders', properties });
        // Tagged tasks fill the Tags panel.
        const tasks = (window.getPisiTasks?.() || []).slice(0, 3);
        for (const task of tasks) await window.runPisiTaskCommand('task.update.v1', { taskId: task.id, patch: { tags: ['ders', 'tarih'] } }, { quiet: true });
        return { saved: result?.ok === true, template: template?.ok === true, tagged: tasks.length };
    })()`);
    assert(saved.saved && saved.template && saved.tagged > 0, 'The note gets properties and a template', saved);
    await openFile(notePath);

    for (const appearance of ['tezhip', 'tezhip-night']) {
        await choose(appearance);
        for (const surface of SURFACES) {
            await openSurface(surface);
            const state = await measure(surface.root, surface.title || '');
            const where = surface.name + ' under ' + appearance;
            await fingerprint.capture(where, surface.root);
            check(state, where + ' is open');
            if (!state) continue;
            if (surface.title) check(/EB Garamond/.test(state.titleFont), where + ' has Garamond headings', state.titleFont);
            check(state.offPalette.length === 0, where + ' uses only the theme colours', state.offPalette);
            check(state.lowText.length === 0, where + ' text reaches 4.5:1', state.lowText);
            check(state.lowEdges.length === 0, where + ' field edges reach 3:1', state.lowEdges);
            check(state.overflow.length === 0, where + ' does not scroll sideways', state.overflow);
            if (surface.name === 'properties editor') {
                const repeat = await run("getComputedStyle(document.querySelector('#center-node-editor .pisi-property-row select')).backgroundRepeat");
                check(repeat === 'no-repeat', where + ' draws one chevron in the type select', repeat);
            }
            if (surface.name === 'mind map tab') {
                const toolbar = await run(MIND_MAP_TOOLBAR);
                check(
                    toolbar && toolbar.count === 7 && toolbar.firstRow === 7 && toolbar.widths.join() === '30',
                    where + ' shows the seven 30 px actions on one row',
                    toolbar
                );
                check(toolbar && toolbar.firstLeft === 0 && toolbar.firstRowRight === 0, where + ' spreads the actions over the panel width', toolbar);
                check(toolbar && toolbar.resetBelow && toolbar.resetRight === 0, where + ' puts Reset on its own row at the far right', toolbar);
                const dim = await run(DIM_IN_FILTER_MENU);
                check(dim && dim.inMenu && dim.hiddenWhileClosed && dim.shownWhenOpen, where + ' keeps Dim filtered in the filter menu', dim);
                check(dim && dim.toggled === 'true' && dim.restored === 'false', where + ' toggles Dim filtered from the filter menu', dim);
                check(
                    dim &&
                        JSON.stringify(dim.labelsBefore) ===
                            JSON.stringify({ freeze: 'Sonuçları Dondur', saved: 'Kaydedilmiş Filtreler', add: 'Filtre Ekle', save: 'Kaydet' }) &&
                        JSON.stringify(dim.labelsAfter) === JSON.stringify(dim.labelsBefore),
                    where + ' keeps the filter menu labels after an action',
                    dim
                );
                // Freeze Results and back: the one label writer follows the strategy.
                const freezeLabel = "document.getElementById('pisi-map-freeze-scope')?.textContent.trim()";
                await run("(document.getElementById('pisi-mindmap-filter-button').click(), document.getElementById('pisi-map-freeze-scope').click(), true)");
                await waitUntil(where + ' frozen label', () => run(freezeLabel + " === 'Canlıya Dön'"));
                await run("document.getElementById('pisi-map-freeze-scope').click(), true");
                await waitUntil(where + ' live label', () => run(freezeLabel + " === 'Sonuçları Dondur'"));
                await run("document.getElementById('pisi-mindmap-filter-button').click(), true");
            }
            if (surface.records) {
                const boxes = await run(RECORDS(surface.root, surface.records));
                check(boxes && (/rgba\(0, 0, 0, 0\)/.test(boxes.record) || boxes.record === boxes.page), where + ' records sit on the page', boxes);
            }
        }
    }
    await run(closeAll);
    if (failures.length) throw new Error('Tezhip panels:\n- ' + failures.join('\n- '));

    await assertIntegrityClean(app, 'Tezhip panels');
    await fingerprint.save();
    console.log('Tezhip panels E2E passed: ' + SURFACES.length + ' surfaces under Tezhip and Tezhip gece.');
} finally {
    await pisi.stop();
    await fs.rm(tempRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
