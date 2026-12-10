import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { assert, createPisiTasksE2E, readJson, sleep } from './e2e-tasks-app.mjs';

// Moving a block with the mouse (pisi-error.md §5): hovering a block shows the grip in the right margin, a real
// drag (CDP drag interception, then dragEnter/dragOver/drop) moves the block above or below another one, a heading
// takes its section along, the move is saved to the note and one Mod+Z undoes it, and nothing lands after the
// diary's task section.

const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'pisi-electron-block-drag-')));
const projectPath = path.join(tempRoot, 'project');
const pisi = createPisiTasksE2E({ tempRoot, port: 9273, inspectPort: 9274 });
const { waitUntil } = pisi;
let app = null;
const screenshotDir = process.env.PISI_BLOCK_DRAG_SCREENSHOTS || '';

async function screenshot(name) {
    if (!screenshotDir) return;
    await sleep(150);
    const shot = await app.cdp.request('Page.captureScreenshot', { format: 'png' });
    await fs.mkdir(screenshotDir, { recursive: true });
    await fs.writeFile(path.join(screenshotDir, name + '.png'), Buffer.from(shot.data, 'base64'));
}

const run = (expression) => app.cdp.evaluate(expression);
const EDITOR = "document.getElementById('center-node-editor-content')";
const flush = () => run('(async () => window.flushPisiPendingSaves?.())()');

const block = (id, text, type = 'paragraph') => `<div class="pisi-editor-block" data-pisi-block-id="${id}" data-pisi-block-type="${type}">${text}</div>`;

/** The text of the editor's top-level blocks, in order. */
const order = () => run(`Array.from(${EDITOR}.children).map((item) => item.dataset.pisiBlockId)`);

/** Waits for one CDP event (the harness client only answers requests). */
function nextEvent(method, timeoutMs = 5000) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
            app.cdp.socket.removeEventListener('message', listener);
            reject(new Error('Timed out waiting for ' + method));
        }, timeoutMs);
        const listener = (event) => {
            const payload = JSON.parse(String(event.data));
            if (payload.method !== method) return;
            clearTimeout(timer);
            app.cdp.socket.removeEventListener('message', listener);
            resolve(payload.params);
        };
        app.cdp.socket.addEventListener('message', listener);
    });
}

const mouse = (type, point, extra = {}) => app.cdp.request('Input.dispatchMouseEvent', { type, x: point.x, y: point.y, ...extra });

/** The middle of block `id`, or a point at `fraction` of its height. */
const blockPoint = (id, fraction = 0.5) =>
    run(`(() => {
        const rect = ${EDITOR}.querySelector('[data-pisi-block-id="${id}"]').getBoundingClientRect();
        return { x: rect.left + Math.min(40, rect.width / 2), y: rect.top + rect.height * ${fraction} };
    })()`);

/** Hovers block `id` and returns the grip's middle once it shows next to that block. */
async function hoverGrip(id) {
    await mouse('mouseMoved', { x: 2, y: 2 });
    await mouse('mouseMoved', await blockPoint(id));
    return waitUntil('grip for ' + id, () =>
        run(`(() => {
            const handle = document.querySelector('.pisi-block-drag-handle');
            const target = ${EDITOR}.querySelector('[data-pisi-block-id="${id}"]');
            if (!handle || handle.hidden) return null;
            const grip = handle.getBoundingClientRect();
            const rect = target.getBoundingClientRect();
            const editor = ${EDITOR}.getBoundingClientRect();
            if (grip.top < rect.top - 4 || grip.top > rect.top + 20) return null;
            return { x: grip.left + grip.width / 2, y: grip.top + grip.height / 2, inMargin: grip.left >= rect.right && grip.right <= editor.right };
        })()`)
    );
}

/** Drags block `id` by its grip onto block `targetId`, on its upper (`before`) or lower half. */
async function drag(id, targetId, before, shot = '') {
    const grip = await hoverGrip(id);
    if (shot) await screenshot(shot + '-grip');
    assert(grip.inMargin, 'the grip sits in the right margin, outside the block', grip);
    await app.cdp.request('Input.setInterceptDrags', { enabled: true });
    const intercepted = nextEvent('Input.dragIntercepted');
    await mouse('mousePressed', grip, { button: 'left', clickCount: 1, buttons: 1 });
    await mouse('mouseMoved', { x: grip.x - 10, y: grip.y + 4 }, { button: 'left', buttons: 1 });
    const { data } = await intercepted;
    const target = await blockPoint(targetId, before ? 0.2 : 0.8);
    await app.cdp.request('Input.dispatchDragEvent', { type: 'dragEnter', x: target.x, y: target.y, data });
    await app.cdp.request('Input.dispatchDragEvent', { type: 'dragOver', x: target.x, y: target.y, data });
    if (shot) await screenshot(shot + '-line');
    const line = await run(
        `(() => { const line = document.querySelector('.pisi-block-drop-line'); return line && !line.hidden ? line.getBoundingClientRect().top : null; })()`
    );
    await app.cdp.request('Input.dispatchDragEvent', { type: 'drop', x: target.x, y: target.y, data });
    await mouse('mouseReleased', target, { button: 'left', clickCount: 1 });
    await app.cdp.request('Input.setInterceptDrags', { enabled: false });
    return { line };
}

async function setNote(html) {
    await run(`(() => {
        const editor = ${EDITOR};
        window.setPisiEditorContent(editor, ${JSON.stringify(html)});
        editor.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
    })()`);
    await flush();
}

const savedOrder = async (notePath) => {
    const content = (await readJson(notePath)).content;
    return Array.from(content.matchAll(/data-pisi-block-id="([^"]+)"/g), (match) => match[1]).filter((id) => !id.startsWith('blk_diary-tasks'));
};

try {
    await fs.mkdir(projectPath, { recursive: true });
    app = await pisi.launch(projectPath);
    await app.cdp.request('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

    // A note: three paragraphs, then a heading with one paragraph under it.
    const before = new Set(await fs.readdir(projectPath));
    await run("document.getElementById('add-node-btn').click()");
    const notePath = await waitUntil('new note', async () => {
        const created = (await fs.readdir(projectPath)).find((name) => name.endsWith('.node') && !before.has(name));
        return created ? path.join(projectPath, created) : null;
    });
    await waitUntil('tree item', () =>
        run(`Boolean(document.querySelector('.tree-node[data-path=${JSON.stringify(JSON.stringify(notePath)).slice(1, -1)}]'))`)
    );
    await run(
        `document.querySelector('.tree-node[data-path=${JSON.stringify(JSON.stringify(notePath)).slice(1, -1)}] > .tree-row').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, detail: 1 }))`
    );
    await waitUntil('editor', () => run(`window.activeCenterNode?.path === ${JSON.stringify(notePath)}`));
    await setNote(
        block('blk_a', 'Birinci') + block('blk_b', 'İkinci') + block('blk_c', 'Üçüncü') + block('blk_h', 'Başlık', 'heading2') + block('blk_d', 'Başlığın altı')
    );
    await waitUntil('saved start', async () => (await savedOrder(notePath)).join() === 'blk_a,blk_b,blk_c,blk_h,blk_d');

    // 1. Paragraph A below C.
    const first = await drag('blk_a', 'blk_c', false, 'paragraph');
    assert(first.line !== null, 'a line shows where the block lands');
    assert((await order()).join() === 'blk_b,blk_c,blk_a,blk_h,blk_d', 'A moved below C', await order());
    await flush();
    await waitUntil('move saved', async () => (await savedOrder(notePath)).join() === 'blk_b,blk_c,blk_a,blk_h,blk_d');
    assert(!(await run(`${EDITOR}.innerHTML.includes('pisi-block-drag')`)), 'no drag drawing is in the content');

    // 2. Mod+Z undoes the move in one step.
    await run(`(${EDITOR}.focus(), true)`);
    await app.cdp.request('Input.dispatchKeyEvent', { type: 'keyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 });
    await app.cdp.request('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 });
    await waitUntil('undo', async () => (await order()).join() === 'blk_a,blk_b,blk_c,blk_h,blk_d');

    // 3. The heading moves with its section, above B.
    await drag('blk_h', 'blk_b', true);
    assert((await order()).join() === 'blk_a,blk_h,blk_d,blk_b,blk_c', 'the heading took its paragraph along', await order());

    // 4. Dropping a block on itself changes nothing.
    await drag('blk_b', 'blk_b', false);
    assert((await order()).join() === 'blk_a,blk_h,blk_d,blk_b,blk_c', 'a drop on the block itself changes nothing', await order());
    await flush();
    await waitUntil('section move saved', async () => (await savedOrder(notePath)).join() === 'blk_a,blk_h,blk_d,blk_b,blk_c');

    // 5. In a diary, nothing lands after the task section and the section has no grip.
    const today = await run('window.getPisiTaskToday()');
    await run(`window.openPisiDiaryForDate(${JSON.stringify(today)})`);
    await waitUntil('diary', () => run(`Boolean(${EDITOR}.querySelector(':scope > .pisi-diary-tasks'))`));
    const sectionId = await run(`${EDITOR}.querySelector(':scope > .pisi-diary-tasks').dataset.pisiBlockId`);
    await run(`(() => {
        const editor = ${EDITOR};
        editor.querySelector(':scope > .pisi-diary-tasks').insertAdjacentHTML('beforebegin', ${JSON.stringify(block('blk_x', 'Günün notu') + block('blk_y', 'İkinci satır'))});
        editor.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
    })()`);
    await mouse('mouseMoved', await blockPoint(sectionId, 0.1));
    await sleep(200);
    assert(await run(`document.querySelector('.pisi-block-drag-handle').hidden`), 'the task section has no grip');
    await drag('blk_x', sectionId, false);
    const diaryOrder = (await order()).filter((id) => id !== 'blk_diary-intro');
    assert(diaryOrder[diaryOrder.length - 1] === sectionId, 'the task section stays the last block', diaryOrder);
    assert(diaryOrder.indexOf('blk_x') > diaryOrder.indexOf('blk_y'), 'the block landed just above the section', diaryOrder);

    console.log(
        '[E2E] Block drag passed: grip in the margin, drop line, move below and above, heading section, undo, saved order, diary task section stays last.'
    );
} finally {
    await pisi.stop();
}
