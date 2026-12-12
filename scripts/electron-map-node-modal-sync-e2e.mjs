import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { assert, createPisiTasksE2E, sleep } from './e2e-tasks-app.mjs';
import { generatePisiProjectFixture } from './generate-project-fixture.mjs';

// The map's node window in the real app over CDP. Before every sync turn main asks the
// renderer to write its pending saves (SV4, 'pisi:sync-flush-request'); a map write (the
// layout save after the double click) starts a turn 3 s later. That flush used to save and
// close the node window, so it closed by itself a few seconds after it opened. Now the
// window stays open and its unsaved edits are reported dirty, then saved when it closes.

// The real path: on Windows os.tmpdir() can be a short 8.3 name (RUNNER~1), the app opens the long one.
const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'pisi-electron-node-modal-')));
const projectPath = path.join(tempRoot, 'project');
const pisi = createPisiTasksE2E({ tempRoot, port: 9339, inspectPort: 9340 });
const { waitUntil } = pisi;

let app = null;
const run = (expression) => app.cdp.evaluate(expression);
const modalShown = () => run("document.getElementById('node-modal-overlay')?.classList.contains('visible') === true");

const electronInMain = "process.getBuiltinModule('node:module').createRequire(process.cwd() + '/')('electron')";

/** Sends the flush request a sync turn sends and returns the renderer's answer. */
async function flushLikeSyncTurn(requestId) {
    await app.main.evaluate(
        `(() => {
            const { BrowserWindow, ipcMain } = ${electronInMain};
            globalThis.__pisiFlushAnswers ??= {};
            if (!globalThis.__pisiFlushListening) {
                globalThis.__pisiFlushListening = true;
                ipcMain.on('pisi:sync-flush-response', (_event, payload) => { globalThis.__pisiFlushAnswers[payload?.requestId] = payload; });
            }
            BrowserWindow.getAllWindows()[0].webContents.send('pisi:sync-flush-request', { requestId: ${JSON.stringify(requestId)} });
            return true;
        })()`,
        { page: false }
    );
    let answer = null;
    await waitUntil(`flush answer ${requestId}`, async () => {
        answer = JSON.parse(await app.main.evaluate(`JSON.stringify(globalThis.__pisiFlushAnswers[${JSON.stringify(requestId)}] ?? null)`, { page: false }));
        return Boolean(answer);
    });
    return answer;
}

try {
    await generatePisiProjectFixture(projectPath, { notes: 4, perMap: 4, relationships: false });
    app = await pisi.launch(projectPath);
    await app.cdp.request('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

    const mapFile = (await fs.readdir(projectPath)).find((name) => name.endsWith('.map'));
    await run(`window.openPisiFileTab({ fullPath: ${JSON.stringify(path.join(projectPath, mapFile))}, name: ${JSON.stringify(mapFile)}, isFile: true }), true`);
    await waitUntil('map nodes', () => run("document.querySelectorAll('.map-node-box .map-node-preview').length > 0"), 20000);
    await sleep(1000);

    // A real double click on a node's preview opens the window.
    const target = await run(
        "(() => { const r = document.querySelector('.map-node-box .map-node-preview').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()"
    );
    for (const clickCount of [1, 2]) {
        await app.cdp.request('Input.dispatchMouseEvent', { type: 'mousePressed', x: target.x, y: target.y, button: 'left', clickCount });
        await app.cdp.request('Input.dispatchMouseEvent', { type: 'mouseReleased', x: target.x, y: target.y, button: 'left', clickCount });
    }
    await waitUntil('node window open', modalShown);
    const modalPath = await run('window.activeModalNode.path');

    // A turn while the window is untouched: it stays open, nothing is dirty.
    const clean = await flushLikeSyncTurn('clean');
    assert(clean.ok === true, 'the flush succeeds with the node window open');
    assert(clean.dirtyPaths.length === 0, `an untouched window is not dirty: ${JSON.stringify(clean.dirtyPaths)}`);
    await sleep(500);
    assert(await modalShown(), 'the node window stays open through a sync flush');

    // Typing, then a turn: the window stays, its text stays, the note is reported dirty and not written.
    const before = await fs.readFile(modalPath, 'utf8');
    await run(
        "(() => { const editor = document.getElementById('node-modal-content'); editor.focus(); const range = document.createRange(); range.selectNodeContents(editor); range.collapse(false); const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range); return true; })()"
    );
    await app.cdp.request('Input.insertText', { text: 'Pencerede yazılan metin' });
    await waitUntil('the window is dirty', () => run('window.activeModalNode?.dirty === true'));
    const dirty = await flushLikeSyncTurn('dirty');
    assert(dirty.ok === true, 'the flush succeeds with unsaved edits in the node window');
    assert(dirty.dirtyPaths.includes(modalPath), `the window's note is reported dirty: ${JSON.stringify(dirty.dirtyPaths)}`);
    await sleep(500);
    assert(await modalShown(), 'the node window with unsaved edits stays open through a sync flush');
    assert(await run("document.getElementById('node-modal-content').textContent.includes('Pencerede yazılan metin')"), 'the typed text stays in the window');
    assert((await fs.readFile(modalPath, 'utf8')) === before, 'the flush does not write the open window');

    // Closing the window saves it.
    await run("document.getElementById('node-modal-close').click(), true");
    await waitUntil('node window closed', async () => !(await modalShown()));
    await waitUntil('the note is saved on close', async () => (await fs.readFile(modalPath, 'utf8')).includes('Pencerede yazılan metin'));

    console.log('[E2E] Map node window passed: a sync flush keeps the window open, reports its unsaved edits dirty, and closing it saves them.');
} catch (error) {
    console.error('[E2E] Map node window failed:', error?.stack || error);
    console.error(pisi.logs().slice(-4000));
    process.exitCode = 1;
} finally {
    await pisi.stop();
    await fs.rm(tempRoot, { recursive: true, force: true }).catch(() => {});
}
