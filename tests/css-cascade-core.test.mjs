import assert from 'node:assert/strict';
import test from 'node:test';

import {
    getPisiCssLonghands,
    findPisiDeadDeclarations,
    makePisiElementKnowledge,
    makePisiToneVariableName,
    pisiSelectorsMayMeet,
    planPisiThemeFold,
    readPisiStylesheets
} from '../scripts/css-cascade-core.mjs';

// Two global bundles (one layer, in order) and an optional lazy file.
function model(base, themes, lazy = '') {
    const sources = [
        { file: 'styles/base.css', css: base, layered: true },
        { file: 'styles/90-themes.css', css: themes, layered: true }
    ];
    if (lazy) sources.push({ file: 'renderer/x/lazy.css', css: lazy, layered: false });
    return readPisiStylesheets(sources);
}

const deadIn = (built, file) =>
    findPisiDeadDeclarations(built, { target: (name) => name === file }).map(({ rule, declaration }) => `${rule.selectors[0].text} ${declaration.decl}`);

test('kısaltma bütün uzun adlarına açılır; border çerçeve görselini de sıfırlar', () => {
    assert.ok(getPisiCssLonghands('border').includes('border-image'));
    assert.ok(getPisiCssLonghands('font').includes('font-variant-caps'));
    assert.deepEqual(getPisiCssLonghands('padding-inline'), ['padding-left', 'padding-right']);
    assert.deepEqual(getPisiCssLonghands('-webkit-mask-image'), ['mask-image']);
    assert.deepEqual(getPisiCssLonghands('--pisi-x'), ['--pisi-x']);
});

test('Tezhip kuralının her zaman geçtiği Açık bildirimi ölüdür; geçilmeyen kalır', () => {
    const built = model(
        `:root[data-pisi-skin='tezhip'] body .card { color: red; }`,
        `html[data-pisi-theme='light'] body .card { color: blue; background: white; }
         html[data-pisi-theme='light'] body .card:hover { color: green; }`
    );
    // The Tezhip rule (0,2,1)+.card beats the light one (0,1,2)+.card; background has no rival; :hover is more specific.
    assert.deepEqual(deadIn(built, 'styles/90-themes.css'), ["html[data-pisi-theme='light'] body .card color: blue"]);
});

test('daha geniş bir seçici de geçer; daha dar olan, koşullu olan ve başka dosyadaki tembel CSS geçmez', () => {
    const built = model(
        '',
        `html[data-pisi-theme='light'] body div.card { color: blue; }
         html[data-pisi-theme='light'] body .note { color: blue; }
         html[data-pisi-theme='light'] body .tag { color: blue; }
         @media (max-width: 600px) { :root[data-pisi-skin='tezhip'] body .note { color: red; } }
         :root[data-pisi-skin='tezhip'] body .card { color: red; }
         :root[data-pisi-skin='tezhip'] body .note.big { color: red; }`,
        `.tag { color: red; }`
    );
    assert.deepEqual(deadIn(built, 'styles/90-themes.css'), ["html[data-pisi-theme='light'] body div.card color: blue"]);
});

test('kısaltmanın ölü sayılması için her uzun adı geçilmelidir', () => {
    const built = model(
        ':root[data-pisi-skin="tezhip"] body .box { border-color: red; border-width: 2px; border-style: solid; }',
        'html[data-pisi-theme="light"] body .box { border: 1px solid blue; }'
    );
    assert.deepEqual(deadIn(built, 'styles/90-themes.css'), []);
});

test('gece de gündüz de geçilen tema-bağımsız bildirim ölüdür', () => {
    const built = model(`.card { color: gray; }`, `:root[data-pisi-skin='tezhip'] body .card { color: red; }`);
    assert.deepEqual(deadIn(built, 'styles/base.css'), ['.card color: gray']);
});

test('Açık bildirimi temel kurala gündüz/gece değişkeni olarak katlanır; aynı değer ise yalnız silinir', () => {
    const built = model(`.card { color: #ddd; background: white; }`, `html[data-pisi-theme='light'] body .card { color: #222; background: white; }`);
    const { folds, kept } = planPisiThemeFold(built, { target: (file) => file.includes('90-themes') });
    assert.deepEqual(kept, []);
    assert.deepEqual(
        folds.map((fold) => [fold.kind, fold.light.declaration.property, fold.day, fold.night]),
        [
            ['variable', 'color', '#222', '#ddd'],
            ['same', 'background', 'white', 'white']
        ]
    );
});

test('gece her zaman geçilen temel kural gündüz değerini alır', () => {
    const built = model(
        `.card { color: #ddd; }
         :root[data-pisi-skin='tezhip'][data-pisi-theme='dark'] body .card { color: #eee; }`,
        `html[data-pisi-theme='light'] body .card { color: #222; }`
    );
    const { folds } = planPisiThemeFold(built, { target: (file) => file.includes('90-themes') });
    assert.deepEqual(
        folds.map((fold) => fold.kind),
        ['night-dead']
    );
});

test('arada aynı öğeye değebilecek bir gündüz kuralı varsa katlanmaz; ayrı etiketler değmez', () => {
    const between = `.card { color: #ddd; } .panel .card-title { color: green; } button.action { color: green; }`;
    const built = model(between, `html[data-pisi-theme='light'] body .card { color: #222; }`);
    const strict = planPisiThemeFold(built, { target: (file) => file.includes('90-themes') });
    assert.equal(strict.folds.length, 0);
    assert.match(strict.kept[0].reason, /^day rival/);
    // What the markup says: .card is a div, .card-title never sits with .card.
    const knowledge = makePisiElementKnowledge({
        groups: [['.card'], ['.card-title'], ['.panel']],
        classTags: new Map([['.card', new Set(['div'])]])
    });
    const informed = planPisiThemeFold(built, { target: (file) => file.includes('90-themes'), knowledge });
    assert.deepEqual(
        informed.folds.map((fold) => fold.kind),
        ['variable']
    );
});

test('seçici listesi bütün olarak katlanır ya da hiç katlanmaz', () => {
    const built = model(
        `.a, .b { color: #ddd; }`,
        `html[data-pisi-theme='light'] body .a, html[data-pisi-theme='light'] body .b { color: #222; }
         html[data-pisi-theme='light'] body .c, html[data-pisi-theme='light'] body .d { color: #222; }`
    );
    const { folds, kept } = planPisiThemeFold(built, { target: (file) => file.includes('90-themes') });
    assert.deepEqual(folds.map((fold) => fold.light.selector.text).sort(), ["html[data-pisi-theme='light'] body .a", "html[data-pisi-theme='light'] body .b"]);
    assert.ok(kept.some((item) => item.selector.text.endsWith('.c')));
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

test('ton değişkeni adı okunur ve benzersizdir', () => {
    const taken = new Set();
    assert.equal(makePisiToneVariableName('#node-modal-header', 'background', taken), '--pisi-tone-node-modal-header-background');
    assert.equal(makePisiToneVariableName('.pisi-word-title-input', 'color', taken), '--pisi-tone-word-title-input-color');
    assert.equal(makePisiToneVariableName('#node-modal-header', 'background', taken), '--pisi-tone-node-modal-header-background-2');
});
