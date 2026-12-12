/**
 * Appearance choices of the desktop (docs/design-plan.md §1.4, docs/theme-removal-plan.md), pure, no DOM.
 *
 * Only Tezhip is left (TK1): Tezhip by day (`data-pisi-theme='light'`) and Tezhip
 * night (`'dark'`). The skin (`data-pisi-skin='tezhip'`) is always on; the theme is
 * its day/night switch (R4). The plain Koyu and Açık appearances are gone: a stored
 * theme keeps its side of the day, `light` opens Tezhip and `dark` Tezhip night (R2);
 * nothing stored, or anything unknown, is Tezhip (R3).
 */

export const PISI_SKINS = Object.freeze(['tezhip']);

/** The skin every appearance carries. */
export const PISI_SKIN = 'tezhip';

/** The two choices of Preferences → Appearance, in their order; the first is the default. */
export const PISI_APPEARANCES = Object.freeze([
    Object.freeze({ id: 'tezhip', theme: 'light', skin: PISI_SKIN }),
    Object.freeze({ id: 'tezhip-night', theme: 'dark', skin: PISI_SKIN })
]);

// Ids of the removed appearances, for an id stored or passed by older code.
const PISI_REMOVED_APPEARANCES = Object.freeze({ light: 'tezhip', dark: 'tezhip-night' });

/** A stored skin, or '' for none (anything unknown is none). */
export function normalizePisiSkin(value) {
    const skin = String(value || '')
        .trim()
        .toLowerCase();
    return PISI_SKINS.includes(skin) ? skin : '';
}

/** A stored theme: `dark` or `light`; nothing stored, or anything unknown, is the default's (light). */
export function normalizePisiThemeValue(value) {
    const theme = String(value || '')
        .trim()
        .toLowerCase();
    return theme === 'dark' ? 'dark' : 'light';
}

/** The appearance of a stored theme: `dark` is Tezhip night, everything else Tezhip. */
export function getPisiAppearance(theme) {
    return normalizePisiThemeValue(theme) === 'dark' ? PISI_APPEARANCES[1] : PISI_APPEARANCES[0];
}

/** The appearance of an id; a removed id (`light`, `dark`) is its Tezhip side, an unknown one Tezhip. */
export function resolvePisiAppearance(id) {
    const key = String(id || '');
    const current = PISI_REMOVED_APPEARANCES[key] || key;
    return PISI_APPEARANCES.find((appearance) => appearance.id === current) || PISI_APPEARANCES[0];
}
