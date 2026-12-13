/**
 * Default colors of Preferences that Tezhip draws itself (pure, no DOM).
 *
 * Only Tezhip is left (docs/theme-removal-plan.md R6): a key listed here takes
 * Tezhip's color until the user picks one of their own. Older versions stored
 * the dark and light themes' defaults (and a former orange heading) like a
 * choice; those values are recognized here and are not a user choice, so an old
 * Açık user's stored white card is drawn as Tezhip's paper card.
 */
const PISI_STORED_DEFAULT_COLORS = Object.freeze({
    mapNodeBoxColor: Object.freeze(['#252526', '#ffffff']),
    nodeHeaderColor: Object.freeze(['#f5b041', '#a85a00', '#f39c12'])
});

export const PISI_THEME_COLOR_KEYS = Object.freeze(Object.keys(PISI_STORED_DEFAULT_COLORS));

export function isPisiThemeColorKey(key) {
    return Object.prototype.hasOwnProperty.call(PISI_STORED_DEFAULT_COLORS, key);
}

/** True when `value` is a default an older version stored for the key, not a user choice. */
export function isPisiThemeDefaultColor(key, value) {
    if (!isPisiThemeColorKey(key)) return false;
    return PISI_STORED_DEFAULT_COLORS[key].includes(String(value || '').toLowerCase());
}

/** Keeps only known theme color keys, once each. */
export function normalizePisiExplicitThemeColorKeys(value) {
    return Array.from(new Set((Array.isArray(value) ? value : []).filter((key) => isPisiThemeColorKey(key))));
}

// Keys whose default the Tezhip skin draws itself (styles/90-themes.css): note headings take the text color (TD3);
// map cards, their titles and the three relationship colors take the paper, the ink and K7 (TD4).
export const PISI_TEZHIP_THEME_COLOR_KEYS = Object.freeze([
    'nodeHeaderColor',
    'mapNodeBoxColor',
    'mapNodeTitleColor',
    'mapDownHubColor',
    'mapCoLevelColor',
    'mapStreamColor'
]);

/**
 * True when Tezhip draws the key's color: the key is one of its keys and the
 * user has not chosen a color of their own (their choice is kept).
 *
 * A key that does not follow the theme is the user's choice when its stored
 * value differs from the built-in default (`defaultValue`).
 *
 * @param {string} key
 * @param {string} value
 * @param {{ explicitKeys?: unknown, defaultValue?: string }} [options]
 */
export function isPisiTezhipThemeColor(key, value, { explicitKeys = [], defaultValue = '' } = {}) {
    if (!PISI_TEZHIP_THEME_COLOR_KEYS.includes(key)) return false;
    if (normalizePisiExplicitThemeColorKeys(explicitKeys).includes(key) && value) return false;
    if (!value) return true;
    if (isPisiThemeColorKey(key)) return isPisiThemeDefaultColor(key, value);
    return String(value).toLowerCase() === String(defaultValue).toLowerCase();
}

/**
 * The explicit keys of stored settings: the listed ones, plus every stored
 * color that is not a default (settings saved before a key was listed).
 */
export function inferPisiExplicitThemeColorKeys(settings, listKey = '_explicitThemeColorKeys') {
    const listed = normalizePisiExplicitThemeColorKeys(settings?.[listKey]);
    const chosen = PISI_THEME_COLOR_KEYS.filter(
        (key) => /^#[0-9a-fA-F]{6}$/.test(String(settings?.[key] || '')) && !isPisiThemeDefaultColor(key, settings[key])
    );
    return Array.from(new Set([...listed, ...chosen]));
}
