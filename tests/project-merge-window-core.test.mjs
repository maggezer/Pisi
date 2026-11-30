// The rules of the "Başka bir Pisi projesini bu projeye ekle" window without the DOM
// (docs/project-merge-plan.md PB3, renderer/portability/pisi-project-merge-core.mjs):
// what each stopping reason and warning says (and that it is in both locales),
// which counts are shown, what the window sends, and which Project Integrity
// findings after a merge are new (BV8).

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
    classifyPisiMergeFindings,
    describePisiMergeApplyError,
    describePisiMergeIssue,
    formatPisiMergeBytes,
    getPisiMergeSummaryRows,
    isPisiMergePreviewAnswer,
    makePisiMergeRequest,
    PISI_MERGE_ITEM_LIMIT
} from '../renderer/portability/pisi-project-merge-core.mjs';

const root = path.resolve(import.meta.dirname, '..');
const locale = (name) => JSON.parse(fs.readFileSync(path.join(root, 'locales', name), 'utf8')).strings;
const tr = locale('lang-tr.json');
const eng = locale('lang-eng.json');

// Every stopping reason and warning the planner (project-merge-core.js) and the service (project-merge.js, -domain.js) give.
const BLOCKERS = [
    { code: 'same-project' },
    { code: 'nested-project' },
    { code: 'not-a-project' },
    { code: 'pending-mutations', project: 'source' },
    { code: 'pending-mutations', project: 'target' },
    { code: 'locked' },
    { code: 'store-unreadable', project: 'source', path: '.pisi/tasks.json' },
    { code: 'store-unreadable', project: 'target', path: '.pisi/relationships.json' },
    { code: 'id-collision', count: 3, ids: ['node_a', 'task_b', 'edge_c'] },
    { code: 'folder-name-invalid', name: 'diary' },
    { code: 'property-conflict', id: 'prop_x', name: 'Durum' },
    { code: 'relationship-conflict', id: 'edge_x', violation: 'second-parent' },
    { code: 'diary-markup', day: '2026-11-20' },
    { code: 'symlinks', count: 1, paths: ['bağlantı'] },
    { code: 'folder-unreadable', project: 'source', count: 1, paths: ['gizli'] },
    { code: 'folder-unreadable', project: 'target', count: 1, paths: ['gizli'] },
    { code: 'too-many-entries', project: 'source', limit: 200000 },
    { code: 'not-enough-space', needed: 5 * 1024 * 1024, available: 1024 },
    { code: 'relationship-invalid', count: 2, ids: ['edge_a', 'edge_b'] },
    { code: 'source-missing', error: 'ENOENT' }
];
const WARNINGS = [
    { code: 'source-document-unreadable', count: 1, paths: ['bozuk.node'] },
    { code: 'tasks-legacy-version' },
    { code: 'ambiguous-titles', count: 1, titles: ['Proje Planı'] },
    { code: 'path-markers', count: 2 },
    { code: 'empty-source' },
    { code: 'no-backup-folder' }
];
const APPLY_CODES = [
    'MERGE_BLOCKED',
    'MERGE_PREVIEW_STALE',
    'MERGE_BACKUP_FAILED',
    'MERGE_TARGET_CHANGED',
    'MERGE_RUNNING',
    'MERGE_SOURCE_NOT_CHOSEN',
    'INVALID_FIELD'
];

const assertLocalized = (key) => {
    assert.equal(tr[key], key, `TR locale: ${key}`);
    assert.ok(eng[key] && eng[key] !== key, `ENG locale: ${key}`);
};

test('her durduran neden ve uyarı kendi iletisini verir; iletiler TR ve ENG locale’dedir', () => {
    const messages = new Set();
    for (const issue of BLOCKERS) {
        const view = describePisiMergeIssue(issue, 'blocker');
        assert.notEqual(view.message, issue.code, `ileti: ${issue.code}`);
        assertLocalized(view.message);
        messages.add(view.message);
    }
    for (const issue of WARNINGS) {
        const view = describePisiMergeIssue(issue, 'warning');
        assert.equal(view.kind, 'warning');
        assert.notEqual(view.message, issue.code, `ileti: ${issue.code}`);
        assertLocalized(view.message);
    }
    // Source and target say different things.
    assert.notEqual(describePisiMergeIssue(BLOCKERS[3]).message, describePisiMergeIssue(BLOCKERS[4]).message);
    assert.equal(messages.size, BLOCKERS.length, 'her durum ayrı ileti');
    // An unknown code is shown as it is, never dropped.
    assert.equal(describePisiMergeIssue({ code: 'yeni-bir-durum' }).message, 'yeni-bir-durum');
});

test('iletinin ayrıntısı projeden gelen değeri olduğu gibi taşır; uzun liste kısaltılır', () => {
    assert.equal(describePisiMergeIssue(BLOCKERS[6]).detail, '.pisi/tasks.json');
    assert.equal(describePisiMergeIssue(BLOCKERS[9]).detail, 'diary');
    assert.equal(describePisiMergeIssue(BLOCKERS[11]).detail, 'edge_x · second-parent');
    assert.equal(describePisiMergeIssue(BLOCKERS[12]).detail, '2026-11-20');
    const collision = describePisiMergeIssue(BLOCKERS[8]);
    assert.deepEqual([collision.count, collision.items, collision.more], [3, ['node_a', 'task_b', 'edge_c'], 0]);
    const ids = Array.from({ length: 20 }, (_, index) => `node_${index}`);
    const long = describePisiMergeIssue({ code: 'id-collision', count: 57, ids });
    assert.equal(long.items.length, PISI_MERGE_ITEM_LIMIT);
    assert.equal(long.more, 57 - PISI_MERGE_ITEM_LIMIT);
    const space = describePisiMergeIssue(BLOCKERS[17]);
    assert.equal(space.needed, 5 * 1024 * 1024);
});

test('uygulama yanıtları: bilinen kodun iletisi, bilinmeyende “hiçbir şey değişmedi”; yeni önizleme getiren yanıtlar', () => {
    for (const code of APPLY_CODES) assertLocalized(describePisiMergeApplyError(code));
    assert.equal(describePisiMergeApplyError('MERGE_FAILED'), 'Proje eklenemedi; açık projede hiçbir şey değişmedi.');
    assert.equal(describePisiMergeApplyError(undefined), describePisiMergeApplyError('MERGE_FAILED'));
    assertLocalized(describePisiMergeApplyError('MERGE_FAILED'));
    assert.equal(isPisiMergePreviewAnswer({ ok: false, code: 'MERGE_PREVIEW_STALE', preview: { canMerge: true } }), true);
    assert.equal(isPisiMergePreviewAnswer({ ok: false, code: 'MERGE_BLOCKED', preview: { canMerge: false } }), true);
    assert.equal(isPisiMergePreviewAnswer({ ok: false, code: 'MERGE_BACKUP_FAILED' }), false);
    assert.equal(isPisiMergePreviewAnswer({ ok: false, code: 'MERGE_PREVIEW_STALE' }), false);
    assert.equal(isPisiMergePreviewAnswer({ ok: true }), false);
});

test('özet satırları: temel sayılar hep, ötekiler yalnız sıfır değilse; etiketler locale’dedir', () => {
    const rows = getPisiMergeSummaryRows({ notes: 4, maps: 1, diaryDaysAdded: 3, diaryDaysMerged: 1, tasks: 6, relationships: 2, files: 9, bytes: 10 });
    assert.deepEqual(
        rows.map((row) => [row.key, row.value]),
        [
            ['notes', 4],
            ['maps', 1],
            ['diaryDaysAdded', 3],
            ['diaryDaysMerged', 1],
            ['tasks', 6],
            ['relationships', 2],
            ['files', 9]
        ]
    );
    const full = getPisiMergeSummaryRows({ properties: 2, propertiesRenamed: 1, views: 1, templates: 1, historyFolders: 4 });
    assert.deepEqual(
        full.map((row) => row.key),
        [
            'notes',
            'maps',
            'diaryDaysAdded',
            'diaryDaysMerged',
            'tasks',
            'relationships',
            'properties',
            'propertiesRenamed',
            'views',
            'templates',
            'historyFolders',
            'files'
        ]
    );
    for (const row of full) assertLocalized(row.label);
    assert.deepEqual(getPisiMergeSummaryRows(null), []);
    assert.equal(getPisiMergeSummaryRows({ notes: -3 })[0].value, 0);
});

test('boyut okunur biçimde yazılır', () => {
    assert.equal(formatPisiMergeBytes(0, 'en-US'), '0 B');
    assert.equal(formatPisiMergeBytes(512, 'en-US'), '512 B');
    assert.equal(formatPisiMergeBytes(1536, 'en-US'), '1.5 KB');
    assert.equal(formatPisiMergeBytes(1536, 'tr-TR'), '1,5 KB');
    assert.equal(formatPisiMergeBytes(250 * 1024 * 1024, 'en-US'), '250 MB');
    assert.equal(formatPisiMergeBytes(3 * 1024 ** 3, 'en-US'), '3.0 GB');
});

test('istek: klasör adı yalnız klasöre eklemede gider, boşsa gitmez; kökte gitmez', () => {
    const base = { projectFolder: '/p', sourceFolder: '/k' };
    assert.deepEqual(makePisiMergeRequest({ ...base, placement: 'folder', folderName: '  Eski proje  ' }), {
        projectFolder: '/p',
        sourceFolder: '/k',
        placement: 'folder',
        folderName: 'Eski proje'
    });
    assert.deepEqual(makePisiMergeRequest({ ...base, placement: 'folder', folderName: '   ' }), {
        projectFolder: '/p',
        sourceFolder: '/k',
        placement: 'folder'
    });
    assert.deepEqual(makePisiMergeRequest({ ...base, placement: 'root', folderName: 'Eski' }), { projectFolder: '/p', sourceFolder: '/k', placement: 'root' });
    assert.equal(makePisiMergeRequest({ ...base, placement: 'beside' }).placement, 'folder');
    assert.equal(makePisiMergeRequest({ ...base, folderName: 'x'.repeat(300) }).folderName.length, 200);
});

test('Integrity bulguları: önceden olan, kaynaktan gelen ve yeni olan ayrılır (BV8)', () => {
    const before = [{ code: 'document-sidecar-missing', path: 'Eski.node', entityId: 'node_old' }];
    const after = [
        before[0],
        // The source had it: same code and id.
        { code: 'task-note-missing', path: '.pisi/tasks.json', entityId: 'task_src' },
        // The source had it at `Bozuk.node`; the merge put it under `Kaynak/`.
        { code: 'document-unreadable', path: 'Kaynak/Bozuk.node', entityId: null },
        // Same code, another id: new.
        { code: 'task-note-missing', path: '.pisi/tasks.json', entityId: 'task_other' },
        // Same path, another code: new.
        { code: 'map-reference-missing', path: 'Kaynak/Bozuk.node', entityId: null }
    ];
    const sourceFindings = [
        { code: 'task-note-missing', path: '.pisi/tasks.json', entityId: 'task_src' },
        { code: 'document-unreadable', path: 'Bozuk.node', entityId: null },
        // Only in the source (its trash is not merged): not after.
        { code: 'trash-manifest-invalid', path: '.pisi/trash/items/x', entityId: null }
    ];
    const sorted = classifyPisiMergeFindings({ before, after, sourceFindings });
    assert.deepEqual(sorted.existing, [after[0]]);
    assert.deepEqual(sorted.fromSource, [after[1], after[2]]);
    assert.deepEqual(sorted.fresh, [after[3], after[4]]);
    // A path that only ends like the source's path is not the source's.
    assert.equal(classifyPisiMergeFindings({ after: [{ code: 'document-unreadable', path: 'Kaynak/EskiBozuk.node' }], sourceFindings }).fresh.length, 1);
    // Without the source's audit nothing is counted as the source's; nothing is lost either.
    const blind = classifyPisiMergeFindings({ before, after, sourceFindings: null });
    assert.equal(blind.fromSource.length, 0);
    assert.equal(blind.existing.length + blind.fresh.length, after.length);
    assert.deepEqual(classifyPisiMergeFindings(), { existing: [], fromSource: [], fresh: [] });
});
