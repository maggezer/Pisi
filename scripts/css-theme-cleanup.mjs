// TK3 (docs/theme-removal-plan.md): removes theme CSS that Tezhip no longer needs, one bundle at a time.
//
//   node scripts/css-theme-cleanup.mjs dead <file> [--apply]   declarations that never win under Tezhip (step 1)
//   node scripts/css-theme-cleanup.mjs fold <file> [--dom <dir>] [--apply]
//                                                              day-only (light) declarations folded into their base rule (step 2)
//
// fold needs to know which classes may sit on one element. It reads index.html and the renderer source (classes written
// together in one line; classes added with classList.add/toggle or className += may meet anything) and, with --dom, the
// elements an appearance fingerprint saw (PISI_APPEARANCE_FINGERPRINT=<dir>).
// <file> is a path or part of one (styles/90-themes.css). Without --apply it only reports. The proofs are in
// scripts/css-cascade-core.mjs; check the result with the appearance fingerprint (§3.3) and run `npm run format`.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';
import {
    findPisiDeadDeclarations,
    makePisiElementKnowledge,
    makePisiSkinGatedSelector,
    makePisiSplitSelector,
    comparePisiRulePrecedence,
    makePisiToneVariableName,
    planPisiThemeFold,
    planPisiThemeRegate,
    readPisiStylesheets,
    stripPisiSelectorStates
} from './css-cascade-core.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DAY_BLOCK = ":root[data-pisi-skin='tezhip'][data-pisi-theme='light']";
const NIGHT_BLOCK = ":root[data-pisi-skin='tezhip'][data-pisi-theme='dark']";
const TONES_NOTE = 'Day and night tones folded from the old light tuning (docs/theme-removal-plan.md TK3, step 2).';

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

// Element helpers in the renderer, read one by one (TK3 step 2): each makes one new element whose classes are the class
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

/** Element knowledge for the fold: see the header. */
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
    if (!playwright) throw new Error('regate needs Playwright: npm --prefix mobile ci');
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

function save(model, files, root) {
    for (const file of files) {
        const tree = model.roots.get(file);
        tree.walkAtRules((atRule) => {
            if (atRule.nodes && atRule.nodes.length === 0) atRule.remove();
        });
        fs.writeFileSync(path.join(root, file), tree.toString());
    }
}

function removeEmptyRules(rules) {
    for (const rule of rules) if (rule.parent && !rule.nodes.some((node) => node.type === 'decl')) rule.remove();
}

export function runDead(target, { apply = false, root = ROOT } = {}) {
    const model = readPisiStylesheets(listPisiStylesheets(root));
    const dead = findPisiDeadDeclarations(model, { target: (file) => file.includes(target) });
    if (apply && dead.length) {
        for (const { declaration } of dead) declaration.decl.remove();
        removeEmptyRules(new Set(dead.map(({ rule }) => rule.rule)));
        save(model, new Set(dead.map(({ rule }) => rule.file)), root);
    }
    return dead;
}

// The tones go at the end of Tezhip's own day and night variable sets, after a note.
function toneBlocks(model) {
    const themes = model.roots.get('styles/90-themes.css');
    const blocks = {};
    themes.walkRules((rule) => {
        if (rule.selector === DAY_BLOCK) blocks.day = rule;
        if (rule.selector === NIGHT_BLOCK) blocks.night = rule;
    });
    for (const block of [blocks.day, blocks.night]) {
        if (!block.nodes.some((node) => node.type === 'comment' && node.text === TONES_NOTE)) block.append(postcss.comment({ text: TONES_NOTE }));
    }
    return blocks;
}

export function runFold(target, { apply = false, root = ROOT, domDir = '' } = {}) {
    const all = [];
    let kept = [];
    for (let round = 1; round <= 20; round += 1) {
        const sources = listPisiStylesheets(root);
        const model = readPisiStylesheets(sources);
        const knowledge = readPisiElementKnowledge(sources, { root, domDir });
        const plan = planPisiThemeFold(model, { target: (file) => file.includes(target), knowledge });
        kept = plan.kept;
        if (!apply || !plan.folds.length) {
            if (!apply) all.push(...plan.folds);
            break;
        }
        all.push(...plan.folds);
        const touched = new Set(['styles/90-themes.css']);
        const taken = new Set(model.rules.flatMap((rule) => rule.declarations.map((item) => item.property)).filter((name) => name.startsWith('--')));
        const tones = toneBlocks(model);
        // Bases: the base declaration takes the day value or a day/night variable, in place (one per declaration).
        const byBase = new Map();
        for (const fold of plan.folds) if (fold.kind !== 'same' && !byBase.has(fold.base.declaration)) byBase.set(fold.base.declaration, fold);
        for (const fold of byBase.values()) {
            touched.add(fold.base.rule.file);
            let value = fold.day;
            if (fold.kind === 'variable') {
                const name = makePisiToneVariableName(fold.base.rule.selectors[0].text, fold.base.declaration.property, taken);
                tones.day.append(postcss.decl({ prop: name, value: fold.day }));
                tones.night.append(postcss.decl({ prop: name, value: fold.night }));
                value = `var(${name})`;
            }
            fold.base.declaration.decl.value = value;
        }
        // Light rules: the folded declarations go.
        const lightRules = new Set();
        for (const fold of plan.folds) {
            touched.add(fold.light.rule.file);
            lightRules.add(fold.light.rule.rule);
            if (fold.light.declaration.decl.parent) fold.light.declaration.decl.remove();
        }
        removeEmptyRules(lightRules);
        save(model, touched, root);
    }
    return { folds: all, kept };
}

// Top-level selectors in styles/: check:architecture allows each once.
// The day value of a declaration value: a tone (`var(--pisi-tone-…)`, with or without a fallback) reads its day value.
function dayValue(model, value) {
    const tone = String(value)
        .trim()
        .match(/^var\((--pisi-tone-[\w-]+)(?:,.*)?\)$/);
    if (!tone) return String(value).trim();
    for (const rule of model.rules) {
        if (!rule.selectors.some((selector) => selector.norm.root && selector.norm.theme === 'light')) continue;
        const found = rule.declarations.find((declaration) => declaration.property === tone[1]);
        if (found) return found.decl.value.trim();
    }
    return String(value).trim();
}

// --pisi-tone-day-<value>, unique within `taken`.
function makePisiDayToneName(slug, taken) {
    let name = `--pisi-tone-day-${slug}`;
    for (let index = 2; taken.has(name); index += 1) name = `--pisi-tone-day-${slug}-${index}`;
    taken.add(name);
    return name;
}

// Two selector lists that name different subjects and never met on a recorded element (states left out).
function apartOnPage(dom, left, right) {
    const subject = (text) =>
        (
            stripPisiSelectorStates(text)
                .text.split(/\s*[\s>+~]\s*/)
                .pop() || ''
        ).match(/[.#][\w-]+/g) || [];
    for (const a of left)
        for (const b of right) {
            const names = subject(b);
            if (subject(a).some((name) => names.includes(name))) return false;
            const one = dom.match(stripPisiSelectorStates(a).text);
            const two = dom.match(stripPisiSelectorStates(b).text);
            if (!one || !two || [...one].some((element) => two.has(element))) return false;
            if (!subject(a).length || !names.length) return false;
        }
    return true;
}

/**
 * The rules a regated light rule becomes, all at its place: light groups (the declarations that stay), skin groups (the
 * declarations that move, by night value) and splits (`X:where(rival)`, in the rivals' cascade order; see planPisiThemeRegate).
 */
function regateGroups(item) {
    const declarations = item.rule.declarations;
    const light = new Map();
    const skin = new Map();
    for (const entry of item.selectors) {
        if (entry.kept.length) {
            const key = entry.kept.map((declaration) => declarations.indexOf(declaration)).join(',');
            if (!light.has(key)) light.set(key, { selectors: [], declarations: entry.kept });
            light.get(key).selectors.push(entry.selector.text);
        }
        if (entry.moved.length) {
            const key = entry.moved
                .map((moved) => `${declarations.indexOf(moved.declaration.parent ?? moved.declaration)}:${moved.declaration.property}=${moved.night ?? ''}`)
                .join('\u0000');
            if (!skin.has(key)) skin.set(key, { selectors: [], moved: entry.moved });
            skin.get(key).selectors.push(makePisiSkinGatedSelector(entry.selector.text));
        }
    }
    const splits = [];
    for (const entry of item.selectors)
        for (const moved of entry.moved)
            for (const split of moved.splits || [])
                splits.push({ moved, split, text: makePisiSplitSelector(makePisiSkinGatedSelector(entry.selector.text), split.selector.text) });
    splits.sort((x, y) => comparePisiRulePrecedence(x.split.rule, x.split.selector, y.split.rule, y.split.selector));
    // A rival with the same selector text as a higher one never wins where the higher one writes the declaration.
    const highest = new Map();
    for (const one of splits)
        highest.set(
            `${one.text}\u0000${one.moved.declaration.property}\u0000${item.rule.declarations.indexOf(one.moved.declaration.parent ?? one.moved.declaration)}`,
            one
        );
    const split = [];
    for (const one of splits) {
        if (
            highest.get(
                `${one.text}\u0000${one.moved.declaration.property}\u0000${item.rule.declarations.indexOf(one.moved.declaration.parent ?? one.moved.declaration)}`
            ) !== one
        )
            continue;
        const moved = { declaration: one.moved.declaration, day: one.moved.day, night: one.split.night, fallback: one.split.fallback };
        const at = split.findIndex((group) => group.selectors[0] === one.text);
        // A selector list is written once: the earlier rule with it takes the declaration when no split after it writes that one.
        const later = at < 0 ? [] : split.slice(at + 1);
        if (at >= 0 && !later.some((group) => group.moved.some((other) => other.declaration === moved.declaration))) split[at].moved.push(moved);
        else split.push({ selectors: [one.text], moved: [moved] });
    }
    return { light: [...light.values()], skin: [...skin.values()], split };
}

/** TK3 step 2 in place (planPisiThemeRegate): light rules become skin rules with day/night tones. */
export async function runRegate(target, { apply = false, root = ROOT, domDir = '', facts = PISI_REGATE_FACTS } = {}) {
    const sources = listPisiStylesheets(root);
    const model = readPisiStylesheets(sources);
    const wanted = new Set();
    for (const rule of model.rules) {
        if (!rule.layered) continue;
        for (const selector of rule.selectors) {
            wanted.add(stripPisiSelectorStates(selector.text).text);
            wanted.add(stripPisiSelectorStates(makePisiSkinGatedSelector(selector.text)).text);
        }
    }
    const dom = await readPisiSurfaceDom(domDir, [...wanted], root);
    const plan = planPisiThemeRegate(model, { target: (file) => file.includes(target), dom, facts });
    const norm = (text) =>
        text
            .replace(/\/\*[\s\S]*?\*\//g, '')
            .trim()
            .replace(/\s+/g, ' ')
            .replace(/\s*,\s*/g, ', ');
    // The architecture check forbids a selector list written twice in styles/.
    const preludes = new Map();
    for (const rule of model.rules) if (rule.file.startsWith('styles/') && rule.rule.parent?.type === 'root') preludes.set(norm(rule.rule.selector), rule.rule);
    const fresh = new Set();
    const done = [];
    for (const item of plan.rules) {
        const groups = regateGroups(item);
        const original = item.rule.rule;
        let next = original.next();
        while (next && next.type === 'comment') next = next.next();
        let clash = '';
        let merge = null;
        const created = [];
        const check = (selectors, mergeable) => {
            const text = norm(selectors.join(','));
            const owner = preludes.get(text);
            if (created.includes(text) || fresh.has(text)) clash ||= `selector list twice: ${text}`;
            created.push(text);
            if (!owner || owner === original) return null;
            if (mergeable && owner.parent === original.parent && owner.parent.index(owner) > owner.parent.index(original)) return owner;
            clash ||= `selector list already in styles/: ${text}`;
            return null;
        };
        for (const group of groups.light) check(group.selectors, false);
        for (const group of groups.skin) {
            const owner = check(group.selectors, true);
            if (owner) {
                const longhands = new Set(group.moved.flatMap((moved) => moved.declaration.longhands));
                const written = model.rules.find((rule) => rule.rule === owner);
                if (merge || written.declarations.some((declaration) => declaration.longhands.some((longhand) => longhands.has(longhand))))
                    clash ||= `cannot merge into ${norm(owner.selector)}`;
                // The declarations move down to the owner: every rule they pass that writes them must reach other elements.
                const between = model.rules.filter(
                    (rule) =>
                        rule.rule.parent === original.parent &&
                        original.parent.index(rule.rule) > original.parent.index(original) &&
                        original.parent.index(rule.rule) < original.parent.index(owner)
                );
                for (const rule of between) {
                    const crossed = rule.declarations.filter((declaration) => declaration.longhands.some((longhand) => longhands.has(longhand)));
                    if (!crossed.length) continue;
                    // A rule split from the same light rule writes the same day value: by day the order does not matter, and
                    // each night value is the one the night showed on its elements (the state check reads the rest).
                    const sameDay = crossed.every((declaration) =>
                        group.moved.some(
                            (moved) => moved.declaration.property === declaration.property && dayValue(model, declaration.decl.value) === moved.day.trim()
                        )
                    );
                    if (
                        !sameDay &&
                        !apartOnPage(
                            dom,
                            rule.selectors.map((selector) => selector.text),
                            group.selectors
                        )
                    )
                        clash ||= `cannot pass ${rule.file}:${rule.line} to merge`;
                }
                merge = { group, owner };
            }
        }
        for (const group of groups.split) check(group.selectors, false);
        if (clash) {
            for (const entry of item.selectors)
                for (const moved of entry.moved) plan.kept.push({ rule: item.rule, selector: entry.selector, declaration: moved.declaration, reason: clash });
            continue;
        }
        for (const text of created) fresh.add(text);
        done.push({ ...item, groups, merge, next });
    }
    if (apply && done.length) {
        const names = new Set(model.rules.flatMap((rule) => rule.declarations.map((item) => item.property)).filter((name) => name.startsWith('--')));
        const byPair = new Map();
        const tones = toneBlocks(model);
        const touched = new Set(['styles/90-themes.css']);
        const toneFor = (rule, moved) => {
            const night = moved.night === null || moved.fallback ? 'initial' : moved.night;
            if (moved.night !== null && moved.night.trim().toLowerCase() === moved.day.trim().toLowerCase()) return moved.day;
            const key = `${moved.day.trim()}\u0000${night.trim()}`;
            if (!byPair.has(key)) {
                // A day-only tone is named after its day value (--pisi-tone-day-border), the others after their first rule.
                const plain =
                    night === 'initial' && (moved.day.trim().match(/^var\(--pisi-theme-([\w-]+)\)$/) || moved.day.trim().match(/^#([0-9a-f]{3,8})$/i));
                const subject = rule.selectors[0].text.replace(/^html\[[^\]]*\]\s*(body\s*)?/, '') || 'body';
                const existing = plain && `--pisi-tone-day-${plain[1].toLowerCase()}`;
                const reuse = existing && tones.day.nodes.find((decl) => decl.type === 'decl' && decl.prop === existing)?.value?.trim() === moved.day.trim();
                if (reuse) {
                    byPair.set(key, existing);
                    return moved.fallback ? `var(${existing}, ${moved.night})` : `var(${existing})`;
                }
                const name = plain ? makePisiDayToneName(plain[1].toLowerCase(), names) : makePisiToneVariableName(subject, moved.declaration.property, names);
                tones.day.append(postcss.decl({ prop: name, value: moved.day }));
                tones.night.append(postcss.decl({ prop: name, value: night }));
                byPair.set(key, name);
            }
            return moved.fallback ? `var(${byPair.get(key)}, ${moved.night})` : `var(${byPair.get(key)})`;
        };
        for (const item of done) {
            touched.add(item.rule.file);
            const original = item.rule.rule;
            const order = new Map(item.rule.declarations.map((declaration, index) => [declaration, index]));
            const rank = (declaration) =>
                declaration.parent ? order.get(declaration.parent) + declaration.parent.longhands.indexOf(declaration.property) / 100 : order.get(declaration);
            const declare = (moved) =>
                postcss.decl({ prop: moved.declaration.decl.prop, value: toneFor(item.rule, moved), raws: { before: '\n    ', between: ': ' } });
            const make = (selectors, list) => {
                const rule = postcss.rule({ selector: selectors.join(',\n'), raws: { before: '\n\n', between: ' ', after: '\n', semicolon: true } });
                for (const entry of [...list].sort((x, y) => rank(x.declaration) - rank(y.declaration)))
                    rule.append(
                        entry.decl || postcss.decl({ prop: entry.declaration.decl.prop, value: entry.value, raws: { before: '\n    ', between: ': ' } })
                    );
                return rule;
            };
            const built = [];
            for (const group of item.groups.light)
                built.push(
                    make(
                        group.selectors,
                        group.declarations.map((declaration) => ({ declaration, value: declaration.decl.value }))
                    )
                );
            for (const group of item.groups.skin) {
                if (item.merge?.group === group) {
                    for (const moved of group.moved) item.merge.owner.append(declare(moved));
                    continue;
                }
                built.push(
                    make(
                        group.selectors,
                        group.moved.map((moved) => ({ declaration: moved.declaration, decl: declare(moved) }))
                    )
                );
            }
            const splits = item.groups.split.map((group) =>
                make(
                    group.selectors,
                    group.moved.map((moved) => ({ declaration: moved.declaration, decl: declare(moved) }))
                )
            );
            let anchor = original;
            if (built.length) built[0].raws.before = original.raws.before;
            for (const rule of built) {
                anchor.after(rule);
                anchor = rule;
            }
            if (item.merge) anchor = item.merge.owner;
            for (const rule of splits) {
                anchor.after(rule);
                anchor = rule;
            }
            original.remove();
        }
        save(model, touched, root);
    }
    return { rules: done, kept: plan.kept };
}

// Rivals dismissed after reading the code (planPisiThemeRegate `facts`): the two never sit on one element.
export const PISI_REGATE_FACTS = [
    {
        light: "html[data-pisi-theme='light'] .center-tab.active",
        rival: '.right-panel-tab.active',
        why: 'center tabs (renderer/shell tab bar) and right panel tabs (index.html #right-panel-tabs) are different buttons'
    }
];

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const [mode, target = ''] = process.argv.slice(2);
    const apply = process.argv.includes('--apply');
    if (mode === 'dead') {
        const dead = runDead(target, { apply });
        for (const { rule, declaration } of dead) console.log(`${rule.file}:${rule.line} ${declaration.decl.toString()}`);
        console.log(`${dead.length} dead declaration(s)${apply ? ' removed' : ''}.`);
    } else if (mode === 'fold') {
        const domIndex = process.argv.indexOf('--dom');
        const { folds, kept } = runFold(target, { apply, domDir: domIndex > 0 ? process.argv[domIndex + 1] : '' });
        const counts = {};
        for (const fold of folds) counts[fold.kind] = (counts[fold.kind] || 0) + 1;
        for (const item of kept)
            console.log(`kept ${item.rule.file}:${item.rule.line} ${item.selector.text} { ${item.declaration.decl.toString()} } (${item.reason})`);
        console.log(`${folds.length} fold(s)${apply ? ' applied' : ''} ${JSON.stringify(counts)}, ${kept.length} kept.`);
    } else if (mode === 'regate') {
        const domIndex = process.argv.indexOf('--dom');
        const { rules, kept } = await runRegate(target, { apply, domDir: domIndex > 0 ? process.argv[domIndex + 1] : '' });
        for (const item of kept)
            console.log(`kept ${item.rule.file}:${item.rule.line} ${item.selector.text} { ${item.declaration.decl.toString()} } (${item.reason})`);
        const moved = rules.reduce((sum, item) => sum + item.selectors.reduce((count, entry) => count + entry.moved.length, 0), 0);
        const splits = rules.reduce((sum, item) => sum + item.groups.split.length, 0);
        console.log(
            `${moved} selector declaration(s) in ${rules.length} rule(s) ${apply ? 'regated' : 'can regate'} (${splits} split rule(s)), ${kept.length} kept.`
        );
    } else {
        console.error('usage: node scripts/css-theme-cleanup.mjs dead|fold|regate <file> [--dom <dir>] [--apply]');
        process.exitCode = 2;
    }
}
