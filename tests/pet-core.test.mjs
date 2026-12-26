import test from 'node:test';
import assert from 'node:assert/strict';
import { countPisiTaskCompletions, isPisiPetPlaying, isPisiPetShown, isPisiTaskNewlyCompleted } from '../renderer/shell/pisi-pet-core.mjs';

// Pisi on the desktop (docs/design-plan.md TD10): when it is there, when it
// plays and which task change cheers it.

test('Pisi is there with the day ruler, unless the user turned it off (K8)', () => {
    assert.equal(isPisiPetShown({ choice: '', rulerShown: true }), true);
    assert.equal(isPisiPetShown({ choice: 'van', rulerShown: true }), true);
    assert.equal(isPisiPetShown({ choice: 'van', rulerShown: false }), false);
    assert.equal(isPisiPetShown({ choice: 'off', rulerShown: true }), false);
    assert.equal(isPisiPetShown(), false);
});

test('Pisi plays only shown, in a visible window in front (TV5)', () => {
    assert.equal(isPisiPetPlaying({ shown: true, visible: true, focused: true }), true);
    assert.equal(isPisiPetPlaying({ shown: false, visible: true, focused: true }), false);
    assert.equal(isPisiPetPlaying({ shown: true, visible: false, focused: true }), false, 'minimized or hidden');
    assert.equal(isPisiPetPlaying({ shown: true, visible: true, focused: false }), false, 'another app in front');
    assert.equal(isPisiPetPlaying(), false);
});

test('a task completed once more cheers; other changes do not', () => {
    const todo = { id: 't1', status: 'todo', completions: [] };
    const done = { ...todo, status: 'done' };
    const repeat = { id: 't2', status: 'todo', repeat: 'daily', completions: [{ date: '2026-12-09' }] };
    const repeatedAgain = { ...repeat, completions: [...repeat.completions, { date: '2026-12-10' }] };
    assert.equal(countPisiTaskCompletions(todo), 0);
    assert.equal(countPisiTaskCompletions(done), 1);
    assert.equal(countPisiTaskCompletions(repeatedAgain), 2);
    assert.equal(countPisiTaskCompletions(null), 0);
    assert.equal(isPisiTaskNewlyCompleted(todo, done), true, 'a one-off completed');
    assert.equal(isPisiTaskNewlyCompleted(repeat, repeatedAgain), true, 'a repeat completed again');
    assert.equal(isPisiTaskNewlyCompleted(done, todo), false, 'reopened');
    assert.equal(isPisiTaskNewlyCompleted(todo, { ...todo, title: 'Yeni ad' }), false, 'renamed');
    assert.equal(isPisiTaskNewlyCompleted(undefined, done), false, 'a task not known before (created done, loaded)');
    assert.equal(isPisiTaskNewlyCompleted(todo, null), false, 'deleted');
});
