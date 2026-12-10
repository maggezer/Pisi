import test from 'node:test';
import assert from 'node:assert/strict';
import {
    getPisiDayRulerDayName,
    getPisiDayRulerDays,
    getPisiDayRulerMarks,
    getPisiDayRulerMonthLabel,
    getPisiDayRulerWeekday,
    getPisiDayRulerWeekStart,
    isPisiDayRulerShowingDay,
    isPisiDayRulerShown,
    normalizePisiDayRulerPreference,
    shiftPisiIsoDay
} from '../renderer/calendar/pisi-day-ruler-core.mjs';

test('TD5: cetvel bugünün haftasının pazartesisinden iki hafta gösterir', () => {
    assert.equal(getPisiDayRulerWeekStart('2026-11-14'), '2026-11-09');
    assert.equal(getPisiDayRulerWeekStart('2026-11-09'), '2026-11-09');
    assert.equal(getPisiDayRulerWeekStart('2026-11-15'), '2026-11-09');
    const days = getPisiDayRulerDays('2026-11-14');
    assert.equal(days.length, 14);
    assert.equal(days[0], '2026-11-09');
    assert.equal(days.at(-1), '2026-11-22');
    assert.deepEqual(getPisiDayRulerDays('2026-12-28').slice(3, 6), ['2026-12-31', '2027-01-01', '2027-01-02']);
    assert.deepEqual(getPisiDayRulerDays('bozuk'), []);
});

test('TD5: önceki ve sonraki hafta yedi gün kaydırır, ay ve yıl sınırında da', () => {
    assert.equal(shiftPisiIsoDay('2026-11-09', 7), '2026-11-16');
    assert.equal(shiftPisiIsoDay('2026-11-02', -7), '2026-10-26');
    assert.equal(shiftPisiIsoDay('2026-12-28', 7), '2027-01-04');
    assert.equal(shiftPisiIsoDay('2024-02-26', 7), '2024-03-04');
    assert.equal(shiftPisiIsoDay('2026-02-30', 1), null);
});

test('TD5: ay etiketi bir ay, iki ay ve yıl değişimi için', () => {
    assert.equal(getPisiDayRulerMonthLabel(getPisiDayRulerDays('2026-11-09')), 'Kasım 2026');
    assert.equal(getPisiDayRulerMonthLabel(getPisiDayRulerDays('2026-11-23')), 'Kasım – Aralık 2026');
    assert.equal(getPisiDayRulerMonthLabel(getPisiDayRulerDays('2026-12-28')), 'Aralık 2026 – Ocak 2027');
    assert.equal(getPisiDayRulerMonthLabel(getPisiDayRulerDays('2026-11-09'), 'eng'), 'November 2026');
    assert.equal(getPisiDayRulerMonthLabel([]), '');
});

test('TD5: gün adı kısa (pazartesi önce) ve ekran okuyucu için tam', () => {
    assert.deepEqual(
        getPisiDayRulerDays('2026-11-09')
            .slice(0, 7)
            .map((day) => getPisiDayRulerWeekday(day)),
        ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz']
    );
    assert.equal(getPisiDayRulerWeekday('2026-11-15', 'eng'), 'Su');
    // The order and the commas come from Intl and differ between ICU versions; the parts do not.
    assert.match(getPisiDayRulerDayName('2026-11-14'), /^(?=.*Cumartesi)(?=.*14 Kasım 2026)/);
    assert.match(getPisiDayRulerDayName('2026-11-14', 'eng'), /^(?=.*Saturday)(?=.*14 November 2026)/);
});

test('TD5: işaretler takvimin kuralı: açık görev, gecikmiş, hepsi bitmiş, yalnız günlük', () => {
    const today = '2026-11-14';
    assert.deepEqual(getPisiDayRulerMarks('2026-11-12', { today, summary: { total: 2, open: 1, completed: 1 } }), {
        today: false,
        open: true,
        done: false,
        diary: false,
        late: true
    });
    assert.equal(getPisiDayRulerMarks('2026-11-17', { today, summary: { total: 1, open: 1, completed: 0 } }).late, false);
    assert.equal(getPisiDayRulerMarks(today, { today, summary: { total: 1, open: 1, completed: 0 } }).late, false);
    const done = getPisiDayRulerMarks('2026-11-10', { today, summary: { total: 2, open: 0, completed: 2 }, hasDiary: true });
    assert.equal(done.done, true);
    assert.equal(done.late, false);
    assert.equal(done.diary, false, 'bir günlüğün görevleri varsa işaret görevlerindir');
    const diary = getPisiDayRulerMarks('2026-11-11', { today, hasDiary: true });
    assert.deepEqual(diary, { today: false, open: false, done: false, diary: true, late: false });
    assert.equal(getPisiDayRulerMarks(today, { today }).today, true);
});

test('TD5: "Bugün" yalnız bugün cetvelde değilken gerekir', () => {
    const days = getPisiDayRulerDays('2026-11-09');
    assert.equal(isPisiDayRulerShowingDay(days, '2026-11-14'), true);
    assert.equal(isPisiDayRulerShowingDay(days, '2026-11-23'), false);
});

test('TD5: cetvel seçilmedikçe Tezhip ile gelir; seçim her görünümde geçerlidir (TV7)', () => {
    assert.equal(isPisiDayRulerShown('', 'tezhip'), true);
    assert.equal(isPisiDayRulerShown('', ''), false);
    assert.equal(isPisiDayRulerShown(null, undefined), false);
    assert.equal(isPisiDayRulerShown('on', ''), true);
    assert.equal(isPisiDayRulerShown('off', 'tezhip'), false);
    assert.equal(normalizePisiDayRulerPreference('evet'), '');
});
