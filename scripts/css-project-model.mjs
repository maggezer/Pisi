// Reads Pisi's stylesheets and what the app's source and an appearance fingerprint tell about its elements, for
// scripts/css-move-check.mjs (styles/README.md "Moving rules").
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { makePisiElementKnowledge } from './css-cascade-core.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function listPisiStylesheets(root = ROOT) {
    const globals = fs
        .readFileSync(path.join(root, 'style.css'), 'utf8')
        .split('\n')
        .map((line) => line.match(/url\('\.\/(styles\/[^']+)'\)/)?.[1])
        .filter(Boolean)
        .map((file) => ({ file, layered: true }));
    const lazy = [];
    const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(full);
            else if (entry.name.endsWith('.css')) lazy.push({ file: path.relative(root, full).split(path.sep).join('/'), layered: false });
        }
    };
    walk(path.join(root, 'renderer'));
    return [...globals, ...lazy].map((source) => ({ ...source, css: fs.readFileSync(path.join(root, source.file), 'utf8') }));
}

// Element helpers in the renderer, read one by one: each makes one new element whose classes are the class
// argument plus `classes`. A call's class literals then form a group with them, never a class added to an unknown element.
// A helper not listed here leaves its classes dynamic.
const PISI_ELEMENT_HELPERS = {
    createPisiTaskPanelButton: { tag: 'button' }, // renderer/tasks/pisi-task-panel-dom.mjs
    makePisiTaskViewTaskButton: { tag: 'button' }, // renderer/tasks/pisi-task-views.mjs (createPisiTaskPanelButton)
    makePisiBasesButton: { tag: 'button' }, // renderer/data/pisi-bases-view.mjs
    makeBadgePreferenceButton: { tag: 'button' }, // renderer/map/pisi-map-property-badges.mjs
    createPisiDayRulerControl: { tag: 'button' }, // renderer/calendar/pisi-day-ruler.mjs
    makeTutorialButton: { tag: 'button' }, // renderer/shell/pisi-tutorial.mjs
    // renderer/portability/pisi-project-integrity.mjs; in the Sheet colour rules it is makePisiSheetRulesButton.
    makeButton: { tag: 'button', classes: ['pisi-sheet-view-rules-button'] },
    makePisiSheetRulesButton: { tag: 'button', classes: ['pisi-sheet-view-rules-button'] }, // renderer/editor/pisi-editor-sheet-view-rules-ui.mjs
    makePisiTrashActionButton: { tag: 'button' }, // renderer/shell/pisi-trash.mjs
    makePisiReminderButton: { tag: 'button' }, // renderer/tags/pisi-reminder-panel.mjs
    makePisiNotifyButton: { tag: 'button' }, // renderer/shell/pisi-notifications.mjs
    makePisiStructuredButton: { tag: 'button' }, // renderer/data/pisi-structured-view-helpers.mjs
    makePisiPortableButton: { tag: 'button' }, // renderer/portability/pisi-portability-panel.mjs
    makePisiMergeButton: { tag: 'button' }, // renderer/portability/pisi-project-merge.mjs
    makePisiFindButton: { tag: 'button', classes: ['pisi-find-button'] }, // renderer/editor/pisi-find-replace.mjs
    makePisiOperationalBadge: { tag: 'span', classes: ['pisi-map-work-badge'] } // renderer/map/pisi-map-operational-render.mjs
};

function walkFiles(dir, test, out = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walkFiles(full, test, out);
        else if (test(entry.name)) out.push(full);
    }
    return out;
}

/** Which classes and ids may sit on one element, and the tags they sit on (see makePisiElementKnowledge). */
export function readPisiElementKnowledge(sources, { root = ROOT, domDir = '' } = {}) {
    const cssClasses = new Set();
    for (const source of sources) for (const match of source.css.matchAll(/\.(-?[a-z_][\w-]*)/gi)) cssClasses.add(match[1]);
    const groups = [];
    const dynamic = new Set();
    const elements = [];
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    for (const match of html.matchAll(/<([a-z][\w-]*)\b([^>]*)>/gi)) {
        const id = match[2].match(/\bid="([^"]+)"/)?.[1] || '';
        const classes = (match[2].match(/\bclass="([^"]+)"/)?.[1] || '').split(/\s+/).filter(Boolean);
        if (id || classes.length) elements.push({ tag: match[1], id, classes });
    }
    // Class -> tags, kept only for classes whose every use names the tag (markup, an HTML string, or an element made with
    // createElement('tag') in the same file); any other use makes the class's tag unknown.
    const classTags = new Map();
    const unknownTag = new Set();
    const addTag = (name, tag) => {
        if (!classTags.has(name)) classTags.set(name, new Set());
        classTags.get(name).add(tag.toLowerCase());
    };
    for (const element of elements) for (const name of element.classes) addTag(name, element.tag);
    const files = walkFiles(path.join(root, 'renderer'), (name) => name.endsWith('.mjs'));
    for (const file of files) {
        const text = fs.readFileSync(file, 'utf8');
        // Variables holding an element made in this file, with its tag ('' when it differs between assignments).
        const madeTags = new Map();
        const made = (name, tag) => madeTags.set(name, madeTags.has(name) && madeTags.get(name) !== tag ? '' : tag);
        for (const match of text.matchAll(/(?:(?:const|let|var)\s+)?\b(\w+)\s*=\s*(?:document\.createElement|make\w*|element)\(\s*'([a-z][\w-]*)'\s*[,)]/g)) {
            made(match[1], match[2]);
        }
        for (const match of text.matchAll(/(?:(?:const|let|var)\s+)?\b(\w+)\s*=\s*(\w+)\(/g)) {
            const helper = PISI_ELEMENT_HELPERS[match[2]];
            if (helper?.tag) made(match[1], helper.tag);
        }
        // Classes given to one element made here gather in one group (the variable's), with its tag.
        const varGroups = new Map();
        const addToVar = (variable, names, tag) => {
            if (!varGroups.has(variable)) varGroups.set(variable, new Set());
            for (const name of names) {
                varGroups.get(variable).add(`.${name}`);
                if (tag) addTag(name, tag);
                else unknownTag.add(name);
            }
        };
        for (const line of text.split('\n')) {
            if (/^\s*(\/\/|\/\*|\*)/.test(line)) continue;
            const used = new Set();
            for (const markup of line.matchAll(/<([a-z][\w-]*)\b[^<>]*?\bclass="([^"]*)"/gi)) {
                const names = markup[2].split(/\s+/).filter((token) => cssClasses.has(token));
                for (const name of names) {
                    addTag(name, markup[1]);
                    used.add(name);
                }
                groups.push(names.map((name) => `.${name}`));
            }
            // Only literals that read like a class list (prose, paths and module names are skipped). Strings that are ids,
            // styles, data attributes, translations or compared values are never classes.
            const classLine = line
                .replace(/getElementById\(\s*(['"`])[^'"`]*\1\s*\)/g, ' ')
                .replace(/\.id\s*=\s*(['"`])[^'"`]*\1/g, ' ')
                .replace(/\bid:\s*(['"`])[^'"`]*\1/g, ' ')
                .replace(/\.style\.[\w-]+\s*=\s*(['"`])[^'"`]*\1/g, ' ')
                .replace(/\bdataset\.\w+\s*[!=]?==?\s*(['"`])[^'"`]*\1/g, ' ')
                .replace(/\b(?:type|kind|eventKey|mode|status|direction)\s*(?::|[!=]==)\s*(['"`])[^'"`]*\1/g, ' ')
                .replace(/\bt\(\s*(['"`])[^'"`]*\1/g, ' ')
                .replace(/\bhtmlFor\s*=\s*(['"`])[^'"`]*\1/g, ' ')
                .replace(/setAttribute\(\s*'(?:id|for|aria-[\w-]+)'\s*,\s*(['"`])[^'"`]*\1\s*\)/g, ' ');
            const literals = [...classLine.matchAll(/'([^'\n]*)'|"([^"\n]*)"|`([^`\n]*)`/g)]
                .map((match) => (match[1] ?? match[2] ?? match[3]).replace(/\$\{[^}]*\}/g, ' '))
                .filter((piece) => /^[\w\s-]*$/.test(piece));
            const names = [...new Set(literals.flatMap((piece) => piece.split(/[^\w-]+/)).filter((token) => cssClasses.has(token) && !used.has(token)))];
            if (!names.length) continue;
            // A new element: createElement / makeX('tag', 'classes') / element('tag', 'classes') or a reviewed helper.
            const creator = line.match(/(?:\b(\w+)\s*=\s*)?\b(?:document\.createElement|make\w*|element)\(\s*'([a-z][\w-]*)'\s*,\s*(['"`])([^'"`]*)\3/);
            const helperCall = [...line.matchAll(/(?:\b(\w+)\s*=\s*)?\b(\w+)\(/g)].find((match) => PISI_ELEMENT_HELPERS[match[2]]);
            if (creator && names.every((name) => creator[4].split(/\s+/).includes(name))) {
                if (creator[1]) addToVar(creator[1], names, creator[2]);
                else {
                    for (const name of names) addTag(name, creator[2]);
                    groups.push(names.map((name) => `.${name}`));
                }
                continue;
            }
            if (helperCall) {
                const helper = PISI_ELEMENT_HELPERS[helperCall[2]];
                const all = [...names, ...(helper.classes || [])];
                if (helperCall[1]) addToVar(helperCall[1], all, helper.tag);
                else {
                    for (const name of all) helper.tag ? addTag(name, helper.tag) : unknownTag.add(name);
                    groups.push(all.map((name) => `.${name}`));
                }
                continue;
            }
            const owner = line.match(/\b(\w+)\.(?:className\s*=(?!=)|classList\.(?:add|toggle)\()/);
            if (owner && madeTags.has(owner[1]) && !/\.className\s*\+=/.test(line)) {
                addToVar(owner[1], names, madeTags.get(owner[1]));
                continue;
            }
            // `x.className = '…'` and a factory's `className: '…'` give an element exactly these classes: they meet each other only.
            if ((owner && /\.className\s*=(?!=)/.test(line)) || /\bclassName:\s*['"`]/.test(line)) {
                for (const name of names) unknownTag.add(name);
                groups.push(names.map((name) => `.${name}`));
                continue;
            }
            if (/querySelector|closest\??\.?\(|matches\??\.?\(|getElementsByClassName|classList\??\.(?:contains|remove)\(/.test(line) && !owner) {
                groups.push(names.map((name) => `.${name}`));
                continue;
            }
            // Any other use (an element made elsewhere, a helper's argument, a variable): the class may sit anywhere.
            for (const name of names) {
                dynamic.add(name);
                unknownTag.add(name);
            }
            groups.push(names.map((name) => `.${name}`));
        }
        for (const names of varGroups.values()) groups.push([...names]);
    }
    if (domDir) {
        for (const file of fs.readdirSync(domDir).filter((name) => name.endsWith('.json'))) {
            const data = JSON.parse(fs.readFileSync(path.join(domDir, file), 'utf8'));
            for (const surface of Object.values(data.surfaces || {})) {
                for (const key of Object.keys(surface.elements || {})) {
                    const last = key.split('>').pop().replace(/^\d+:/, '');
                    const match = last.match(/^([a-z][\w-]*)(?:#([^.]+))?((?:\.[^.]+)*)$/i);
                    if (!match) continue;
                    // The fingerprint's elements only add classes that meet (they never make a class "known").
                    const classes = (match[3] || '').split('.').filter(Boolean);
                    const names = classes.map((name) => `.${name}`);
                    if (match[2]) names.push(`#${match[2]}`);
                    groups.push(names);
                    if (match[2]) elements.push({ tag: match[1], id: match[2], classes: [] });
                }
            }
        }
    }
    // Classes no source file writes, and that no `prefix-${…}` template could build, match nothing.
    const code = [path.join(root, 'index.html'), path.join(root, 'preload.js')]
        .concat(
            files,
            walkFiles(path.join(root, 'main'), (name) => name.endsWith('.js')),
            walkFiles(path.join(root, 'shared'), (name) => name.endsWith('.mjs'))
        )
        .map((file) => fs.readFileSync(file, 'utf8'))
        .join('\n');
    const rendererCode = files.map((file) => fs.readFileSync(file, 'utf8')).join('\n');
    const prefixes = [...new Set([...rendererCode.matchAll(/([a-z][\w-]*-)\$\{/gi)].map((match) => match[1]))];
    const absent = [...cssClasses].filter((name) => !code.includes(name) && !prefixes.some((prefix) => name.startsWith(prefix))).map((name) => `.${name}`);
    const tagged = new Map();
    for (const [name, tags] of classTags) if (!unknownTag.has(name)) tagged.set(`.${name}`, tags);
    const knowledge = makePisiElementKnowledge({ elements, groups, dynamic, classTags: tagged, absent });
    // Only names written literally in index.html or the renderer source are "known": others may be built at run time.
    const literal = new Set();
    for (const element of elements) {
        if (element.id) literal.add(`#${element.id}`);
    }
    for (const group of groups) for (const name of group) if (name.startsWith('.')) literal.add(name);
    knowledge.known = new Set([...knowledge.known].filter((name) => literal.has(name)));
    return knowledge;
}

// The night surfaces of an appearance fingerprint (PISI_APPEARANCE_FINGERPRINT=<dir>, scripts/e2e-appearance-fingerprint.mjs),
// rebuilt in headless Chromium: `match(text)` gives the ids of the recorded elements a state-free selector matches.
export async function readPisiSurfaceDom(domDir, selectors, root = ROOT) {
    // Playwright: the mobile package's, or one on NODE_PATH (any Chromium build works).
    const require = createRequire(import.meta.url);
    let playwright;
    for (const from of [path.join(root, 'mobile', 'node_modules', 'playwright'), 'playwright']) {
        try {
            playwright = require(from);
            break;
        } catch {}
    }
    if (!playwright) throw new Error('css-move-check --dom needs Playwright: npm --prefix mobile ci');
    const { chromium } = playwright;
    const browser = await chromium.launch();
    const page = await browser.newPage();
    await page.route('**/*', (route) => route.abort());
    const matches = new Map(selectors.map((text) => [text, new Set()]));
    const unmatchable = new Set();
    const labels = new Map();
    for (const file of fs
        .readdirSync(domDir)
        .filter((name) => name.endsWith('.json'))
        .sort()) {
        const data = JSON.parse(fs.readFileSync(path.join(domDir, file), 'utf8'));
        for (const [name, surface] of Object.entries(data.surfaces || {})) {
            if (!name.endsWith('-night') || !surface.dom) continue;
            const clean = (html) => html.replace(/<script\b[\s\S]*?<\/script>/gi, '');
            const chain = surface.chain || [];
            const tags = chain.map((opening) => opening.match(/^<([a-z][\w-]*)/i)[1]);
            const html =
                chain.join('') +
                clean(surface.dom) +
                tags
                    .reverse()
                    .map((tag) => `</${tag}>`)
                    .join('');
            await page.setContent(surface.root === 'document' ? html : `<!doctype html>${html}`);
            const result = await page.evaluate(
                ({ root, list }) => {
                    const host = root === 'document' ? document.body : document.querySelector(root);
                    if (!host) return null;
                    const elements =
                        root === 'document' ? [document.documentElement, ...document.querySelectorAll('*')] : [host, ...host.querySelectorAll('*')];
                    const index = new Map(elements.map((element, position) => [element, position]));
                    const describe = (element) =>
                        element.tagName.toLowerCase() + (element.id ? '#' + element.id : '') + [...element.classList].map((name) => '.' + name).join('');
                    const hits = list.map((text) => {
                        try {
                            return [...document.querySelectorAll(text)].filter((element) => index.has(element)).map((element) => index.get(element));
                        } catch {
                            return null;
                        }
                    });
                    return { hits, labels: elements.map((element) => describe(element)) };
                },
                { root: surface.root, list: selectors }
            );
            if (!result) continue;
            result.labels.forEach((label, position) => labels.set(`${file}/${name}/${position}`, `${label} (${name})`));
            result.hits.forEach((hit, position) => {
                if (hit === null) unmatchable.add(selectors[position]);
                else for (const element of hit) matches.get(selectors[position]).add(`${file}/${name}/${element}`);
            });
        }
    }
    await browser.close();
    return {
        match: (text) => (unmatchable.has(text) || !matches.has(text) ? null : matches.get(text)),
        label: (id) => labels.get(id) || id
    };
}
