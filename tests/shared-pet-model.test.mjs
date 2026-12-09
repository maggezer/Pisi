import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
    PISI_PET_ANIMATIONS,
    PISI_PET_HAPPY_CYCLES,
    PISI_PET_SLEEP_AFTER_MS,
    createPisiPetState,
    getPisiPetCycles,
    isPisiPetAsleep,
    notePisiPetCheer,
    notePisiPetInteraction,
    stepPisiPet
} from '../shared/pet-model.mjs';

const sheet = JSON.parse(fs.readFileSync(new URL('../docs/design/tezhip/pet/pisi-pet-sheet.json', import.meta.url), 'utf8'));
const cycles = getPisiPetCycles(sheet);
const low = () => 0;
const high = () => 0.999999;
const T0 = 1_000_000;

/** Runs the pet from `state` until `until`, each animation for its own duration; returns what played, with its start. */
function play(state, { from, until, random = low }) {
    const played = [];
    let now = from;
    while (now < until) {
        const step = stepPisiPet(state, { now, random, cycles });
        played.push([step.animation, now - from]);
        state = step.state;
        if (step.durationMs === null) break;
        now += step.durationMs;
    }
    return { played, state };
}

test('kare dizisinin süreleri sözleşmedeki beş animasyondan okunur (§3.5)', () => {
    assert.deepEqual(PISI_PET_ANIMATIONS, ['idle', 'blink', 'tail', 'sleep', 'happy']);
    assert.deepEqual(cycles, { idle: 1040, blink: 360, tail: 680, sleep: 1920, happy: 720 });
    assert.deepEqual(getPisiPetCycles({ animations: { idle: { frames: 2, frameDurationMs: 'x' } } }), { idle: 0, blink: 0, tail: 0, sleep: 0, happy: 0 });
    assert.deepEqual(getPisiPetCycles(null).happy, 0);
});

test('uyanık Pisi bekler; 4–8 saniyede bir göz kırpar, 15–30 saniyede bir kuyruk sallar', () => {
    const state = createPisiPetState({ now: T0, random: low });
    assert.deepEqual(state, { interactionAt: T0, cheer: false, blinkAt: T0 + 4000, tailAt: T0 + 15000 });
    assert.deepEqual(stepPisiPet(state, { now: T0, random: low, cycles }), { state, animation: 'idle', durationMs: 4000 });

    const { played } = play(state, { from: T0, until: T0 + 31000 });
    const blinks = played.filter(([name]) => name === 'blink').map(([, at]) => at);
    const tails = played.filter(([name]) => name === 'tail').map(([, at]) => at);
    assert.equal(blinks[0], 4000);
    for (let index = 1; index < blinks.length; index += 1) {
        const gap = blinks[index] - blinks[index - 1];
        assert.ok(gap >= 4000 && gap <= 8000 + cycles.tail, `blink gap ${gap}`);
    }
    assert.deepEqual(tails, [15000, 30000]);
    assert.ok(played.every(([name]) => ['idle', 'blink', 'tail'].includes(name)));

    // The longest waits with the other end of the random range.
    const late = createPisiPetState({ now: T0, random: high });
    assert.equal(late.blinkAt - T0, 8000);
    assert.equal(late.tailAt - T0, 30000);
});

test('5 dakika etkileşim yoksa uyur; etkileşim onu uyandırır ve göz kırpma yeniden başlar', () => {
    let state = createPisiPetState({ now: T0, random: low });
    const { played, state: after } = play(state, { from: T0, until: T0 + PISI_PET_SLEEP_AFTER_MS + 60000 });
    const [last, at] = played.at(-1);
    assert.equal(last, 'sleep');
    assert.ok(at >= PISI_PET_SLEEP_AFTER_MS && at < PISI_PET_SLEEP_AFTER_MS + 8000 + cycles.tail);
    assert.equal(stepPisiPet(after, { now: T0 + 3_600_000, random: low, cycles }).durationMs, null);
    assert.equal(isPisiPetAsleep(after, { now: T0 + PISI_PET_SLEEP_AFTER_MS }), true);

    const woken = T0 + 3_600_000;
    state = notePisiPetInteraction(after, { now: woken, random: low });
    assert.equal(isPisiPetAsleep(state, { now: woken }), false);
    assert.deepEqual([state.blinkAt - woken, state.tailAt - woken], [4000, 15000]);
    assert.equal(stepPisiPet(state, { now: woken, random: low, cycles }).animation, 'idle');

    // An interaction while awake only moves the sleep further away.
    const awake = createPisiPetState({ now: T0, random: low });
    const touched = notePisiPetInteraction(awake, { now: T0 + 1000, random: high });
    assert.deepEqual(touched, { ...awake, interactionAt: T0 + 1000 });
    assert.equal(stepPisiPet(touched, { now: T0 + PISI_PET_SLEEP_AFTER_MS, random: low, cycles }).animation, 'tail');
});

test('görev tamamlanınca ya da Pisi’ye dokununca happy bir kez oynar, uyuyan Pisi de uyanır', () => {
    const start = createPisiPetState({ now: T0, random: low });
    let state = notePisiPetCheer(start, { now: T0 + 500, random: low });
    let step = stepPisiPet(state, { now: T0 + 500, random: low, cycles });
    assert.deepEqual([step.animation, step.durationMs], ['happy', cycles.happy * PISI_PET_HAPPY_CYCLES]);
    step = stepPisiPet(step.state, { now: T0 + 500 + step.durationMs, random: low, cycles });
    assert.equal(step.animation, 'idle');

    // Two cheers before the pet's next step: one happy.
    state = notePisiPetCheer(notePisiPetCheer(step.state, { now: T0 + 3000, random: low }), { now: T0 + 3100, random: low });
    step = stepPisiPet(state, { now: T0 + 3200, random: low, cycles });
    assert.equal(step.animation, 'happy');
    assert.equal(stepPisiPet(step.state, { now: T0 + 4700, random: low, cycles }).animation, 'blink');

    // A cheer at the very instant the last happy played (a clock that stands still) plays again.
    const again = notePisiPetCheer(step.state, { now: T0 + 3200, random: low });
    assert.equal(stepPisiPet(again, { now: T0 + 3200, random: low, cycles }).animation, 'happy');

    const asleep = { ...start, interactionAt: T0 - PISI_PET_SLEEP_AFTER_MS - 1 };
    assert.equal(stepPisiPet(asleep, { now: T0, random: low, cycles }).animation, 'sleep');
    const cheered = notePisiPetCheer(asleep, { now: T0, random: low });
    assert.equal(stepPisiPet(cheered, { now: T0, random: low, cycles }).animation, 'happy');
    assert.equal(isPisiPetAsleep(cheered, { now: T0 + 1 }), false);
});

test('rastgele sayı aralık dışında ya da bozuksa sınırda kalır', () => {
    assert.equal(createPisiPetState({ now: 0, random: () => 5 }).blinkAt, 8000);
    assert.equal(createPisiPetState({ now: 0, random: () => -1 }).blinkAt, 4000);
    assert.equal(createPisiPetState({ now: 0, random: () => Number.NaN }).tailAt, 15000);
});
