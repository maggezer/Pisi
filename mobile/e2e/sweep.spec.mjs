// The general sweep of M10 (docs/mobile-plan.md): every screen, with the
// sample project and the sample map loaded, is checked for what the device
// acceptance list asks of all of them: the back button, the keyboard, the
// phone turned sideways, 130 % text, a screen reader and reduced motion.

import { devices, expect, test } from '@playwright/test';
import { back, loadSampleProject, movingElements, open, openFromHome, overflowsSideways, screen, shot, smallTargets, unnamedControls } from './helpers.mjs';

const PORTRAIT = devices['Pixel 7'].viewport;
const LANDSCAPE = devices['Pixel 7 landscape'].viewport;
const blocks = (page) => page.locator('.pisi-note-editor > .pisi-note-block');
const status = (page) => page.getByRole('status');

async function openSampleProject(page) {
    await open(page);
    await loadSampleProject(page);
    await openFromHome(page, 'settings');
    await page.locator('[data-developer="load-sample-map"]').tap();
    await expect(status(page)).toContainText('Örnek harita eklendi');
    await back(page);
    await status(page).waitFor({ state: 'detached' });
}

/**
 * Visits every screen in turn, from the Pisi tab and back to it, and runs `check(name)` on each once it has drawn.
 * The note is "Pisi Mobil" and the map is the developer menu's sample map.
 */
async function eachScreen(page, check) {
    await expect(page.locator('.pisi-task').first()).toBeVisible();
    await check('pisi');
    for (const tab of ['tasks', 'calendar', 'settings']) {
        await openFromHome(page, tab);
        await check(tab);
        if (tab === 'settings') {
            // Pairing with the desktop (S5): a phone with a project is asked first what happens to it (S6), then the form.
            await page.locator('[data-sync="pair"]').tap();
            await expect(page.locator('[data-pair="initial"]')).toBeVisible();
            await check('sync-pair-initial');
            await page.locator('[data-action="initial-merge"]').tap();
            await page.locator('[data-action="use-code"]').tap();
            await expect(page.locator('#pair-server')).toBeVisible();
            await check('sync-pair');
            await back(page);
            await expect(screen(page)).toHaveAttribute('data-screen', 'settings');
        }
        await back(page);
    }
    await openFromHome(page, 'notes');
    await expect(page.locator('.pisi-note-card').first()).toBeVisible();
    await check('notes');
    await page.locator('[data-toggle="Örnek Harita.map"]').tap();
    await expect(page.locator('.pisi-tree-children')).toHaveCount(1);
    await check('notes-tree');
    await page.locator('[data-toggle="Örnek Harita.map"]').tap();
    await page.locator('.pisi-notes-filter [data-value="diary"]').tap();
    await expect(page.locator('.pisi-diaries-day').first()).toBeVisible();
    await check('notes-diaries');
    await page.locator('.pisi-notes-filter [data-value="notes"]').tap();
    await page.locator('[data-note="Pisi Mobil.node"]').tap();
    await expect(blocks(page).first()).toBeVisible();
    await check('note');
    await back(page);
    await back(page);
    await openFromHome(page, 'maps');
    await expect(page.locator('[data-maps="list"] [data-map]')).toHaveCount(1);
    await check('maps');
    await page.locator('[data-maps="list"] [data-map]').tap();
    await expect(page.locator('[data-map="viewport"]')).toHaveAttribute('data-nodes', '6');
    await check('map');
    await back(page);
    await back(page);
    await expect(screen(page)).toHaveAttribute('data-screen', 'pisi');
}

test('geri tuşu: sheet, alt ekran ve sekme sırasıyla kapanır; Pisi sekmesinde uygulama arka plana alınır', async ({ page }) => {
    await openSampleProject(page);
    const where = () => screen(page).getAttribute('data-screen');

    // A sheet over a sheet: the task detail and one of its fields.
    await page.locator('.pisi-task-body').first().tap();
    await expect(page.getByRole('dialog', { name: 'Görev' })).toBeVisible();
    await page.locator('[data-sheet] [data-task-field="priority"]').tap();
    await expect(page.getByRole('dialog', { name: 'Öncelik' })).toBeVisible();
    await back(page);
    await expect(page.getByRole('dialog', { name: 'Görev' })).toBeVisible();
    await back(page);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await where()).toBe('pisi');

    // Notes → note → Notes → Pisi.
    await openFromHome(page, 'notes');
    await page.locator('[data-note="Pisi Mobil.node"]').tap();
    expect(await where()).toBe('note');
    await back(page);
    expect(await where()).toBe('notes');
    await back(page);
    expect(await where()).toBe('pisi');

    // Maps → map → a note on it → the map → Maps → Pisi.
    await openFromHome(page, 'maps');
    await page.locator('[data-maps="list"] [data-map]').tap();
    await expect(page.locator('[data-map="viewport"]')).toHaveAttribute('data-nodes', '6');
    await page.locator('.pisi-map-node').first().tap();
    expect(await where()).toBe('note');
    await back(page);
    expect(await where()).toBe('map');
    await back(page);
    expect(await where()).toBe('maps');
    await back(page);
    expect(await where()).toBe('pisi');

    // Settings → its theme sheet → Settings → the tab it was opened from.
    await openFromHome(page, 'calendar');
    await page.locator('[data-action="settings"]').tap();
    await page.locator('[data-setting="theme"]').tap();
    await expect(page.getByRole('dialog')).toBeVisible();
    await back(page);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await where()).toBe('settings');
    await back(page);
    expect(await where()).toBe('calendar');
    await back(page);
    expect(await where()).toBe('pisi');

    // On the Pisi tab back sends the app to the background: in a browser nothing changes.
    await back(page);
    expect(await where()).toBe('pisi');
});

test('klavye: yazılan alan klavyenin altında kalmaz; gün cetveli ve alt menü klavye açıkken çekilir, Pisi klavyenin üstünde durur', async ({ page }) => {
    await openSampleProject(page);
    // The keyboard is stood in for by a shorter window, as Android makes it with Keyboard.resize: native.
    const keyboard = { width: PORTRAIT.width, height: 470 };
    const keyboardOpen = () => page.evaluate(() => document.documentElement.dataset.keyboard ?? null);
    const bottomOf = (locator) => locator.evaluate((element) => element.getBoundingClientRect().bottom);

    // The task add row is the last thing on the Pisi tab.
    const add = page.locator('#pisi-task-add');
    await add.tap();
    expect(await keyboardOpen()).toBeNull();
    await page.setViewportSize(keyboard);
    await expect.poll(keyboardOpen).toBe('open');
    await expect.poll(() => bottomOf(add)).toBeLessThanOrEqual(keyboard.height);
    // The ruler's days and month step aside (TV6); the Settings button is at the top and stays.
    await expect(page.locator('[data-ruler="track"]')).toBeHidden();
    await expect(page.locator('.pisi-ruler-head')).toBeHidden();
    // Pisi stands right on the keyboard, in full, and not over the field.
    const cat = page.locator('.pisi-pet-body');
    await expect.poll(async () => keyboard.height - (await bottomOf(cat))).toBeLessThanOrEqual(8);
    expect(await bottomOf(cat)).toBeLessThanOrEqual(keyboard.height);
    const catTop = (await cat.boundingBox()).y;
    await expect.poll(() => bottomOf(add)).toBeLessThanOrEqual(catTop);
    await expect(page.locator('[data-action="settings"]')).toBeVisible();
    await expect(page.locator('.pisi-tabs')).toBeHidden();
    await page.keyboard.type('klavyenin üstünde');
    await expect(add).toHaveValue('klavyenin üstünde');
    await shot(page, '90-keyboard-pisi');
    await page.setViewportSize(PORTRAIT);
    await expect.poll(keyboardOpen).toBeNull();
    await expect(page.locator('.pisi-tabs')).toBeVisible();
    await expect(page.locator('[data-ruler="track"]')).toBeVisible();
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Delete');

    // A turned phone has no room over its keyboard for Pisi.
    await page.setViewportSize(LANDSCAPE);
    // The turned window is seen at its full height (two frames) before the keyboard takes its share.
    await page.evaluate(() => new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve))));
    await page.setViewportSize({ width: LANDSCAPE.width, height: 180 });
    await expect.poll(keyboardOpen).toBe('open');
    await expect(cat).toBeHidden();
    await page.setViewportSize(PORTRAIT);
    await expect.poll(keyboardOpen).toBeNull();

    // A long note: the caret at its end stays above the formatting bar, which sits on the keyboard.
    await openFromHome(page, 'notes');
    await page.locator('[data-note="Pisi Mobil.node"]').tap();
    await blocks(page).last().tap();
    await page.keyboard.press('Control+End');
    for (let line = 1; line <= 18; line += 1) {
        await page.keyboard.press('Enter');
        await page.keyboard.type(`Satır ${line}`);
    }
    await page.setViewportSize(keyboard);
    await expect.poll(keyboardOpen).toBe('open');
    const toolbar = page.locator('.pisi-note-toolbar');
    await expect(toolbar).toBeVisible();
    const barTop = await toolbar.evaluate((element) => element.getBoundingClientRect().top);
    expect(barTop).toBeLessThanOrEqual(keyboard.height);
    // The caret is where the typing goes on: its line is above the bar.
    const caretBottom = () => page.evaluate(() => document.getSelection().getRangeAt(0).getBoundingClientRect().bottom);
    await expect.poll(caretBottom).toBeLessThanOrEqual(barTop);
    await expect(blocks(page).last()).toHaveText('Satır 18');
    await shot(page, '91-keyboard-note');
    await page.setViewportSize(PORTRAIT);
    await back(page);

    // Another tab: the tab bar makes room while the search field is typed in.
    await page.getByRole('searchbox', { name: 'Notlarda ara' }).tap();
    await page.setViewportSize(keyboard);
    await expect.poll(keyboardOpen).toBe('open');
    await expect(page.locator('.pisi-tabs')).toBeHidden();
    await page.setViewportSize(PORTRAIT);
    await expect(page.locator('.pisi-tabs')).toBeVisible();
});

test('gezinme çubuğu: sabit duran Android düğmelerinin payı Pisi’de ve öteki sekmelerde alt menünün altında kalır', async ({ page }) => {
    await openSampleProject(page);
    // What the SystemBars plugin gives the page for a visible three-button bar.
    const bar = 48;
    await page.evaluate((height) => document.documentElement.style.setProperty('--safe-area-inset-bottom', `${height}px`), bar);
    const bottomOf = (selector) =>
        page
            .locator(selector)
            .last()
            .evaluate((element) => element.getBoundingClientRect().bottom);
    expect(await bottomOf('.pisi-tab')).toBeLessThanOrEqual(PORTRAIT.height - bar);
    await shot(page, '92-navigation-bar');
    await openFromHome(page, 'notes');
    expect(await bottomOf('.pisi-tab')).toBeLessThanOrEqual(PORTRAIT.height - bar);
});

test('yatay ekran: hiçbir ekranda yatay taşma yok, içerik görünür kalır', async ({ page }) => {
    await openSampleProject(page);
    await page.setViewportSize(LANDSCAPE);
    await eachScreen(page, async (name) => {
        expect(await overflowsSideways(page), name).toBe(false);
        // The screen's own content is on screen and has room, under the header and above the tab bar.
        const room = await page.evaluate(() => {
            const main = document.querySelector('.pisi-main');
            const box = main.getBoundingClientRect();
            return { top: box.top, height: Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0) };
        });
        expect(room.height, name).toBeGreaterThanOrEqual(150);
        await shot(page, `92-landscape-${name}`);
    });
});

test('%130 yazı: hiçbir ekranda yatay taşma yok, dokunma hedefleri 48 px', async ({ page }) => {
    await openSampleProject(page);
    await page.evaluate(() => (document.documentElement.style.fontSize = '130%'));
    await eachScreen(page, async (name) => {
        expect(await overflowsSideways(page), name).toBe(false);
        // On a map the notes are drawn at the map's scale; they grow with pinching, like the desktop's map.
        expect(await smallTargets(page, name === 'map' ? '.pisi-map-world *' : null), name).toEqual([]);
        if (name === 'settings' || name === 'note') await shot(page, `93-font-130-${name}`, { fullPage: true });
    });
});

test('ekran okuyucu: her ekranda her kontrolün adı var; her ekranın bir ana başlığı ve ana bölgesi var', async ({ page }) => {
    await openSampleProject(page);
    await eachScreen(page, async (name) => {
        expect(await unnamedControls(page), name).toEqual([]);
        if (name === 'pisi') {
            // The check sees what a screen reader sees: a button without a name is caught.
            await page.evaluate(() => document.querySelector('.pisi-main').append(Object.assign(document.createElement('button'), { id: 'unnamed' })));
            expect(await unnamedControls(page)).toEqual(['button <button class="">']);
            await page.evaluate(() => document.getElementById('unnamed').remove());
        }
        await expect(page.getByRole('main'), name).toHaveCount(1);
        expect(await page.getByRole('heading', { level: 1 }).count(), name).toBeGreaterThanOrEqual(1);
    });
    // The sheets too: the task detail and a choice sheet.
    await page.locator('.pisi-task-body').first().tap();
    expect(await unnamedControls(page)).toEqual([]);
    await back(page);
    await openFromHome(page, 'settings');
    await page.locator('[data-setting="language"]').tap();
    expect(await unnamedControls(page)).toEqual([]);
});

test.describe('hareket azaltma açıkken', () => {
    test.use({ reducedMotion: 'reduce' });

    test('hiçbir ekranda ve sheet’te animasyon ya da geçiş kalmaz', async ({ page }) => {
        await openSampleProject(page);
        await eachScreen(page, async (name) => {
            expect(await movingElements(page), name).toEqual([]);
        });
        await page.locator('.pisi-task-body').first().tap();
        await expect(page.locator('[data-sheet]')).toBeVisible();
        expect(await movingElements(page)).toEqual([]);
        await back(page);
        await page.locator('[data-action="pick-date"]').tap();
        expect(await movingElements(page)).toEqual([]);
    });
});

test('gün cetveli: dik ve yatay ekranda, %130 yazıda kontroller Pisi’ye ve birbirine binmez (TV6)', async ({ page }) => {
    await openSampleProject(page);
    const layout = () =>
        page.evaluate(() => {
            const box = (element) => element.getBoundingClientRect();
            const cat = box(document.querySelector('.pisi-pet-body'));
            const controls = [...document.querySelectorAll('.pisi-ruler-month, .pisi-ruler-today:not([hidden]), .pisi-ruler-track, .pisi-tabs')].map(box);
            const overlaps = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
            const scroll = box(document.querySelector('[data-home="scroll"]'));
            return {
                // The cat stands above everything on the ruler.
                underCat: controls.filter((control) => overlaps(control, cat)).length,
                // The month and "Today" are 48 px tall and hang over the weekday names on purpose; they never reach the days' numbers.
                crossing: [...document.querySelectorAll('.pisi-ruler-month, .pisi-ruler-today:not([hidden])')]
                    .map(box)
                    .some((a, index, heads) =>
                        [...heads.slice(index + 1), ...[...document.querySelectorAll('.pisi-ruler-face')].map(box)].some((b) => overlaps(a, b))
                    ),
                room: scroll.height
            };
        });
    await page.locator('[data-ruler="track"] [data-date="2026-11-12"]').tap();
    for (const [name, viewport, fontSize] of [
        ['dik', PORTRAIT, ''],
        ['dik %130', PORTRAIT, '130%'],
        ['yatay', LANDSCAPE, ''],
        ['yatay %130', LANDSCAPE, '130%']
    ]) {
        await page.setViewportSize(viewport);
        await page.evaluate((size) => (document.documentElement.style.fontSize = size), fontSize);
        const result = await layout();
        expect(result.underCat, name).toBe(0);
        expect(result.crossing, name).toBe(false);
        expect(result.room, name).toBeGreaterThanOrEqual(120);
        // The selected day stays in view after the strip changes width.
        await expect
            .poll(
                () =>
                    page.locator('[data-ruler="track"]').evaluate((track) => {
                        const item = track.querySelector('[aria-pressed="true"]').getBoundingClientRect();
                        const strip = track.getBoundingClientRect();
                        return item.left >= strip.left && item.right <= strip.right;
                    }),
                { message: name }
            )
            .toBe(true);
        expect(await overflowsSideways(page), name).toBe(false);
    }
    await shot(page, '94-landscape-ruler-font-130');
});
