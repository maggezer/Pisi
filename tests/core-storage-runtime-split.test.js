'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('document store facade delegates to acyclic focused storage modules', () => {
    const facade = read('main/functions/document-store.js');
    const io = read('main/functions/document-store-io.js');
    const metadata = read('main/functions/document-store-metadata.js');
    const diary = read('main/functions/document-store-diary.js');
    const mutations = read('main/functions/document-store-mutations.js');

    assert.match(facade, /document-store-io\.js/);
    assert.match(facade, /document-store-metadata\.js/);
    assert.match(facade, /document-store-diary\.js/);
    assert.match(facade, /document-store-mutations\.js/);
    assert.match(facade, /registerMainModule\('main\.documentStore'/);
    assert.doesNotMatch(io, /document-store-(?:metadata|diary|mutations)\.js/);
    assert.doesNotMatch(metadata, /document-store-(?:diary|mutations)\.js/);
    assert.doesNotMatch(diary, /document-store-mutations\.js/);
    assert.doesNotMatch(mutations, /document-store-diary\.js/);
});
