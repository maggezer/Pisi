import assert from 'node:assert/strict';
import test from 'node:test';

import {
    PISI_THEME_COLOR_KEYS,
    inferPisiExplicitThemeColorKeys,
    isPisiTezhipThemeColor,
    isPisiThemeColorKey,
    isPisiThemeDefaultColor,
    normalizePisiExplicitThemeColorKeys
} from '../renderer/shell/pisi-theme-colors-core.mjs';

test('eski temaların kayıtlı varsayılanları kullanıcı seçimi sayılmaz', () => {
    assert.deepEqual([...PISI_THEME_COLOR_KEYS].sort(), ['mapNodeBoxColor', 'nodeHeaderColor']);
    assert.equal(isPisiThemeColorKey('nodeHeaderColor'), true);
    assert.equal(isPisiThemeColorKey('mapStreamColor'), false);
    for (const color of ['#f5b041', '#A85A00', '#f39c12']) assert.equal(isPisiThemeDefaultColor('nodeHeaderColor', color), true);
    for (const color of ['#252526', '#FFFFFF']) assert.equal(isPisiThemeDefaultColor('mapNodeBoxColor', color), true);
    assert.equal(isPisiThemeDefaultColor('nodeHeaderColor', '#3366cc'), false);
    assert.deepEqual(inferPisiExplicitThemeColorKeys({ nodeHeaderColor: '#f39c12', mapNodeBoxColor: '#ffffff', _explicitThemeColorKeys: [] }), []);
});

test('kullanıcının seçtiği renk açık anahtar olur', () => {
    assert.deepEqual(inferPisiExplicitThemeColorKeys({ nodeHeaderColor: '#3366cc', _explicitThemeColorKeys: ['mapNodeBoxColor'] }).sort(), [
        'mapNodeBoxColor',
        'nodeHeaderColor'
    ]);
    assert.deepEqual(normalizePisiExplicitThemeColorKeys(['nodeHeaderColor', 'mapStreamColor', 'nodeHeaderColor', 7]), ['nodeHeaderColor']);
    assert.deepEqual(normalizePisiExplicitThemeColorKeys(null), []);
});

test('Tezhip başlık rengini kendisi çizer, kullanıcının seçtiği renk orada da kalır (TD3)', () => {
    assert.equal(isPisiTezhipThemeColor('nodeHeaderColor', '#f5b041'), true);
    assert.equal(isPisiTezhipThemeColor('nodeHeaderColor', '#a85a00'), true);
    assert.equal(isPisiTezhipThemeColor('nodeHeaderColor', '#f39c12'), true);
    assert.equal(isPisiTezhipThemeColor('nodeHeaderColor', undefined), true);
    assert.equal(isPisiTezhipThemeColor('nodeHeaderColor', '#3366cc'), false);
    // A default color picked on purpose is a choice once it is listed.
    assert.equal(isPisiTezhipThemeColor('nodeHeaderColor', '#f5b041', { explicitKeys: ['nodeHeaderColor'] }), false);
    assert.equal(isPisiTezhipThemeColor('mapFontSize', '#ffffff'), false);
});

test('Tezhip harita kartını ve K7 bağlantı renklerini kendisi çizer; seçilen renk kalır (TD4)', () => {
    // Both old theme defaults of the map card are Tezhip's.
    assert.equal(isPisiTezhipThemeColor('mapNodeBoxColor', '#252526'), true);
    assert.equal(isPisiTezhipThemeColor('mapNodeBoxColor', '#ffffff'), true);
    assert.equal(isPisiTezhipThemeColor('mapNodeBoxColor', '#dec0de'), false);
    assert.equal(isPisiTezhipThemeColor('mapNodeBoxColor', '#ffffff', { explicitKeys: ['mapNodeBoxColor'] }), false);
    // The relationship colors and the card title are the user's choice when they differ from the built-in default.
    assert.equal(isPisiTezhipThemeColor('mapDownHubColor', '#F39C12', { defaultValue: '#f39c12' }), true);
    assert.equal(isPisiTezhipThemeColor('mapStreamColor', '#2ecc71', { defaultValue: '#2ecc71' }), true);
    assert.equal(isPisiTezhipThemeColor('mapCoLevelColor', '#ff00aa', { defaultValue: '#34ace0' }), false);
    assert.equal(isPisiTezhipThemeColor('mapNodeTitleColor', '', { defaultValue: '#f39c12' }), true);
});
