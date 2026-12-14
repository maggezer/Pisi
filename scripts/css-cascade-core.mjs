// A small model of Pisi's CSS cascade, used to check that moving rules between the global bundles changes no cascade result
// (scripts/css-move-check.mjs, styles/README.md "Moving rules"). Under Tezhip the skin is always on and the theme is light (day)
// or dark (night); selectors are read with that in mind. Answers are proofs over selector structure, never guesses: a pair that
// cannot be shown apart is listed. The appearance fingerprint (scripts/compare-appearance-fingerprint.mjs) then checks the result
// on the real app.
import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';

/** Classes the app puts on <body>: a selector starting with one of them may match body itself. */
export const PISI_BODY_CLASSES = Object.freeze([
    'pisi-light-theme',
    'pisi-bases-dialog-open',
    'pisi-calendar-is-dragging',
    'pisi-command-center-open',
    'pisi-portability-dialog-open',
    'pisi-project-merge-open',
    'pisi-sheet-column-resizing',
    'pisi-tutorial-open'
]);

const SIDES = ['top', 'right', 'bottom', 'left'];
const sides = (pattern) => SIDES.map((side) => pattern.replace('%', side));
const FONT_VARIANTS = [
    'font-variant-caps',
    'font-variant-numeric',
    'font-variant-ligatures',
    'font-variant-east-asian',
    'font-variant-alternates',
    'font-variant-position'
];
const MASK = ['mask-image', 'mask-size', 'mask-repeat', 'mask-position', 'mask-origin', 'mask-clip', 'mask-mode', 'mask-composite'];
const SHORTHANDS = {
    background: [
        'background-color',
        'background-image',
        'background-position-x',
        'background-position-y',
        'background-size',
        'background-repeat',
        'background-attachment',
        'background-origin',
        'background-clip'
    ],
    'background-position': ['background-position-x', 'background-position-y'],
    border: [...sides('border-%-width'), ...sides('border-%-style'), ...sides('border-%-color'), 'border-image'],
    'border-width': sides('border-%-width'),
    'border-style': sides('border-%-style'),
    'border-color': sides('border-%-color'),
    'border-radius': ['border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius'],
    margin: sides('margin-%'),
    padding: sides('padding-%'),
    'margin-inline': ['margin-left', 'margin-right'],
    'margin-block': ['margin-top', 'margin-bottom'],
    'padding-inline': ['padding-left', 'padding-right'],
    'padding-block': ['padding-top', 'padding-bottom'],
    inset: [...SIDES],
    outline: ['outline-width', 'outline-style', 'outline-color'],
    font: [
        'font-style',
        'font-weight',
        'font-stretch',
        'font-size',
        'line-height',
        'font-family',
        'font-kerning',
        'font-feature-settings',
        'font-size-adjust',
        'font-optical-sizing',
        ...FONT_VARIANTS
    ],
    'font-variant': FONT_VARIANTS,
    gap: ['row-gap', 'column-gap'],
    'place-items': ['align-items', 'justify-items'],
    'place-content': ['align-content', 'justify-content'],
    'place-self': ['align-self', 'justify-self'],
    'grid-column': ['grid-column-start', 'grid-column-end'],
    'grid-row': ['grid-row-start', 'grid-row-end'],
    'text-decoration': ['text-decoration-line', 'text-decoration-style', 'text-decoration-color', 'text-decoration-thickness'],
    overflow: ['overflow-x', 'overflow-y'],
    flex: ['flex-grow', 'flex-shrink', 'flex-basis'],
    'flex-flow': ['flex-direction', 'flex-wrap'],
    transition: ['transition-property', 'transition-duration', 'transition-timing-function', 'transition-delay', 'transition-behavior'],
    'list-style': ['list-style-type', 'list-style-position', 'list-style-image'],
    mask: MASK,
    '-webkit-mask': MASK
};
for (const side of SIDES) SHORTHANDS[`border-${side}`] = [`border-${side}-width`, `border-${side}-style`, `border-${side}-color`];
// Logical and prefixed names that are the same longhand in Pisi's left-to-right, horizontal writing mode.
const ALIASES = {
    'margin-inline-start': 'margin-left',
    'margin-inline-end': 'margin-right',
    'padding-inline-start': 'padding-left',
    'padding-inline-end': 'padding-right',
    'max-inline-size': 'max-width',
    '-webkit-user-select': 'user-select',
    '-webkit-backdrop-filter': 'backdrop-filter',
    '-webkit-mask-image': 'mask-image',
    '-webkit-mask-size': 'mask-size',
    '-webkit-mask-repeat': 'mask-repeat',
    '-webkit-mask-position': 'mask-position'
};

/** The longhands a declaration of `property` sets. Custom properties are their own longhand. */
export function getPisiCssLonghands(property) {
    const name = String(property).toLowerCase();
    if (name.startsWith('--')) return [property];
    if (SHORTHANDS[name]) return SHORTHANDS[name];
    return [ALIASES[name] || name];
}

export function comparePisiSpecificity(x, y) {
    for (let index = 0; index < 3; index += 1) if (x[index] !== y[index]) return x[index] - y[index];
    return 0;
}

function selectorSpecificity(selector) {
    const total = [0, 0, 0];
    for (const node of selector.nodes) {
        const part = simpleSpecificity(node);
        for (let index = 0; index < 3; index += 1) total[index] += part[index];
    }
    return total;
}

function simpleSpecificity(node) {
    if (node.type === 'id') return [1, 0, 0];
    if (node.type === 'class' || node.type === 'attribute') return [0, 1, 0];
    if (node.type === 'tag') return [0, 0, 1];
    if (node.type !== 'pseudo') return [0, 0, 0];
    const name = node.value.toLowerCase();
    if (name === ':where') return [0, 0, 0];
    if (name === ':is' || name === ':not' || name === ':has') {
        let best = [0, 0, 0];
        for (const inner of node.nodes) {
            const value = selectorSpecificity(inner);
            if (comparePisiSpecificity(value, best) > 0) best = value;
        }
        return best;
    }
    if (isPseudoElement(node)) return [0, 0, 1];
    return [0, 1, 0];
}

function isPseudoElement(node) {
    return node.type === 'pseudo' && (node.value.startsWith('::') || [':before', ':after'].includes(node.value.toLowerCase()));
}

function compoundsOf(selector) {
    const out = [];
    let current = { simples: [], pseudoElement: '', combinator: '' };
    for (const node of selector.nodes) {
        if (node.type === 'comment') continue;
        if (node.type === 'combinator') {
            out.push(current);
            current = { simples: [], pseudoElement: '', combinator: node.value.trim() || ' ' };
            continue;
        }
        const text = node.toString().trim();
        if (isPseudoElement(node)) current.pseudoElement += text;
        else current.simples.push(text);
    }
    out.push(current);
    return out;
}

/**
 * Reads a complex selector under Tezhip. `theme` is 'light', 'dark', 'any' or null (never matches). `rest` is the selector
 * below the root (and body) compounds; `root`/`body` mark a selector of the root or body element itself.
 */
function normalizeSelector(selector, bodyClasses) {
    const compounds = compoundsOf(selector);
    let theme = 'any';
    let index = 0;
    const setTheme = (value) => {
        if (theme !== 'any' && theme !== value) return false;
        theme = value;
        return true;
    };
    const first = compounds[0];
    if (first && first.simples.some((simple) => simple === 'html' || simple === ':root')) {
        for (const simple of first.simples) {
            if (simple === 'html' || simple === ':root') continue;
            const match = simple.match(/^\[data-pisi-(theme|skin)=['"]?([\w-]+)['"]?\]$/);
            if (!match) return { theme, rest: compounds, opaque: true };
            if (match[1] === 'skin' ? match[2] !== 'tezhip' : !setTheme(match[2])) return { theme: null };
        }
        if (compounds.length === 1) return { theme, rest: [], root: true, pseudoElement: first.pseudoElement };
        index = 1;
    }
    const bodyCompound = compounds[index];
    if (bodyCompound && bodyCompound.simples.includes('body') && (index === 0 || [' ', '>'].includes(bodyCompound.combinator))) {
        for (const simple of bodyCompound.simples) {
            if (simple === 'body') continue;
            if (simple === '.pisi-light-theme') {
                if (!setTheme('light')) return { theme: null };
                continue;
            }
            return { theme, rest: compounds.slice(index), opaque: true };
        }
        if (compounds.length === index + 1) return { theme, rest: [], body: true, pseudoElement: bodyCompound.pseudoElement };
        index += 1;
    }
    const rest = compounds.slice(index).map((compound, position) => (position === 0 ? { ...compound, combinator: '' } : compound));
    const lead = rest[0];
    const mayBeBody = Boolean(lead && lead.simples.some((simple) => simple.startsWith('.') && bodyClasses.has(simple.slice(1))));
    return { theme, rest, mayBeBody };
}

/**
 * Parses the stylesheets. `sources`: [{ file, css, layered }] in cascade order (the global bundles in import order, then the lazy
 * files; unlayered lazy CSS beats every layered rule). Returns the rule model the other functions take.
 */
export function readPisiStylesheets(sources, { bodyClasses = PISI_BODY_CLASSES } = {}) {
    const bodySet = new Set(bodyClasses);
    const rules = [];
    const roots = new Map();
    let order = 0;
    for (const source of sources) {
        const root = postcss.parse(source.css, { from: source.file });
        roots.set(source.file, root);
        root.walkRules((rule) => {
            if (rule.parent?.type === 'atrule' && /keyframes$/i.test(rule.parent.name)) return;
            const conditions = [];
            for (let parent = rule.parent; parent && parent.type !== 'root'; parent = parent.parent) {
                if (parent.type === 'atrule') conditions.push(`@${parent.name} ${parent.params}`);
            }
            const selectors = [];
            try {
                selectorParser((list) => {
                    list.each((selector) => {
                        selectors.push(selector);
                    });
                }).processSync(rule.selector);
            } catch {
                return;
            }
            order += 1;
            rules.push({
                file: source.file,
                layered: Boolean(source.layered),
                order,
                rule,
                line: rule.source?.start?.line || 0,
                conditions: conditions.join(' | '),
                selectors: selectors.map((selector) => ({
                    text: selector.toString().trim(),
                    specificity: selectorSpecificity(selector),
                    norm: normalizeSelector(selector, bodySet)
                })),
                declarations: rule.nodes
                    .filter((node) => node.type === 'decl')
                    .map((decl) => ({ decl, property: decl.prop, important: Boolean(decl.important), longhands: getPisiCssLonghands(decl.prop) }))
            });
        });
    }
    return { rules, roots };
}

/**
 * False only when the two selectors can never match the same element. Without `knowledge` only conflicting tags, ids or
 * pseudo-elements part them. `knowledge` (see makePisiElementKnowledge) adds what the app's markup tells: the tag of an id, and
 * which classes and ids ever sit on one element; a class or id it does not know may meet anything.
 */
export function pisiSelectorsMayMeet(a, b, knowledge = null) {
    if (a.opaque || b.opaque) return true;
    if (Boolean(a.root) !== Boolean(b.root) || Boolean(a.body) !== Boolean(b.body)) {
        // A root/body selector meets a descendant selector only when that one may be body.
        if (a.root || b.root) return false;
        return Boolean((a.body && b.mayBeBody) || (b.body && a.mayBeBody));
    }
    if (a.root || a.body) return (a.pseudoElement || '') === (b.pseudoElement || '');
    const subjectA = a.rest[a.rest.length - 1];
    const subjectB = b.rest[b.rest.length - 1];
    if ((subjectA.pseudoElement || '') !== (subjectB.pseudoElement || '')) return false;
    const partsA = compoundParts(subjectA);
    const partsB = compoundParts(subjectB);
    // A class no code or markup ever writes matches no element.
    if (knowledge?.absent && [...partsA.names, ...partsB.names].some((name) => knowledge.absent.has(name))) return false;
    const tagsA = possibleTags(partsA, knowledge);
    const tagsB = possibleTags(partsB, knowledge);
    if (tagsA && tagsB && ![...tagsA].some((tag) => tagsB.has(tag))) return false;
    if (partsA.id && partsB.id && partsA.id !== partsB.id) return false;
    if (!knowledge) return true;
    const namesA = partsA.names;
    const namesB = partsB.names;
    if (!namesA.length || !namesB.length) return true;
    if (namesA.some((name) => namesB.includes(name))) return true;
    for (const nameA of namesA) {
        for (const nameB of namesB) {
            if (!knowledge.known.has(nameA) || !knowledge.known.has(nameB)) continue;
            if (knowledge.dynamic.has(nameA) || knowledge.dynamic.has(nameB)) continue;
            if (!knowledge.together.has(pairKey(nameA, nameB))) return false;
        }
    }
    return true;
}

// The tags an element matching the compound can have, or null when any tag is possible.
function possibleTags(parts, knowledge) {
    if (parts.tag) return new Set([parts.tag]);
    if (!knowledge) return null;
    if (parts.id && knowledge.idTags.has(parts.id)) return new Set([knowledge.idTags.get(parts.id)]);
    let tags = null;
    for (const name of parts.names) {
        const known = knowledge.classTags?.get(name);
        if (!known) continue;
        tags = tags ? new Set([...tags].filter((tag) => known.has(tag))) : new Set(known);
    }
    return tags;
}

function compoundParts(compound) {
    let tag = '';
    let id = '';
    const names = [];
    for (const simple of compound.simples) {
        if (/^[a-z][\w-]*$/i.test(simple)) tag = simple.toLowerCase();
        else if (simple.startsWith('#')) {
            id = simple.slice(1);
            names.push(simple);
        } else if (/^\.[\w-]+$/.test(simple)) names.push(simple);
    }
    return { tag, id, names };
}

function pairKey(a, b) {
    return a < b ? `${a} ${b}` : `${b} ${a}`;
}

/**
 * What the markup says about elements, for pisiSelectorsMayMeet. `elements`: [{ tag, id, classes }] seen on real elements (the
 * fingerprint's DOM); `groups`: lists of class names written together in source (one class attribute, one className, one call);
 * `dynamic`: classes the code adds to elements it did not create with them (classList.add/toggle), which may meet anything;
 * `classTags`: Map '.class' -> Set of tags, only for classes whose every use shows the element's tag; `absent`: '.class' names
 * that no code or markup writes.
 * Names are '.class' and '#id'.
 * @param {{ elements?: any[], groups?: string[][], dynamic?: Iterable<string>, classTags?: Map<string, Set<string>>, absent?: Iterable<string> }} [facts]
 */
export function makePisiElementKnowledge({ elements = [], groups = [], dynamic = [], classTags = new Map(), absent = [] } = {}) {
    const known = new Set();
    const together = new Set();
    const idTags = new Map();
    const addGroup = (names) => {
        for (const name of names) known.add(name);
        for (let i = 0; i < names.length; i += 1) for (let j = i + 1; j < names.length; j += 1) together.add(pairKey(names[i], names[j]));
    };
    for (const element of elements) {
        const names = element.classes.map((name) => `.${name}`);
        if (element.id) {
            names.push(`#${element.id}`);
            if (element.tag) idTags.set(element.id, element.tag.toLowerCase());
        }
        addGroup(names);
    }
    for (const group of groups) addGroup(group);
    return {
        known,
        together,
        idTags,
        classTags,
        absent: new Set(absent),
        dynamic: new Set([...dynamic].map((name) => (name.startsWith('.') ? name : `.${name}`)))
    };
}

const CSS_WIDE = /^(inherit|initial|unset|revert|revert-layer)$/i;

// Pseudo-classes that follow the user or the element's state: a selector is matched without them, and they are kept as the
// states the rule needs. A :not() that names one is dropped whole (it may or may not hold).
const STATE_PSEUDOS = new Set([
    ':hover',
    ':focus',
    ':focus-visible',
    ':focus-within',
    ':active',
    ':visited',
    ':link',
    ':any-link',
    ':checked',
    ':indeterminate',
    ':disabled',
    ':enabled',
    ':read-only',
    ':read-write',
    ':placeholder-shown',
    ':invalid',
    ':valid',
    ':required',
    ':optional',
    ':target',
    ':open',
    ':popover-open',
    ':user-invalid',
    ':user-valid',
    ':autofill',
    ':-webkit-autofill',
    ':empty'
]);

/**
 * A selector as the DOM matcher reads it: `text` without state pseudo-classes and pseudo-elements, `states` (sorted) and
 * `pseudoElement`. `:empty` counts as a state: the text in an element changes as the user writes.
 */
export function stripPisiSelectorStates(text) {
    let result = { text: String(text), states: [], pseudoElement: '' };
    selectorParser((list) => {
        list.each((selector) => {
            const states = new Set();
            let pseudoElement = '';
            const compounds = [['']];
            for (const node of selector.nodes) {
                if (node.type === 'comment') continue;
                if (node.type === 'combinator') {
                    compounds.push([node.value.trim() ? ` ${node.value.trim()} ` : ' ']);
                    continue;
                }
                const piece = node.toString().trim();
                if (node.type === 'pseudo') {
                    const name = node.value.toLowerCase();
                    if (isPseudoElement(node)) {
                        pseudoElement += piece;
                        continue;
                    }
                    const inner = (piece.match(/:[\w-]+/g) || []).slice(1).map((value) => value.toLowerCase());
                    if (STATE_PSEUDOS.has(name) || ([':not', ':is', ':where'].includes(name) && inner.some((value) => STATE_PSEUDOS.has(value)))) {
                        states.add(STATE_PSEUDOS.has(name) ? name : piece);
                        continue;
                    }
                }
                compounds[compounds.length - 1].push(piece);
            }
            // A compound left empty by the removal matches any element.
            const out = compounds.map(([glue, ...parts]) => glue + (parts.length ? parts.join('') : '*')).join('');
            result = { text: out, states: [...states].sort(), pseudoElement };
        });
    }).processSync(String(text));
    return result;
}

// Shorthands whose single value sets every longhand alike.
const UNIFORM_SHORTHANDS = new Set(['border-color', 'border-width', 'border-style', 'margin', 'padding', 'inset', 'border-radius', 'gap', 'overflow']);
const BORDER_STYLES = new Set(['none', 'hidden', 'dotted', 'dashed', 'solid', 'double', 'groove', 'ridge', 'inset', 'outset']);
const BACKGROUND_WORDS =
    /^(none|repeat|repeat-x|repeat-y|no-repeat|space|round|scroll|fixed|local|border-box|padding-box|content-box|text|top|bottom|left|right|center|auto|cover|contain|\/|-?[\d.]+(px|%|em|rem)?)$/i;

function splitTopLevel(value) {
    const tokens = [];
    let depth = 0;
    let current = '';
    for (const char of String(value).trim()) {
        if (char === '(') depth += 1;
        if (char === ')') depth -= 1;
        if (/\s/.test(char) && depth === 0) {
            if (current) tokens.push(current);
            current = '';
        } else current += char;
    }
    if (current) tokens.push(current);
    return tokens;
}

/**
 * The value `longhand` takes from a declaration of `property: value`, or null when it cannot be read without the browser (a
 * var() whose role is unclear, several layers, a list of side values). Handles the longhand itself, a uniform shorthand with
 * one value, border and outline shorthands, and a background shorthand of one colour.
 */
export function getPisiLonghandValue(property, value, longhand) {
    const name = String(property).toLowerCase();
    const longhands = getPisiCssLonghands(name);
    if (!longhands.includes(longhand)) return null;
    if (longhands.length === 1) return String(value).trim();
    const tokens = splitTopLevel(value);
    if (CSS_WIDE.test(String(value).trim())) return String(value).trim();
    if (UNIFORM_SHORTHANDS.has(name)) return tokens.length === 1 ? tokens[0] : null;
    if (/^(border|border-(top|right|bottom|left)|outline)$/.test(name)) {
        if (longhand === 'border-image') return 'none';
        const widths = tokens.filter((token) => /^(-?[\d.]+[a-z%]*|thin|medium|thick)$/i.test(token));
        const styles = tokens.filter((token) => BORDER_STYLES.has(token.toLowerCase()));
        const colors = tokens.filter((token) => !widths.includes(token) && !styles.includes(token));
        if (widths.length > 1 || styles.length > 1 || colors.length > 1) return null;
        if (longhand.endsWith('-width')) return widths[0] || 'medium';
        if (longhand.endsWith('-style')) return styles[0] || 'none';
        if (longhand.endsWith('-color')) return colors[0] || 'currentcolor';
        return null;
    }
    if (name === 'background') {
        if (tokens.some((token) => token.includes(','))) return null;
        const colors = tokens.filter((token) => !BACKGROUND_WORDS.test(token) && !/^(url|[\w-]*gradient|image-set)\(/i.test(token));
        if (longhand === 'background-color') return colors.length === 1 ? colors[0] : colors.length === 0 ? 'transparent' : null;
        if (tokens.length === 1 && colors.length === 1) {
            const initial = { 'background-image': 'none', 'background-repeat': 'repeat', 'background-attachment': 'scroll' };
            return initial[longhand] || null;
        }
        return null;
    }
    return null;
}

// ---- Moving rules between bundles (styles/README.md "Moving rules") ----

function ruleIdentity(entry) {
    const declarations = entry.declarations.map(
        (item) => `${item.property}:${String(item.decl.value).replace(/\s+/g, ' ').trim()}${item.important ? '!' : ''}`
    );
    return `${entry.conditions}|${entry.rule.selector.replace(/\s+/g, ' ').trim()}|${declarations.join(';')}`;
}

// longhand -> the value the rule's last declaration of it gives (the declaration text when the value cannot be read alone).
function longhandValues(entry) {
    const values = new Map();
    for (const item of entry.declarations) {
        for (const longhand of item.longhands) {
            values.set(longhand, getPisiLonghandValue(item.property, item.decl.value, longhand) ?? `${item.property}: ${item.decl.value}`);
        }
    }
    return values;
}

/**
 * Compares the layered rules of two models that should hold the same rules in another order (rules moved between bundles or
 * sections). Rules are matched by their text (conditions, selector, declarations); `unmatched` lists the rules only one side has.
 * `changes` lists each pair of rules whose cascade order flipped while it could decide a value: equal specificity, a theme
 * both apply in, subjects that may meet (`knowledge`, see makePisiElementKnowledge) and a longhand both set to different values.
 */
export function findPisiOrderChanges(before, after, { knowledge = null } = {}) {
    const layered = (model) => model.rules.filter((entry) => entry.layered);
    const byIdentity = new Map();
    for (const entry of layered(before)) {
        const key = ruleIdentity(entry);
        if (!byIdentity.has(key)) byIdentity.set(key, []);
        byIdentity.get(key).push(entry);
    }
    const pairs = [];
    const unmatched = [];
    for (const entry of layered(after)) {
        const queue = byIdentity.get(ruleIdentity(entry));
        if (queue?.length) pairs.push({ before: queue.shift(), after: entry });
        else unmatched.push({ side: 'after', file: entry.file, line: entry.line, selector: entry.rule.selector });
    }
    for (const queue of byIdentity.values())
        for (const entry of queue) unmatched.push({ side: 'before', file: entry.file, line: entry.line, selector: entry.rule.selector });
    const values = new Map(pairs.map((pair) => [pair, longhandValues(pair.after)]));
    const changes = [];
    for (let i = 0; i < pairs.length; i += 1) {
        const x = pairs[i];
        for (let j = i + 1; j < pairs.length; j += 1) {
            const y = pairs[j];
            if (x.before.order < y.before.order === x.after.order < y.after.order) continue;
            const shared = [];
            const yValues = values.get(y);
            for (const [longhand, value] of values.get(x)) if (yValues.has(longhand) && yValues.get(longhand) !== value) shared.push(longhand);
            if (!shared.length) continue;
            for (const xs of x.after.selectors) {
                for (const ys of y.after.selectors) {
                    if (comparePisiSpecificity(xs.specificity, ys.specificity) !== 0) continue;
                    if (xs.norm.theme === null || ys.norm.theme === null) continue;
                    if (xs.norm.theme !== 'any' && ys.norm.theme !== 'any' && xs.norm.theme !== ys.norm.theme) continue;
                    if (!pisiSelectorsMayMeet(xs.norm, ys.norm, knowledge)) continue;
                    const [first, second] = x.before.order > y.before.order ? [x, y] : [y, x];
                    changes.push({
                        winner: { file: first.after.file, line: first.after.line, selector: first === x ? xs.text : ys.text },
                        loser: { file: second.after.file, line: second.after.line, selector: second === x ? xs.text : ys.text },
                        longhands: shared
                    });
                }
            }
        }
    }
    return { changes, unmatched, matched: pairs.length };
}
