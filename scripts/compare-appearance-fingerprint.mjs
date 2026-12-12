// Compares two appearance fingerprint directories (scripts/e2e-appearance-fingerprint.mjs,
// docs/theme-removal-plan.md §3.3): node scripts/compare-appearance-fingerprint.mjs <before> <after>
// Prints every surface, element and property that differs; exits 1 if anything does.

import fs from 'node:fs/promises';
import path from 'node:path';

const [beforeDir, afterDir] = process.argv.slice(2);
if (!beforeDir || !afterDir) {
    console.error('Usage: node scripts/compare-appearance-fingerprint.mjs <before-dir> <after-dir>');
    process.exit(2);
}

const PSEUDO_NAMES = ['content', 'width', 'height'];
const readDir = async (dir) => {
    const files = (await fs.readdir(dir)).filter((name) => name.endsWith('.json')).sort();
    return Object.fromEntries(await Promise.all(files.map(async (name) => [name, JSON.parse(await fs.readFile(path.join(dir, name), 'utf8'))])));
};

const before = await readDir(beforeDir);
const after = await readDir(afterDir);
const differences = [];
const MAX_SHOWN = 200;

function compareValues(where, properties, left, right) {
    const a = String(left).split('|');
    const b = String(right).split('|');
    for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
        if (a[index] !== b[index]) differences.push(`${where} ${properties[index] ?? '#' + index}: ${a[index]} → ${b[index]}`);
    }
}

for (const file of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (!before[file] || !after[file]) {
        differences.push(`${file}: only in ${before[file] ? 'before' : 'after'}`);
        continue;
    }
    const properties = before[file].properties;
    const pseudoProperties = [...PSEUDO_NAMES, ...properties];
    const surfaces = new Set([...Object.keys(before[file].surfaces), ...Object.keys(after[file].surfaces)]);
    for (const surface of surfaces) {
        const left = before[file].surfaces[surface]?.elements;
        const right = after[file].surfaces[surface]?.elements;
        if (!left || !right) {
            differences.push(`${file} ${surface}: ${left ? 'missing after' : right ? 'missing before' : 'not captured'}`);
            continue;
        }
        for (const key of new Set([...Object.keys(left), ...Object.keys(right)])) {
            const where = `${file} ${surface} ${key}`;
            const x = left[key];
            const y = right[key];
            if (x === undefined || y === undefined) {
                differences.push(`${where}: ${x === undefined ? 'new' : 'gone'}`);
                continue;
            }
            if (x === 'none' || y === 'none') {
                if (x !== y) differences.push(`${where}: display ${x === 'none' ? 'none' : 'shown'} → ${y === 'none' ? 'none' : 'shown'}`);
                continue;
            }
            if (x.b !== y.b) differences.push(`${where} box: ${x.b} → ${y.b}`);
            compareValues(where, properties, x.s, y.s);
            for (const pseudo of ['::before', '::after']) {
                if (x[pseudo] === undefined && y[pseudo] === undefined) continue;
                if (x[pseudo] === undefined || y[pseudo] === undefined) differences.push(`${where}${pseudo}: ${x[pseudo] === undefined ? 'new' : 'gone'}`);
                else compareValues(where + pseudo, pseudoProperties, x[pseudo], y[pseudo]);
            }
        }
    }
}

const surfaceCount = Object.values(before).reduce((sum, file) => sum + Object.keys(file.surfaces).length, 0);
if (!differences.length) {
    console.log(`Appearance fingerprint: identical (${Object.keys(before).length} files, ${surfaceCount} surfaces).`);
} else {
    for (const line of differences.slice(0, MAX_SHOWN)) console.log(line);
    if (differences.length > MAX_SHOWN) console.log(`… and ${differences.length - MAX_SHOWN} more`);
    console.log(`Appearance fingerprint: ${differences.length} differences.`);
    process.exitCode = 1;
}
