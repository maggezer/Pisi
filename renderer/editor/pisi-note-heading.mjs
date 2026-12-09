import { registerModule } from '../core/module-registry.mjs';
import { getPisiNoteHeadingModel } from './pisi-note-heading-core.mjs';

// The note heading of the Tezhip editor (docs/design-plan.md TD3): above the
// text of the open note a small-caps line ("Not · 14 Kasım 2026", "Günlük"),
// the title in EB Garamond and a gold double rule with an almond. It only shows
// the title (renaming stays on the tab and in the Explorer) and is never part
// of the note's content. It is in the DOM under every appearance and drawn
// only under Tezhip (styles/40-editor.css), so dark and light stay as before (TV7).

let pisiNoteHeadingPath = '';

function pisiNoteHeadingTranslate(value) {
    return window.pisiI18n?.translate?.(value) || value;
}

function ensurePisiNoteHeading() {
    const wrapper = document.getElementById('center-node-editor');
    const content = document.getElementById('center-node-editor-content');
    if (!wrapper || !content) return null;
    let heading = document.getElementById('center-node-editor-heading');
    if (heading) return heading;

    heading = document.createElement('header');
    heading.id = 'center-node-editor-heading';
    heading.className = 'pisi-note-heading';
    heading.hidden = true;

    const eyebrow = document.createElement('p');
    eyebrow.className = 'pisi-note-heading-eyebrow';
    const label = document.createElement('span');
    label.className = 'pisi-note-heading-label';
    const date = document.createElement('span');
    date.className = 'pisi-note-heading-date';
    eyebrow.append(label, date);

    const title = document.createElement('h1');
    title.className = 'pisi-note-heading-title';
    title.dataset.pisiUserContent = '';

    const rule = document.createElement('div');
    rule.className = 'pisi-note-heading-rule';
    rule.setAttribute('aria-hidden', 'true');

    heading.append(eyebrow, title, rule);
    wrapper.insertBefore(heading, content);
    return heading;
}

function getPisiOpenTabTitle(notePath) {
    const tabs = window.getPisiOpenTabsState?.()?.openTabs || [];
    const tab = tabs.find((item) => window.pisiSameTabPath?.(item.path, notePath) ?? item.path === notePath);
    return tab?.title || '';
}

/** Draws the heading of the note open in the center editor; hides it when none is open. */
function syncPisiNoteHeading() {
    const heading = ensurePisiNoteHeading();
    if (!heading) return;
    const node = window.activeCenterNode || null;
    if (!node?.path) {
        heading.hidden = true;
        pisiNoteHeadingPath = '';
        return;
    }

    const model = getPisiNoteHeadingModel({
        path: node.path,
        title: getPisiOpenTabTitle(node.path) || node.metadata?.title || node.item?.metadata?.title || '',
        createdAt: node.metadata?.createdAt || '',
        language: window.pisiI18n?.getLanguage?.() === 'eng' ? 'eng' : 'tr',
        labels: { note: pisiNoteHeadingTranslate('Not'), diary: pisiNoteHeadingTranslate('Günlük') }
    });

    heading.hidden = false;
    heading.dataset.pisiNoteKind = model.kind;
    heading.querySelector('.pisi-note-heading-label').textContent = model.label;
    const date = heading.querySelector('.pisi-note-heading-date');
    date.textContent = model.date;
    date.hidden = !model.date;
    const title = heading.querySelector('.pisi-note-heading-title');
    if (title.textContent !== model.title) title.textContent = model.title;

    // Under Tezhip the editor scrolls as a whole (the heading with the text): a newly opened note starts at its top.
    if (pisiNoteHeadingPath !== node.path) {
        pisiNoteHeadingPath = node.path;
        const wrapper = document.getElementById('center-node-editor');
        if (wrapper) wrapper.scrollTop = 0;
    }
}

function setupPisiNoteHeading() {
    ensurePisiNoteHeading();
    document.addEventListener('pisi:active-node-changed', syncPisiNoteHeading);
    // A rename redraws the tabs with the new title.
    const tabs = document.getElementById('center-tabs');
    if (tabs) new MutationObserver(() => syncPisiNoteHeading()).observe(tabs, { childList: true });
    window.pisiI18n?.onLanguageChanged?.(() => syncPisiNoteHeading());
    syncPisiNoteHeading();
}

setupPisiNoteHeading();

const moduleApi = {};
Object.defineProperties(moduleApi, {
    syncPisiNoteHeading: {
        enumerable: true,
        get() {
            return syncPisiNoteHeading;
        }
    }
});

registerModule('editor.note-heading', moduleApi);
