import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { assert, createPisiTasksE2E, readJson } from './e2e-tasks-app.mjs';

// Switching to another project folder, in the real app over CDP: a note is
// open and edited, a map is open, then another folder is chosen
// (PISI_TEST_PROJECT_DIR answers the folder dialog). The main process takes the new folder's lock
// as soon as it is chosen, so the old project's documents must be written
// before that and never after: the switch finishes without an error strip,
// the new project is shown, the old note keeps what was typed and Pisi opens
// the new folder next time.

const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'pisi-electron-project-switch-')));
const firstProject = path.join(tempRoot, 'first');
const secondProject = path.join(tempRoot, 'second');
// The folder dialog answers with the second project (main/runtime.js, unpackaged builds only).
process.env.PISI_TEST_PROJECT_DIR = secondProject;
const pisi = createPisiTasksE2E({ tempRoot, port: 9303, inspectPort: 9304 });
const { waitUntil } = pisi;

let app = null;
const run = (expression) => app.cdp.evaluate(expression);
const json = (value) => JSON.stringify(value);

async function createNote() {
    const before = new Set(await fs.readdir(firstProject));
    assert(await run("(() => { const b = document.getElementById('add-node-btn'); b?.click(); return Boolean(b); })()"), 'Add Node button');
    const notePath = await waitUntil('new note file', async () => {
        const created = (await fs.readdir(firstProject)).find((name) => name.endsWith('.node') && !before.has(name));
        return created ? path.join(firstProject, created) : null;
    });
    await waitUntil('tree item', () => run(`Array.from(document.querySelectorAll('.tree-node[data-path]')).some((n) => n.dataset.path === ${json(notePath)})`));
    await run(
        `(() => { const node = Array.from(document.querySelectorAll('.tree-node[data-path]')).find((n) => n.dataset.path === ${json(
            notePath
        )}); node?.querySelector(':scope > .tree-row')?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, detail: 1 })); })()`
    );
    await waitUntil('note open in the editor', () =>
        run(`window.activeCenterNode?.path === ${json(notePath)} && document.getElementById('center-node-editor')?.hidden === false`)
    );
    return notePath;
}

try {
    await fs.mkdir(firstProject, { recursive: true });
    await fs.mkdir(secondProject, { recursive: true });
    await fs.writeFile(
        path.join(secondProject, 'İkinci proje notu.node'),
        JSON.stringify(
            { pisi: { version: 1, type: 'node', id: 'node_bbbbbbbb-0000-4000-8000-000000000001', title: 'İkinci proje notu' }, content: '' },
            null,
            2
        ),
        'utf8'
    );
    app = await pisi.launch(firstProject);
    await run(`window.__pisiSwitchErrors = [];
        window.addEventListener('error', (event) => window.__pisiSwitchErrors.push(String(event.message)));
        window.addEventListener('unhandledrejection', (event) => window.__pisiSwitchErrors.push(String(event.reason?.stack || event.reason)));
        true`);

    // An open note with text typed into it; its autosave timer is still waiting when the folder is chosen.
    const notePath = await createNote();
    const focused = await run(
        "(() => { const editor = document.getElementById('center-node-editor-content'); editor.focus(); const range = document.createRange(); range.selectNodeContents(editor); range.collapse(false); const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range); return document.activeElement === editor; })()"
    );
    assert(focused, 'note editor focused');
    await app.cdp.request('Input.insertText', { text: 'Proje değişmeden önce yazıldı' });
    await waitUntil('typed text in the editor', () =>
        run("document.getElementById('center-node-editor-content').textContent.includes('Proje değişmeden önce yazıldı')")
    );

    await run('(window.chooseAndLoadProject(), true)');
    await waitUntil('second project shown', () =>
        run(
            `window.currentProjectFolder === ${json(secondProject)} && Array.from(document.querySelectorAll('.tree-node[data-path]')).some((node) => node.dataset.path.endsWith('İkinci proje notu.node'))`
        )
    );
    // The switch settles: no error strip, no project dialog, nothing left of the first project open.
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const strips = await run("Array.from(document.querySelectorAll('.pisi-notification')).map((strip) => strip.textContent.trim())");
    assert(strips.length === 0, 'no notification after switching projects', strips);
    assert(await run("!document.getElementById('project-modal').classList.contains('visible')"), 'project dialog closed');
    assert(await run('!window.activeCenterNode && !window.activeModalNode'), 'no note of the first project open');
    assert((await run('window.__pisiSwitchErrors')).length === 0, 'no page errors', await run('window.__pisiSwitchErrors'));

    // The first project's note kept what was typed; the settings remember the second project.
    const saved = await readJson(notePath);
    assert(String(saved.content).includes('Proje değişmeden önce yazıldı'), 'typed text saved in the first project', saved.content);
    const settings = await readJson(path.join(tempRoot, 'user-data', 'pisi-settings.json'));
    assert(settings.lastProjectFolder === secondProject, 'second project remembered', settings.lastProjectFolder);

    console.log('Electron project switch E2E passed.');
} catch (error) {
    const strips = await run(
        "Array.from(document.querySelectorAll('.pisi-notification-message, .pisi-notification')).map((strip) => strip.textContent.trim())"
    ).catch(() => []);
    console.error('Notification strips:', strips);
    console.error(pisi.logs().slice(-3000));
    throw error;
} finally {
    await pisi.stop();
    await fs.rm(tempRoot, { recursive: true, force: true }).catch(() => {});
}
