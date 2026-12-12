import assert from 'node:assert/strict';

// Theme colors in the note editor (styles/40-editor.css, renderer/editor/pisi-editor-ink.mjs):
// - headings take Tezhip's ink: cream at night, near black by day (TD3);
// - 'dark' and 'light' below are Tezhip gece and Tezhip (docs/theme-removal-plan.md TK1);
// - a text color keeps its hue and its lightness is mirrored like Word's dark
//   mode: black is drawn near white on the dark editor, white near black on the
//   light one, darker colors stay darker among the moved ones; every color of
//   the toolbar palette reads at 4.5:1; the note keeps the color as picked;
// - an inline color of an older note becomes a <font color> and follows too;
// - text on a highlight is drawn dark on a light highlight and light on a dark
//   one; the light/dark mark is not saved;
// - a Sheet cell's text color follows like a note's, and its fill like a highlight.

const PALETTE = [
    '#000000',
    '#404040',
    '#737373',
    '#a6a6a6',
    '#d9d9d9',
    '#ffffff',
    '#c00000',
    '#ff0000',
    '#ffc000',
    '#ffff00',
    '#92d050',
    '#00b050',
    '#00b0f0',
    '#0070c0',
    '#002060',
    '#7030a0',
    '#f4b183',
    '#ffd966',
    '#a9d18e',
    '#9dc3e6',
    '#8ea9db',
    '#b4a7d6',
    '#f8cbad',
    '#fff2cc'
];

const EDITOR = `document.getElementById('center-node-editor-content')`;

// Measures the shown colors: `shown(selector)` gives the drawn text color, its
// background (the nearest painted one) and their contrast.
const PROBE = (body) => `(() => {
    const editor = ${EDITOR};
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const rgb = (value) => {
        canvas.clearRect(0, 0, 1, 1);
        canvas.fillStyle = '#000';
        canvas.fillStyle = value;
        canvas.fillRect(0, 0, 1, 1);
        return Array.from(canvas.getImageData(0, 0, 1, 1).data.slice(0, 3));
    };
    const luminance = ([r, g, b]) => {
        const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
        return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    };
    const contrast = (a, b) => {
        const x = luminance(a), y = luminance(b);
        return Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 100) / 100;
    };
    const backgroundOf = (element) => {
        for (let node = element; node; node = node.parentElement) {
            // Only an opaque background counts (a block's hover/active tint is see-through).
            const value = getComputedStyle(node).backgroundColor;
            canvas.clearRect(0, 0, 1, 1);
            canvas.fillStyle = value;
            canvas.fillRect(0, 0, 1, 1);
            if (canvas.getImageData(0, 0, 1, 1).data[3] === 255) return rgb(value);
        }
        return [255, 255, 255];
    };
    const shown = (element) => {
        const color = rgb(getComputedStyle(element).color);
        const background = backgroundOf(element);
        return { color, background, contrast: contrast(color, background), luminance: luminance(color) };
    };
    const fonts = Object.fromEntries(Array.from(editor.querySelectorAll('font[color]')).map((font) => [font.textContent, { stored: font.getAttribute('color'), ...shown(font) }]));
    ${body}
})()`;

// Picks a theme the way the user does: Settings → Preferences → appearance card
// (the dark theme is Tezhip gece, the light one Tezhip).
async function selectTheme(cdp, theme) {
    const appearance = theme === 'dark' ? 'tezhip-night' : 'tezhip';
    const selected = await cdp.evaluate(`(async () => {
        await window.openPisiCommandCenter('preferences');
        let option = null;
        for (let attempt = 0; attempt < 100 && !option; attempt += 1) {
            option = document.querySelector('.pisi-theme-option[data-theme="${appearance}"]');
            if (!option) await new Promise((resolve) => setTimeout(resolve, 50));
        }
        option?.click();
        window.closePisiCommandCenter();
        return document.documentElement.dataset.pisiTheme;
    })()`);
    assert.equal(selected, theme, `the ${theme} theme is selected from Preferences`);
}

const setContent = (cdp, html) =>
    cdp.evaluate(`(() => { const editor = ${EDITOR}; window.setPisiEditorContent(editor, ${JSON.stringify(html)}); editor.focus(); return true; })()`);

// Picks a text color for each word with the toolbar's command (<font color>).
async function colorWords(cdp, words) {
    await cdp.evaluate(`(() => {
        const block = ${EDITOR}.querySelectorAll('.pisi-editor-block')[1];
        for (const [word, color] of ${JSON.stringify(words)}) {
            const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
            let text = null;
            while (walker.nextNode()) if (walker.currentNode.textContent.includes(word)) text = walker.currentNode;
            const start = text.textContent.indexOf(word);
            window.getSelection().setBaseAndExtent(text, start, text, start + word.length);
            document.execCommand('foreColor', false, color);
        }
        return true;
    })()`);
}

async function testMirroredTextColors(cdp) {
    await selectTheme(cdp, 'dark');
    await setContent(cdp, '<h2>Başlık</h2><div>siyah koyugri gri lacivert kırmızı</div>');
    await colorWords(cdp, [
        ['kırmızı', '#ff0000'],
        ['lacivert', '#002060'],
        ['siyah', '#000000'],
        ['koyugri', '#404040'],
        ['gri', '#737373']
    ]);
    const dark = await cdp.evaluate(PROBE(`return { heading: rgb(getComputedStyle(editor.querySelector('h2')).color), fonts };`));
    assert.deepEqual(dark.heading, [239, 230, 214], 'Tezhip gece headings are its cream ink');
    for (const [word, color] of [
        ['siyah', '#000000'],
        ['koyugri', '#404040'],
        ['gri', '#737373'],
        ['lacivert', '#002060'],
        ['kırmızı', '#ff0000']
    ]) {
        assert.equal(dark.fonts[word]?.stored, color, `the toolbar stores ${word} as <font color="${color}">`);
        assert.ok(dark.fonts[word].contrast >= 4.5, `${word} stays readable on the dark editor: ` + JSON.stringify(dark.fonts[word]));
    }
    assert.ok(Math.min(...dark.fonts.siyah.color) >= 235, 'black is drawn near white on the dark editor: ' + JSON.stringify(dark.fonts.siyah));
    assert.ok(
        dark.fonts.siyah.luminance > dark.fonts.koyugri.luminance && dark.fonts.koyugri.luminance > dark.fonts.gri.luminance,
        'darker grays stay apart and are drawn lighter (mirrored): ' + JSON.stringify([dark.fonts.siyah, dark.fonts.koyugri, dark.fonts.gri])
    );
    const [r, g, b] = dark.fonts.lacivert.color;
    assert.ok(b > r + 30 && b > g, 'navy keeps its hue: it is drawn light blue: ' + JSON.stringify(dark.fonts.lacivert));
    assert.ok(
        dark.fonts.kırmızı.color[0] > 200 && dark.fonts.kırmızı.color[1] < 120,
        'a color that reads well stays red: ' + JSON.stringify(dark.fonts.kırmızı)
    );

    await selectTheme(cdp, 'light');
    const light = await cdp.evaluate(PROBE(`return { heading: rgb(getComputedStyle(editor.querySelector('h2')).color), fonts };`));
    assert.deepEqual(light.heading, [30, 26, 22], 'Tezhip headings are its ink');
    for (const word of ['siyah', 'koyugri', 'gri', 'lacivert', 'kırmızı']) {
        assert.equal(light.fonts[word].stored, dark.fonts[word].stored, 'switching the theme does not change the stored color');
        assert.ok(light.fonts[word].contrast >= 4.5, `${word} stays readable on the light editor: ` + JSON.stringify(light.fonts[word]));
    }
    assert.deepEqual(light.fonts.siyah.color, [0, 0, 0], 'a color that already reads well is shown as picked');
    assert.deepEqual(light.fonts.lacivert.color, [0, 32, 96], 'navy is drawn as picked on the light editor');

    // Colors picked on the dark theme (white, light gray, yellow) are mirrored on the light one.
    await setContent(
        cdp,
        '<h2>Başlık</h2><div><font color="#ffffff">beyaz</font> <font color="#d9d9d9">açıkgri</font> <font color="#ffff00">sarı</font></div>'
    );
    const pale = await cdp.evaluate(PROBE(`return fonts;`));
    for (const word of ['beyaz', 'açıkgri', 'sarı']) {
        assert.ok(pale[word].contrast >= 4.5, `${word} stays readable on the light editor: ` + JSON.stringify(pale[word]));
    }
    assert.ok(pale.beyaz.luminance < pale.açıkgri.luminance, 'white is drawn darker than light gray (mirrored): ' + JSON.stringify(pale));
    assert.ok(
        pale.sarı.color[0] > pale.sarı.color[2] + 20 && pale.sarı.color[1] > pale.sarı.color[2] + 20,
        'yellow is drawn dark yellow: ' + JSON.stringify(pale.sarı)
    );

    // The whole toolbar palette reads at 4.5:1 on both editors.
    await setContent(cdp, '<h2>Başlık</h2><div>' + PALETTE.map((color) => `<font color="${color}">${color}</font>`).join(' ') + '</div>');
    for (const theme of ['light', 'dark']) {
        await selectTheme(cdp, theme);
        const fonts = await cdp.evaluate(PROBE(`return fonts;`));
        for (const color of PALETTE) {
            assert.ok(fonts[color].contrast >= 4.5, `${color} reads on the ${theme} editor: ` + JSON.stringify(fonts[color]));
        }
    }
}

async function testOlderInlineColors(cdp) {
    await selectTheme(cdp, 'dark');
    await setContent(
        cdp,
        '<h2>Başlık</h2><div><span style="color: rgb(64, 64, 64);">eski</span> <span style="color: rgb(0, 0, 0); font-weight: bold;">kalın</span> <span style="color: rgb(212, 212, 212); background-color: rgb(30, 30, 30);">kutu</span> <span style="background-color: yellow;">adlı</span></div>'
    );
    const result = await cdp.evaluate(
        PROBE(`
        const span = (text) => Array.from(editor.querySelectorAll('span')).find((element) => element.textContent === text);
        return { fonts, html: editor.innerHTML, bold: shown(span('kalın')), named: shown(span('adlı')), namedTone: span('adlı').dataset.pisiHlTone, saved: window.getPisiEditorContent(editor) };`)
    );
    assert.equal(result.fonts.eski?.stored, '#404040', 'an older inline color becomes a <font color>: ' + result.html);
    assert.ok(result.fonts.eski.contrast >= 4.5, 'an older dark gray reads on the dark editor: ' + JSON.stringify(result.fonts.eski));
    assert.doesNotMatch(result.html, /style="[^"]*(?:^|;|\s)color:/, 'no inline text color is left: ' + result.html);
    assert.match(result.html, /<span style="font-weight: bold;">kalın<\/span>/, 'plain black is dropped and the rest of the style is kept: ' + result.html);
    assert.ok(result.bold.contrast >= 4.5, 'older black text follows the theme: ' + JSON.stringify(result.bold));
    assert.match(result.saved, /<font color="#404040">eski<\/font>/, 'the note saves the <font color>');
    assert.equal(result.namedTone, 'light', 'a named highlight color (yellow) is read through the browser');
    assert.ok(result.named.contrast >= 4.5, 'text reads on an older yellow highlight: ' + JSON.stringify(result.named));
}

async function testHighlights(cdp) {
    await selectTheme(cdp, 'dark');
    await setContent(cdp, '<h2>Başlık</h2><div>sarı vurgu ve kırmızı yazı ve lacivert vurgu</div>');
    await cdp.evaluate(`(() => {
        const block = ${EDITOR}.querySelectorAll('.pisi-editor-block')[1];
        const pick = (word) => {
            const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
            let text = null;
            while (walker.nextNode()) if (walker.currentNode.textContent.includes(word)) text = walker.currentNode;
            const start = text.textContent.indexOf(word);
            window.getSelection().setBaseAndExtent(text, start, text, start + word.length);
        };
        pick('sarı vurgu ve kırmızı yazı');
        document.execCommand('hiliteColor', false, '#ffff00');
        pick('kırmızı yazı');
        document.execCommand('foreColor', false, '#ff0000');
        pick('lacivert vurgu');
        document.execCommand('hiliteColor', false, '#002060');
        return true;
    })()`);
    // The highlight marks are set by a MutationObserver: give it a task to run.
    await new Promise((resolve) => setTimeout(resolve, 50));
    const probeHighlights = PROBE(`
        const highlight = (word) => Array.from(editor.querySelectorAll('[data-pisi-hl-tone]')).find((element) => element.textContent.includes(word));
        const yellow = highlight('sarı vurgu');
        const navy = highlight('lacivert vurgu');
        const textOf = (element, word) => {
            const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
            while (walker.nextNode()) if (walker.currentNode.textContent.includes(word)) return shown(walker.currentNode.parentElement);
            return null;
        };
        return {
            tones: [yellow?.dataset.pisiHlTone, navy?.dataset.pisiHlTone],
            onYellow: yellow && textOf(yellow, 'sarı vurgu'),
            redOnYellow: fonts['kırmızı yazı'],
            onNavy: navy && textOf(navy, 'lacivert vurgu'),
            saved: window.getPisiEditorContent(editor)
        };`);
    for (const theme of ['dark', 'light']) {
        await selectTheme(cdp, theme);
        const result = await cdp.evaluate(probeHighlights);
        assert.deepEqual(result.tones, ['light', 'dark'], 'a yellow highlight is light and a navy one dark');
        assert.ok(result.onYellow.contrast >= 4.5, `default text reads on a yellow highlight (${theme}): ` + JSON.stringify(result.onYellow));
        assert.ok(result.onNavy.contrast >= 4.5, `default text reads on a navy highlight (${theme}): ` + JSON.stringify(result.onNavy));
        assert.ok(result.redOnYellow.contrast >= 4.5, `red text reads on a yellow highlight (${theme}): ` + JSON.stringify(result.redOnYellow));
        assert.ok(result.redOnYellow.color[0] > result.redOnYellow.color[1] + 60, 'red text on a highlight stays red: ' + JSON.stringify(result.redOnYellow));
        assert.doesNotMatch(result.saved, /data-pisi-hl-tone/, 'the highlight mark is not saved');
        assert.match(result.saved, /background-color/, 'the highlight itself is saved');
    }

    // Removing a highlight removes its mark.
    const cleared = await cdp.evaluate(`(async () => {
        const navy = Array.from(${EDITOR}.querySelectorAll('[data-pisi-hl-tone]')).find((element) => element.textContent.includes('lacivert vurgu'));
        navy.style.removeProperty('background-color');
        await new Promise((resolve) => setTimeout(resolve, 0));
        return navy.hasAttribute('data-pisi-hl-tone');
    })()`);
    assert.equal(cleared, false, 'an element that is no longer highlighted loses its mark');
}

async function testSheetCellColors(cdp) {
    await selectTheme(cdp, 'dark');
    await setContent(cdp, '<h2>Başlık</h2><div><br></div>');
    const ready = await cdp.evaluate(`(async () => {
        const editor = ${EDITOR};
        editor.focus();
        window.insertPisiSheet(editor, 2, 2);
        const table = Array.from(editor.querySelectorAll('table[data-pisi-sheet]')).at(-1);
        const database = window.getPisiSheetDatabase(table);
        const [first, second] = database.fields;
        database.items[0].values[first.id] = { value: 'lacivert', formula: null, format: {} };
        database.items[0].values[second.id] = { value: 'dolgu', formula: null, format: { backgroundColor: '#ffff00' } };
        window.persistPisiSheetDatabase(table);
        window.renderPisiSheetDatabase(table);
        window.selectPisiSheetCell(window.getPisiSheetCell(table, 0, 0));
        const applied = window.applyPisiSheetCellFormat(table, 'textColor', '#002060');
        await new Promise((resolve) => setTimeout(resolve, 50));
        return applied && database.items[0].values[first.id].format.color === '#002060';
    })()`);
    assert.equal(ready, true, 'the Sheet stores the text color as picked');
    const probeSheet = PROBE(`
        const table = editor.querySelector('table[data-pisi-sheet]');
        const navy = window.getPisiSheetCell(table, 0, 0);
        const filled = window.getPisiSheetCell(table, 0, 1);
        const saved = window.getPisiEditorContent(editor);
        const template = document.createElement('template');
        template.innerHTML = saved;
        const model = JSON.parse(template.content.querySelector('table[data-pisi-sheet]').dataset.pisiSheetModel);
        const storedColor = model.items[0].values[model.fields[0].id].format.color;
        return { navy: shown(navy), filled: shown(filled), tone: filled.dataset.pisiHlTone || '', saved, storedColor };`);
    for (const theme of ['dark', 'light']) {
        await selectTheme(cdp, theme);
        const result = await cdp.evaluate(probeSheet);
        assert.ok(result.navy.contrast >= 4.5, `a navy Sheet cell reads on the ${theme} editor: ` + JSON.stringify(result.navy));
        assert.ok(result.navy.color[2] > result.navy.color[0], 'the Sheet cell keeps the blue hue: ' + JSON.stringify(result.navy));
        assert.equal(result.tone, 'light', 'a yellow cell fill is a light highlight');
        assert.ok(result.filled.contrast >= 4.5, `text reads on a yellow cell fill (${theme}): ` + JSON.stringify(result.filled));
        assert.equal(result.storedColor, '#002060', 'the saved Sheet model keeps the color as picked');
        assert.doesNotMatch(result.saved, /data-pisi-hl-tone|--pisi-sheet-text-color/, 'screen-only marks are not saved');
    }
}

export async function testEditorThemeColors(cdp) {
    const originalTheme = await cdp.evaluate(`document.documentElement.dataset.pisiTheme`);
    await testMirroredTextColors(cdp);
    await testOlderInlineColors(cdp);
    await testHighlights(cdp);
    await testSheetCellColors(cdp);
    await selectTheme(cdp, originalTheme === 'light' ? 'light' : 'dark');
    console.log(
        'EDITOR_THEME_COLORS_E2E_OK: headings follow the theme, text colors are mirrored and readable, older colors follow, highlights and Sheet cells read, nothing is saved changed'
    );
}
