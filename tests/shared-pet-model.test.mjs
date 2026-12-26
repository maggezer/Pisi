import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
    PISI_PET_ANIMATIONS,
    PISI_PET_KINDS,
    PISI_PET_QUIET_MS,
    PISI_PET_SLEEP_AFTER_MS,
    createPisiPetState,
    getPisiPetCycles,
    getPisiPetMoveX,
    normalizePisiPetChoice,
    notePisiPetCheer,
    notePisiPetInteraction,
    notePisiPetTyping,
    stepPisiPet
} from '../shared/pet-model.mjs';
import { createPisiPetDrag, dropPisiPetDrag, fallPisiPetDrag, getPisiPetDragAnimation, movePisiPetDrag } from '../shared/pet-drag.mjs';
import { createPisiPetRunner } from '../shared/pet-runner.mjs';

const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url));
const sheet = JSON.parse(read('docs/design/tezhip/pet/pisi-pet-sheet.json').toString('utf8'));
const cycles = getPisiPetCycles(sheet);
const T0 = 1_000_000;
const MAX_X = 1000;

/** A repeatable random source. */
function seeded(seed) {
    let value = seed;
    return () => {
        value = (value * 16807) % 2147483647;
        return value / 2147483647;
    };
}

/** Runs the pet until `until`; an interaction every minute keeps it awake when `awake`. */
function play({ seed = 1, until, awake = false, still = false, maxX = MAX_X, typing = false }) {
    const random = seeded(seed);
    let state = createPisiPetState({ now: T0, random });
    let now = T0;
    let x = maxX / 2;
    const played = [];
    while (now < T0 + until) {
        if (awake) state = notePisiPetInteraction(state, { now, random });
        if (typing) state = notePisiPetTyping(state, { now, random });
        const result = stepPisiPet(state, { now, random, cycles, x, maxX, still });
        state = result.state;
        played.push({ ...result.step, at: now - T0, x, direction: state.direction });
        if (result.step.move) x = result.step.move.to;
        if (result.step.durationMs === null) break;
        assert.ok(result.step.durationMs > 0, 'each step takes time');
        now += result.step.durationMs;
    }
    return { played, state, now };
}

test('kare dizisi sözleşmeye uyar ve iki uygulamada docs’takiyle aynıdır (§3.5, TV9)', () => {
    for (const name of ['pisi-pet-sheet.json', ...PISI_PET_KINDS.map((kind) => `pisi-pet-${kind}.png`)]) {
        const docs = read('docs/design/tezhip/pet/' + name);
        assert.ok(read('assets/pet/' + name).equals(docs), 'desktop ' + name);
        assert.ok(read('mobile/src/assets/pet/' + name).equals(docs), 'phone ' + name);
    }
    for (const kind of PISI_PET_KINDS) {
        const png = read(`assets/pet/pisi-pet-${kind}.png`);
        assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [sheet.frameWidth * sheet.columns, sheet.frameHeight * sheet.rows], kind);
    }
    for (const name of PISI_PET_ANIMATIONS) {
        const entry = sheet.animations[name];
        assert.ok(cycles[name] > 0, name);
        assert.ok(entry.row < sheet.rows && entry.start + entry.frames <= sheet.columns, name);
        // `steps(n, jump-none)` needs two frames.
        assert.ok(entry.frames >= 2, name);
    }
    assert.equal(getPisiPetCycles(null).happy, 0);
});

test('seçim: iki kedi ya da kapalı; seçim yoksa ve eski “açık”ta Misket, eski “kapalı” kapalı kalır (K8)', () => {
    assert.deepEqual([null, '', 'on', ' VAN ', 'misket', 'off', 'tekir'].map(normalizePisiPetChoice), [
        'misket',
        'misket',
        'misket',
        'van',
        'misket',
        'off',
        'misket'
    ]);
});

test('uyanık Pisi çoğu zaman oturur, arada her şeyi yapar ve çizgiden çıkmaz', () => {
    const hour = 60 * 60 * 1000;
    const seen = new Map();
    let total = 0;
    for (const seed of [3, 11, 42]) {
        for (const step of play({ seed, until: hour, awake: true }).played) {
            seen.set(step.animation, (seen.get(step.animation) ?? 0) + step.durationMs);
            total += step.durationMs;
            if (!step.move) continue;
            assert.equal(step.move.from, step.x, 'a move starts where the pet stands');
            assert.ok(step.move.to >= 0 && step.move.to <= MAX_X, step.animation);
            if (step.move.to !== step.move.from) assert.equal(Math.sign(step.move.to - step.move.from), step.direction, 'it faces where it goes');
        }
    }
    for (const name of 'idle blink tail look groom yawn stretch walk run jump play ready dash skid'.split(' ')) assert.ok(seen.has(name), name);
    assert.ok(!seen.has('sleep') && !seen.has('happy'));
    const calm = ['idle', 'blink', 'look', 'tail'].reduce((sum, name) => sum + seen.get(name), 0);
    assert.ok(calm / total > 0.5, `sits ${Math.round((calm / total) * 100)}%`);
    assert.ok((seen.get('run') + seen.get('dash') + seen.get('jump')) / total < 0.05, 'runs seldom');
});

test('depar: gerilir, fırlar, kayarak yavaşlar; dar yerde yapmaz', () => {
    const { played } = play({ seed: 11, until: 3 * 60 * 60 * 1000, awake: true });
    const at = played.findIndex((step) => step.animation === 'ready');
    const [ready, dash, skid] = played.slice(at);
    assert.deepEqual(
        [ready, dash, skid].map((step) => step.animation),
        ['ready', 'dash', 'skid']
    );
    assert.equal(ready.move, undefined);
    assert.equal(skid.move.from, dash.move.to);
    // The slide starts at about the sprint's speed and brakes to a stop before the frames are over.
    const sprint = Math.abs(dash.move.to - dash.move.from) / dash.move.ms;
    const slide = (from, to) => Math.abs(getPisiPetMoveX(skid.move, to) - getPisiPetMoveX(skid.move, from)) / (to - from);
    assert.ok(Math.abs(slide(0, 20) / sprint - 1) < 0.5, 'no jerk');
    assert.ok(slide(500, 575) < sprint / 5, 'brakes');
    assert.equal(getPisiPetMoveX(skid.move, 5000), skid.move.to);

    const narrow = play({ seed: 11, until: 3 * 60 * 60 * 1000, awake: true, maxX: 100 }).played.map((step) => step.animation);
    for (const name of ['ready', 'dash', 'walk', 'run', 'jump']) assert.ok(!narrow.includes(name), name);
});

test('5 dakika etkileşim yoksa esner ve uyur; etkileşim onu uyandırır', () => {
    const { played, state, now } = play({ until: PISI_PET_SLEEP_AFTER_MS + 60_000 });
    assert.deepEqual(
        played.slice(-2).map((step) => step.animation),
        ['yawn', 'sleep']
    );
    assert.ok(played.at(-2).at >= PISI_PET_SLEEP_AFTER_MS);
    assert.equal(played.at(-1).durationMs, null);
    const random = seeded(5);
    const step = (from, at) => stepPisiPet(from, { now: at, random, cycles, x: 0, maxX: MAX_X }).step.animation;
    assert.equal(step(state, now + 1000), 'sleep', 'it does not yawn again');
    const woken = notePisiPetInteraction(state, { now: now + 2000, random });
    assert.equal(step(woken, now + 2000), 'idle');
});

test('yazarken yalnız oturur ve göz kırpar; bitince yeniden gezer', () => {
    const { played, state, now } = play({ until: 10 * 60 * 1000, typing: true });
    assert.deepEqual([...new Set(played.map((step) => step.animation))].sort(), ['blink', 'idle']);
    assert.ok(state.quietUntil <= now + PISI_PET_QUIET_MS);
});

test('hareket azaltmada yalnız oturur ve uyur', () => {
    const { played } = play({ until: PISI_PET_SLEEP_AFTER_MS + 60_000, still: true });
    assert.deepEqual(
        played.map((step) => step.animation),
        ['idle', 'sleep']
    );
});

test('sevinç bir kez oynar, uyuyan Pisi’yi de uyandırır', () => {
    const random = seeded(9);
    const asleep = { ...createPisiPetState({ now: T0, random }), interactionAt: T0 - PISI_PET_SLEEP_AFTER_MS - 1, asleep: true };
    const twice = notePisiPetCheer(notePisiPetCheer(asleep, { now: T0, random }), { now: T0, random });
    const happy = stepPisiPet(twice, { now: T0, random, cycles });
    assert.deepEqual([happy.step.animation, happy.step.durationMs], ['happy', cycles.happy * 2]);
    assert.equal(stepPisiPet(happy.state, { now: T0 + happy.step.durationMs, random, cycles }).step.animation, 'idle');
});

test('tutulunca önce kalkar, sonra sarkar; hızlı çekince savrulur (sürükleme)', () => {
    let drag = createPisiPetDrag({ x: 100 });
    assert.equal(getPisiPetDragAnimation(drag), 'lift');
    for (let time = 0; time < 800; time += 16) drag = movePisiPetDrag(drag, { dt: 16, target: { x: 300, y: -200 } });
    assert.ok(Math.abs(drag.x - 300) < 1 && Math.abs(drag.y + 200) < 1, 'it follows the hand');
    assert.equal(getPisiPetDragAnimation(drag), 'held');
    const seen = new Set();
    for (let index = 1; index <= 40; index += 1) {
        drag = movePisiPetDrag(drag, { dt: 16, target: { x: 300 - index * 16, y: -200 } });
        seen.add(getPisiPetDragAnimation(drag));
    }
    assert.deepEqual([...seen], ['held', 'swing', 'fling']);
    assert.equal(drag.direction, -1, 'it swings the way it is pulled');
    assert.equal(getPisiPetDragAnimation(drag, { still: true }), 'held');
});

test('bırakılınca çizgiye iner; çizginin altından zıplayıp çıkar; pencereden dışarı düşmez', () => {
    const fall = (from) => {
        let drag = dropPisiPetDrag({ ...createPisiPetDrag({ x: 0 }), ...from });
        let top = drag.y;
        let time = 0;
        while (drag.mode === 'fall') {
            drag = fallPisiPetDrag(drag, { dt: 16, maxX: MAX_X });
            assert.ok(drag.x >= 0 && drag.x <= MAX_X);
            top = Math.min(top, drag.y);
            time += 16;
            assert.ok(time < 3000, 'it lands');
        }
        assert.deepEqual([drag.mode, drag.y], ['land', 0]);
        return { ...drag, top, time };
    };
    assert.equal(fall({ x: 400, y: -500 }).x, 400);
    assert.ok(fall({ x: 400, y: -300, vx: 0.5 }).x > 500, 'a throw carries it on');
    assert.ok(fall({ x: 980, y: -300, vx: 5 }).x < MAX_X, 'it bounces off the side');
    assert.ok(fall({ x: 200, y: 60 }).top < -40, 'from below it hops over the line');
});

/** The runner with a clock, timers and frames the test moves. */
function makeRunner({ seed = 7, width = 1168 } = {}) {
    let now = T0;
    let jobs = [];
    let ids = 0;
    const views = [];
    const add = (callback, delay) => {
        jobs.push({ id: (ids += 1), at: now + delay, callback });
        return ids;
    };
    const drop = (id) => (jobs = jobs.filter((job) => job.id !== id));
    const runner = createPisiPetRunner({
        sheet,
        now: () => now,
        random: seeded(seed),
        setTimer: add,
        clearTimer: drop,
        requestFrame: (callback) => add(callback, 16),
        cancelFrame: drop,
        draw: (view) => views.push(view)
    });
    runner.setLine({ width, size: 2 });
    const advance = (ms, each = () => {}) => {
        const end = now + ms;
        for (;;) {
            const job = jobs.filter((item) => item.at <= end).sort((a, b) => a.at - b.at)[0];
            if (!job) break;
            now = job.at;
            drop(job.id);
            job.callback();
            each(views.at(-1));
        }
        now = end;
    };
    return { runner, views, advance, pending: () => jobs.length, last: () => views.at(-1) };
}

const until = (pet, accept, limit = 60 * 60 * 1000) => {
    for (let time = 0; time < limit; time += 16) {
        if (accept(pet.runner.getState())) return;
        pet.runner.interact();
        pet.advance(16);
    }
    assert.fail('it did not happen');
};

test('koşucu: görünmezken hiçbir şey çalışmaz; otururken tek zamanlayıcı; yürürken yer kesintisiz değişir', () => {
    const pet = makeRunner();
    assert.equal(pet.pending(), 0);
    pet.runner.setActive(true);
    assert.equal(pet.pending(), 1);
    until(pet, (state) => state.animation === 'walk');
    let previous = pet.runner.getState().x;
    pet.advance(1000, (view) => {
        if (view.animation !== 'walk') return;
        assert.ok(Math.abs(view.x - previous) <= 4, 'no leaps');
        assert.equal(view.x % 2, 0, 'on whole sheet pixels');
        previous = view.x;
    });
    pet.runner.setActive(false);
    assert.equal(pet.pending(), 0);
    const { x } = pet.runner.getState();
    pet.runner.setActive(true);
    assert.ok(Math.abs(pet.runner.getState().x - x) < 0.001, 'it goes on from where it stood');
});

test('koşucu: yazmaya başlayınca yürüyen Pisi oturur', () => {
    const pet = makeRunner();
    pet.runner.setActive(true);
    until(pet, (state) => state.animation === 'walk');
    pet.runner.typing();
    assert.equal(pet.last().animation, 'idle');
    pet.advance(PISI_PET_QUIET_MS - 100, (view) => assert.ok(['idle', 'blink'].includes(view.animation)));
});

test('koşucu: dokunma sevindirir, sürükleme kaldırır ve bırakınca çizgiye indirir', () => {
    const pet = makeRunner();
    pet.runner.setActive(true);
    const { x } = pet.runner.getState();
    const start = { x: x + 60, y: -50 };
    assert.equal(pet.runner.press(start), true);
    pet.runner.moveTo({ x: start.x + 3, y: start.y });
    assert.equal(pet.runner.release(), false, 'a few px still make a tap');
    pet.runner.cheer();
    assert.equal(pet.last().animation, 'happy');

    pet.runner.press(start);
    pet.runner.moveTo({ x: 500, y: -400 });
    assert.deepEqual([pet.last().animation, pet.last().held], ['lift', true]);
    pet.advance(1000);
    assert.equal(pet.last().animation, 'held');
    // The scruff is at the pointer.
    assert.deepEqual([pet.last().x, pet.last().y], [500 - sheet.gripX * 2, -400 + (sheet.frameHeight - sheet.gripY) * 2]);
    pet.runner.cheer();
    assert.equal(pet.last().animation, 'held', 'a task completed meanwhile waits');
    assert.equal(pet.runner.release(), true);
    pet.advance(50);
    assert.deepEqual([pet.last().animation, pet.last().held], ['fall', false]);
    pet.advance(700);
    assert.deepEqual([pet.last().animation, pet.last().y], ['land', 0]);
    pet.advance(cycles.land);
    assert.equal(pet.last().animation, 'happy');
});

test('koşucu: tutulurken pencere kaybolursa çizgiye konur; hareket azaltmada düşmeden iner', () => {
    const pet = makeRunner();
    pet.runner.setActive(true);
    const grab = () => {
        const { x } = pet.runner.getState();
        pet.runner.press({ x: x + 60, y: -50 });
        pet.runner.moveTo({ x: 600, y: -300 });
        pet.advance(500);
    };
    grab();
    pet.runner.setActive(false);
    assert.deepEqual([pet.last().y, pet.last().held, pet.pending()], [0, false, 0]);
    assert.equal(pet.runner.release(), false);
    pet.runner.setActive(true);
    pet.runner.setStill(true);
    grab();
    pet.runner.release();
    assert.deepEqual([pet.last().animation, pet.last().y], ['idle', 0]);
});

test('koşucu: pencere daralınca Pisi çizgide kalır', () => {
    const pet = makeRunner();
    pet.runner.setActive(true);
    pet.runner.setLine({ width: 300, size: 2 });
    const { x, maxX } = pet.runner.getState();
    assert.equal(maxX, 300 - sheet.frameWidth * 2);
    assert.ok(x <= maxX);
    // A hidden line has no width; nothing changes.
    pet.runner.setLine({ width: 0 });
    assert.equal(pet.runner.getState().maxX, maxX);
});
