// The choice sheets Settings opens: theme, language and the pet (Tezhip TM4).
// Each gives its options, the selected value and what choosing one stores;
// `onChange(id, value)` then lets the app apply it (theme, language, pet).
import { PISI_PET_CHOICES } from '../../../shared/pet-model.mjs';
import { PISI_LANGUAGES } from '../i18n/index.mjs';
import { PISI_THEME_PREFERENCES } from './preferences.mjs';

export function getSettingsChoices({ t, language, preferences, onChange }) {
    const choice = (id, options, selected, store) => ({
        options,
        selected,
        apply(value) {
            store(value);
            onChange(id, value);
        }
    });
    return {
        theme: choice(
            'theme',
            PISI_THEME_PREFERENCES.map((value) => ({ value, label: t(`theme.${value}`) })),
            preferences.getTheme(),
            (value) => preferences.setTheme(value)
        ),
        language: choice(
            'language',
            PISI_LANGUAGES.map((value) => ({ value, label: t(`language.${value}`) })),
            language,
            (value) => preferences.setLanguage(value)
        ),
        pet: choice(
            'pet',
            PISI_PET_CHOICES.map((value) => ({ value, label: t(`pet.${value}`) })),
            preferences.getPet(),
            (value) => preferences.setPet(value)
        )
    };
}
