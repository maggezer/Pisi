// Task tags and the [[Not]] links of a task title on the phone
// (pisi-error.md §5h, docs/task-plan.md G6): rows show them, the detail sheet
// edits the tags and opens the linked notes. Only tasks.json is written.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app/app.mjs';
import { findLinkedNote, getTaskTitleLinks } from '../src/screens/tasks/task-links.mjs';
import { getTaskTagAddition, getTaskTagRemoval, getTaskTagSuggestions } from '../src/screens/tasks/task-edit.mjs';
import { NOW, TODAY, createMemoryProject, noteFile, storeJson } from './data-helpers.mjs';
import { createFakePlatform, createFakeStorage, createFakeSystemTheme } from './helpers.mjs';

let app;
let root;

const EV_ID = 'node_00000000-0000-4000-8000-0000000000e1';
const record = (id, title, fields = {}) => ({
    id: `task_00000000-0000-4000-9000-${String(id).padStart(12, '0')}`,
    title,
    tags: [],
    status: 'todo',
    priority: 3,
    dueDate: TODAY,
    dueTime: null,
    repeat: 'none',
    completionOffsetDays: null,
    reminderMode: 'none',
    reminderAt: null,
    dependencies: [],
    manualOrder: id,
    noteId: null,
    diaryDate: TODAY,
    durationMinutes: 0,
    actualMinutes: 0,
    completions: [],
    createdAt: '2026-11-01T08:00:00.000Z',
    updatedAt: '2026-11-01T08:00:00.000Z',
    completedAt: null,
    completedOn: null,
    ...fields
});
const TASKS = [
    record(1, '[[Ev]] için [[Ev#blk_a]] faturayı öde, [[Yok]]', { tags: ['ev', 'fatura', 'aylık', 'para'] }),
    record(2, 'Rapor', { tags: ['iş', 'ev'], deneme: 'korunur' }),
    record(3, 'Sunum', { tags: ['iş'] })
];
const FILES = {
    '.pisi/tasks.json': storeJson({ version: 2, updatedAt: null, tasks: TASKS }),
    'Ev.node': noteFile({ id: EV_ID, title: 'Ev' })
};

async function start(files = FILES) {
    const platform = createFakePlatform();
    const memory = createMemoryProject(files);
    app = createApp({
        root,
        platform,
        storage: createFakeStorage(),
        systemTheme: createFakeSystemTheme(),
        deviceLanguage: 'tr-TR',
        project: memory.project,
        now: () => new Date(NOW),
        onError: (error) => {
            throw error;
        }
    });
    await app.ready;
    app.router.selectTab('tasks');
    return { ...memory, platform };
}

const $ = (selector) => root.querySelector(selector);
const all = (selector) => [...root.querySelectorAll(selector)];
const tap = (selector) => $(selector).click();
const settle = () => vi.advanceTimersByTimeAsync(0);
const rowValue = (field) => $(`[role="dialog"] [data-task-field="${field}"] .pisi-row-value`)?.textContent ?? null;
const storedTasks = (driver) => JSON.parse(driver.snapshot()['.pisi/tasks.json']).tasks;
const stored = (driver, index) => storedTasks(driver).find((task) => task.id === TASKS[index].id);
const taskWrites = (driver) => driver.calls.filter(([name, key]) => name === 'rename' && String(key).includes('tasks.json')).length;
const fileWrites = (driver) => driver.calls.filter(([name]) => name === 'rename').length;
const snackbar = () => $('.pisi-snackbar-message')?.textContent ?? null;
const tagNames = () => all('[data-sheet="task-tags"] .pisi-task-tags-name').map((tag) => tag.textContent);

function addTag(text) {
    const input = $('[data-task-input="tag"]');
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    $('.pisi-task-tags-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    root = document.createElement('div');
    document.body.append(root);
});

afterEach(() => {
    app?.destroy();
    root.remove();
    vi.useRealTimers();
});

describe('Görev satırı: etiketler ve bağlantılar (§5h)', () => {
    it('başlıktaki [[Not]] notun adıyla okunur; etiketler satırın sonunda, üçten fazlası +n', async () => {
        await start();
        const row = $(`[data-task="${TASKS[0].id}"]`);
        expect(row.querySelector('.pisi-task-title').textContent).toBe('Ev için Ev faturayı öde, Yok');
        expect([...row.querySelectorAll('.pisi-task-title-link')].map((link) => link.textContent)).toEqual(['Ev', 'Ev', 'Yok']);
        // The link is not a control inside the row's button.
        expect(row.querySelector('.pisi-task-body button, .pisi-task-body a')).toBe(null);
        expect([...row.querySelectorAll('.pisi-task-meta-tag')].map((tag) => tag.textContent)).toEqual(['#ev', '#fatura', '#aylık', '+1']);

        // The Pisi tab draws the same row.
        app.router.selectTab('pisi');
        const pisiRow = $(`[data-screen="pisi"] [data-task="${TASKS[1].id}"]`);
        expect([...pisiRow.querySelectorAll('.pisi-task-meta-tag')].map((tag) => tag.textContent)).toEqual(['#iş', '#ev']);
    });
});

describe('Görev detayı: bağlantılı notlar (§5h)', () => {
    it('her bağlantılı not bir satırdır; dokununca not açılır, olmayan not söylenir', async () => {
        const { platform } = await start();
        tap(`[data-task-open="${TASKS[0].id}"]`);
        // The title field keeps the written text.
        expect($('[data-task-field="title"]').value).toBe(TASKS[0].title);
        expect(all('[role="dialog"] [data-task-link]').map((row) => row.getAttribute('aria-label'))).toEqual([
            'Bağlantılı notu aç: Ev',
            'Bağlantılı notu aç: Yok'
        ]);
        tap('[data-task-link="Yok"]');
        await settle();
        expect(snackbar()).toBe('Bağlantının gösterdiği not bulunamadı.');
        expect($('[role="dialog"]')).not.toBe(null);

        tap('[data-task-link="Ev"]');
        expect($('[role="dialog"]')).toBe(null);
        expect(app.router.getState()).toMatchObject({ tab: 'tasks', stack: ['note'], note: { path: 'Ev.node', title: 'Ev' } });
        platform.pressBack();
        expect($('[data-screen="tasks"]')).not.toBe(null);
    });

    it('başlık değişince bağlantı satırları da değişir', async () => {
        const { driver } = await start();
        tap(`[data-task-open="${TASKS[2].id}"]`);
        expect(all('[role="dialog"] [data-task-link]')).toEqual([]);
        const title = $('[data-task-field="title"]');
        title.value = 'Sunum [[Ev]]';
        title.dispatchEvent(new Event('change', { bubbles: true }));
        await settle();
        expect(stored(driver, 2).title).toBe('Sunum [[Ev]]');
        expect(all('[role="dialog"] [data-task-link]').map((row) => row.dataset.taskLink)).toEqual(['Ev']);
    });
});

describe('Görev detayı: etiketler (§5h)', () => {
    it('Etiketler satırı etiketleri gösterir ve kendi sheet’ini açar; geri tuşu önce onu kapatır', async () => {
        const { platform } = await start();
        tap(`[data-task-open="${TASKS[1].id}"]`);
        expect(rowValue('tags')).toBe('#iş #ev');
        tap('[data-task-field="tags"]');
        expect($('[data-sheet="task-tags"] .pisi-sheet-title').textContent).toBe('Etiketler');
        expect(tagNames()).toEqual(['#iş', '#ev']);
        // Suggestions: the other tasks' tags this one does not have, most used first.
        expect(all('[data-tag-suggestion]').map((button) => button.dataset.tagSuggestion)).toEqual(['aylık', 'fatura', 'para']);
        platform.pressBack();
        expect($('[data-sheet="task-tags"]')).toBe(null);
        expect($('[role="dialog"] .pisi-sheet-title').textContent).toBe('Görev');
        expect(document.activeElement.dataset.taskField).toBe('tags');
    });

    it('yazılan etiket eklenir, öneriden eklenir ve kaldırılır; yalnız tasks.json yazılır, öbür alanlar korunur (V3, V5)', async () => {
        const { driver } = await start();
        const before = fileWrites(driver);
        tap(`[data-task-open="${TASKS[1].id}"]`);
        tap('[data-task-field="tags"]');

        addTag('#Proje.Mobil');
        await settle();
        expect(stored(driver, 1).tags).toEqual(['iş', 'ev', 'Proje.Mobil']);
        expect(stored(driver, 1).deneme).toBe('korunur');
        expect($('[data-task-input="tag"]').value).toBe('');
        expect(tagNames()).toEqual(['#iş', '#ev', '#Proje.Mobil']);

        tap('[data-tag-suggestion="fatura"]');
        await settle();
        expect(stored(driver, 1).tags).toEqual(['iş', 'ev', 'Proje.Mobil', 'fatura']);

        $('[data-task-tag="ev"] [data-action="remove-tag"]').click();
        await settle();
        expect(stored(driver, 1).tags).toEqual(['iş', 'Proje.Mobil', 'fatura']);
        expect(tagNames()).toEqual(['#iş', '#Proje.Mobil', '#fatura']);
        expect(fileWrites(driver) - before).toBe(3);
        expect(taskWrites(driver)).toBe(3);

        // The other tasks keep their tags.
        expect(stored(driver, 0).tags).toEqual(TASKS[0].tags);
    });

    it('geçersiz etiket söylenir ve yazılmaz; var olan etiket (büyük küçük harf farkıyla) yeniden yazılmaz (V4)', async () => {
        const { driver } = await start();
        const before = taskWrites(driver);
        tap(`[data-task-open="${TASKS[1].id}"]`);
        tap('[data-task-field="tags"]');

        addTag('iki kelime');
        await settle();
        expect($('.pisi-task-tags-error').textContent).toBe('Etiket yalnız harf, rakam, _ ve - içerir; düzeyler nokta ile ayrılır.');
        expect($('[data-task-input="tag"]').getAttribute('aria-invalid')).toBe('true');
        expect($('[data-task-input="tag"]').value).toBe('iki kelime');

        addTag('İŞ');
        await settle();
        expect($('.pisi-task-tags-error').hidden).toBe(true);
        expect(taskWrites(driver)).toBe(before);
    });

    it('etiket yazılırken başka bir görev değişse de alan ve yazılan metin yerinde kalır', async () => {
        await start();
        tap(`[data-task-open="${TASKS[1].id}"]`);
        tap('[data-task-field="tags"]');
        const input = $('[data-task-input="tag"]');
        input.focus();
        input.value = 'yazılıyor';
        $(`[data-task-toggle="${TASKS[2].id}"]`).click();
        await settle();
        expect($('[data-task-input="tag"]')).toBe(input);
        expect(input.value).toBe('yazılıyor');
        expect(document.activeElement).toBe(input);
    });
});

describe('Etiket ve bağlantı kuralları', () => {
    it('etiket notun etiket kuralına uyar, en çok 20 olur; kaldırma büyük küçük harfe bakmaz', () => {
        const task = { tags: ['ev'] };
        expect(getTaskTagAddition(task, '  #yeni ')).toEqual({ patch: { tags: ['ev', 'yeni'] } });
        expect(getTaskTagAddition(task, 'EV')).toEqual({ patch: null });
        expect(getTaskTagAddition(task, 'a b')).toEqual({ error: 'invalid' });
        expect(getTaskTagAddition(task, '')).toEqual({ error: 'invalid' });
        const full = { tags: Array.from({ length: 20 }, (_, index) => `e${index}`) };
        expect(getTaskTagAddition(full, 'fazla')).toEqual({ error: 'limit' });
        expect(getTaskTagRemoval(task, 'EV')).toEqual({ tags: [] });
        expect(getTaskTagRemoval(task, 'yok')).toBe(null);
        expect(
            getTaskTagSuggestions(
                { id: 'a', tags: ['ev'] },
                [
                    { id: 'b', tags: ['iş', 'Ev'] },
                    { id: 'c', tags: ['iş', 'okul'] }
                ],
                2
            )
        ).toEqual(['iş', 'okul']);
    });

    it('başlığın bağlantıları tekilleşir; not başlıkla (masaüstünün başlık kimliğiyle) bulunur', () => {
        expect(getTaskTitleLinks('[[Ev]] ve [[ ev #blk_a]] ile [[İş Planı]]')).toEqual([
            { title: 'Ev', block: '' },
            { title: 'İş Planı', block: '' }
        ]);
        const notes = [
            { key: 'b.node', title: 'iş  planı' },
            { key: 'a.node', title: 'İş Planı' }
        ];
        expect(findLinkedNote(notes, 'İş Planı')?.key).toBe('b.node');
        expect(findLinkedNote(notes, 'Yok')).toBe(null);
    });
});
