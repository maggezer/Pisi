import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

import { createPisiTagDocumentCache, getPisiTagDiaryPath } from '../renderer/tags/pisi-tag-document-cache.mjs';
import { selectPisiWrittenDiaryPaths } from '../main/functions/project-watcher-core.js';

const ROOT = '/projects/demo';
const diary = (date) => ({ path: getPisiTagDiaryPath(ROOT, date), kind: 'diary', date });
const note = (name) => ({ path: `${ROOT}/notes/${name}.node`, kind: 'note' });

function makeProject(contents) {
    const files = new Map(Object.entries(contents));
    const calls = { batch: [], one: [] };
    const options = {
        readBatch: async (filePaths) => {
            calls.batch.push(filePaths);
            return filePaths.map((filePath) => (files.has(filePath) ? { ok: true, data: { content: files.get(filePath) } } : { ok: false }));
        },
        readOne: async (item) => {
            calls.one.push(item.path);
            return files.has(item.path) ? { ok: true, data: { content: files.get(item.path) } } : { ok: false, error: `yok: ${item.path}` };
        },
        extract: ({ html, item }) => (html.includes('#') ? [{ kind: item.kind, text: html }] : [])
    };
    return { files, calls, options };
}

const texts = (read) => read.results.map(({ item, blocks }) => [path.basename(item.path), item.kind, blocks.map((block) => block.text).join()]);

test('notes and diaries are read once and kept; a second refresh reads nothing (pisi-error.md §5h)', async () => {
    const items = [note('a'), diary('2026-12-01'), diary('2026-12-02')];
    const { calls, options } = makeProject({ [items[0].path]: '<p>#iş</p>', [items[1].path]: '<p>düz</p>', [items[2].path]: '<p>#ev</p>' });
    const cache = createPisiTagDocumentCache(options);

    const first = await cache.read(ROOT, items);
    assert.deepEqual(texts(first), [
        ['a.node', 'note', '<p>#iş</p>'],
        ['2026-12-01.node', 'diary', ''],
        ['2026-12-02.node', 'diary', '<p>#ev</p>']
    ]);
    assert.equal(calls.batch.length, 1, 'üç dosya tek toplu okumada gelir');

    const second = await cache.read(ROOT, items);
    assert.equal(calls.batch.length, 1, 'ikinci tarama hiçbir dosyayı okumaz');
    assert.deepEqual(texts(second), texts(first));
});

test('only the changed file is read again; other files and folders without notes change nothing', async () => {
    const items = [note('a'), diary('2026-12-01')];
    const { files, calls, options } = makeProject({ [items[0].path]: '<p>#iş</p>', [items[1].path]: '<p>düz</p>' });
    const cache = createPisiTagDocumentCache(options);
    await cache.read(ROOT, items);

    files.set(items[1].path, '<p>#yeni</p>');
    cache.invalidate([items[1].path, `${ROOT}/resim.png`, `${ROOT}/.pisi/tasks.json`]);
    const changed = await cache.read(ROOT, items);
    assert.deepEqual(calls.batch.at(-1), [items[1].path]);
    assert.equal(changed.results[1].blocks[0].text, '<p>#yeni</p>');

    // A file shown as a map note and as a diary is kept per kind and dropped for both.
    await cache.read(ROOT, [{ ...items[1], kind: 'note' }]);
    cache.invalidate([items[1].path]);
    assert.equal(cache.stats().cached, 1);
});

test('a folder change drops the files inside it; another project starts empty', async () => {
    const items = [diary('2026-12-01'), diary('2026-12-02'), note('a')];
    const { calls, options } = makeProject(Object.fromEntries(items.map((item) => [item.path, '<p>#x</p>'])));
    const cache = createPisiTagDocumentCache(options);
    await cache.read(ROOT, items);
    cache.invalidate([`${ROOT}/diary`]);
    await cache.read(ROOT, items);
    assert.equal(calls.batch.at(-1).length, 2, 'yalnız günlükler yeniden okunur');

    await cache.read('/projects/other', []);
    assert.equal(cache.stats().cached, 0, 'başka bir proje açılınca önbellek boşalır');
});

test('a failed batch falls back to one read per file; a file that cannot be read is reported', async () => {
    const items = [note('a'), diary('2026-12-01')];
    const { calls, options } = makeProject({ [items[0].path]: '<p>#iş</p>', [items[1].path]: '<p>#ev</p>' });
    options.readBatch = async (filePaths) => {
        calls.batch.push(filePaths);
        return null;
    };
    const read = await createPisiTagDocumentCache(options).read(ROOT, items);
    assert.deepEqual(
        calls.one,
        items.map((item) => item.path)
    );
    assert.equal(read.results.length, 2);

    const broken = makeProject({});
    broken.options.readOne = async () => ({ ok: false, error: 'okunamadı' });
    const result = await createPisiTagDocumentCache(broken.options).read(ROOT, [note('a')]);
    assert.deepEqual(result.results, []);
    assert.deepEqual(result.errors, ['okunamadı']);
});

test('a file changed while it was being read is used once but not kept', async () => {
    const item = diary('2026-12-01');
    const { files, options } = makeProject({ [item.path]: '<p>#eski</p>' });
    const readBatch = options.readBatch;
    const cache = createPisiTagDocumentCache({
        ...options,
        readBatch: async (filePaths) => {
            const results = await readBatch(filePaths);
            files.set(item.path, '<p>#yeni</p>');
            cache.invalidate([item.path]);
            return results;
        }
    });
    const first = await cache.read(ROOT, [item]);
    assert.equal(first.results[0].blocks[0].text, '<p>#eski</p>');
    assert.equal(cache.stats().cached, 0);
});

test('Windows project paths keep their separator and match case-insensitively', async () => {
    assert.equal(getPisiTagDiaryPath('C:\\Proje\\', '2026-12-01'), 'C:\\Proje\\diary\\2026-12-01.node');
    const item = { path: 'C:\\Proje\\diary\\2026-12-01.node', kind: 'diary' };
    const { options } = makeProject({ [item.path]: '<p>#iş</p>' });
    const cache = createPisiTagDocumentCache({ ...options, caseless: true });
    await cache.read('C:\\Proje', [item]);
    cache.invalidate(['c:/proje/DIARY/2026-12-01.node']);
    assert.equal(cache.stats().cached, 0);
});

test('main names the diaries among its own writes (the Tags cache drops them)', () => {
    const root = path.resolve('/projects/demo');
    assert.deepEqual(
        selectPisiWrittenDiaryPaths(root, [
            path.join(root, 'diary', '2026-12-01.node'),
            path.join(root, 'diary', '2026-12-01.node'),
            path.join(root, 'notes', '2026-12-01.node'),
            path.join(root, 'diary', 'sub', '2026-12-01.node'),
            path.join(root, '.pisi', 'tasks.json'),
            path.join('/elsewhere', 'diary', '2026-12-01.node')
        ]),
        [path.join(root, 'diary', '2026-12-01.node')]
    );
    assert.deepEqual(selectPisiWrittenDiaryPaths('', ['/x/diary/a.node']), []);
});
