// TK3 (docs/theme-removal-plan.md): the appearance fingerprint reads each surface at rest. This check reads the same
// surfaces in the states a pointer or the keyboard gives them (hover, focus, press), before and after a CSS change.
//
//   node scripts/css-theme-states.mjs --dom <fingerprint dir> --before <checkout> [--after <checkout>]
//
// <fingerprint dir> is a PISI_APPEARANCE_FINGERPRINT run (it records each surface's markup and stylesheets). Every surface is
// rebuilt in headless Chromium twice, with the stylesheets of <before> and of <after> (default: this checkout). The elements
// any changed rule may match are put in each state, with their ancestors (a hovered element's ancestors are hovered too),
// and their computed styles must be the same. Differences are listed and the command fails.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';
import { FINGERPRINT_PROPERTIES } from './e2e-appearance-fingerprint.mjs';
import { stripPisiSelectorStates } from './css-cascade-core.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Each state, with what the element's ancestors get with it.
const STATES = [
    { name: 'rest', self: [], ancestors: [] },
    { name: 'hover', self: ['hover'], ancestors: ['hover'] },
    { name: 'focus', self: ['focus', 'focus-visible'], ancestors: ['focus-within'] },
    { name: 'press', self: ['hover', 'active'], ancestors: ['hover', 'active'] }
];

function loadPlaywright(root) {
    const require = createRequire(import.meta.url);
    for (const from of [path.join(root, 'mobile', 'node_modules', 'playwright'), 'playwright']) {
        try {
            return require(from);
        } catch {}
    }
    throw new Error('css-theme-states needs Playwright: npm --prefix mobile ci');
}

/** The global bundles (in the pisi layer, in style.css order) and the lazy stylesheets of a checkout. */
function readStyles(checkout) {
    const bundles = fs
        .readFileSync(path.join(checkout, 'style.css'), 'utf8')
        .split('\n')
        .map((line) => line.match(/url\('\.\/(styles\/[^']+)'\)/)?.[1])
        .filter(Boolean);
    const global = `@layer pisi {\n${bundles.map((file) => fs.readFileSync(path.join(checkout, file), 'utf8')).join('\n')}\n}`;
    const lazy = (href) => {
        const file = path.join(checkout, href.replace(/^\.?\//, ''));
        return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    };
    return { global, lazy, bundles };
}

// The lazy stylesheets of a checkout (renderer/**/*.css).
function lazyFiles(checkout) {
    const out = [];
    const walk = (dir) => {
        for (const entry of fs.readdirSync(path.join(checkout, dir), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
            const relative = path.posix.join(dir, entry.name);
            if (entry.isDirectory()) walk(relative);
            else if (entry.name.endsWith('.css')) out.push(relative);
        }
    };
    walk('renderer');
    return out;
}

// Rule texts (file, selector, declarations) of a checkout's global bundles and lazy stylesheets: the rules a change added, removed
// or moved to another file.
function ruleTexts(styles, checkout) {
    const texts = new Map();
    for (const file of [...styles.bundles, ...lazyFiles(checkout)]) {
        postcss.parse(fs.readFileSync(path.join(checkout, file), 'utf8')).walkRules((rule) => {
            const key = `${file}|${rule.selector}{${rule.nodes.map((node) => node.toString()).join(';')}}`;
            texts.set(key, rule.selector);
        });
    }
    return texts;
}

function changedSelectors(before, after) {
    const selectors = new Set();
    for (const [key, selector] of before) if (!after.has(key)) selectors.add(selector);
    for (const [key, selector] of after) if (!before.has(key)) selectors.add(selector);
    const out = new Set();
    for (const list of selectors) {
        for (const one of postcss.list.comma(list)) out.add(stripPisiSelectorStates(one).text);
    }
    return [...out];
}

function surfaceHtml(surface) {
    const chain = surface.chain || [];
    const tags = chain.map((opening) => opening.match(/^<([a-z][\w-]*)/i)[1]);
    const dom = surface.dom.replace(/<script\b[\s\S]*?<\/script>/gi, '');
    return (
        chain.join('') +
        dom +
        tags
            .reverse()
            .map((tag) => `</${tag}>`)
            .join('')
    );
}

async function readSurface(page, client, surface, styles, selectors) {
    await page.setContent(surfaceHtml(surface));
    await page.evaluate(
        ({ global, lazy }) => {
            // A value read mid-transition is not the state's value: transitions and animations are off.
            const still = '*, *::before, *::after { transition: none !important; animation: none !important; }';
            for (const css of [global, ...lazy, still]) {
                const style = document.createElement('style');
                style.textContent = css;
                document.head.append(style);
            }
        },
        { global: styles.global, lazy: (surface.sheets || []).map((href) => styles.lazy(href)) }
    );
    // The elements any changed rule may match, marked in document order.
    const count = await page.evaluate(
        ({ root, list }) => {
            const host = root === 'document' ? document.documentElement : document.querySelector(root);
            if (!host) return 0;
            const inside = new Set([host, ...host.querySelectorAll('*')]);
            const found = new Set();
            for (const text of list) {
                try {
                    for (const element of document.querySelectorAll(text)) if (inside.has(element)) found.add(element);
                } catch {}
            }
            let index = 0;
            for (const element of document.querySelectorAll('*')) if (found.has(element)) element.setAttribute('data-tk3-check', String(index++));
            return index;
        },
        { root: surface.root, list: selectors }
    );
    if (!count) return {};
    const { root } = await client.send('DOM.getDocument', { depth: -1 });
    const { nodeIds } = await client.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '[data-tk3-check]' });
    const parents = new Map();
    const walk = (node, parent) => {
        if (parent) parents.set(node.nodeId, parent.nodeId);
        for (const child of node.children || []) walk(child, node);
    };
    walk(root, null);
    const out = {};
    for (const [index, nodeId] of nodeIds.entries()) {
        const ancestors = [];
        for (let id = parents.get(nodeId); id && id !== root.nodeId; id = parents.get(id)) ancestors.push(id);
        for (const state of STATES) {
            await client.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: state.self });
            for (const id of ancestors) await client.send('CSS.forcePseudoState', { nodeId: id, forcedPseudoClasses: state.ancestors });
            out[`${index}/${state.name}`] = await page.evaluate(
                ({ index, properties }) => {
                    const element = document.querySelector(`[data-tk3-check="${index}"]`);
                    const label =
                        element.tagName.toLowerCase() + (element.id ? '#' + element.id : '') + [...element.classList].map((name) => '.' + name).join('');
                    const read = (style) => properties.map((name) => `${name}: ${style.getPropertyValue(name)}`);
                    return {
                        label,
                        values: [
                            ...read(getComputedStyle(element)),
                            ...read(getComputedStyle(element, '::before')),
                            ...read(getComputedStyle(element, '::after'))
                        ]
                    };
                },
                { index, properties: FINGERPRINT_PROPERTIES }
            );
            await client.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] });
            for (const id of ancestors) await client.send('CSS.forcePseudoState', { nodeId: id, forcedPseudoClasses: [] });
        }
    }
    return out;
}

export async function comparePisiThemeStates({ domDir, before, after = ROOT }) {
    const { chromium } = loadPlaywright(after);
    const stylesBefore = readStyles(before);
    const stylesAfter = readStyles(after);
    const selectors = changedSelectors(ruleTexts(stylesBefore, before), ruleTexts(stylesAfter, after));
    const browser = await chromium.launch();
    const differences = [];
    let checked = 0;
    try {
        const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
        await page.route('**/*', (route) => route.abort());
        const client = await page.context().newCDPSession(page);
        await client.send('DOM.enable');
        await client.send('CSS.enable');
        for (const file of fs
            .readdirSync(domDir)
            .filter((name) => name.endsWith('.json'))
            .sort()) {
            const data = JSON.parse(fs.readFileSync(path.join(domDir, file), 'utf8'));
            for (const [name, surface] of Object.entries(data.surfaces || {})) {
                if (!surface.dom) continue;
                const left = await readSurface(page, client, surface, stylesBefore, selectors);
                const right = await readSurface(page, client, surface, stylesAfter, selectors);
                for (const key of new Set([...Object.keys(left), ...Object.keys(right)])) {
                    checked += 1;
                    const a = left[key]?.values || [];
                    const b = right[key]?.values || [];
                    const changed = a.filter((value, index) => value !== b[index]);
                    if (changed.length)
                        differences.push(
                            `${file} / ${name} / ${left[key]?.label || right[key]?.label} [${key.split('/')[1]}]: ${changed.slice(0, 3).join('; ')} -> ${b
                                .filter((value, index) => value !== a[index])
                                .slice(0, 3)
                                .join('; ')}`
                        );
                }
            }
        }
    } finally {
        await browser.close();
    }
    return { checked, differences, selectors: selectors.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const option = (name) => {
        const index = process.argv.indexOf(name);
        return index > 0 ? process.argv[index + 1] : '';
    };
    if (!option('--dom') || !option('--before')) {
        console.error('usage: node scripts/css-theme-states.mjs --dom <fingerprint dir> --before <checkout> [--after <checkout>]');
        process.exit(2);
    }
    const { checked, differences, selectors } = await comparePisiThemeStates({
        domDir: option('--dom'),
        before: option('--before'),
        after: option('--after') || ROOT
    });
    for (const line of differences) console.log(line);
    console.log(`${checked} element states checked for ${selectors} changed selectors: ${differences.length ? `${differences.length} differ` : 'identical'}.`);
    if (differences.length) process.exitCode = 1;
}
