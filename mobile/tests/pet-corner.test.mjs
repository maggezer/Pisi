import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PISI_PET_SLEEP_AFTER_MS } from '../../shared/pet-model.mjs';
import { createApp } from '../src/app/app.mjs';
import { createPetCorner } from '../src/screens/pisi/pet-corner.mjs';
import { NOW, TODAY, createMemoryProject, storeJson } from './data-helpers.mjs';
import { createFakePlatform, createFakeStorage, createFakeSystemTheme } from './helpers.mjs';

const root = path.resolve(import.meta.dirname, '..');
let clock;
const timers = () => ({ setTimer: (callback, delay) => setTimeout(callback, delay), clearTimer: (timer) => clearTimeout(timer) });

/** A pet whose clock moves with the fake timers. */
function makePet() {
    const pet = createPetCorner({ label: 'Pisi', now: () => clock, random: () => 0, ...timers() });
    document.body.append(pet.element);
    return pet;
}

async function advance(ms) {
    clock += ms;
    await vi.advanceTimersByTimeAsync(ms);
}

const playing = (pet) => pet.element.dataset.petAnimation;

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    clock = 1_000_000;
});

afterEach(() => {
    document.body.replaceChildren();
    vi.useRealTimers();
});

describe('Pisi’nin köşesi (TM4)', () => {
    it('kare dizisi docs’taki yer tutucunun aynısıdır (TV9)', () => {
        for (const name of ['pisi-pet-sheet.png', 'pisi-pet-sheet.json']) {
            const app = fs.readFileSync(path.join(root, 'src/assets/pet', name));
            const docs = fs.readFileSync(path.join(root, '../docs/design/tezhip/pet', name));
            expect(app.equals(docs), name).toBe(true);
        }
    });

    it('“Pisi” adlı bir düğmedir; görünene kadar durur, sonra bekler ve göz kırpar', async () => {
        const pet = makePet();
        expect(pet.element.getAttribute('aria-label')).toBe('Pisi');
        expect(pet.element.tagName).toBe('BUTTON');
        expect(playing(pet)).toBe('idle');
        expect(pet.element.hasAttribute('data-pet-paused')).toBe(true);
        expect(vi.getTimerCount()).toBe(0);

        pet.setActive(true);
        expect(pet.element.hasAttribute('data-pet-paused')).toBe(false);
        const sprite = pet.element.querySelector('.pisi-pet-sprite');
        expect(sprite.getAttribute('aria-hidden')).toBe('true');
        expect(sprite.style.getPropertyValue('--pisi-pet-frame-w')).toBe('56px');
        expect(sprite.style.getPropertyValue('--pisi-pet-row')).toBe('0');
        await advance(4000);
        expect(playing(pet)).toBe('blink');
        expect(sprite.style.getPropertyValue('--pisi-pet-row')).toBe('1');
        expect(sprite.style.getPropertyValue('--pisi-pet-frame-ms')).toBe('90');
        await advance(360);
        expect(playing(pet)).toBe('idle');
    });

    it('dokununca happy oynar ve sonra bekler (K8)', async () => {
        const pet = makePet();
        pet.setActive(true);
        pet.element.click();
        expect(playing(pet)).toBe('happy');
        await advance(1440);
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

    it('köşede oynar; görev tamamlanınca happy, sekmeden çıkınca ve uygulama arkadayken durur', async () => {
        const { platform } = await start();
        const pet = $('.pisi-ruler .pisi-pet');
        expect(pet.getAttribute('aria-label')).toBe('Pisi');
        expect($('.pisi-ruler').dataset.corner).toBe('pet');
        expect(pet.hasAttribute('data-pet-paused')).toBe(false);

        $(`[data-task-toggle="${task.id}"]`).click();
        await vi.advanceTimersByTimeAsync(0);
        expect(pet.dataset.petAnimation).toBe('happy');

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

    it('Ayarlar’dan kapatılınca köşe kalkar, cetvel tam genişlik olur; tercih saklanır (TV1)', async () => {
        const { storage } = await start();
        $('[data-action="launcher"]').click();
        $('[data-menu="settings"]').click();
        const row = () => $('[data-setting="pet"]');
        expect(row().querySelector('.pisi-row-value').textContent).toBe('Açık');
        row().click();
        expect($('[role="radio"][data-value="on"]').getAttribute('aria-checked')).toBe('true');
        $('[role="radio"][data-value="off"]').click();
        expect(storage.values.get('pisi.mobile.pet')).toBe('off');
        expect(row().querySelector('.pisi-row-value').textContent).toBe('Kapalı');
        expect($('.pisi-pet')).toBe(null);

        app.destroy();
        host.remove();
        await start({ 'pisi.mobile.pet': 'off' });
        expect($('.pisi-ruler').dataset.corner).toBe('off');
        expect($('.pisi-pet')).toBe(null);
    });
});
