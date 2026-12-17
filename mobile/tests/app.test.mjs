import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app/app.mjs';
import { createFakePlatform, createFakeStorage, createFakeSystemTheme } from './helpers.mjs';

let app;
let root;

function start(options = {}) {
    const platform = options.platform ?? createFakePlatform();
    const storage = options.storage ?? createFakeStorage();
    const systemTheme = options.systemTheme ?? createFakeSystemTheme(options.dark ?? false);
    app = createApp({
        root,
        platform,
        storage,
        systemTheme,
        deviceLanguage: options.deviceLanguage ?? 'tr-TR',
        // Saturday 14 November 2026, local time.
        now: () => new Date(2026, 10, 14, 9, 30)
    });
    return { platform, storage, systemTheme };
}

const screen = () => root.querySelector('[data-screen]')?.dataset.screen;
const title = () => root.querySelector('.pisi-header-title').textContent;
const tap = (selector) => root.querySelector(selector).click();
const tabLabels = () => [...root.querySelectorAll('.pisi-tab')].map((tab) => tab.textContent);
// The Pisi tab has no bottom navigation: other screens open from its menu.
function openTab(tab) {
    if (root.querySelector('[data-action="launcher"]')) {
        tap('[data-action="launcher"]');
        tap(`[data-menu="${tab}"]`);
    } else tap(`[data-tab="${tab}"]`);
}
const openSettings = () => (root.querySelector('[data-action="launcher"]') ? openTab('settings') : tap('[data-action="settings"]'));

beforeEach(() => {
    document.documentElement.removeAttribute('data-theme');
    document.head.innerHTML = '<meta name="theme-color" content="" />';
    document.body.innerHTML = '<div id="app"></div>';
    root = document.getElementById('app');
});

afterEach(() => app?.destroy());

describe('uygulama kabuğu', () => {
    it('soğuk açılışta Pisi ekranı bugünün tarihiyle gelir', () => {
        start();
        expect(screen()).toBe('pisi');
        expect(root.querySelector('h1 time').getAttribute('datetime')).toBe('2026-11-14');
        expect(root.querySelector('h1 time').textContent).toBe('Cumartesi, 14 Kasım');
        // Today is selected: the ruler names the month and shows no "Today" button.
        expect(root.querySelector('.pisi-ruler-month-text').textContent).toBe('Kasım');
        expect(root.querySelector('[data-action="go-today"]').hidden).toBe(true);
        // The Pisi tab draws its own header and hides the bottom navigation.
        expect(root.querySelector('.pisi-tabs')).toBe(null);
        expect(root.querySelector('.pisi-header')).toBe(null);
    });

    it('Pisi menüsü her ekranı iki dokunuşla açar; öteki sekmelerde alt menüde beş etiketli sekme vardır', () => {
        start();
        tap('[data-action="launcher"]');
        expect([...root.querySelectorAll('[data-menu]')].map((item) => item.textContent)).toEqual([
            'Görevler',
            'Notlar',
            'Takvim',
            'Günlükler',
            'Haritalar',
            'Ayarlar'
        ]);
        expect(root.querySelectorAll('[data-menu] svg').length).toBe(6);
        tap('[data-menu="tasks"]');
        expect(screen()).toBe('tasks');
        expect(root.querySelector('[role="dialog"]')).toBe(null);
        expect(tabLabels()).toEqual(['Pisi', 'Görevler', 'Notlar', 'Takvim', 'Haritalar']);
        for (const tab of ['tasks', 'notes', 'calendar', 'maps']) {
            tap(`[data-tab="${tab}"]`);
            expect(screen()).toBe(tab);
            expect(root.querySelector(`[data-tab="${tab}"]`).getAttribute('aria-current')).toBe('page');
            expect(root.querySelectorAll('[aria-current="page"]').length).toBe(1);
        }
        expect(root.querySelector('[data-action="settings"]').getAttribute('aria-label')).toBe('Ayarları aç');
        tap('[data-action="settings"]');
        expect(screen()).toBe('settings');
        expect(title()).toBe('Ayarlar');
        expect(root.querySelector('.pisi-tabs')).toBe(null);
    });

    it('Android geri tuşu: sheet, alt ekran, Pisi sekmesi, sonra arka plan', () => {
        const { platform } = start();
        openTab('tasks');
        tap('[data-action="settings"]');
        tap('[data-setting="theme"]');
        expect(root.querySelector('[role="dialog"]')).not.toBe(null);

        platform.pressBack();
        expect(root.querySelector('[role="dialog"]')).toBe(null);
        expect(screen()).toBe('settings');
        expect(document.activeElement.dataset.setting).toBe('theme');

        platform.pressBack();
        expect(screen()).toBe('tasks');
        platform.pressBack();
        expect(screen()).toBe('pisi');
        expect(platform.calls.minimize).toBe(0);

        platform.pressBack();
        expect(platform.calls.minimize).toBe(1);
        expect(screen()).toBe('pisi');
    });

    it('başlıktaki Geri düğmesi alt ekranı kapatır', () => {
        start();
        openTab('notes');
        tap('[data-action="settings"]');
        tap('[data-action="back"]');
        expect(screen()).toBe('notes');
    });

    it('tema: sistemi izler, seçim saklanır ve sistem çubuklarına iletilir', () => {
        const { platform, storage, systemTheme } = start({ dark: true });
        expect(document.documentElement.dataset.theme).toBe('dark');
        expect(platform.calls.systemBars.at(-1)).toEqual({ dark: true, color: '#16130f' });
        expect(document.querySelector('meta[name="theme-color"]').getAttribute('content')).toBe('#16130f');

        systemTheme.set(false);
        expect(document.documentElement.dataset.theme).toBe('light');

        openSettings();
        tap('[data-setting="theme"]');
        expect(root.querySelector('[role="radio"][aria-checked="true"]').dataset.value).toBe('system');
        expect(document.activeElement.dataset.value).toBe('system');
        tap('[role="radio"][data-value="dark"]');

        expect(document.documentElement.dataset.theme).toBe('dark');
        expect(storage.values.get('pisi.mobile.theme')).toBe('dark');
        expect(root.querySelector('[role="dialog"]')).toBe(null);
        expect(root.querySelector('[data-setting="theme"] .pisi-row-value').textContent).toBe('Koyu');
        expect(platform.calls.systemBars.at(-1).dark).toBe(true);

        // A forced theme no longer follows the system.
        systemTheme.set(false);
        expect(document.documentElement.dataset.theme).toBe('dark');
    });

    it('dil: cihaz dilinden gelir, değiştirilince bütün metinler ve html lang değişir', () => {
        const { storage } = start({ deviceLanguage: 'en-US' });
        expect(document.documentElement.lang).toBe('en');
        expect(root.querySelector('h1 time').textContent).toBe('Saturday, 14 November');
        expect([...root.querySelectorAll('.pisi-home-heading')].map((heading) => heading.textContent)).toEqual(['Diary', 'Tasks']);
        expect(root.querySelector('.pisi-ruler-month-text').textContent).toBe('November');
        expect(root.querySelector('[data-action="go-today"]').textContent).toBe('Today');

        openSettings();
        tap('[data-setting="language"]');
        tap('[role="radio"][data-value="tr"]');
        expect(title()).toBe('Ayarlar');
        expect(document.documentElement.lang).toBe('tr');
        expect(storage.values.get('pisi.mobile.language')).toBe('tr');

        // The stored choice wins over the device language on the next start.
        app.destroy();
        start({ deviceLanguage: 'en-US', storage });
        expect([...root.querySelectorAll('.pisi-home-heading')].map((heading) => heading.textContent)).toEqual(['Günlük', 'Görevler']);
        expect(root.querySelector('.pisi-ruler-month-text').textContent).toBe('Kasım');
    });

    it('bekleyen kayıtlar duraklatmada, ekran değişiminde ve geri tuşunda yazılır', async () => {
        const { platform } = start();
        let flushed = 0;
        app.lifecycle.registerFlush(() => void (flushed += 1));

        platform.pause();
        openTab('tasks');
        platform.pressBack();
        await Promise.resolve();
        expect(flushed).toBe(3);
    });

    it('her düğmenin erişilebilir bir adı vardır', () => {
        start();
        for (const button of root.querySelectorAll('button')) {
            expect((button.getAttribute('aria-label') || button.textContent).trim()).not.toBe('');
        }
        openSettings();
        tap('[data-setting="language"]');
        for (const button of root.querySelectorAll('button')) {
            expect((button.getAttribute('aria-label') || button.textContent).trim()).not.toBe('');
        }
        const dialog = root.querySelector('[role="dialog"]');
        expect(dialog.getAttribute('aria-modal')).toBe('true');
        expect(document.getElementById(dialog.getAttribute('aria-labelledby')).textContent).toBe('Dil');
    });
});
