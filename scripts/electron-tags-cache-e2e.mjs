import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { assert, countNodeIo, createPisiTasksE2E, diaryPath } from './e2e-tasks-app.mjs';

// The Tags panel keeps the notes and diaries it has read (pisi-error.md §5h), in the real app over
// CDP. Before, every editor change read every diary from the main process one by one.
// - the first index reads the diaries once; the next one reads none;
// - a diary Pisi writes (its own save) and one changed from outside are read again, alone, and
//   their new tags are in the index.

const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'pisi-electron-tags-cache-')));
const projectPath = path.join(tempRoot, 'project');
const pisi = createPisiTasksE2E({ tempRoot, port: 9331, inspectPort: 9332 });
const { waitUntil } = pisi;

let app = null;
const run = (expression) => app.cdp.evaluate(expression);
const json = (value) => JSON.stringify(value);

const DAYS = ['2026-12-01', '2026-12-02', '2026-12-03'];
const tagBlock = (id, tag, text) =>
    `<div data-pisi-block-id="${id}"><span class="pisi-user-tag" data-pisi-tag="${tag}" contenteditable="false">${tag}</span> ${text}</div>`;

/** The Tags panel's index and the diaries the main process read for it. */
async function buildIndex() {
    const { result, io } = await countNodeIo(app, () =>
        run(`(async () => (await window.buildPisiTagBlockIndex()).map((block) => ({ path: block.nodePath, tags: block.tags, title: block.nodeTitle })))()`)
    );
    const diaryReads = io.reads.filter((file) => path.dirname(file) === path.join(projectPath, 'diary'));
    return { blocks: result, diaryReads };
}

const tagsOf = (index) => index.blocks.flatMap((block) => block.tags).sort();

try {
    await fs.mkdir(projectPath, { recursive: true });
    app = await pisi.launch(projectPath);

    for (const [index, day] of DAYS.entries()) {
        const made = await run(`window.pisiProject.getOrCreateDiaryNode(${json(projectPath)}, ${json(day)})`);
        assert(made?.ok, 'diary ' + day, made);
        const html = index === 0 ? tagBlock('b1', 'ev', 'süt al') : '<div data-pisi-block-id="p1">düz satır</div>';
        const saved = await run(`window.pisiProject.saveNodeContent(${json(made.fullPath)}, ${json(html)})`);
        assert(saved?.ok !== false, 'save ' + day, saved);
    }
    // Pisi's own writes reach the renderer after 250 ms; let them pass before the first index.
    await new Promise((resolve) => setTimeout(resolve, 800));

    const first = await buildIndex();
    assert(tagsOf(first).join() === 'ev', 'the first index has the diary tag', first);
    assert(first.blocks[0].title.startsWith('Günlük · '), 'diary blocks keep their title', first);
    assert(first.diaryReads.length >= DAYS.length, 'the first index reads the diaries', first);

    const second = await buildIndex();
    assert(tagsOf(second).join() === 'ev', 'the second index has the same tags', second);
    assert(second.diaryReads.length === 0, 'the second index reads no diary', second);

    // Pisi's own save of one diary: only that diary is read again.
    const savedAgain = await run(`window.pisiProject.saveNodeContent(${json(diaryPath(projectPath, DAYS[1]))}, ${json(tagBlock('b2', 'iş', 'rapor'))})`);
    assert(savedAgain?.ok !== false, 'save again', savedAgain);
    const afterSave = await waitUntil('the saved diary tag in the index', async () => {
        const index = await buildIndex();
        return tagsOf(index).join() === 'ev,iş' ? index : null;
    });
    assert(afterSave.diaryReads.length <= 2, 'only the saved diary is read again', afterSave);
    assert((await buildIndex()).diaryReads.length === 0, 'after the save nothing is read');

    // A change from outside (another program writes the diary file). The watcher takes a write of a
    // file Pisi wrote in the last 6 s for Pisi's own (PISI_INTERNAL_CHANGE_TTL_MS), so wait past it.
    await new Promise((resolve) => setTimeout(resolve, 6500));
    const outside = diaryPath(projectPath, DAYS[2]);
    const document = JSON.parse(await fs.readFile(outside, 'utf8'));
    document.content = tagBlock('b3', 'dışarı', 'dışarıdan');
    await fs.writeFile(outside, JSON.stringify(document, null, 2));
    const afterOutside = await waitUntil('the outside change in the index', async () => {
        const index = await buildIndex();
        return tagsOf(index).join() === 'dışarı,ev,iş' ? index : null;
    });
    assert(afterOutside.diaryReads.length <= 2, 'only the changed diary is read again', afterOutside);

    console.log('Electron tags cache E2E passed.');
} catch (error) {
    console.error(pisi.logs().slice(-4000));
    throw error;
} finally {
    await pisi.stop();
    await fs.rm(tempRoot, { recursive: true, force: true });
}
