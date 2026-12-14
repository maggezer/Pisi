import test from 'node:test';
import assert from 'node:assert/strict';
import { PISI_TODO_FILTER_OPTIONS } from '../shared/task-views.mjs';

test('tarih filtreleri: tümü, bugün, yaklaşan, gecikmiş, tarihsiz', () => {
    assert.deepEqual(
        PISI_TODO_FILTER_OPTIONS.map((item) => item.value),
        ['all', 'today', 'upcoming', 'overdue', 'undated']
    );
});
