import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { assert, createPisiTasksE2E } from './e2e-tasks-app.mjs';

// The windows that open over other windows, in the real app over CDP: what is
// on top is what `document.elementFromPoint` finds in the middle of it, so a
// window drawn under another one fails even though it is in the DOM.
// - Settings → Sync → "Cihaz eşleştir": the pairing window is over Settings.
// - A confirmation asked from Settings ("Bağlantıyı kaldır", "Onar") is over
//   Settings, over the pairing window and over the note window.
// - A notification strip is over Settings and over a confirmation.
// - Settings → "Başka bir Pisi projesini bu projeye ekle": the merge window is over
//   Settings; a confirmation and a notification strip (the progress strip among
//   them) are over it (docs/project-merge-plan.md PB3).

const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'pisi-electron-dialog-layering-')));
const projectPath = path.join(tempRoot, 'project');
// The folder the merge window's (test) dialog chooses: not a Pisi project, so the preview stops there.
const mergeSourcePath = path.join(tempRoot, 'baska-klasor');
process.env.PISI_TEST_MERGE_SOURCE_DIR = mergeSourcePath;
const pisi = createPisiTasksE2E({ tempRoot, port: 9301, inspectPort: 9302 });
const { waitUntil } = pisi;

let app = null;
const run = (expression) => app.cdp.evaluate(expression);
const json = (value) => JSON.stringify(value);

/** The element found in the middle of `selector`'s box, or why it is not `selector` (or inside it). */
async function onTop(selector) {
    return run(`(() => {
        const target = document.querySelector(${json(selector)});
        if (!target) return 'missing';
        const box = target.getBoundingClientRect();
        if (!box.width || !box.height) return 'not drawn';
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        if (hit && (hit === target || target.contains(hit))) return true;
        const owner = hit?.closest('[id], [class]');
        return 'covered by ' + (owner ? owner.tagName.toLowerCase() + (owner.id ? '#' + owner.id : '') + '.' + String(owner.className).trim().split(/\\s+/).join('.') : String(hit));
    })()`);
}

async function assertOnTop(selector, label) {
    const result = await waitUntil(
        label,
        async () => {
            const value = await onTop(selector);
            return value === true ? true : null;
        },
        3000
    ).catch(async () => onTop(selector));
    assert(result === true, label, result);
}

async function openSettings() {
    await run("window.openPisiCommandCenter('settings')");
    await waitUntil('Settings window', () => run("Boolean(document.querySelector('.pisi-command-center-overlay:not([hidden]) .pisi-command-center-dialog'))"));
    await waitUntil('Sync section in Settings', () => run("Boolean(document.querySelector('.pisi-command-center-overlay .pisi-sync-client-settings'))"));
}

/** Asks a confirmation without waiting for the answer; `answer()` presses its button. */
async function askConfirmation(message) {
    await run(`(window.__pisiLayeringAnswer = window.pisiConfirm(${json(message)}, { title: 'Katman denemesi', danger: true }), true)`);
    await waitUntil('confirmation ' + message, () => run("document.getElementById('pisi-confirm-message')?.textContent || null"));
}

async function answerConfirmation() {
    await run("document.getElementById('pisi-confirm-cancel').click()");
    const answer = await run('window.__pisiLayeringAnswer');
    assert(answer === false, 'confirmation answered İptal', answer);
}

try {
    await fs.mkdir(projectPath, { recursive: true });
    await fs.mkdir(mergeSourcePath, { recursive: true });
    app = await pisi.launch(projectPath);

    // Settings → Sync → pairing window: no server is set up, so the window stays open with its error message.
    await openSettings();
    assert(await run("typeof window.openPisiSyncPairingDialog === 'function'"), 'pairing window available');
    await run('(window.openPisiSyncPairingDialog(), true)');
    await waitUntil('pairing window', () => run("Boolean(document.querySelector('.pisi-sync-dialog.pisi-sync-pairing'))"));
    await assertOnTop('.pisi-sync-dialog.pisi-sync-pairing', 'pairing window is over Settings');
    await assertOnTop('.pisi-sync-dialog-close', 'pairing window close button can be clicked');

    // A confirmation asked while the pairing window is open is over both.
    await askConfirmation('Eşleştirme penceresinin üstünde');
    await assertOnTop('#pisi-confirm-card', 'confirmation is over the pairing window and Settings');
    await answerConfirmation();

    await run("document.querySelector('.pisi-sync-dialog-close').click()");
    await waitUntil('pairing window closed', () => run("!document.querySelector('.pisi-sync-dialog-overlay')"));
    await assertOnTop('.pisi-command-center-dialog', 'Settings is on top again once the pairing window closes');

    // A confirmation from Settings itself ("Bağlantıyı kaldır", "Onar" use the same window).
    await askConfirmation('Ayarlar penceresinin üstünde');
    await assertOnTop('#pisi-confirm-card', 'confirmation is over Settings');

    // A notification strip is over Settings and over the confirmation.
    await run("(window.pisiNotify({ type: 'error', message: 'Katman denemesi bildirimi', duration: 0 }), true)");
    await waitUntil('notification strip', () => run("Boolean(document.querySelector('.pisi-notification'))"));
    await assertOnTop('.pisi-notification', 'notification is over Settings and the confirmation');
    await answerConfirmation();
    await run('(window.clearPisiNotifications(), true)');

    // Settings → the merge window: over Settings; a confirmation and a notification strip are over it.
    await openSettings();
    await waitUntil('merge section in Settings', () => run(`Boolean(document.querySelector('[data-pisi-merge-action="start"]:not([disabled])'))`));
    await run(`document.querySelector('[data-pisi-merge-action="start"]').click()`);
    await waitUntil('merge window preview', () => run(`document.querySelector('.pisi-project-merge-dialog')?.dataset.stage === 'preview'`));
    await assertOnTop('.pisi-project-merge-dialog', 'merge window is over Settings');
    await assertOnTop('.pisi-project-merge-close', 'merge window close button can be clicked');
    await askConfirmation('Proje ekleme penceresinin üstünde');
    await assertOnTop('#pisi-confirm-card', 'confirmation is over the merge window');
    await answerConfirmation();
    await run("(window.pisiNotifyProgress('merge', 3, 10), true)");
    await waitUntil('progress strip', () => run(`Boolean(document.querySelector('[data-pisi-progress="merge"]'))`));
    await assertOnTop('[data-pisi-progress="merge"]', 'the progress strip is over the merge window');
    await run('(window.clearPisiNotifications(), true)');
    await run("document.querySelector('.pisi-project-merge-close').click()");
    await waitUntil('merge window closed', () => run("!document.querySelector('.pisi-project-merge-overlay')"));
    await assertOnTop('.pisi-command-center-dialog', 'Settings is on top again once the merge window closes');

    // A confirmation from the note window (node modal) is over it.
    await run('(window.closePisiCommandCenter(), true)');
    await waitUntil('Settings closed', () => run("!document.querySelector('.pisi-command-center-overlay:not([hidden])')"));
    await run("(document.getElementById('node-modal-overlay').style.display = 'flex', true)");
    await assertOnTop('#node-modal-overlay', 'note window shown');
    await askConfirmation('Not penceresinin üstünde');
    await assertOnTop('#pisi-confirm-card', 'confirmation is over the note window');
    await answerConfirmation();
    await run("(document.getElementById('node-modal-overlay').style.display = '', true)");

    console.log('Electron dialog layering E2E passed.');
} finally {
    await pisi.stop();
    await fs.rm(tempRoot, { recursive: true, force: true }).catch(() => {});
}
