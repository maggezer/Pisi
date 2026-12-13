'use strict';

const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

function collect(directory, extension) {
    const files = [];
    for (const entry of fs.readdirSync(path.join(root, directory), { withFileTypes: true })) {
        const relative = path.join(directory, entry.name);
        if (entry.isDirectory()) files.push(...collect(relative, extension));
        else if (entry.name.endsWith(extension)) files.push(relative);
    }
    return files.sort();
}

function readMany(files) {
    return files.map((file) => fs.readFileSync(path.join(root, file), 'utf8')).join('\n\n');
}

function readMainSource() {
    return readMany(collect('main/functions', '.js'));
}

function readRendererSource() {
    return readMany(collect('renderer', '.mjs'));
}

function readCssSection(bundle, sectionName) {
    return sliceCssSection(fs.readFileSync(path.join(root, bundle), 'utf8'), bundle, sectionName);
}

function sliceCssSection(source, bundle, sectionName) {
    const marker = `/* ===== Source: styles/${sectionName} ===== */`;
    const start = source.indexOf(marker);
    if (start < 0) throw new Error(`Missing CSS section: ${bundle} -> ${sectionName}`);
    const end = source.indexOf('/* ===== Source:', start + marker.length);
    return source.slice(start + marker.length, end < 0 ? source.length : end);
}

// The global stylesheet as the app loads it: every bundle style.css imports, in import order. A test of a surface reads this
// instead of naming the bundle that holds the rule today (styles/README.md).
function readGlobalCss() {
    const entry = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
    const bundles = [...entry.matchAll(/url\('\.\/(styles\/[^']+)'\)/g)].map((match) => match[1]);
    return readMany(bundles);
}

// One section of the global stylesheet, wherever its bundle is.
function readGlobalCssSection(sectionName) {
    return sliceCssSection(readGlobalCss(), 'style.css', sectionName);
}

module.exports = { collect, readMainSource, readRendererSource, readMany, readCssSection, readGlobalCss, readGlobalCssSection };
