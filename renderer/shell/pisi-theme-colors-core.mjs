/**
 * Theme-following default colors of Preferences (pure, no DOM).
 *
 * A key listed here follows the active theme until the user picks a color of
 * their own for it. Stored values that equal a theme color or a former
 * built-in default are not a user choice: they keep following the theme.
 */
export const PISI_THEME_DEFAULT_COLORS = Object.freeze({
    mapNodeBoxColor: Object.freeze({ dark: '#252526', light: '#ffffff' }),
    // Note headings: light orange on the dark editor, dark orange on the light one.
    nodeHeaderColor: Object.freeze({ dark: '#f5b041', light: '#a85a00' })
});

// Former built-in defaults that older versions stored like a user choice.
const PISI_LEGACY_THEME_DEFAULT_COLORS = Object.freeze({
    nodeHeaderColor: Object.freeze(['#f39c12'])
});

export const PISI_THEME_COLOR_KEYS = Object.freeze(Object.keys(PISI_THEME_DEFAULT_COLORS));

function normalizePisiThemeName(theme) {
    return theme === 'light' ? 'light' : 'dark';
}

export function isPisiThemeColorKey(key) {
    return Object.prototype.hasOwnProperty.call(PISI_THEME_DEFAULT_COLORS, key);
}

export function getPisiThemeDefaultColor(key, theme) {
    if (!isPisiThemeColorKey(key)) return '';
    return PISI_THEME_DEFAULT_COLORS[key][normalizePisiThemeName(theme)];
}

/** True when `value` is one of the key's theme colors or a former built-in default. */
export function isPisiThemeDefaultColor(key, value) {
    if (!isPisiThemeColorKey(key)) return false;
    const color = String(value || '').toLowerCase();
    return Object.values(PISI_THEME_DEFAULT_COLORS[key]).includes(color) || (PISI_LEGACY_THEME_DEFAULT_COLORS[key] || []).includes(color);
}

/** Keeps only known theme color keys, once each. */
export function normalizePisiExplicitThemeColorKeys(value) {
    return Array.from(new Set((Array.isArray(value) ? value : []).filter((key) => isPisiThemeColorKey(key))));
}

/**
 * The color shown for a theme color key: the user's own color when they chose
 * one (listed in `explicitKeys`, or a stored value that is not a default), the
 * active theme's default otherwise.
 *
 * @param {string} key
 * @param {string} value
 * @param {{ theme?: string, explicitKeys?: unknown }} [options]
 */
export function resolvePisiThemeColor(key, value, { theme, explicitKeys = [] } = {}) {
    if (!isPisiThemeColorKey(key)) return value;
    const explicit = normalizePisiExplicitThemeColorKeys(explicitKeys).includes(key);
    if (explicit && value) return value;
    if (value && !isPisiThemeDefaultColor(key, value)) return value;
    return getPisiThemeDefaultColor(key, theme);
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
 * True when the Tezhip skin draws the key's color instead of the theme default:
 * the skin is on, the key is one of its keys and the user has not chosen a
 * color of their own (their choice is kept under Tezhip too).
 *
 * A key that does not follow the theme is the user's choice when its stored
 * value differs from the built-in default (`defaultValue`).
 *
 * @param {string} key
 * @param {string} value
 * @param {{ skin?: string, explicitKeys?: unknown, defaultValue?: string }} [options]
 */
export function isPisiTezhipThemeColor(key, value, { skin, explicitKeys = [], defaultValue = '' } = {}) {
    if (skin !== 'tezhip' || !PISI_TEZHIP_THEME_COLOR_KEYS.includes(key)) return false;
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
