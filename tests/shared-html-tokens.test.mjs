import assert from 'node:assert/strict';
import test from 'node:test';
import { getPisiHtmlNamedEntity } from '../shared/html-entities.mjs';
import { decodeEntities, hasOnlyKnownEntities } from '../shared/html-tokens.mjs';
import { isPisiStyledSpanTag, splitNoteBlocks } from '../shared/note-blocks.mjs';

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
    assert.equal(isPisiStyledSpanTag('<span class="pisi-inline-command-style" style="color: red;">'), true);
    assert.equal(isPisiStyledSpanTag('<span style="font-weight: 700;">'), true);
    assert.equal(isPisiStyledSpanTag('<span class="pisi-user-tag">'), false);
    assert.equal(isPisiStyledSpanTag('<span data-pisi-tag="x">'), false);
    assert.equal(isPisiStyledSpanTag('<b>'), false);
    const block = (inner) => `<div class="pisi-editor-block" data-pisi-block-id="blk_a" data-pisi-block-type="paragraph">${inner}</div>`;
    assert.equal(splitNoteBlocks(block('<span class="pisi-inline-command-style" style="color: red;">x</span>'))[0].editable, true);
    assert.equal(splitNoteBlocks(block('<span class="pisi-user-tag">x</span>'))[0].editable, false);
});
