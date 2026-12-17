// The desktop's diary feed query (diary.feed.v1, shared/diary-feed.mjs): the
// real main-process stores and the domain dispatcher against a temporary
// project. The feed is newest first, shows only what the user wrote, skips
// days with nothing to show and writes nothing.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { makePisiDiaryTaskSectionHtml } from '../shared/task-diary.mjs';

const require = createRequire(import.meta.url);
const { loadPisiMainStores } = require('./main-store-harness.cjs');
const modules = loadPisiMainStores();
await import('../main/functions/domain-command-query.js');
await import('../main/functions/diary-feed-domain.js');
const documentStore = modules['main.documentStore'];
const domain = modules['main.domainCommandQuery'];

const TASK = 'task_0b6a3c1e-0000-4000-8000-000000000001';
const paragraph = (text) => `<div class="pisi-editor-block" data-pisi-block-id="blk_${text.length}x" data-pisi-block-type="paragraph">${text}</div>`;

function makeProject(t) {
    const project = fs.mkdtempSync(path.join(os.tmpdir(), 'pisi-diary-feed-'));
    t.after(() => fs.rmSync(project, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
    globalThis.activeProjectFolder = project;
    return project;
}

function writeDiary(project, date, content) {
    const created = documentStore.getOrCreateDiaryNode(project, date);
    assert.equal(created.ok, true, created.error);
    const data = JSON.parse(fs.readFileSync(created.fullPath, 'utf8'));
    fs.writeFileSync(created.fullPath, JSON.stringify({ ...data, content }), 'utf8');
    return created.fullPath;
}

const snapshot = (project) =>
    fs
        .readdirSync(path.join(project, 'diary'), { recursive: true })
        .filter((name) => fs.statSync(path.join(project, 'diary', name)).isFile())
        .sort()
        .map((name) => {
            const full = path.join(project, 'diary', name);
            return [name, fs.statSync(full).mtimeMs, fs.readFileSync(full, 'utf8')];
        });

test('diary.feed.v1: yeniden eskiye, görev bölümü olmadan, boş günler atlanır, hiçbir şey yazılmaz', async (t) => {
    const project = makeProject(t);
    writeDiary(project, '2026-12-01', paragraph('Birinci gün'));
    writeDiary(project, '2026-12-03', `${paragraph('Üçüncü gün')}${makePisiDiaryTaskSectionHtml('2026-12-03', [TASK])}`);
    writeDiary(project, '2026-12-04', `<div><br></div>${makePisiDiaryTaskSectionHtml('2026-12-04', [TASK])}`);
    writeDiary(project, '2026-12-05', paragraph('Beşinci gün'));
    const before = snapshot(project);

    const first = await domain.executePisiDomainQuery('diary.feed.v1', { limit: 2 });
    assert.equal(first.ok, true, first.error);
    assert.deepEqual(
        first.days.map((day) => day.date),
        ['2026-12-05', '2026-12-03']
    );
    assert.equal(first.days[1].html, paragraph('Üçüncü gün'));
    assert.equal(first.days[0].path, documentStore.getPisiDiaryNodePath(project, '2026-12-05'));
    assert.equal(first.next, '2026-12-03');

    const second = await domain.executePisiDomainQuery('diary.feed.v1', { before: first.next, limit: 2 });
    assert.deepEqual(
        second.days.map((day) => day.date),
        ['2026-12-01']
    );
    assert.equal(second.next, null);
    assert.deepEqual(snapshot(project), before);
});

test('diary.feed.v1: okunamayan gün gizlenmez, işaretlenir', async (t) => {
    const project = makeProject(t);
    const broken = writeDiary(project, '2026-12-02', paragraph('x'));
    fs.writeFileSync(broken, '{ bozuk', 'utf8');
    const result = await domain.executePisiDomainQuery('diary.feed.v1', {});
    assert.deepEqual(result.days, [{ date: '2026-12-02', path: broken, html: '', unreadable: true }]);
    assert.equal(fs.readFileSync(broken, 'utf8'), '{ bozuk');
});

test('diary.feed.v1: günlüğü olmayan projede boş akış', async (t) => {
    makeProject(t);
    assert.deepEqual(await domain.executePisiDomainQuery('diary.feed.v1', {}), { ok: true, days: [], next: null });
});
