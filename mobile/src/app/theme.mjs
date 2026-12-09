// Theme choice: follow the system, or force light or dark.

/** Background colours behind the system bars, used when the stylesheet cannot be read. */
export const PISI_THEME_BACKGROUNDS = Object.freeze({ light: '#f6f2e9', dark: '#16130f' });

export function resolveTheme(preference, systemPrefersDark) {
    if (preference === 'light' || preference === 'dark') return preference;
    return systemPrefersDark ? 'dark' : 'light';
}
