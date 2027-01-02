import { expect, test } from '@playwright/test';
import { tabNames } from './helpers.mjs';

// The component gallery is served by the development server (see playwright.config.mjs).
const GALLERY_URL = 'http://127.0.0.1:4174/?gallery';
const SECTIONS = ['colours', 'type', 'space', 'ornaments', 'icons', 'buttons', 'chips', 'lists', 'tasks', 'fields', 'overlays', 'month', 'chrome'];

async function open(page) {
    await page.goto(GALLERY_URL);
    await expect(page.locator('[data-gallery="root"]')).toBeVisible();
}

const shot = (page, name, options = {}) =>
    page.screenshot({ path: `e2e/screenshots/${test.info().project.name}/${name}.png`, animations: 'disabled', ...options });

const smallTargets = (page) =>
    page.evaluate(() =>
        [...document.querySelectorAll('button, input, textarea')]
            .map((control) => ({
                name: (control.getAttribute('aria-label') || control.textContent || control.id).trim(),
                box: control.getBoundingClientRect()
            }))
            .filter(({ box }) => box.width < 48 || box.height < 48)
            .map(({ name, box }) => `${name} ${Math.round(box.width)}x${Math.round(box.height)}`)
    );

test('galeri bütün bileşenleri sistem temasında gösterir', async ({ page }) => {
    await open(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', test.info().project.name);
    for (const section of SECTIONS) await expect(page.locator(`[data-gallery="${section}"]`)).toBeVisible();
    expect(await tabNames(page)).toEqual(['Pisi', 'Görevler', 'Notlar', 'Günlük', 'Haritalar', 'Ayarlar']);
    await expect(page.locator('.pisi-tab .pisi-tab-icon svg')).toHaveCount(6);
    await shot(page, '20-gallery', { fullPage: true });
});

test('tarayıcının hesapladığı renklerle her token çifti kontrast eşiğini geçer', async ({ page }) => {
    await open(page);
    const pairs = await page.locator('.gallery-pair').evaluateAll((elements) =>
        elements.map((element) => ({
            name: element.querySelector('.gallery-pair-name').textContent,
            kind: element.dataset.kind,
            ratio: Number.parseFloat(element.querySelector('.gallery-pair-ratio').textContent)
        }))
    );
    expect(pairs.length).toBeGreaterThan(20);
    expect(pairs.filter(({ kind, ratio }) => !(ratio >= (kind === 'text' ? 4.5 : 3)))).toEqual([]);
});

test('iki yazı ailesi: başlıklar paketteki EB Garamond, gövde ve denetimler sistem yazısı (design-plan K4)', async ({ page }) => {
    await open(page);
    const display = page.locator('[data-gallery-font="display"]');
    await expect(display).toBeVisible();
    // The bundled face is loaded, Turkish letters included (latin-ext), and no request leaves the app.
    expect(await page.evaluate(async () => (await document.fonts.load('500 24px "EB Garamond"', 'ğışİ')).length)).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.fonts.check('500 24px "EB Garamond"', 'Perşembe ğışİ'))).toBe(true);
    const families = await page.evaluate(() => {
        const seen = (selector) => new Set([...document.querySelectorAll(selector)].map((element) => getComputedStyle(element).fontFamily));
        return {
            headings: [...seen('.gallery-title, .pisi-heading, .pisi-eyebrow, .pisi-header-title, .pisi-section-title')],
            body: [...seen('.gallery-type, .pisi-button, .pisi-row-title, .pisi-task-title, input, textarea')]
        };
    });
    expect(families.headings).toHaveLength(1);
    expect(families.headings[0]).toMatch(/^"?EB Garamond"?,/);
    expect(families.body).toHaveLength(1);
    expect(families.body[0]).not.toMatch(/Garamond/);
});

test('görev satırının onay kutusu yuvarlak ve 22 px, dokunma alanı 48 px; gecikmişte kenarı kırmızı', async ({ page }) => {
    await open(page);
    const box = page.locator('.pisi-task .pisi-checkbox-box').first();
    const size = await box.boundingBox();
    expect([Math.round(size.width), Math.round(size.height)]).toEqual([22, 22]);
    expect(await box.evaluate((element) => getComputedStyle(element).borderTopLeftRadius)).not.toBe('0px');
    const touch = await page.locator('.pisi-task .pisi-checkbox').first().boundingBox();
    expect(Math.min(touch.width, touch.height)).toBeGreaterThanOrEqual(48);
    const colours = await page.evaluate(() => {
        const row = document.querySelector('.pisi-task:not(.pisi-task-done)');
        const before = getComputedStyle(row.querySelector('.pisi-checkbox-box')).borderTopColor;
        row.classList.add('pisi-task-late');
        const after = getComputedStyle(row.querySelector('.pisi-checkbox-box')).borderTopColor;
        const danger = getComputedStyle(document.documentElement).getPropertyValue('--pisi-danger').trim();
        return { before, after, danger };
    });
    expect(colours.after).not.toBe(colours.before);
    expect(colours.danger).toMatch(/^#/);
});

test('alt menü: üstte altın çift cetvel, bademi yalnız etkin sekme gösterir', async ({ page }) => {
    await open(page);
    const nav = page.locator('[data-gallery="chrome"] .pisi-tabs');
    await expect(nav.locator('.pisi-tabs-rule')).toHaveCount(1);
    expect(await nav.locator('.pisi-tabs-rule').evaluate((element) => getComputedStyle(element).borderTopStyle)).toBe('double');
    const visible = await nav
        .locator('.pisi-tab')
        .evaluateAll((tabs) => tabs.map((tab) => [tab.getAttribute('aria-current'), getComputedStyle(tab.querySelector('.pisi-tab-mark')).visibility]));
    expect(visible.filter(([, visibility]) => visibility === 'visible')).toEqual([['page', 'visible']]);
    // The almond stands half above the bar, so the picture takes a little room over it.
    await nav.scrollIntoViewIfNeeded();
    const box = await nav.boundingBox();
    await shot(page, '27-gallery-tabs', { clip: { x: box.x, y: box.y - 12, width: box.width, height: box.height + 12 } });
});

test('onay kutusu 24 px görünür, 48 px dokunma alanına sahiptir; geri al eski durumu getirir', async ({ page }) => {
    await open(page);
    const checkbox = page.locator('[data-task="a"]');
    const box = await checkbox.locator('.pisi-checkbox-box').boundingBox();
    const touch = await checkbox.boundingBox();
    expect([Math.round(box.width), Math.round(box.height)]).toEqual([24, 24]);
    expect(Math.min(touch.width, touch.height)).toBeGreaterThanOrEqual(48);

    await checkbox.tap();
    await expect(checkbox).toHaveAttribute('aria-checked', 'true');
    const snackbar = page.locator('.gallery-floating [role="status"]');
    await expect(snackbar).toContainText('Görev tamamlandı');
    await shot(page, '23-gallery-snackbar');

    await snackbar.getByRole('button', { name: 'Geri al' }).tap();
    await expect(checkbox).toHaveAttribute('aria-checked', 'false');
    await expect(snackbar).toHaveCount(0);
});

test('sheet ve diyalog açılır, geri tuşu ve perde ile kapanır', async ({ page }) => {
    await open(page);
    await page.locator('[data-open="sheet"]').tap();
    await expect(page.getByRole('dialog', { name: 'Hızlı ekle' })).toBeVisible();
    await shot(page, '21-gallery-sheet');
    await page.getByRole('dialog').getByRole('button', { name: 'Kapat' }).tap();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.locator('[data-open="choice"]').tap();
    await page.getByRole('dialog').getByRole('radio', { name: 'Koyu' }).tap();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.locator('[data-open="dialog"]').tap();
    await expect(page.getByRole('alertdialog', { name: 'Değişiklikler atılsın mı?' })).toBeVisible();
    await shot(page, '22-gallery-dialog');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('alertdialog')).toHaveCount(0);

    await page.locator('[data-open="dialog"]').tap();
    await page.locator('[data-dialog]').tap({ position: { x: 8, y: 8 } });
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
});

test('görev satırı: başlık iki satıra sarılır, kırpılmaz; tarih seçici gün seçer', async ({ page }) => {
    await open(page);
    const row = page.locator('[data-task="row-1"]');
    const title = row.locator('.pisi-task-title');
    const lines = await title.evaluate((element) =>
        Math.round(element.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(element).lineHeight))
    );
    expect(lines).toBe(2);
    expect(await title.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    await expect(row.locator('.pisi-task-meta-item')).toHaveText(['10:00', 'Çok yüksek', 'Rapor planı']);
    const box = await row.boundingBox();
    const list = await page.locator('[data-gallery="tasks"] .pisi-task-list').boundingBox();
    expect(Math.round(box.width)).toBeGreaterThanOrEqual(Math.round(list.width) - 2);

    await page.locator('[data-open="date"]').tap();
    const dialog = page.getByRole('dialog', { name: 'Tarih seç' });
    await expect(dialog.locator('.pisi-date-month-title')).toHaveText('Kasım 2026');
    expect(await smallTargets(page)).toEqual([]);
    await shot(page, '25-gallery-date-picker');
    await dialog.getByRole('button', { name: 'Sonraki ay' }).tap();
    await expect(dialog.locator('.pisi-date-month-title')).toHaveText('Aralık 2026');
    await dialog.locator('[data-date="2026-12-03"]').tap();
    await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('ay ızgarası (Takvim): pazartesiyle başlar, üç tür işaret ve açıklama satırı', async ({ page }) => {
    await open(page);
    const month = page.locator('[data-gallery="month"]');
    await expect(month.locator('.pisi-date-weekday')).toHaveText(['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']);
    await expect(month.locator('[data-date="2026-11-14"]')).toHaveAttribute('aria-current', 'date');
    await expect(month.locator('[data-date="2026-11-09"] .pisi-day-dot-done')).toHaveCount(1);
    await expect(month.locator('[data-date="2026-11-10"]')).toHaveAttribute('aria-label', 'Salı, 10 Kasım, görevlerin hepsi tamamlandı, günlük var');
    await expect(month.locator('.pisi-date-legend-item')).toHaveText(['Açık görev', 'Görevler tamamlandı', 'Günlük']);
    await month.scrollIntoViewIfNeeded();
    await month.screenshot({ path: `e2e/screenshots/${test.info().project.name}/26-gallery-month.png`, animations: 'disabled' });
});

test('çip, segment ve alt menü seçimi değiştirir; segment temayı değiştirir', async ({ page }) => {
    await open(page);
    await page.locator('[data-filter="upcoming"]').tap();
    await expect(page.locator('.pisi-chip[aria-pressed="true"]')).toHaveText(/Yaklaşan/);
    await page.locator('[data-tab="notes"]').tap();
    await expect(page.locator('.pisi-tab[aria-current="page"]')).toHaveAccessibleName('Notlar');

    const other = test.info().project.name === 'dark' ? 'light' : 'dark';
    await page
        .getByRole('radiogroup', { name: 'Tema' })
        .getByRole('radio', { name: other === 'dark' ? 'Koyu' : 'Açık' })
        .tap();
    await expect(page.locator('html')).toHaveAttribute('data-theme', other);
});

test('dokunma hedefleri en az 48 px; yazı %130 büyüyünce yatay taşma olmaz', async ({ page }) => {
    await open(page);
    const overflows = () => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(await smallTargets(page)).toEqual([]);
    expect(await overflows()).toBe(false);

    await page.locator('[data-open="dialog"]').tap();
    expect(await smallTargets(page)).toEqual([]);
    await page.keyboard.press('Escape');

    await page.evaluate(() => (document.documentElement.style.fontSize = '130%'));
    expect(await overflows()).toBe(false);
    expect(await smallTargets(page)).toEqual([]);
    await shot(page, '24-gallery-font-130', { fullPage: true });
});
