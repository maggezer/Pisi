import test from 'node:test';
import assert from 'node:assert/strict';
import {
    PISI_TASK_REPEATS,
    PISI_TASK_STATUSES,
    PISI_TODO_PRIORITY_OPTIONS,
    PISI_TODO_REPEAT_OPTIONS,
    PISI_TODO_STATUS_OPTIONS
} from '../shared/task-model.mjs';

test('canonical değerler: öncelik 1-5, beş durum, yedi tekrar', () => {
    assert.deepEqual(
        PISI_TODO_PRIORITY_OPTIONS.map((item) => item.value),
        [1, 2, 3, 4, 5]
    );
    assert.deepEqual([...PISI_TASK_STATUSES], ['todo', 'doing', 'waiting', 'blocked', 'done']);
    assert.deepEqual([...PISI_TASK_REPEATS].sort(), ['after-completion', 'biweekly', 'daily', 'monthly', 'none', 'weekdays', 'weekly']);
    // The option lists the desktop UI shows cover the same repeat values; "done" is not a selectable status.
    assert.deepEqual(PISI_TODO_REPEAT_OPTIONS.map((item) => item.value).sort(), [...PISI_TASK_REPEATS].sort());
    assert.deepEqual(
        PISI_TODO_STATUS_OPTIONS.map((item) => item.value),
        ['todo', 'doing', 'waiting', 'blocked']
    );
});
