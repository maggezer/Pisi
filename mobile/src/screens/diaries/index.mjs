// The Diary tab: a search field and the diary feed (diary-feed.mjs), every
// written day on one page. A search leaves the days it found. A day is written
// on the Pisi tab; its title opens it there. Built once and updated in place,
// so the search being typed survives the redraws around it.

import { h } from '../../ui/dom.mjs';
import { renderSearchField } from '../../ui/field.mjs';
import { renderEmptyState } from '../../ui/list.mjs';
import { findDiaryDays, getDiaryDay } from '../notes/list-model.mjs';
import { createDiaryFeed } from './diary-feed.mjs';

/** Options: createDiaryFeed. */
export function createDiariesScreen(options) {
    const { project = null } = options;
    const element = h('section', { class: 'pisi-screen pisi-diaries', dataset: { screen: 'diaries' } });
    const feed = createDiaryFeed(options);
    let query = '';
    let context = null;
    let scroller = null;
    let empty = null;
    let dirty = true;
    // What the feed was read for; it is read again only when a day or the search changed.
    let feedKey = null;

    function build() {
        const { t } = context;
        const search = renderSearchField({
            id: 'pisi-diaries-search',
            label: t('diaries.search'),
            placeholder: t('diaries.search'),
            value: query,
            clearLabel: t('notes.clearSearch'),
            onInput(value) {
                query = value;
                draw();
                scroller?.scrollTo?.({ top: 0 });
            }
        });
        empty = h(
            'div',
            { class: 'pisi-notes-empty', dataset: { diaries: 'empty' }, hidden: true },
            renderEmptyState({ icon: 'search', title: t('diaries.noResults') })
        );
        element.replaceChildren(h('div', { class: 'pisi-notes-top' }, search), feed.element, empty);
    }

    function draw() {
        dirty = false;
        const searching = Boolean(query.trim());
        const days = findDiaryDays({ notes: project?.notes.list() ?? [], query, search: project?.search.query });
        const nothing = searching && !days.length;
        feed.element.hidden = nothing;
        empty.hidden = !nothing;
        if (nothing) return;
        feed.update(context);
        const key = `${context.today}\n${searching}\n${days.map((note) => `${note.key} ${note.updatedAt}`).join('\n')}`;
        if (key === feedKey) return;
        feedKey = key;
        void feed.reload(searching ? days.map(getDiaryDay) : null);
    }

    const stop = project?.index.subscribe(() => {
        // Off screen nothing is drawn; the feed is brought up to date when the tab is opened again.
        if (context && element.isConnected) draw();
        else dirty = true;
    });

    return {
        element,

        /** Draws the screen for `{ t, locale, today }`. Only what changed is touched. */
        update(next) {
            const rebuilt = !context || context.t !== next.t;
            const todayChanged = !context || context.today !== next.today;
            context = next;
            if (rebuilt) build();
            if (rebuilt || todayChanged || dirty) draw();
        },

        /** The screen is in the document again, inside `next`, which scrolls it. */
        attach(next) {
            scroller = next;
            feed.setScroller(next);
        },

        destroy() {
            stop?.();
            feed.destroy();
        }
    };
}
