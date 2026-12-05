import test from 'node:test';
import assert from 'node:assert/strict';
import {
    collapsePisiWhitespaceTokens,
    filterPisiPasteStyle,
    isPisiComputedStyleDump,
    isPisiDefaultTextColor,
    isPisiNumberedListMarker,
    isPisiPageSurfaceColor,
    parsePisiPasteColor,
    readPisiWordListLevel,
    toPisiFontColor
} from '../renderer/tags/pisi-paste-style-core.mjs';

// The computed style Chromium wrote for text copied from Pisi's dark editor.
const CHROMIUM_DUMP =
    'color: rgb(212, 212, 212); font-family: Verdana, Geneva, Tahoma, sans-serif; font-size: 15px; font-style: normal; font-weight: 400; orphans: 2; text-align: start; widows: 2; -webkit-text-stroke-width: 0px; white-space: break-spaces; background-color: rgb(30, 30, 30); display: inline !important;';

test('Chromium computed style is told apart from authored style', () => {
    assert.equal(isPisiComputedStyleDump(CHROMIUM_DUMP), true);
    assert.equal(isPisiComputedStyleDump('font-size:11pt;font-family:Arial,sans-serif;color:#000000;background-color:#ffff00'), false);
    assert.equal(isPisiComputedStyleDump(''), false);
});

test('colors are read from hex, rgb() and the names Word uses', () => {
    assert.deepEqual(parsePisiPasteColor('#f39c12'), [243, 156, 18, 1]);
    assert.deepEqual(parsePisiPasteColor('#FFF'), [255, 255, 255, 1]);
    assert.deepEqual(parsePisiPasteColor('rgb(30, 30, 30)'), [30, 30, 30, 1]);
    assert.deepEqual(parsePisiPasteColor('rgba(0, 0, 0, 0)'), [0, 0, 0, 0]);
    assert.deepEqual(parsePisiPasteColor('rgb(255 0 0 / 50%)'), [255, 0, 0, 0.5]);
    assert.deepEqual(parsePisiPasteColor('transparent'), [0, 0, 0, 0]);
    assert.equal(parsePisiPasteColor('yellow'), null);
});

test('page surfaces are not highlights; colored backgrounds are', () => {
    for (const value of ['rgb(30, 30, 30)', 'rgb(255, 255, 255)', '#f1f2f3', 'transparent', 'rgba(255, 0, 0, 0)', 'initial', 'white'])
        assert.equal(isPisiPageSurfaceColor(value), true, value);
    for (const value of ['#ffff00', 'yellow', 'rgb(255, 242, 204)', 'rgb(181, 215, 168)']) assert.equal(isPisiPageSurfaceColor(value), false, value);
});

test('plain black is the default text color; other colors go into <font color> as hex', () => {
    for (const value of ['#000000', 'black', 'rgb(0, 0, 0)', 'windowtext', 'rgb(10, 12, 8)']) assert.equal(isPisiDefaultTextColor(value), true, value);
    assert.equal(toPisiFontColor('#000'), '');
    assert.equal(toPisiFontColor('rgb(212, 212, 212)'), '#d4d4d4');
    assert.equal(toPisiFontColor('#C00000'), '#c00000');
    assert.equal(toPisiFontColor('red'), 'red');
    assert.equal(toPisiFontColor('var(--x)'), '');
});

test('computed style keeps only formatting: no colors, background, font or size', () => {
    const plain = filterPisiPasteStyle(
        { color: 'rgb(212, 212, 212)', 'background-color': 'rgb(30, 30, 30)', 'font-weight': '400', 'text-align': 'start', 'white-space': 'break-spaces' },
        { dump: true }
    );
    assert.deepEqual(plain.style, {});
    assert.equal(plain.fontColor, '');
    assert.equal(plain.preserveWhitespace, true);
    const bold = filterPisiPasteStyle(
        { color: 'rgb(245, 176, 65)', 'font-weight': '800', 'font-style': 'italic', 'text-decoration-line': 'underline' },
        { dump: true }
    );
    assert.deepEqual(bold.style, { 'font-weight': 'bold', 'font-style': 'italic', 'text-decoration': 'underline' });
});

test('external style keeps highlights and text colors but not page backgrounds, fonts or heading looks', () => {
    const docs = filterPisiPasteStyle({ color: '#000000', 'background-color': '#ffff00', 'font-weight': '700' }, { tag: 'SPAN' });
    assert.deepEqual(docs.style, { 'background-color': '#ffff00', 'font-weight': 'bold' });
    assert.equal(docs.fontColor, '');
    const red = filterPisiPasteStyle({ color: 'rgb(192, 0, 0)', 'background-color': 'rgb(255, 255, 255)', 'font-weight': '400' }, { tag: 'SPAN' });
    assert.deepEqual(red.style, {});
    assert.equal(red.fontColor, '#c00000');
    const paragraph = filterPisiPasteStyle({ 'background-color': '#ffff00', 'text-align': 'center' }, { tag: 'P' });
    assert.deepEqual(paragraph.style, { 'text-align': 'center' }, 'a block background is the page, not a highlight');
    const heading = filterPisiPasteStyle({ color: '#2f5496', 'font-weight': '700', 'background-color': '#ffff00' }, { tag: 'H2' });
    assert.deepEqual(heading.style, {});
    assert.equal(heading.fontColor, '');
    assert.deepEqual(
        filterPisiPasteStyle({ 'font-weight': 'normal' }, { tag: 'B' }).style,
        { 'font-weight': 'normal' },
        'Google Docs un-bolds its <b> wrapper'
    );
});

test('HTML whitespace collapses to single spaces and goes at line edges', () => {
    const text = (value, preserve = false) => ({ kind: 'text', value, preserve });
    const br = { kind: 'break' };
    assert.deepEqual(collapsePisiWhitespaceTokens([br, text('\n        Girintili   HTML\n        satırı\n    '), br]), ['Girintili HTML satırı']);
    assert.deepEqual(collapsePisiWhitespaceTokens([br, text('madde '), text('bir'), text('\n        '), br]), ['madde ', 'bir', '']);
    assert.deepEqual(collapsePisiWhitespaceTokens([text('a'), text(' '), text(' b')]), ['a', ' ', 'b'], 'two spaces across elements are one');
    assert.deepEqual(collapsePisiWhitespaceTokens([text('a  '), br, text('  b')]), ['a', 'b']);
    assert.deepEqual(collapsePisiWhitespaceTokens([br, text('    girinti', true), br]), ['    girinti'], 'pre-wrap text keeps its spaces');
    assert.deepEqual(collapsePisiWhitespaceTokens([text('x  y ')]), ['x  y'], 'non-breaking spaces are content');
    assert.deepEqual(collapsePisiWhitespaceTokens([text('a '), { kind: 'content' }, text(' b')]), ['a ', ' b'], 'an image keeps the spaces around it');
});

test('Word list paragraphs give their level and marker kind', () => {
    assert.equal(readPisiWordListLevel('text-indent:-18.0pt;mso-list:l0 level1 lfo1'), 1);
    assert.equal(readPisiWordListLevel('mso-list:l2 level3 lfo4'), 3);
    assert.equal(readPisiWordListLevel('mso-list:Ignore'), 0);
    assert.equal(readPisiWordListLevel('margin:0'), 0);
    for (const marker of ['1.', '12)', 'a.', 'iv.']) assert.equal(isPisiNumberedListMarker(marker + '   '), true, marker);
    for (const marker of ['·', 'o', '§', '-']) assert.equal(isPisiNumberedListMarker(marker + '  '), false, marker);
});
