// The Notes tab (docs/mobile-plan.md M7): a search field and the project's
// tree as on the desktop (note-tree.mjs); a search shows its results as a flat
// list instead. Like the Tasks tab it is built once and
// updated in place, so the search being typed survives the redraws around it.
// The list draws only the rows on screen. A note's row is plain: its title and
// two lines of text (G7, G8).

import { PISI_RELATIONSHIP_STORE_KEY } from '../../data/map-repo.mjs';
import { renderButton, renderFab } from '../../ui/button.mjs';
import { h } from '../../ui/dom.mjs';
import { renderSearchField, renderTextField } from '../../ui/field.mjs';
import { icon } from '../../ui/icons.mjs';
import { renderEmptyState } from '../../ui/list.mjs';
import { renderSheet } from '../../ui/overlay.mjs';
import { createVirtualList } from '../../ui/virtual-list.mjs';
import { findNotes, getNotePreview } from './list-model.mjs';
import { buildNoteTree, getMapBranch, listTreeRows } from './note-tree.mjs';

export const PISI_OVERLAY_NEW_NOTE = 'notes-new';
// Deeper rows are not moved further in: the title needs the room.
const MAX_INDENT = 5;
const ROW_FIELDS = ['type', 'level', 'title', 'note', 'expandable', 'open'];

/**
 * `project` is the data layer (null in a bare shell). The app owns
 * navigation: `onOpenNote({ path, title })` opens a note, `onOpenOverlay` / `onCloseOverlay` the sheet that asks
 * for a new note's title. `preferences` keeps the open branches of the tree.
 */
export function createNotesScreen({ project = null, snackbar, preferences = null, onOpenNote, onOpenOverlay, onCloseOverlay, onError = () => {} }) {
    const element = h('section', { class: 'pisi-screen pisi-notes', dataset: { screen: 'notes' } });
    const state = { query: '' };
    const open = new Set(preferences?.getNoteTreeOpen() ?? []);
    // The open maps as read (`key → getMapBranch()`) and the rows as drawn: a row that stays the same is not drawn again.
    const branches = new Map();
    let rows = new Map();
    let readingMaps = false;
    // What the next pass over the open maps reads: 'all', the 'missing' ones, or null for no pass.
    let wantedRead = null;
    let context = null;
    let parts = null;
    let dirty = true;
    let newSheet = null;
    let creating = false;

    function renderCard({ id, note }) {
        const { t } = context;
        const preview = getNotePreview(note);
        return h(
            'button',
            {
                type: 'button',
                class: 'pisi-note-card',
                dataset: { note: note.key, row: id },
                onClick: () => onOpenNote({ path: note.key, title: note.title })
            },
            h('span', { class: 'pisi-note-card-title' }, note.title || t('notes.untitled')),
            h('span', { class: `pisi-note-card-preview${preview ? '' : ' pisi-note-card-empty'}` }, preview || t('notes.emptyNote'))
        );
    }

    function renderToggle(row, attributes, ...children) {
        return h(
            'button',
            { type: 'button', 'aria-expanded': row.open ? 'true' : 'false', ...attributes, onClick: () => toggle(row.id) },
            icon(row.open ? 'chevron-down' : 'chevron-right'),
            children
        );
    }

    function renderRow(row) {
        const { t } = context;
        let content;
        if (row.type === 'note') {
            content = [renderCard(row)];
            if (row.expandable) {
                const label = `${row.note.title || t('notes.untitled')}, ${t('notes.tree.children')}`;
                content.push(renderToggle(row, { class: 'pisi-tree-children', 'aria-label': label, dataset: { toggle: row.id } }));
            }
        } else if (row.expandable) {
            content = renderToggle(
                row,
                { class: 'pisi-tree-branch', 'aria-label': `${row.title}, ${t(`notes.tree.${row.type}`)}`, dataset: { toggle: row.id, kind: row.type } },
                icon(row.type === 'map' ? 'maps' : 'folder'),
                h('span', { class: 'pisi-tree-branch-title' }, row.title)
            );
        } else content = h('p', { class: 'pisi-tree-message' }, t(row.type === 'empty' ? 'notes.tree.emptyMap' : 'notes.tree.mapFailed'));
        return h('div', { class: 'pisi-tree-row', style: `--pisi-tree-level:${Math.min(row.level, MAX_INDENT)}` }, content);
    }

    /** Opens or closes a folder, a map or a note with notes under it. */
    function toggle(id) {
        if (!open.delete(id)) open.add(id);
        preferences?.setNoteTreeOpen(open);
        const hadFocus = element.contains(element.ownerDocument.activeElement);
        draw();
        void readOpenMaps({ missingOnly: true });
        if (hadFocus) [...element.querySelectorAll('[data-toggle]')].find((button) => button.dataset.toggle === id)?.focus({ preventScroll: true });
    }

    /**
     * Reads the open maps for the tree, one pass at a time: changes that come
     * during a pass (a sync writes many files) are read together in the next.
     * A map that cannot be read says so in its place.
     */
    async function readOpenMaps({ missingOnly = false } = {}) {
        if (!project) return;
        wantedRead = missingOnly ? (wantedRead ?? 'missing') : 'all';
        if (readingMaps) return;
        readingMaps = true;
        try {
            while (wantedRead) {
                const all = wantedRead === 'all';
                wantedRead = null;
                const keys = project.index
                    .getMaps()
                    .map((map) => map.key)
                    .filter((key) => open.has(key));
                for (const key of [...branches.keys()]) if (!keys.includes(key)) branches.delete(key);
                const wanted = keys.filter((key) => all || !branches.has(key));
                for (const key of wanted) {
                    try {
                        branches.set(key, getMapBranch(await project.maps.read(key)));
                    } catch (error) {
                        onError(error);
                        branches.set(key, null);
                    }
                }
                if (wanted.length && context) draw();
            }
        } finally {
            readingMaps = false;
        }
    }

    /** The rows with the objects of the last draw where nothing in them changed (the virtual list keeps those as they are). */
    function keepRows(next) {
        const kept = next.map((row) => {
            const old = rows.get(row.id);
            return old && ROW_FIELDS.every((field) => old[field] === row[field]) ? old : row;
        });
        rows = new Map(kept.map((row) => [row.id, row]));
        return kept;
    }

    function build() {
        const { t } = context;
        const search = renderSearchField({
            id: 'pisi-notes-search',
            label: t('notes.search'),
            placeholder: t('notes.search'),
            value: state.query,
            clearLabel: t('notes.clearSearch'),
            onInput(value) {
                state.query = value;
                draw();
                parts.scroller?.scrollTo?.({ top: 0 });
            }
        });
        const list = createVirtualList({ label: t('tab.notes'), renderRow, isShort: (row) => row.type !== 'note' });
        // The rows are drawn in the new language.
        rows = new Map();
        const empty = h('div', { class: 'pisi-notes-empty', dataset: { notes: 'empty' }, hidden: true });
        parts?.list.destroy();
        parts = { search, list, empty, scroller: parts?.scroller ?? null };
        element.replaceChildren(h('div', { class: 'pisi-notes-top' }, search), list.element, empty);
    }

    function draw() {
        const { t } = context;
        dirty = false;
        const searching = Boolean(state.query.trim());
        const notes = findNotes({ notes: project?.notes.list() ?? [], query: state.query, search: project?.search.query });
        const list = keepRows(
            searching
                ? notes.map((note) => ({ id: note.key, type: 'note', level: 0, note, expandable: false, open: false }))
                : listTreeRows(buildNoteTree({ notes, maps: project?.index.getMaps() ?? [] }), { open, branches, getNote: project?.index.getNote })
        );
        parts.list.setItems(list);
        parts.list.element.hidden = !list.length;

        parts.empty.hidden = Boolean(list.length);
        if (!list.length) {
            parts.empty.replaceChildren(
                renderEmptyState({
                    icon: searching ? 'search' : 'notes',
                    title: searching ? t('notes.noResults') : t('notes.empty.notes'),
                    note: searching ? null : t('notes.emptyNoteHint')
                })
            );
        }
    }

    const stop = project?.index.subscribe(() => {
        // Off screen nothing is drawn; the list is brought up to date when the tab is opened again.
        if (context && element.isConnected) {
            draw();
            void readOpenMaps();
        } else dirty = true;
    });

    async function createNote(title) {
        if (creating || !title.trim()) return;
        creating = true;
        try {
            const result = await project.notes.create({ title });
            if (!result.ok) return;
            onCloseOverlay();
            onOpenNote({ path: result.key, title: result.data.pisi.title });
        } catch (error) {
            onError(error);
            snackbar.show({ message: context.t('notes.createFailed') });
        } finally {
            creating = false;
        }
    }

    function renderNewSheet() {
        const { t } = context;
        if (newSheet?.t === t) return newSheet.element;
        let title = '';
        const submit = renderButton({
            label: t('notes.create'),
            variant: 'primary',
            block: true,
            disabled: true,
            dataset: { action: 'create-note' },
            onClick: () => createNote(title)
        });
        const field = renderTextField({
            id: 'pisi-new-note-title',
            label: t('notes.titleLabel'),
            hint: t('notes.titleHint'),
            onInput(value) {
                title = value;
                submit.disabled = !value.trim();
            }
        });
        const input = field.querySelector('input');
        input.dataset.autofocus = '';
        input.setAttribute('enterkeyhint', 'done');
        input.setAttribute('maxlength', '120');
        input.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            void createNote(title);
        });
        const sheet = renderSheet({
            id: PISI_OVERLAY_NEW_NOTE,
            title: t('notes.new'),
            closeLabel: t('action.close'),
            onClose: onCloseOverlay,
            children: h('div', { class: 'pisi-sheet-form' }, field, submit)
        });
        newSheet = { t, element: sheet };
        return sheet;
    }

    return {
        element,

        /** Draws the screen for `{ t, locale, today }`. Only what changed is touched. */
        update(next) {
            const rebuilt = !context || context.t !== next.t;
            const todayChanged = !context || context.today !== next.today;
            context = next;
            if (rebuilt) build();
            if (!rebuilt && !todayChanged && !dirty) return;
            const stale = dirty;
            draw();
            if (stale) void readOpenMaps();
        },

        /** The screen is in the document again, inside `scroller`: the list can measure itself. */
        attach(scroller) {
            parts.scroller = scroller;
            parts.list.attach(scroller);
        },

        /** The floating "new note" button; null when there is no project to write to. */
        renderFab() {
            if (!project || !context) return null;
            return renderFab({
                icon: 'plus',
                label: context.t('notes.new'),
                extended: true,
                dataset: { action: 'new-note' },
                onClick: () => onOpenOverlay(PISI_OVERLAY_NEW_NOTE)
            });
        },

        /** The relationships changed outside the app (sync): they say which note is under which. */
        handleExternal(key) {
            if (key !== PISI_RELATIONSHIP_STORE_KEY) return;
            if (context && element.isConnected) void readOpenMaps();
            else dirty = true;
        },

        /** The sheet for one of this screen's overlay ids, or null when the id is not ours. */
        renderOverlay(id) {
            if (id !== PISI_OVERLAY_NEW_NOTE || !context) {
                newSheet = null;
                return null;
            }
            return renderNewSheet();
        },

        /** Selector of the control that opened an overlay of this screen; focus returns to it. */
        getOverlayOpener: (id) => (id === PISI_OVERLAY_NEW_NOTE ? '[data-action="new-note"]' : null),

        destroy() {
            stop?.();
            parts?.list.destroy();
        }
    };
}
