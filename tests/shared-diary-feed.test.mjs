import test from 'node:test';
import assert from 'node:assert/strict';
import { PISI_DIARY_FEED_PAGE_SIZE, getPisiDiaryFeedHtml, getPisiDiaryFeedPage, isPisiDiaryFeedHtmlEmpty } from '../shared/diary-feed.mjs';
import { makePisiDiaryTaskSectionHtml } from '../shared/task-diary.mjs';
import { makePisiTaskBlockHtml } from '../shared/task-blocks.mjs';
import { PISI_DIARY_EMPTY_CONTENT } from '../shared/diary-rules.mjs';

const TASK = 'task_0b6a3c1e-0000-4000-8000-000000000001';
const paragraph = (id, text) => `<div class="pisi-editor-block" data-pisi-block-id="blk_${id}" data-pisi-block-type="paragraph">${text}</div>`;

test('akış günlüğün görev bölümünü ve görev bloklarını göstermez, gerisini bayt bayt korur', () => {
    const own = `${paragraph('a', 'Sabah <b>yürüyüş</b>')}\n<h2 class="pisi-editor-block" data-pisi-block-id="blk_b">Akşam</h2>`;
    const html = `${own}${makePisiTaskBlockHtml({ blockId: 'blk_t', taskId: TASK })}\n${makePisiDiaryTaskSectionHtml('2026-12-17', [TASK])}`;
    assert.equal(getPisiDiaryFeedHtml(html), own);
});

test('eski yönetilen bölüm ve üstündeki başlık akışa girmez', () => {
    const html = `${paragraph('a', 'Notum')}\n<h3>Görevler</h3>\n<!-- PISI_DIARY_MANAGED_START -->\n<div class="pisi-diary-managed-block">eski</div>\n<!-- PISI_DIARY_MANAGED_END -->\n${paragraph('z', 'Son')}`;
    assert.equal(getPisiDiaryFeedHtml(html), `${paragraph('a', 'Notum')}\n\n${paragraph('z', 'Son')}`);
});

test('boş gün: yeni günlüğün boş satırı ya da yalnız görev bölümü', () => {
    assert.equal(isPisiDiaryFeedHtmlEmpty(getPisiDiaryFeedHtml(PISI_DIARY_EMPTY_CONTENT)), true);
    assert.equal(isPisiDiaryFeedHtmlEmpty(getPisiDiaryFeedHtml(`${PISI_DIARY_EMPTY_CONTENT}${makePisiDiaryTaskSectionHtml('2026-12-17', [TASK])}`)), true);
    assert.equal(isPisiDiaryFeedHtmlEmpty(paragraph('a', '&nbsp; <br>')), true);
    assert.equal(isPisiDiaryFeedHtmlEmpty(paragraph('a', 'Merhaba')), false);
    assert.equal(
        isPisiDiaryFeedHtmlEmpty('<div class="pisi-editor-block pisi-image-block" data-pisi-block-id="blk_i"><img data-pisi-image-asset="a.png"></div>'),
        false
    );
    assert.equal(isPisiDiaryFeedHtmlEmpty('<div><hr></div>'), false);
});

test('okunamayan biçim gizlenmez', () => {
    const broken = '<div>kapanmamış <b>metin</div>';
    assert.equal(getPisiDiaryFeedHtml(broken), broken);
    assert.equal(isPisiDiaryFeedHtmlEmpty(broken), false);
});

test('sayfalar yeniden eskiye gider, geçersiz ve tekrar eden günler atlanır', () => {
    const dates = ['2026-12-01', '2026-12-17', 'x', '2026-02-30', '2026-12-03', '2026-12-17', '2025-01-05'];
    assert.deepEqual(getPisiDiaryFeedPage(dates, { limit: 2 }), { dates: ['2026-12-17', '2026-12-03'], next: '2026-12-03' });
    assert.deepEqual(getPisiDiaryFeedPage(dates, { before: '2026-12-03', limit: 2 }), { dates: ['2026-12-01', '2025-01-05'], next: null });
    assert.deepEqual(getPisiDiaryFeedPage(dates, { before: '2025-01-05' }), { dates: [], next: null });
    assert.deepEqual(getPisiDiaryFeedPage(dates, { before: 'bozuk' }), { dates: [], next: null });
    assert.equal(getPisiDiaryFeedPage([]).next, null);
    const many = Array.from({ length: 45 }, (_, index) => `2026-01-${String((index % 28) + 1).padStart(2, '0')}`);
    assert.equal(getPisiDiaryFeedPage(many).dates.length, Math.min(28, PISI_DIARY_FEED_PAGE_SIZE));
    assert.equal(getPisiDiaryFeedPage(many, { limit: 1000 }).dates.length, 28);
});
