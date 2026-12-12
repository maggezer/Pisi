import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import harness from './main-store-harness.cjs';
import os from 'node:os';
import path from 'node:path';
import { selectPisiWrittenDocumentPaths } from '../main/functions/project-watcher-core.js';

const { loadPisiMainStores } = harness;

// pisi-error.md §5h: the watcher drops Pisi's own writes, so a note made with "Yeni not" (or saved,
// renamed, deleted) reached the search index only after a full rebuild. Main now reports its own
// note and map writes on a separate channel; these are the rules it applies.

const root = path.resolve(os.tmpdir(), 'pisi-search-internal-root');
const at = (...parts) => path.join(root, ...parts);

test('only notes and maps inside the project are reported', () => {
    const written = selectPisiWrittenDocumentPaths(root, [
        at('Yeni Not.node'),
        at('Harita.map'),
        at('nd_Harita__map_1', 'Kart.node'),
        at('nd_Harita__map_1'),
        at('resim.png'),
        at('.pisi', 'tasks.json'),
        path.resolve(root, '..', 'baska-proje', 'Dış.node'),
        root
    ]);
    assert.deepEqual(written, [at('Yeni Not.node'), at('Harita.map'), at('nd_Harita__map_1', 'Kart.node')]);
});

test('history, trash, journals, temporary files and repeats are left out', () => {
    const written = selectPisiWrittenDocumentPaths(root, [
        at('.pisi', 'trash', 'items', 'x', 'Silinen.node'),
        at('.pisi', 'mutations', 'mut_1', 'Not.node'),
        at('.pisi-history', 'n1', 'Not.node'),
        at('Klasör', '.pisi-delete-abc', 'Not.node'),
        at('.Not.node.123.abc.tmp'),
        at('Not.node.tmp'),
        at('Not.node'),
        at('Not.node'),
        null,
        ''
    ]);
    assert.deepEqual(written, [at('Not.node')]);
});

test('folders the search does not list (the managed diary) are left out', () => {
    const asked = [];
    const written = selectPisiWrittenDocumentPaths(root, [at('diary', '2026-12-11.node'), at('Proje', 'Not.node')], {
        isExcludedFolder: (folder) => {
            asked.push(folder);
            return folder === at('diary');
        }
    });
    assert.deepEqual(written, [at('Proje', 'Not.node')]);
    assert.deepEqual(asked, [at('diary'), at('Proje')]);
});

test('without a project nothing is reported', () => {
    assert.deepEqual(selectPisiWrittenDocumentPaths(null, [at('Not.node')]), []);
    assert.deepEqual(selectPisiWrittenDocumentPaths(root, undefined), []);
});

test('a finished internal write is announced to listeners, a failing listener does not stop it', (t) => {
    const pathSecurity = loadPisiMainStores()['main.pathSecurity'];
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'pisi-internal-writes-'));
    const nativeWarn = console.warn;
    const seen = [];
    const warnings = [];
    console.warn = (...args) => warnings.push(args.join(' '));
    const stopFailing = pathSecurity.onPisiInternalFileChange(() => {
        throw new Error('dinleyici bozuk');
    });
    const stop = pathSecurity.onPisiInternalFileChange((paths) => seen.push(paths));
    t.after(() => {
        stop();
        stopFailing();
        console.warn = nativeWarn;
        fs.rmSync(folder, { recursive: true, force: true });
    });

    const before = path.join(folder, 'Yeni Not.node');
    const after = path.join(folder, 'Toplantı.node');
    fs.writeFileSync(before, '{}');
    pathSecurity.renamePathInternal(before, after);
    assert.deepEqual(seen, [[before, after]]);
    assert.ok(fs.existsSync(after));
    assert.equal(warnings.length, 1);

    // Only a finished write is announced: marking one that is about to start is not.
    pathSecurity.markInternalFileChange(before);
    assert.equal(seen.length, 1);

    stop();
    pathSecurity.sealInternalFileChange(after);
    assert.equal(seen.length, 1, 'an unsubscribed listener hears nothing');
});
