'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

let themeColorsCore = null;
let skinCore = null;
test.before(async () => {
    themeColorsCore = await import(pathToFileURL(path.join(root, 'renderer/shell/pisi-theme-colors-core.mjs')).href);
    skinCore = await import(pathToFileURL(path.join(root, 'renderer/shell/pisi-skin-core.mjs')).href);
});

function loadCustomizationRuntime(initialStorage = {}) {
    const storage = new Map(Object.entries(initialStorage));
    const cssVariables = new Map();
    const events = [];
    const documentElement = {
        dataset: {},
        style: {
            colorScheme: '',
            setProperty(name, value) {
                cssVariables.set(name, value);
            },
            removeProperty(name) {
                cssVariables.delete(name);
            }
        }
    };
    const document = {
        documentElement,
        body: { dataset: {} },
        querySelectorAll() {
            return [];
        },
        querySelector() {
            return null;
        },
        getElementById() {
            return null;
        },
        dispatchEvent(event) {
            events.push(event);
        }
    };
    const context = {
        console,
        document,
        window: { pisiI18n: null },
        localStorage: {
            getItem(key) {
                return storage.get(key) ?? null;
            },
            setItem(key, value) {
                storage.set(key, String(value));
            },
            removeItem(key) {
                storage.delete(key);
            }
        },
        CustomEvent: class CustomEvent {
            constructor(type, init = {}) {
                this.type = type;
                this.detail = init.detail;
            }
        },
        registerModule() {},
        ...themeColorsCore,
        ...skinCore
    };
    const source =
        read('renderer/shell/pisi-customizations.mjs')
            .replace(/^import[\s\S]*?from '[^']+';\n/gm, '')
            .replace(/\nexport\s*\{[\s\S]*?\};\s*$/, '') +
        `
globalThis.__pisiThemeTest = {
    applyPisiMapNodeCustomization,
    resolvePisiCustomizationValue,
    setPisiThemePreference,
    getPisiAppearancePreference,
    setPisiAppearancePreference,
    isPisiLightTheme
};`;
    vm.runInNewContext(source, context);
    return {
        api: context.__pisiThemeTest,
        cssVariables,
        documentElement,
        events,
        storage
    };
}

test('tema tercihi proje bağımsız saklanır ve document köküne uygulanır', () => {
    const customizations = read('renderer/shell/pisi-customizations.mjs');

    assert.match(customizations, /PISI_THEME_STORAGE_KEY = 'pisi\.theme\.v1'/);
    assert.match(customizations, /new Set\(\['dark', 'light'\]\)/);
    assert.match(customizations, /root\.dataset\.pisiTheme = normalized/);
    assert.match(customizations, /root\.style\.colorScheme = normalized/);
    assert.match(customizations, /localStorage\.setItem\(PISI_THEME_STORAGE_KEY, normalized\)/);
    assert.match(customizations, /pisi:theme-changed/);
    assert.match(customizations, /applyPisiTheme\(getPisiThemePreference\(\)\)/);
});

test('Tezhip görünümü teması ve süsü birlikte saklar, açılışta ikisini de uygular', () => {
    const runtime = loadCustomizationRuntime();
    assert.equal(runtime.api.getPisiAppearancePreference(), 'dark');
    assert.equal(runtime.documentElement.dataset.pisiSkin, undefined);

    assert.equal(runtime.api.setPisiAppearancePreference('tezhip'), 'tezhip');
    assert.equal(runtime.documentElement.dataset.pisiTheme, 'light');
    assert.equal(runtime.documentElement.dataset.pisiSkin, 'tezhip');
    assert.equal(runtime.storage.get('pisi.theme.v1'), 'light');
    assert.equal(runtime.storage.get('pisi.skin.v1'), 'tezhip');
    assert.equal(runtime.api.isPisiLightTheme(), true);
    // Tezhip draws the note headings in its own text color (TD3): the theme's orange is not set on the root.
    assert.equal(runtime.cssVariables.has('--pisi-node-header-color'), false);
    const changed = runtime.events.filter((event) => event.type === 'pisi:theme-changed').at(-1);
    assert.deepEqual({ ...changed.detail }, { theme: 'light', skin: 'tezhip' });

    const reopened = loadCustomizationRuntime(Object.fromEntries(runtime.storage));
    assert.equal(reopened.documentElement.dataset.pisiSkin, 'tezhip');
    assert.equal(reopened.documentElement.dataset.pisiTheme, 'light');
    assert.equal(reopened.api.getPisiAppearancePreference(), 'tezhip');

    assert.equal(reopened.api.setPisiAppearancePreference('tezhip-night'), 'tezhip-night');
    assert.equal(reopened.documentElement.dataset.pisiTheme, 'dark');
    assert.equal(reopened.api.isPisiLightTheme(), false);

    assert.equal(reopened.api.setPisiAppearancePreference('light'), 'light');
    assert.equal(reopened.documentElement.dataset.pisiSkin, undefined);
    assert.equal(reopened.cssVariables.get('--pisi-node-header-color'), '#a85a00');
    assert.equal(reopened.storage.has('pisi.skin.v1'), false);
    assert.equal(reopened.api.getPisiAppearancePreference(), 'light');
});

test('bilinmeyen süs saklıysa görünüm yalnız temadır', () => {
    const runtime = loadCustomizationRuntime({ 'pisi.theme.v1': 'light', 'pisi.skin.v1': 'gotik' });
    assert.equal(runtime.documentElement.dataset.pisiSkin, undefined);
    assert.equal(runtime.api.getPisiAppearancePreference(), 'light');
});

test('light palette son CSS katmanında ana Pisi yüzeylerini kapsar', () => {
    const style = read('style.css');
    const themes = read('styles/90-themes.css');
    assert.match(themes, /html\[data-pisi-theme=["\']light["\']\] body/);
    assert.match(themes, /html\[data-pisi-theme=["\']light["\']\] #map-canvas/);
    assert.match(themes, /html\[data-pisi-theme=["\']light["\']\] #center-node-editor-content/);
    assert.match(themes, /html\[data-pisi-theme=["\']light["\']\] \.pisi-editor-toolbar/);
    assert.match(themes, /html\[data-pisi-theme=["\']light["\']\] \.pisi-command-center-dialog/);
});

test('map node varsayılanı iki yönde tema ile değişir, açık kullanıcı rengi korunur', () => {
    const runtime = loadCustomizationRuntime({ 'pisi.theme.v1': 'dark' });
    assert.equal(runtime.cssVariables.get('--pisi-map-node-box-color'), '#252526');

    runtime.api.setPisiThemePreference('light');
    assert.equal(runtime.cssVariables.get('--pisi-map-node-box-color'), '#ffffff');
    runtime.api.setPisiThemePreference('dark');
    assert.equal(runtime.cssVariables.get('--pisi-map-node-box-color'), '#252526');

    const chosen = loadCustomizationRuntime({
        'pisi.theme.v1': 'dark',
        'pisi.customization.v1': JSON.stringify({ mapNodeBoxColor: '#ffffff', _explicitThemeColorKeys: ['mapNodeBoxColor'] })
    });
    assert.equal(chosen.cssVariables.get('--pisi-map-node-box-color'), '#ffffff');
    chosen.api.setPisiThemePreference('light');
    assert.equal(chosen.cssVariables.get('--pisi-map-node-box-color'), '#ffffff');
});

test('not başlıkları koyu temada açık, açık temada koyu turuncudur; eski varsayılan turuncu temayı izler', () => {
    const runtime = loadCustomizationRuntime({ 'pisi.theme.v1': 'dark' });
    assert.equal(runtime.cssVariables.get('--pisi-node-header-color'), '#f5b041');
    runtime.api.setPisiThemePreference('light');
    assert.equal(runtime.cssVariables.get('--pisi-node-header-color'), '#a85a00');

    const legacy = loadCustomizationRuntime({
        'pisi.theme.v1': 'light',
        'pisi.customization.v1': JSON.stringify({ nodeHeaderColor: '#f39c12', _explicitThemeColorKeys: [] })
    });
    assert.equal(legacy.cssVariables.get('--pisi-node-header-color'), '#a85a00');

    const custom = loadCustomizationRuntime({
        'pisi.theme.v1': 'light',
        'pisi.customization.v1': JSON.stringify({ nodeHeaderColor: '#3366cc', _explicitThemeColorKeys: [] })
    });
    assert.equal(custom.cssVariables.get('--pisi-node-header-color'), '#3366cc');
    custom.api.setPisiThemePreference('dark');
    assert.equal(custom.cssVariables.get('--pisi-node-header-color'), '#3366cc');
});

test('map node fontu ve boyutları Preferences ayarlarından uygulanır', () => {
    const runtime = loadCustomizationRuntime({
        'pisi.customization.v1': JSON.stringify({
            mapNodeFontFamily: 'Verdana, Geneva, sans-serif',
            mapNodeTitleSize: 17,
            mapNodeTextSize: 15
        })
    });

    assert.equal(runtime.cssVariables.get('--pisi-map-node-font-family'), 'Verdana, Geneva, sans-serif');
    assert.equal(runtime.cssVariables.get('--pisi-map-node-title-size'), '17px');
    assert.equal(runtime.cssVariables.get('--pisi-map-node-text-size'), '15px');
});

test('node kartı tipografi seçicisi okunaklı varsayılan ve iki tema stili sunar', () => {
    const customizations = read('renderer/shell/pisi-customizations.mjs');
    const variables = read('styles/40-editor.css');
    const mapCss = read('styles/10-shell-map-panels.css');
    const preferencesCss = read('styles/58-workspaces-platform.css');
    const lightCss = read('styles/90-themes.css');
    const tr = JSON.parse(read('locales/lang-tr.json')).strings;
    const eng = JSON.parse(read('locales/lang-eng.json')).strings;

    assert.match(customizations, /PISI_MAP_NODE_FONT_OPTIONS/);
    assert.match(customizations, /Segoe UI Variable Text/);
    assert.match(customizations, /Verdana, Geneva, sans-serif/);
    assert.match(customizations, /className = 'pisi-map-font-select'/);
    assert.match(variables, /--pisi-map-node-font-family:\s*["\']Segoe UI Variable Text["\']/);
    assert.match(mapCss, /font-family: var\(--pisi-map-node-font-family\)/);
    assert.match(mapCss, /\.map-node-preview[\s\S]*?font-weight: 600;/);
    assert.match(preferencesCss, /\.pisi-map-font-select/);
    assert.match(lightCss, /data-pisi-theme=["\']light["\'][^\n]*\.pisi-map-font-select/);
    for (const key of ['Nodebox font', 'Varsayılanlara dön']) {
        assert.equal(typeof tr[key], 'string', key);
        assert.equal(typeof eng[key], 'string', key);
    }
});

test('eski açık tema rengi koyu temaya geçerken yenilenir', () => {
    const runtime = loadCustomizationRuntime({
        'pisi.theme.v1': 'light',
        'pisi.customization.v1': JSON.stringify({
            mapNodeBoxColor: '#ffffff'
        })
    });

    assert.equal(runtime.cssVariables.get('--pisi-map-node-box-color'), '#ffffff');

    runtime.api.setPisiThemePreference('dark');

    assert.equal(runtime.documentElement.dataset.pisiTheme, 'dark');
    assert.equal(runtime.cssVariables.get('--pisi-map-node-box-color'), '#252526');
});

test('açıkça seçilen global ve node özel renkleri tema varsayılanını ezer', () => {
    const runtime = loadCustomizationRuntime({
        'pisi.theme.v1': 'dark'
    });
    const explicitWhite = runtime.api.resolvePisiCustomizationValue('mapNodeBoxColor', {
        mapNodeBoxColor: '#ffffff',
        _explicitThemeColorKeys: ['mapNodeBoxColor']
    });
    assert.equal(explicitWhite, '#ffffff');

    const nodeVariables = new Map();
    const box = {
        dataset: {},
        style: {
            setProperty(name, value) {
                nodeVariables.set(name, value);
            },
            removeProperty(name) {
                nodeVariables.delete(name);
            }
        }
    };
    runtime.api.applyPisiMapNodeCustomization(box, {
        customization: { cardColor: '#dec0de' }
    });
    assert.equal(nodeVariables.get('--pisi-map-node-box-color'), '#dec0de');
});

test('Tezhip altında kullanıcının seçtiği başlık rengi kalır (TD3)', () => {
    const runtime = loadCustomizationRuntime({
        'pisi.customization.v1': JSON.stringify({ nodeHeaderColor: '#3366cc' })
    });
    runtime.api.setPisiAppearancePreference('tezhip');
    assert.equal(runtime.cssVariables.get('--pisi-node-header-color'), '#3366cc');
    runtime.api.setPisiAppearancePreference('tezhip-night');
    assert.equal(runtime.cssVariables.get('--pisi-node-header-color'), '#3366cc');
});
