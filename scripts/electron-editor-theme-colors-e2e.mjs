import assert from 'node:assert/strict';

// Theme colors in the note editor: headings are light orange on the dark theme
// and dark orange on the light one, and a text color picked in one theme stays
// readable in the other (WCAG 4.5:1 against the editor) while the note keeps
// the color exactly as picked (<font color>).

const PROBE = `(() => {
    const editor = document.getElementById('center-node-editor-content');
    const canvas = document.createElement('canvas').getContext('2d');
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
    const background = rgb(getComputedStyle(editor).backgroundColor);
    const colorOf = (element) => rgb(getComputedStyle(element).color);
    const fonts = Object.fromEntries(Array.from(editor.querySelectorAll('font[color]')).map((font) => [font.textContent, { stored: font.getAttribute('color'), shown: colorOf(font), contrast: contrast(colorOf(font), background) }]));
    return { heading: colorOf(editor.querySelector('h2')), fonts };
})()`;

// Picks a theme the way the user does: Settings → Preferences → theme option.
async function selectTheme(cdp, theme) {
    const selected = await cdp.evaluate(`(async () => {
        await window.openPisiCommandCenter('preferences');
        let option = null;
        for (let attempt = 0; attempt < 100 && !option; attempt += 1) {
            option = document.querySelector('.pisi-theme-option[data-theme="${theme}"]');
            if (!option) await new Promise((resolve) => setTimeout(resolve, 50));
        }
        option?.click();
        window.closePisiCommandCenter();
        return document.documentElement.dataset.pisiTheme;
    })()`);
    assert.equal(selected, theme, `the ${theme} theme is selected from Preferences`);
}

export async function testEditorThemeColors(cdp) {
    const originalTheme = await cdp.evaluate(`document.documentElement.dataset.pisiTheme`);
    await selectTheme(cdp, 'dark');
    await cdp.evaluate(`(() => {
        const editor = document.getElementById('center-node-editor-content');
        editor.innerHTML = '<h2>Başlık</h2><div>gri siyah lacivert kırmızı</div><div><span style="background-color: rgb(255, 255, 0);"><font color="#000000">vurgu</font></span></div>';
        window.ensurePisiEditorBlocks(editor);
        editor.focus();
        const block = editor.querySelectorAll('.pisi-editor-block')[1];
        const colorWord = (word, color) => {
            const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
            let text = null;
            while (walker.nextNode()) if (walker.currentNode.textContent.includes(word)) text = walker.currentNode;
            const start = text.textContent.indexOf(word);
            window.getSelection().setBaseAndExtent(text, start, text, start + word.length);
            document.execCommand('foreColor', false, color);
        };
        colorWord('kırmızı', '#ff0000');
        colorWord('lacivert', '#002060');
        colorWord('siyah', '#000000');
        colorWord('gri', '#737373');
        return true;
    })()`);

    const dark = await cdp.evaluate(PROBE);
    assert.deepEqual(dark.heading, [245, 176, 65], 'dark theme headings are light orange');
    for (const [word, color] of [
        ['gri', '#737373'],
        ['siyah', '#000000'],
        ['lacivert', '#002060'],
        ['kırmızı', '#ff0000']
    ]) {
        assert.equal(dark.fonts[word]?.stored, color, `the toolbar stores ${word} as <font color="${color}">`);
        assert.ok(dark.fonts[word].contrast >= 4.5, `${word} stays readable on the dark editor: ` + JSON.stringify(dark.fonts[word]));
    }
    assert.deepEqual(dark.fonts.vurgu.shown, [0, 0, 0], 'highlighted text keeps its own color');

    await selectTheme(cdp, 'light');
    const light = await cdp.evaluate(PROBE);
    assert.deepEqual(light.heading, [168, 90, 0], 'light theme headings are dark orange');
    for (const word of ['gri', 'siyah', 'lacivert', 'kırmızı']) {
        assert.ok(light.fonts[word].contrast >= 4.5, `${word} stays readable on the light editor: ` + JSON.stringify(light.fonts[word]));
        assert.equal(light.fonts[word].stored, dark.fonts[word].stored, 'switching the theme does not change the stored color');
    }
    assert.deepEqual(light.fonts.siyah.shown, [0, 0, 0], 'a color that already reads well is shown as picked');

    // A color picked on the light theme (yellow, white) is kept readable there too.
    await cdp.evaluate(`(() => {
        const editor = document.getElementById('center-node-editor-content');
        editor.innerHTML = '<h2>Başlık</h2><div><font color="#ffff00">sarı</font> <font color="#ffffff">beyaz</font></div>';
        window.ensurePisiEditorBlocks(editor);
        return true;
    })()`);
    const lightPale = await cdp.evaluate(PROBE);
    for (const word of ['sarı', 'beyaz']) {
        assert.ok(lightPale.fonts[word].contrast >= 4.5, `${word} stays readable on the light editor: ` + JSON.stringify(lightPale.fonts[word]));
    }

    await selectTheme(cdp, originalTheme === 'light' ? 'light' : 'dark');
    console.log('EDITOR_THEME_COLORS_E2E_OK: headings follow the theme, text colors stay readable and are stored unchanged');
}
