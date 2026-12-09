import { registerModule } from '../core/module-registry.mjs';

// The Tezhip title bar (docs/design-plan.md TD2): after "Pisi" the open
// project's name, in the middle a search box that opens the global search
// (the user's choice; the command palette keeps Mod+K). Both are in the DOM
// under every appearance and shown only under Tezhip by CSS
// (styles/00-foundation.css), so the dark and light themes stay as before (TV7).

const PISI_TITLE_BAR_LABELS = {
    tr: { search: 'Ara', searchLabel: 'Projede ara' },
    eng: { search: 'Search', searchLabel: 'Search the project' }
};

const PISI_GLOBAL_SEARCH_COMMAND = 'pisi.global-search';

function getPisiTitleBarLabels() {
    const language = window.pisiI18n?.getLanguage?.() === 'eng' ? 'eng' : 'tr';
    return PISI_TITLE_BAR_LABELS[language];
}

/** The last segment of a project folder path, '' when no project is open. */
function getPisiProjectDisplayName(folderPath) {
    const parts = String(folderPath || '')
        .split(/[\\/]+/)
        .filter(Boolean);
    return parts.at(-1) || '';
}

function syncPisiTitleBarProject(folderPath = window.currentProjectFolder) {
    const project = document.getElementById('pisi-title-project');
    if (!project) return;
    const name = getPisiProjectDisplayName(folderPath);
    project.textContent = name;
    project.hidden = !name;
}

function syncPisiTitleBarSearch() {
    const button = document.getElementById('pisi-title-search');
    if (!button) return;
    const labels = getPisiTitleBarLabels();
    button.title = labels.searchLabel;
    button.setAttribute('aria-label', labels.searchLabel);
    button.querySelector('.pisi-title-search-text').textContent = labels.search;
    const shortcut = formatPisiShortcutForDisplay(getPisiCommandShortcut(PISI_GLOBAL_SEARCH_COMMAND));
    const key = button.querySelector('.pisi-title-search-key');
    key.textContent = shortcut;
    key.hidden = !shortcut;
}

function setupPisiTitleBar() {
    const frame = document.getElementById('window-frame');
    const title = document.getElementById('window-title');
    const controls = document.getElementById('window-controls');
    if (!frame || !title || !controls || document.getElementById('pisi-title-search')) return;

    const project = document.createElement('span');
    project.id = 'pisi-title-project';
    project.dataset.pisiUserContent = '';
    project.hidden = true;
    title.append(project);

    const button = document.createElement('button');
    button.id = 'pisi-title-search';
    button.type = 'button';
    const icon = document.createElement('span');
    icon.className = 'pisi-title-search-icon';
    icon.setAttribute('aria-hidden', 'true');
    const text = document.createElement('span');
    text.className = 'pisi-title-search-text';
    const key = document.createElement('kbd');
    key.className = 'pisi-title-search-key';
    button.append(icon, text, key);
    button.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        openPisiGlobalSearch();
    });
    frame.insertBefore(button, controls);

    syncPisiTitleBarProject();
    syncPisiTitleBarSearch();
    document.addEventListener('pisi:project-loaded', (event) => syncPisiTitleBarProject(event.detail?.folderPath));
    // The search box shows the shortcut as the user set it in Shortcuts; it is read again on hover.
    button.addEventListener('pointerenter', syncPisiTitleBarSearch);
    window.pisiI18n?.onLanguageChanged?.(syncPisiTitleBarSearch);
}

const moduleApi = {};
Object.defineProperties(moduleApi, {
    setupPisiTitleBar: {
        enumerable: true,
        get() {
            return setupPisiTitleBar;
        }
    },
    getPisiProjectDisplayName: {
        enumerable: true,
        get() {
            return getPisiProjectDisplayName;
        }
    }
});

registerModule('shell.title-bar', moduleApi);

export { getPisiProjectDisplayName, setupPisiTitleBar };
