// The reminders' Android bridge (platform/notifications.mjs) over Capacitor's
// own plugin Proxy, and the app started again on a paired phone. A Capacitor
// plugin answers every property with a method, `then` too: a promise resolved
// with the plugin waited for ever, so on the phone the project's opening never
// got past the reminder permission: after a restart the notes were not listed
// and the pairing looked gone (the tasks, read before, were there).

import { WebPlugin, registerPlugin } from '@capacitor/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app/app.mjs';
import { createPreferences } from '../src/app/preferences.mjs';
import { PISI_REMINDER_CHANNEL, createReminderScheduler } from '../src/app/reminders.mjs';
import { createI18n } from '../src/i18n/index.mjs';
import { createNotifier } from '../src/platform/notifications.mjs';
import { NOW, TODAY } from './data-helpers.mjs';
import { createFakeSyncServer } from './helpers/fake-sync-server.mjs';
import { createDesktop, createPhone, nodeDoc, pairWithCode } from './helpers/sync-devices.mjs';
import { createFakePlatform, createFakeStorage, createFakeSystemTheme } from './helpers.mjs';

const t = createI18n('tr').t;

/** The web side of a plugin, as Capacitor runs it: what Android would answer, and every call made. */
class FakeLocalNotifications extends WebPlugin {
    constructor({ display = 'granted', exact = 'granted' } = {}) {
        super();
        this.display = display;
        this.exact = exact;
        this.calls = [];
        this.pending = [];
    }
    async checkPermissions() {
        this.calls.push('checkPermissions');
        return { display: this.display };
    }
    async requestPermissions() {
        this.calls.push('requestPermissions');
        if (this.display === 'prompt') this.display = 'granted';
        return { display: this.display };
    }
    async checkExactNotificationSetting() {
        this.calls.push('checkExactNotificationSetting');
        return { exact_alarm: this.exact };
    }
    async changeExactNotificationSetting() {
        this.calls.push('changeExactNotificationSetting');
        this.exact = 'granted';
        return { exact_alarm: this.exact };
    }
    async createChannel(channel) {
        this.calls.push('createChannel');
        this.channel = channel;
    }
    async getPending() {
        this.calls.push('getPending');
        return { notifications: this.pending.map((item) => ({ id: item.id, schedule: { at: item.schedule.at.toISOString() }, extra: item.extra })) };
    }
    async schedule({ notifications }) {
        this.calls.push('schedule');
        for (const item of notifications) this.pending = [...this.pending.filter((other) => other.id !== item.id), item];
        return { notifications: notifications.map((item) => ({ id: item.id })) };
    }
    async cancel({ notifications }) {
        this.calls.push('cancel');
        const ids = new Set(notifications.map((item) => item.id));
        this.pending = this.pending.filter((item) => !ids.has(item.id));
    }
    /** The user taps a notification. */
    tap(id) {
        const item = this.pending.find((other) => other.id === id);
        this.notifyListeners('localNotificationActionPerformed', { actionId: 'tap', notification: { id, extra: item?.extra ?? null } });
    }
}

let registered = 0;
/** The bridge over a plugin registered with Capacitor itself, as `@capacitor/local-notifications` registers its own. */
function androidNotifier(options) {
    const plugin = new FakeLocalNotifications(options);
    registered += 1;
    const LocalNotifications = registerPlugin(`PisiTestLocalNotifications${registered}`, { web: plugin });
    return { plugin, notifier: createNotifier({ native: true, loadModule: async () => ({ LocalNotifications }) }) };
}

/** Fails instead of waiting for ever. */
function settles(promise, label) {
    let timer;
    const hung = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} yanıt vermedi`)), 1000);
    });
    return Promise.race([promise, hung]).finally(() => clearTimeout(timer));
}

describe('hatırlatma bildirimleri: Android köprüsü', () => {
    it('Capacitor eklentisinin her çağrısı yanıt verir; eklentiye giden ve dönen değerler', async () => {
        const { plugin, notifier } = androidNotifier({ exact: 'denied' });
        expect(await settles(notifier.permission(), 'permission')).toBe('granted');
        expect(await settles(notifier.exactAlarm(), 'exactAlarm')).toBe('denied');
        expect(await settles(notifier.openExactAlarmSettings(), 'openExactAlarmSettings')).toBe('granted');
        await settles(notifier.ensureChannel({ id: PISI_REMINDER_CHANNEL, name: 'Görev hatırlatmaları', description: 'Açıklama' }), 'ensureChannel');
        expect(plugin.channel).toMatchObject({ id: PISI_REMINDER_CHANNEL, name: 'Görev hatırlatmaları', importance: 4 });

        const at = new Date(2026, 10, 14, 18).getTime();
        await settles(
            notifier.schedule([{ id: 7, title: 'Pisi', body: 'Fatura', at, channelId: PISI_REMINDER_CHANNEL, exact: false, extra: { pisi: 'reminder' } }]),
            'schedule'
        );
        expect(plugin.pending).toHaveLength(1);
        expect(plugin.pending[0]).toMatchObject({ id: 7, body: 'Fatura', isExactNotification: false, autoCancel: true });
        expect(plugin.pending[0].schedule.at.getTime()).toBe(at);
        expect(await settles(notifier.listScheduled(), 'listScheduled')).toEqual([{ id: 7, at, extra: { pisi: 'reminder' } }]);
        await settles(notifier.cancel([7]), 'cancel');
        expect(await settles(notifier.listScheduled(), 'listScheduled')).toEqual([]);
        expect(plugin.calls).toEqual([
            'checkPermissions',
            'checkExactNotificationSetting',
            'changeExactNotificationSetting',
            'createChannel',
            'schedule',
            'getPending',
            'cancel',
            'getPending'
        ]);
    });

    it('izin sorulunca Android’in cevabı döner', async () => {
        const { notifier } = androidNotifier({ display: 'prompt' });
        expect(await settles(notifier.permission(), 'permission')).toBe('prompt');
        expect(await settles(notifier.requestPermission(), 'requestPermission')).toBe('granted');
    });

    it('bildirime dokunulunca ek veri gelir; durdurulunca gelmez', async () => {
        const { plugin, notifier } = androidNotifier();
        await settles(
            notifier.schedule([
                { id: 3, title: 'Pisi', body: 'A', at: Date.now() + 60000, channelId: 'c', exact: true, extra: { pisi: 'reminder', taskId: 'task_a' } }
            ]),
            'schedule'
        );
        const opened = [];
        const stop = notifier.onOpen((extra) => opened.push(extra?.taskId));
        await expect.poll(() => (plugin.tap(3), opened.length)).toBeGreaterThan(0);
        stop();
        await new Promise((resolve) => setTimeout(resolve, 0));
        const seen = opened.length;
        plugin.tap(3);
        expect(opened.length).toBe(seen);
        expect(opened.every((taskId) => taskId === 'task_a')).toBe(true);
    });

    it('zamanlayıcı köprüyle izni açılışta okur ve görevin hatırlatmasını kurar', async () => {
        const { plugin, notifier } = androidNotifier();
        const tasks = {
            getTasks: () => [
                { id: 'task_a', title: 'Rapor', status: 'todo', dueDate: null, reminderMode: 'none', reminderAt: '2026-11-14T15:00', diaryDate: TODAY }
            ],
            isLoaded: () => true,
            subscribe: () => () => {}
        };
        const errors = [];
        const scheduler = createReminderScheduler({
            notifier,
            tasks,
            preferences: createPreferences(createFakeStorage(), ['tr', 'eng']),
            getT: () => t,
            now: () => new Date(NOW),
            setTimer: (callback, delay) => setTimeout(callback, delay),
            clearTimer: (timer) => clearTimeout(timer),
            onError: (error) => errors.push(error)
        });
        await settles(scheduler.ready(), 'ready');
        expect(scheduler.getStatus()).toMatchObject({ permission: 'granted', exact: 'granted' });
        scheduler.refresh();
        await settles(scheduler.settled(), 'settled');
        expect(plugin.pending.map((item) => item.body)).toEqual(['Rapor']);
        expect(scheduler.getStatus()).toMatchObject({ count: 1, next: new Date(2026, 10, 14, 15).getTime() });
        expect(errors).toEqual([]);
        scheduler.destroy();
    });
});

describe('eşleşmiş telefon yeniden açılınca', () => {
    const NOTE = 'Toplantı.node';
    const TASK_ID = 'task_00000000-0000-4000-9000-000000000001';
    let app = null;
    let root;
    beforeEach(() => {
        root = document.createElement('div');
        document.body.append(root);
    });
    afterEach(() => {
        app?.destroy();
        app = null;
        root.remove();
    });

    /** A phone paired with a desktop that has a note and a task with a reminder; the phone has downloaded them and is closed. */
    async function pairedThenClosed() {
        const server = createFakeSyncServer();
        const desktop = await createDesktop(server);
        desktop.write(NOTE, nodeDoc('node_aaaaaaaa-0000-4000-8000-000000000001', 'Toplantı', [['b1', 'Gündem']]));
        desktop.write('.pisi/tasks.json', {
            version: 2,
            updatedAt: null,
            tasks: [
                {
                    id: TASK_ID,
                    title: 'Faturayı öde',
                    tags: [],
                    status: 'todo',
                    priority: 3,
                    dueDate: null,
                    dueTime: null,
                    repeat: 'none',
                    completionOffsetDays: null,
                    reminderMode: 'none',
                    reminderAt: '2026-11-14T18:00',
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
                }
            ]
        });
        await desktop.sync();
        const phone = createPhone(server);
        await phone.project.open();
        await phone.service.init();
        await pairWithCode(desktop, phone);
        await phone.service.sync('test');
        expect(await phone.driver.exists(NOTE)).toBe(true);
        phone.service.destroy();
        return { server, phone };
    }

    function startApp(server, phone, notifier) {
        const again = createPhone(server, { driver: phone.driver, stateDriver: phone.stateDriver, secrets: phone.secrets });
        const errors = [];
        app = createApp({
            root,
            platform: createFakePlatform(),
            storage: createFakeStorage(),
            systemTheme: createFakeSystemTheme(),
            deviceLanguage: 'tr-TR',
            project: again.project,
            sync: again.service,
            notifier,
            now: () => new Date(NOW),
            onError: (error) => errors.push(error)
        });
        return { again, errors };
    }

    const $ = (selector) => root.querySelector(selector);
    const openSettings = () => {
        $('[data-action="launcher"]').click();
        $('[data-menu="settings"]').click();
    };

    function expectOpened(again) {
        // Settings: the pairing is there and the notes and tasks are counted.
        openSettings();
        expect($('[data-sync="pair"]')).toBeNull();
        expect($('[data-sync="space"] .pisi-row-value').textContent).toBe('Pisi Projem');
        expect(again.service.isPaired()).toBe(true);
        expect($('[data-project="notes"] .pisi-row-value').textContent).toBe('1');
        expect($('[data-project="tasks"] .pisi-row-value').textContent).toBe('1');
        // The Notes tab lists the note.
        app.router.selectTab('notes');
        expect($(`[data-note="${NOTE}"]`)).not.toBeNull();
    }

    it('bildirim izni verilmiş telefonda notlar listelenir, eşleşme durur ve hatırlatma kurulur', async () => {
        const { server, phone } = await pairedThenClosed();
        const { plugin, notifier } = androidNotifier({ display: 'granted' });
        const { again, errors } = startApp(server, phone, notifier);
        await settles(app.ready, 'proje açılışı');
        await settles(app.remindersSettled(), 'hatırlatma planı');
        expectOpened(again);
        expect(plugin.pending.map((item) => [item.body, item.extra.taskId])).toEqual([['Faturayı öde', TASK_ID]]);
        expect(errors).toEqual([]);
    });

    it('Android hatırlatma iznine hiç cevap vermese de proje açılır: notlar listelenir, eşleşme durur', async () => {
        const { server, phone } = await pairedThenClosed();
        const never = () => new Promise(() => {});
        const silent = {
            permission: never,
            requestPermission: never,
            exactAlarm: never,
            openExactAlarmSettings: never,
            ensureChannel: never,
            listScheduled: never,
            schedule: never,
            cancel: never,
            onOpen: () => () => {}
        };
        const { again, errors } = startApp(server, phone, silent);
        await app.ready;
        expectOpened(again);
        // The wait is told, so that a notifier that does not answer is seen in the log.
        expect(errors.map((error) => error.message)).toEqual(['Pisi reminders: Android did not say whether notifications are allowed']);
    });
});
