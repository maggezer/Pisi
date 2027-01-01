// The "Günlükler" sub-screen, opened from the Pisi tab's menu: the diary feed
// (diary-feed.mjs) on a page of its own. It is read again when it comes on
// screen and when a diary day changes from outside (sync).

import { h } from '../../ui/dom.mjs';
import { createDiaryFeed } from './diary-feed.mjs';

/** Options: createDiaryFeed. */
export function createDiariesScreen(options) {
    const feed = createDiaryFeed(options);
    const scroll = h('div', { class: 'pisi-diaries-scroll', dataset: { diaries: 'scroll' } }, feed.element);
    const element = h('section', { class: 'pisi-screen pisi-diaries', dataset: { screen: 'diaries' } }, scroll);
    feed.setScroller(scroll);

    return {
        element,
        update: feed.update,

        /** On screen: read again from the newest day. */
        attach: () => void feed.reload(),

        /** A diary day changed outside the app (sync): the feed is read again. */
        handleExternal(key) {
            if (String(key).startsWith('diary/') && element.isConnected) void feed.reload();
        },

        destroy: feed.destroy
    };
}
