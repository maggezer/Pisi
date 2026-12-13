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
