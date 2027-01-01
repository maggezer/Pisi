import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app/app.mjs';
import { getDiaryDay, getNotePreview, groupNotes } from '../src/screens/notes/list-model.mjs';
import { createVirtualList } from '../src/ui/virtual-list.mjs';
import { buildNoteTree, listTreeRows } from '../src/screens/notes/note-tree.mjs';
import { createExternalSource } from '../src/data/external-source.mjs';
import { NOW, TODAY, createMemoryProject, json, noteFile, paragraph } from './data-helpers.mjs';
import { createFakePlatform, createFakeStorage, createFakeSystemTheme } from './helpers.mjs';

let app;
let root;

const note = (id, title, text, updatedAt, pisi = {}) =>
    noteFile({ id, title, content: text.map((line, index) => paragraph(`${id}_${index}`, line)).join(''), pisi: { updatedAt, ...pisi } });
const FILES = {
    'Işık.node': note('node_1', 'Işık', ['Gündem', 'Mobil veri katmanı'], '2026-11-10T08:00:00.000Z'),
    'İstanbul gezisi.node': note('node_2', 'İstanbul gezisi', ['Vapur saatleri'], '2026-11-13T08:00:00.000Z'),
    'Plan.node': note('node_3', 'Plan', ['ışık hızında bitecek'], '2025-12-30T08:00:00.000Z'),
    'Boş.node': note('node_4', 'Boş', [], '2026-11-01T08:00:00.000Z'),
    [`diary/${TODAY}.node`]: note('node_5', '14-11-2026', ['Bugün yürüdüm'], '2026-11-14T06:00:00.000Z', { parentMap: 'diary', diaryDate: TODAY })
};

const $ = (selector) => root.querySelector(selector);
const all = (selector) => [...root.querySelectorAll(selector)];
const titles = () => all('.pisi-note-card-title').map((title) => title.textContent);
const settle = () => vi.advanceTimersByTimeAsync(0);

async function start(files = FILES, storage = createFakeStorage()) {
    const memory = createMemoryProject(files);
    const errors = [];
    app = createApp({
        root,
        platform: createFakePlatform(),
        storage,
        systemTheme: createFakeSystemTheme(),
        deviceLanguage: 'tr-TR',
        project: memory.project,
        now: () => new Date(NOW),
        onError: (error) => errors.push(error)
    });
    await app.ready;
    app.router.selectTab('notes');
    return { ...memory, errors };
}

function search(text) {
    const input = $('#pisi-notes-search');
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
}

beforeEach(() => {
    vi.useFakeTimers();
    root = document.createElement('div');
    document.body.append(root);
});

afterEach(() => {
    app?.destroy();
    app = null;
    root.remove();
    vi.useRealTimers();
});

describe('Notlar sekmesi', () => {
    it('notlar adına göre sıralanır; satırda yalnız başlık ve aralıklı önizleme vardır, tarih yoktur', async () => {
        await start();
        expect($('.pisi-header-title').textContent).toBe('Notlar');
        expect(titles()).toEqual(['Boş', 'Işık', 'İstanbul gezisi', 'Plan']);
        const card = $('[data-note="Işık.node"]');
        expect(card.querySelector('.pisi-note-card-preview').textContent).toBe('Gündem Mobil veri katmanı');
        expect($('[data-note="Boş.node"] .pisi-note-card-preview').textContent).toBe('Boş not');
        expect([...card.children].map((child) => child.className)).toEqual(['pisi-note-card-title', 'pisi-note-card-preview']);
        expect(root.innerHTML).not.toMatch(/pin|sabit/i);
    });

    it('filtre: Notlar ve Günlükler; her birinde kaç tane olduğu yazar', async () => {
        await start();
        expect(all('.pisi-notes-filter [role="radio"]').map((option) => option.textContent)).toEqual(['Notlar 4', 'Günlükler 1']);
        expect($('.pisi-notes-filter [data-value="notes"]').getAttribute('aria-checked')).toBe('true');
        $('.pisi-notes-filter [data-value="diary"]').click();
        await settle();
        expect($('.pisi-notes-filter [data-value="diary"]').getAttribute('aria-checked')).toBe('true');
        expect(titles()).toEqual([]);
        expect(all('.pisi-diaries-date').map((date) => date.textContent)).toEqual(['Cumartesi, 14 Kasım']);
        expect($('[data-action="new-note"]').hidden).toBe(true);
        $('.pisi-notes-filter [data-value="notes"]').click();
        expect(titles()).toHaveLength(4);
        expect($('.pisi-diaries-feed').hidden).toBe(true);
        expect($('[data-action="new-note"]').hidden).toBe(false);
    });

    it('arama başlıkta ve metinde, Türkçe harf kurallarıyla eşleştirir; başlık eşleşmesi önce gelir', async () => {
        await start();
        search('IŞIK');
        expect(titles()).toEqual(['Işık', 'Plan']);
        search('istanbul');
        expect(titles()).toEqual(['İstanbul gezisi']);
        // Masaüstünün katlama kuralı (shared/search-text.mjs) büyük I'yı da i ile eşler.
        search('ISTANBUL');
        expect(titles()).toEqual(['İstanbul gezisi']);
        search('xyzzy');
        expect($('[data-notes="empty"] .pisi-empty-title').textContent).toBe('Aramayla eşleşen not yok.');
        search('yürüdüm');
        // Sayılar aramanın bulduklarını sayar.
        expect(all('.pisi-notes-filter .pisi-segment-count').map((count) => count.textContent)).toEqual(['0', '1']);
        expect(titles()).toEqual([]);
        $('[data-action="clear-search"]').click();
        expect($('#pisi-notes-search').value).toBe('');
        expect(titles()).toHaveLength(4);
    });

    it('2.000 notta yalnız ekrana yakın satırlar çizilir', async () => {
        const files = Object.fromEntries(
            Array.from({ length: 2000 }, (_, index) => [
                `Not ${index}.node`,
                note(`node_${index}`, `Not ${index}`, ['metin'], new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString())
            ])
        );
        await start(files);
        const list = $('.pisi-virtual');
        expect(list.style.getPropertyValue('--pisi-virtual-count')).toBe('2000');
        expect(all('.pisi-note-card').length).toBeGreaterThan(5);
        expect(all('.pisi-note-card').length).toBeLessThan(40);
        expect(titles()[0]).toBe('Not 0');
        expect($('.pisi-virtual-row').getAttribute('aria-setsize')).toBe('2000');
    });

    it('boş projede boş durum ve "Yeni not" düğmesi vardır', async () => {
        await start({});
        expect($('[data-notes="empty"] .pisi-empty-title').textContent).toBe('Henüz not yok.');
        expect($('[data-action="new-note"]').textContent).toBe('Yeni not');
    });

    it('yeni not: başlık sorulur, boş başlıkla oluşmaz; oluşan not masaüstü biçimindedir ve açılır', async () => {
        const { driver } = await start();
        $('[data-action="new-note"]').click();
        expect($('[role="dialog"] .pisi-sheet-title').textContent).toBe('Yeni not');
        const input = $('#pisi-new-note-title');
        expect(document.activeElement).toBe(input);
        const create = $('[data-action="create-note"]');
        expect(create.disabled).toBe(true);
        input.value = '   ';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        expect(create.disabled).toBe(true);
        input.value = 'Alışveriş listesi';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        // Yazarken başka bir çizim sheet'i yeniden kurmaz.
        app.router.setSelectedDate('2026-11-20');
        expect($('#pisi-new-note-title')).toBe(input);
        create.click();
        await settle();

        const written = JSON.parse(driver.snapshot()['Alışveriş listesi.node']);
        expect(written).toEqual({
            pisi: {
                version: 1,
                type: 'node',
                id: 'node_00000000-0000-4000-8000-000000000001',
                title: 'Alışveriş listesi',
                sidecar: 'inv_Alışveriş listesi__node_00000000-0000-4000-8000-000000000001',
                createdAt: NOW.toISOString(),
                updatedAt: NOW.toISOString(),
                parentMap: 'none'
            },
            content: ''
        });
        expect(app.router.getState()).toMatchObject({ stack: ['note'], overlays: [], note: { path: 'Alışveriş listesi.node', title: 'Alışveriş listesi' } });
        expect($('.pisi-header-title').textContent).toBe('Alışveriş listesi');
        expect($('.pisi-note-block').dataset.placeholder).toBe('Yazmaya başla…');

        app.handleBack();
        await settle();
        expect(titles()).toContain('Alışveriş listesi');
    });

    it('karta dokununca not açılır; geri tuşu listeye, aramaya ve filtreye döner', async () => {
        await start();
        search('ışık');
        $('[data-note="Plan.node"]').click();
        await settle();
        expect($('[data-screen="note"] .pisi-note-block').textContent).toBe('ışık hızında bitecek');
        app.handleBack();
        expect($('#pisi-notes-search').value).toBe('ışık');
        expect(titles()).toEqual(['Işık', 'Plan']);
    });
});

const MAP = 'map_yol';
const SIDECAR = `nd_Yol Haritası__${MAP}`;
const edge = (id, sourceId, targetId) => ({
    id,
    sourceId,
    targetId,
    type: 'down-hub',
    sourceRole: 'down-hub',
    targetRole: 'up-hub',
    direction: 'directed',
    createdAt: '2026-11-01T08:00:00.000Z',
    updatedAt: '2026-11-01T08:00:00.000Z'
});
const AT = '2026-11-10T08:00:00.000Z';
const TREE_FILES = {
    'Zarf.node': note('node_z', 'Zarf', ['kökte'], AT),
    'Çanta.node': note('node_c', 'Çanta', ['kökte'], AT),
    'İş/Rapor.node': note('node_r', 'Rapor', ['klasörde'], AT),
    'İş/Eski/Arşiv.node': note('node_a', 'Arşiv', ['derinde'], AT),
    'Yol Haritası.map': json({
        pisi: { version: 1, type: 'map', id: MAP, title: 'Yol Haritası', sidecar: SIDECAR, createdAt: AT, updatedAt: AT },
        map: {
            nodes: [],
            references: [],
            relationshipViews: [{ relationshipId: 'edge_1', sourcePort: 'bottom', targetPort: 'top' }],
            collapsedHubs: [],
            camera: { x: 0, y: 0, zoom: 1 }
        }
    }),
    [`${SIDECAR}/Alt.node`]: note('node_alt', 'Alt', ['alt not'], AT, { parentMap: MAP }),
    [`${SIDECAR}/Kök.node`]: note('node_kok', 'Kök', ['harita kökü'], AT, { parentMap: MAP }),
    '.pisi/relationships.json': json({ version: 1, relationships: [edge('edge_1', 'node_kok', 'node_alt')] })
};
const rowTitles = () => all('.pisi-tree-row').map((row) => row.querySelector('.pisi-tree-branch-title, .pisi-note-card-title, .pisi-tree-message').textContent);
const toggle = async (id) => {
    all('[data-toggle]')
        .find((button) => button.dataset.toggle === id)
        .click();
    for (let round = 0; round < 4; round += 1) await settle();
};

describe('Notlar sekmesi: ağaç', () => {
    it('önce klasörler, sonra harita ve notlar Türkçe ada göre; dal dokununca açılır ve kapanır, hiçbir şey yazılmaz', async () => {
        const { driver } = await start(TREE_FILES);
        const before = driver.snapshot();
        expect(rowTitles()).toEqual(['İş', 'Çanta', 'Yol Haritası', 'Zarf']);
        expect($('[data-toggle="İş"]').getAttribute('aria-label')).toBe('İş, klasör');
        expect($('[data-toggle="Yol Haritası.map"]').getAttribute('aria-label')).toBe('Yol Haritası, harita');

        await toggle('İş');
        expect(rowTitles()).toEqual(['İş', 'Eski', 'Rapor', 'Çanta', 'Yol Haritası', 'Zarf']);
        expect($('[data-toggle="İş"]').getAttribute('aria-expanded')).toBe('true');
        await toggle('İş/Eski');
        expect(rowTitles().slice(0, 4)).toEqual(['İş', 'Eski', 'Arşiv', 'Rapor']);
        expect(all('.pisi-tree-row').map((row) => row.style.getPropertyValue('--pisi-tree-level'))).toEqual(['0', '1', '2', '1', '0', '0', '0']);
        await toggle('İş');
        expect(rowTitles()).toEqual(['İş', 'Çanta', 'Yol Haritası', 'Zarf']);
        expect(driver.snapshot()).toEqual(before);
    });

    it('haritanın notları altındadır; hiyerarşiyle bağlı not üst notun altında açılır; nota dokunmak notu açar', async () => {
        await start(TREE_FILES);
        await toggle('Yol Haritası.map');
        expect(rowTitles()).toEqual(['İş', 'Çanta', 'Yol Haritası', 'Kök', 'Zarf']);
        expect($('.pisi-tree-children').getAttribute('aria-label')).toBe('Kök, alt notlar');
        $('.pisi-tree-children').focus();
        await toggle('Yol Haritası.map/node_kok');
        expect(rowTitles()).toEqual(['İş', 'Çanta', 'Yol Haritası', 'Kök', 'Alt', 'Zarf']);
        // Ekran okuyucu ve klavye aynı düğmede kalır.
        expect(document.activeElement.dataset.toggle).toBe('Yol Haritası.map/node_kok');
        $(`[data-note="${SIDECAR}/Alt.node"]`).click();
        await settle();
        expect(app.router.getState().note.path).toBe(`${SIDECAR}/Alt.node`);
    });

    it('açık dallar uygulama kapanınca da kalır; arama bütün notlarda düz liste verir, silinince ağaç döner', async () => {
        const storage = createFakeStorage();
        await start(TREE_FILES, storage);
        await toggle('Yol Haritası.map');
        app.destroy();
        await start(TREE_FILES, storage);
        for (let round = 0; round < 4; round += 1) await settle();
        expect(rowTitles()).toEqual(['İş', 'Çanta', 'Yol Haritası', 'Kök', 'Zarf']);
        search('alt');
        expect(titles()).toEqual(['Alt']);
        expect(all('[data-toggle]')).toEqual([]);
        $('[data-action="clear-search"]').click();
        expect(rowTitles()).toEqual(['İş', 'Çanta', 'Yol Haritası', 'Kök', 'Zarf']);
    });

    it('ilişki başka cihazda değişince açık harita yenilenir', async () => {
        const { project } = await start(TREE_FILES);
        await toggle('Yol Haritası.map');
        await createExternalSource(project, { now: () => new Date(NOW) }).put('.pisi/relationships.json', json({ version: 1, relationships: [] }));
        await app.whenExternalSettled();
        for (let round = 0; round < 4; round += 1) await settle();
        expect(rowTitles()).toEqual(['İş', 'Çanta', 'Yol Haritası', 'Alt', 'Kök', 'Zarf']);
    });

    it('notu olmayan harita bunu söyler; haritası olmayan yan klasördeki not gizlenmez', async () => {
        const files = { ...TREE_FILES };
        for (const key of Object.keys(files)) if (key.startsWith(SIDECAR)) delete files[key];
        files['nd_Kayıp__map_yok/Yetim.node'] = note('node_y', 'Yetim', ['x'], AT);
        await start(files);
        await toggle('Yol Haritası.map');
        expect(rowTitles()).toEqual(['İş', 'Çanta', 'Yetim', 'Yol Haritası', 'Bu haritada not yok.', 'Zarf']);
    });

    it('okunamayan harita dalı yerinde söylenir, okunmamış olanın altı boştur', () => {
        const tree = buildNoteTree({ notes: [], maps: [{ key: 'A.map', id: 'map_a' }] });
        const open = new Set(['A.map']);
        const rows = (branches) => listTreeRows(tree, { open, branches, getNote: () => null }).map((row) => row.type);
        expect(rows(new Map())).toEqual(['map']);
        expect(rows(new Map([['A.map', null]]))).toEqual(['map', 'failed']);
    });
});

describe('Notlar sekmesi: günlükler', () => {
    it('arama yalnız eşleşen günleri bırakır; günün başlığı o günü Pisi sekmesinde açar', async () => {
        const day = (date, text) => ({
            [`diary/${date}.node`]: note(`node_${date}`, date, [text], AT, { parentMap: 'diary', diaryDate: date })
        });
        await start({ ...day('2026-11-10', 'Vapura bindim'), ...day('2026-11-11', 'Evdeydim'), ...day('2026-11-12', 'Yine vapur') });
        $('.pisi-notes-filter [data-value="diary"]').click();
        const settled = async () => {
            for (let round = 0; round < 4; round += 1) await settle();
        };
        const shown = () => all('.pisi-diaries-day').map((item) => item.dataset.date);
        await settled();
        expect(shown()).toEqual(['2026-11-12', '2026-11-11', '2026-11-10']);
        search('vapur');
        await settled();
        expect(shown()).toEqual(['2026-11-12', '2026-11-10']);
        search('xyzzy');
        expect($('.pisi-diaries-feed').hidden).toBe(true);
        expect($('[data-notes="empty"]').hidden).toBe(false);
        $('[data-action="clear-search"]').click();
        await settled();
        expect(shown()).toHaveLength(3);
        $('.pisi-diaries-date[data-day="2026-11-11"]').click();
        expect(app.router.getState()).toMatchObject({ tab: 'pisi', stack: [] });
        expect($('[data-home="title"] time').getAttribute('datetime')).toBe('2026-11-11');
    });
});

describe('not listesi kuralları', () => {
    const notes = [
        { key: 'a', kind: 'note', title: 'A', preview: 'bir\niki\n\nüç', written: true },
        { key: 'b', kind: 'diary', title: 'B', preview: '', written: true },
        { key: 'c', kind: 'diary', title: 'C', preview: '', written: false }
    ];

    it('notlar ve günlükler ayrılır; yalnız görev taşıyan gün sayılmaz; arama ikisini de daraltır', () => {
        const found = [];
        const search = (text) => (found.push(text), [notes[1]]);
        expect(groupNotes({ notes, query: '  ', search })).toEqual({ notes: [notes[0]], diary: [notes[1]] });
        expect(groupNotes({ notes, query: 'b', search })).toEqual({ notes: [], diary: [notes[1]] });
        expect(found).toEqual(['b']);
    });

    it('günlüğün günü anahtarından gelir; önizleme tek satırdır ve bloklar bitişmez', () => {
        expect(getDiaryDay({ key: 'diary/2026-11-12.node' })).toBe('2026-11-12');
        expect(getDiaryDay({ key: 'diary/eski.node' })).toBeNull();
        expect(getDiaryDay({ key: 'Notlar/2026-11-12.node' })).toBeNull();
        expect(getNotePreview(notes[0])).toBe('bir iki üç');
    });
});

describe('sanal liste', () => {
    it('öğe aynı kaldıkça satırı yeniden kurmaz; liste değişince yalnız değişen satırlar çizilir', () => {
        const items = Array.from({ length: 300 }, (_, index) => ({ index }));
        let rendered = 0;
        const list = createVirtualList({ label: 'Deneme', renderRow: (item) => ((rendered += 1), document.createTextNode(String(item.index))) });
        document.body.append(list.element);
        list.setItems(items);
        const first = rendered;
        expect(first).toBe(list.getDrawnCount());
        expect(first).toBeLessThan(40);
        list.setItems([...items]);
        expect(rendered).toBe(first);
        list.setItems([{ index: 'yeni' }, ...items.slice(1)]);
        expect(rendered).toBe(first + 1);
        expect(list.element.firstElementChild.style.getPropertyValue('--pisi-virtual-index')).toBeDefined();
        list.setItems([]);
        expect(list.getDrawnCount()).toBe(0);
        list.destroy();
        list.element.remove();
    });

    it('iki satır boyu: kısa satırlar kendi boyuyla sayılır ve yerleşir', () => {
        const list = createVirtualList({ label: 'Deneme', renderRow: (item) => document.createTextNode(item), isShort: (item) => item.startsWith('k') });
        list.setItems(['k1', 'u1', 'k2', 'u2']);
        const place = (row) => ['--pisi-virtual-index', '--pisi-virtual-short-index'].map((name) => Number(row.style.getPropertyValue(name)));
        expect([...list.element.children].map(place)).toEqual([
            [0, 0],
            [0, 1],
            [1, 1],
            [1, 2]
        ]);
        expect(list.element.style.getPropertyValue('--pisi-virtual-count')).toBe('2');
        expect(list.element.style.getPropertyValue('--pisi-virtual-short-count')).toBe('2');
        // Aynı kalan satır yeniden çizilmez ama yerini alır.
        const second = list.element.children[1];
        list.setItems(['u0', 'u1', 'k2', 'u2']);
        expect(second.parentElement).toBe(list.element);
        expect(place(second)).toEqual([1, 0]);
        list.destroy();
    });
});
