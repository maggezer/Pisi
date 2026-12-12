import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { assert, createPisiTasksE2E, sleep } from './e2e-tasks-app.mjs';
import { generatePisiProjectFixture } from './generate-project-fixture.mjs';

// The first-run tutorial in the real app over CDP. It starts on its own once a project is
// open, but never closes a window the user opened: with Settings (or Quick Add) open it
// waits, and starts after the window is closed. It used to start a few seconds after the
// project opened and close Settings under the user (renderer/shell/pisi-tutorial.mjs).

// The real path: on Windows os.tmpdir() can be a short 8.3 name (RUNNER~1), the app opens the long one.
const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'pisi-electron-tutorial-')));
const projectPath = path.join(tempRoot, 'project');
const pisi = createPisiTasksE2E({ tempRoot, port: 9337, inspectPort: 9338 });
const { waitUntil } = pisi;

let app = null;
const run = (expression) => app.cdp.evaluate(expression);
const settingsShown = () => run("Boolean(document.querySelector('.pisi-command-center-dialog')?.getClientRects().length)");
const quickAddShown = () => run("Boolean(document.querySelector('.pisi-quick-add-overlay:not([hidden]) .pisi-quick-add-dialog')?.getClientRects().length)");
const tutorialShown = () => run("document.body.classList.contains('pisi-tutorial-open')");

/** Reloads the window and waits until the new page runs (a marker on the old page is gone). */
async function reload({ firstRun }) {
    const forget = firstRun ? "localStorage.removeItem('pisi.tutorial.v1.completed'), " : '';
    await run(`(window.__pisiTutorialE2EOldPage = true, ${forget}true)`);
    await app.cdp.request('Page.reload', { ignoreCache: true });
    await waitUntil('the reloaded page', () => run("document.readyState === 'complete' && !window.__pisiTutorialE2EOldPage"));
}

try {
    await generatePisiProjectFixture(projectPath, { notes: 4, perMap: 2, relationships: false });
    app = await pisi.launch(projectPath);

    // Settings opened while the project is still opening stays open; the tutorial waits.
    await reload({ firstRun: true });
    await waitUntil('Settings opened during the project open', () =>
        run("typeof window.openPisiCommandCenter === 'function' && (window.openPisiCommandCenter('settings'), true)")
    );
    await waitUntil('Settings shown', settingsShown);
    await waitUntil('project restored', () => run(`window.currentProjectFolder === ${JSON.stringify(projectPath)}`), 30000);
    await sleep(3000);
    assert(await settingsShown(), 'Settings stays open after the project opens');
    assert(!(await tutorialShown()), 'the tutorial does not start over Settings');

    // Closing Settings lets the tutorial start.
    await run('window.closePisiCommandCenter(), true');
    await waitUntil('tutorial after Settings closed', tutorialShown, 5000);
    await run('window.finishPisiTutorial(true), true');
    assert((await run("localStorage.getItem('pisi.tutorial.v1.completed')")) === '1', 'finishing marks the tutorial seen');

    // Quick Add too: open on a project that is already open, it stays and the tutorial waits.
    await reload({ firstRun: true });
    await waitUntil('Quick Add opened', () => run("typeof window.openPisiQuickAddModal === 'function' && (window.openPisiQuickAddModal(), true)"));
    await waitUntil('Quick Add shown', quickAddShown);
    await waitUntil('project restored again', () => run(`window.currentProjectFolder === ${JSON.stringify(projectPath)}`), 30000);
    await sleep(3000);
    assert(await quickAddShown(), 'Quick Add stays open');
    assert(!(await tutorialShown()), 'the tutorial does not start over Quick Add');
    await run('window.closePisiQuickAddModal(), true');
    await waitUntil('tutorial after Quick Add closed', tutorialShown, 5000);
    await run('window.finishPisiTutorial(true), true');

    // Seen once, it does not come back on the next start.
    await reload({ firstRun: false });
    await waitUntil('project restored after reload', () => run(`window.currentProjectFolder === ${JSON.stringify(projectPath)}`), 30000);
    await sleep(2000);
    assert(!(await tutorialShown()), 'a seen tutorial does not start again');

    console.log(
        '[E2E] Tutorial passed: Settings and Quick Add opened before the first-run tutorial stay open; it starts after they close; a seen tutorial does not return.'
    );
} catch (error) {
    console.error('[E2E] Tutorial failed:', error?.stack || error);
    console.error(pisi.logs().slice(-4000));
    process.exitCode = 1;
} finally {
    await pisi.stop();
    await fs.rm(tempRoot, { recursive: true, force: true }).catch(() => {});
}
