import assert from 'node:assert/strict';
import test from 'node:test';

import { getPisiDiaryDayOfPath, getPisiNoteHeadingModel, isPisiDiaryNotePath } from '../renderer/editor/pisi-note-heading-core.mjs';

test('günlük günü yalnız diary klasöründeki YYYY-MM-DD.node dosyasıdır (TD3)', () => {
    assert.equal(getPisiDiaryDayOfPath('/p/diary/2026-12-09.node'), '2026-12-09');
    assert.equal(getPisiDiaryDayOfPath('C:\\p\\diary\\2026-12-09.node'), '2026-12-09');
    assert.equal(isPisiDiaryNotePath('/p/nd_Harita__map_1/2026-12-09.node'), false);
    assert.equal(isPisiDiaryNotePath('/p/diary/Toplantı.node'), false);
    assert.equal(isPisiDiaryNotePath(''), false);
});

test('notun başlığı: etiket, oluşturma günü ve başlık; başlık yoksa dosya adı', () => {
    assert.deepEqual(getPisiNoteHeadingModel({ path: '/p/nd_a/Toplantı Notları.node', title: 'Toplantı Notları', createdAt: '2026-11-14T10:00:00.000Z' }), {
        kind: 'note',
        label: 'Not',
        date: '14 Kasım 2026',
        title: 'Toplantı Notları'
    });
    const english = getPisiNoteHeadingModel({
        path: '/p/nd_a/Plan.node',
        title: ' ',
        createdAt: 'geçersiz',
        language: 'eng',
        labels: { note: 'Note', diary: 'Diary' }
    });
    assert.deepEqual(english, { kind: 'note', label: 'Note', date: '', title: 'Plan' });
    assert.equal(getPisiNoteHeadingModel({ path: '/p/nd_a/Plan.node', createdAt: '2026-11-14T10:00:00.000Z', language: 'eng' }).date, '14 November 2026');
});

test('günlüğün başlığı günün uzun adıdır, saat diliminden etkilenmez', () => {
    const model = getPisiNoteHeadingModel({ path: '/p/diary/2026-12-09.node', title: '2026-12-09' });
    assert.equal(model.kind, 'diary');
    assert.equal(model.label, 'Günlük');
    assert.equal(model.date, '');
    assert.match(model.title, /^9 Aralık 2026 Çarşamba$/);
    assert.match(getPisiNoteHeadingModel({ path: '/p/diary/2026-12-09.node', language: 'eng' }).title, /^Wednesday,? 9 December 2026$/);
});
