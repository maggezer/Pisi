'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { readGlobalCss } = require('./source-bundle');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const iconNames = ['todo', 'tags', 'customize', 'links', 'search', 'properties'];

test('altı ana sağ panel sekmesi yalnız özel ikonlarla gösterilir', () => {
    const html = read('index.html');
    const tr = JSON.parse(read('locales/lang-tr.json')).strings;
    const eng = JSON.parse(read('locales/lang-eng.json')).strings;
    const links = read('renderer/search/pisi-links-panel.mjs');
    const search = read('renderer/search/pisi-search-panel.mjs');

    for (const name of ['todo', 'tags', 'customize', 'properties']) {
        assert.match(html, new RegExp(`pisi-right-tab-icon-${name}`));
    }
    assert.match(html, /title="ToDo"/);
    assert.match(html, /aria-label="ToDo"/);
    assert.equal(typeof tr.ToDo, 'string');
    assert.equal(typeof eng.ToDo, 'string');
    assert.doesNotMatch(html, /data-right-tab="(?:missions|tags|customizations)"[^>]*>\s*(?:ToDo|Tags|Customize)\s*</s);
    assert.match(links, /pisi-right-tab-icon-links/);
    assert.match(links, /button\.setAttribute\('aria-label', button\.title\)/);
    assert.match(search, /pisi-right-tab-icon-search/);
    assert.match(search, /button\.dataset\.rightTab = 'search'/);
});

test('blok grafiği sağ panelden ve Workspace Centerdan tamamen kaldırılmıştır', () => {
    const bootstrap = read('renderer/bootstrap.mjs');
    const manifest = read('renderer/module-manifest.json');
    const css = readGlobalCss();

    assert.doesNotMatch(bootstrap, /pisi-block-graph/);
    assert.doesNotMatch(manifest, /search\.blockGraph|pisi-block-graph/);
    assert.doesNotMatch(css, /pisi-right-tab-icon-blocks|blocks\.svg/);
    assert.equal(fs.existsSync(path.join(root, 'renderer/search/pisi-block-graph.mjs')), false);
    assert.equal(fs.existsSync(path.join(root, 'assets/right-tabs/blocks.svg')), false);
});

test('sağ panel sekmeleri kare, sıralı ve ortalanmıştır', () => {
    const css = readGlobalCss();

    assert.match(css, /#right-panel-tabs \{[\s\S]*justify-content: center/);
    assert.match(css, /\.right-panel-tab \{[\s\S]*width: 32px;[\s\S]*height: 32px/);
    assert.match(css, /\.pisi-right-tab-icon \{[\s\S]*background: currentColor/);
    assert.match(css, /data-right-tab=["\']links["\']\]\s*\{[\s\S]*?order:\s*50;/);
    assert.match(css, /data-right-tab=["\']search["\']\]\s*\{[\s\S]*?order:\s*60;/);
    assert.match(css, /data-right-tab=["\']properties["\']\]\s*\{[\s\S]*?order:\s*65;/);
    assert.match(css, /data-right-tab=["\']customizations["\']\]\s*\{[\s\S]*?order:\s*70;/);
    for (const name of iconNames) {
        assert.match(css, new RegExp(`assets/right-tabs/${name}\\.svg`));
    }
});

test('özel sekme SVG assetleri güvenli ve ortak geometri kullanır', () => {
    for (const name of iconNames) {
        const svg = read(`assets/right-tabs/${name}.svg`);
        assert.match(svg, /<svg\b/);
        assert.match(svg, /viewBox="0 0 24 24"/);
        assert.doesNotMatch(svg, /<script\b/i);
    }
});
