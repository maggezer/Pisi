'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { readGlobalCss } = require('./source-bundle');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('Links paneli node adı ve kimlik-yol özet kartını üretmez', () => {
    const links = read('renderer/search/pisi-links-panel.mjs');
    const styles = readGlobalCss();

    assert.doesNotMatch(links, /pisi-links-summary/);
    assert.doesNotMatch(links, /replaceChildren\(summary,/);
    assert.match(links, /panel\.replaceChildren\(\.\.\.sections\)/);
    assert.doesNotMatch(styles, /pisi-links-summary/);
});
