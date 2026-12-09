import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { keepPagePromise } from './e2e-cdp.mjs';

// A background or occluded test window must still run timers, animation frames and
// layout at full speed (Windows CI runners keep the window behind other desktops).
const PISI_E2E_CHROMIUM_FLAGS = [
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--disable-features=CalculateNativeWinOcclusion'
];

// Appearance end to end (docs/design-plan.md TD1, §1.4): Preferences offers four
// appearances (Koyu, Açık, Tezhip, Tezhip gece); Tezhip sets the light theme and
// `data-pisi-skin`, its variables are applied and read (text, muted text and the
// accent on the paper), EB Garamond loads, the toolbar keeps the light icon set,
// the choice survives a restart, and going back to Koyu or Açık removes the skin.
// The window frame (TD2): under Tezhip the title bar is paper with a gold double
// rule, shows the project name and a search box that opens the global search;
// the selected tab has a gold double rule, a diary day's tab is italic; the
// selected Explorer row is lapis with an almond; the right panel's selected tab
// is lapis; the task panel has a Garamond title with its open-task count; the
// calendar's today is lapis with a gold ring. Under Koyu and Açık none of it shows.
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
        if (child?.exitCode !== null) throw new Error('Electron exited while waiting for ' + label + '.\n' + logs);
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
    if (child && child.exitCode === null && cdp) {
        await cdp.evaluate('window.electronWindow.close(); true').catch(() => {});
        const deadline = Date.now() + 10000;
        while (child.exitCode === null && Date.now() < deadline) await sleep(100);
    }
    cdp?.close();
    if (child && child.exitCode === null) {
        child.kill('SIGTERM');
        const deadline = Date.now() + 8000;
        while (child.exitCode === null && Date.now() < deadline) await sleep(100);
        if (child.exitCode === null) child.kill('SIGKILL');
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
        storedTheme: localStorage.getItem('pisi.theme.v1'),
        storedSkin: localStorage.getItem('pisi.skin.v1')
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

// Under Koyu and Açık the Tezhip-only parts of the frame are not drawn (TV7).
async function assertNoTezhipFrame(cdp, label) {
    const frame = await cdp.evaluate(FRAME);
    assert(frame.searchDisplay === 'none' && frame.projectDisplay === 'none', `${label}: no title search box and no project name`, frame);
    assert(frame.headingDisplay === 'none', `${label}: no task panel heading`, frame);
    assert(frame.activeTabRule === '' || frame.activeTabRule.startsWith('none'), `${label}: no gold rule under the tab`, frame);
}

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
            if (cards.length < 4) return null;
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
try {
    cdp = await launch();
    await cdp.request('Page.enable');
    await openNote(cdp);

    // 1. A fresh device: dark, no skin; Preferences lists the four appearances in order.
    const fresh = await cdp.evaluate(STATE);
    assert(fresh.theme === 'dark' && fresh.skin === '' && fresh.lightHelper === false, 'a fresh device starts dark without a skin', fresh);
    const darkBackground = fresh.bodyBackground;
    const cards = await openPreferences(cdp);
    assert(JSON.stringify(cards.map((card) => card.id)) === JSON.stringify(['dark', 'light', 'tezhip', 'tezhip-night']), 'four appearance cards', cards);
    assert(cards[0].pressed === 'true' && cards.slice(1).every((card) => card.pressed === 'false'), 'Koyu is the pressed card', cards);
    assert(cards[2].title === 'Tezhip' && cards[3].title === 'Tezhip gece', 'Tezhip titles', cards);
    assert(
        cards.slice(2).every((card) => /Geliştiriliyor/.test(card.description)),
        'the Tezhip cards say they are in progress',
        cards
    );
    assert(cards[2].preview.includes('tezhip') && cards[3].preview.includes('tezhip-night'), 'Tezhip previews', cards);
    if (screenshotDir) await screenshot(cdp, 'preferences-dark');
    await cdp.evaluate('window.closePisiCommandCenter()');
    await assertNoTezhipFrame(cdp, 'Koyu');
    if (screenshotDir) await screenshot(cdp, 'app-dark');

    // 2. Açık: the light theme as before, no skin.
    await choose(cdp, 'light');
    const light = await cdp.evaluate(STATE);
    assert(light.theme === 'light' && light.skin === '' && light.lightHelper, 'Açık is the light theme without a skin', light);
    assert(light.bg === '#e7e9ec' && light.accent === '#f39c12', 'the light theme keeps its palette (TV7)', light);
    await assertNoTezhipFrame(cdp, 'Açık');
    if (screenshotDir) await screenshot(cdp, 'app-light');

    // 3. Tezhip: light theme + skin, the §3.2 paper values, readable pairs, the light icon set.
    await choose(cdp, 'tezhip');
    const tezhip = await cdp.evaluate(STATE);
    assert(tezhip.theme === 'light' && tezhip.skin === 'tezhip' && tezhip.lightHelper, 'Tezhip is the light theme with the skin', tezhip);
    assert(tezhip.bg === '#f6f2e9' && tezhip.surface === '#fbf8f1' && tezhip.text === '#1e1a16', 'Tezhip paper, surface and ink', tezhip);
    assert(tezhip.accent === '#1f3d7a' && tezhip.accentAlias === '#1f3d7a' && tezhip.ornament === '#b8902f', 'lapis accent and gold ornament', tezhip);
    assert(tezhip.panel === '#fbf8f1', 'the legacy aliases follow', tezhip);
    assert(tezhip.bodyBackground === 'rgb(246, 242, 233)', 'the window is drawn on the paper', tezhip);
    assert(tezhip.storedTheme === 'light' && tezhip.storedSkin === 'tezhip', 'the choice is stored on the device', tezhip);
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
    if (screenshotDir) await screenshot(cdp, 'app-tezhip');

    // 4. The choice survives a restart.
    await stop(cdp);
    cdp = await launch();
    await cdp.request('Page.enable');
    await waitUntil('note in the tree after the restart', () => cdp.evaluate("Boolean(document.querySelector('.tree-node[data-path$=\\'.node\\']'))"));
    await openNote(cdp);
    const restarted = await cdp.evaluate(STATE);
    assert(restarted.theme === 'light' && restarted.skin === 'tezhip' && restarted.bg === '#f6f2e9', 'Tezhip is back after a restart', restarted);
    const restartedCards = await openPreferences(cdp);
    assert(restartedCards.find((card) => card.pressed === 'true')?.id === 'tezhip', 'the Tezhip card is pressed after a restart', restartedCards);
    await cdp.evaluate('window.closePisiCommandCenter()');

    // 5. Tezhip gece: dark theme + skin, the night values, readable pairs.
    await choose(cdp, 'tezhip-night');
    const night = await cdp.evaluate(STATE);
    assert(night.theme === 'dark' && night.skin === 'tezhip' && night.lightHelper === false, 'Tezhip gece is the dark theme with the skin', night);
    assert(night.bg === '#16130f' && night.text === '#efe6d6' && night.accent === '#8fa9dc' && night.ornament === '#c9a04a', 'night values', night);
    await assertReadable(cdp, night, 'Tezhip gece');
    await assertTezhipFrame(cdp, 'Tezhip gece');
    const darkIcons = await toolbarIconSources(cdp);
    assert(darkIcons.length > 0 && darkIcons.every((src) => !src.includes('/light/')), 'Tezhip gece uses the dark toolbar icons', darkIcons);
    if (screenshotDir) await screenshot(cdp, 'app-tezhip-night');

    // 6. Back to Koyu: the skin is gone and the dark theme is drawn as before (TV7).
    await choose(cdp, 'dark');
    const back = await cdp.evaluate(STATE);
    assert(back.theme === 'dark' && back.skin === '' && back.storedSkin === null, 'Koyu removes the skin', back);
    assert(back.bodyBackground === darkBackground && back.bg === fresh.bg && back.accent === fresh.accent, 'the dark theme is unchanged', { back, fresh });
    await assertNoTezhipFrame(cdp, 'Koyu again');

    console.log(
        '[E2E] Appearance passed: four cards, Tezhip applies the light theme with the skin and its variables (readable, EB Garamond, light icons), survives a restart, Tezhip gece is dark with the skin, the Tezhip window frame (title bar, search, tabs, Explorer, right panel, task heading, calendar), Koyu and Açık are unchanged.'
    );
} finally {
    await stop(cdp);
    await fs.rm(tempRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
