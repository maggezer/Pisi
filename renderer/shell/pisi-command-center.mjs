import { registerModule } from '../core/module-registry.mjs';
import { PISI_PET_CHOICES } from '../../shared/pet-model.mjs';
import { getPisiAppearancePreference, renderPisiCustomizationPreferences, setPisiAppearancePreference } from './pisi-customizations.mjs';
import { PISI_APPEARANCES } from './pisi-skin-core.mjs';

const pisiCommandCenterState = {
    pages: new Map(),
    activePage: '',
    overlay: null,
    dialog: null,
    tabs: null,
    body: null
};

const PISI_APPLICATION_PAGE_LABELS = {
    tr: {
        settings: 'Ayarlar',
        settingsDescription: 'Proje ayarlarını ve bakım araçlarını yönetin.',
        preferences: 'Tercihler',
        preferencesDescription: 'Uygulama davranışını ve tüm içerikler için kullanılan varsayılan görünümü yönetin.',
        appearance: 'Görünüm',
        appearanceDescription: 'Pisi arayüzü için kullanmak istediğiniz renk paletini seçin.',
        tezhip: 'Tezhip',
        tezhipDescription: 'Kâğıt zemin, lacivert ve altın süs.',
        'tezhip-night': 'Tezhip gece',
        'tezhip-nightDescription': 'Gece kâğıdı, açık lacivert ve altın süs.'
    },
    eng: {
        settings: 'Settings',
        settingsDescription: 'Manage project settings and maintenance tools.',
        preferences: 'Preferences',
        preferencesDescription: 'Manage application behavior and the default appearance used by all content.',
        appearance: 'Appearance',
        appearanceDescription: 'Choose the color palette used by the Pisi interface.',
        tezhip: 'Tezhip',
        tezhipDescription: 'Paper ground with lapis and gold ornament.',
        'tezhip-night': 'Tezhip night',
        'tezhip-nightDescription': 'Night paper with light lapis and gold ornament.'
    }
};

function pisiCommandTranslate(value) {
    return window.pisiT?.(value) ?? String(value ?? '');
}

function getPisiApplicationText(key) {
    const language = window.pisiI18n?.getLanguage?.() === 'eng' ? 'eng' : 'tr';
    return PISI_APPLICATION_PAGE_LABELS[language]?.[key] || key;
}

function ensurePisiCommandCenter() {
    if (pisiCommandCenterState.overlay?.isConnected) return pisiCommandCenterState.overlay;
    const overlay = document.createElement('div');
    overlay.id = 'pisi-command-center-overlay';
    overlay.className = 'pisi-command-center-overlay';
    overlay.hidden = true;

    const dialog = document.createElement('section');
    dialog.className = 'pisi-command-center-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', pisiCommandTranslate('Pisi çalışma merkezi'));

    const header = document.createElement('header');
    header.className = 'pisi-command-center-header';
    const title = document.createElement('strong');
    title.textContent = pisiCommandTranslate('Pisi çalışma merkezi');
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'pisi-command-center-close';
    close.textContent = '×';
    close.title = pisiCommandTranslate('Kapat');
    close.addEventListener('click', closePisiCommandCenter);
    header.append(title, close);

    const tabs = document.createElement('nav');
    tabs.className = 'pisi-command-center-tabs';
    const body = document.createElement('div');
    body.className = 'pisi-command-center-body';
    dialog.append(header, tabs, body);
    overlay.appendChild(dialog);
    overlay.addEventListener('mousedown', (event) => {
        if (event.target === overlay) closePisiCommandCenter();
    });
    document.body.appendChild(overlay);

    pisiCommandCenterState.overlay = overlay;
    pisiCommandCenterState.dialog = dialog;
    pisiCommandCenterState.tabs = tabs;
    pisiCommandCenterState.body = body;
    renderPisiCommandCenterNavigation();
    return overlay;
}

function registerPisiCommandCenterPage(page) {
    if (!page?.id || typeof page.render !== 'function') {
        throw new TypeError('Çalışma merkezi sayfası id ve render gerektirir.');
    }
    pisiCommandCenterState.pages.set(page.id, {
        id: page.id,
        label: page.label || page.id,
        order: Number(page.order) || 0,
        requiresProject: page.requiresProject !== false,
        render: page.render
    });
    if (pisiCommandCenterState.tabs) renderPisiCommandCenterNavigation();
}

function getVisiblePisiCommandCenterPages() {
    return Array.from(pisiCommandCenterState.pages.values())
        .filter((page) => window.currentProjectFolder || !page.requiresProject)
        .sort((a, b) => a.order - b.order);
}

function renderPisiCommandCenterNavigation() {
    const tabs = pisiCommandCenterState.tabs;
    if (!tabs) return;
    tabs.replaceChildren();
    const pages = getVisiblePisiCommandCenterPages();
    const activePageIsVisible = pages.some((page) => page.id === pisiCommandCenterState.activePage);
    if (!activePageIsVisible) {
        pisiCommandCenterState.activePage = pages[0]?.id || '';
    }
    for (const page of pages) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'pisi-command-center-tab';
        button.dataset.page = page.id;
        button.classList.toggle('active', page.id === pisiCommandCenterState.activePage);
        button.setAttribute('aria-pressed', page.id === pisiCommandCenterState.activePage ? 'true' : 'false');
        const rawLabel = typeof page.label === 'function' ? page.label() : page.label;
        button.textContent = pisiCommandTranslate(rawLabel);
        button.addEventListener('click', () => {
            pisiCommandCenterState.activePage = page.id;
            renderPisiCommandCenterNavigation();
            renderPisiCommandCenterPage();
        });
        tabs.appendChild(button);
    }
}

async function renderPisiCommandCenterPage() {
    const body = pisiCommandCenterState.body;
    const page = pisiCommandCenterState.pages.get(pisiCommandCenterState.activePage);
    if (!body || !page) return;
    body.replaceChildren();
    body.setAttribute('aria-busy', 'true');
    try {
        await page.render(body);
    } catch (error) {
        const message = document.createElement('div');
        message.className = 'pisi-command-center-error';
        message.textContent = error.message || pisiCommandTranslate('Sayfa yüklenemedi.');
        body.replaceChildren(message);
    } finally {
        body.removeAttribute('aria-busy');
    }
}

async function openPisiCommandCenter(pageId = null) {
    const requestedPage = pageId ? pisiCommandCenterState.pages.get(pageId) : null;
    if (!window.currentProjectFolder && requestedPage?.requiresProject !== false) {
        pisiNotifyWarning(pisiCommandTranslate('Önce bir proje açın.'));
        return false;
    }
    if (!window.currentProjectFolder && !requestedPage) {
        pisiNotifyWarning(pisiCommandTranslate('Önce bir proje açın.'));
        return false;
    }
    ensurePisiCommandCenter();
    if (pageId && pisiCommandCenterState.pages.has(pageId)) {
        pisiCommandCenterState.activePage = pageId;
    }
    renderPisiCommandCenterNavigation();
    pisiCommandCenterState.overlay.hidden = false;
    document.body.classList.add('pisi-command-center-open');
    await renderPisiCommandCenterPage();
    pisiCommandCenterState.dialog.querySelector('input, button, select')?.focus();
    return true;
}

function closePisiCommandCenter() {
    if (pisiCommandCenterState.overlay) pisiCommandCenterState.overlay.hidden = true;
    document.body.classList.remove('pisi-command-center-open');
}

function installPisiCommandCenterButton() {
    const actions = document.getElementById('project-actions');
    if (!actions || document.getElementById('pisi-command-center-button')) return;
    const button = document.createElement('button');
    button.id = 'pisi-command-center-button';
    button.type = 'button';
    button.className = 'project-action-btn';
    button.textContent = '🧭';
    button.title = pisiCommandTranslate('Pisi çalışma merkezi');
    button.addEventListener('click', () => openPisiCommandCenter());
    actions.prepend(button);
}

/** One appearance card in Preferences; `data-theme` is the appearance id (tezhip, tezhip-night). */
function makePisiThemeOption(theme, label, description, activeTheme, onSelect) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pisi-theme-option';
    button.dataset.theme = theme;
    button.setAttribute('aria-pressed', theme === activeTheme ? 'true' : 'false');

    const preview = document.createElement('span');
    preview.className = `pisi-theme-preview ${theme}`;
    preview.setAttribute('aria-hidden', 'true');
    preview.append(document.createElement('span'), document.createElement('span'), document.createElement('span'));

    const copy = document.createElement('span');
    copy.className = 'pisi-theme-option-copy';
    const title = document.createElement('strong');
    title.textContent = label;
    const detail = document.createElement('span');
    detail.textContent = description;
    copy.append(title, detail);
    button.append(preview, copy);
    button.addEventListener('click', () => onSelect(theme));
    return button;
}

/** The day ruler under the window (TD5): on until the user turns it off here. */
/** A Preferences row with a name and a line under it; the caller adds its control. */
function makePisiPreferenceRow({ id, className, label: labelText, description: descriptionText }) {
    const row = document.createElement('div');
    row.id = id;
    row.className = `pisi-preference-toggle-row pisi-preference-show-row ${className}`;
    const copy = document.createElement('span');
    copy.className = 'pisi-preference-show-copy';
    const label = document.createElement('span');
    label.className = 'pisi-preference-toggle-label';
    label.textContent = labelText;
    const description = document.createElement('small');
    description.textContent = descriptionText;
    copy.append(label, description);
    return { row, copy, label };
}

/**
 * A Preferences row that shows or hides a part of the window ("Shown" /
 * "Hidden"). `isShown` reads the state now, `setShown` stores the choice and
 * returns the new state; the row follows the appearance while it is open.
 */
function makePisiPreferenceToggleRow({ id, className, label: labelText, description: descriptionText, isShown, setShown }) {
    const { row, copy, label } = makePisiPreferenceRow({ id, className, label: labelText, description: descriptionText });
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pisi-preference-toggle-button';
    button.setAttribute('aria-label', label.textContent);
    const sync = (shown) => {
        button.textContent = pisiCommandTranslate(shown ? 'Gösterilir' : 'Gösterilmez');
        button.setAttribute('aria-pressed', shown ? 'true' : 'false');
        button.classList.toggle('active', shown);
    };
    sync(isShown());
    button.addEventListener('click', () => sync(setShown(!isShown())));
    const onTheme = () => (row.isConnected ? sync(isShown()) : document.removeEventListener('pisi:theme-changed', onTheme));
    document.addEventListener('pisi:theme-changed', onTheme);
    row.append(copy, button);
    return row;
}

function makePisiDayRulerPreferenceRow() {
    return makePisiPreferenceToggleRow({
        id: 'pisi-preference-day-ruler',
        className: 'pisi-day-ruler-preference',
        label: pisiCommandTranslate('Gün cetveli'),
        description: pisiCommandTranslate('Pencerenin altında iki hafta; güne tıklayınca o günün günlüğü açılır.'),
        isShown: () => getPisiDayRulerShown(),
        setShown: (shown) => setPisiDayRulerPreference(shown)
    });
}

function makePisiPetPreferenceRow() {
    const { row, copy, label } = makePisiPreferenceRow({
        id: 'pisi-preference-pet',
        className: 'pisi-pet-preference',
        label: pisiCommandTranslate('Pisi'),
        description: pisiCommandTranslate('Gün cetvelinin üstünde gezer; tıklayınca sevinir, tutup sürükleyebilirsin.')
    });
    const choices = document.createElement('span');
    choices.className = 'pisi-pet-choices';
    choices.setAttribute('role', 'group');
    choices.setAttribute('aria-label', label.textContent);
    const names = { misket: 'Misket', van: 'Van', off: 'Kapalı' };
    const sync = (chosen) => {
        for (const button of choices.children) {
            button.setAttribute('aria-pressed', button.dataset.pet === chosen ? 'true' : 'false');
            button.classList.toggle('active', button.dataset.pet === chosen);
        }
    };
    for (const choice of PISI_PET_CHOICES) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'pisi-preference-toggle-button';
        button.dataset.pet = choice;
        button.textContent = pisiCommandTranslate(names[choice]);
        button.addEventListener('click', () => sync(setPisiPetChoice(choice)));
        choices.append(button);
    }
    sync(getPisiPetChoice());
    row.append(copy, choices);
    return row;
}

function renderPisiSettingsPage(container) {
    const page = document.createElement('section');
    page.className = 'pisi-settings-page pisi-preferences-page';

    const heading = document.createElement('div');
    heading.className = 'pisi-preferences-heading';
    const title = document.createElement('h2');
    title.textContent = getPisiApplicationText('settings');
    const description = document.createElement('p');
    description.textContent = getPisiApplicationText('settingsDescription');
    heading.append(title, description);
    page.appendChild(heading);
    container.appendChild(page);

    document.dispatchEvent(
        new CustomEvent('pisi:render-settings-sections', {
            detail: { container: page }
        })
    );
}

function renderPisiPreferencesPage(container) {
    const page = document.createElement('section');
    page.className = 'pisi-preferences-page';

    const heading = document.createElement('div');
    heading.className = 'pisi-preferences-heading';
    const title = document.createElement('h2');
    title.textContent = getPisiApplicationText('preferences');
    const description = document.createElement('p');
    description.textContent = getPisiApplicationText('preferencesDescription');
    heading.append(title, description);

    const appearanceHeading = document.createElement('div');
    appearanceHeading.className = 'pisi-preferences-subheading';
    const appearanceTitle = document.createElement('h3');
    appearanceTitle.textContent = getPisiApplicationText('appearance');
    const appearanceDescription = document.createElement('p');
    appearanceDescription.textContent = getPisiApplicationText('appearanceDescription');
    appearanceHeading.append(appearanceTitle, appearanceDescription);

    const options = document.createElement('div');
    options.className = 'pisi-theme-options';

    const syncThemeOptions = (activeTheme) => {
        options.querySelectorAll('.pisi-theme-option').forEach((button) => {
            button.setAttribute('aria-pressed', button.dataset.theme === activeTheme ? 'true' : 'false');
        });
    };

    const selectTheme = (appearance) => {
        syncThemeOptions(setPisiAppearancePreference(appearance));
    };

    const activeAppearance = getPisiAppearancePreference();
    options.append(
        ...PISI_APPEARANCES.map(({ id }) =>
            makePisiThemeOption(id, getPisiApplicationText(id), getPisiApplicationText(`${id}Description`), activeAppearance, selectTheme)
        )
    );

    page.append(heading, appearanceHeading, options, makePisiDayRulerPreferenceRow(), makePisiPetPreferenceRow());
    renderPisiCustomizationPreferences(page);
    container.appendChild(page);
}

function registerPisiApplicationPages() {
    registerPisiCommandCenterPage({
        id: 'settings',
        label: () => getPisiApplicationText('settings'),
        order: 900,
        requiresProject: false,
        render: async (container) => renderPisiSettingsPage(container)
    });

    registerPisiCommandCenterPage({
        id: 'preferences',
        label: () => getPisiApplicationText('preferences'),
        order: 910,
        requiresProject: false,
        render: async (container) => renderPisiPreferencesPage(container)
    });
}

function initializePisiCommandCenter() {
    installPisiCommandCenterButton();

    if (!initializePisiCommandCenter.languageUnsubscribe) {
        initializePisiCommandCenter.languageUnsubscribe =
            window.pisiI18n?.onLanguageChanged?.(() => {
                if (!pisiCommandCenterState.overlay?.isConnected) return;
                renderPisiCommandCenterNavigation();
                pisiCommandCenterState.dialog?.setAttribute('aria-label', pisiCommandTranslate('Pisi çalışma merkezi'));
                if (!pisiCommandCenterState.overlay?.hidden) {
                    renderPisiCommandCenterPage();
                }
            }) || null;
    }

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && pisiCommandCenterState.overlay && !pisiCommandCenterState.overlay.hidden) {
            event.preventDefault();
            closePisiCommandCenter();
        }
        if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'p') {
            event.preventDefault();
            openPisiCommandCenter();
        }
    });
}

const moduleApi = {
    pisiCommandCenterState,
    registerPisiCommandCenterPage,
    renderPisiCommandCenterPage,
    openPisiCommandCenter,
    closePisiCommandCenter
};

registerPisiApplicationPages();
registerModule('shell.commandCenter', moduleApi);
initializePisiCommandCenter();

export { closePisiCommandCenter, openPisiCommandCenter, pisiCommandCenterState, registerPisiCommandCenterPage, renderPisiCommandCenterPage };
