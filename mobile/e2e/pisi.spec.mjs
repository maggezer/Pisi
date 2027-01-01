import { expect, test } from '@playwright/test';
import {
    TODAY,
    back,
    loadSampleProject,
    open,
    openFromHome,
    overflowsSideways,
    projectFiles,
    readProjectJson,
    screen,
    shot,
    smallTargets,
    swipe
} from './helpers.mjs';

const dayTitle = (page) => page.locator('h1 time');
const rulerDay = (page, date) => page.locator(`[data-ruler="track"] [data-date="${date}"]`);
const rulerMonth = (page) => page.locator('.pisi-ruler-month-text');
const group = (page, id) => page.locator(`[data-group="${id}"]`);
const taskTitles = (page, id) => group(page, id).locator('.pisi-task-title');
const diary = (page) => page.locator('[data-diary="text"]');
const storedTasks = async (page) => (await readProjectJson(page, '.pisi/tasks.json')).tasks;

test('soğuk açılış: Pisi ekranı bugünle gelir; gün cetveli ve altında alt menü var', async ({ page }) => {
    await open(page);
    await expect(screen(page)).toHaveAttribute('data-screen', 'pisi');
    await expect(dayTitle(page)).toHaveText('Cumartesi, 14 Kasım');
    await expect(dayTitle(page)).toHaveAttribute('datetime', TODAY);
    await expect(page.locator('[data-action="go-today"]')).toBeHidden();
    await expect(page.locator('.pisi-tab')).toHaveText(['Pisi', 'Görevler', 'Notlar', 'Takvim', 'Haritalar']);
    await expect(page.locator('.pisi-tab[aria-current="page"]')).toHaveText('Pisi');
    await expect(page.locator('.pisi-home-heading')).toHaveText(['Günlük', 'Görevler']);

    // Empty day: a hint in a diary field at least three lines high, a plain "no tasks" text and the add line.
    await expect(diary(page)).toHaveAttribute('placeholder', 'Bugün neler oldu?');
    const lines = await diary(page).evaluate((element) => {
        const style = getComputedStyle(element);
        return (element.clientHeight - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom)) / Number.parseFloat(style.lineHeight);
    });
    expect(lines).toBeGreaterThanOrEqual(3);
    await expect(page.locator('[data-tasks="empty"]')).toHaveText('Bugün için görev yok.');
    await expect(page.getByRole('textbox', { name: 'Görev ekle' })).toBeVisible();

    await expect(rulerDay(page, TODAY)).toHaveAttribute('aria-pressed', 'true');
    await expect(rulerDay(page, TODAY)).toHaveAttribute('aria-current', 'date');
    await expect(rulerMonth(page)).toHaveText('Kasım');
    await expect(page.getByRole('complementary', { name: 'Gün cetveli' })).toBeVisible();
    // No tasks: no open count.
    await expect(page.locator('[data-tasks="open-count"]')).toBeHidden();
    await shot(page, '11-pisi-empty');
});

test('TM2 düzeni: Ayarlar düğmesi sağ üstte, "Günlük" etiketiyle aynı satırda; gün yalnız görünmez başlıkta tam adıyla; kutusuz günlük alanı', async ({
    page
}) => {
    await open(page);
    const viewport = page.viewportSize();
    const settings = await page.getByRole('button', { name: 'Ayarları aç' }).boundingBox();
    // The top right corner: within the first 100 px and against the right edge.
    expect(settings.y + settings.height).toBeLessThan(100);
    expect(viewport.width - (settings.x + settings.width)).toBeLessThan(32);
    expect(Math.min(settings.width, settings.height)).toBeGreaterThanOrEqual(48);
    // The diary's label shares the Settings button's line and stays clear of it.
    const label = await page.locator('#pisi-diary-title').boundingBox();
    expect(Math.abs(label.y + label.height / 2 - (settings.y + settings.height / 2))).toBeLessThanOrEqual(2);
    expect(label.x + label.width).toBeLessThanOrEqual(settings.x);
    // The page's only h1 names the day for screen readers and is not drawn (K2); the month on the ruler opens the picker.
    await expect(page.locator('h1')).toHaveCount(1);
    expect(await page.locator('h1').evaluate((element) => element.getBoundingClientRect().width)).toBeLessThanOrEqual(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cumartesi, 14 Kasım');
    await expect(page.locator('[data-action="pick-date"]')).toHaveAccessibleName(/Cumartesi, 14 Kasım/);
    expect(await page.locator('[data-action="pick-date"]').evaluate((element) => getComputedStyle(element).fontVariantCaps)).toBe('small-caps');
    // The diary is written on the page: no box, only a line under it.
    const field = await diary(page).evaluate((element) => {
        const style = getComputedStyle(element);
        return { top: style.borderTopWidth, bottom: style.borderBottomWidth, background: style.backgroundColor };
    });
    expect(field).toEqual({ top: '0px', bottom: '1px', background: 'rgba(0, 0, 0, 0)' });
});

test('alt menü gün cetvelinin altındadır ve her ekranı tek dokunuşla açar; ay satırı incedir, dokunma alanı 48 px kalır', async ({ page }) => {
    await open(page);
    await rulerDay(page, '2026-11-13').tap();
    await expect(page.locator('[data-action="go-today"]')).toBeVisible();
    const box = (selector) => page.locator(selector).evaluate((element) => element.getBoundingClientRect().toJSON());
    const [ruler, tabs, head, track, month, text, day] = await Promise.all(
        [
            '.pisi-ruler',
            '.pisi-tabs',
            '.pisi-ruler-head',
            '.pisi-ruler-track',
            '.pisi-ruler-month',
            '.pisi-ruler-month-text',
            '.pisi-ruler-day[aria-pressed="true"]'
        ].map(box)
    );
    expect(Math.abs(tabs.top - ruler.bottom)).toBeLessThanOrEqual(1);
    expect(track.top - ruler.top).toBeLessThanOrEqual(36);
    // The month's touch area hangs over the weekday names only: its text ends above the days, and each day keeps 48 px of its own.
    expect(month.height).toBeGreaterThanOrEqual(48);
    expect(text.bottom).toBeLessThanOrEqual(track.top + 1);
    expect(day.bottom - head.bottom).toBeGreaterThanOrEqual(48);

    for (const target of ['tasks', 'notes', 'calendar', 'maps', 'settings']) {
        await openFromHome(page, target);
        await back(page);
        await expect(screen(page)).toHaveAttribute('data-screen', 'pisi');
    }
});

test('görevler: gruplar, iki satıra saran başlık, saat ve öncelik; tamamlama tasks.json’a yazılır ve geri alınır', async ({ page }) => {
    await open(page);
    await loadSampleProject(page);

    // A late task is not carried to today (docs/task-plan.md §3.2.3): "Kira ödemesi" stays on 12 November.
    await expect(group(page, 'overdue')).toHaveCount(0);
    // The day's section (docs/task-plan.md §3.2.2): its own tasks by time and priority, then the undated task living in today's diary.
    await expect(taskTitles(page, 'day')).toHaveText([
        'Sabah yürüyüşü',
        'TÜBİTAK raporunun yöntem bölümünü gözden geçir',
        'Market alışverişi',
        'Okuma listesini düzenle'
    ]);
    await expect(page.locator('[data-action="toggle-completed"]')).toHaveCount(0);
    // TM2: the open tasks are counted at the end of the ruled "Tasks" heading.
    await expect(page.locator('[data-tasks="open-count"]')).toHaveText('4 açık');
    await expect(diary(page)).toHaveValue('Örnek proje yüklendi.');

    // G4: the long title uses the full width and wraps instead of being cut.
    const long = group(page, 'day').locator('.pisi-task').nth(1);
    const title = long.locator('.pisi-task-title');
    expect(
        await title.evaluate((element) => Math.round(element.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(element).lineHeight)))
    ).toBe(2);
    expect(await title.evaluate((element) => element.scrollHeight <= element.clientHeight + 1)).toBe(true);
    const rowBox = await long.boundingBox();
    expect(rowBox.width).toBeGreaterThan(page.viewportSize().width - 40);
    // G5: the planned time and the priority are on the meta line.
    await expect(long.locator('.pisi-task-meta-item')).toHaveText(['10:00', 'Çok düşük']);
    await expect(rulerDay(page, TODAY).locator('.pisi-day-dot')).toHaveCount(2);
    await expect(rulerDay(page, '2026-11-12').locator('.pisi-day-dot-tasks')).toHaveCount(1);
    await page.getByRole('status').waitFor({ state: 'detached' });
    await shot(page, '13-pisi-day');

    const market = (await storedTasks(page)).find((task) => task.title === 'Market alışverişi');
    await page.getByRole('checkbox', { name: 'Tamamla: Market alışverişi' }).tap();
    await expect(page.getByRole('status')).toContainText('Görev tamamlandı.');
    await expect(taskTitles(page, 'day')).toHaveCount(3);
    await expect(page.locator('[data-tasks="open-count"]')).toHaveText('3 açık');
    await expect(page.locator('[data-action="toggle-completed"]')).toHaveText('Tamamlanan (1)');
    await expect.poll(async () => (await storedTasks(page)).find((task) => task.id === market.id).status).toBe('done');
    await shot(page, '14-pisi-completed-undo');

    await page.getByRole('status').getByRole('button', { name: 'Geri al' }).tap();
    await expect(taskTitles(page, 'day')).toHaveCount(4);
    await expect.poll(async () => (await storedTasks(page)).find((task) => task.id === market.id).status).toBe('todo');
    const restored = (await storedTasks(page)).find((task) => task.id === market.id);
    expect({ ...restored, updatedAt: null }).toEqual({ ...market, updatedAt: null });

    // A repeating task (§3.2.3): completing it adds no record; it moves on to tomorrow and stays ☑ today. Undo brings it back.
    const walk = (tasks) => tasks.find((task) => task.title === 'Sabah yürüyüşü');
    await page.getByRole('checkbox', { name: 'Tamamla: Sabah yürüyüşü' }).tap();
    await expect.poll(async () => walk(await storedTasks(page)).dueDate).toBe('2026-11-15');
    expect((await storedTasks(page)).length).toBe(6);
    expect(walk(await storedTasks(page)).completions).toMatchObject([{ date: TODAY, dueDate: TODAY }]);
    await expect.poll(async () => (await readProjectJson(page, 'diary/2026-11-15.node'))?.content ?? '').toContain(walk(await storedTasks(page)).id);
    await page.getByRole('status').getByRole('button', { name: 'Geri al' }).tap();
    await expect.poll(async () => walk(await storedTasks(page)).dueDate).toBe(TODAY);
    expect(walk(await storedTasks(page)).completions).toEqual([]);

    // The row opens the task detail, the same sheet the Tasks tab opens.
    await page.locator('.pisi-task-body', { hasText: 'Sabah yürüyüşü' }).tap();
    const detail = page.getByRole('dialog', { name: 'Görev' });
    await expect(detail.locator('[data-task-input="time"]')).toHaveValue('07:30');
    await expect(detail.locator('[data-task-field="repeat"] .pisi-row-value')).toHaveText('Her gün');
    await shot(page, '15-pisi-task-detail');
    await back(page);
    await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('S20: uygulama açılınca bugünün günlüğü ve günün görevleri ek dokunuş olmadan görünür; geciken görev bugüne gelmez', async ({ page }) => {
    await open(page);
    await loadSampleProject(page);
    // A cold start: nothing is tapped after the app comes up.
    await page.reload();
    await expect(screen(page)).toHaveAttribute('data-screen', 'pisi');
    await expect(dayTitle(page)).toHaveText('Cumartesi, 14 Kasım');
    await expect(diary(page)).toHaveValue('Örnek proje yüklendi.');
    await expect(group(page, 'overdue')).toHaveCount(0);
    await expect(taskTitles(page, 'day')).toHaveText([
        'Sabah yürüyüşü',
        'TÜBİTAK raporunun yöntem bölümünü gözden geçir',
        'Market alışverişi',
        'Okuma listesini düzenle'
    ]);
    for (const locator of [diary(page), group(page, 'day')]) await expect(locator).toBeInViewport();
    // The day's diary file holds the day's section with the ids only (§3.2.2); the screen draws the rest.
    const today = await readProjectJson(page, `diary/${TODAY}.node`);
    const ids = (await storedTasks(page)).filter((task) => task.diaryDate === TODAY || task.dueDate === TODAY).map((task) => task.id);
    for (const id of ids) expect(today.content).toContain(`data-pisi-task-ref="${id}"`);
    expect(today.content).not.toContain('Market alışverişi');
    await shot(page, '13-pisi-open-day');
});

test('görev ekleme: doğal dil çipte görünür; tarih yoksa seçili güne yazılır', async ({ page }) => {
    await open(page);
    const input = page.getByRole('textbox', { name: 'Görev ekle' });
    const chips = page.locator('.pisi-parse-chip');

    await input.fill('yarın 14:00 rapor yaz');
    await expect(chips).toHaveText(['15 Kas', '14:00']);
    await shot(page, '16-pisi-add-task');
    await input.press('Enter');
    await expect(page.getByRole('status')).toContainText('Görev eklendi; günü 15 Kas.');
    // It lives in today's diary (docs/task-plan.md §1.4) and shows there with its own day.
    await expect(taskTitles(page, 'day')).toHaveText(['yarın 14:00 rapor yaz']);
    await expect(group(page, 'day').locator('.pisi-task-meta-date')).toHaveText('15 Kas');
    await expect(input).toHaveValue('');
    await expect(chips).toHaveCount(0);

    await rulerDay(page, '2026-11-16').tap();
    await expect(dayTitle(page)).toHaveText('Pazartesi, 16 Kasım');
    await input.fill('Süt al');
    await expect(chips).toHaveText(['16 Kas']);
    await page.getByRole('button', { name: 'Görevi kaydet' }).tap();
    await expect(taskTitles(page, 'day')).toHaveText(['Süt al']);

    const tasks = await storedTasks(page);
    expect(tasks.map((task) => [task.title, task.dueDate, task.dueTime, task.diaryDate, task.noteId, task.status])).toEqual([
        ['yarın 14:00 rapor yaz', '2026-11-15', '14:00', TODAY, null, 'todo'],
        ['Süt al', '2026-11-16', null, '2026-11-16', null, 'todo']
    ]);
    expect((await readProjectJson(page, '.pisi/tasks.json')).version).toBe(2);
    expect(tasks.every((task) => /^task_[0-9a-f-]{36}$/.test(task.id))).toBe(true);

    // Cold start: both are read back from storage on their own days.
    await page.reload();
    await rulerDay(page, '2026-11-15').tap();
    await expect(taskTitles(page, 'day')).toHaveText(['yarın 14:00 rapor yaz']);
    await expect(group(page, 'day').locator('.pisi-task-meta-time')).toHaveText('14:00');
});

test('günlük: ilk karakterle dosya oluşur, kendiliğinden kaydedilir ve yeniden başlatınca durur', async ({ page }) => {
    await open(page);
    const paths = async () => (await projectFiles(page)).map((file) => file.path).sort();
    await expect(page.locator('[data-tasks="empty"]')).toBeVisible();
    expect(await paths()).toEqual(['.pisi/properties.json', 'diary/.pisi-diary']);

    await diary(page).tap();
    await page.waitForTimeout(900);
    expect(await paths()).toEqual(['.pisi/properties.json', 'diary/.pisi-diary']);

    await diary(page).pressSequentially('Sabah erken kalktım.');
    await expect.poll(paths).toContain('diary/2026-11-14.node');
    const saved = await readProjectJson(page, 'diary/2026-11-14.node');
    expect(saved.pisi).toMatchObject({ type: 'node', title: '14-11-2026' });
    expect(saved.content).toMatch(
        /^<div class="pisi-editor-block" data-pisi-block-id="[^"]+" data-pisi-block-type="paragraph"[^>]*>Sabah erken kalktım\.<\/div>$/
    );
    await expect(rulerDay(page, TODAY).locator('.pisi-day-dot-diary')).toHaveCount(1);
    expect((await paths()).filter((path) => path.endsWith('.tmp'))).toEqual([]);

    // Text typed right before the app is hidden is written without waiting for the timer.
    await diary(page).pressSequentially(' Yürüdüm.');
    await page.evaluate(() => {
        Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect.poll(async () => (await readProjectJson(page, 'diary/2026-11-14.node')).content).toContain('Sabah erken kalktım. Yürüdüm.');

    await page.reload();
    await expect(diary(page)).toHaveValue('Sabah erken kalktım. Yürüdüm.');
    // Another day starts empty and creates nothing until something is written.
    await rulerDay(page, '2026-11-13').tap();
    await expect(diary(page)).toHaveValue('');
    await rulerDay(page, TODAY).tap();
    await expect(diary(page)).toHaveValue('Sabah erken kalktım. Yürüdüm.');
    expect((await paths()).filter((path) => path.startsWith('diary/'))).toEqual(['diary/.pisi-diary', 'diary/2026-11-14.node']);
});

test('gün üç yolla değişir: cetvel, içerikte kaydırma ve tarih seçici', async ({ page }) => {
    await open(page);
    await loadSampleProject(page);

    // 1. The ruler: a tap picks a day; scrolling only moves along it (design-plan §1.4).
    await rulerDay(page, '2026-11-13').tap();
    await expect(dayTitle(page)).toHaveText('Cuma, 13 Kasım');
    await expect(page.locator('[data-action="go-today"]')).toBeVisible();
    await expect(page.locator('[data-action="go-today"]')).toHaveText('Bugün');
    await expect(rulerDay(page, '2026-11-13')).toHaveAttribute('aria-pressed', 'true');
    await expect(rulerDay(page, TODAY)).toHaveAttribute('aria-pressed', 'false');
    await expect(rulerDay(page, TODAY)).toHaveAttribute('aria-current', 'date');
    await shot(page, '17-pisi-other-day');

    const track = page.locator('[data-ruler="track"]');
    const before = await track.evaluate((element) => element.scrollLeft);
    const strip = await track.boundingBox();
    const row = strip.y + strip.height / 2;
    await swipe(page, { x: strip.x + strip.width - 20, y: row }, { x: strip.x + 20, y: row });
    await expect.poll(() => track.evaluate((element) => element.scrollLeft)).toBeGreaterThan(before);
    await page.waitForTimeout(300);
    await expect(dayTitle(page)).toHaveText('Cuma, 13 Kasım');
    await rulerDay(page, '2026-11-17').tap();
    await expect(dayTitle(page)).toHaveText('Salı, 17 Kasım');
    await expect(taskTitles(page, 'day')).toHaveText(['Haftalık plan toplantısı']);

    await page.locator('[data-action="go-today"]').tap();
    await expect(dayTitle(page)).toHaveText('Cumartesi, 14 Kasım');
    await expect(page.locator('[data-action="go-today"]')).toBeHidden();
    await expect(page.locator('[data-action="pick-date"]')).toBeFocused();

    // 2. A sideways swipe on the content; a vertical one only scrolls.
    const box = await page.locator('[data-home="scroll"]').boundingBox();
    const middle = { x: box.x + box.width / 2, y: box.y + box.height / 3 };
    await swipe(page, { x: middle.x + 120, y: middle.y }, { x: middle.x - 120, y: middle.y });
    await expect(dayTitle(page)).toHaveText('Pazar, 15 Kasım');
    await swipe(page, { x: middle.x - 120, y: middle.y }, { x: middle.x + 120, y: middle.y });
    await swipe(page, { x: middle.x - 120, y: middle.y }, { x: middle.x + 120, y: middle.y });
    await expect(dayTitle(page)).toHaveText('Cuma, 13 Kasım');
    await swipe(page, { x: middle.x, y: middle.y + 150 }, { x: middle.x + 20, y: middle.y - 150 });
    await expect(dayTitle(page)).toHaveText('Cuma, 13 Kasım');

    // 3. The date picker behind the month's name on the ruler (K2).
    await page.getByRole('button', { name: 'Cuma, 13 Kasım, tarih seç' }).tap();
    const picker = page.getByRole('dialog', { name: 'Tarih seç' });
    await expect(picker.locator('.pisi-date-month-title')).toHaveText('Kasım 2026');
    await expect(picker.locator('.pisi-date-weekday')).toHaveText(['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']);
    await expect(picker.locator('[data-date="2026-11-13"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(picker.locator(`[data-date="${TODAY}"]`)).toHaveAttribute('aria-current', 'date');
    await expect(picker.locator(`[data-date="${TODAY}"] .pisi-day-dot`)).toHaveCount(2);
    expect(await smallTargets(page)).toEqual([]);
    await shot(page, '18-pisi-date-picker');
    await picker.getByRole('button', { name: 'Sonraki ay' }).tap();
    await picker.locator('[data-date="2026-12-03"]').tap();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(dayTitle(page)).toHaveText('Perşembe, 3 Aralık');
    await expect(rulerMonth(page)).toHaveText('Aralık');
    await expect(rulerDay(page, '2026-12-03')).toHaveAttribute('aria-pressed', 'true');
});

test('cetvel: her gün 48 px dokunma alanı; seçili gün görünür ve ortada, bugün dolu, seçili gün kenarlı, gecikmiş gün kırmızı çizgili', async ({ page }) => {
    await open(page);
    await loadSampleProject(page);
    const size = await rulerDay(page, TODAY).evaluate((item) => [item.offsetWidth, item.offsetHeight]);
    expect(Math.min(...size)).toBeGreaterThanOrEqual(48);
    const centred = () =>
        page.locator('[data-ruler="track"]').evaluate((track) => {
            const item = track.querySelector('[aria-pressed="true"]');
            return Math.abs(item.offsetLeft + item.offsetWidth / 2 - (track.scrollLeft + track.clientWidth / 2));
        });
    expect(await centred()).toBeLessThanOrEqual(1);

    await rulerDay(page, '2026-11-16').tap();
    // The new day slides to the middle.
    await expect.poll(centred).toBeLessThanOrEqual(1);
    const face = (date) =>
        rulerDay(page, date)
            .locator('.pisi-ruler-face')
            .evaluate((element) => [getComputedStyle(element).backgroundColor, getComputedStyle(element).borderTopColor]);
    const [selected, today, plain] = [await face('2026-11-16'), await face(TODAY), await face('2026-11-15')];
    expect(today[0]).not.toBe(plain[0]);
    expect(selected[0]).toBe(plain[0]);
    expect(selected[1]).not.toBe(plain[1]);
    // "Kira ödemesi" is still open on 12 November: a late day.
    await expect(rulerDay(page, '2026-11-12')).toHaveClass(/pisi-ruler-day-late/);
    await expect(rulerDay(page, '2026-11-12')).toHaveAccessibleName(/gecikmiş görev var$/);
    await expect(page.locator('.pisi-ruler-day-late')).toHaveCount(1);

    // The strip runs from edge to edge; the last row scrolls clear of the cat on the ruler's top line (TV6).
    const strip = await page.locator('[data-ruler="track"]').boundingBox();
    expect(Math.abs(strip.x + strip.width - page.viewportSize().width)).toBeLessThanOrEqual(1);
    const scroll = page.locator('[data-home="scroll"]');
    await scroll.evaluate((element) => (element.scrollTop = element.scrollHeight));
    const last = await page.locator('.pisi-task-add-line').boundingBox();
    const cat = await page.locator('.pisi-pet-body').boundingBox();
    expect(last.y + last.height).toBeLessThanOrEqual(cat.y);
});

test('Pisi cetvelin çizgisinde: dokununca ve görev tamamlanınca happy; Ayarlar’dan Van ya da Kapalı seçilir (TM6)', async ({ page }) => {
    await open(page);
    await loadSampleProject(page);
    await page.getByRole('status').waitFor({ state: 'detached' });
    const pet = page.getByRole('button', { name: 'Kedi Pisi', exact: true });
    await expect(pet).toBeVisible();
    await expect(page.locator('.pisi-pet')).not.toHaveAttribute('data-pet-paused', '');
    // The frames move: the sprite plays a stepped animation of the sheet.
    const animation = await pet.locator('.pisi-pet-sprite').evaluate((sprite) => {
        const style = getComputedStyle(sprite);
        return { name: style.animationName, rendering: style.imageRendering, width: sprite.offsetWidth, height: sprite.offsetHeight };
    });
    expect(animation).toEqual({ name: 'pisi-pet-frames', rendering: 'pixelated', width: 84, height: 76 });
    // It stands on the ruler's top line and covers none of the ruler's controls.
    const ruler = await page.locator('.pisi-ruler').boundingBox();
    const box = await pet.boundingBox();
    expect(Math.abs(box.y + box.height - ruler.y)).toBeLessThanOrEqual(1);
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);

    // It may be on its way, so the tap goes to where it is now.
    await pet.dispatchEvent('click');
    await expect(pet).toHaveAttribute('data-pet-animation', 'happy');
    // Tapping leads nowhere (K8).
    await expect(screen(page)).toHaveAttribute('data-screen', 'pisi');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await shot(page, '20-pisi-pet-happy');
    await expect(pet).not.toHaveAttribute('data-pet-animation', 'happy', { timeout: 3000 });

    await page.getByRole('checkbox', { name: 'Tamamla: Market alışverişi' }).tap();
    await expect(pet).toHaveAttribute('data-pet-animation', 'happy');

    // Settings: Van, then none.
    const choose = async (name) => {
        await openFromHome(page, 'settings');
        await page.locator('[data-setting="pet"]').tap();
        await page.getByRole('radio', { name }).tap();
        await expect(page.locator('[data-setting="pet"] .pisi-row-value')).toHaveText(name);
        await back(page);
    };
    await choose('Van');
    await expect(page.locator('.pisi-pet')).toHaveAttribute('data-pet-kind', 'van');
    await choose('Kapalı');
    await expect(page.locator('.pisi-pet')).toHaveCount(0);
    await shot(page, '21-pisi-pet-off');
    // The choice is the device's and lasts.
    await page.reload();
    await expect(page.locator('[data-ruler="track"]')).toBeVisible();
    await expect(page.locator('.pisi-pet')).toHaveCount(0);
});

test('Pisi parmakla tutulup sürüklenir, bırakınca çizgiye iner; gün değişmez, sayfa kaymaz', async ({ page }) => {
    await open(page);
    await loadSampleProject(page);
    const pet = page.locator('.pisi-pet-body');
    await expect(pet).toBeVisible();
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const title = await page.locator('h1 time').getAttribute('datetime');
    const box = await pet.boundingBox();
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await touch('touchStart', x, y);
    for (let index = 1; index <= 10; index += 1) await touch('touchMove', x + (200 - x) * (index / 10), y - index * 25);
    await expect(pet).toHaveAttribute('data-pet-animation', 'held');
    const held = await pet.boundingBox();
    expect(held.x).toBeLessThan(200);
    expect(held.x + held.width).toBeGreaterThan(200);
    expect(held.y + held.height).toBeLessThan(box.y);
    await shot(page, '22-pisi-pet-held');
    await touch('touchEnd');
    const line = (await page.locator('.pisi-ruler').boundingBox()).y;
    await expect.poll(async () => Math.abs((await pet.boundingBox()).y + box.height - line)).toBeLessThanOrEqual(1);
    await expect(pet).not.toHaveAttribute('data-pet-animation', /happy|held/);
    expect(await page.locator('h1 time').getAttribute('datetime')).toBe(title);
    expect(await page.locator('[data-home="scroll"]').evaluate((element) => element.scrollTop)).toBe(0);
});

test.describe('hareket azaltma açıkken Pisi', () => {
    test.use({ reducedMotion: 'reduce' });

    test('tek karede durur', async ({ page }) => {
        await open(page);
        const sprite = page.locator('.pisi-pet-sprite');
        await expect(sprite).toBeVisible();
        expect(await sprite.evaluate((element) => getComputedStyle(element).animationName)).toBe('none');
    });
});

test('%130 yazıda taşma yok, dokunma hedefleri 48 px; İngilizcede metinler çevrilir (G2)', async ({ page }) => {
    await open(page);
    await loadSampleProject(page);
    expect(await smallTargets(page)).toEqual([]);
    await page.evaluate(() => (document.documentElement.style.fontSize = '130%'));
    expect(await overflowsSideways(page)).toBe(false);
    expect(await smallTargets(page)).toEqual([]);
    await page.getByRole('status').waitFor({ state: 'detached' });
    await shot(page, '19-pisi-font-130');

    await openFromHome(page, 'settings');
    await page.locator('[data-setting="language"]').tap();
    await page.getByRole('radio', { name: 'English' }).tap();
    await back(page);
    await expect(page.locator('.pisi-home-heading')).toHaveText(['Diary', 'Tasks']);
    await expect(dayTitle(page)).toHaveText('Saturday, 14 November');
    await expect(rulerMonth(page)).toHaveText('November');
    await expect(rulerDay(page, TODAY)).toHaveAccessibleName('Saturday, 14 November, Today, has tasks, has a diary entry');
    await expect(group(page, 'day').locator('.pisi-task-group-title')).toContainText('This day');
    await expect(group(page, 'day').locator('.pisi-task').first().locator('.pisi-task-meta-item')).toHaveText(['07:30', 'Medium', 'Every day']);
    await page.evaluate(() => (document.documentElement.style.fontSize = ''));
    await shot(page, '19-pisi-english');
});

test.describe('hareket azaltma açıkken', () => {
    test.use({ reducedMotion: 'reduce' });

    test('gün değişimi animasyonsuzdur', async ({ page }) => {
        await open(page);
        await rulerDay(page, '2026-11-15').tap();
        await expect(dayTitle(page)).toHaveText('Pazar, 15 Kasım');
        const animations = await page
            .locator('[data-home="scroll"] > *')
            .evaluateAll((elements) => elements.map((element) => getComputedStyle(element).animationName));
        expect(new Set(animations)).toEqual(new Set(['none']));
    });
});
