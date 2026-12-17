import * as fs from 'node:fs';
import { modules, registerMainModule } from '../module-registry.js';
import { PISI_DIARY_FEED_PAGE_SIZE, getPisiDiaryFeedHtml, getPisiDiaryFeedPage, isPisiDiaryFeedHtmlEmpty } from '../../shared/diary-feed.mjs';

// diary.feed.v1: the diary feed (shared/diary-feed.mjs), every diary day newest
// first with only what the user wrote. Read-only: the files are read as they
// are on disk and nothing is written, not even missing metadata. Days with
// nothing to show are skipped; up to MAX_SCANNED files are read per call, so
// a page may come back short with `next` set.

const domain = modules['main.domainCommandQuery'];
const documentStore = modules['main.documentStore'];
const MAX_SCANNED = 400;

async function readPisiDiaryFeedDay(projectFolder, date) {
    const fullPath = documentStore.getPisiDiaryNodePath(projectFolder, date);
    let data;
    try {
        data = JSON.parse(await fs.promises.readFile(fullPath, 'utf8'));
    } catch (error) {
        if (error?.code === 'ENOENT') return null;
        return { date, path: fullPath, html: '', unreadable: true };
    }
    if (!data || typeof data !== 'object' || typeof data.content !== 'string') return { date, path: fullPath, html: '', unreadable: true };
    const html = getPisiDiaryFeedHtml(data.content);
    return isPisiDiaryFeedHtmlEmpty(html) ? null : { date, path: fullPath, html };
}

/** `{ ok, days: [{ date, path, html, unreadable? }], next }`: the next days of the feed before `payload.before`. */
async function readPisiDiaryFeed(payload = {}) {
    const projectFolder = globalThis.activeProjectFolder;
    if (!projectFolder) return { ok: false, code: 'NO_PROJECT', error: 'Açık proje yok.' };
    const listed = documentStore.listPisiDiaryDates(projectFolder);
    if (!listed.ok) return { ok: false, error: listed.error };
    const limit = Math.max(1, Math.min(100, Math.floor(Number(payload.limit)) || PISI_DIARY_FEED_PAGE_SIZE));
    const days = [];
    let before = payload.before ?? null;
    let scanned = 0;
    let next = null;
    do {
        const page = getPisiDiaryFeedPage(listed.dates, { before, limit: limit - days.length });
        for (const day of await Promise.all(page.dates.map((date) => readPisiDiaryFeedDay(projectFolder, date)))) {
            if (day) days.push(day);
        }
        scanned += page.dates.length;
        next = page.next;
        before = next;
    } while (next && days.length < limit && scanned < MAX_SCANNED);
    return { ok: true, days, next };
}

registerMainModule('main.diaryFeedDomain', {});
domain.registerPisiDomainQuery('diary.feed.v1', readPisiDiaryFeed);
