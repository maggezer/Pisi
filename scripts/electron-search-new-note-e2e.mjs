import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { assert, createPisiTasksE2E } from './e2e-tasks-app.mjs';

// Search finds a note Pisi itself made after the index was built (pisi-error.md §5h), in the
// real app over CDP: the watcher drops Pisi's own writes, so before the fix a note made with
// "Yeni not", then named and written, was found only after a full rebuild of the index.
// - "Yeni not": the new note is in the index, by a scoped delta (no rebuild);
// - named from the Explorer, its title and its content, saved and closed, are found from the global
//   search dialog;
// - a deleted note leaves the results.

const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'pisi-electron-search-new-note-')));
const projectPath = path.join(tempRoot, 'project');
const pisi = createPisiTasksE2E({ tempRoot, port: 9291, inspectPort: 9292 });
const { waitUntil } = pisi;

let app = null;
const run = (expression) => app.cdp.evaluate(expression);
const json = (value) => JSON.stringify(value);

const TITLE = 'Zeytin hasadı planı';
const WORD = 'kızılcıklı';

/** The index the search uses, as the dialog builds it; never forces a rebuild. */
const indexState = () =>
    run(`(async () => {
        const index = await window.ensurePisiSearchIndex();
        const stats = window.getPisiSearchCacheStats();
        return {
            generation: stats.generation,
            deltaGeneration: stats.deltaGeneration,
            paths: Array.from(index.documents.values()).map((document) => document.path),
            titles: Array.from(index.documents.values()).map((document) => document.title)
        };
    })()`);

async function searchDialog(query) {
    await run(`(() => {
        window.openPisiGlobalSearch();
        const input = document.querySelector('.pisi-global-search-dialog input[type="search"]');
        input.value = ${json(query)};
        input.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
    })()`);
    await sleepBriefly();
    return run(`Array.from(document.querySelectorAll('.pisi-global-search-result')).map((row) => row.textContent.replace(/\\s+/g, ' ').trim())`);
}

const sleepBriefly = () => new Promise((resolve) => setTimeout(resolve, 600));

async function closeSearch() {
    await run('(window.closePisiGlobalSearch(), true)');
}

try {
    await fs.mkdir(projectPath, { recursive: true });
    app = await pisi.launch(projectPath);

    // The index is built before the note exists (as on a search at startup).
    const before = await indexState();

    const filesBefore = new Set(await fs.readdir(projectPath));
    assert(await run("(() => { const b = document.getElementById('add-node-btn'); b?.click(); return Boolean(b); })()"), 'Add Node button');
    const notePath = await waitUntil('new note file', async () => {
        const created = (await fs.readdir(projectPath)).find((name) => name.endsWith('.node') && !filesBefore.has(name));
        return created ? path.join(projectPath, created) : null;
    });

    const added = await waitUntil('new note in the search index', async () => {
        const state = await indexState();
        return state.paths.includes(notePath) ? state : null;
    });
    assert(added.generation === before.generation && added.deltaGeneration > before.deltaGeneration, 'the new note came by a delta, not a rebuild', {
        before,
        added
    });

    // Write in it, name it from the Explorer (as a user would) and close it.
    await run(`(() => {
        const node = Array.from(document.querySelectorAll('.tree-node[data-path]')).find((n) => n.dataset.path === ${json(notePath)});
        node?.querySelector(':scope > .tree-row')?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, detail: 1 }));
        return true;
    })()`);
    await waitUntil('note open', () => run(`window.activeCenterNode?.path === ${json(notePath)}`));
    await run(`(() => {
        const editor = document.getElementById('center-node-editor-content');
        window.setPisiEditorContent(editor, ${json(`<p>Bu yıl ${WORD} reçel de yapılacak.</p>`)});
        editor.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
    })()`);
    await run(`(() => {
        window.startRenameSelectedTreeFile();
        const input = document.querySelector('.tree-rename-input');
        input.value = ${json(TITLE)};
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
        return true;
    })()`);
    await waitUntil('rename finished', () => run(`!document.querySelector('.tree-rename-input') && window.activeCenterNode?.path !== ${json(notePath)}`));
    await run(`(async () => {
        await window.flushPisiPendingSaves?.();
        await window.removePisiOpenTabsForDeletedPaths?.((window.Pisi?.state?.openTabs || []).map((tab) => tab.path));
        return true;
    })()`);
    await waitUntil('no open note', () => run('!window.activeCenterNode && !window.activeModalNode'));
    const renamedPath = await waitUntil('renamed note file', async () => {
        const name = (await fs.readdir(projectPath)).find((entry) => entry.endsWith('.node') && entry.startsWith('Zeytin'));
        return name ? path.join(projectPath, name) : null;
    });
    assert((await fs.readFile(renamedPath, 'utf8')).includes(WORD), 'the content is saved');

    const named = await waitUntil('named note in the search index', async () => {
        const state = await indexState();
        return state.paths.includes(renamedPath) && !state.paths.includes(notePath) ? state : null;
    });
    // Renaming moves the note's side folder too; the watcher must not take it for an outside change (pisi-error.md §5r).
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const settled = await indexState();
    assert(settled.generation === before.generation, 'renaming and saving update the index without a rebuild', { before, named, settled });

    const byTitle = await waitUntil('title found from the search dialog', async () => {
        const rows = await searchDialog('Zeytin hasadı');
        return rows.some((row) => row.includes(TITLE)) ? rows : null;
    });
    assert(byTitle.length >= 1, 'the title is found', byTitle);
    await closeSearch();
    const byContent = await waitUntil('content found from the search dialog', async () => {
        const rows = await searchDialog(WORD);
        return rows.some((row) => row.includes(TITLE)) ? rows : null;
    });
    assert(byContent.length >= 1, 'the saved content of the closed note is found', byContent);
    await closeSearch();

    // A deleted note leaves the results.
    const deleted = await run(`window.pisiProject.deletePisiFile(${json(renamedPath)})`);
    assert(deleted?.ok, 'delete', deleted);
    await waitUntil('deleted note out of the index', async () => !(await indexState()).paths.includes(renamedPath));
    const afterDelete = await searchDialog(WORD);
    assert(!afterDelete.some((row) => row.includes(TITLE)), 'a deleted note is not found', afterDelete);
    await closeSearch();

    console.log('Electron search new-note E2E passed.');
} catch (error) {
    console.error(pisi.logs().slice(-4000));
    throw error;
} finally {
    await pisi.stop();
    await fs.rm(tempRoot, { recursive: true, force: true });
}
