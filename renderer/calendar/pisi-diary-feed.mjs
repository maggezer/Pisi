import { registerModule } from '../core/module-registry.mjs';
import { registerPisiCommand } from '../core/pisi-command-registry.mjs';
import { getPisiNoteHeadingModel } from '../editor/pisi-note-heading-core.mjs';
import { PISI_DIARY_FEED_PAGE_SIZE } from '../../shared/diary-feed.mjs';
import { splitNoteBlocks } from '../../shared/note-blocks.mjs';

// The diary feed (shared/diary-feed.mjs): every diary day newest first, as one
// long read-only page with only what the user wrote (no task section). Like
// the task workspace it covers the center surfaces while it is open and has a
// tab of its own (renderPisiDiaryFeedTab); opening a note, a map or another
// tab closes it. A day's date opens that day's diary in the editor, where it
// is edited. A Sheet, drawing, file or rollup block is a card here: it is
// shown when the day is opened.

const PISI_DIARY_FEED_PLACEHOLDERS = Object.freeze({ sheet: 'Tablo', canvas: 'Çizim', file: 'Dosya', rollup: 'Toplama' });
// Requests that bring no day in a row before the feed gives up asking (each one reads up to 400 days on main).
const PISI_DIARY_FEED_MAX_EMPTY_REQUESTS = 5;

const pisiDiaryFeedState = { open: false, element: null, next: null, loading: false, done: false, generation: 0, urls: [], observer: null, styleLoaded: false };

const t = (value) => window.pisiI18n?.translate?.(value) || value;

function makePisiDiaryFeedElement(tag, className = '', text = '') {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
}

function ensurePisiDiaryFeedStyle() {
    if (pisiDiaryFeedState.styleLoaded || document.querySelector('link[data-pisi-diary-feed-style]')) return;
    pisiDiaryFeedState.styleLoaded = true;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'renderer/calendar/pisi-diary-feed.css';
    link.dataset.pisiDiaryFeedStyle = '1';
    document.head.appendChild(link);
}

function ensurePisiDiaryFeedElement() {
    if (pisiDiaryFeedState.element?.isConnected) return pisiDiaryFeedState.element;
    const host = document.getElementById('workspace');
    if (!host) return null;
    const element = makePisiDiaryFeedElement('section', 'pisi-diary-feed');
    element.id = 'pisi-diary-feed';
    element.hidden = true;
    element.setAttribute('aria-labelledby', 'pisi-diary-feed-title');
    const header = makePisiDiaryFeedElement('header', 'pisi-diary-feed-header');
    const title = makePisiDiaryFeedElement('h2', 'pisi-diary-feed-title');
    title.id = 'pisi-diary-feed-title';
    title.tabIndex = -1;
    const note = makePisiDiaryFeedElement('p', 'pisi-diary-feed-note');
    header.append(title, note);
    const list = makePisiDiaryFeedElement('div', 'pisi-diary-feed-list');
    list.setAttribute('role', 'feed');
    list.setAttribute('aria-labelledby', 'pisi-diary-feed-title');
    const message = makePisiDiaryFeedElement('p', 'pisi-diary-feed-message');
    message.setAttribute('role', 'status');
    message.hidden = true;
    const more = makePisiDiaryFeedElement('button', 'pisi-diary-feed-more');
    more.type = 'button';
    more.dataset.pisiDiaryFeedAction = 'more';
    more.hidden = true;
    more.addEventListener('click', () => void loadPisiDiaryFeedPage());
    element.append(header, list, message, more);
    element.addEventListener('click', handlePisiDiaryFeedClick);
    host.appendChild(element);
    pisiDiaryFeedState.element = element;
    return element;
}

function applyPisiDiaryFeedTexts() {
    const element = pisiDiaryFeedState.element;
    if (!element) return;
    element.querySelector('.pisi-diary-feed-title').textContent = t('Günlükler');
    element.querySelector('.pisi-diary-feed-note').textContent = t('Bütün günlükler, yeniden eskiye. Düzenlemek için günün tarihine tıklayın.');
    element.querySelector('.pisi-diary-feed-more').textContent = t('Daha eski günlükler');
    element.querySelectorAll('[data-pisi-diary-feed-date]').forEach((button) => {
        button.textContent = formatPisiDiaryFeedDay(button.dataset.pisiDiaryFeedDate);
        button.title = t('Bu günü aç');
    });
}

function formatPisiDiaryFeedDay(date) {
    const language = window.pisiI18n?.getLanguage?.() === 'eng' ? 'eng' : 'tr';
    return getPisiNoteHeadingModel({ path: `diary/${date}.node`, language }).title;
}

function handlePisiDiaryFeedClick(event) {
    const target = event.target instanceof Element ? event.target.closest('[data-pisi-diary-feed-date], [data-pisi-diary-feed-open]') : null;
    if (!target) return;
    event.preventDefault();
    void window.openPisiDiaryForDate?.(target.dataset.pisiDiaryFeedDate || target.dataset.pisiDiaryFeedOpen);
}

/** A block the feed does not draw becomes a card that opens its day. */
function makePisiDiaryFeedPlaceholder(date, label) {
    const card = makePisiDiaryFeedElement('button', 'pisi-diary-feed-placeholder', `${t(label)} · ${t('günü açınca görünür')}`);
    card.type = 'button';
    card.dataset.pisiDiaryFeedOpen = date;
    return card;
}

async function loadPisiDiaryFeedImage(img, nodePath, generation) {
    const reference = img.getAttribute('data-pisi-image-asset');
    img.removeAttribute('src');
    const read = await window.pisiDomain?.query?.('editor.asset.read.v1', { nodePath, reference }).catch(() => null);
    if (generation !== pisiDiaryFeedState.generation || !img.isConnected) return;
    const frame = img.closest('.pisi-image-block');
    if (!read?.ok) {
        if (frame) frame.dataset.pisiImageState = 'missing';
        return;
    }
    const url = URL.createObjectURL(new Blob([read.bytes], { type: read.mime }));
    pisiDiaryFeedState.urls.push(url);
    img.src = url;
    if (frame) frame.dataset.pisiImageState = 'ready';
}

function renderPisiDiaryFeedBody(day, generation) {
    const body = makePisiDiaryFeedElement('div', 'pisi-diary-feed-body');
    if (day.unreadable) {
        body.append(makePisiDiaryFeedElement('p', 'pisi-diary-feed-unreadable', t('Bu günlük okunamadı.')));
        return body;
    }
    const sanitize = window.sanitizePisiEditorHtml;
    if (typeof sanitize !== 'function') return body;
    // Block by block (shared/note-blocks.mjs), so that a block the feed does not draw is known before sanitizing.
    for (const segment of splitNoteBlocks(day.html)) {
        if (segment.kind === 'comment') continue;
        const label = PISI_DIARY_FEED_PLACEHOLDERS[segment.blockType];
        if (label) {
            body.append(makePisiDiaryFeedPlaceholder(day.date, label));
            continue;
        }
        const holder = document.createElement('template');
        holder.innerHTML = sanitize(segment.html);
        body.append(holder.content);
    }
    body.querySelectorAll('[contenteditable]').forEach((element) => element.removeAttribute('contenteditable'));
    body.querySelectorAll('img[data-pisi-image-asset]').forEach((img) => void loadPisiDiaryFeedImage(img, day.path, generation));
    return body;
}

function renderPisiDiaryFeedDay(day, generation) {
    const article = makePisiDiaryFeedElement('article', 'pisi-diary-feed-day');
    article.dataset.date = day.date;
    article.setAttribute('aria-labelledby', `pisi-diary-feed-day-${day.date}`);
    const heading = makePisiDiaryFeedElement('h3', 'pisi-diary-feed-day-heading');
    const button = makePisiDiaryFeedElement('button', 'pisi-diary-feed-date', formatPisiDiaryFeedDay(day.date));
    button.type = 'button';
    button.id = `pisi-diary-feed-day-${day.date}`;
    button.title = t('Bu günü aç');
    button.dataset.pisiDiaryFeedDate = day.date;
    heading.appendChild(button);
    article.append(heading, renderPisiDiaryFeedBody(day, generation));
    return article;
}

function showPisiDiaryFeedMessage(text) {
    const message = pisiDiaryFeedState.element?.querySelector('.pisi-diary-feed-message');
    if (!message) return;
    message.textContent = text || '';
    message.hidden = !text;
}

function updatePisiDiaryFeedFooter() {
    const element = pisiDiaryFeedState.element;
    if (!element) return;
    const more = element.querySelector('.pisi-diary-feed-more');
    more.hidden = pisiDiaryFeedState.done;
    more.disabled = pisiDiaryFeedState.loading;
    element.querySelector('.pisi-diary-feed-list').setAttribute('aria-busy', pisiDiaryFeedState.loading ? 'true' : 'false');
}

/** Appends the next days of the feed. */
async function loadPisiDiaryFeedPage() {
    if (!pisiDiaryFeedState.open || pisiDiaryFeedState.loading || pisiDiaryFeedState.done) return false;
    const generation = pisiDiaryFeedState.generation;
    const list = pisiDiaryFeedState.element.querySelector('.pisi-diary-feed-list');
    pisiDiaryFeedState.loading = true;
    updatePisiDiaryFeedFooter();
    let added = 0;
    try {
        for (let request = 0; request < PISI_DIARY_FEED_MAX_EMPTY_REQUESTS && !added; request += 1) {
            const result = await window.pisiDomain?.query?.('diary.feed.v1', { before: pisiDiaryFeedState.next, limit: PISI_DIARY_FEED_PAGE_SIZE });
            if (generation !== pisiDiaryFeedState.generation) return false;
            if (!result?.ok) {
                showPisiDiaryFeedMessage(t('Günlükler okunamadı.'));
                pisiDiaryFeedState.done = true;
                return false;
            }
            for (const day of result.days) list.appendChild(renderPisiDiaryFeedDay(day, generation));
            added += result.days.length;
            pisiDiaryFeedState.next = result.next;
            if (!result.next) pisiDiaryFeedState.done = true;
            if (pisiDiaryFeedState.done) break;
        }
        showPisiDiaryFeedMessage(list.childElementCount ? '' : t('Henüz yazılmış bir günlük yok.'));
        return added > 0;
    } finally {
        if (generation === pisiDiaryFeedState.generation) {
            pisiDiaryFeedState.loading = false;
            updatePisiDiaryFeedFooter();
            observePisiDiaryFeedEnd();
        }
    }
}

// Scrolling to the end of the feed loads the next days; the button stays for the keyboard.
function observePisiDiaryFeedEnd() {
    const element = pisiDiaryFeedState.element;
    if (!element || typeof IntersectionObserver !== 'function') return;
    pisiDiaryFeedState.observer ??= new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void loadPisiDiaryFeedPage();
    });
    pisiDiaryFeedState.observer.disconnect();
    if (pisiDiaryFeedState.open && !pisiDiaryFeedState.done) pisiDiaryFeedState.observer.observe(element.querySelector('.pisi-diary-feed-more'));
}

function revokePisiDiaryFeedImages() {
    for (const url of pisiDiaryFeedState.urls.splice(0)) URL.revokeObjectURL(url);
}

/** Reads the feed again from its newest day. */
function reloadPisiDiaryFeed() {
    if (!pisiDiaryFeedState.element) return Promise.resolve(false);
    pisiDiaryFeedState.generation += 1;
    pisiDiaryFeedState.next = null;
    pisiDiaryFeedState.done = false;
    pisiDiaryFeedState.loading = false;
    revokePisiDiaryFeedImages();
    pisiDiaryFeedState.element.querySelector('.pisi-diary-feed-list').replaceChildren();
    showPisiDiaryFeedMessage('');
    return loadPisiDiaryFeedPage();
}

function openPisiDiaryFeed() {
    if (!window.currentProjectFolder) {
        window.showProjectModal?.();
        return false;
    }
    const element = ensurePisiDiaryFeedElement();
    if (!element) return false;
    ensurePisiDiaryFeedStyle();
    window.closePisiTaskWorkspace?.();
    pisiDiaryFeedState.open = true;
    element.hidden = false;
    document.getElementById('workspace')?.classList.add('pisi-diary-feed-open');
    applyPisiDiaryFeedTexts();
    window.renderPisiOpenTabs?.();
    void reloadPisiDiaryFeed();
    element.querySelector('.pisi-diary-feed-title')?.focus?.();
    return true;
}

function closePisiDiaryFeed() {
    if (!pisiDiaryFeedState.open) return false;
    pisiDiaryFeedState.open = false;
    pisiDiaryFeedState.generation += 1;
    pisiDiaryFeedState.loading = false;
    pisiDiaryFeedState.observer?.disconnect();
    revokePisiDiaryFeedImages();
    if (pisiDiaryFeedState.element) {
        pisiDiaryFeedState.element.hidden = true;
        pisiDiaryFeedState.element.querySelector('.pisi-diary-feed-list').replaceChildren();
    }
    document.getElementById('workspace')?.classList.remove('pisi-diary-feed-open');
    window.renderPisiOpenTabs?.();
    return true;
}

/** Adds the feed's tab to the tab bar while it is open (the only active tab then). Returns whether it did. */
function renderPisiDiaryFeedTab(tabsElement) {
    if (!pisiDiaryFeedState.open || !tabsElement) return false;
    tabsElement.querySelector('.center-tabs-empty')?.remove();
    for (const tab of tabsElement.querySelectorAll('.center-tab.active')) tab.classList.remove('active');
    const tab = makePisiDiaryFeedElement('div', 'center-tab pisi-diary-feed-tab active');
    tab.dataset.pisiTabKind = 'diary';
    tab.title = t('Günlükler');
    tab.append(makePisiDiaryFeedElement('span', 'center-tab-icon', '📖'), makePisiDiaryFeedElement('span', 'center-tab-title', t('Günlükler')));
    const close = makePisiDiaryFeedElement('button', 'center-tab-close', '×');
    close.type = 'button';
    close.title = t('Sekmeyi kapat');
    close.setAttribute('aria-label', t('Sekmeyi kapat'));
    close.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        closePisiDiaryFeed();
    });
    tab.appendChild(close);
    tabsElement.prepend(tab);
    return true;
}

document.addEventListener('pisi:workspace-navigation', () => closePisiDiaryFeed());
document.addEventListener('pisi:project-loaded', () => closePisiDiaryFeed());
document.addEventListener('pisi:language-changed', () => applyPisiDiaryFeedTexts());

registerPisiCommand({
    id: 'diary.feed',
    label: 'Günlükleri aç',
    description: 'Bütün günlükleri yeniden eskiye tek bir sayfada okuyun.',
    category: 'Gezinme',
    handler: openPisiDiaryFeed
});

const moduleApi = {
    openPisiDiaryFeed,
    closePisiDiaryFeed,
    reloadPisiDiaryFeed,
    renderPisiDiaryFeedTab
};

registerModule('calendar.diary-feed', moduleApi);

export { openPisiDiaryFeed, closePisiDiaryFeed, reloadPisiDiaryFeed, renderPisiDiaryFeedTab };
