import assert from 'node:assert/strict';
import test from 'node:test';

import {
    PISI_APPEARANCES,
    PISI_SKIN,
    PISI_SKINS,
    getPisiAppearance,
    normalizePisiSkin,
    normalizePisiThemeValue,
    resolvePisiAppearance
} from '../renderer/shell/pisi-skin-core.mjs';

test('iki görünüm kalır: Tezhip (açık + tezhip) ve Tezhip gece (koyu + tezhip); ilki varsayılandır', () => {
    assert.deepEqual(
        PISI_APPEARANCES.map(({ id, theme, skin }) => [id, theme, skin]),
        [
            ['tezhip', 'light', 'tezhip'],
            ['tezhip-night', 'dark', 'tezhip']
        ]
    );
    assert.deepEqual([...PISI_SKINS], ['tezhip']);
    assert.equal(PISI_SKIN, 'tezhip');
});

test('süs adı temizlenir, bilinmeyen süs yok sayılır', () => {
    assert.equal(normalizePisiSkin(' Tezhip '), 'tezhip');
    assert.equal(normalizePisiSkin('gotik'), '');
    assert.equal(normalizePisiSkin(null), '');
});

test('kayıtlı tema gündüz ya da gece Tezhip olur; yok ya da bilinmeyen tema Tezhip (gündüz) olur', () => {
    assert.equal(getPisiAppearance('light').id, 'tezhip');
    assert.equal(getPisiAppearance('dark').id, 'tezhip-night');
    assert.equal(getPisiAppearance(' Dark ').id, 'tezhip-night');
    assert.equal(getPisiAppearance(null).id, 'tezhip');
    assert.equal(getPisiAppearance('mor').id, 'tezhip');
    assert.equal(normalizePisiThemeValue(undefined), 'light');
    assert.equal(normalizePisiThemeValue('DARK'), 'dark');
});

test('kaldırılan görünüm kimlikleri kendi Tezhip tarafına, bilinmeyen kimlik Tezhip görünümüne gider', () => {
    assert.equal(resolvePisiAppearance('tezhip-night').theme, 'dark');
    assert.equal(resolvePisiAppearance('light').id, 'tezhip');
    assert.equal(resolvePisiAppearance('dark').id, 'tezhip-night');
    assert.equal(resolvePisiAppearance('yok').id, 'tezhip');
    assert.equal(resolvePisiAppearance(undefined).id, 'tezhip');
});
