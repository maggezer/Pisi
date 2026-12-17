// The diary feed on the phone (shared/diary-feed.mjs, screens/diaries/index.mjs):
// every diary day newest first with only what the user wrote, read-only, opened
// from the Pisi tab's menu; a day's date opens that day on the Pisi tab.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makePisiDiaryTaskSectionHtml } from '../../shared/task-diary.mjs';
import { createApp } from '../src/app/app.mjs';
import { createExternalSource } from '../src/data/external-source.mjs';
import { NOW, createMemoryProject, json, noteFile, paragraph } from './data-helpers.mjs';
import { createFakePlatform, createFakeStorage, createFakeSystemTheme } from './helpers.mjs';

const TASK = 'task_0b6a3c1e-0000-4000-8000-000000000001';
const diary = (date, content) => ({
    [`diary/${date}.node`]: noteFile({
        id: `node_${date.replaceAll('-', '')}`,
        title: `${date.slice(8)}-${date.slice(5, 7)}-${date.slice(0, 4)}`,
        content,
        pisi: { parentMap: 'diary', diaryDate: date }
    })
});
const sheet =
    '<div class="pisi-editor-block pisi-sheet-block" data-pisi-block-id="blk_s"><table data-pisi-sheet=""><tbody><tr><td>7</td></tr></tbody></table></div>';

function files(days = 3) {
    const result = { 'diary/.pisi-diary': 'Bu klasör PISI diary özelliği tarafından yönetilir.\n', '.pisi/tasks.json': json({ version: 2, tasks: [] }) };
    for (let day = 1; day <= days; day += 1) {
        const date = `2026-11-${String(day).padStart(2, '0')}`;
        Object.assign(result, diary(date, paragraph(`blk_${day}`, `Gün ${day}`)));
    }
    return result;
}

describe('günlük akışı: veri', () => {
    it('yeniden eskiye sayfalar, görev bölümünü göstermez, yalnız görevli günü atlar, hiçbir şey yazmaz', async () => {
        const { project, driver } = createMemoryProject({
            ...files(3),
            ...diary('2026-11-02', `${paragraph('blk_2', 'İkinci')}${makePisiDiaryTaskSectionHtml('2026-11-02', [TASK])}`),
            ...diary('2026-11-04', `<div><br></div>${makePisiDiaryTaskSectionHtml('2026-11-04', [TASK])}`)
        });
        const first = await project.diary.readFeed({ limit: 2 });
        expect(first.days.map((day) => day.date)).toEqual(['2026-11-03', '2026-11-02']);
        expect(first.days[1].html).toBe(paragraph('blk_2', 'İkinci'));
        expect(first.days[1].key).toBe('diary/2026-11-02.node');
        expect(first.next).toBe('2026-11-02');
        const second = await project.diary.readFeed({ before: first.next, limit: 2 });
        expect(second).toMatchObject({ days: [{ date: '2026-11-01' }], next: null });
        expect(driver.calls.filter(([name]) => name === 'write' || name === 'rename')).toEqual([]);
    });

    it('okunamayan gün gizlenmez, işaretlenir', async () => {
        const { project } = createMemoryProject({ ...files(1), 'diary/2026-11-05.node': '{ bozuk' });
        const feed = await project.diary.readFeed();
        expect(feed.days.map((day) => [day.date, Boolean(day.unreadable)])).toEqual([
            ['2026-11-05', true],
            ['2026-11-01', false]
        ]);
    });
});

let app;
let root;

async function start(projectFiles) {
    const memory = createMemoryProject(projectFiles);
    app = createApp({
        root,
        platform: createFakePlatform(),
        storage: createFakeStorage(),
        systemTheme: createFakeSystemTheme(),
        deviceLanguage: 'tr-TR',
        project: memory.project,
        now: () => new Date(NOW),
        onError: (error) => memory.errors.push(error)
    });
    await app.ready;
    await settle();
    return memory;
}

const $ = (selector) => root.querySelector(selector);
const all = (selector) => [...root.querySelectorAll(selector)];
const settle = async () => {
    for (let round = 0; round < 4; round += 1) await vi.advanceTimersByTimeAsync(0);
    await app?.whenExternalSettled();
    await vi.advanceTimersByTimeAsync(0);
};
const days = () => all('.pisi-diaries-day').map((day) => day.dataset.date);

async function openFeed() {
    $('[data-action="launcher"]').click();
    $('[data-menu="diaries"]').click();
    await settle();
}

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    root = document.createElement('div');
    document.body.append(root);
});

afterEach(() => {
    app?.destroy();
    app = null;
    root.remove();
    vi.useRealTimers();
});

describe('günlük akışı: ekran', () => {
    it('Pisi menüsünden açılır; günler yeniden eskiye, uzun tarihle ve salt okunur; Sheet kart olarak görünür', async () => {
        await start({
            ...files(3),
            ...diary('2026-11-03', `${paragraph('blk_3', 'Üçüncü <b>gün</b>')}${sheet}${makePisiDiaryTaskSectionHtml('2026-11-03', [TASK])}`)
        });
        await openFeed();
        expect(app.router.getState().stack).toEqual(['diaries']);
        expect($('.pisi-header h1')?.textContent).toBe('Günlükler');
        expect(days()).toEqual(['2026-11-03', '2026-11-02', '2026-11-01']);
        expect(all('.pisi-diaries-date').map((button) => button.textContent)).toEqual(['Salı, 3 Kasım', 'Pazartesi, 2 Kasım', 'Pazar, 1 Kasım']);
        const third = $('.pisi-diaries-day[data-date="2026-11-03"]');
        expect(third.querySelector('.pisi-note-block').textContent).toBe('Üçüncü gün');
        expect(third.querySelector('[data-protected="sheet"]')).not.toBe(null);
        expect(third.querySelector('[data-protected="diary-tasks"]')).toBe(null);
        expect(root.querySelectorAll('.pisi-diaries-list [contenteditable]').length).toBe(0);
        expect($('[data-action="more"]')).toBe(null);
    });

    it('günün tarihine dokununca o gün Pisi sekmesinde açılır', async () => {
        await start(files(2));
        await openFeed();
        $('.pisi-diaries-date[data-day="2026-11-01"]').click();
        await settle();
        expect(app.router.getState()).toMatchObject({ tab: 'pisi', stack: [], selectedDate: '2026-11-01' });
    });

    it('bir sayfadan fazla gün "Daha eski günlükler" ile gelir; günlüğü olmayan projede boş durum görünür', async () => {
        await start(files(25));
        await openFeed();
        expect(days()).toHaveLength(20);
        expect(days()[0]).toBe('2026-11-25');
        $('[data-action="more"]').click();
        await settle();
        expect(days()).toHaveLength(25);
        expect(days().at(-1)).toBe('2026-11-01');
        expect($('[data-action="more"]')).toBe(null);
        app.destroy();
        root.replaceChildren();
        await start({});
        await openFeed();
        expect($('.pisi-diaries-message .pisi-empty-title')?.textContent).toBe('Henüz yazılmış bir günlük yok');
    });

    it('masaüstünden gelen günlük değişikliği akışta görünür', async () => {
        const memory = await start(files(2));
        await openFeed();
        const external = createExternalSource(memory.project, { now: () => new Date(NOW) });
        await external.setBlockText('diary/2026-11-02.node', 'blk_2', 'Masaüstünde yazıldı');
        await settle();
        expect($('.pisi-diaries-day[data-date="2026-11-02"] .pisi-note-block').textContent).toBe('Masaüstünde yazıldı');
    });
});
