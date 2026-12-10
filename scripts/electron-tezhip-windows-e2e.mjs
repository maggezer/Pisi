import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getPisiTodayIsoDate } from '../shared/task-model.mjs';
import { assert, assertIntegrityClean, createPisiTasksE2E, sleep } from './e2e-tasks-app.mjs';
import { createPisiTezhipMeasure } from './e2e-tezhip-measure.mjs';
import { generatePisiProjectFixture } from './generate-project-fixture.mjs';

// Tezhip windows (docs/design-plan.md TD7) in the real app over CDP. Under Tezhip and
// Tezhip gece every window (Quick Add, task detail, command palette, global search,
// Settings, Preferences, Bases-lite, history, export, project merge, sync pairing):
// - has the gold double rule along its top edge and a Garamond title;
// - draws only from the theme's colours: no saturated colour outside the palette (the
//   Koyu and Açık preview swatches in Preferences are the only exception);
// - reads (TV3): text at 4.5:1 on what is under it, control edges at 3:1;
// - shows the primary button as the ink pill (lapis at night, §3.1);
// - does not scroll sideways (the task detail used to, for a long "Yer" option).
// Preferences shows the editor command rows in Turkish. Koyu keeps its windows (TV7).

const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'pisi-electron-tezhip-windows-')));
const projectPath = path.join(tempRoot, 'project');
const mergeSource = path.join(tempRoot, 'merge-source');
const pisi = createPisiTasksE2E({ tempRoot, port: 9325, inspectPort: 9326 });
const { waitUntil } = pisi;

let app = null;
const run = (expression) => app.cdp.evaluate(expression);
const json = (value) => JSON.stringify(value);
const measure = createPisiTezhipMeasure(run);

const closeAll = `(() => {
    for (const name of ['closePisiCommandCenter', 'closePisiBasesDialog', 'closePisiGlobalSearch', 'closePisiCommandPalette', 'closePisiQuickAddModal', 'closePisiTaskDetail', 'closePisiPortabilityDialog', 'closePisiProjectMergeDialog', 'closePisiSyncPairingDialog']) {
        try {
            window[name]?.();
        } catch {}
    }
    return true;
})()`;

let taskId = '';
let mapPath = '';

const WINDOWS = [
    {
        name: 'Quick Add',
        open: 'window.openPisiQuickAddModal(), true',
        root: '.pisi-quick-add-overlay:not([hidden]) .pisi-quick-add-dialog',
        title: 'h2',
        primary: true
    },
    { name: 'task detail', open: () => `window.openPisiTaskDetail(${json(taskId)}), true`, root: '.pisi-task-detail-dialog', title: 'h2', primary: true },
    { name: 'command palette', open: 'window.openPisiCommandPalette(), true', root: '.pisi-command-palette', title: '' },
    {
        name: 'global search',
        open: `(() => { window.openPisiGlobalSearch(); const input = document.querySelector('.pisi-global-search-input'); input.value = 'Not'; input.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`,
        ready: "document.querySelectorAll('.pisi-global-search-result').length > 0",
        root: '.pisi-global-search-dialog',
        title: '.pisi-global-search-title'
    },
    {
        name: 'Settings',
        open: "window.openPisiCommandCenter('settings'), true",
        ready: "Boolean(document.querySelector('.pisi-command-center-body .pisi-primary-button'))",
        root: '.pisi-command-center-dialog',
        title: '.pisi-command-center-header > strong',
        primary: true
    },
    {
        name: 'Preferences',
        open: "window.openPisiCommandCenter('preferences'), true",
        ready: "Boolean(document.querySelector('#pisi-preference-latex-commands button'))",
        root: '.pisi-command-center-dialog',
        title: '.pisi-command-center-header > strong'
    },
    {
        name: 'Bases-lite',
        open: () =>
            `window.openPisiFileTab({ fullPath: ${json(mapPath)}, name: ${json(path.basename(mapPath))}, isFile: true }), setTimeout(() => window.openPisiBasesDialog(), 500), true`,
        ready: "document.querySelectorAll('.pisi-base-open').length > 0",
        root: '.pisi-bases-dialog',
        title: '.pisi-bases-dialog-header strong',
        primary: true
    },
    {
        name: 'history',
        open: 'void window.openPisiHistoryDialog(), true',
        ready: "Boolean(document.querySelector('.pisi-history-tab'))",
        root: '.pisi-portability-dialog',
        title: '.pisi-portability-dialog-header > strong'
    },
    {
        name: 'export',
        open: 'void window.openPisiExportDialog(), true',
        ready: "Boolean(document.querySelector('.pisi-portability-dialog-body button'))",
        root: '.pisi-portability-dialog',
        title: '.pisi-portability-dialog-header > strong'
    },
    {
        name: 'project merge',
        open: 'void window.startPisiProjectMerge(), true',
        ready: "Boolean(document.querySelector('.pisi-project-merge-verdict')?.textContent.trim())",
        root: '.pisi-project-merge-dialog',
        title: 'h2'
    },
    { name: 'sync pairing', open: 'void window.openPisiSyncPairingDialog(), true', root: '.pisi-sync-dialog', title: 'h2' }
];

async function openWindow(window) {
    await run(closeAll);
    await sleep(150);
    await run(typeof window.open === 'function' ? window.open() : window.open);
    await waitUntil(window.name + ' open', () => run(`Boolean(document.querySelector(${json(window.root)})?.getClientRects().length)`));
    if (window.ready) await waitUntil(window.name + ' ready', () => run(window.ready));
    await sleep(250);
}

async function choose(id) {
    await run("window.openPisiCommandCenter('preferences')");
    await waitUntil('appearance card ' + id, () => run(`Boolean(document.querySelector('.pisi-theme-option[data-theme="${id}"]'))`));
    await run(`document.querySelector('.pisi-theme-option[data-theme="${id}"]').click()`);
    await waitUntil('appearance ' + id, () => run(`document.querySelector('.pisi-theme-option[data-theme="${id}"]').getAttribute('aria-pressed') === 'true'`));
    await run(closeAll);
}

try {
    await generatePisiProjectFixture(projectPath, { notes: 6, perMap: 3, tasks: 4, taskModel: 2, relationships: false, today: getPisiTodayIsoDate() });
    await generatePisiProjectFixture(mergeSource, { notes: 2, perMap: 2, relationships: false });
    process.env.PISI_TEST_MERGE_SOURCE_DIR = mergeSource;
    mapPath = path.join(
        projectPath,
        (await fs.readdir(projectPath)).find((name) => name.endsWith('.map'))
    );
    app = await pisi.launch(projectPath);
    await app.cdp.request('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await waitUntil('tasks loaded', () => run('(window.getPisiTasks?.() || []).length > 0'));
    taskId = await run('window.getPisiTasks()[0].id');

    // Koyu keeps its windows (TV7), and no window scrolls sideways there either.
    for (const window of WINDOWS.slice(0, 2)) {
        await openWindow(window);
        const state = await measure(window.root, window.title);
        assert(state.border !== 'double' && !/EB Garamond/.test(state.titleFont), 'Koyu keeps its ' + window.name + ' frame', state);
        assert(state.overflow.length === 0, 'Under Koyu the ' + window.name + ' does not scroll sideways', state.overflow);
    }

    for (const appearance of ['tezhip', 'tezhip-night']) {
        await choose(appearance);
        for (const window of WINDOWS) {
            await openWindow(window);
            const state = await measure(window.root, window.title);
            const where = window.name + ' under ' + appearance;
            assert(state, where + ' is open');
            assert(state.border === 'double', where + ' has the gold double rule along its top', state.border);
            if (window.title) assert(/EB Garamond/.test(state.titleFont), where + ' has a Garamond title', state.titleFont);
            assert(state.offPalette.length === 0, where + ' uses only the theme colours', state.offPalette);
            assert(state.lowText.length === 0, where + ' text reaches 4.5:1', state.lowText);
            assert(state.lowEdges.length === 0, where + ' field edges reach 3:1', state.lowEdges);
            assert(state.overflow.length === 0, where + ' does not scroll sideways', state.overflow);
            if (window.primary) {
                assert(state.primaries.length > 0, where + ' shows a primary button');
                for (const button of state.primaries) {
                    assert(button.background === state.primary && button.color === state.onPrimary, where + ': the primary button is the ink pill', {
                        button,
                        state
                    });
                    assert(button.radius >= 14 && button.contrast >= 4.5, where + ': the primary button is a readable pill', button);
                }
            }
        }
    }

    // Preferences speaks Turkish: the editor command rows and their switches.
    await openWindow(WINDOWS.find((window) => window.name === 'Preferences'));
    const editorRows = await run(`(() => {
        const group = document.getElementById('pisi-editor-command-preferences');
        return {
            heading: group.querySelector('h3').textContent.trim(),
            latex: group.querySelector('#pisi-preference-latex-commands .pisi-preference-toggle-label').textContent.trim(),
            dots: group.querySelector('#pisi-preference-double-dot-commands .pisi-preference-toggle-label').textContent.trim(),
            switches: Array.from(group.querySelectorAll('.pisi-preference-toggle-button')).map((button) => button.textContent.trim())
        };
    })()`);
    assert(
        editorRows.heading === 'Editör komutları' &&
            editorRows.latex === 'LaTeX desteği' &&
            editorRows.dots === '.. komutları' &&
            editorRows.switches.every((text) => text === 'Etkin'),
        'Preferences shows the editor command rows in Turkish',
        editorRows
    );
    await run("document.querySelector('#pisi-preference-latex-commands button').click(), true");
    await waitUntil('LaTeX switch off', () => run("document.querySelector('#pisi-preference-latex-commands button').textContent.trim() === 'Kapalı'"));
    await run("document.querySelector('#pisi-preference-latex-commands button').click(), true");
    await run(closeAll);

    await assertIntegrityClean(app, 'Tezhip windows');
    console.log('Tezhip windows E2E passed: ' + WINDOWS.length + ' windows under Tezhip and Tezhip gece, Koyu unchanged.');
} finally {
    await pisi.stop();
    await fs.rm(tempRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
