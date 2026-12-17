import path from 'node:path';
import { expect, test } from '@playwright/test';
import { back, open, openFromMenu, overflowsSideways, readProjectFolder, screen, seedProjectFiles, shot } from './helpers.mjs';

// The diary feed (shared/diary-feed.mjs) over the desktop's own project: its written days newest first with only
// what was written; the days that hold only tasks are left out. A day's date opens it on the Pisi tab.

const fixture = path.resolve(import.meta.dirname, '../../tests/fixtures/desktop-project');
const days = (page) => page.locator('.pisi-diaries-day');

test('günlükler: masaüstünün yazılmış günleri yeniden eskiye, görev bölümü olmadan; tarih o günü açar', async ({ page }) => {
    await open(page);
    await seedProjectFiles(page, readProjectFolder(fixture));
    await page.reload();
    await expect(screen(page)).toHaveAttribute('data-screen', 'pisi');
    await openFromMenu(page, 'diaries');
    await expect(page.locator('.pisi-header-title')).toHaveText('Günlükler');
    await expect(days(page)).toHaveCount(2);
    expect(await days(page).evaluateAll((items) => items.map((item) => item.dataset.date))).toEqual(['2026-11-13', '2026-11-12']);
    await expect(days(page).first()).toContainText('Veri katmanı için notlar aldım.');
    await expect(page.locator('.pisi-diaries-list [data-protected="diary-tasks"], .pisi-diaries-list .pisi-task')).toHaveCount(0);
    await expect(page.locator('.pisi-diaries-list [contenteditable]')).toHaveCount(0);
    // The date is a touch target of its own.
    const box = await page.locator('.pisi-diaries-date').first().boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(48);
    expect(await overflowsSideways(page)).toBe(false);
    await shot(page, '56-diaries');

    await page.locator('.pisi-diaries-date[data-day="2026-11-12"]').tap();
    await expect(screen(page)).toHaveAttribute('data-screen', 'pisi');
    await expect(page.locator('[data-home="title"] time')).toHaveAttribute('datetime', '2026-11-12');
    await openFromMenu(page, 'diaries');
    await back(page);
    await expect(screen(page)).toHaveAttribute('data-screen', 'pisi');
});
