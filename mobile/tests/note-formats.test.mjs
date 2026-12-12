// Desktop formats the note screen edits since pisi-error §5f: headings 4–5,
// quotes, code, styled spans, HTML entities, collapsed list items and the
// level of a list item; web links open in the phone's browser.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app/app.mjs';
import { PISI_NOTE_SAVE_DELAY_MS } from '../src/screens/notes/note.mjs';
import { createFileOpener, getPisiWebLinkUrl } from '../src/platform/file-opener.mjs';
import { readShownStyles } from '../src/screens/notes/inline-dom.mjs';
import { readSheetRows } from '../src/screens/notes/sheet-view.mjs';
import { NOW, createMemoryProject, noteFile, paragraph } from './data-helpers.mjs';
import { createFakePlatform, createFakeStorage, createFakeSystemTheme } from './helpers.mjs';

let app;
let root;

const SPAN = '<span class="pisi-inline-command-style" style="color: rgb(220, 38, 38); font-weight: 700;">kırmızı</span>';
const H4 = '<h4 class="pisi-editor-block" data-pisi-block-id="blk_h4" data-pisi-block-type="heading4" data-pisi-section-level="4">Alt başlık</h4>';
const QUOTE = '<blockquote class="pisi-editor-block" data-pisi-block-id="blk_q" data-pisi-block-type="quote">Söz uçar</blockquote>';
const CODE = '<pre class="pisi-editor-block" data-pisi-block-id="blk_k" data-pisi-block-type="code">a = 1;\n    b();</pre>';
const COLLAPSED =
    '<div class="pisi-editor-block pisi-bullet-has-children pisi-bullet-collapsed" data-pisi-block-id="blk_c" data-pisi-block-type="bullet" data-pisi-bullet-collapsed="true" data-pisi-bullet-has-children="true">Kapalı</div>';
const HIDDEN =
    '<div class="pisi-editor-block pisi-bullet-hidden" data-pisi-block-id="blk_d" data-pisi-block-type="bullet" data-pisi-bullet-indent="1" style="--pisi-bullet-indent:1;">Alt madde</div>';
const WEB = '<a href="https://example.com/yol?q=1">site</a>';
const BAD = '<a href="javascript:alert(1)">kötü</a>';
const CONTENT = [
    paragraph('blk_s', `Bak: ${SPAN} renk`),
    paragraph('blk_e', 'caf&eacute; &mdash; son'),
    H4,
    QUOTE,
    CODE,
    COLLAPSED,
    HIDDEN,
    paragraph('blk_w', `Adres: ${WEB} ve ${BAD}`)
].join('');
const FILES = { 'Biçim.node': noteFile({ id: 'node_f', title: 'Biçim', content: CONTENT }) };

const $ = (selector) => root.querySelector(selector);
const all = (selector) => [...root.querySelectorAll(selector)];
const blocks = () => all('.pisi-note-editor > .pisi-note-block');
const block = (type, index = 0) => blocks().filter((element) => element.dataset.type === type)[index];
const settle = () => vi.advanceTimersByTimeAsync(0);
const afterSave = () => vi.advanceTimersByTimeAsync(PISI_NOTE_SAVE_DELAY_MS + 1);
const stored = (driver) => JSON.parse(driver.snapshot()['Biçim.node']).content;
const writes = (driver) => driver.calls.filter(([name, , to]) => name === 'rename' && to === 'Biçim.node').length;
const press = (element, inputType) => element.dispatchEvent(new InputEvent('beforeinput', { inputType, bubbles: true, cancelable: true }));
const input = (element) => element.dispatchEvent(new Event('input', { bubbles: true }));
const tool = (id) => $(`[data-tool="${id}"]`);

async function start(files = FILES) {
    const memory = createMemoryProject(files);
    const fileOpener = createFileOpener({ native: false });
    app = createApp({
        root,
        platform: createFakePlatform(),
        storage: createFakeStorage(),
        systemTheme: createFakeSystemTheme(),
        deviceLanguage: 'tr-TR',
        project: memory.project,
        fileOpener,
        now: () => new Date(NOW)
    });
    await app.ready;
    app.router.selectTab('notes');
    app.router.openNote({ path: 'Biçim.node', title: 'Biçim' });
    await settle();
    return { ...memory, fileOpener };
}

/** The caret in `element` at `offset` of `node` (default: its last text node), or after its last child. */
function caretAt(element, { node = null, offset = null } = {}) {
    element.focus();
    const range = document.createRange();
    const text = node ?? [...element.childNodes].findLast((child) => child.nodeType === 3);
    if (text) range.setStart(text, offset ?? text.nodeValue.length);
    else range.setStart(element, 0);
    range.collapse(true);
    document.getSelection().removeAllRanges();
    document.getSelection().addRange(range);
}

beforeEach(() => {
    vi.useFakeTimers();
    root = document.createElement('div');
    document.body.append(root);
});

afterEach(() => {
    app?.destroy();
    app = null;
    root.remove();
    vi.useRealTimers();
});

describe('Not ekranı: masaüstü biçimleri (pisi-error §5f)', () => {
    it('başlık 4, alıntı, kod, biçimli span, HTML varlığı ve kapalı maddeler alan olarak açılır; açmak hiçbir şey yazmaz', async () => {
        const { driver } = await start();
        expect(blocks().map((element) => `${element.dataset.type}:${element.textContent}`)).toEqual([
            'paragraph:Bak: kırmızı renk',
            'paragraph:café — son',
            'heading4:Alt başlık',
            'quote:Söz uçar',
            'code:a = 1;\n    b();',
            'bullet:Kapalı',
            'bullet:Alt madde',
            'paragraph:Adres: site ve kötü'
        ]);
        expect(all('.pisi-note-protected')).toHaveLength(0);
        // The span shows its look; its opening tag is kept for writing back, never shown.
        const span = $('.pisi-note-span');
        expect([span.style.color, span.style.fontWeight]).toEqual(['rgb(220, 38, 38)', '700']);
        expect(block('bullet', 1).style.getPropertyValue('--pisi-note-indent')).toBe('1');
        await afterSave();
        expect(writes(driver)).toBe(0);
    });

    it('biçimli span içindeki yazı değişince span’ın açılış etiketi karakter karakter kalır; HTML varlığı karakter olarak yazılır', async () => {
        const { driver } = await start();
        const text = $('.pisi-note-span').firstChild;
        text.nodeValue = 'koyu kırmızı';
        input(block('paragraph', 0));
        const entity = block('paragraph', 1);
        entity.lastChild.nodeValue += '!';
        input(entity);
        await afterSave();
        expect(stored(driver)).toBe(
            CONTENT.replace(paragraph('blk_s', `Bak: ${SPAN} renk`), paragraph('blk_s', `Bak: ${SPAN.replace('>kırmızı<', '>koyu kırmızı<')} renk`)).replace(
                paragraph('blk_e', 'caf&eacute; &mdash; son'),
                paragraph('blk_e', 'café — son!')
            )
        );
    });

    it('kodda Enter aynı bloğa satır ekler, boş son satırda Enter bloktan çıkar; yapıştırılan satırlar ve girintileri kodda kalır', async () => {
        const { driver } = await start();
        const code = block('code');
        caretAt(code);
        expect(press(code, 'insertParagraph')).toBe(false);
        expect(blocks()).toHaveLength(8);
        const paste = new Event('paste', { bubbles: true, cancelable: true });
        paste.clipboardData = { getData: () => 'c();\n\n  d();\n' };
        code.dispatchEvent(paste);
        expect(code.textContent).toBe('a = 1;\n    b();c();  d();');
        await afterSave();
        expect(stored(driver)).toContain(
            '<pre class="pisi-editor-block" data-pisi-block-id="blk_k" data-pisi-block-type="code">a = 1;\n    b();<br>c();<br><br>  d();</pre>'
        );

        // Enter at the end makes an empty last line; Enter there leaves the block for a new paragraph.
        caretAt(code);
        press(code, 'insertParagraph');
        caretAt(code, { node: code, offset: code.childNodes.length - 1 });
        press(code, 'insertParagraph');
        expect(
            blocks()
                .map((element) => element.dataset.type)
                .slice(4, 6)
        ).toEqual(['code', 'paragraph']);
        expect(document.activeElement).toBe(blocks()[5]);
        await afterSave();
        expect(stored(driver)).toContain(
            '<pre class="pisi-editor-block" data-pisi-block-id="blk_k" data-pisi-block-type="code">a = 1;\n    b();<br>c();<br><br>  d();</pre><div class="pisi-editor-block"'
        );
    });

    it('alıntıda Enter satır ekler; boş alıntıda Enter ve satır başında silme onu paragraf yapar', async () => {
        const { driver } = await start();
        const quote = block('quote');
        caretAt(quote, { offset: 3 });
        press(quote, 'insertParagraph');
        expect(quote.innerHTML).toBe('Söz<br> uçar');
        caretAt(quote, { node: quote.firstChild, offset: 0 });
        press(quote, 'deleteContentBackward');
        expect(blocks()[3].dataset.type).toBe('paragraph');
        await afterSave();
        expect(stored(driver)).toContain('<div class="pisi-editor-block" data-pisi-block-id="blk_q" data-pisi-block-type="paragraph">Söz<br> uçar</div>');
    });

    it('başlık düğmesi H4 → H5 → paragraf götürür; kodda biçim düğmeleri kapalıdır', async () => {
        const { driver } = await start();
        caretAt(block('heading4'));
        expect(tool('heading').getAttribute('aria-label')).toBe('Başlık 4');
        tool('heading').click();
        expect(blocks()[2].dataset.type).toBe('heading5');
        expect(tool('heading').getAttribute('aria-label')).toBe('Başlık 5');
        await afterSave();
        expect(stored(driver)).toContain(
            '<h5 class="pisi-editor-block" data-pisi-block-id="blk_h4" data-pisi-block-type="heading5" data-pisi-section-level="4">Alt başlık</h5>'
        );
        tool('heading').click();
        expect(blocks()[2].dataset.type).toBe('paragraph');

        caretAt(block('code'));
        expect([tool('bold').disabled, tool('italic').disabled]).toEqual([true, true]);
    });

    it('madde düzeyi düğmelerle değişir ve masaüstü biçiminde yazılır; kapalı maddenin durum sınıfları kalır', async () => {
        const { driver } = await start();
        const collapsed = block('bullet', 0);
        caretAt(collapsed);
        expect([tool('outdent').hidden, tool('indent').hidden]).toEqual([false, false]);
        expect([tool('outdent').disabled, tool('indent').disabled]).toEqual([true, false]);
        tool('indent').click();
        tool('indent').click();
        expect(collapsed.style.getPropertyValue('--pisi-note-indent')).toBe('2');
        tool('outdent').click();
        expect(tool('outdent').disabled).toBe(false);
        await afterSave();
        expect(stored(driver)).toContain(
            '<div class="pisi-editor-block pisi-bullet-has-children pisi-bullet-collapsed" data-pisi-block-id="blk_c" data-pisi-block-type="bullet" data-pisi-bullet-indent="1" data-pisi-bullet-collapsed="true" data-pisi-bullet-has-children="true" style="--pisi-bullet-indent:1;">Kapalı</div>'
        );

        const hidden = block('bullet', 1);
        caretAt(hidden);
        tool('outdent').click();
        expect(tool('outdent').disabled).toBe(true);
        await afterSave();
        expect(stored(driver)).toContain(
            '<div class="pisi-editor-block pisi-bullet-hidden" data-pisi-block-id="blk_d" data-pisi-block-type="bullet">Alt madde</div>'
        );
        // Outside a bulleted list the level buttons are not there.
        caretAt(block('paragraph', 0));
        expect([tool('outdent').hidden, tool('indent').hidden]).toEqual([true, true]);
    });

    it('web bağlantısı telefonun tarayıcısında açılır; http(s) ya da mailto olmayan bağlantı açılmaz ve söylenir', async () => {
        const { fileOpener } = await start();
        const [web, bad] = all('.pisi-note-link');
        web.click();
        await settle();
        expect(fileOpener.openedUrls).toEqual(['https://example.com/yol?q=1']);
        bad.click();
        await settle();
        expect(fileOpener.openedUrls).toHaveLength(1);
        expect($('.pisi-snackbar-message')?.textContent).toBe('Bu bağlantı açılamadı.');
    });

    it('Sheet bloğu masaüstünün yazdığı hücrelerle salt okunur tablo olur; çok büyük tablo kesilir', () => {
        // The shape of tests/fixtures/desktop-project/Toplantı Notları.node.
        const sheet =
            '<table class="pisi-sheet-table" data-pisi-sheet="1"><thead><tr><th></th><th><span class="pisi-sheet-col-label">A</span><span class="pisi-sheet-col-resizer" aria-hidden="true"></span></th><th><span class="pisi-sheet-col-label">B</span></th></tr></thead>' +
            '<tbody><tr><th>1</th><td contenteditable="false" data-cell="A1">Kalem</td><td data-cell="B1">Tutar</td></tr><tr><th>2</th><td data-cell="A2">Alan <b>adı</b></td><td data-cell="B2">45</td></tr></tbody></table>';
        expect(readSheetRows(sheet)).toEqual({
            rows: [
                {
                    head: true,
                    cells: [
                        { text: '', header: true },
                        { text: 'A', header: true },
                        { text: 'B', header: true }
                    ]
                },
                {
                    head: false,
                    cells: [
                        { text: '1', header: true },
                        { text: 'Kalem', header: false },
                        { text: 'Tutar', header: false }
                    ]
                },
                {
                    head: false,
                    cells: [
                        { text: '2', header: true },
                        { text: 'Alan adı', header: false },
                        { text: '45', header: false }
                    ]
                }
            ],
            more: false
        });
        expect(readSheetRows(sheet, { limit: 2 })).toMatchObject({ more: true, rows: [{ head: true }, { head: false }] });
    });

    it('ekranda yalnız güvenli görünüm bildirimleri uygulanır; web bağlantısı yalnız http(s) ve mailto olur', () => {
        expect(readShownStyles('color: red; background-image: url(x); font-size: 40px; font-weight: 700; color: expression(1)')).toEqual([
            ['color', 'red'],
            ['font-weight', '700']
        ]);
        expect(['https://pisi.app/a', 'mailto:a@b.c', 'javascript:alert(1)', '/yerel', 'file:///etc/passwd'].map(getPisiWebLinkUrl)).toEqual([
            'https://pisi.app/a',
            'mailto:a@b.c',
            null,
            null,
            null
        ]);
    });
});

// Inline tags the desktop keeps from pasted text (sanitizePisiEditorHtml) and blocks the phone makes into quotes or code.
const INLINE_CODE = 'Çağır: <code>b()</code> ve H<sub>2</sub>O, x<sup>2</sup>';
const FONT = '<font color="#ff0000" face="Arial">kırmızı</font>';
const PASTED = '<span class="MsoNormal" lang="en" style="font-style: italic;">yapıştırılan</span>';
const TAG = '<span data-pisi-tag="iş" class="pisi-tag">#iş</span>';
const MORE = [
    paragraph('blk_i', INLINE_CODE),
    paragraph('blk_f', `${FONT} ve ${PASTED}`),
    paragraph('blk_t', `Görev ${TAG}`),
    paragraph('blk_p', 'Düz yazı')
].join('');
const MORE_FILES = { 'Biçim.node': noteFile({ id: 'node_f', title: 'Biçim', content: MORE }) };

describe('Not ekranı: satır içi kod, yapıştırılan span ve yeni alıntı/kod blokları (pisi-error §5f kalanı)', () => {
    it('code, sub, sup, font ve yapıştırılan span düzenlenir ve etiketleri karakter karakter kalır; Pisi’nin etiketi salt okunur kalır', async () => {
        const { driver } = await start(MORE_FILES);
        expect(blocks().map((element) => element.dataset.type)).toEqual(['paragraph', 'paragraph', 'paragraph']);
        expect(all('.pisi-note-protected')).toHaveLength(1);
        expect($('.pisi-note-block code').textContent).toBe('b()');
        const [fontSpan, pastedSpan] = all('.pisi-note-span');
        expect(fontSpan.style.color).toMatch(/^(#ff0000|rgb\(255, 0, 0\))$/);
        expect(pastedSpan.style.fontStyle).toBe('italic');

        const first = blocks()[0];
        first.lastChild.textContent = '3';
        input(first);
        const font = $('.pisi-note-span').firstChild;
        font.nodeValue = 'koyu kırmızı';
        input(blocks()[1]);
        await afterSave();
        expect(stored(driver)).toBe(
            [
                paragraph('blk_i', INLINE_CODE.replace('x<sup>2</sup>', 'x<sup>3</sup>')),
                paragraph('blk_f', `${FONT.replace('>kırmızı<', '>koyu kırmızı<')} ve ${PASTED}`),
                paragraph('blk_t', `Görev ${TAG}`),
                paragraph('blk_p', 'Düz yazı')
            ].join('')
        );
    });

    it('Alıntı ve Kod düğmeleri bloğu alıntı ya da kod yapar, yeniden basınca paragraf olur; masaüstü biçiminde yazılır', async () => {
        const { driver } = await start(MORE_FILES);
        const plain = blocks()[2];
        caretAt(plain);
        expect([tool('quote').getAttribute('aria-label'), tool('code').getAttribute('aria-label')]).toEqual(['Alıntı', 'Kod']);
        expect(tool('quote').getAttribute('aria-pressed')).toBe('false');
        tool('quote').click();
        expect(blocks()[2].dataset.type).toBe('quote');
        expect(tool('quote').getAttribute('aria-pressed')).toBe('true');
        await afterSave();
        expect(stored(driver)).toContain(
            '<blockquote class="pisi-editor-block" data-pisi-block-id="blk_p" data-pisi-block-type="quote" data-pisi-section-level="0">Düz yazı</blockquote>'
        );

        tool('code').click();
        expect(blocks()[2].dataset.type).toBe('code');
        expect([tool('code').getAttribute('aria-pressed'), tool('quote').getAttribute('aria-pressed'), tool('bold').disabled]).toEqual(['true', 'false', true]);
        // Enter in the new code block adds a line to it.
        caretAt(blocks()[2]);
        press(blocks()[2], 'insertParagraph');
        expect(blocks()).toHaveLength(3);
        await afterSave();
        expect(stored(driver)).toContain(
            '<pre class="pisi-editor-block" data-pisi-block-id="blk_p" data-pisi-block-type="code" data-pisi-section-level="0">Düz yazı<br>'
        );

        tool('code').click();
        expect(blocks()[2].dataset.type).toBe('paragraph');
        await afterSave();
        expect(stored(driver)).toContain(
            '<div class="pisi-editor-block" data-pisi-block-id="blk_p" data-pisi-block-type="paragraph" data-pisi-section-level="0">Düz yazı'
        );
    });
});
