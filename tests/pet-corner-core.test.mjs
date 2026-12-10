import test from 'node:test';
import assert from 'node:assert/strict';
import {
    PISI_PET_CORNER_MIN_HEIGHT,
    PISI_PET_CORNER_MIN_WIDTH,
    PISI_PET_CORNER_SIZE,
    countPisiTaskCompletions,
    isPisiPetCornerPlaying,
    isPisiPetCornerShown,
    isPisiPetCornerWanted,
    isPisiTaskNewlyCompleted,
    normalizePisiPetCornerPreference
} from '../renderer/shell/pisi-pet-corner-core.mjs';

// Pisi's corner on the desktop (docs/design-plan.md TD6): when it is there,
// when it plays and which task change cheers it.

const big = { width: 1440, height: 900 };

test('Pisi is wanted unless the user turned it off (K8)', () => {
    assert.equal(normalizePisiPetCornerPreference(' ON '), 'on');
    assert.equal(normalizePisiPetCornerPreference('off'), 'off');
    assert.equal(normalizePisiPetCornerPreference('yes'), '');
    assert.equal(normalizePisiPetCornerPreference(null), '');
    assert.equal(isPisiPetCornerWanted(''), true);
    assert.equal(isPisiPetCornerWanted('on'), true);
    assert.equal(isPisiPetCornerWanted('off'), false);
});

test('the corner is there with the day ruler only (TV7)', () => {
    assert.equal(isPisiPetCornerShown({ preference: '', rulerShown: true, ...big }), true);
    assert.equal(isPisiPetCornerShown({ preference: 'on', rulerShown: false, ...big }), false);
    assert.equal(isPisiPetCornerShown({ preference: 'off', rulerShown: true, ...big }), false);
    assert.equal(isPisiPetCornerShown(), false);
});

test('a small window hides the corner', () => {
    assert.equal(PISI_PET_CORNER_SIZE, 168);
    const at = (width, height) => isPisiPetCornerShown({ preference: 'on', rulerShown: true, width, height });
    assert.equal(at(PISI_PET_CORNER_MIN_WIDTH, PISI_PET_CORNER_MIN_HEIGHT), true);
    assert.equal(at(PISI_PET_CORNER_MIN_WIDTH - 1, 900), false, 'too narrow for the two weeks beside it');
    assert.equal(at(1440, PISI_PET_CORNER_MIN_HEIGHT - 1), false, 'too low for the right panel to give room');
});

test('Pisi plays only shown, in a visible window in front (TV5)', () => {
    assert.equal(isPisiPetCornerPlaying({ shown: true, visible: true, focused: true }), true);
    assert.equal(isPisiPetCornerPlaying({ shown: false, visible: true, focused: true }), false);
    assert.equal(isPisiPetCornerPlaying({ shown: true, visible: false, focused: true }), false, 'minimized or hidden');
    assert.equal(isPisiPetCornerPlaying({ shown: true, visible: true, focused: false }), false, 'another app in front');
    assert.equal(isPisiPetCornerPlaying(), false);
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
