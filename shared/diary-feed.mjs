// The diary feed: every diary day one after another, newest first, as one
// long read-only page (desktop "Günlükler" tab, mobile "Günlükler" screen).
// Only what the user wrote is shown. The day's task section (§3.2.2), a task
// block that is still in the day (it moves out when the day is saved) and the
// managed section of an old diary (PISI_DIARY_MANAGED_START…END and the
// heading above it) are drawn from tasks.json elsewhere and are left out. A
// day with nothing else in it is not in the feed. Nothing here writes.

import { normalizePisiDiaryIsoDate } from './diary-rules.mjs';
import { htmlToText, splitNoteBlocks } from './note-blocks.mjs';

export const PISI_DIARY_FEED_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;
const MANAGED_START = 'PISI_DIARY_MANAGED_START';
const MANAGED_END = 'PISI_DIARY_MANAGED_END';
// Elements that show something even without text.
const MEDIA = /<(?:img|canvas|table|hr|svg|video|audio)\b/i;
const MEDIA_TYPES = new Set(['image', 'canvas', 'sheet', 'file', 'divider', 'rollup']);

const isTaskSegment = (segment) => segment.blockType === 'diary-tasks' || (segment.blockType === 'task' && Boolean(segment.taskId));

/**
 * The part of a diary note's HTML that the feed shows, its other bytes as
 * they are: the note without its task section, task blocks and old managed
 * section, with the white space around it trimmed. Markup that cannot be
 * followed is kept whole, so nothing the user wrote is hidden.
 */
export function getPisiDiaryFeedHtml(html) {
    const kept = [];
    let managed = false;
    for (const segment of splitNoteBlocks(html)) {
        if (segment.kind === 'comment' && segment.html.includes(MANAGED_START)) {
            managed = true;
            // The heading right above the managed section belongs to it.
            while (kept.length && kept.at(-1).kind === 'text' && !kept.at(-1).html.trim()) kept.pop();
            if (kept.at(-1)?.blockType === 'diary-heading') kept.pop();
            continue;
        }
        if (managed) {
            if (segment.kind === 'comment' && segment.html.includes(MANAGED_END)) managed = false;
            continue;
        }
        if (isTaskSegment(segment)) continue;
        kept.push(segment);
    }
    return kept
        .map((segment) => segment.html)
        .join('')
        .trim();
}

/** Whether the feed part of a day (getPisiDiaryFeedHtml) shows nothing: no text and no image, drawing, table, file or line. */
export function isPisiDiaryFeedHtmlEmpty(feedHtml) {
    for (const segment of splitNoteBlocks(feedHtml)) {
        if (segment.kind === 'comment') continue;
        if (MEDIA_TYPES.has(segment.blockType) || MEDIA.test(segment.html)) return false;
        if (
            htmlToText(segment.html)
                .replace(/\u00a0/g, ' ')
                .trim()
        )
            return false;
    }
    return true;
}

/**
 * The days a feed page reads, newest first: the valid days of `dates` (any
 * order, repeats allowed) that come before `before` (a day, exclusive; none
 * for the first page), at most `limit`. `next` is the `before` of the
 * following page, or null when no older day is left.
 */
export function getPisiDiaryFeedPage(dates, { before = null, limit = PISI_DIARY_FEED_PAGE_SIZE } = {}) {
    const size = Math.max(1, Math.min(MAX_PAGE_SIZE, Math.floor(Number(limit)) || PISI_DIARY_FEED_PAGE_SIZE));
    const cursor = before === null || before === undefined ? null : normalizePisiDiaryIsoDate(before);
    if (cursor === null && before !== null && before !== undefined) return { dates: [], next: null };
    const days = Array.from(new Set((Array.isArray(dates) ? dates : []).map((date) => normalizePisiDiaryIsoDate(date)).filter(Boolean)))
        .filter((day) => cursor === null || day < cursor)
        .sort()
        .reverse();
    const page = days.slice(0, size);
    return { dates: page, next: days.length > size ? page.at(-1) : null };
}
