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
import { fileURLToPath } from 'node:url';
import postcss from 'postcss';
import { findPisiDeadDeclarations, makePisiElementKnowledge, makePisiToneVariableName, planPisiThemeFold, readPisiStylesheets } from './css-cascade-core.mjs';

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
        const madeTags = new Map();
        for (const match of text.matchAll(/(?:(?:const|let|var)\s+)?\b(\w+)\s*=\s*(?:document\.createElement|make\w*|element)\(\s*'([a-z][\w-]*)'\s*[,)]/g)) {
            if (madeTags.has(match[1]) && madeTags.get(match[1]) !== match[2]) madeTags.set(match[1], '');
            else madeTags.set(match[1], match[2]);
        }
        // Classes given to one element made here gather in one group (the variable's), with its tag.
        const varGroups = new Map();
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
            // Only literals that read like a class list (prose, paths and module names are skipped).
            const literals = [...line.matchAll(/'([^'\n]*)'|"([^"\n]*)"|`([^`\n]*)`/g)]
                .map((match) => (match[1] ?? match[2] ?? match[3]).replace(/\$\{[^}]*\}/g, ' '))
                .filter((piece) => /^[\w\s-]*$/.test(piece));
            const names = [...new Set(literals.flatMap((piece) => piece.split(/[^\w-]+/)).filter((token) => cssClasses.has(token) && !used.has(token)))];
            if (!names.length) continue;
            // An element helper: makeX('tag', 'classes') or element('tag', 'classes') makes one element with those classes.
            const helper = line.match(/\b(?:document\.createElement|make\w*|element)\(\s*'([a-z][\w-]*)'\s*,\s*(['"`])([^'"`]*)\2/);
            if (helper && names.every((name) => helper[3].split(/\s+/).includes(name))) {
                for (const name of names) addTag(name, helper[1]);
                groups.push(names.map((name) => `.${name}`));
                continue;
            }
            const owner = line.match(/\b(\w+)\.(?:className\s*=(?!=)|classList\.(?:add|toggle)\()/);
            const ownerTag = owner && /\.className\s*\+=/.test(line) === false ? madeTags.get(owner[1]) : '';
            if (ownerTag) {
                if (!varGroups.has(owner[1])) varGroups.set(owner[1], new Set());
                for (const name of names) {
                    addTag(name, ownerTag);
                    varGroups.get(owner[1]).add(`.${name}`);
                }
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
    } else {
        console.error('usage: node scripts/css-theme-cleanup.mjs dead|fold <file> [--apply]');
        process.exitCode = 2;
    }
}
