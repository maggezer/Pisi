import assert from 'node:assert/strict';
import test from 'node:test';

import {
    PISI_THEME_DEFAULT_COLORS,
    getPisiThemeDefaultColor,
    inferPisiExplicitThemeColorKeys,
    isPisiTezhipThemeColor,
    isPisiThemeDefaultColor,
    normalizePisiExplicitThemeColorKeys,
    resolvePisiThemeColor
} from '../renderer/shell/pisi-theme-colors-core.mjs';

test('başlık rengi varsayılanı temayı izler: koyuda açık turuncu, açıkta koyu turuncu', () => {
    assert.equal(getPisiThemeDefaultColor('nodeHeaderColor', 'dark'), '#f5b041');
    assert.equal(getPisiThemeDefaultColor('nodeHeaderColor', 'light'), '#a85a00');
    assert.equal(resolvePisiThemeColor('nodeHeaderColor', '#f5b041', { theme: 'light' }), '#a85a00');
    assert.equal(resolvePisiThemeColor('nodeHeaderColor', '#a85a00', { theme: 'dark' }), '#f5b041');
    assert.equal(resolvePisiThemeColor('nodeHeaderColor', '', { theme: 'light' }), '#a85a00');
});

test('eski varsayılan turuncu kullanıcı seçimi sayılmaz', () => {
    assert.equal(isPisiThemeDefaultColor('nodeHeaderColor', '#F39C12'), true);
    assert.equal(resolvePisiThemeColor('nodeHeaderColor', '#f39c12', { theme: 'dark' }), '#f5b041');
    assert.equal(resolvePisiThemeColor('nodeHeaderColor', '#f39c12', { theme: 'light' }), '#a85a00');
    assert.deepEqual(inferPisiExplicitThemeColorKeys({ nodeHeaderColor: '#f39c12', _explicitThemeColorKeys: [] }), []);
});

test('kullanıcının seçtiği renk iki temada da korunur', () => {
    assert.equal(resolvePisiThemeColor('nodeHeaderColor', '#3366cc', { theme: 'dark' }), '#3366cc');
    assert.equal(resolvePisiThemeColor('nodeHeaderColor', '#3366cc', { theme: 'light' }), '#3366cc');
    // A default color picked on purpose is a choice once it is listed.
    assert.equal(resolvePisiThemeColor('nodeHeaderColor', '#f39c12', { theme: 'light', explicitKeys: ['nodeHeaderColor'] }), '#f39c12');
    assert.equal(resolvePisiThemeColor('mapNodeBoxColor', '#ffffff', { theme: 'dark', explicitKeys: ['mapNodeBoxColor'] }), '#ffffff');
    assert.deepEqual(inferPisiExplicitThemeColorKeys({ nodeHeaderColor: '#3366cc', _explicitThemeColorKeys: ['mapNodeBoxColor'] }).sort(), [
        'mapNodeBoxColor',
        'nodeHeaderColor'
    ]);
});

test('harita kartı varsayılanı eskisi gibi temayı izler', () => {
    assert.deepEqual(PISI_THEME_DEFAULT_COLORS.mapNodeBoxColor, { dark: '#252526', light: '#ffffff' });
    assert.equal(resolvePisiThemeColor('mapNodeBoxColor', '#ffffff', { theme: 'dark' }), '#252526');
    assert.equal(resolvePisiThemeColor('mapNodeBoxColor', '#dec0de', { theme: 'dark' }), '#dec0de');
});

test('tema rengi olmayan anahtar ve bilinmeyen açık anahtar dokunulmadan geçer', () => {
    assert.equal(resolvePisiThemeColor('mapStreamColor', '#2ecc71', { theme: 'light' }), '#2ecc71');
    assert.deepEqual(normalizePisiExplicitThemeColorKeys(['nodeHeaderColor', 'mapStreamColor', 'nodeHeaderColor', 7]), ['nodeHeaderColor']);
    assert.deepEqual(normalizePisiExplicitThemeColorKeys(null), []);
});

test('Tezhip başlık rengini kendisi çizer, kullanıcının seçtiği renk orada da kalır (TD3)', () => {
    assert.equal(isPisiTezhipThemeColor('nodeHeaderColor', '#f5b041', { skin: 'tezhip' }), true);
    assert.equal(isPisiTezhipThemeColor('nodeHeaderColor', '#a85a00', { skin: 'tezhip' }), true);
    assert.equal(isPisiTezhipThemeColor('nodeHeaderColor', '#f39c12', { skin: 'tezhip' }), true);
    assert.equal(isPisiTezhipThemeColor('nodeHeaderColor', undefined, { skin: 'tezhip' }), true);
    assert.equal(isPisiTezhipThemeColor('nodeHeaderColor', '#3366cc', { skin: 'tezhip' }), false);
    assert.equal(isPisiTezhipThemeColor('nodeHeaderColor', '#f5b041', { skin: 'tezhip', explicitKeys: ['nodeHeaderColor'] }), false);
    // Without the skin every key keeps the theme rule.
    assert.equal(isPisiTezhipThemeColor('nodeHeaderColor', '#f5b041', { skin: '' }), false);
    assert.equal(isPisiTezhipThemeColor('mapFontSize', '#ffffff', { skin: 'tezhip' }), false);
});

test('Tezhip harita kartını ve K7 bağlantı renklerini kendisi çizer; seçilen renk kalır (TD4)', () => {
    // The map card follows the theme: both theme defaults are Tezhip's.
    assert.equal(isPisiTezhipThemeColor('mapNodeBoxColor', '#252526', { skin: 'tezhip' }), true);
    assert.equal(isPisiTezhipThemeColor('mapNodeBoxColor', '#ffffff', { skin: 'tezhip' }), true);
    assert.equal(isPisiTezhipThemeColor('mapNodeBoxColor', '#dec0de', { skin: 'tezhip' }), false);
    // The relationship colors and the card title are the user's choice when they differ from the built-in default.
    assert.equal(isPisiTezhipThemeColor('mapDownHubColor', '#F39C12', { skin: 'tezhip', defaultValue: '#f39c12' }), true);
    assert.equal(isPisiTezhipThemeColor('mapStreamColor', '#2ecc71', { skin: 'tezhip', defaultValue: '#2ecc71' }), true);
    assert.equal(isPisiTezhipThemeColor('mapCoLevelColor', '#ff00aa', { skin: 'tezhip', defaultValue: '#34ace0' }), false);
    assert.equal(isPisiTezhipThemeColor('mapNodeTitleColor', '', { skin: 'tezhip', defaultValue: '#f39c12' }), true);
    assert.equal(isPisiTezhipThemeColor('mapDownHubColor', '#f39c12', { skin: '', defaultValue: '#f39c12' }), false);
});
