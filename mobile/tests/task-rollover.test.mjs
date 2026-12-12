// The task day rollover on the phone (docs/task-plan.md §3.2.3): the last day
// with Pisi open is a device setting, one run at a time, and the midnight timer.

import { describe, expect, it } from 'vitest';
import { createPreferences } from '../src/app/preferences.mjs';
import { createTaskRollover } from '../src/app/task-rollover.mjs';

function memoryStorage() {
    const values = new Map();
    return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)) };
}

function setup(start = new Date(2026, 10, 21, 9, 0)) {
    const clock = { now: new Date(start) };
    const calls = [];
    const seen = [];
    const timers = [];
    let release = null;
    const tasks = {
        hold: false,
        dueToday: [],
        async rollover({ activeDay, seenDue }) {
            calls.push(activeDay);
            seen.push(seenDue);
            if (tasks.hold) await new Promise((resolve) => (release = resolve));
            return { ok: true, changed: false, tasks: [], dueToday: tasks.dueToday };
        }
    };
    const preferences = createPreferences(memoryStorage(), ['tr', 'eng']);
    const newDays = [];
    const rollover = createTaskRollover({
        tasks,
        preferences,
        now: () => new Date(clock.now),
        setTimer: (callback, delay) => timers.push({ callback, delay }) - 1,
        clearTimer: (index) => {
            if (index !== null && timers[index]) timers[index].cleared = true;
        },
        onNewDay: (day) => newDays.push(day)
    });
    return { clock, calls, seen, timers, tasks, preferences, rollover, newDays, release: () => release?.() };
}

describe('görev gün devri (telefon)', () => {
    it('son açık gün cihazda tutulur: ilk gün bilinmez, ertesi gün dün verilir, aynı gün aynı gün', async () => {
        const { clock, calls, seen, tasks, preferences, rollover } = setup();
        tasks.dueToday = ['task_a'];
        await rollover.run();
        expect(preferences.getTaskActiveDay()).toEqual({ day: '2026-11-21', previous: null, due: ['task_a'], previousDue: [] });
        tasks.dueToday = ['task_b'];
        await rollover.run();
        expect(preferences.getTaskActiveDay().due).toEqual(['task_a', 'task_b']);
        clock.now = new Date(2026, 10, 24, 8, 0);
        tasks.dueToday = [];
        await rollover.run();
        await rollover.run();
        expect(calls).toEqual([null, null, '2026-11-21', '2026-11-21']);
        // The tasks seen due on the last day go with it (pisi-error.md §5k).
        expect(seen.slice(2)).toEqual([
            ['task_a', 'task_b'],
            ['task_a', 'task_b']
        ]);
        expect(preferences.getTaskActiveDay()).toEqual({ day: '2026-11-24', previous: '2026-11-21', due: [], previousDue: ['task_a', 'task_b'] });
    });

    it('çalışırken gelen istek bir kez daha çalıştırır; okunamayan görevlerde gün yazılmaz', async () => {
        const { calls, tasks, rollover, preferences, release } = setup();
        tasks.hold = true;
        const first = rollover.run();
        const second = rollover.run();
        const third = rollover.run();
        tasks.hold = false;
        release();
        await Promise.all([first, second, third]);
        expect(calls).toHaveLength(2);

        tasks.rollover = async () => null;
        preferences.setTaskActiveDay({ day: '2026-11-20', previous: null });
        await rollover.run();
        expect(preferences.getTaskActiveDay()).toEqual({ day: '2026-11-20', previous: null, due: [], previousDue: [] });
    });

    it('gece yarısı zamanlayıcısı yeni günü bildirir ve devri çalıştırır; durdurulunca çalışmaz', async () => {
        const { clock, calls, timers, rollover, newDays } = setup(new Date(2026, 10, 21, 23, 0));
        await rollover.run();
        const timer = timers.at(-1);
        expect(timer.delay).toBe(60 * 60 * 1000 + 5000);
        clock.now = new Date(2026, 10, 22, 0, 0, 5);
        timer.callback();
        await rollover.run();
        expect(newDays).toEqual(['2026-11-22']);
        expect(calls.at(-1)).toBe('2026-11-21');

        rollover.stop();
        expect(timers.at(-1).cleared).toBe(true);
        expect(await rollover.run()).toBeNull();
    });
});
