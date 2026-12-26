import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PISI_PET_SLEEP_AFTER_MS } from '../../shared/pet-model.mjs';
import { createApp } from '../src/app/app.mjs';
import { createPet } from '../src/screens/pisi/pet.mjs';
import { NOW, TODAY, createMemoryProject, storeJson } from './data-helpers.mjs';
import { createFakePlatform, createFakeStorage, createFakeSystemTheme } from './helpers.mjs';

let clock;
const timers = () => ({ setTimer: (callback, delay) => setTimeout(callback, delay), clearTimer: (timer) => clearTimeout(timer) });

/** A pet on a 400 px wide line whose clock moves with the fake timers. With `random` 0 it blinks after each sitting. */
function makePet({ kind = 'misket' } = {}) {
    const pet = createPet({ kind, label: 'Pisi', now: () => clock, random: () => 0, ...timers() });
    document.body.append(pet.element);
    return pet;
}

async function advance(ms) {
    clock += ms;
    await vi.advanceTimersByTimeAsync(ms);
}

const body = (pet) => pet.element.querySelector('.pisi-pet-body');
const playing = (pet) => body(pet).dataset.petAnimation;

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    clock = 1_000_000;
    vi.spyOn(window.HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400);
});

afterEach(() => {
    document.body.replaceChildren();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('Pisi cetvelin üstünde (TM6)', () => {
    it('“Pisi” adlı bir düğmedir; görünene kadar durur, sonra oturur ve göz kırpar', async () => {
        const pet = makePet();
        expect(body(pet).getAttribute('aria-label')).toBe('Pisi');
        expect(body(pet).tagName).toBe('BUTTON');
        expect(playing(pet)).toBe('idle');
        expect(pet.element.hasAttribute('data-pet-paused')).toBe(true);
        expect(vi.getTimerCount()).toBe(0);

        pet.setActive(true);
        expect(pet.element.hasAttribute('data-pet-paused')).toBe(false);
        expect(pet.element.querySelector('.pisi-pet-sprite').getAttribute('aria-hidden')).toBe('true');
        const value = (name) => pet.element.style.getPropertyValue(`--pisi-pet-${name}`);
        expect(value('sheet')).toContain('misket');
        expect([value('row'), value('rounds')]).toEqual(['1', 'infinite']);
        await advance(2500);
        expect(playing(pet)).toBe('blink');
        expect([value('row'), value('frame-ms'), value('rounds')]).toEqual(['2', '80', '1']);
        await advance(320);
        expect(playing(pet)).toBe('idle');
        expect(makePet({ kind: 'van' }).element.style.getPropertyValue('--pisi-pet-sheet')).toContain('van');
    });

    it('dokununca happy oynar ve sonra oturur (K8)', async () => {
        const pet = makePet();
        pet.setActive(true);
        body(pet).click();
        expect(playing(pet)).toBe('happy');
        await advance(1320);
        expect(playing(pet)).toBe('idle');
    });

    it('5 dakika dokunulmazsa uyur; ekrana dokunmak onu uyandırır', async () => {
        const pet = makePet();
        pet.setActive(true);
        for (let elapsed = 0; elapsed < PISI_PET_SLEEP_AFTER_MS + 10_000; elapsed += 1000) await advance(1000);
        expect(playing(pet)).toBe('sleep');
        expect(vi.getTimerCount()).toBe(0);
        pet.interact();
        expect(playing(pet)).toBe('idle');
        expect(vi.getTimerCount()).toBe(1);
    });

    it('sekme görünmezken ya da uygulama arkadayken zamanlayıcı çalışmaz; tamamlamanın happy’si dönünce oynar (TV5)', async () => {
        const pet = makePet();
        pet.setActive(true);
        pet.setActive(false);
        expect(pet.element.hasAttribute('data-pet-paused')).toBe(true);
        expect(vi.getTimerCount()).toBe(0);
        pet.cheer();
        expect(vi.getTimerCount()).toBe(0);
        expect(playing(pet)).toBe('idle');
        pet.setActive(true);
        expect(playing(pet)).toBe('happy');
        pet.destroy();
        expect(vi.getTimerCount()).toBe(0);
    });
});

describe('Pisi sekmesinde ve Ayarlar’da', () => {
    let app;
    let host;
    const $ = (selector) => host.querySelector(selector);
    const task = {
        id: 'task_00000000-0000-4000-9000-000000000001',
        title: 'Sabah yürüyüşü',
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
        manualOrder: 1,
        noteId: null,
        diaryDate: TODAY,
        durationMinutes: 0,
        actualMinutes: 0,
        completions: [],
        createdAt: '2026-11-01T08:00:00.000Z',
        updatedAt: '2026-11-01T08:00:00.000Z',
        completedAt: null,
        completedOn: null
    };

    async function start(storage = {}) {
        host = document.createElement('div');
        document.body.append(host);
        const platform = createFakePlatform();
        const values = createFakeStorage(storage);
        const memory = createMemoryProject({ '.pisi/tasks.json': storeJson({ version: 2, updatedAt: null, tasks: [task] }) });
        app = createApp({
            root: host,
            platform,
            storage: values,
            systemTheme: createFakeSystemTheme(),
            deviceLanguage: 'tr-TR',
            project: memory.project,
            now: () => new Date(NOW)
        });
        await app.ready;
        return { platform, storage: values };
    }

    afterEach(() => app?.destroy());

    it('cetvelin üstünde oynar; görev tamamlanınca happy, sekmeden çıkınca ve uygulama arkadayken durur', async () => {
        const { platform } = await start();
        const pet = $('.pisi-ruler .pisi-pet');
        expect(body({ element: pet }).getAttribute('aria-label')).toBe('Pisi');
        expect(pet.hasAttribute('data-pet-paused')).toBe(false);

        $(`[data-task-toggle="${task.id}"]`).click();
        await vi.advanceTimersByTimeAsync(0);
        expect(playing({ element: pet })).toBe('happy');

        platform.pause();
        expect(pet.hasAttribute('data-pet-paused')).toBe(true);
        platform.resume();
        expect(pet.hasAttribute('data-pet-paused')).toBe(false);

        // Another screen takes the tab's place: the pet stands still until the tab is back.
        $('[data-action="launcher"]').click();
        $('[data-menu="settings"]').click();
        expect(pet.isConnected).toBe(false);
        expect(pet.hasAttribute('data-pet-paused')).toBe(true);
        app.router.back();
        await vi.advanceTimersByTimeAsync(0);
        expect($('.pisi-pet')).toBe(pet);
        expect(pet.hasAttribute('data-pet-paused')).toBe(false);
    });

    it('Ayarlar’dan Misket, Van ya da Kapalı seçilir; seçim saklanır, eski “açık” Misket olur (TV1)', async () => {
        const { storage } = await start({ 'pisi.mobile.pet': 'on' });
        expect($('.pisi-pet').dataset.petKind).toBe('misket');
        const openSettings = () => {
            $('[data-action="launcher"]').click();
            $('[data-menu="settings"]').click();
        };
        openSettings();
        const row = () => $('[data-setting="pet"]');
        const choose = (value) => {
            row().click();
            $(`[role="radio"][data-value="${value}"]`).click();
        };
        expect(row().querySelector('.pisi-row-value').textContent).toBe('Misket');
        choose('van');
        expect(storage.values.get('pisi.mobile.pet')).toBe('van');
        app.router.back();
        await vi.advanceTimersByTimeAsync(0);
        expect($('.pisi-pet').dataset.petKind).toBe('van');

        openSettings();
        choose('off');
        expect(storage.values.get('pisi.mobile.pet')).toBe('off');
        expect(row().querySelector('.pisi-row-value').textContent).toBe('Kapalı');

        app.destroy();
        host.remove();
        await start({ 'pisi.mobile.pet': 'off' });
        expect($('.pisi-ruler')).not.toBe(null);
        expect($('.pisi-pet')).toBe(null);
    });
});
