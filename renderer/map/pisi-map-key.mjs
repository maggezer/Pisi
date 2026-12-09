import { registerModule } from '../core/module-registry.mjs';
import { getPisiMapZoomPercent } from './pisi-map-zoom-core.mjs';

// The map's key and zoom level under Tezhip (docs/design-plan.md TD4): at the
// bottom left a key of the three relationship types (the line each is drawn
// with: hierarchy solid, flow dashed, peer dotted), and between the zoom
// buttons the current zoom in percent. Both only show what is on the map; they
// are in the DOM under every appearance and drawn only under Tezhip
// (styles/10-shell-map-panels.css), so dark and light stay as before (TV7).

const PISI_MAP_KEY_TYPES = [
    ['down-hub', 'Hiyerarşi'],
    ['stream', 'Akış'],
    ['co-level', 'Eş düzey']
];

function pisiMapKeyTranslate(value) {
    return window.pisiI18n?.translate?.(value) || value;
}

function ensurePisiMapKey(canvas) {
    let key = document.getElementById('pisi-map-key');
    if (key) return key;
    key = document.createElement('div');
    key.id = 'pisi-map-key';
    key.className = 'pisi-map-key';
    key.setAttribute('role', 'note');
    for (const [type] of PISI_MAP_KEY_TYPES) {
        const item = document.createElement('span');
        item.className = 'pisi-map-key-item';
        item.dataset.edgeType = type;
        const line = document.createElement('span');
        line.className = 'pisi-map-key-line';
        line.setAttribute('aria-hidden', 'true');
        const label = document.createElement('span');
        label.className = 'pisi-map-key-label';
        item.append(line, label);
        key.appendChild(item);
    }
    canvas.appendChild(key);
    return key;
}

function ensurePisiMapZoomLevel() {
    let level = document.getElementById('pisi-map-zoom-level');
    if (level) return level;
    const controls = document.getElementById('map-zoom-controls');
    if (!controls) return null;
    level = document.createElement('output');
    level.id = 'pisi-map-zoom-level';
    level.className = 'pisi-map-zoom-level';
    controls.insertBefore(level, document.getElementById('map-zoom-out')?.nextSibling || null);
    return level;
}

function syncPisiMapKeyLabels() {
    const key = document.getElementById('pisi-map-key');
    if (key) {
        key.setAttribute('aria-label', pisiMapKeyTranslate('Bağlantı türleri'));
        for (const [type, text] of PISI_MAP_KEY_TYPES) {
            const label = key.querySelector(`.pisi-map-key-item[data-edge-type="${type}"] .pisi-map-key-label`);
            if (label) label.textContent = pisiMapKeyTranslate(text);
        }
    }
    document.getElementById('pisi-map-zoom-level')?.setAttribute('aria-label', pisiMapKeyTranslate('Yakınlaştırma'));
}

/** Writes the zoom of the open map's camera into the zoom box. */
function syncPisiMapZoomLevel() {
    const level = document.getElementById('pisi-map-zoom-level');
    if (!level) return;
    const text = `${getPisiMapZoomPercent(document.getElementById('map-board')?.style.transform)}%`;
    if (level.textContent !== text) level.textContent = text;
}

function setupPisiMapKey() {
    const canvas = document.getElementById('map-canvas');
    const board = document.getElementById('map-board');
    if (!canvas || !board) return;
    ensurePisiMapKey(canvas);
    ensurePisiMapZoomLevel();
    syncPisiMapKeyLabels();
    syncPisiMapZoomLevel();
    new MutationObserver(syncPisiMapZoomLevel).observe(board, { attributes: true, attributeFilter: ['style'] });
    window.pisiI18n?.onLanguageChanged?.(syncPisiMapKeyLabels);
}

setupPisiMapKey();

const moduleApi = {};
Object.defineProperties(moduleApi, {
    syncPisiMapZoomLevel: {
        enumerable: true,
        get() {
            return syncPisiMapZoomLevel;
        }
    }
});

registerModule('map.key', moduleApi);
