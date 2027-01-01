import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import {
    back,
    loadSampleProject,
    open,
    openFromMenu,
    overflowsSideways,
    readProjectFolder,
    readProjectJson,
    screen,
    seedProjectFiles,
    shot,
    smallTargets
} from './helpers.mjs';

const fixture = path.resolve(import.meta.dirname, '../../tests/fixtures/desktop-project');
const cards = (page) => page.locator('.pisi-note-card-title');
const blocks = (page) => page.locator('.pisi-note-editor > .pisi-note-block');
const search = (page) => page.getByRole('searchbox', { name: 'Notlarda ara' });

async function openNotes(page) {
    await open(page);
    await loadSampleProject(page);
    await openFromMenu(page, 'notes');
    await page.getByRole('status').waitFor({ state: 'detached' });
}

/**
 * Copies the desktop's "Toplantı Notları" (Sheet, Paint, image, file, a task block) with its image and drawing, and the
 * desktop's tasks.json, into the browser's project store.
 */
async function seedDesktopNote(page) {
    const name = 'Toplantı Notları.node';
    const note = fs.readFileSync(path.join(fixture, name), 'utf8');
    const sidecar = JSON.parse(note).pisi.sidecar;
    // The image and the Paint drawing, as base64: the plugin's own form for a file written without an encoding.
    const assets = ['image', 'paint'].flatMap((folder) =>
        fs
            .readdirSync(path.join(fixture, sidecar, folder))
            .map((file) => [`${sidecar}/${folder}/${file}`, fs.readFileSync(path.join(fixture, sidecar, folder, file)).toString('base64')])
    );
    await seedFiles(page, [[name, note], ['.pisi/tasks.json', fs.readFileSync(path.join(fixture, '.pisi/tasks.json'), 'utf8')], ...assets]);
    return note;
}

/** Test data only: `[key, content]` written straight into the Filesystem plugin's web store, in the shape the plugin itself writes. */
async function seedFiles(page, files) {
    await page.evaluate(
        (files) =>
            new Promise((resolve, reject) => {
                const root = '/DATA/projects/default';
                const stamp = Date.now();
                const entry = ([key, content]) => ({
                    path: `${root}/${key}`,
                    folder: `${root}/${key}`.replace(/\/[^/]+$/, ''),
                    type: 'file',
                    size: content.length,
                    ctime: stamp,
                    mtime: stamp,
                    content
                });
                const request = indexedDB.open('Disc');
                request.onerror = () => reject(request.error);
                request.onsuccess = () => {
                    const transaction = request.result.transaction('FileStorage', 'readwrite');
                    for (const file of files) transaction.objectStore('FileStorage').put(entry(file));
                    transaction.oncomplete = () => resolve();
                    transaction.onerror = () => reject(transaction.error);
                };
            }),
        files
    );
}

test('Notlar: liste, Türkçe arama ve filtre; satırda başlık ve bloklar arası boşluklu yazı, tarih yok (G7, G8, TM5)', async ({ page }) => {
    await openNotes(page);
    await expect(page.locator('.pisi-header-title')).toHaveText('Notlar');
    // Of the sample's three diary days only today's has something written in it (docs/task-plan.md §3.2.2).
    await expect(page.locator('.pisi-notes-filter [role="radio"]')).toHaveText(['Notlar 3', 'Günlükler 1']);
    await expect(cards(page)).toHaveText(['Işık ve ısı', 'Pisi Mobil', 'Toplantı Notları']);
    await expect(page.locator('.pisi-note-card').first().locator('> *')).toHaveCount(2);
    await expect(page.locator('[data-note="Toplantı Notları.node"] .pisi-note-card-preview')).toHaveText(
        'Gündem Mobil veri katmanı, masaüstü uyumluluğu ve örnek proje. Kararlar Her yazma tek kuyruktan geçer.'
    );
    expect(await smallTargets(page)).toEqual([]);
    expect(await overflowsSideways(page)).toBe(false);
    await shot(page, '30-notes-list');

    await search(page).fill('ISIK');
    await expect(cards(page)).toHaveText(['Işık ve ısı']);
    await search(page).fill('istanbul');
    await expect(cards(page)).toHaveText(['Işık ve ısı']);
    await search(page).fill('kuyruk');
    await expect(cards(page)).toHaveText(['Toplantı Notları']);
    await shot(page, '31-notes-search');
    await page.locator('[data-action="clear-search"]').tap();
    await page.locator('.pisi-notes-filter [data-value="diary"]').tap();
    await expect(page.locator('.pisi-diaries-date')).toHaveText(['Cumartesi, 14 Kasım']);
    await expect(page.locator('[data-action="new-note"]')).toBeHidden();
    await page.locator('.pisi-notes-filter [data-value="notes"]').tap();
    await expect(cards(page)).toHaveCount(3);

    // At 130 % text nothing spills sideways and every control is still large enough.
    await page.evaluate(() => (document.documentElement.style.fontSize = '130%'));
    expect(await overflowsSideways(page)).toBe(false);
    expect(await smallTargets(page)).toEqual([]);
    await shot(page, '32-notes-font-130');
});

test('Notlar ağacı ve Günlükler: masaüstünün projesi; harita altındaki not, açık dal kalır, günlük başlığı günü açar', async ({ page }) => {
    await open(page);
    await seedProjectFiles(page, [...readProjectFolder(fixture), ['İş/Rapor.node', fs.readFileSync(path.join(fixture, 'Proje Planı.node'), 'utf8')]]);
    await page.reload();
    await openFromMenu(page, 'notes');
    const rows = page.locator('.pisi-tree-row');
    await expect(rows).toHaveCount(4);
    expect(await rows.evaluateAll((items) => items.map((row) => row.querySelector('[data-toggle], [data-note]').dataset.toggle ?? 'not'))).toEqual([
        'İş',
        'not',
        'not',
        'Yol Haritası.map'
    ]);
    await page.locator('[data-toggle="İş"]').tap();
    await page.locator('[data-toggle="Yol Haritası.map"]').tap();
    await expect(page.locator('[data-note="İş/Rapor.node"]')).toBeVisible();
    // The second note of the map hangs under the first on the desktop's map.
    await expect(page.locator('.pisi-tree-children')).toHaveCount(1);
    await page.locator('.pisi-tree-children').tap();
    await expect(page.locator('[data-note^="nd_Yol Haritası"]')).toHaveCount(2);

    // Rows follow each other without a gap or an overlap, and every control is large enough.
    const boxes = await page
        .locator('.pisi-virtual-row')
        .evaluateAll((items) => items.map((row) => row.getBoundingClientRect()).map(({ top, bottom }) => ({ top, bottom })));
    const sorted = boxes.sort((a, b) => a.top - b.top);
    for (let index = 1; index < sorted.length; index += 1) expect(Math.abs(sorted[index].top - sorted[index - 1].bottom)).toBeLessThan(0.5);
    expect(await smallTargets(page)).toEqual([]);
    expect(await overflowsSideways(page)).toBe(false);
    await shot(page, '36-notes-tree');

    // The open branches are there after a restart.
    await page.reload();
    await openFromMenu(page, 'notes');
    await expect(page.locator('[data-note^="nd_Yol Haritası"]')).toHaveCount(2);

    await page.locator('.pisi-notes-filter [data-value="diary"]').tap();
    await expect(page.locator('.pisi-diaries-date')).toHaveText(['Cuma, 13 Kasım', 'Perşembe, 12 Kasım']);
    await expect(page.locator('.pisi-diaries-day').first()).toContainText('Veri katmanı için notlar aldım.');
    expect(await smallTargets(page)).toEqual([]);
    expect(await overflowsSideways(page)).toBe(false);
    await shot(page, '37-notes-diaries');
    await page.locator('.pisi-diaries-date').last().tap();
    await expect(screen(page)).toHaveAttribute('data-screen', 'pisi');
    await expect(page.locator('[data-home="title"] time')).toHaveAttribute('datetime', '2026-11-12');
});

test('not aç, düzenle, yeniden başlat: içerik kalıcıdır ve dosyada yalnız ilgili blok değişir', async ({ page }) => {
    await openNotes(page);
    const before = await readProjectJson(page, 'Pisi Mobil.node');
    await page.locator('[data-note="Pisi Mobil.node"]').tap();
    await expect(screen(page)).toHaveAttribute('data-screen', 'note');
    await expect(page.locator('.pisi-header-title')).toHaveText('Pisi Mobil');
    await expect(blocks(page)).toHaveText(['Pisi Mobil örnek projesi.', /^Bu notlar yalnız deneme içindir/]);
    // The editor uses the interface's font family (G9).
    const fonts = await page.evaluate(() => [
        getComputedStyle(document.body).fontFamily,
        getComputedStyle(document.querySelector('.pisi-note-block')).fontFamily
    ]);
    expect(fonts[1]).toBe(fonts[0]);

    // Type at the end of the first block, then Enter starts a new block and the toolbar makes it a heading.
    await blocks(page).first().tap();
    await page.keyboard.press('End');
    await expect(page.locator('.pisi-note-toolbar')).toBeVisible();
    expect(await smallTargets(page)).toEqual([]);
    await page.keyboard.type(' Mobilden eklendi.');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Yeni başlık');
    await page.locator('[data-tool="heading"]').tap();
    await page.locator('[data-tool="heading"]').tap();
    await expect(blocks(page).nth(1)).toHaveAttribute('data-type', 'heading2');
    await expect(page.locator('[data-tool="heading"]')).toHaveAttribute('aria-pressed', 'true');
    await shot(page, '33-note-editing');

    // Back saves at once.
    await back(page);
    await expect(screen(page)).toHaveAttribute('data-screen', 'notes');
    await expect.poll(async () => (await readProjectJson(page, 'Pisi Mobil.node')).content).toContain('Yeni başlık');
    const after = await readProjectJson(page, 'Pisi Mobil.node');
    const [first, second, third] = before.content.match(/<div[^>]*>.*?<\/div>/g);
    expect(third).toBeUndefined();
    expect(after.content).toMatch(
        new RegExp(
            `^${first.replace('Pisi Mobil örnek projesi.', 'Pisi Mobil örnek projesi. Mobilden eklendi.').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}` +
                '<h2 class="pisi-editor-block" data-pisi-block-id="blk_[0-9a-f-]{36}" data-pisi-block-type="heading2">Yeni başlık</h2>' +
                `${second.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`
        )
    );
    expect({ ...after, content: '', pisi: { ...after.pisi, updatedAt: '' } }).toEqual({ ...before, content: '', pisi: { ...before.pisi, updatedAt: '' } });

    // A cold start reads it back from storage.
    await page.reload();
    await openFromMenu(page, 'notes');
    await page.locator('[data-note="Pisi Mobil.node"]').tap();
    await expect(blocks(page)).toHaveText(['Pisi Mobil örnek projesi. Mobilden eklendi.', 'Yeni başlık', /^Bu notlar yalnız deneme içindir/]);
    await expect(blocks(page).nth(1)).toHaveAttribute('data-type', 'heading2');
});

test('yeni not: başlık sorulur, liste düğmeleriyle yazılır ve yeniden başlatınca durur', async ({ page }) => {
    await openNotes(page);
    await page.locator('[data-action="new-note"]').tap();
    await expect(page.getByRole('dialog', { name: 'Yeni not' })).toBeVisible();
    await expect(page.locator('[data-action="create-note"]')).toBeDisabled();
    await page.getByRole('textbox', { name: 'Başlık' }).fill('Alışveriş');
    await shot(page, '34-note-new');
    await page.locator('[data-action="create-note"]').tap();
    await expect(page.locator('.pisi-header-title')).toHaveText('Alışveriş');
    await expect(blocks(page).first()).toHaveAttribute('data-placeholder', 'Yazmaya başla…');
    await shot(page, '35-note-empty');

    await blocks(page).first().tap();
    await page.locator('[data-tool="bullet"]').tap();
    await page.keyboard.type('Süt');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Ekmek');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Bitti.');
    await expect(blocks(page)).toHaveText(['Süt', 'Ekmek', 'Bitti.']);
    await expect(blocks(page).evaluateAll((items) => items.map((item) => item.dataset.type))).resolves.toEqual(['bullet', 'bullet', 'paragraph']);

    // The note is saved a moment after typing stops; then a cold start reads it back.
    await expect.poll(async () => (await readProjectJson(page, 'Alışveriş.node')).content).toContain('Bitti.');
    await page.reload();
    await openFromMenu(page, 'notes');
    await page.locator('[data-note="Alışveriş.node"]').tap();
    await expect(blocks(page)).toHaveText(['Süt', 'Ekmek', 'Bitti.']);
    const stored = await readProjectJson(page, 'Alışveriş.node');
    expect(stored.content).not.toMatch(/pisi-note-|data-type|contenteditable|role=/);
    expect(stored.content.match(/data-pisi-block-type="(\w+)"/g)).toEqual([
        'data-pisi-block-type="bullet"',
        'data-pisi-block-type="bullet"',
        'data-pisi-block-type="paragraph"'
    ]);
});

test('masaüstü blokları salt okunur kart; görsel sidecar’dan gösterilir; paragraf düzenlenince diğer bloklar bayt bayt kalır', async ({ page }) => {
    await open(page);
    const original = await seedDesktopNote(page);
    await page.reload();
    await openFromMenu(page, 'notes');
    await page.locator('[data-note="Toplantı Notları.node"]').tap();
    await expect(blocks(page)).toHaveText(['Gündem: mobil veri katmanı', 'Kararlar bu paragrafta toplanır.', '']);
    await expect(page.locator('.pisi-note-protected-caption')).toHaveText([
        'Tablo · Masaüstünde düzenlenir',
        'Çizim · Masaüstünde düzenlenir',
        'Görsel · Masaüstünde düzenlenir',
        'Dosya · Masaüstünde düzenlenir'
    ]);
    // The version 2 task block holds only the task id (docs/task-plan.md §3.2.1): the phone draws its row from tasks.json (G8).
    await expect(page.locator('.pisi-note-task .pisi-task-title')).toHaveText(['Sunucu faturasını öde']);
    await expect(page.locator('.pisi-note-task .pisi-task-meta-item')).toHaveText(['20 Kas', 'Yüksek']);
    const image = page.locator('[data-protected="image"] img');
    await expect(image).toHaveAttribute('src', /^data:image\/png;base64,/);
    expect(await image.evaluate((element) => element.naturalWidth)).toBeGreaterThan(0);
    await expect(page.locator('[data-protected="canvas"] img')).toHaveAttribute('src', /^data:image\/png;base64,/);
    // The file block shows its name and size; without sync the phone cannot open a file it does not hold (S6).
    await expect(page.locator('[data-protected="file"] .pisi-note-file-name')).toHaveText('Rapor Özet.pdf');
    // The Sheet block shows the cells the desktop wrote, as a read-only table (pisi-error §5f).
    await expect(page.locator('[data-protected="sheet"] td')).toHaveText(['Kalem', 'Tutar', 'Sunucu', '120', 'Alan adı', '45']);
    await shot(page, '36-note-protected', { fullPage: true });

    await blocks(page).nth(1).tap();
    await page.keyboard.press('End');
    await page.keyboard.type(' Mobil onayladı.');
    await back(page);
    await expect.poll(async () => (await readProjectJson(page, 'Toplantı Notları.node')).content).toContain('Mobil onayladı.');
    const before = JSON.parse(original);
    const after = await readProjectJson(page, 'Toplantı Notları.node');
    expect(after.content).toBe(before.content.replace('Kararlar bu paragrafta toplanır.', 'Kararlar bu paragrafta toplanır. Mobil onayladı.'));
    expect(after.content).not.toContain('blob:');
});

test('masaüstü biçimleri (pisi-error §5f): biçimli span, kod ve madde düzeyi düzenlenir, masaüstü biçimiyle yazılır; web bağlantısı açılır', async ({
    page
}) => {
    await open(page);
    const span = '<span class="pisi-inline-command-style" style="color: rgb(220, 38, 38); font-weight: 700;">kırmızı</span>';
    const block = (tag, id, type, inner, extra = '') =>
        `<${tag} class="pisi-editor-block" data-pisi-block-id="${id}" data-pisi-block-type="${type}"${extra}>${inner}</${tag}>`;
    const content = [
        block('div', 'blk_s', 'paragraph', `Renk: ${span} ve caf&eacute;`),
        block('h4', 'blk_h', 'heading4', 'Alt başlık'),
        block('blockquote', 'blk_q', 'quote', 'Söz uçar'),
        block('pre', 'blk_k', 'code', 'a = 1;'),
        block('div', 'blk_b', 'bullet', 'Madde'),
        block('div', 'blk_w', 'paragraph', 'Site: <a href="https://example.com/yol">örnek</a>')
    ].join('');
    const note = JSON.parse(fs.readFileSync(path.join(fixture, 'Proje Planı.node'), 'utf8'));
    note.content = content;
    await seedFiles(page, [['Proje Planı.node', JSON.stringify(note, null, 2)]]);
    await page.reload();
    await openFromMenu(page, 'notes');
    await page.locator('[data-note="Proje Planı.node"]').tap();
    await expect(blocks(page)).toHaveText(['Renk: kırmızı ve café', 'Alt başlık', 'Söz uçar', 'a = 1;', 'Madde', 'Site: örnek']);
    await expect(page.locator('.pisi-note-protected')).toHaveCount(0);
    await expect(page.locator('.pisi-note-span')).toHaveCSS('color', 'rgb(220, 38, 38)');

    // Typing in a block with a styled span keeps the span as the desktop wrote it; code takes a second line and
    // Enter on its empty last line leaves it.
    await page.locator('.pisi-note-span').tap();
    await page.keyboard.press('End');
    await page.keyboard.type('!');
    const code = blocks(page).nth(3);
    await code.tap();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('b = 2;');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect(blocks(page).nth(4)).toHaveAttribute('data-type', 'paragraph');
    await expect(blocks(page).nth(3)).toHaveText('a = 1;b = 2;');
    // A bulleted item goes one level in from the bar.
    await blocks(page).nth(5).tap();
    await page.locator('[data-tool="indent"]').tap();
    await expect(blocks(page).nth(5)).toHaveCSS('--pisi-note-indent', '1');
    await shot(page, '38-note-desktop-formats');
    await back(page);
    await expect.poll(async () => (await readProjectJson(page, 'Proje Planı.node')).content).toContain('data-pisi-bullet-indent="1"');
    const stored = (await readProjectJson(page, 'Proje Planı.node')).content;
    expect(stored).toContain(`Renk: ${span} ve café!</div>`);
    expect(stored).toContain(block('pre', 'blk_k', 'code', 'a = 1;<br>b = 2;'));
    expect(stored).toContain(block('div', 'blk_b', 'bullet', 'Madde', ' data-pisi-bullet-indent="1" style="--pisi-bullet-indent:1;"'));
    expect(stored).toContain(block('blockquote', 'blk_q', 'quote', 'Söz uçar'));
    expect(stored).not.toMatch(/pisi-note-|data-pisi-open|data-type|contenteditable/);

    // A web link opens in the phone's browser (the browser build keeps the request).
    await page.locator('[data-note="Proje Planı.node"]').tap();
    await page.getByRole('link', { name: 'örnek' }).tap();
    await expect.poll(() => page.evaluate(() => window.pisiDeveloper.openedUrls())).toEqual(['https://example.com/yol']);
});

test('satır içi kod, yapıştırılan span ve Alıntı/Kod düğmeleri (pisi-error §5f kalanı): düzenlenir ve masaüstü biçiminde yazılır', async ({ page }) => {
    await open(page);
    const block = (tag, id, type, inner) => `<${tag} class="pisi-editor-block" data-pisi-block-id="${id}" data-pisi-block-type="${type}">${inner}</${tag}>`;
    const font = '<font color="#dc2626">kırmızı</font>';
    const content = [
        block('div', 'blk_i', 'paragraph', 'Çağır: <code>b()</code> ve H<sub>2</sub>O'),
        block('div', 'blk_f', 'paragraph', `Renk: ${font}`),
        block('div', 'blk_q', 'paragraph', 'Söz uçar'),
        block('div', 'blk_k', 'paragraph', 'a = 1;')
    ].join('');
    const note = JSON.parse(fs.readFileSync(path.join(fixture, 'Proje Planı.node'), 'utf8'));
    note.content = content;
    await seedFiles(page, [['Proje Planı.node', JSON.stringify(note, null, 2)]]);
    await page.reload();
    await openFromMenu(page, 'notes');
    await page.locator('[data-note="Proje Planı.node"]').tap();
    await expect(blocks(page)).toHaveText(['Çağır: b() ve H2O', 'Renk: kırmızı', 'Söz uçar', 'a = 1;']);
    await expect(page.locator('.pisi-note-protected')).toHaveCount(0);
    await expect(page.locator('.pisi-note-span')).toHaveCSS('color', 'rgb(220, 38, 38)');

    // Text after the sub goes into the block; the code, sub and font tags stay as the desktop wrote them.
    await blocks(page).nth(0).tap();
    await page.keyboard.press('End');
    await page.keyboard.type(' suyu');
    await blocks(page).nth(2).tap();
    await page.locator('[data-tool="quote"]').tap();
    await expect(blocks(page).nth(2)).toHaveAttribute('data-type', 'quote');
    await expect(page.locator('[data-tool="quote"]')).toHaveAttribute('aria-pressed', 'true');
    await blocks(page).nth(3).tap();
    await page.locator('[data-tool="code"]').tap();
    await expect(blocks(page).nth(3)).toHaveAttribute('data-type', 'code');
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('b = 2;');
    await expect(blocks(page)).toHaveCount(4);
    expect(await smallTargets(page)).toEqual([]);
    await shot(page, '99-note-quote-code');
    await back(page);
    await expect.poll(async () => (await readProjectJson(page, 'Proje Planı.node')).content).toContain('data-pisi-block-type="code">a = 1;<br>b = 2;</pre>');
    const stored = (await readProjectJson(page, 'Proje Planı.node')).content;
    expect(stored).toContain(block('div', 'blk_i', 'paragraph', 'Çağır: <code>b()</code> ve H<sub>2</sub>O suyu'));
    expect(stored).toContain(block('div', 'blk_f', 'paragraph', `Renk: ${font}`));
    expect(stored).toContain(block('blockquote', 'blk_q', 'quote', 'Söz uçar'));
    expect(stored).not.toMatch(/pisi-note-|data-pisi-open|data-type|contenteditable/);
});
