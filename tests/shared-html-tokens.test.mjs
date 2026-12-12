import assert from 'node:assert/strict';
import test from 'node:test';
import { getPisiHtmlNamedEntity } from '../shared/html-entities.mjs';
import { decodeEntities, hasOnlyKnownEntities } from '../shared/html-tokens.mjs';
import { isPisiKeptInlineTag, splitNoteBlocks } from '../shared/note-blocks.mjs';

test('HTML 4 varlık adları karakterine çözülür; bilinmeyen ad olduğu gibi kalır (pisi-error §5f)', () => {
    assert.equal(getPisiHtmlNamedEntity('eacute'), 'é');
    assert.equal(getPisiHtmlNamedEntity('Eacute'), 'É');
    assert.equal(getPisiHtmlNamedEntity('mdash'), '—');
    assert.equal(getPisiHtmlNamedEntity('foo'), null);
    assert.equal(getPisiHtmlNamedEntity('e.acute'), null);
    assert.equal(decodeEntities('caf&eacute; &mdash; &#233;&#xE9; &foo; &amp;lt; a&nbsp;b'), 'café — éé &foo; &lt; a b');
    assert.equal(decodeEntities('a&nbsp;b', { nbsp: ' ' }), 'a b');
    assert.equal(hasOnlyKnownEntities('caf&eacute; &apos; &#39;'), true);
    assert.equal(hasOnlyKnownEntities('&eacutex;'), false);
});

test('masaüstünün biçimli span’i tanınır; başka öznitelikli ya da sınıflı span tanınmaz', () => {
    assert.equal(isPisiKeptInlineTag('<span class="pisi-inline-command-style" style="color: red;">'), true);
    assert.equal(isPisiKeptInlineTag('<span style="font-weight: 700;">'), true);
    assert.equal(isPisiKeptInlineTag('<span class="pisi-user-tag">'), false);
    assert.equal(isPisiKeptInlineTag('<span data-pisi-tag="x">'), false);
    assert.equal(isPisiKeptInlineTag('<b>'), false);
    const block = (inner) => `<div class="pisi-editor-block" data-pisi-block-id="blk_a" data-pisi-block-type="paragraph">${inner}</div>`;
    assert.equal(splitNoteBlocks(block('<span class="pisi-inline-command-style" style="color: red;">x</span>'))[0].editable, true);
    assert.equal(splitNoteBlocks(block('<span class="pisi-user-tag">x</span>'))[0].editable, false);
});

test('yapıştırılan span ve font ile code, sub, sup düzenlenebilir kalır; Pisi’nin yönettiği öğe salt okunur kalır (pisi-error §5f kalanı)', () => {
    assert.equal(isPisiKeptInlineTag('<span class="MsoNormal" lang="en" title="not" style="color: red;">'), true);
    assert.equal(isPisiKeptInlineTag('<font color="#ff0000" face="Arial" size="3">'), true);
    assert.equal(isPisiKeptInlineTag('<span class="pisi-inline-command-style pisi-tag">'), false);
    assert.equal(isPisiKeptInlineTag('<span contenteditable="false">'), false);
    assert.equal(isPisiKeptInlineTag('<span color="red">'), false);
    assert.equal(isPisiKeptInlineTag('<font data-pisi-tag="x">'), false);
    assert.equal(isPisiKeptInlineTag('<span/>'), false);
    const block = (inner) => `<div class="pisi-editor-block" data-pisi-block-id="blk_a" data-pisi-block-type="paragraph">${inner}</div>`;
    for (const inner of [
        'a <code>b()</code>',
        'H<sub>2</sub>O ve x<sup>2</sup>',
        '<font color="red">kırmızı</font>',
        '<span class="MsoNormal">yapıştırılan</span>'
    ]) {
        assert.equal(splitNoteBlocks(block(inner))[0].editable, true, inner);
    }
    for (const inner of ['<code class="x">b</code>', '<span data-pisi-tag="iş">#iş</span>', '<span class="pisi-todo-tag">x</span>', '<mark>x</mark>']) {
        assert.equal(splitNoteBlocks(block(inner))[0].editable, false, inner);
    }
});
