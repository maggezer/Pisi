import fs from 'node:fs/promises';
import path from 'node:path';

// The map under each appearance (docs/design-plan.md TD4), for
// scripts/electron-appearance-e2e.mjs: a map with a hub, a flow and a peer
// relationship; under Tezhip the paper canvas, thin cards with the Garamond
// title, the gold ring of the hub, the selected card's almond, the three lines
// in the K7 colours (solid, dashed, dotted), the key, the zoom level and the
// export on paper; under Koyu and Açık none of it (TV7).

const MAP = `(() => {
    const root = getComputedStyle(document.documentElement);
    const canvas = document.getElementById('map-canvas');
    const boxes = Array.from(document.querySelectorAll('#map-board .map-node-box'));
    const hub = boxes.find((box) => box.classList.contains('pisi-map-hub-node'));
    const plain = boxes.find((box) => !box.classList.contains('pisi-map-hub-node'));
    const selected = document.querySelector('#map-board .map-node-box.selected');
    const card = (box) => {
        if (!box) return null;
        const style = getComputedStyle(box);
        const title = getComputedStyle(box.querySelector('.map-node-title'));
        const strip = getComputedStyle(box, '::before');
        return {
            background: style.backgroundColor,
            border: style.borderTopColor,
            radius: style.borderTopLeftRadius,
            shadow: style.boxShadow,
            strip: strip.display,
            titleFont: title.fontFamily,
            titleColor: title.color,
            titleBackground: title.backgroundColor,
            almond: getComputedStyle(box, '::after').content
        };
    };
    const edge = (type) => {
        const line = document.querySelector('#map-connections .map-edge.' + type);
        if (!line) return null;
        const style = getComputedStyle(line);
        return { stroke: style.stroke, dash: style.strokeDasharray };
    };
    const key = document.getElementById('pisi-map-key');
    const level = document.getElementById('pisi-map-zoom-level');
    const controls = document.getElementById('map-zoom-controls');
    const rgb = (name) => {
        const probe = document.createElement('span');
        probe.style.color = root.getPropertyValue(name).trim();
        document.body.appendChild(probe);
        const value = getComputedStyle(probe).color;
        probe.remove();
        return value;
    };
    return {
        canvasBackground: getComputedStyle(canvas).backgroundColor,
        paper: rgb('--pisi-theme-bg'),
        surface: rgb('--pisi-theme-surface'),
        text: rgb('--pisi-theme-text'),
        accent: rgb('--pisi-theme-accent'),
        hubColor: rgb('--pisi-theme-map-hub'),
        streamColor: rgb('--pisi-theme-map-stream'),
        peerColor: rgb('--pisi-theme-map-peer'),
        hub: card(hub),
        plain: card(plain),
        selected: card(selected),
        hubSelected: Boolean(hub && hub === selected),
        edges: { downHub: edge('down-hub'), stream: edge('stream'), coLevel: edge('co-level') },
        keyDisplay: key ? getComputedStyle(key).display : 'missing',
        keyLabels: key ? Array.from(key.querySelectorAll('.pisi-map-key-label')).map((label) => label.textContent) : [],
        keyLines: key
            ? Array.from(key.querySelectorAll('.pisi-map-key-line')).map((line) => {
                  const style = getComputedStyle(line);
                  return { style: style.borderTopStyle, color: style.borderTopColor };
              })
            : [],
        levelDisplay: level ? getComputedStyle(level).display : 'missing',
        levelText: level?.textContent || '',
        controlsDirection: getComputedStyle(controls).flexDirection,
        controlsOpacity: getComputedStyle(controls).opacity
    };
})()`;

export function createAppearanceMapChecks({ cdp: getCdp, projectPath, assert, waitUntil, sleep }) {
    const evaluate = (expression) => getCdp().evaluate(expression);

    async function openMapPath(mapPath) {
        await evaluate(`(() => {
            const node = Array.from(document.querySelectorAll('.tree-node[data-path]')).find((candidate) => candidate.dataset.path === ${JSON.stringify(mapPath)});
            node?.querySelector(':scope > .tree-row')?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, detail: 1 }));
        })()`);
        await waitUntil('map workspace', () =>
            evaluate(`window.activeMapPath === ${JSON.stringify(mapPath)} && document.getElementById('map-canvas')?.hidden === false`)
        );
    }

    async function addNode(dx, dy) {
        const count = await evaluate("document.querySelectorAll('#map-board .map-node-box').length");
        await evaluate(`(() => {
            const canvas = document.getElementById('map-canvas');
            const rect = canvas.getBoundingClientRect();
            canvas.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, button: 0, clientX: rect.left + ${dx}, clientY: rect.top + ${dy} }));
        })()`);
        await waitUntil('a card on the map', () => evaluate(`document.querySelectorAll('#map-board .map-node-box').length === ${count + 1}`));
        await sleep(300);
        return evaluate("document.querySelector('#map-board .map-node-box:last-of-type').dataset.nodeId");
    }

    // The keyboard port flow: Alt makes a flow, Ctrl a peer relationship.
    async function connect(sourceId, sourcePort, targetId, targetPort, modifier) {
        const count = await evaluate('(window.activeMapEdges || []).length');
        await evaluate(`(() => {
            const press = (port, extra) => port.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...extra }));
            press(document.querySelector('.map-node-box[data-node-id="${sourceId}"] .map-port.${sourcePort}'), ${JSON.stringify(modifier ? { [modifier]: true } : {})});
            press(document.querySelector('.map-node-box[data-node-id="${targetId}"] .map-port.${targetPort}'), {});
        })()`);
        await waitUntil('the relationship on the map', () => evaluate(`(window.activeMapEdges || []).length === ${count + 1}`));
    }

    async function select(nodeId) {
        await evaluate(`(() => {
            const box = document.querySelector('.map-node-box[data-node-id="${nodeId}"] .map-node-preview') || document.querySelector('.map-node-box[data-node-id="${nodeId}"]');
            const rect = box.getBoundingClientRect();
            const point = { bubbles: true, cancelable: true, button: 0, clientX: rect.left + 10, clientY: rect.top + 10 };
            box.dispatchEvent(new PointerEvent('pointerdown', point));
            box.dispatchEvent(new MouseEvent('mousedown', point));
            box.dispatchEvent(new PointerEvent('pointerup', point));
            box.dispatchEvent(new MouseEvent('mouseup', point));
            box.dispatchEvent(new MouseEvent('click', point));
        })()`);
        await waitUntil('the selected card', () => evaluate(`Boolean(document.querySelector('.map-node-box.selected[data-node-id="${nodeId}"]'))`));
    }

    // A zoom button zooms on mousedown and keeps zooming while it is held.
    const pressZoom = (id) =>
        evaluate(`(() => {
            const button = document.getElementById('${id}');
            button.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
            button.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }));
        })()`);

    let mapPath = '';
    let hubId = '';

    /** Creates the map: a hub with two children, a flow between them and a peer below. */
    async function create() {
        const before = new Set(await fs.readdir(projectPath));
        await evaluate("document.getElementById('add-map-btn').click()");
        mapPath = await waitUntil('new map file', async () => {
            const created = (await fs.readdir(projectPath)).find((name) => name.endsWith('.map') && !before.has(name));
            return created ? path.join(projectPath, created) : null;
        });
        await openMapPath(mapPath);
        hubId = await addNode(330, 110);
        const left = await addNode(120, 330);
        const right = await addNode(560, 330);
        const below = await addNode(560, 540);
        await connect(hubId, 'bottom', left, 'top');
        await connect(hubId, 'bottom', right, 'top');
        await connect(left, 'right', right, 'left', 'altKey');
        await connect(right, 'bottom', below, 'top', 'ctrlKey');
        await select(hubId);
        await backToNote();
    }

    async function show() {
        // The map's tab, or after a restart the map from the Explorer.
        const tabbed = await evaluate(
            `(() => { const tab = document.querySelector('.center-tab[data-pisi-tab-kind="map"]'); tab?.click(); return Boolean(tab); })()`
        );
        if (!tabbed) await openMapPath(mapPath);
        await waitUntil('the map tab', () =>
            evaluate(`window.activeMapPath === ${JSON.stringify(mapPath)} && document.getElementById('map-canvas')?.hidden === false`)
        );
        await waitUntil('the map drawn', () => evaluate("document.querySelectorAll('#map-connections .map-edge').length >= 4"));
        if (!(await evaluate(`Boolean(document.querySelector('.map-node-box.selected[data-node-id="${hubId}"]'))`))) await select(hubId);
    }

    async function backToNote() {
        await evaluate(`document.querySelector('.center-tab[data-pisi-tab-kind="node"]').click()`);
        await waitUntil('the note tab again', () => evaluate(`Boolean(document.querySelector('.center-tab.active[data-pisi-tab-kind="node"]'))`));
    }

    async function assertNoTezhipMap(label) {
        await show();
        const map = await evaluate(MAP);
        assert(map.keyDisplay === 'none' && map.levelDisplay === 'none', `${label}: no map key and no zoom level`, map);
        assert(map.controlsDirection === 'column' && map.controlsOpacity === '0.45', `${label}: the zoom buttons stay a column`, map);
        assert(map.plain.radius === '10px' && map.plain.strip === 'block', `${label}: the card keeps its round corners and its strip`, map);
        assert(map.selected.almond === 'none', `${label}: no almond on the selected card`, map);
        assert(map.edges.downHub.stroke === 'rgb(243, 156, 18)', `${label}: hierarchy keeps its orange`, map);
        assert(map.edges.stream.stroke === 'rgb(46, 204, 113)' && map.edges.stream.dash === 'none', `${label}: flow stays a solid green line`, map);
        assert(map.edges.coLevel.stroke === 'rgb(52, 172, 224)' && map.edges.coLevel.dash === 'none', `${label}: peer stays a solid blue line`, map);
        const shown = await evaluate("getPisiCustomizationShownColor('mapDownHubColor')");
        assert(shown === '#f39c12', `${label}: the colour control shows the default hierarchy colour`, { shown });
        const svg = await evaluate('buildPisiMapExportSvg().svg');
        assert(!/stroke-dasharray/.test(svg) && /pisi-export-card-shadow\)/.test(svg), `${label}: the export draws solid lines and shadowed cards`);
        await backToNote();
    }

    async function assertTezhipMap(label) {
        await show();
        const map = await evaluate(MAP);
        assert(map.canvasBackground === map.paper, `${label}: the map is drawn on the paper`, map);
        assert(map.plain.background === map.surface && map.plain.radius === '3px' && map.plain.shadow === 'none', `${label}: a thin card`, map);
        assert(map.plain.strip === 'none' && map.plain.titleBackground === 'rgba(0, 0, 0, 0)', `${label}: no strip, no title band`, map);
        assert(map.plain.titleFont.includes('EB Garamond') && map.plain.titleColor === map.text, `${label}: the title in Garamond and ink`, map);
        assert(map.hubSelected && /0px 0px 0px 4px/.test(map.hub.shadow), `${label}: the hub is ringed in gold`, map);
        assert(map.selected.border === map.accent && map.selected.almond === '""', `${label}: the selected card has the accent and the almond`, map);
        assert(map.edges.downHub.stroke === map.hubColor && map.edges.downHub.dash === 'none', `${label}: hierarchy is a solid line`, map);
        assert(map.edges.stream.stroke === map.streamColor && /^8px,\s*6px$/.test(map.edges.stream.dash), `${label}: flow is a dashed line`, map);
        assert(map.edges.coLevel.stroke === map.peerColor && /^0px,\s*6px$/.test(map.edges.coLevel.dash), `${label}: peer is a dotted line`, map);
        assert(map.keyDisplay === 'flex' && JSON.stringify(map.keyLabels) === JSON.stringify(['Hiyerarşi', 'Akış', 'Eş düzey']), `${label}: the key`, map);
        assert(
            JSON.stringify(map.keyLines) ===
                JSON.stringify([
                    { style: 'solid', color: map.hubColor },
                    { style: 'dashed', color: map.streamColor },
                    { style: 'dotted', color: map.peerColor }
                ]),
            `${label}: the key draws the three lines`,
            map
        );
        assert(map.levelDisplay === 'block' && map.controlsDirection === 'row' && map.controlsOpacity === '1', `${label}: one zoom box with the level`, map);
        const startLevel = map.levelText;
        assert(/^\d+%$/.test(startLevel), `${label}: the zoom level is a percent`, map);
        await pressZoom('map-zoom-in');
        await waitUntil('the zoom level after zooming in', () =>
            evaluate(`document.getElementById('pisi-map-zoom-level').textContent !== ${JSON.stringify(startLevel)}`)
        );
        const zoomed = await evaluate("document.getElementById('pisi-map-zoom-level').textContent");
        assert(parseInt(zoomed, 10) > parseInt(startLevel, 10), `${label}: zooming in raises the level`, { startLevel, zoomed });
        await pressZoom('map-zoom-out');
        await waitUntil('the zoom level back', () => evaluate(`document.getElementById('pisi-map-zoom-level').textContent === ${JSON.stringify(startLevel)}`));
        const shown = await evaluate(
            "['mapDownHubColor', 'mapStreamColor', 'mapCoLevelColor', 'mapNodeBoxColor'].map((key) => getPisiCustomizationShownColor(key))"
        );
        const skinHex = await evaluate(
            "['--pisi-theme-map-hub', '--pisi-theme-map-stream', '--pisi-theme-map-peer', '--pisi-theme-surface'].map((name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim())"
        );
        assert(JSON.stringify(shown) === JSON.stringify(skinHex), `${label}: the colour controls show the skin's map colours`, { shown, skinHex });
        const svg = await evaluate('buildPisiMapExportSvg().svg');
        const paperHex = await evaluate("getComputedStyle(document.documentElement).getPropertyValue('--pisi-theme-bg').trim()");
        assert(svg.includes(`fill="${paperHex}"`), `${label}: the export is on the paper`, { paperHex });
        assert(/stroke-dasharray="8, ?6"/.test(svg) && /stroke-dasharray="0, ?6"/.test(svg), `${label}: the export keeps dashed and dotted lines`);
        assert(!/pisi-export-card-shadow\)/.test(svg) && /rx="3"/.test(svg), `${label}: the export draws thin cards`);
        await backToNote();
    }

    return { create, assertNoTezhipMap, assertTezhipMap };
}
