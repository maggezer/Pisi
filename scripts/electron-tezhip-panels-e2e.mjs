import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getPisiTodayIsoDate } from '../shared/task-model.mjs';
import { assert, assertIntegrityClean, createPisiTasksE2E, sleep } from './e2e-tasks-app.mjs';
import { createPisiTezhipMeasure } from './e2e-tezhip-measure.mjs';
import { generatePisiProjectFixture } from './generate-project-fixture.mjs';

// Tezhip Bases, the right panel and the task workspace (docs/design-plan.md TD9) in the real
// app over CDP. Under Tezhip and Tezhip gece the Bases table and cards, the node properties
// (the right panel list, the editor under the toolbar and its template menu), the right panel
// tabs (mind map, tags, links, search) and every task workspace view use only the theme
// colours, text reads at 4.5:1 and field edges at 3:1, nothing scrolls sideways, the headings
// are Garamond and the records sit on the page between thin lines (no filled cards).
// Koyu keeps its look (TV7); Açık now shows the Bases "Aç" link and the muted sync text at
// 4.5:1 (pisi-error.md §5n), and its field edges reach 3:1 and the small search and Links
// labels 4.5:1 (§5p).

const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'pisi-electron-tezhip-panels-')));
const projectPath = path.join(tempRoot, 'project');
const pisi = createPisiTasksE2E({ tempRoot, port: 9329, inspectPort: 9330 });
const { waitUntil } = pisi;

let app = null;
const run = (expression) => app.cdp.evaluate(expression);
const json = (value) => JSON.stringify(value);
const measure = createPisiTezhipMeasure(run);

let notePath = '';
let mapPath = '';

const closeAll = `(() => {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    window.closePisiSyncPairingDialog?.();
    window.closePisiBasesDialog?.();
    window.closePisiTaskWorkspace?.();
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
    { name: 'task progress', open: taskView('stats'), root: '#pisi-task-workspace', title: '.pisi-task-stat-card strong', records: '.pisi-task-stat-card' }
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

// What was unreadable on the light paper before TD9 (pisi-error.md §5n): the surface that shows it, the element
// and its colour under Koyu, which stays (TV7).
const LIGHT_FIXES = [
    { surface: 'Bases table', selector: '.pisi-bases-dialog .pisi-base-open', dark: 'rgb(191, 208, 255)' },
    { surface: 'properties editor', selector: '#center-node-editor .pisi-property-remove', dark: 'rgb(255, 176, 176)' },
    { surface: 'property template menu', selector: '.pisi-property-template-option > small', dark: 'rgb(255, 199, 102)' },
    { surface: 'tags tab', selector: '#right-tab-tags .pisi-tag-result-node', dark: 'rgb(243, 156, 18)' },
    { surface: 'tags tab', selector: '#right-tab-tags .pisi-tag-results-heading', dark: 'rgb(154, 154, 154)' },
    { surface: 'links tab', selector: '#right-tab-links .pisi-links-empty', dark: 'rgb(136, 141, 149)' },
    { surface: 'task list', selector: '#pisi-task-workspace .pisi-task-toolbar-primary', dark: 'rgb(243, 156, 18)' },
    { surface: 'task list', selector: '#pisi-task-workspace .pisi-task-card-tags', dark: 'rgb(243, 156, 18)' },
    { surface: 'sync pairing', selector: '.pisi-sync-dialog .pisi-sync-muted', dark: 'rgb(154, 154, 154)' },
    // pisi-error.md §5p: the small search and Links labels.
    { surface: 'search tab', selector: '#right-tab-search .pisi-right-search-syntax', dark: 'rgb(118, 125, 135)' },
    { surface: 'search tab', selector: '#right-tab-search .pisi-right-search-result-kind', dark: 'rgb(196, 200, 206)' },
    { surface: 'links tab', selector: '#right-tab-links .pisi-links-count', dark: 'rgb(191, 195, 202)' }
];

// The colour of `selector` and its contrast on the first opaque background under it.
const READABLE = (selector) => `(() => {
    const element = document.querySelector(${json(selector)});
    if (!element) return null;
    const parse = (value) => String(value).match(/rgba?\\(([^)]+)\\)/)?.[1].split(/[ ,/]+/).filter(Boolean).map(Number) || null;
    const luminance = ([r, g, b]) => [r, g, b].map((value) => { const c = value / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
    let back = null;
    for (let node = element; node && !back; node = node.parentElement) {
        const color = parse(getComputedStyle(node).backgroundColor);
        if (color && (color[3] ?? 1) > 0.5) back = color;
    }
    back ||= [255, 255, 255];
    const color = getComputedStyle(element).color;
    const [high, low] = [luminance(parse(color)), luminance(back)].sort((a, b) => b - a);
    return { color, contrast: Math.round(((high + 0.05) / (low + 0.05)) * 100) / 100 };
})()`;

const SYNC_PAIRING = {
    name: 'sync pairing',
    open: async () => run('void window.openPisiSyncPairingDialog(), true'),
    root: '.pisi-sync-dialog'
};

async function readFixes() {
    const found = [];
    for (const fix of LIGHT_FIXES) {
        await openSurface(fix.surface === SYNC_PAIRING.name ? SYNC_PAIRING : SURFACES.find((surface) => surface.name === fix.surface));
        await waitUntil(fix.selector, () => run(`Boolean(document.querySelector(${json(fix.selector)}))`));
        found.push({ ...fix, ...(await run(READABLE(fix.selector))) });
    }
    await run(closeAll);
    return found;
}

const failures = [];
const check = (condition, message, detail) => {
    if (!condition) failures.push(message + (detail === undefined ? '' : ': ' + JSON.stringify(detail)));
};

try {
    await generatePisiProjectFixture(projectPath, { notes: 6, perMap: 3, tasks: 6, taskModel: 2, relationships: false, today: getPisiTodayIsoDate() });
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

    // Koyu keeps its colours (TV7); Açık now reads them at 4.5:1.
    for (const fix of await readFixes()) assert(fix.color === fix.dark, 'Koyu keeps ' + fix.selector, fix);
    await choose('light');
    for (const fix of await readFixes()) assert(fix.contrast >= 4.5, 'Açık shows ' + fix.selector + ' at 4.5:1', fix);
    // One chevron in the property type select (the light background shorthand repeated it across the field).
    await openSurface(SURFACES.find((surface) => surface.name === 'properties editor'));
    const chevron = await run("getComputedStyle(document.querySelector('#center-node-editor .pisi-property-row select')).backgroundRepeat");
    assert(chevron === 'no-repeat', 'Açık draws one chevron in the property type select', chevron);
    // Field edges reach 3:1 on the light paper (pisi-error.md §5p).
    for (const surface of SURFACES.filter((item) => ['Bases table', 'properties editor', 'task list'].includes(item.name))) {
        await openSurface(surface);
        const state = await measure(surface.root, surface.title || '');
        assert(state && state.lowEdges.length === 0, 'Açık ' + surface.name + ' field edges reach 3:1', state?.lowEdges);
    }
    await run(closeAll);

    for (const appearance of ['tezhip', 'tezhip-night']) {
        await choose(appearance);
        for (const surface of SURFACES) {
            await openSurface(surface);
            const state = await measure(surface.root, surface.title || '');
            const where = surface.name + ' under ' + appearance;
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
            if (surface.records) {
                const boxes = await run(RECORDS(surface.root, surface.records));
                check(boxes && (/rgba\(0, 0, 0, 0\)/.test(boxes.record) || boxes.record === boxes.page), where + ' records sit on the page', boxes);
            }
        }
    }
    await run(closeAll);
    if (failures.length) throw new Error('Tezhip panels:\n- ' + failures.join('\n- '));

    await choose('dark');
    await assertIntegrityClean(app, 'Tezhip panels');
    console.log('Tezhip panels E2E passed: ' + SURFACES.length + ' surfaces under Tezhip and Tezhip gece, Koyu unchanged, Açık fixed.');
} finally {
    await pisi.stop();
    await fs.rm(tempRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
