// The diary feed (shared/diary-feed.mjs): every diary day newest first, as one
// long read-only page with only what the user wrote (no task section; a day
// with only tasks is left out). It is shown in two places: the sub-screen
// opened from the Pisi tab's menu (index.mjs) and "Günlükler" in the Notes tab
// (screens/notes/index.mjs). A day's date opens that day on the Pisi tab, where it is written.
// Each day is drawn by the note editor in its read-only mode, so a desktop
// block looks as it does when the day is opened as a note; nothing is written.
//
// Built once and updated in place; its owner says when it is read again from
// the newest day (`reload`).

import { renderButton } from '../../ui/button.mjs';
import { formatDayTitle } from '../../ui/dates.mjs';
import { h } from '../../ui/dom.mjs';
import { renderEmptyState } from '../../ui/list.mjs';
import { getBlockLabel, renderProtectedBlock } from '../notes/block-views.mjs';
import { createNoteEditor } from '../notes/note-editor.mjs';

const PAGE_SIZE = 20;

/**
 * `onOpenDay(isoDate)` opens a day on the Pisi tab; `onOpenNote({ path, title })` follows a note link;
 * `fileOpener` (platform/file-opener.mjs) opens a web link in the phone's browser.
 */
export function createDiaryFeed({ project = null, fileOpener = null, onOpenDay, onOpenNote = () => {}, onError = () => {} }) {
    const document = globalThis.document;
    const intro = h('p', { class: 'pisi-diaries-intro' });
    const list = h('div', { class: 'pisi-diaries-list', role: 'feed', 'aria-busy': 'false' });
    const message = h('div', { class: 'pisi-diaries-message', role: 'status' });
    const more = h('div', { class: 'pisi-diaries-more' });
    const element = h('div', { class: 'pisi-diaries-feed' }, intro, list, message, more);
    // `days` is what is drawn; `next` the `before` of the next page (null at the end).
    const state = { days: [], next: null, loading: false, done: false, failed: false };
    let context = null;
    let drawnT = null;
    let token = 0;
    let destroyed = false;
    let observer = null;
    let scroller = null;
    // The days shown (`YYYY-MM-DD`), or null for all: the days a search found.
    let only = null;

    function drawDay(day) {
        const { t, locale, today } = context;
        const date = h(
            'button',
            {
                type: 'button',
                class: 'pisi-diaries-date',
                dataset: { day: day.date },
                'aria-label': `${formatDayTitle(day.date, locale, today)}, ${t('diaries.openDay')}`,
                onClick: () => onOpenDay(day.date)
            },
            formatDayTitle(day.date, locale, today)
        );
        let body;
        if (day.unreadable) body = h('p', { class: 'pisi-diaries-unreadable' }, t('diaries.unreadable'));
        else {
            body = createNoteEditor({
                document,
                content: day.html,
                readOnly: true,
                newBlockId: () => '',
                getLabel: (type) => getBlockLabel(t, type),
                renderProtected: (segment) =>
                    renderProtectedBlock(segment, {
                        t,
                        locale,
                        document,
                        loadAsset: (reference) => project.notes.readAsset(day.key, day.data, reference),
                        // The feed holds no task block (shared/diary-feed.mjs); an old one is drawn as nothing.
                        addTask: () => {}
                    }),
                onChange: () => {},
                onLink: (node) => void openLink(node)
            }).element;
        }
        return h(
            'article',
            { class: 'pisi-diaries-day', dataset: { date: day.date }, 'aria-label': formatDayTitle(day.date, locale, today) },
            h('h2', { class: 'pisi-diaries-day-heading' }, date),
            body
        );
    }

    async function openLink(node) {
        const id = node.attributes['data-pisi-node-id'];
        if (!id) {
            if (node.attributes.href) await fileOpener?.openUrl?.(String(node.attributes.href));
            return;
        }
        await project.index.build();
        const target = project.index.findNoteById(id);
        if (target) onOpenNote({ path: target.key, title: target.title });
    }

    function drawFooter() {
        const { t } = context;
        list.setAttribute('aria-busy', state.loading ? 'true' : 'false');
        if (state.failed) message.replaceChildren(renderEmptyState({ icon: 'diaries', title: t('diaries.failed') }));
        else if (!state.days.length && !state.done) message.replaceChildren(renderEmptyState({ icon: 'diaries', title: t('diaries.loading') }));
        else if (!state.days.length) message.replaceChildren(renderEmptyState({ icon: 'diaries', title: t('diaries.empty'), note: t('diaries.emptyNote') }));
        else message.replaceChildren();
        more.replaceChildren(
            state.done || !state.days.length
                ? ''
                : renderButton({
                      label: t('diaries.more'),
                      variant: 'secondary',
                      disabled: state.loading,
                      dataset: { action: 'more' },
                      onClick: () => void loadMore()
                  })
        );
        watchEnd();
    }

    function drawAll() {
        drawnT = context.t;
        intro.textContent = context.t('diaries.intro');
        list.replaceChildren(...state.days.map(drawDay));
        drawFooter();
    }

    /** Appends the next days of the feed. */
    async function loadMore() {
        if (!project || state.loading || state.done) return;
        const current = token;
        state.loading = true;
        drawFooter();
        try {
            const page = await project.diary.readFeed({ before: state.next, limit: PAGE_SIZE, only });
            if (destroyed || current !== token) return;
            state.days.push(...page.days);
            state.next = page.next;
            state.done = !page.next;
            if (context) list.append(...page.days.map(drawDay));
        } catch (error) {
            onError(error);
            if (destroyed || current !== token) return;
            state.failed = true;
            state.done = true;
        }
        state.loading = false;
        if (context) drawFooter();
        // A page that brought no day (only task days) goes on to the next one.
        if (!state.done && !state.days.length) void loadMore();
    }

    /** Reads the feed again from the newest day; `days` narrows it to those days. */
    function reload(days = null) {
        only = days;
        token += 1;
        Object.assign(state, { days: [], next: null, loading: false, done: !project, failed: false });
        if (context) drawAll();
        return loadMore();
    }

    // Scrolling to the end loads the next days; the button stays for a screen reader and the keyboard.
    function watchEnd() {
        const Observer = element.ownerDocument.defaultView?.IntersectionObserver;
        if (typeof Observer !== 'function') return;
        observer ??= new Observer((entries) => entries.some((entry) => entry.isIntersecting) && void loadMore(), { root: scroller });
        observer.disconnect();
        if (!state.done && !state.loading && state.days.length) observer.observe(more);
    }

    return {
        element,

        update(next) {
            context = next;
            if (drawnT !== context.t) drawAll();
        },

        /** `next` is the element that scrolls the feed. */
        setScroller(next) {
            if (scroller === next) return;
            scroller = next;
            observer?.disconnect();
            observer = null;
            if (context) watchEnd();
        },

        reload,

        destroy() {
            destroyed = true;
            observer?.disconnect();
        }
    };
}
