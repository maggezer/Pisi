'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { readGlobalCss } = require('./source-bundle');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const structuredViewFiles = [
    'renderer/data/pisi-structured-views.mjs',
    'renderer/data/pisi-structured-view-state.mjs',
    'renderer/data/pisi-structured-view-helpers.mjs',
    'renderer/data/pisi-structured-view-query.mjs',
    'renderer/data/pisi-structured-view-property-ui.mjs',
    'renderer/data/pisi-structured-view-ui.mjs'
];
const readStructuredViews = () => structuredViewFiles.map(read).join('\n');
const documentStoreFiles = [
    'main/functions/document-store.js',
    'main/functions/document-store-io.js',
    'main/functions/document-store-metadata.js',
    'main/functions/document-store-diary.js',
    'main/functions/document-store-mutations.js'
];
const readDocumentStore = () => documentStoreFiles.map(read).join('\n');

test('property menüsü yalnız Metin, Sayı, Tags ve Relation türlerini sunar', () => {
    const core = read('renderer/data/pisi-properties-core.mjs');
    const menuTypes = core.slice(core.indexOf('const PISI_NODE_PROPERTY_TYPES'), core.indexOf('const PISI_ROLLUP_AGGREGATES'));
    const aggregates = core.slice(core.indexOf('const PISI_ROLLUP_AGGREGATES'), core.indexOf('function normalizePisiNodePropertyType'));

    for (const type of ['text', 'number', 'multiselect', 'relation']) {
        assert.match(menuTypes, new RegExp(`value: '${type}'`));
    }
    for (const removed of ['date', 'select', 'node', 'checkbox', 'rollup']) {
        assert.doesNotMatch(menuTypes, new RegExp(`value: '${removed}'`));
    }
    assert.match(menuTypes, /value: 'multiselect', label: 'Tags'/);
    assert.doesNotMatch(aggregates, /checked-percent|İşaretli yüzdesi/);
});

test('Rollup yalnız ana toolbardan node bloğu olarak eklenir ve property menüsü değildir', () => {
    const structured = readStructuredViews();
    const propertiesUi = read('renderer/data/pisi-node-properties-ui.mjs');
    const rollupBlocks = read('renderer/data/pisi-rollup-blocks.mjs');
    const styles = readGlobalCss();

    assert.doesNotMatch(propertiesUi, /pisi:property-rollup-request|addPisiToolbarRollup/);
    assert.match(rollupBlocks, /pisi:rollup-block-request/);
    assert.match(rollupBlocks, /function insertPisiRollupBlock/);
    assert.match(structured, /document\.createElement\(isRollup \? 'span' : 'select'\)/);
    assert.match(structured, /className = isRollup \? 'pisi-property-type-readonly'/);
    assert.match(structured, /row\.dataset\.propertyType = normalized\.type/);
    assert.match(styles, /\.pisi-property-type-readonly/);
});

test('sistem metadata ve Relation sağ Properties panelinde gösterilmez', () => {
    const { makePisiDocumentData } = require('../shared/document-model.mjs');
    const created = makePisiDocumentData({ ext: '.node', title: 'Not', id: 'node_abc', now: '2026-11-13T09:00:00.000Z' });
    const documentStore = readDocumentStore();
    const propertiesUi = read('renderer/data/pisi-node-properties-ui.mjs');
    const tr = JSON.parse(read('locales/lang-tr.json')).strings;
    const eng = JSON.parse(read('locales/lang-eng.json')).strings;

    // System metadata is written under `pisi`, never as a node property.
    assert.equal(created.pisi.createdAt, '2026-11-13T09:00:00.000Z');
    assert.equal(created.pisi.updatedAt, created.pisi.createdAt);
    assert.equal(Object.hasOwn(created, 'properties'), false);
    assert.match(documentStore, /if \(!data\.pisi\.createdAt\)/);
    assert.match(documentStore, /data\.pisi\.updatedAt = data\.pisi\.createdAt/);
    assert.match(propertiesUi, /function getPisiNodeSystemProperties/);
    assert.match(propertiesUi, /metadata\.id/);
    assert.match(propertiesUi, /metadata\.createdAt/);
    assert.match(propertiesUi, /metadata\.updatedAt/);
    assert.match(propertiesUi, /systemProperties: getPisiNodeSystemProperties/);
    assert.match(propertiesUi, /function getPisiVisibleNodeProperties/);
    assert.match(propertiesUi, /property\.system !== true/);
    assert.match(propertiesUi, /property\.type !== 'system'/);
    assert.match(propertiesUi, /property\.type !== 'relation'/);
    assert.match(propertiesUi, /for \(const property of visibleProperties\)/);
    assert.match(propertiesUi, /makePisiNodePropertiesEmpty\('Bu node için özellik tanımlanmamış\.'/);
    assert.doesNotMatch(propertiesUi, /for \(const property of \[\.\.\.snapshot\.systemProperties, \.\.\.snapshot\.properties\]\)/);
    for (const key of ['Sistem', 'Node ID', 'Oluşturulma tarihi', 'Değiştirilme tarihi']) {
        assert.equal(typeof tr[key], 'string', key);
        assert.equal(typeof eng[key], 'string', key);
    }
});
