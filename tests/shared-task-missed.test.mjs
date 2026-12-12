// A task stays on its own day (docs/task-plan.md §3.2.3): the day rollover,
// missed days, the completion day of a past diary and taking those back.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    completePisiTask,
    getPisiTaskLatestCompletion,
    getPisiTaskMissedDays,
    listPisiTaskRollovers,
    listPisiTasksDueOn,
    normalizePisiTask,
    readPisiTask,
    reopenPisiTask,
    recordPisiTaskDaySeen,
    rollPisiTaskForward,
    stepPisiTaskActiveDay
} from '../shared/task-model.mjs';
import { getPisiTaskDays, getPisiTaskStateOnDay } from '../shared/task-diary.mjs';

const NOTE = 'node_0b6a3c1e';
const at = (day, hour = 9) => new Date(2026, 10, day, hour);
let uuid = 0;
const create = (payload, now = at(10)) => {
    const result = normalizePisiTask({ noteId: NOTE, ...payload }, null, { now, makeUuid: () => `m-${String(++uuid).padStart(4, '0')}` });
    assert.equal(result.ok, true, JSON.stringify(result.errors));
    return result.task;
};
const roll = (task, today, activeDay, hour = 8) => rollPisiTaskForward(task, { today, activeDay, now: at(Number(today.slice(8)), hour) });

test('missed: kayıtta sıralı ve tekil günler; boş ya da geçersiz liste yazılmaz; yeni görevde yok', () => {
    const fresh = create({ title: 'Spor', dueDate: '2026-11-21', repeat: 'daily' });
    assert.equal(Object.hasOwn(fresh, 'missed'), false, 'yeni kayıt missed taşımaz');
    const stored = { ...fresh, missed: ['2026-11-19', 'bozuk', '2026-11-18', '2026-11-19', 7], extra: { kept: true } };
    const read = readPisiTask(stored);
    assert.deepEqual(read.missed, ['2026-11-18', '2026-11-19']);
    assert.deepEqual(read.extra, { kept: true }, 'bilinmeyen alan kalır (GV12)');
    assert.equal(Object.hasOwn(readPisiTask({ ...fresh, missed: ['bozuk'] }), 'missed'), false);
    assert.equal(Object.hasOwn(readPisiTask({ ...fresh, missed: null }), 'missed'), false);

    // A field change keeps the list; a task that does not repeat has no missed day on any diary.
    const renamed = normalizePisiTask({ title: 'Koşu' }, stored, { now: at(22), makeUuid: () => 'x' }).task;
    assert.deepEqual(renamed.missed, ['2026-11-18', '2026-11-19']);
    const once = { ...read, repeat: 'none' };
    assert.deepEqual(getPisiTaskMissedDays(once), []);
    assert.deepEqual(getPisiTaskDays(once), ['2026-11-21']);
});

test('gün devri: yalnız takvimli tekrar ilerler; açık olunan son gün kaçırılmış yazılır, açılmayan günler yazılmaz', () => {
    const weekly = create({ title: 'Haftalık', dueDate: '2026-11-02', repeat: 'weekly', reminderAt: '2026-11-02T07:30' }, at(1));
    const rolled = roll(weekly, '2026-11-24', '2026-11-16');
    assert.equal(rolled.changed, true);
    assert.deepEqual([rolled.task.dueDate, rolled.task.reminderAt, rolled.task.missed], ['2026-11-30', '2026-11-30T07:30', ['2026-11-16']]);
    assert.equal(rolled.task.updatedAt, at(24, 8).toISOString());
    assert.equal(roll(rolled.task, '2026-11-24', '2026-11-16').changed, false, 'aynı gün ikinci devir bir şey değiştirmez');

    // The due day itself is today: nothing to do. A day already completed is not missed.
    assert.equal(roll(create({ title: 'Bugün', dueDate: '2026-11-24', repeat: 'daily' }), '2026-11-24', '2026-11-23').changed, false);
    const doneOnce = { ...create({ title: 'Yapıldı', dueDate: '2026-11-23', repeat: 'daily' }, at(1)) };
    doneOnce.completions = [{ date: '2026-11-24', dueDate: '2026-11-23', at: at(24, 1).toISOString() }];
    assert.equal(Object.hasOwn(roll(doneOnce, '2026-11-24', '2026-11-23').task, 'missed'), false);

    // Weekdays: Friday's task on Monday; only Friday (the last open day) is written.
    const weekdays = create({ title: 'İş günü', dueDate: '2026-11-20', repeat: 'weekdays' }, at(1));
    assert.deepEqual(
        [roll(weekdays, '2026-11-23', '2026-11-20').task.dueDate, roll(weekdays, '2026-11-23', '2026-11-20').task.missed],
        ['2026-11-23', ['2026-11-20']]
    );
});

test('gün devri: tekrarsız, tamamlanınca tekrar eden ve gecikmeyen görev olduğu yerde kalır', () => {
    const tasks = [
        create({ title: 'Tek', dueDate: '2026-11-20' }),
        create({ title: 'Sonra', dueDate: '2026-11-20', repeat: 'after-completion', completionOffsetDays: 3 }),
        create({ title: 'Yarın', dueDate: '2026-11-25', repeat: 'daily' }),
        create({ title: 'Tarihsiz', repeat: 'daily' }),
        create({ title: 'Günlük', dueDate: '2026-11-22', repeat: 'daily' }, at(1))
    ];
    const changes = listPisiTaskRollovers(tasks, { today: '2026-11-24', activeDay: '2026-11-23', now: at(24) });
    assert.deepEqual(
        changes.map((change) => [change.index, change.after.dueDate, change.after.missed]),
        [[4, '2026-11-24', ['2026-11-23']]]
    );
    assert.equal(changes[0].before, tasks[4]);
});

test('gün devri: son açık gün bilinmiyorsa yalnız bitiş günü; görev o gün yazıldıysa (öbür cihaz) bitiş günü görülmüş sayılır', () => {
    const daily = create({ title: 'Spor', dueDate: '2026-11-20', repeat: 'daily' }, at(1));
    assert.deepEqual(roll(daily, '2026-11-24', null).task.missed, ['2026-11-20'], 'ilk çalışma: bitiş günü');

    // Another device rolled the task to the 22nd on the 22nd; this device was last open on the 19th.
    const rolledElsewhere = { ...daily, dueDate: '2026-11-22', updatedAt: at(22, 7).toISOString() };
    assert.deepEqual(roll(rolledElsewhere, '2026-11-24', '2026-11-19').task.missed, ['2026-11-22']);
    // Written on another day: the days this device was not open are not written.
    const writtenBefore = { ...daily, dueDate: '2026-11-22', updatedAt: at(21, 20).toISOString() };
    assert.equal(Object.hasOwn(roll(writtenBefore, '2026-11-24', '2026-11-19').task, 'missed'), false);

    // No day before the task was created.
    const createdLater = create({ title: 'Geç', dueDate: '2026-11-20', repeat: 'daily' }, at(23, 12));
    assert.equal(Object.hasOwn(roll(createdLater, '2026-11-24', '2026-11-20').task, 'missed'), false);
});

test('tamamlama günü: geçmiş günlükte işaretlenen o güne sayılır; bugün ve gelecek günlükte bugüne', () => {
    const once = create({ title: 'Rapor', noteId: null, diaryDate: '2026-11-20', dueDate: '2026-11-20' });
    assert.equal(completePisiTask(once, { now: at(22), day: '2026-11-20' }).task.completedOn, '2026-11-20');
    assert.equal(completePisiTask(once, { now: at(22), day: '2026-11-22' }).task.completedOn, '2026-11-22');
    assert.equal(completePisiTask(once, { now: at(22), day: '2026-11-25' }).task.completedOn, '2026-11-22', 'gelecek gün: bugün');
    assert.equal(completePisiTask(once, { now: at(22) }).task.completedOn, '2026-11-22', 'panel: bugün');

    // A repeat due on that past day (after-completion is not rolled over): the day counts there, the task comes to today at the earliest.
    const after = create({ title: 'Sulama', dueDate: '2026-11-20', repeat: 'after-completion', completionOffsetDays: 1 });
    const watered = completePisiTask(after, { now: at(22, 18), day: '2026-11-20' });
    assert.deepEqual(watered.completion, { date: '2026-11-20', dueDate: '2026-11-20', at: at(22, 18).toISOString(), status: 'todo' });
    assert.equal(watered.task.dueDate, '2026-11-22');
    const later = create({ title: 'Seyrek', dueDate: '2026-11-20', repeat: 'after-completion', completionOffsetDays: 5 });
    assert.equal(completePisiTask(later, { now: at(22), day: '2026-11-20' }).task.dueDate, '2026-11-25');

    // A repeat that lives in that diary but is due another day: the completion is today's.
    const dated = create({ title: 'Başka gün', noteId: null, diaryDate: '2026-11-18', dueDate: '2026-11-22', repeat: 'daily' });
    const ticked = completePisiTask(dated, { now: at(22), day: '2026-11-18' });
    assert.deepEqual([ticked.completion.date, ticked.task.dueDate], ['2026-11-22', '2026-11-23']);
});

test('kaçırılan günün tamamlaması: görev yerinde kalır, kilitlenmez, iki kez yazılmaz, geri alınınca gün yine açık', () => {
    let spor = create({ title: 'Spor', dueDate: '2026-11-20', repeat: 'daily' }, at(1));
    spor = completePisiTask(spor, { now: at(20, 7) }).task; // the 20th, on time
    spor = roll(spor, '2026-11-22', '2026-11-21').task; // the 21st missed
    assert.deepEqual([spor.dueDate, spor.missed], ['2026-11-22', ['2026-11-21']]);
    const normal = getPisiTaskLatestCompletion(spor);

    const late = completePisiTask(spor, { now: at(22, 20), day: '2026-11-21' });
    assert.deepEqual(late.task.completions.at(-1), { date: '2026-11-21', dueDate: '2026-11-21', at: at(22, 20).toISOString() });
    assert.equal(late.task.dueDate, '2026-11-22');
    assert.deepEqual(getPisiTaskLatestCompletion(late.task), normal, 'geri alınabilen son tamamlama değişmez');
    assert.equal(completePisiTask(late.task, { now: at(22, 21), day: '2026-11-21' }).changed, false);
    assert.equal(getPisiTaskStateOnDay(late.task, '2026-11-20').locked, false);
    assert.equal(getPisiTaskStateOnDay(late.task, '2026-11-21').locked, false);

    // Today's own completion then makes the 20th locked; the missed day's completion still is not.
    const today = completePisiTask(late.task, { now: at(22, 21) }).task;
    assert.equal(today.dueDate, '2026-11-23');
    assert.deepEqual([getPisiTaskStateOnDay(today, '2026-11-20').locked, getPisiTaskStateOnDay(today, '2026-11-21').locked], [true, false]);
    const missedEntry = today.completions.find((entry) => entry.dueDate === '2026-11-21');
    const undone = reopenPisiTask(today, missedEntry, { now: at(22, 22) });
    assert.deepEqual([undone.ok, undone.task.dueDate, undone.task.missed], [true, '2026-11-23', ['2026-11-21']]);
    assert.deepEqual(getPisiTaskStateOnDay(undone.task, '2026-11-21'), { state: 'open', status: 'todo', missed: true });
});

test('geçmiş günün son tamamlaması geri alınırsa gün kendi yerinde açık kalır; görev bugüne geri taşınmaz', () => {
    let spor = create({ title: 'Spor', dueDate: '2026-11-20', repeat: 'daily', reminderAt: '2026-11-20T06:45' }, at(1));
    const done = completePisiTask(spor, { now: at(20, 7) });
    spor = done.task;
    const back = reopenPisiTask(spor, done.completion, { now: at(22, 9) });
    assert.deepEqual(
        [back.task.dueDate, back.task.reminderAt, back.task.missed, back.task.completions],
        ['2026-11-22', '2026-11-22T06:45', ['2026-11-20'], []]
    );
    assert.deepEqual(getPisiTaskStateOnDay(back.task, '2026-11-20'), { state: 'open', status: 'todo', missed: true });

    // The same day: the completion is undone as before and the task is due that day again.
    const same = reopenPisiTask(spor, done.completion, { now: at(20, 8) });
    assert.deepEqual([same.task.dueDate, Object.hasOwn(same.task, 'missed')], ['2026-11-20', false]);
});

test('cihazın son açık günü: günün ilk çalışması dünü verir, aynı günün sonraki çalışmaları da', () => {
    const empty = (day, previous) => ({ day, previous, due: [], previousDue: [] });
    assert.deepEqual(stepPisiTaskActiveDay(null, '2026-11-24'), { activeDay: null, seenDue: [], state: empty('2026-11-24', null) });
    // A record from before 12-12-2026 has no lists: no task counts as seen.
    const first = stepPisiTaskActiveDay({ day: '2026-11-21', previous: '2026-11-20' }, '2026-11-24');
    assert.deepEqual(first, { activeDay: '2026-11-21', seenDue: [], state: empty('2026-11-24', '2026-11-21') });
    assert.deepEqual(stepPisiTaskActiveDay(first.state, '2026-11-24'), first, 'aynı gün: aynı sonuç');
    // A clock that went back gives no known day.
    assert.deepEqual(stepPisiTaskActiveDay({ day: '2026-11-25', previous: '2026-11-24', due: ['task_a'] }, '2026-11-24'), {
        activeDay: null,
        seenDue: [],
        state: empty('2026-11-24', null)
    });
    assert.deepEqual(stepPisiTaskActiveDay({ day: 'bozuk' }, '2026-11-24').activeDay, null);
});

test('cihazın gördüğü görevler: günün bitiş günlü takvimli tekrarları kaydedilir, ertesi gün öncekiler olur (pisi-error.md §5k)', () => {
    const daily = create({ title: 'Spor', dueDate: '2026-11-21', repeat: 'daily' });
    const once = create({ title: 'Tek', dueDate: '2026-11-21' });
    const later = create({ title: 'Yarın', dueDate: '2026-11-22', repeat: 'daily' });
    const doneToday = completePisiTask(create({ title: 'Bitti', dueDate: '2026-11-21', repeat: 'weekly' }), { now: at(21, 10) }).task;
    assert.deepEqual(listPisiTasksDueOn([daily, once, later, doneToday, null], '2026-11-21'), [daily.id], 'yalnız o günün açık takvimli tekrarı');

    let step = stepPisiTaskActiveDay({ day: '2026-11-20', previous: null }, '2026-11-21');
    let state = recordPisiTaskDaySeen(step.state, [daily.id]);
    state = recordPisiTaskDaySeen(stepPisiTaskActiveDay(state, '2026-11-21').state, [daily.id, later.id]);
    assert.deepEqual(state.due, [daily.id, later.id], 'aynı gün birleşir, tekrar yazılmaz');
    step = stepPisiTaskActiveDay(state, '2026-11-22');
    assert.deepEqual([step.activeDay, step.seenDue, step.state.due], ['2026-11-21', [daily.id, later.id], []]);
});

test('gün devri: cihazın gördüğü gün, görevi öbür cihaz ilerletmiş olsa da açık kalır (pisi-error.md §5k)', () => {
    // Seen due on 21-11 on this device and not done; on 22-11 the other device (not open on 21-11) moved it to 22-11.
    const seen = create({ title: 'Spor', dueDate: '2026-11-21', repeat: 'daily' }, at(20));
    const movedByOther = { ...seen, dueDate: '2026-11-22', updatedAt: at(22, 7).toISOString() };
    const rolled = rollPisiTaskForward(movedByOther, { today: '2026-11-22', activeDay: '2026-11-21', seenDue: [seen.id], now: at(22, 8) });
    assert.deepEqual([rolled.changed, rolled.task.dueDate, rolled.task.missed], [true, '2026-11-22', ['2026-11-21']]);
    assert.deepEqual(getPisiTaskStateOnDay(rolled.task, '2026-11-21'), { state: 'open', status: 'todo', missed: true });
    const again = rollPisiTaskForward(rolled.task, { today: '2026-11-22', activeDay: '2026-11-21', seenDue: [seen.id], now: at(22, 9) });
    assert.equal(again.changed, false, 'gün bir kez yazılır');

    // Moved by the other device on 23-11 (it was open then), then late again: the seen day and the other device's day stay open.
    const stillLate = rollPisiTaskForward(
        { ...seen, dueDate: '2026-11-23', updatedAt: at(23, 7).toISOString() },
        { today: '2026-11-25', activeDay: '2026-11-21', seenDue: new Set([seen.id]), now: at(25, 8) }
    );
    assert.deepEqual([stillLate.task.dueDate, stillLate.task.missed], ['2026-11-25', ['2026-11-21', '2026-11-23']]);

    // Not missed: not seen by this device; done that day; moved by the user on that day; created after it.
    const notSeen = rollPisiTaskForward(movedByOther, { today: '2026-11-22', activeDay: '2026-11-21', seenDue: [], now: at(22, 8) });
    assert.equal(notSeen.changed, false);
    const done = completePisiTask(seen, { now: at(21, 20) }).task;
    assert.equal(rollPisiTaskForward(done, { today: '2026-11-22', activeDay: '2026-11-21', seenDue: [seen.id], now: at(22, 8) }).changed, false);
    const movedByUser = { ...seen, dueDate: '2026-11-24', updatedAt: at(21, 18).toISOString() };
    assert.equal(rollPisiTaskForward(movedByUser, { today: '2026-11-22', activeDay: '2026-11-21', seenDue: [seen.id], now: at(22, 8) }).changed, false);
    const newer = { ...movedByOther, createdAt: at(22, 6).toISOString() };
    assert.equal(rollPisiTaskForward(newer, { today: '2026-11-22', activeDay: '2026-11-21', seenDue: [seen.id], now: at(22, 8) }).changed, false);
    // A task that does not repeat on a calendar is never missed.
    const afterCompletion = { ...movedByOther, repeat: 'after-completion' };
    assert.equal(rollPisiTaskForward(afterCompletion, { today: '2026-11-22', activeDay: '2026-11-21', seenDue: [seen.id], now: at(22, 8) }).changed, false);
    // The whole list takes the seen tasks as an array.
    assert.deepEqual(
        listPisiTaskRollovers([movedByOther], { today: '2026-11-22', activeDay: '2026-11-21', seenDue: [seen.id], now: at(22, 8) }).map(
            (change) => change.after.missed
        ),
        [['2026-11-21']]
    );
});
