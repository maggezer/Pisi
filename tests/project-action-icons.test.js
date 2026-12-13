'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { readGlobalCss } = require('./source-bundle');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('sol panel proje eylemleri özel SVG ikonlarla gösterilir', () => {
    const html = read('index.html');
    const css = readGlobalCss();
    const registry = JSON.parse(read('assets/icons/icons.json'));

    assert.match(html, /id="add-map-btn"[^>]*[\s\S]*?pisi-project-action-icon-map/);
    assert.match(html, /id="change-project-btn"[^>]*[\s\S]*?pisi-project-action-icon-project/);
    assert.match(html, /id="add-node-btn"[^>]*[\s\S]*?pisi-project-action-icon-node/);
    assert.doesNotMatch(html, /id="(?:add-map-btn|change-project-btn)"[^>]*>\s*(?:🗺️|📁)/);
    assert.match(css, /assets\/icons\/create-map\.svg/);
    assert.match(css, /assets\/icons\/change-project\.svg/);
    assert.equal(registry.actions.createMap, 'assets/icons/create-map.svg');
    assert.equal(registry.actions.changeProject, 'assets/icons/change-project.svg');
});

test('yeni proje eylemi SVG assetleri güvenli ve ortak geometri kullanır', () => {
    for (const name of ['create-map', 'change-project']) {
        const svg = read(`assets/icons/${name}.svg`);
        assert.match(svg, /<svg\b/);
        assert.match(svg, /viewBox="0 0 64 64"/);
        assert.doesNotMatch(svg, /<script\b/i);
    }
});

// Their Tezhip size and hover look are measured by scripts/electron-appearance-e2e.mjs (appearance fingerprint).
test('proje eylem butonları odak durumunu taşır', () => {
    const foundation = read('styles/00-foundation.css');
    assert.match(foundation, /\.project-action-btn:focus-visible/);
});
