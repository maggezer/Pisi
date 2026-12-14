import assert from 'node:assert/strict';
import test from 'node:test';

import {
    findPisiOrderChanges,
    getPisiCssLonghands,
    getPisiLonghandValue,
    makePisiElementKnowledge,
    pisiSelectorsMayMeet,
    readPisiStylesheets,
    stripPisiSelectorStates
} from '../scripts/css-cascade-core.mjs';

test('kısaltma bütün uzun adlarına açılır; border çerçeve görselini de sıfırlar', () => {
    assert.ok(getPisiCssLonghands('border').includes('border-image'));
    assert.ok(getPisiCssLonghands('font').includes('font-variant-caps'));
    assert.deepEqual(getPisiCssLonghands('padding-inline'), ['padding-left', 'padding-right']);
    assert.deepEqual(getPisiCssLonghands('-webkit-mask-image'), ['mask-image']);
    assert.deepEqual(getPisiCssLonghands('--pisi-x'), ['--pisi-x']);
});

test('öğe bilgisi: kimliğin etiketi, birlikte görülmeyen sınıflar, hiç yazılmayan sınıf ve sonradan eklenen sınıf', () => {
    const sheet = readPisiStylesheets([{ file: 'styles/a.css', css: '#main .x, button, .y, .z, .ghost, .state {}', layered: true }]);
    const [main, button, y, z, ghost, state] = sheet.rules[0].selectors.map((selector) => selector.norm);
    const knowledge = makePisiElementKnowledge({
        elements: [{ tag: 'main', id: 'main', classes: [] }],
        groups: [['.y'], ['.z'], ['.state']],
        dynamic: ['state'],
        absent: ['.ghost']
    });
    assert.equal(pisiSelectorsMayMeet(main, button, knowledge), true, '#main .x is a descendant, it may be a button');
    assert.equal(pisiSelectorsMayMeet(y, z, knowledge), false);
    assert.equal(pisiSelectorsMayMeet(y, z), true, 'without knowledge two classes may meet');
    assert.equal(pisiSelectorsMayMeet(y, ghost, knowledge), false);
    assert.equal(pisiSelectorsMayMeet(y, state, knowledge), true);
    const idOnly = readPisiStylesheets([{ file: 'styles/b.css', css: '#main, button {}', layered: true }]).rules[0].selectors.map((selector) => selector.norm);
    assert.equal(pisiSelectorsMayMeet(idOnly[0], idOnly[1], knowledge), false, '#main is a <main>');
});

test('durum sözde sınıfları seçiciden ayrılır; boş kalan parça her öğedir', () => {
    assert.deepEqual(stripPisiSelectorStates("html[data-pisi-skin='tezhip'] .a:hover .b:focus-visible::before"), {
        text: "html[data-pisi-skin='tezhip'] .a .b",
        states: [':focus-visible', ':hover'],
        pseudoElement: '::before'
    });
    assert.equal(stripPisiSelectorStates('.a :hover').text, '.a *');
    assert.deepEqual(stripPisiSelectorStates('.x:not(:hover) > .y'), { text: '.x > .y', states: [':not(:hover)'], pseudoElement: '' });
    assert.deepEqual(stripPisiSelectorStates('.x:not(.y)'), { text: '.x:not(.y)', states: [], pseudoElement: '' });
});

test('kısaltmadan tek uzun adın değeri okunur; tarayıcısız okunamayan null döner', () => {
    assert.equal(getPisiLonghandValue('border', '1px solid red', 'border-top-color'), 'red');
    assert.equal(getPisiLonghandValue('border', 'none', 'border-left-width'), 'medium');
    assert.equal(getPisiLonghandValue('border', '1px solid red', 'border-image'), 'none');
    assert.equal(getPisiLonghandValue('margin', '4px', 'margin-left'), '4px');
    assert.equal(getPisiLonghandValue('margin', '4px 2px', 'margin-left'), null);
    assert.equal(getPisiLonghandValue('background', 'var(--pisi-x)', 'background-color'), 'var(--pisi-x)');
    assert.equal(getPisiLonghandValue('background', 'var(--pisi-x)', 'background-image'), 'none');
    assert.equal(getPisiLonghandValue('background', 'url(a.png), red', 'background-color'), null);
    assert.equal(getPisiLonghandValue('color', 'red', 'color'), 'red');
    assert.equal(getPisiLonghandValue('color', 'red', 'background-color'), null);
});

test('taşıma: sırası dönen ve aynı öğede ayrı değer veren eşit özgüllükte kural çifti bulunur', () => {
    const bundles = (a, b) =>
        readPisiStylesheets([
            { file: 'styles/a.css', css: a, layered: true },
            { file: 'styles/b.css', css: b, layered: true }
        ]);
    const before = bundles('.x { color: red; }\n.y { color: blue; }\n#id { color: green; }', '.z { color: black; margin: 0; }');
    // .z moved before .x and .y: it now loses to .x (same element may meet) on color; margin is set by nobody else.
    const after = bundles('.z { color: black; margin: 0; }\n.x { color: red; }\n.y { color: blue; }\n#id { color: green; }', '');
    const { changes, unmatched, matched } = findPisiOrderChanges(before, after);
    assert.equal(matched, 4);
    assert.deepEqual(unmatched, []);
    assert.deepEqual(
        changes.map((item) => `${item.winner.selector}>${item.loser.selector} ${item.longhands}`),
        ['.z>.x color', '.z>.y color']
    );
    // With what the markup says (.z and .y never sit on one element) only .x is left; #id has higher specificity.
    const knowledge = makePisiElementKnowledge({
        elements: [
            { tag: 'div', id: '', classes: ['x', 'z'] },
            { tag: 'div', id: '', classes: ['y'] }
        ]
    });
    assert.deepEqual(
        findPisiOrderChanges(before, after, { knowledge }).changes.map((item) => item.loser.selector),
        ['.x']
    );
    // The same value in both rules is no change; an edited rule is unmatched.
    const same = findPisiOrderChanges(bundles('.x { color: red; }', '.z { color: red; }'), bundles('.z { color: red; }\n.x { color: red; }', ''));
    assert.deepEqual(same.changes, []);
    const edited = findPisiOrderChanges(bundles('.x { color: red; }', ''), bundles('.x { color: blue; }', ''));
    assert.deepEqual(
        edited.unmatched.map((item) => item.side),
        ['after', 'before']
    );
});
