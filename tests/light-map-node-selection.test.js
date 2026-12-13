'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { readGlobalCss } = require('./source-bundle');

const root = path.resolve(__dirname, '..');
const styleSource = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
const css = readGlobalCss();

test('external rectangular node selection frame is no longer loaded', () => {
    assert.doesNotMatch(styleSource, /102-map-node-selection-rectangle\.css/);
    assert.doesNotMatch(css, /\.map-node-box[^{]*\.selected::after\s*\{[^}]*inset:\s*-6px/);
});
