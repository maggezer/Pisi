import assert from 'node:assert/strict';
import test from 'node:test';

import {
    getPisiCssLonghands,
    findPisiDeadDeclarations,
    findPisiOrderChanges,
    getPisiLonghandValue,
    makePisiElementKnowledge,
    makePisiSkinGatedSelector,
    makePisiSplitSelector,
    makePisiToneVariableName,
    pisiSelectorsMayMeet,
    planPisiThemeFold,
    planPisiThemeRegate,
    readPisiStylesheets,
    stripPisiSelectorStates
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

test('Açık kapısı Tezhip kapısına çevrilir; özgüllük aynı kalır', () => {
    assert.equal(makePisiSkinGatedSelector("html[data-pisi-theme='light'] body .card"), "html[data-pisi-skin='tezhip'] body .card");
    assert.equal(makePisiSkinGatedSelector('html[data-pisi-theme="light"] .card'), "html[data-pisi-skin='tezhip'] .card");
});

// A night DOM of a few elements; a selector matches by the classes of its subject (light-gated selectors match nothing at night).
function nightDom(elements) {
    return {
        match(text) {
            if (/data-pisi-theme=['"]?light/.test(text)) return new Set();
            const subject = text.split(/\s*[\s>+~]\s*/).pop();
            const classes = subject.match(/\.[\w-]+/g) || [];
            return new Set(elements.filter((element) => classes.every((name) => element.classes.includes(name.slice(1)))).map((element) => element.id));
        },
        label: (id) => id
    };
}

const regate = (base, themes, elements) => {
    const plan = planPisiThemeRegate(model(base, themes), { target: (file) => file === 'styles/90-themes.css', dom: nightDom(elements) });
    return {
        moved: plan.rules.flatMap((item) =>
            item.selectors.flatMap((entry) =>
                entry.moved.map(
                    (moved) =>
                        `${entry.selector.text} ${moved.declaration.property} ${moved.day} / ${moved.night}` +
                        moved.splits.map((split) => ` | ${split.selector.text} ${split.night}`).join('')
                )
            )
        ),
        kept: plan.kept.map((item) => `${item.selector.text} ${item.declaration.property}: ${item.reason.split(' ').slice(0, 2).join(' ')}`)
    };
};

test('gece hiçbir kuralın yazmadığı bildirim "yok" gecesiyle, yazılanı o değerle taşınır', () => {
    const result = regate(`.card { color: red; }`, `html[data-pisi-theme='light'] .card { color: blue; background: white; }`, [
        { id: 'card', classes: ['card'] }
    ]);
    assert.deepEqual(result.moved, ["html[data-pisi-theme='light'] .card color blue / red", "html[data-pisi-theme='light'] .card background white / null"]);
    assert.deepEqual(result.kept, []);
});

test('geceyi durumla ya da varyantla değiştiren rakip bölme kuralı olur; görülmeyen yüzey kalır; seçiciler ayrı ayrı planlanır', () => {
    const result = regate(
        `.card { color: red; } .card:hover { color: green; } .tag { color: red; } .tag.active { color: green; }`,
        `html[data-pisi-theme='light'] .card, html[data-pisi-theme='light'] .tag, html[data-pisi-theme='light'] .note, html[data-pisi-theme='light'] .row { color: blue; }`,
        [
            { id: 'card', classes: ['card'] },
            { id: 'tag', classes: ['tag'] },
            { id: 'row', classes: ['row'] }
        ]
    );
    assert.deepEqual(result.moved, [
        "html[data-pisi-theme='light'] .card color blue / red | .card:hover green",
        "html[data-pisi-theme='light'] .tag color blue / red | .tag.active green",
        "html[data-pisi-theme='light'] .row color blue / null"
    ]);
    assert.deepEqual(result.kept, ["html[data-pisi-theme='light'] .note color: not seen"]);
});

test('öğelerin bir kısmına değen gece kuralı bölme kuralı olur', () => {
    const result = regate(`.card { color: red; } .wide.card { color: green; }`, `html[data-pisi-theme='light'] .card { color: blue; }`, [
        { id: 'a', classes: ['card'] },
        { id: 'b', classes: ['card', 'wide'] }
    ]);
    assert.deepEqual(result.moved, ["html[data-pisi-theme='light'] .card color blue / red | .wide.card green"]);
    assert.deepEqual(result.kept, []);
});

test('başka koşuldaki rakip bildirimi yerinde bırakır', () => {
    const result = regate(
        `.card { color: red; } @media (max-width: 9px) { .card:hover { color: green; } }`,
        `html[data-pisi-theme='light'] .card { color: blue; }`,
        [{ id: 'card', classes: ['card'] }]
    );
    assert.deepEqual(result.moved, []);
    assert.deepEqual(result.kept, ["html[data-pisi-theme='light'] .card color: night rival"]);
});

test('öğede çözülen gece değeri (inherit, yerel değişken) geri dönüş değeri olur', () => {
    const plan = planPisiThemeRegate(
        model(
            `.box { color: inherit; } .wrap { --x: red; } .wrap .in { color: var(--x); }`,
            `html[data-pisi-theme='light'] .box { color: blue; } html[data-pisi-theme='light'] .wrap .in { color: blue; }`
        ),
        {
            target: (file) => file === 'styles/90-themes.css',
            dom: nightDom([
                { id: 'box', classes: ['box'] },
                { id: 'in', classes: ['in'] }
            ])
        }
    );
    const moved = plan.rules.flatMap((item) => item.selectors.flatMap((entry) => entry.moved));
    assert.deepEqual(
        moved.map((item) => [item.night, item.fallback]),
        [
            ['inherit', true],
            ['var(--x)', true]
        ]
    );
});

test('gece kısaltmanın yalnız bir yanını yazıyorsa bildirim uzun adlarına bölünür', () => {
    const result = regate(`.edge { border-top-color: red; }`, `html[data-pisi-theme='light'] .edge { border-color: blue; }`, [
        { id: 'edge', classes: ['edge'] }
    ]);
    assert.deepEqual(result.moved, [
        "html[data-pisi-theme='light'] .edge border-top-color blue / red",
        "html[data-pisi-theme='light'] .edge border-right-color blue / null",
        "html[data-pisi-theme='light'] .edge border-bottom-color blue / null",
        "html[data-pisi-theme='light'] .edge border-left-color blue / null"
    ]);
});

test('tembel CSS: gece değeri katmanlı kuraldan ve kendi dosyasından okunur; :root kapısı :root ile kalır', () => {
    const plan = planPisiThemeRegate(
        model(`.card { color: red; }`, '', `.card.on { color: green; } :root[data-pisi-theme='light'] .card { color: blue; } .card.late { color: gray; }`),
        {
            target: (file) => file === 'renderer/x/lazy.css',
            dom: nightDom([
                { id: 'a', classes: ['card'] },
                { id: 'b', classes: ['card', 'on'] }
            ])
        }
    );
    const moved = plan.rules.flatMap((item) =>
        item.selectors.flatMap((entry) =>
            entry.moved.map((one) => `${one.night}${one.splits.map((split) => ` | ${split.selector.text} ${split.night}`).join('')}`)
        )
    );
    // Both variants in the lazy file sit below the light rule (lower specificity) and become splits in cascade order.
    assert.deepEqual(moved, ['red | .card.on green | .card.late gray']);
    assert.equal(makePisiSkinGatedSelector(":root[data-pisi-theme='light'] .card"), ":root[data-pisi-skin='tezhip'] .card");
});

test('tembel CSS: başka bir tembel dosyadaki gece kuralı bildirimi yerinde bırakır', () => {
    const built = readPisiStylesheets([
        { file: 'styles/base.css', css: '.card { color: red; }', layered: true },
        { file: 'renderer/x/a.css', css: `html[data-pisi-theme='light'] .card { color: blue; background: white; }`, layered: false },
        { file: 'renderer/x/b.css', css: '.card { color: green; } #main .card { background: red; }', layered: false }
    ]);
    const plan = planPisiThemeRegate(built, { target: (file) => file === 'renderer/x/a.css', dom: nightDom([{ id: 'a', classes: ['card'] }]) });
    // #main .card is more specific: it wins over the light rule before and after, by day and at night.
    assert.deepEqual(
        plan.rules.flatMap((item) => item.selectors.flatMap((entry) => entry.moved.map((one) => one.declaration.property))),
        ['background']
    );
    assert.equal(plan.kept.length, 1);
    assert.match(plan.kept[0].reason, /^night rival in another lazy file renderer\/x\/b\.css:1 \.card$/);
});

test('bölme seçicisi rakibi :where() içinde, sözde öğeden önce taşır', () => {
    assert.equal(makePisiSplitSelector("html[data-pisi-skin='tezhip'] .card", '.card:hover'), "html[data-pisi-skin='tezhip'] .card:where(.card:hover)");
    assert.equal(
        makePisiSplitSelector("html[data-pisi-skin='tezhip'] .card::before", '.card.on::before'),
        "html[data-pisi-skin='tezhip'] .card:where(.card.on)::before"
    );
    assert.equal(makePisiSplitSelector("html[data-pisi-skin='tezhip'] .card::before", '.card'), null);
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
