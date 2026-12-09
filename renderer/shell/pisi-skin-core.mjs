/**
 * Appearance choices of the desktop (docs/design-plan.md §1.4, TD1), pure, no DOM.
 *
 * An appearance is a theme (`data-pisi-theme`: dark or light, unchanged since
 * before Tezhip) and a skin (`data-pisi-skin`: none or `tezhip`). The skin only
 * overrides the theme's variables, so every light-theme rule keeps working
 * under Tezhip and the dark and light themes look as before when it is off (TV7).
 */

export const PISI_SKINS = Object.freeze(['tezhip']);

/** The four choices of Preferences → Appearance, in their order. */
export const PISI_APPEARANCES = Object.freeze([
    Object.freeze({ id: 'dark', theme: 'dark', skin: '' }),
    Object.freeze({ id: 'light', theme: 'light', skin: '' }),
    Object.freeze({ id: 'tezhip', theme: 'light', skin: 'tezhip' }),
    Object.freeze({ id: 'tezhip-night', theme: 'dark', skin: 'tezhip' })
]);

/** A stored skin, or '' for none (anything unknown is none). */
export function normalizePisiSkin(value) {
    const skin = String(value || '')
        .trim()
        .toLowerCase();
    return PISI_SKINS.includes(skin) ? skin : '';
}

/** The appearance of a theme and a skin; an unknown theme is dark. */
export function getPisiAppearance(theme, skin) {
    const normalizedTheme = theme === 'light' ? 'light' : 'dark';
    const normalizedSkin = normalizePisiSkin(skin);
    return PISI_APPEARANCES.find((appearance) => appearance.theme === normalizedTheme && appearance.skin === normalizedSkin) || PISI_APPEARANCES[0];
}

/** The theme and skin of an appearance id; an unknown id is the dark appearance. */
export function resolvePisiAppearance(id) {
    return PISI_APPEARANCES.find((appearance) => appearance.id === id) || PISI_APPEARANCES[0];
}
