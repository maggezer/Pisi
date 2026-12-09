import assert from 'node:assert/strict';
import test from 'node:test';

import { PISI_APPEARANCES, PISI_SKINS, getPisiAppearance, normalizePisiSkin, resolvePisiAppearance } from '../renderer/shell/pisi-skin-core.mjs';

test('dört görünüm: Koyu, Açık, Tezhip (açık + tezhip), Tezhip gece (koyu + tezhip)', () => {
    assert.deepEqual(
        PISI_APPEARANCES.map(({ id, theme, skin }) => [id, theme, skin]),
        [
            ['dark', 'dark', ''],
            ['light', 'light', ''],
            ['tezhip', 'light', 'tezhip'],
            ['tezhip-night', 'dark', 'tezhip']
        ]
    );
    assert.deepEqual([...PISI_SKINS], ['tezhip']);
});

test('süs adı temizlenir, bilinmeyen süs yok sayılır', () => {
    assert.equal(normalizePisiSkin(' Tezhip '), 'tezhip');
    assert.equal(normalizePisiSkin('gotik'), '');
    assert.equal(normalizePisiSkin(null), '');
    assert.equal(normalizePisiSkin(undefined), '');
});

test('tema ve süsten görünüm, görünümden tema ve süs bulunur', () => {
    assert.equal(getPisiAppearance('light', 'tezhip').id, 'tezhip');
    assert.equal(getPisiAppearance('dark', 'tezhip').id, 'tezhip-night');
    assert.equal(getPisiAppearance('light', '').id, 'light');
    assert.equal(getPisiAppearance('light', 'gotik').id, 'light');
    assert.equal(getPisiAppearance('mor', '').id, 'dark');
    assert.equal(resolvePisiAppearance('tezhip-night').skin, 'tezhip');
    assert.equal(resolvePisiAppearance('yok').id, 'dark');
});
