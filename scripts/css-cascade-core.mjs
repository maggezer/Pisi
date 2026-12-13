// A small model of Pisi's CSS cascade for docs/theme-removal-plan.md TK3. Under Tezhip the skin is always on and the theme is light
// (day) or dark (night); this module reads every stylesheet with that in mind and answers two questions:
//   1. dead declarations: which ones can never win on any element (`findPisiDeadDeclarations`);
//   2. folding: which day-only (light) declarations can move into their theme-free base rule as a day/night variable without
//      changing a computed value (`planPisiThemeFold`).
// Both answers are proofs over selector structure, never guesses: what cannot be shown stays. The appearance fingerprint
// (scripts/compare-appearance-fingerprint.mjs) then checks the result on the real app.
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

const THEMES = ['light', 'dark'];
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

function sameCompounds(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
}

/** True when every element `inner` matches is also matched by `outer` (both normalized). */
function selectorWithin(inner, outer) {
    if (inner.opaque || outer.opaque) return Boolean(inner.opaque && outer.opaque && sameCompounds(inner.rest, outer.rest));
    if (Boolean(inner.root) !== Boolean(outer.root) || Boolean(inner.body) !== Boolean(outer.body)) return false;
    if (inner.root || inner.body) return (inner.pseudoElement || '') === (outer.pseudoElement || '');
    if (inner.rest.length !== outer.rest.length) return false;
    for (let index = 0; index < inner.rest.length; index += 1) {
        const a = inner.rest[index];
        const b = outer.rest[index];
        if (a.combinator !== b.combinator || a.pseudoElement !== b.pseudoElement) return false;
        const simples = new Set(a.simples);
        if (!b.simples.every((simple) => simples.has(simple))) return false;
    }
    // `html X` may match body when X names a body class; `html body X` never does.
    return !(inner.mayBeBody && !outer.mayBeBody);
}

function sameSubject(a, b) {
    return selectorWithin(a, b) && selectorWithin(b, a);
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

function appliesIn(norm, theme) {
    return norm.theme === 'any' || norm.theme === theme;
}

/** Cascade order of two normal declarations: > 0 when `a` wins over `b`, 0 when it cannot be told (two lazy files). */
/** Cascade order of two (rule, selector) pairs of the model: positive when the first wins. */
export function comparePisiRulePrecedence(a, aSelector, b, bSelector) {
    return precedence(a, aSelector, b, bSelector);
}

function precedence(a, aSelector, b, bSelector) {
    if (a.layered !== b.layered) return a.layered ? -1 : 1;
    const bySpecificity = comparePisiSpecificity(aSelector.specificity, bSelector.specificity);
    if (bySpecificity !== 0) return bySpecificity;
    if (a.layered || a.file === b.file) return a.order - b.order;
    return 0;
}

function lastDeclaring(rule, longhand) {
    const found = rule.declarations.filter((declaration) => declaration.longhands.includes(longhand));
    return found[found.length - 1] || null;
}

// A rival may beat `rule`'s declaration: lazy CSS only counts inside its own file, because it is loaded on demand.
function mayCount(rival, rule) {
    if (rival === rule) return false;
    if (rival.conditions && rival.conditions !== rule.conditions) return false;
    return rival.layered || rival.file === rule.file;
}

/** The declaration that always beats `declaration` (of `rule`, for `selector`) on `longhand` in `theme`, or null. */
function findBeater(model, rule, selector, declaration, longhand, theme) {
    for (const rival of model.rules) {
        if (!mayCount(rival, rule)) continue;
        const rivalDeclaration = lastDeclaring(rival, longhand);
        if (!rivalDeclaration || rivalDeclaration.important !== declaration.important || declaration.important) continue;
        for (const rivalSelector of rival.selectors) {
            if (rivalSelector.norm.theme === null || !appliesIn(rivalSelector.norm, theme)) continue;
            if (!selectorWithin(selector.norm, rivalSelector.norm)) continue;
            if (precedence(rival, rivalSelector, rule, selector) <= 0) continue;
            return { rival, rivalSelector, rivalDeclaration };
        }
    }
    return null;
}

/** Whether `declaration` loses on every longhand, for `selector`, in each of `themes`. */
function losesEverywhere(model, rule, selector, declaration, themes) {
    if (selector.norm.theme === null) return true;
    for (const theme of themes) {
        if (!appliesIn(selector.norm, theme)) continue;
        for (const longhand of declaration.longhands) {
            if (!findBeater(model, rule, selector, declaration, longhand, theme)) return false;
        }
    }
    return true;
}

/**
 * Declarations in files matching `target` that never win under Tezhip, in either theme.
 * @param {any} model
 * @param {{ target?: (file: string) => boolean }} [options]
 */
export function findPisiDeadDeclarations(model, { target = () => true } = {}) {
    const dead = [];
    for (const rule of model.rules) {
        if (!target(rule.file)) continue;
        for (const declaration of rule.declarations) {
            if (rule.selectors.every((selector) => losesEverywhere(model, rule, selector, declaration, THEMES))) dead.push({ rule, declaration });
        }
    }
    return dead;
}

const CSS_WIDE = /^(inherit|initial|unset|revert|revert-layer)$/i;
const normalizeValue = (value) => String(value).trim().replace(/\s+/g, ' ').toLowerCase();

function varNames(value) {
    return [...String(value).matchAll(/var\(\s*(--[\w-]+)/g)].map((match) => match[1]);
}

// Custom properties some rule sets below the root: a value that reads one of them cannot move to a root variable.
function localVariables(model) {
    const names = new Set();
    for (const rule of model.rules) {
        if (rule.selectors.every((selector) => selector.norm.root)) continue;
        for (const declaration of rule.declarations) if (declaration.property.startsWith('--')) names.add(declaration.property);
    }
    return names;
}

/**
 * Plans step 2 of TK3 for the day-only (light) declarations in files matching `target`. A light declaration folds into its base:
 * the theme-free rule with the same subject and the same property. The base keeps its place in the cascade, so the night is unchanged;
 * the day is unchanged when no other day rule that may meet the subject sits between the base and the light rule. Each fold is:
 *   - 'same':  the base already writes the day value; the light declaration goes;
 *   - 'night-dead': the base never wins at night for that subject; it takes the day value;
 *   - 'variable': the base reads a day/night variable.
 * Returns { folds, kept } where kept lists the light declarations that stay, with the reason.
 * @param {any} model
 * @param {{ target?: (file: string) => boolean, knowledge?: any }} [options]
 */
export function planPisiThemeFold(model, { target = () => true, knowledge = null } = {}) {
    const locals = localVariables(model);
    const folds = [];
    const kept = [];
    for (const rule of model.rules) {
        if (!target(rule.file) || !rule.layered) continue;
        for (const declaration of rule.declarations) {
            for (const selector of rule.selectors) {
                // Root rules are the day and night variable sets themselves: they stay.
                if (selector.norm.theme !== 'light' || selector.norm.opaque || selector.norm.root) continue;
                const reason = foldOne(model, locals, knowledge, rule, selector, declaration, folds);
                if (reason) kept.push({ rule, selector, declaration, reason });
            }
        }
    }
    return settleSelectorLists(folds, kept);
}

// A rule is edited in place, never split (the bundles keep one rule per selector): a light rule's declaration folds only when
// every selector of its list folds it, and a base with a selector list only when all its selectors fold the same way.
function settleSelectorLists(folds, kept) {
    let current = folds;
    for (;;) {
        const drop = new Set();
        const byLight = new Map();
        const byBase = new Map();
        for (const fold of current) {
            const lightKey = fold.light.declaration;
            if (!byLight.has(lightKey)) byLight.set(lightKey, []);
            byLight.get(lightKey).push(fold);
            if (fold.base) {
                if (!byBase.has(fold.base.declaration)) byBase.set(fold.base.declaration, []);
                byBase.get(fold.base.declaration).push(fold);
            }
        }
        for (const group of byLight.values()) {
            const rule = group[0].light.rule;
            if (new Set(group.map((fold) => fold.light.selector)).size < rule.selectors.length) for (const fold of group) drop.add(fold);
        }
        for (const group of byBase.values()) {
            const rule = group[0].base.rule;
            if (rule.selectors.length === 1) continue;
            const covered = new Set(group.map((fold) => fold.base.selector)).size === rule.selectors.length;
            const alike = group.every((fold) => fold.kind === group[0].kind && normalizeValue(fold.day) === normalizeValue(group[0].day));
            if (!covered || !alike) for (const fold of group) drop.add(fold);
        }
        if (!drop.size) return { folds: current, kept };
        for (const fold of drop) kept.push({ ...fold.light, reason: 'selector list' });
        current = current.filter((fold) => !drop.has(fold));
    }
}

function foldOne(model, locals, knowledge, rule, selector, declaration, folds) {
    if (declaration.important) return 'important';
    if (rule.selectors.length > 1 && rule.selectors.some((other) => other.norm.theme !== 'light')) return 'mixed selector list';
    const reason = foldIntoBase(model, locals, knowledge, rule, selector, declaration, folds);
    if (!reason) return '';
    return unthemeOne(model, knowledge, rule, selector, declaration, folds) ? '' : reason;
}

function foldIntoBase(model, locals, knowledge, rule, selector, declaration, folds) {
    let base = null;
    for (const candidate of model.rules) {
        if (candidate === rule || !candidate.layered || candidate.conditions !== rule.conditions) continue;
        const candidateDeclaration = candidate.declarations.filter((item) => item.property === declaration.property).pop();
        if (!candidateDeclaration || candidateDeclaration.important) continue;
        for (const candidateSelector of candidate.selectors) {
            if (candidateSelector.norm.theme !== 'any' || candidateSelector.norm.opaque) continue;
            if (!sameSubject(candidateSelector.norm, selector.norm)) continue;
            if (precedence(candidate, candidateSelector, rule, selector) >= 0) continue;
            if (!base || precedence(candidate, candidateSelector, base.rule, base.selector) > 0) {
                base = { rule: candidate, selector: candidateSelector, declaration: candidateDeclaration };
            }
        }
    }
    if (!base) return 'no base rule';
    // A later declaration of the same longhand in the base rule would hide the folded one.
    for (const longhand of declaration.longhands) {
        if (lastDeclaring(base.rule, longhand) !== base.declaration) return 'base rule writes it again';
    }
    // Day: any rule that may meet the subject, writes one of the longhands and sits between the base and the light rule
    // would now win where the light rule won before.
    const rivals = [];
    for (const rival of model.rules) {
        // A rival inside @media or @supports counts too: it may apply.
        if (rival === rule || rival === base.rule || !rival.layered) continue;
        if (!declaration.longhands.some((longhand) => lastDeclaring(rival, longhand))) continue;
        for (const rivalSelector of rival.selectors) {
            if (rivalSelector.norm.theme === null || !appliesIn(rivalSelector.norm, 'light')) continue;
            if (!pisiSelectorsMayMeet(rivalSelector.norm, selector.norm, knowledge)) continue;
            if (precedence(rival, rivalSelector, base.rule, base.selector) > 0 && precedence(rival, rivalSelector, rule, selector) < 0) {
                rivals.push(`${rival.file}:${rival.line} ${rivalSelector.text}`);
            }
        }
    }
    if (rivals.length) return `day rival ${rivals[0]}${rivals.length > 1 ? ` (+${rivals.length - 1} more)` : ''}`;
    const day = declaration.decl.value;
    const night = base.declaration.decl.value;
    let kind = 'variable';
    if (normalizeValue(day) === normalizeValue(night)) kind = 'same';
    else if (losesEverywhere(model, base.rule, base.selector, base.declaration, ['dark'])) kind = 'night-dead';
    if (kind === 'variable') {
        if (CSS_WIDE.test(day.trim()) || CSS_WIDE.test(night.trim())) return 'CSS-wide keyword';
        if ([...varNames(day), ...varNames(night)].some((name) => locals.has(name))) return 'reads a local variable';
    }
    folds.push({ kind, light: { rule, selector, declaration }, base, day, night });
    return '';
}

function subjectText(norm) {
    if (norm.root || norm.opaque || norm.mayBeBody) return '';
    if (norm.body) return `body${norm.pseudoElement || ''}`;
    return norm.rest
        .map((compound, index) => {
            const glue = index === 0 ? '' : compound.combinator === ' ' ? ' ' : ` ${compound.combinator} `;
            return glue + compound.simples.join('') + compound.pseudoElement;
        })
        .join('');
}

function specificityOf(text) {
    let value = [0, 0, 0];
    selectorParser((list) => {
        list.each((selector) => {
            value = selectorSpecificity(selector);
        });
    }).processSync(text);
    return value;
}

/**
 * The other fold, for a light declaration with no usable base: the same declaration in a theme-free rule right after the light
 * rule (`X` instead of `html[data-pisi-theme='light'] body X`). The day is unchanged when no day rule that may meet the subject sits
 * between the new and the old specificity; the night is unchanged when the new rule never wins there.
 */
function unthemeOne(model, knowledge, rule, selector, declaration, folds) {
    const text = subjectText(selector.norm);
    if (!text) return false;
    const unthemed = {
        file: rule.file,
        layered: rule.layered,
        order: rule.order + 0.5,
        conditions: rule.conditions,
        declarations: [declaration],
        selectors: []
    };
    const unthemedSelector = { text, specificity: specificityOf(text), norm: { ...selector.norm, theme: 'any' } };
    unthemed.selectors.push(unthemedSelector);
    for (const rival of model.rules) {
        if (rival === rule || !rival.layered) continue;
        if (!declaration.longhands.some((longhand) => lastDeclaring(rival, longhand))) continue;
        for (const rivalSelector of rival.selectors) {
            if (rivalSelector.norm.theme === null || !appliesIn(rivalSelector.norm, 'light')) continue;
            if (!pisiSelectorsMayMeet(rivalSelector.norm, selector.norm, knowledge)) continue;
            if (precedence(rival, rivalSelector, unthemed, unthemedSelector) > 0 && precedence(rival, rivalSelector, rule, selector) < 0) return false;
        }
    }
    if (!losesEverywhere(model, unthemed, unthemedSelector, declaration, ['dark'])) return false;
    folds.push({ kind: 'unthemed', light: { rule, selector, declaration }, subject: text, day: declaration.decl.value });
    return true;
}

// `html[…]` or `:root[…]`; the skin gate keeps the head, so the specificity stays.
const LIGHT_GATE = /^(html|:root)\[data-pisi-theme=(['"]?)light\2\]/;
export const PISI_SKIN_GATE = "html[data-pisi-skin='tezhip']";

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

/**
 * TK3 step 2 in place. A light rule `html[data-pisi-theme='light'] X` becomes `html[data-pisi-skin='tezhip'] X`: the same
 * specificity at the same place, and the skin is always on, so the day is unchanged by construction. The rule now also applies
 * at night, where each declaration must give what the night showed before, on every element the rule matches.
 *
 * `dom` answers that from real markup (the surfaces the appearance fingerprint recorded, set to night): `dom.match(text)` is
 * the Set of element ids a state-free selector matches at night (null when the selector cannot be matched), `dom.label(id)`
 * names an element. The candidates are the night rules below the light rule that write the property and match one of its
 * elements (states left out) or name its subject (a variant the markup never showed, such as `.x.active`). The highest one that
 * applies to every element whenever the light rule does gives the rest night value; with none it is none (the
 * guaranteed-invalid `initial`: the declaration computes as `unset`, as if absent; not for custom properties). Every candidate
 * above that one becomes a split, in cascade order: a rule `X:where(candidate)` right after the regated one, with the day value
 * and the candidate's night value (see `nightValue`). A rule no recorded element matches stays ('not seen').
 * `facts` ([{ light, rival, why }], selector texts) dismisses a rival after a review by hand.
 * Each selector of a light rule is planned on its own (a rule may split). Returns { rules: [{ rule, selectors: [{ selector,
 * moved: [{ declaration, day, night, fallback, splits: [{ rule, selector, night, label, fallback }] }], kept: [declaration] }] }],
 * kept: [{ rule, selector, declaration, reason }] }; `night` is null for none. With `fallback` the night value is one only the
 * element resolves (a CSS-wide keyword, a variable set below the root): it is written as `var(--tone, <night>)` and the tone is
 * invalid at night.
 * @param {any} model
 * @param {{ target?: (file: string) => boolean, dom: { match: (text: string) => Set<any> | null, label: (id: any) => string }, facts?: Array<{ light: string, rival: string, why: string }> }} options
 */
export function planPisiThemeRegate(model, { target = () => true, dom, facts = [] }) {
    const locals = localVariables(model);
    const apart = new Set(facts.map((fact) => `${fact.light}\u0000${fact.rival}`));
    const stripped = new Map();
    const strip = (text) => {
        if (!stripped.has(text)) stripped.set(text, stripPisiSelectorStates(text));
        return stripped.get(text);
    };
    const matched = new Map();
    const matchOf = (text) => {
        if (!matched.has(text)) matched.set(text, dom.match(text));
        return matched.get(text);
    };
    const context = { model, locals, apart, strip, matchOf, dom };
    const out = [];
    const kept = [];
    for (const rule of model.rules) {
        if (!target(rule.file)) continue;
        if (!rule.selectors.length || !rule.selectors.every((selector) => selector.norm.theme === 'light' && !selector.norm.root && !selector.norm.opaque))
            continue;
        if (!rule.selectors.every((selector) => LIGHT_GATE.test(selector.text))) {
            for (const declaration of rule.declarations) kept.push({ rule, selector: rule.selectors[0], declaration, reason: 'not an html light gate' });
            continue;
        }
        const selectors = rule.selectors.map((selector) => {
            const moved = [];
            const still = [];
            for (const declaration of rule.declarations) {
                const result = regateDeclaration(context, rule, selector, declaration);
                if (!result.reason) {
                    moved.push({ declaration, day: declaration.decl.value, night: result.night, fallback: result.fallback, splits: result.splits });
                    continue;
                }
                // A shorthand whose night is set side by side moves as its longhands, each with its own night.
                const parts = /^night (sets only part of|\S+ not one value)/.test(result.reason) ? splitIntoLonghands(declaration) : null;
                const results = parts && parts.map((part) => ({ part, result: regateDeclaration(context, rule, selector, part) }));
                if (!results || results.some((item) => item.result.reason)) {
                    still.push({ declaration, reason: result.reason });
                    continue;
                }
                for (const { part, result: one } of results)
                    moved.push({ declaration: part, day: part.decl.value, night: one.night, fallback: one.fallback, splits: one.splits });
            }
            // Two declarations of one longhand in the rule keep their order only if they move together.
            for (const item of [...moved]) {
                const overlaps = still.some(
                    (other) =>
                        other.declaration !== item.declaration.parent &&
                        other.declaration.longhands.some((longhand) => item.declaration.longhands.includes(longhand))
                );
                if (!overlaps) continue;
                moved.splice(moved.indexOf(item), 1);
                still.push({ declaration: item.declaration, reason: 'overlaps a declaration that stays' });
            }
            for (const item of still) kept.push({ rule, selector, declaration: item.declaration, reason: item.reason });
            return { selector, moved, kept: still.map((item) => item.declaration) };
        });
        if (selectors.some((item) => item.moved.length)) out.push({ rule, selectors });
    }
    return { rules: out, kept };
}

// A declaration as one declaration per longhand (`parent` is the declaration), or null when a value cannot be read.
function splitIntoLonghands(declaration) {
    if (declaration.longhands.length < 2) return null;
    const parts = declaration.longhands.map((longhand) => {
        const value = getPisiLonghandValue(declaration.property, declaration.decl.value, longhand);
        if (value === null) return null;
        return {
            property: longhand,
            longhands: [longhand],
            important: declaration.important,
            parent: declaration,
            decl: { prop: longhand, value, toString: () => `${longhand}: ${value}` }
        };
    });
    return parts.every(Boolean) ? parts : null;
}

/** The selector `text` would have after the regate. */
export function makePisiSkinGatedSelector(text) {
    return String(text).replace(LIGHT_GATE, (gate, head) => `${head}[data-pisi-skin='tezhip']`);
}

function regateDeclaration(context, rule, selector, declaration) {
    if (declaration.important) return { reason: 'important' };
    const found = nightValue(context, rule, selector, declaration);
    if (found.reason) return found;
    const day = declaration.decl.value;
    if (found.night === null && declaration.property.startsWith('--')) return { reason: 'custom property unset at night' };
    if (CSS_WIDE.test(day.trim())) return { reason: 'CSS-wide keyword by day' };
    const dayLocal = varNames(day).find((name) => context.locals.has(name));
    if (dayLocal) return { reason: `reads a local variable by day (${dayLocal})` };
    // A night value that only the element can resolve (a CSS-wide keyword, a variable set below the root) is the fallback of
    // a tone that is invalid at night: `var(--tone, <night>)`.
    const local = (value) =>
        value !== null &&
        normalizeValue(value) !== normalizeValue(day) &&
        (CSS_WIDE.test(value.trim()) || varNames(value).some((name) => context.locals.has(name)));
    return {
        night: found.night,
        fallback: local(found.night),
        splits: found.splits.map((split) => ({ ...split, fallback: local(split.night) }))
    };
}

// The value a rival rule gives `declaration` (all of its longhands), or a reason.
function rivalValue(other, declaration) {
    const per = declaration.longhands.map((longhand) => lastDeclaring(other, longhand));
    if (per.some((item) => !item)) return { reason: `night sets only part of ${declaration.property} in ${other.file}:${other.line}` };
    if (per.some((item) => item.important)) return { reason: `night !important in ${other.file}:${other.line}` };
    const first = per[0];
    if (per.every((item) => item === first) && first.property === declaration.property) return { value: first.decl.value };
    const texts = declaration.longhands.map((longhand, index) =>
        per[index].property === declaration.property ? per[index].decl.value : getPisiLonghandValue(per[index].property, per[index].decl.value, longhand)
    );
    if (texts.some((text) => text === null)) return { reason: `night ${declaration.property} unreadable in ${other.file}:${other.line}` };
    if (new Set(texts.map(normalizeValue)).size === 1 && (declaration.longhands.length === 1 || UNIFORM_SHORTHANDS.has(declaration.property)))
        return { value: texts[0] };
    return { reason: `night ${declaration.property} not one value in ${other.file}:${other.line}` };
}

// The night of `declaration` for the elements `selector` matches. The night rules below the light rule are the candidates.
// The highest one that applies to every element whenever the light rule does gives the rest value (none without one); every
// candidate above it that can match one of the elements (in any state), or names the same subject, becomes a split: the
// regated rule is followed by `selector:where(candidate)`, in the candidates' cascade order, with the candidate's value at
// night. Those rules have the regated rule's specificity and place, so against every other rule they stand where it stood,
// and among them the highest matching candidate wins as it did. Returns { night, splits: [{ rule, selector, night }] }.
function nightValue(context, rule, selector, declaration) {
    const { model, apart, strip, matchOf } = context;
    const own = strip(makePisiSkinGatedSelector(selector.text));
    const elements = matchOf(own.text);
    if (!elements) return { reason: 'selector not matchable' };
    if (!elements.size) return { reason: 'not seen' };
    const subject = subjectNames(own.text);
    const candidates = [];
    // A lazy rule meets the layered rules (always below it) and the rules of its own file; another lazy file has no fixed order
    // against it, so a night rule there that may reach its elements keeps the declaration unless it is more specific.
    const unordered = (other) => !other.layered && !rule.layered && other.file !== rule.file;
    for (const other of model.rules) {
        // A lazy night rule always beats a layered light rule, before and after the regate.
        if (other === rule || (!other.layered && rule.layered)) continue;
        if (!declaration.longhands.some((longhand) => lastDeclaring(other, longhand))) continue;
        for (const otherSelector of other.selectors) {
            if (otherSelector.norm.theme === null || otherSelector.norm.theme === 'light') continue;
            if (unordered(other)) {
                // Higher specificity wins over both, before and after; anything else may sit either side once both are loaded.
                if (comparePisiSpecificity(otherSelector.specificity, selector.specificity) > 0) continue;
                const shape = strip(otherSelector.text);
                if (shape.pseudoElement !== own.pseudoElement) continue;
                const matches = matchOf(shape.text);
                if (!matches || [...elements].some((element) => matches.has(element)) || subjectNames(shape.text).includes(subject[0]))
                    return { reason: `night rival in another lazy file ${other.file}:${other.line} ${otherSelector.text}` };
                continue;
            }
            if (precedence(other, otherSelector, rule, selector) >= 0) continue;
            if (apart.has(`${selector.text}\u0000${otherSelector.text}`)) continue;
            const shape = strip(otherSelector.text);
            if (shape.pseudoElement !== own.pseudoElement) continue;
            const matches = matchOf(shape.text);
            const seen = !matches || [...elements].some((element) => matches.has(element));
            const variant = !seen && subject.length > 0 && subjectNames(shape.text).includes(subject[0]);
            if (!seen && !variant) continue;
            candidates.push({ rule: other, selector: otherSelector, shape, matches });
        }
    }
    const always = (candidate) =>
        candidate.matches &&
        [...elements].every((element) => candidate.matches.has(element)) &&
        candidate.shape.states.every((state) => own.states.includes(state)) &&
        (!candidate.rule.conditions || candidate.rule.conditions === rule.conditions);
    let top = null;
    for (const candidate of candidates)
        if (always(candidate) && (!top || precedence(candidate.rule, candidate.selector, top.rule, top.selector) > 0)) top = candidate;
    const above = candidates
        .filter((candidate) => !top || precedence(candidate.rule, candidate.selector, top.rule, top.selector) > 0)
        .sort((x, y) => precedence(x.rule, x.selector, y.rule, y.selector));
    let night = null;
    if (top) {
        const read = rivalValue(top.rule, declaration);
        if (read.reason) return read;
        night = read.value;
    }
    const splits = [];
    for (const candidate of above) {
        if (!candidate.matches) return { reason: `night rival not matchable ${describe(candidate)}` };
        if (candidate.rule.conditions && candidate.rule.conditions !== rule.conditions)
            return { reason: `night rival under another condition ${describe(candidate)}` };
        if (candidate.selector.norm.opaque) return { reason: `night rival opaque ${describe(candidate)}` };
        if (!makePisiSplitSelector(makePisiSkinGatedSelector(selector.text), candidate.selector.text))
            return { reason: `night rival pseudo-element ${describe(candidate)}` };
        const read = rivalValue(candidate.rule, declaration);
        if (read.reason) return read;
        splits.push({ rule: candidate.rule, selector: candidate.selector, night: read.value, label: describe(candidate) });
    }
    return { night, splits };
}

/**
 * The selector of a split: `selector` (already skin-gated) that also matches `rival`. `:where()` adds no specificity, so
 * the split stands where the regated rule stands. Null when the pseudo-elements cannot be placed.
 */
export function makePisiSplitSelector(selector, rival) {
    const own = stripPisiSelectorStates(selector).pseudoElement;
    const other = stripPisiSelectorStates(rival).pseudoElement;
    if (own !== other) return null;
    if (own && (!selector.endsWith(own) || !rival.endsWith(own))) return null;
    const base = own ? selector.slice(0, -own.length) : selector;
    const inner = own ? rival.slice(0, -own.length) : rival;
    return `${base}:where(${inner})${own}`;
}

/** The class and id names of a selector's subject compound. @returns {string[]} */
function subjectNames(text) {
    const last =
        String(text)
            .split(/\s*[\s>+~]\s*/)
            .pop() || '';
    return last.match(/[.#][\w-]+/g) || [];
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

function describe(candidate) {
    return `${candidate.rule.file}:${candidate.rule.line} ${candidate.selector.text}`;
}

function more(list) {
    return list.length > 1 ? ` (+${list.length - 1} more)` : '';
}

/** A readable variable name for a fold: --pisi-tone-<subject>-<property>, unique within `taken`. */
export function makePisiToneVariableName(subject, property, taken) {
    const slug = String(subject)
        .replace(/\.pisi-/g, '.')
        .replace(/::?[\w-]+(\([^)]*\))?/g, (match) => '-' + match.replace(/[^\w]+/g, ''))
        .replace(/[^a-z0-9]+/gi, '-')
        .replace(/^-+|-+$/g, '')
        .toLowerCase()
        .slice(0, 48)
        .replace(/-+$/, '');
    const base = `--pisi-tone-${slug}-${property.replace(/^-+/, '')}`;
    let name = base;
    for (let index = 2; taken.has(name); index += 1) name = `${base}-${index}`;
    taken.add(name);
    return name;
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
