import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { keepPagePromise } from './e2e-cdp.mjs';
import { createPisiAppearanceFingerprint } from './e2e-appearance-fingerprint.mjs';
import { createAppearanceMapChecks } from './e2e-appearance-map.mjs';

// A background or occluded test window must still run timers, animation frames and
// layout at full speed (Windows CI runners keep the window behind other desktops).
const PISI_E2E_CHROMIUM_FLAGS = [
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--disable-features=CalculateNativeWinOcclusion'
];

// Appearance end to end (docs/design-plan.md TD1, docs/theme-removal-plan.md TK1):
// only Tezhip is left. Preferences offers two appearances (Tezhip, Tezhip gece); a
// fresh device opens Tezhip, the skin is on the page before any script runs, an old
// Koyu or Açık choice opens its Tezhip side (dark → Tezhip gece, light → Tezhip).
// Tezhip sets the light theme and `data-pisi-skin`, its variables are applied and
// read (text, muted text and the accent on the paper), EB Garamond loads, the
// toolbar keeps the light icon set, and the choice survives a restart.
// The window frame (TD2): under Tezhip the title bar is paper with a gold double
// rule, shows the project name and a search box that opens the global search;
// the selected tab has a gold double rule, a diary day's tab is italic; the
// selected Explorer row is lapis with an almond; the right panel's selected tab
// is lapis; the task panel has a Garamond title with its open-task count; the
// calendar's today is lapis with a gold ring.
// The editor (TD3): under Tezhip the note heading (small caps label, the title in
// EB Garamond, a gold double rule with an almond) follows a rename and scrolls
// away with the text while the toolbar stays; headings are EB Garamond in the
// text color; links are lapis with a gold underline; the task checkbox is round;
// the toolbar has no boxes.
// Set PISI_APPEARANCE_SCREENSHOTS=<dir> to save one screenshot per appearance.

const require = createRequire(import.meta.url);
const electronPath = /** @type {string} */ (require('electron'));
const repoRoot = path.resolve(import.meta.dirname, '..');
const port = 9252;
const screenshotDir = process.env.PISI_APPEARANCE_SCREENSHOTS || '';
const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'pisi-electron-appearance-')));
const userDataPath = path.join(tempRoot, 'user-data');
const projectPath = path.join(tempRoot, 'project');

await fs.mkdir(userDataPath, { recursive: true });
await fs.mkdir(projectPath, { recursive: true });
await fs.writeFile(path.join(userDataPath, 'pisi-settings.json'), JSON.stringify({ lastProjectFolder: projectPath }, null, 2), 'utf8');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let child = null;
let logs = '';

function assert(condition, message, detail) {
    if (!condition) throw new Error(message + (detail === undefined ? '' : ': ' + JSON.stringify(detail)));
}

async function waitUntil(label, probe, timeoutMs = 15000) {
    const started = Date.now();
    let lastValue = null;
    while (Date.now() - started < timeoutMs) {
        if (child?.exitCode !== null || child?.signalCode != null) throw new Error('Electron exited while waiting for ' + label + '.\n' + logs);
        try {
            lastValue = await probe();
            if (lastValue) return lastValue;
        } catch (error) {
            lastValue = String(error?.message || error);
        }
        await sleep(120);
    }
    throw new Error('Timed out waiting for ' + label + '. Last value: ' + JSON.stringify(lastValue) + '\n' + logs);
}

class CdpClient {
    constructor(url) {
        this.socket = new WebSocket(url);
        this.nextId = 1;
        this.pending = new Map();
    }

    async open() {
        await new Promise((resolve, reject) => {
            this.socket.addEventListener('open', resolve, { once: true });
            this.socket.addEventListener('error', reject, { once: true });
        });
        this.socket.addEventListener('message', (event) => {
            const payload = JSON.parse(String(event.data));
            const pending = payload.id ? this.pending.get(payload.id) : null;
            if (!pending) return;
            this.pending.delete(payload.id);
            if (payload.error) pending.reject(new Error(payload.error.message));
            else pending.resolve(payload.result);
        });
    }

    request(method, params = {}) {
        const id = this.nextId++;
        return new Promise((resolve, reject) => {
            this.pending.set(id, { resolve, reject });
            this.socket.send(JSON.stringify({ id, method, params }));
        });
    }

    async evaluate(expression) {
        const response = await this.request('Runtime.evaluate', { expression: keepPagePromise(expression), awaitPromise: true, returnByValue: true });
        if (response.exceptionDetails) {
            throw new Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text || 'Renderer evaluation failed');
        }
        return response.result?.value;
    }

    close() {
        this.socket.close();
    }
}

async function launch() {
    const args = [
        '--remote-debugging-port=' + port,
        ...PISI_E2E_CHROMIUM_FLAGS,
        ...(process.platform === 'linux' ? ['--no-sandbox', '--disable-gpu'] : []),
        repoRoot
    ];
    child = spawn(electronPath, args, {
        cwd: repoRoot,
        env: { ...process.env, ELECTRON_ENABLE_LOGGING: '1', PISI_TEST_USER_DATA: userDataPath },
        stdio: ['ignore', 'pipe', 'pipe']
    });
    const collect = (chunk) => {
        const text = String(chunk || '');
        logs += text;
        process.stdout.write(text);
    };
    child.stdout?.on('data', collect);
    child.stderr?.on('data', collect);
    const page = await waitUntil('Electron DevTools page', async () => {
        const response = await fetch('http://127.0.0.1:' + port + '/json/list');
        const pages = response.ok ? await response.json() : [];
        return pages.find((item) => item.type === 'page' && String(item.url || '').startsWith('file:')) || null;
    });
    const cdp = new CdpClient(page.webSocketDebuggerUrl);
    await cdp.open();
    await cdp.request('Runtime.enable');
    await waitUntil('project restored', () =>
        cdp.evaluate("document.readyState === 'complete' && window.currentProjectFolder === " + JSON.stringify(projectPath))
    );
    return cdp;
}

// Closes the app the way the user does, so Chromium writes localStorage to disk
// (a killed process on Windows loses it); SIGTERM only if it is still running
// (macOS keeps the app alive after the last window closes).
async function stop(cdp) {
    if (child && child.exitCode === null && child.signalCode === null && cdp) {
        await cdp.evaluate('window.electronWindow.close(); true').catch(() => {});
        const deadline = Date.now() + 10000;
        while (child.exitCode === null && child.signalCode === null && Date.now() < deadline) await sleep(100);
    }
    cdp?.close();
    if (child && child.exitCode === null && child.signalCode === null) {
        child.kill('SIGTERM');
        const deadline = Date.now() + 8000;
        while (child.exitCode === null && child.signalCode === null && Date.now() < deadline) await sleep(100);
        if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    }
}

// The appearance as the document shows it, and the cards of Preferences → Appearance.
const STATE = `(() => {
    const root = document.documentElement;
    const style = getComputedStyle(root);
    const variable = (name) => style.getPropertyValue(name).trim();
    return {
        theme: root.dataset.pisiTheme || '',
        skin: root.dataset.pisiSkin || '',
        lightHelper: window.isPisiLightTheme(),
        bg: variable('--pisi-theme-bg'),
        surface: variable('--pisi-theme-surface'),
        text: variable('--pisi-theme-text'),
        muted: variable('--pisi-theme-muted'),
        accent: variable('--pisi-theme-accent'),
        ornament: variable('--pisi-theme-ornament'),
        panel: variable('--panel-bg'),
        accentAlias: variable('--accent-color'),
        display: variable('--pisi-font-display'),
        bodyBackground: getComputedStyle(document.body).backgroundColor,
        storedTheme: localStorage.getItem('pisi.theme.v1')
    };
})()`;

// The window frame as drawn (TD2): colors are compared as computed rgb() values.
const FRAME = `(() => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const rgb = (value) => {
        canvas.clearRect(0, 0, 1, 1);
        canvas.fillStyle = '#000';
        canvas.fillStyle = value;
        canvas.fillRect(0, 0, 1, 1);
        const [r, g, b] = canvas.getImageData(0, 0, 1, 1).data;
        return 'rgb(' + r + ', ' + g + ', ' + b + ')';
    };
    const style = (selector, pseudo) => {
        const element = document.querySelector(selector);
        return element ? getComputedStyle(element, pseudo) : null;
    };
    const variable = (name) => rgb(getComputedStyle(document.documentElement).getPropertyValue(name).trim());
    const frame = style('#window-frame');
    const search = style('#pisi-title-search');
    const project = document.getElementById('pisi-title-project');
    const activeTab = style('.center-tab.active', '::after');
    const diaryTitle = style('.center-tab[data-pisi-tab-kind="diary"] .center-tab-title');
    const row = style('.tree-row.selected');
    const almond = style('.tree-row.selected', '::before');
    const rightTab = style('#right-panel-tabs .right-panel-tab.active');
    const heading = style('.pisi-task-panel-heading');
    const today = style('.pisi-calendar-day.today');
    return {
        vars: {
            bg: variable('--pisi-theme-bg'),
            accent: variable('--pisi-theme-accent'),
            fill: variable('--pisi-theme-accent-fill'),
            onAccent: variable('--pisi-theme-on-accent'),
            ornament: variable('--pisi-theme-ornament'),
            surfaceAlt: variable('--pisi-theme-surface-alt')
        },
        frameBackground: frame.backgroundColor,
        frameRule: frame.borderBottomStyle + ' ' + frame.borderBottomColor,
        searchDisplay: search?.display || '',
        projectDisplay: project ? getComputedStyle(project).display : '',
        projectText: project?.textContent || '',
        activeTabRule: activeTab ? activeTab.content + ' ' + activeTab.borderTopColor + ' ' + activeTab.borderBottomColor : '',
        diaryTitleStyle: diaryTitle?.fontStyle || '',
        rowColor: row?.color || '',
        almond: almond ? almond.content + ' ' + almond.backgroundColor : '',
        rightTabColor: rightTab?.color || '',
        headingDisplay: heading?.display || '',
        headingFont: style('.pisi-task-panel-title')?.fontFamily || '',
        headingCount: document.querySelector('.pisi-task-panel-count')?.textContent || '',
        todayBackground: today?.backgroundColor || '',
        todayColor: today?.color || '',
        todayRing: today?.boxShadow || ''
    };
})()`;

async function assertTezhipFrame(cdp, label) {
    const frame = await waitUntil(`${label} frame`, async () => {
        const value = await cdp.evaluate(FRAME);
        // Colors with a transition (tabs, rows) are read once they have settled on the new appearance.
        const settled = value.rightTabColor === value.vars.accent && value.rowColor === value.vars.accent && value.todayBackground === value.vars.fill;
        return value.headingDisplay === 'flex' && settled ? value : null;
    });
    const { vars } = frame;
    assert(frame.frameBackground === vars.bg && frame.frameRule === 'double ' + vars.ornament, `${label}: paper title bar with a gold double rule`, frame);
    assert(frame.searchDisplay === 'flex', `${label}: the search box is in the title bar`, frame);
    assert(frame.projectDisplay !== 'none' && frame.projectText === path.basename(projectPath), `${label}: the project name follows "Pisi"`, frame);
    assert(frame.activeTabRule === `"" ${vars.ornament} ${vars.ornament}`, `${label}: a gold double rule under the selected tab`, frame);
    assert(frame.rowColor === vars.accent && frame.almond === `"" ${vars.accent}`, `${label}: the selected Explorer row is lapis with an almond`, frame);
    assert(frame.rightTabColor === vars.accent, `${label}: the selected right panel tab is lapis`, frame);
    assert(frame.headingFont.includes('EB Garamond') && /^\d+ açık$/.test(frame.headingCount), `${label}: the task panel title and its count`, frame);
    assert(
        frame.todayBackground === vars.fill && frame.todayColor === vars.onAccent && frame.todayRing.includes(vars.ornament),
        `${label}: today is lapis with a gold ring`,
        frame
    );
    for (const [name, foreground, background] of [
        ['today', vars.onAccent, vars.fill],
        ['selected row', vars.accent, vars.surfaceAlt]
    ]) {
        const ratio = await contrast(cdp, foreground, background);
        assert(ratio >= 4.5, `${label}: ${name} reads (${ratio}:1)`, frame);
    }
    return frame;
}

// The editor as drawn (TD3). A sample of headings, links and task checkboxes is put in the open
// note's editor for the reading and taken out again (nothing is saved).
const EDITOR_SAMPLE = `<h1 class="pisi-editor-block" data-pisi-block-type="heading1" data-pisi-e2e-sample>Gündem</h1>
<div class="pisi-editor-block" data-pisi-e2e-sample>Bkz. <a class="pisi-wiki-link" data-pisi-node-id="node_e2e" data-pisi-node-title="Plan" contenteditable="false">Plan</a> ve <a href="https://example.com/">rapor</a></div>
<div class="pisi-editor-block" data-pisi-e2e-sample><span class="pisi-task-check" role="checkbox" aria-checked="false">☐</span> <span class="pisi-task-check" role="checkbox" aria-checked="true">☑</span></div>`;

const EDITOR = `(() => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const rgb = (value) => {
        canvas.clearRect(0, 0, 1, 1);
        canvas.fillStyle = '#000';
        canvas.fillStyle = value;
        canvas.fillRect(0, 0, 1, 1);
        const [r, g, b] = canvas.getImageData(0, 0, 1, 1).data;
        return 'rgb(' + r + ', ' + g + ', ' + b + ')';
    };
    const variable = (name) => rgb(getComputedStyle(document.documentElement).getPropertyValue(name).trim());
    const content = document.getElementById('center-node-editor-content');
    if (!content.querySelector('[data-pisi-e2e-sample]')) content.insertAdjacentHTML('beforeend', ${JSON.stringify(EDITOR_SAMPLE)});
    const style = (selector, pseudo) => {
        const element = document.querySelector(selector);
        return element ? getComputedStyle(element, pseudo) : null;
    };
    const heading = document.getElementById('center-node-editor-heading');
    const rule = style('.pisi-note-heading-rule');
    const h1 = style('#center-node-editor-content h1[data-pisi-e2e-sample]');
    const wiki = style('#center-node-editor-content a.pisi-wiki-link[data-pisi-node-id="node_e2e"]');
    const web = style('#center-node-editor-content a[href="https://example.com/"]');
    const checks = Array.from(content.querySelectorAll('[data-pisi-e2e-sample] .pisi-task-check')).map((box) => getComputedStyle(box));
    const button = style('.pisi-editor-toolbar .pisi-ribbon-btn:not(.active)');
    return {
        vars: {
            text: variable('--pisi-theme-text'),
            accent: variable('--pisi-theme-accent'),
            fill: variable('--pisi-theme-accent-fill'),
            ornament: variable('--pisi-theme-ornament')
        },
        headingDisplay: heading ? getComputedStyle(heading).display : '',
        label: heading?.querySelector('.pisi-note-heading-label')?.textContent || '',
        title: heading?.querySelector('.pisi-note-heading-title')?.textContent || '',
        titleFont: style('.pisi-note-heading-title')?.fontFamily || '',
        tabTitle: document.querySelector('.center-tab.active .center-tab-title')?.textContent || '',
        rule: rule ? rule.backgroundImage : '',
        h1Font: h1?.fontFamily || '',
        h1Color: h1?.color || '',
        wiki: wiki ? [wiki.color, wiki.textDecorationLine, wiki.textDecorationColor, wiki.backgroundColor].join(' | ') : '',
        web: web ? [web.color, web.textDecorationLine, web.textDecorationColor].join(' | ') : '',
        checks: checks.map((box) => [box.borderTopLeftRadius, box.width, box.backgroundColor].join(' ')),
        buttonBox: button ? button.borderTopColor + ' ' + button.backgroundImage : '',
        editorOverflow: style('#center-node-editor')?.overflowY || ''
    };
})()`;

const removeEditorSample = (cdp) =>
    cdp.evaluate("document.querySelectorAll('#center-node-editor-content [data-pisi-e2e-sample]').forEach((block) => block.remove()); true");

async function assertTezhipEditor(cdp, label) {
    const editor = await waitUntil(`${label} editor`, async () => {
        const value = await cdp.evaluate(EDITOR);
        return value.headingDisplay === 'block' && value.wiki.startsWith(value.vars.accent) ? value : null;
    });
    await removeEditorSample(cdp);
    const { vars } = editor;
    assert(
        editor.label === 'Not' && editor.title === editor.tabTitle && editor.titleFont.includes('EB Garamond'),
        `${label}: the note heading shows the title`,
        editor
    );
    assert(editor.rule.includes(vars.ornament) && editor.rule.includes(vars.fill), `${label}: a gold double rule with a lapis almond`, editor);
    assert(editor.h1Font.includes('EB Garamond') && editor.h1Color === vars.text, `${label}: headings in EB Garamond and the text color`, editor);
    assert(editor.wiki === `${vars.accent} | underline | ${vars.ornament} | rgba(0, 0, 0, 0)`, `${label}: a note link is lapis with a gold underline`, editor);
    assert(editor.web === `${vars.accent} | underline | ${vars.ornament}`, `${label}: a web link is lapis with a gold underline`, editor);
    assert(
        editor.checks.length === 2 && editor.checks[0] === '50% 18px rgba(0, 0, 0, 0)' && editor.checks[1] === `50% 18px ${vars.fill}`,
        `${label}: the task checkbox is round, checked is lapis`,
        editor
    );
    assert(editor.buttonBox === 'rgba(0, 0, 0, 0) none', `${label}: toolbar buttons have no box`, editor);
    const ratio = await contrast(cdp, vars.accent, await cdp.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--pisi-theme-bg').trim()"));
    assert(ratio >= 4.5, `${label}: links read on the paper (${ratio}:1)`, editor);
    return editor;
}

// Under Tezhip the editor scrolls as a whole: the heading leaves with the text, the toolbar stays on top.
async function assertTezhipEditorScroll(cdp) {
    const result = await cdp.evaluate(`(async () => {
        const wrapper = document.getElementById('center-node-editor');
        const content = document.getElementById('center-node-editor-content');
        const toolbar = wrapper.querySelector('.pisi-editor-toolbar');
        const heading = document.getElementById('center-node-editor-heading');
        for (let index = 0; index < 80; index += 1) content.insertAdjacentHTML('beforeend', '<div class="pisi-editor-block" data-pisi-e2e-sample>Satır ' + index + '</div>');
        const before = { heading: heading.getBoundingClientRect().top, toolbar: toolbar.getBoundingClientRect().top };
        wrapper.scrollTop = 300;
        await new Promise((resolve) => requestAnimationFrame(resolve));
        const after = { heading: heading.getBoundingClientRect().top, toolbar: toolbar.getBoundingClientRect().top, scrollTop: wrapper.scrollTop, inner: content.scrollTop };
        wrapper.scrollTop = 0;
        return { before, after };
    })()`);
    await removeEditorSample(cdp);
    assert(
        result.after.scrollTop === 300 && result.after.inner === 0 && Math.round(result.before.heading - result.after.heading) === 300,
        'Tezhip: the heading scrolls away with the text',
        result
    );
    assert(result.after.toolbar === result.before.toolbar, 'Tezhip: the toolbar stays on top', result);
}

// Renaming the note on its tab renames the heading too.
async function renameNoteOnTab(cdp, title) {
    await cdp.evaluate(
        `document.querySelector('.center-tab.active .center-tab-title').dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }))`
    );
    await waitUntil('the tab rename field', () => cdp.evaluate("Boolean(document.querySelector('.center-tab.active input'))"));
    await cdp.evaluate(`(() => {
        const input = document.querySelector('.center-tab.active input');
        input.value = ${JSON.stringify(title)};
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    })()`);
    await waitUntil('the renamed heading', () =>
        cdp.evaluate(`document.querySelector('#center-node-editor-heading .pisi-note-heading-title')?.textContent === ${JSON.stringify(title)}`)
    );
}

// Clicking today in the right panel's calendar opens (and creates) the day's diary in a tab.
async function openTodayDiary(cdp) {
    await cdp.evaluate("document.querySelector('.pisi-calendar-day.today')?.click()");
    await waitUntil('the diary tab', () => cdp.evaluate(`Boolean(document.querySelector('.center-tab[data-pisi-tab-kind="diary"]'))`));
}

async function openPreferences(cdp) {
    await cdp.evaluate("window.openPisiCommandCenter('preferences')");
    return waitUntil('appearance cards', () =>
        cdp.evaluate(`(() => {
            const cards = Array.from(document.querySelectorAll('.pisi-theme-option'));
            if (cards.length < 2) return null;
            return cards.map((card) => ({
                id: card.dataset.theme,
                pressed: card.getAttribute('aria-pressed'),
                title: card.querySelector('strong')?.textContent || '',
                description: card.querySelector('.pisi-theme-option-copy > span')?.textContent || '',
                preview: card.querySelector('.pisi-theme-preview')?.className || ''
            }));
        })()`)
    );
}

/** Writes (or removes, for null) the stored appearance keys and reloads the window. */
async function reloadWithStorage(cdp, stored) {
    await cdp.evaluate(`(() => {
        for (const [key, value] of Object.entries(${JSON.stringify(stored)})) {
            if (value === null) localStorage.removeItem(key);
            else localStorage.setItem(key, value);
        }
        window.__pisiE2EOldPage = true;
        return true;
    })()`);
    await cdp.request('Page.reload', { ignoreCache: true });
    await waitUntil('the reloaded page with the project', () =>
        cdp.evaluate(`document.readyState === 'complete' && !window.__pisiE2EOldPage && window.currentProjectFolder === ${JSON.stringify(projectPath)}`)
    );
}

async function choose(cdp, id) {
    const cards = await openPreferences(cdp);
    await cdp.evaluate(`document.querySelector('.pisi-theme-option[data-theme="${id}"]').click()`);
    const pressed = await cdp.evaluate(`document.querySelector('.pisi-theme-option[data-theme="${id}"]').getAttribute('aria-pressed')`);
    assert(pressed === 'true', `the ${id} card is pressed after the click`, pressed);
    if (screenshotDir) await screenshot(cdp, `preferences-${id}`);
    await cdp.evaluate('window.closePisiCommandCenter()');
    return cards;
}

async function screenshot(cdp, name) {
    await sleep(250);
    const shot = await cdp.request('Page.captureScreenshot', { format: 'png' });
    await fs.mkdir(screenshotDir, { recursive: true });
    await fs.writeFile(path.join(screenshotDir, name + '.png'), Buffer.from(shot.data, 'base64'));
}

// WCAG contrast of two CSS colors, measured in the page.
const contrast = (cdp, a, b) =>
    cdp.evaluate(`(() => {
        const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        const rgb = (value) => {
            canvas.clearRect(0, 0, 1, 1);
            canvas.fillStyle = value;
            canvas.fillRect(0, 0, 1, 1);
            return Array.from(canvas.getImageData(0, 0, 1, 1).data.slice(0, 3));
        };
        const lum = (color) => {
            const [r, g, b] = color.map((c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const x = lum(rgb(${JSON.stringify(a)})), y = lum(rgb(${JSON.stringify(b)}));
        return Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 100) / 100;
    })()`);

async function assertReadable(cdp, state, label) {
    for (const [name, color, minimum] of [
        ['text', state.text, 7],
        ['muted text', state.muted, 4.5],
        ['accent', state.accent, 4.5]
    ]) {
        const ratio = await contrast(cdp, color, state.bg);
        assert(ratio >= minimum, `${label}: ${name} reads on the paper (${ratio}:1, needs ${minimum}:1)`, state);
    }
}

// A note is open so the editor toolbar (and its icon set) is on screen.
async function openNote(cdp) {
    await cdp.evaluate("(localStorage.setItem('pisi.tutorial.v1.completed', '1'), window.finishPisiTutorial?.(true))");
    const hasNote = await cdp.evaluate("Boolean(document.querySelector('.tree-node[data-path$=\\'.node\\']'))");
    if (!hasNote) await cdp.evaluate("document.getElementById('add-node-btn').click()");
    const nodePath = await waitUntil('new note in the tree', () =>
        cdp.evaluate("document.querySelector('.tree-node[data-path$=\\'.node\\']')?.dataset.path || ''")
    );
    await cdp.evaluate(`(() => {
        const node = Array.from(document.querySelectorAll('.tree-node[data-path]')).find((candidate) => candidate.dataset.path === ${JSON.stringify(nodePath)});
        node?.querySelector(':scope > .tree-row')?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, detail: 1 }));
    })()`);
    await waitUntil('note editor with its toolbar', () =>
        cdp.evaluate("document.getElementById('center-node-editor')?.hidden === false && document.querySelectorAll('[data-pisi-toolbar-icon]').length > 0")
    );
}

const toolbarIconSources = (cdp) => cdp.evaluate("Array.from(document.querySelectorAll('[data-pisi-toolbar-icon]')).map((icon) => icon.getAttribute('src'))");

let cdp = null;
const map = createAppearanceMapChecks({ cdp: () => cdp, projectPath, assert, waitUntil, sleep });
const fingerprint = createPisiAppearanceFingerprint((expression) => cdp.evaluate(expression), 'appearance');
try {
    cdp = await launch();
    await cdp.request('Page.enable');
    await openNote(cdp);
    await map.create();

    // 1. A fresh device: Tezhip (light theme + skin); Preferences lists the two appearances.
    const fresh = await cdp.evaluate(STATE);
    assert(fresh.storedTheme === null, 'a fresh device has no stored appearance', fresh);
    const cards = await openPreferences(cdp);
    assert(JSON.stringify(cards.map((card) => card.id)) === JSON.stringify(['tezhip', 'tezhip-night']), 'two appearance cards', cards);
    assert(cards[0].pressed === 'true' && cards[1].pressed === 'false', 'Tezhip is the pressed card', cards);
    assert(cards[0].title === 'Tezhip' && cards[1].title === 'Tezhip gece', 'Tezhip titles', cards);
    assert(
        cards.every((card) => card.description && !/Geliştiriliyor/.test(card.description)),
        'the Tezhip cards no longer say they are in progress (TD9)',
        cards
    );
    assert(cards[0].preview.includes('tezhip') && cards[1].preview.includes('tezhip-night'), 'Tezhip previews', cards);
    if (screenshotDir) await screenshot(cdp, 'preferences-tezhip');
    await cdp.evaluate('window.closePisiCommandCenter()');

    // Tezhip: light theme + skin, the §3.2 paper values, readable pairs, the light icon set.
    const tezhip = fresh;
    assert(tezhip.theme === 'light' && tezhip.skin === 'tezhip' && tezhip.lightHelper, 'Tezhip is the light theme with the skin', tezhip);
    assert(tezhip.bg === '#f6f2e9' && tezhip.surface === '#fbf8f1' && tezhip.text === '#1e1a16', 'Tezhip paper, surface and ink', tezhip);
    assert(tezhip.accent === '#1f3d7a' && tezhip.accentAlias === '#1f3d7a' && tezhip.ornament === '#b8902f', 'lapis accent and gold ornament', tezhip);
    assert(tezhip.panel === '#fbf8f1', 'the legacy aliases follow', tezhip);
    assert(tezhip.bodyBackground === 'rgb(246, 242, 233)', 'the window is drawn on the paper', tezhip);
    await assertReadable(cdp, tezhip, 'Tezhip');
    const icons = await toolbarIconSources(cdp);
    assert(icons.length > 0 && icons.every((src) => src.includes('/light/')), 'Tezhip uses the light toolbar icons', icons);
    const font = await cdp.evaluate(`(async () => {
        await Promise.all([document.fonts.load('500 20px "EB Garamond"', 'Günlük'), document.fonts.load('600 20px "EB Garamond"', 'Şubat')]);
        return document.fonts.check('500 20px "EB Garamond"', 'Günlük') && document.fonts.check('600 20px "EB Garamond"', 'Şubat');
    })()`);
    assert(font === true, 'EB Garamond 500 and 600 load (latin and latin-ext)');
    assert(tezhip.display.includes('EB Garamond'), 'the display font variable is set', tezhip);

    // The window frame under Tezhip; a diary day's tab is italic, the note is selected again.
    await openTodayDiary(cdp);
    const diaryTab = await cdp.evaluate(FRAME);
    assert(diaryTab.diaryTitleStyle === 'italic', "a diary day's tab is italic", diaryTab);
    await cdp.evaluate(`document.querySelector('.center-tab[data-pisi-tab-kind="node"]').click()`);
    await waitUntil('the note tab again', () => cdp.evaluate(`Boolean(document.querySelector('.center-tab.active[data-pisi-tab-kind="node"]'))`));
    await assertTezhipFrame(cdp, 'Tezhip');
    await cdp.evaluate("document.getElementById('pisi-title-search').click()");
    await waitUntil('the global search from the title bar', () =>
        cdp.evaluate(
            "document.getElementById('pisi-global-search-overlay')?.hidden === false && document.activeElement?.closest('#pisi-global-search-overlay') !== null"
        )
    );
    await cdp.evaluate('window.closePisiGlobalSearch()');
    await assertTezhipEditor(cdp, 'Tezhip');
    await assertTezhipEditorScroll(cdp);
    await renameNoteOnTab(cdp, 'Toplantı Notları');
    await map.assertTezhipMap('Tezhip');
    await fingerprint.capture('window under tezhip');
    if (screenshotDir) await screenshot(cdp, 'app-tezhip');

    // 2. Tezhip gece: dark theme + skin, the night values, readable pairs.
    await choose(cdp, 'tezhip-night');
    const night = await cdp.evaluate(STATE);
    assert(night.theme === 'dark' && night.skin === 'tezhip' && night.lightHelper === false, 'Tezhip gece is the dark theme with the skin', night);
    assert(night.bg === '#16130f' && night.text === '#efe6d6' && night.accent === '#8fa9dc' && night.ornament === '#c9a04a', 'night values', night);
    assert(night.storedTheme === 'dark', 'the choice is stored on the device', night);
    await assertReadable(cdp, night, 'Tezhip gece');
    await assertTezhipFrame(cdp, 'Tezhip gece');
    await assertTezhipEditor(cdp, 'Tezhip gece');
    await map.assertTezhipMap('Tezhip gece');
    await fingerprint.capture('window under tezhip-night');
    const darkIcons = await toolbarIconSources(cdp);
    assert(darkIcons.length > 0 && darkIcons.every((src) => !src.includes('/light/')), 'Tezhip gece uses the dark toolbar icons', darkIcons);
    if (screenshotDir) await screenshot(cdp, 'app-tezhip-night');

    // 3. The choice survives a restart.
    await stop(cdp);
    cdp = await launch();
    await cdp.request('Page.enable');
    await waitUntil('note in the tree after the restart', () => cdp.evaluate("Boolean(document.querySelector('.tree-node[data-path$=\\'.node\\']'))"));
    await openNote(cdp);
    const restarted = await cdp.evaluate(STATE);
    assert(restarted.theme === 'dark' && restarted.skin === 'tezhip' && restarted.bg === '#16130f', 'Tezhip gece is back after a restart', restarted);
    const restartedCards = await openPreferences(cdp);
    assert(restartedCards.find((card) => card.pressed === 'true')?.id === 'tezhip-night', 'the Tezhip gece card is pressed after a restart', restartedCards);
    await cdp.evaluate('window.closePisiCommandCenter()');

    // 4. An old Koyu or Açık choice (or an unknown one) opens its Tezhip side, the skin is there before any script (R2, R4).
    await cdp.request('Page.addScriptToEvaluateOnNewDocument', {
        source: `document.addEventListener('readystatechange', () => {
            if (document.readyState !== 'interactive' || window.__pisiE2EBeforeScripts) return;
            window.__pisiE2EBeforeScripts = { skin: document.documentElement.dataset.pisiSkin || '', theme: document.documentElement.dataset.pisiTheme || '' };
        });`
    });
    for (const [stored, appearance, theme] of [
        [{ 'pisi.theme.v1': 'light', 'pisi.skin.v1': null }, 'tezhip', 'light'],
        [{ 'pisi.theme.v1': 'dark', 'pisi.skin.v1': null }, 'tezhip-night', 'dark'],
        [{ 'pisi.theme.v1': 'mor', 'pisi.skin.v1': 'gotik' }, 'tezhip', 'light'],
        [{ 'pisi.theme.v1': null, 'pisi.skin.v1': null }, 'tezhip', 'light']
    ]) {
        await reloadWithStorage(cdp, stored);
        const reopened = await cdp.evaluate(`({ ...${STATE}, beforeScripts: window.__pisiE2EBeforeScripts })`);
        assert(reopened.beforeScripts?.skin === 'tezhip', 'the skin is on the page before any script runs', reopened);
        assert(reopened.theme === theme && reopened.skin === 'tezhip', `an old stored choice opens ${appearance}: ${JSON.stringify(stored)}`, reopened);
        const paper = theme === 'dark' ? '#16130f' : '#f6f2e9';
        assert(reopened.bg === paper, `${appearance} has its paper after the reload`, reopened);
        const reopenedCards = await openPreferences(cdp);
        assert(
            reopenedCards.length === 2 && reopenedCards.find((card) => card.pressed === 'true')?.id === appearance,
            `the ${appearance} card is pressed`,
            reopenedCards
        );
        await cdp.evaluate('window.closePisiCommandCenter()');
    }

    await fingerprint.save();
    console.log(
        '[E2E] Appearance passed: two cards, a fresh device opens Tezhip (the light theme with the skin and its variables: readable, EB Garamond, light icons), Tezhip gece is dark with the skin and survives a restart, old Koyu/Açık/unknown choices open their Tezhip side with the skin before any script, the Tezhip window frame (title bar, search, tabs, Explorer, right panel, task heading, calendar), the Tezhip editor (note heading, headings, links, task checkbox, toolbar, scrolling), the Tezhip map (paper, cards, hub ring, almond, solid/dashed/dotted lines, key, zoom level, export).'
    );
} finally {
    await stop(cdp);
    await fs.rm(tempRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
