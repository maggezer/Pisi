import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getPisiTodayIsoDate } from '../shared/task-model.mjs';
import { assert, assertIntegrityClean, createPisiTasksE2E, sleep } from './e2e-tasks-app.mjs';
import { createPisiAppearanceFingerprint } from './e2e-appearance-fingerprint.mjs';
import { generatePisiProjectFixture } from './generate-project-fixture.mjs';

// The surfaces the other Tezhip E2Es do not open (docs/theme-removal-plan.md TK3): the confirm dialog, Markdown source,
// keyboard shortcuts and templates (with none and with one) in the command center, a note's history, the rename fields of a tab, the Explorer and a map card, the
// map context menus, a selected relationship line and its menu, the selection customization, the mind map tab's focus and relationship menus, the tutorial (its page and a step), an image block's toolbar, a web link's tooltip and editor, the [[link]] chooser, the map's
// operational labels and property badges, the badge preferences and picker, a mind map scope filter chip, Sheet's typed cell editors and select options, the slash menu, a
// Rollup value, an old diary's managed task section, Quick Add's error, the Integrity report (with findings and clean) and the Trash (empty and with a note). Under Tezhip and Tezhip gece each one must open; with PISI_APPEARANCE_FINGERPRINT each is measured, so a
// CSS change on them is compared before and after like the other surfaces (§3.3).

const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'pisi-electron-appearance-rare-')));
const projectPath = path.join(tempRoot, 'project');
const pisi = createPisiTasksE2E({ tempRoot, port: 9341, inspectPort: 9342 });
const { waitUntil } = pisi;

let app = null;
const run = (expression) => app.cdp.evaluate(expression);
const json = (value) => JSON.stringify(value);
const fingerprint = createPisiAppearanceFingerprint(run, 'appearance-rare');

const TABLE = "document.querySelector('#center-node-editor table[data-pisi-sheet]')";
let notePath = '';
let mapPath = '';

const caretAtEnd = `(() => {
    const editor = document.getElementById('center-node-editor-content');
    editor.focus();
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    return true;
})()`;

// Every surface closes before the next one opens.
const closeAll = `(() => {
    document.activeElement?.blur?.();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    document.querySelector('#pisi-confirm-overlay')?.remove();
    document.querySelector('.pisi-markdown-source-overlay')?.remove();
    window.hidePisiMapContextMenu?.();
    window.closePisiCommandCenter?.();
    window.closePisiQuickAddModal?.();
    document.querySelector('.pisi-portability-overlay:not([hidden]) .pisi-portability-dialog-close')?.click();
    window.closePisiUnifiedCommandMenu?.();
    document.querySelectorAll('.pisi-sheet-typed-editor, .pisi-sheet-column-menu').forEach((element) => element.remove());
    return true;
})()`;

const openNote = async () => {
    await run(`window.openPisiFileTab({ fullPath: ${json(notePath)}, name: ${json(path.basename(notePath))}, isFile: true }), true`);
    await waitUntil('note open', () => run(`document.querySelector('#center-node-editor')?.hidden === false && Boolean(${TABLE})`));
};

const openMap = async () => {
    await run(`(() => {
        const node = Array.from(document.querySelectorAll('.tree-node[data-path]')).find((n) => n.dataset.path === ${json(mapPath)});
        node?.querySelector(':scope > .tree-row')?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, detail: 1 }));
        return true;
    })()`);
    await waitUntil('map open', () => run(`window.activeMapPath === ${json(mapPath)} && document.getElementById('map-canvas')?.hidden === false`));
    await waitUntil('map cards', () => run("Boolean(document.querySelector('#map-board .map-node-box'))"));
};

const FIRST_CARD = "document.querySelector('#map-board .map-node-box')";

// The map with a selected card and the right panel's mind map tab.
const openMindMap = async () => {
    await openMap();
    await run(`(() => {
        window.clearSelectedMapNodes();
        ${FIRST_CARD}.classList.add('selected');
        document.querySelector('.right-panel-tab[data-right-tab="mindmap"]').click();
        return true;
    })()`);
    await waitUntil('mind map tab', () => run("document.getElementById('right-tab-mindmap')?.classList.contains('active') === true"));
    await waitUntil('focus button', () => run("document.getElementById('pisi-map-operational-focus')?.dataset.pisiFocusDegreeMenu === '1'"));
    await waitUntil('relationship button', () => run("Boolean(document.getElementById('pisi-map-operational-relationship-button'))"));
};

// Each surface: what to show first (the note or the map), how to open it (an expression, or a function giving one once the
// project paths are known), its root.
const SURFACES = [
    {
        name: 'confirm dialog',
        view: openNote,
        open: "void window.pisiConfirm('Bu not çöp kutusuna taşınsın mı?'), true",
        root: '#pisi-confirm-overlay'
    },
    {
        name: 'Markdown source',
        view: openNote,
        open: 'window.openPisiMarkdownSource(), true',
        root: '.pisi-markdown-source-overlay'
    },
    {
        name: 'keyboard shortcuts',
        view: openNote,
        open: "void window.openPisiCommandCenter('shortcuts'), true",
        ready: "Boolean(document.querySelector('.pisi-shortcut-row'))",
        root: '#pisi-command-center-overlay'
    },
    {
        name: 'history',
        view: openNote,
        open: () => `void window.openPisiHistoryDialog(null, ${json(notePath)}, 'note'), true`,
        ready: "Boolean(document.querySelector('.pisi-portability-overlay:not([hidden]) .pisi-history-row'))",
        root: '.pisi-portability-overlay:not([hidden])'
    },
    {
        name: 'templates',
        view: openNote,
        open: "void window.openPisiCommandCenter('templates'), true",
        ready: "Boolean(document.querySelector('.pisi-property-template-card'))",
        root: '#pisi-command-center-overlay'
    },
    {
        name: 'tab rename',
        view: openNote,
        open: `(() => {
            document.querySelector('.center-tab.active .center-tab-title').dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
            return true;
        })()`,
        ready: "Boolean(document.querySelector('.center-tab-rename-input'))",
        root: '#center-tabs'
    },
    {
        name: 'Explorer rename',
        view: openNote,
        open: () => `(() => {
            const row = Array.from(document.querySelectorAll('.tree-node[data-path]')).find((n) => n.dataset.path === ${json(mapPath)})?.querySelector(':scope > .tree-row');
            row.focus();
            row.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', bubbles: true, cancelable: true }));
            return true;
        })()`,
        ready: "Boolean(document.querySelector('.tree-rename-input'))",
        root: '#left-panel'
    },
    {
        name: 'slash menu',
        view: openNote,
        open: `(() => {
            ${caretAtEnd};
            document.execCommand('insertParagraph');
            return true;
        })()`,
        // The editor routes typed input: CDP types the slash.
        type: '/',
        ready: "Boolean(document.querySelector('#pisi-tag-menu .pisi-tag-option'))",
        root: '#pisi-tag-menu',
        after: "(() => { document.execCommand('delete'); return true; })()"
    },
    {
        name: 'select cell editor',
        view: openNote,
        open: `(() => {
            const table = ${TABLE};
            table.closest('.pisi-sheet-block').scrollIntoView({ block: 'center' });
            window.beginPisiSheetTypedCellEdit(table.querySelector('td[data-cell="C2"]'));
            return true;
        })()`,
        ready: "Boolean(document.querySelector('.pisi-sheet-typed-editor .pisi-sheet-option-choice'))",
        root: '.pisi-sheet-typed-editor'
    },
    {
        name: 'select cell editor with a choice',
        view: openNote,
        open: `(() => {
            const table = ${TABLE};
            table.closest('.pisi-sheet-block').scrollIntoView({ block: 'center' });
            const cell = table.querySelector('td[data-cell="C3"]');
            window.beginPisiSheetTypedCellEdit(cell);
            document.querySelector('.pisi-sheet-typed-editor .pisi-sheet-option-choice').click();
            setTimeout(() => window.beginPisiSheetTypedCellEdit(table.querySelector('td[data-cell="C3"]')), 100);
            return true;
        })()`,
        ready: 'Boolean(document.querySelector(\'.pisi-sheet-typed-editor .pisi-sheet-option-choice[aria-pressed="true"]\'))',
        root: '.pisi-sheet-typed-editor'
    },
    {
        name: 'date cell editor',
        view: openNote,
        open: `(() => {
            const table = ${TABLE};
            table.closest('.pisi-sheet-block').scrollIntoView({ block: 'center' });
            window.beginPisiSheetTypedCellEdit(table.querySelector('td[data-cell="D2"]'));
            return true;
        })()`,
        ready: "Boolean(document.querySelector('.pisi-sheet-typed-editor .pisi-sheet-date-input'))",
        root: '.pisi-sheet-typed-editor'
    },
    {
        name: 'select options',
        view: openNote,
        open: `(() => {
            const table = ${TABLE};
            table.closest('.pisi-sheet-block').scrollIntoView({ block: 'center' });
            const header = table.querySelector('thead th[data-col-header="2"]');
            const rect = header.getBoundingClientRect();
            const init = { bubbles: true, cancelable: true, button: 0, clientX: rect.left + 10, clientY: rect.top + 8 };
            for (const type of ['mousedown', 'mouseup', 'click']) header.dispatchEvent(new MouseEvent(type, init));
            return true;
        })()`,
        ready: "Boolean(document.querySelector('.pisi-sheet-column-menu .pisi-sheet-column-option-label'))",
        root: '.pisi-sheet-column-menu'
    },
    {
        name: 'Rollup value',
        view: openNote,
        open: `(() => {
            const block = document.querySelector('#center-node-editor .pisi-rollup-block');
            block.scrollIntoView({ block: 'center' });
            return true;
        })()`,
        ready: "Boolean(document.querySelector('#center-node-editor .pisi-rollup-block .pisi-rollup-block-value'))",
        root: '#center-node-editor .pisi-rollup-block'
    },
    {
        name: 'Rollup selected',
        view: openNote,
        open: `(() => {
            const block = document.querySelector('#center-node-editor .pisi-rollup-block');
            block.scrollIntoView({ block: 'center' });
            window.selectPisiBlock(document.getElementById('center-node-editor-content'), block);
            return true;
        })()`,
        ready: "Boolean(document.querySelector('#center-node-editor .pisi-rollup-block.pisi-block-active'))",
        root: '#center-node-editor .pisi-rollup-block'
    },
    {
        name: 'cell editing',
        view: openNote,
        open: `(() => {
            const table = ${TABLE};
            table.closest('.pisi-sheet-block').scrollIntoView({ block: 'center' });
            window.beginPisiSheetCellEdit(table.querySelector('td[data-cell="A2"]'));
            return true;
        })()`,
        ready: `Boolean(${TABLE}.querySelector('td.pisi-sheet-cell-editing'))`,
        root: '#center-node-editor .pisi-sheet-block',
        after: "(() => { document.activeElement?.blur?.(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true; })()"
    },
    {
        name: 'properties open',
        view: openNote,
        open: "document.querySelector('#center-node-editor .pisi-node-properties-toggle').click(), true",
        ready: "document.querySelector('#center-node-editor .pisi-node-toolbar-frame')?.dataset.propertiesOpen === 'true'",
        root: '#center-node-editor .pisi-node-toolbar-frame',
        after: "document.querySelector('#center-node-editor .pisi-node-properties-toggle').click(), true"
    },
    {
        name: 'map context menu',
        view: openMap,
        open: `(() => {
            const rect = document.getElementById('map-canvas').getBoundingClientRect();
            window.showPisiMapContextMenu(rect.left + rect.width - 220, rect.top + 120);
            return true;
        })()`,
        root: '#pisi-map-context-menu'
    },
    {
        name: 'card context menu',
        view: openMap,
        open: `(() => {
            const box = ${FIRST_CARD};
            const rect = box.getBoundingClientRect();
            box.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: rect.left + 20, clientY: rect.top + 20 }));
            return true;
        })()`,
        root: '#pisi-map-context-menu'
    },
    {
        name: 'card rename',
        view: openMap,
        open: `(() => {
            ${FIRST_CARD}.querySelector('.map-node-title').dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
            return true;
        })()`,
        ready: "Boolean(document.querySelector('.map-node-title-input'))",
        root: '#map-board .map-node-box[data-renaming="1"]'
    },
    {
        name: 'selection customization',
        view: openMap,
        open: `(() => {
            window.clearSelectedMapNodes();
            ${FIRST_CARD}.classList.add('selected');
            document.querySelector('.right-panel-tab[data-right-tab="customizations"]').click();
            window.renderPisiMapCustomizationPanel();
            return true;
        })()`,
        ready: "Boolean(document.querySelector('#pisi-map-customize-panel .pisi-selection-customize-row'))",
        root: '#pisi-map-customize-panel'
    },
    {
        // An old diary's managed task section (before G2): there is no conversion step, so old projects still hold its HTML
        // and the editor shows it. Shown in the editor only, never saved.
        name: 'old diary task section',
        view: openNote,
        open: `(() => {
            const row = (checked, text) => '<div class="pisi-diary-managed-block" data-pisi-diary-status="' + (checked ? 'done' : 'todo') + '">' +
                '<span class="pisi-block-task-marker pisi-diary-task-marker" contenteditable="false" role="checkbox" aria-checked="' + checked + '" tabindex="0">' + (checked ? '☑' : '☐') + '</span>' +
                '<span class="pisi-diary-task-text">' + text + '</span><span class="pisi-diary-managed-meta" contenteditable="false">· Inbox</span></div>';
            const section = document.createElement('div');
            section.dataset.e2eOldDiarySection = '';
            section.innerHTML = row(false, 'Raporu gönder') + row(true, 'Egzersiz');
            document.getElementById('center-node-editor-content').append(section);
            section.scrollIntoView({ block: 'center' });
            return true;
        })()`,
        root: '[data-e2e-old-diary-section]',
        after: "(document.querySelector('[data-e2e-old-diary-section]')?.remove(), true)"
    },
    {
        // A selected relationship line with its "⋯" trigger, then the line's menu.
        name: 'selected edge',
        view: openMap,
        open: `(() => {
            const group = document.querySelector('#map-connections .map-edge-group[data-edge-id]');
            window.selectPisiMapEdge(group.dataset.edgeId);
            return true;
        })()`,
        ready: "Boolean(document.querySelector('#map-connections .map-edge-group.selected .map-edge-menu-hit'))",
        root: '#map-connections'
    },
    {
        name: 'edge menu',
        view: openMap,
        open: `(() => {
            const trigger = document.querySelector('#map-connections .map-edge-group[data-edge-id] .map-edge-menu-trigger');
            trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
            return true;
        })()`,
        ready: "Boolean(document.querySelector('.pisi-map-edge-menu .pisi-map-edge-menu-type.current'))",
        root: '.pisi-map-edge-menu'
    },
    {
        // The mind map tab's focus menu: its button and the menu.
        name: 'mind map focus menu',
        view: openMindMap,
        open: `(() => {
            const button = document.getElementById('pisi-map-operational-focus');
            button.disabled = false;
            button.click();
            return true;
        })()`,
        ready: "document.getElementById('pisi-map-operational-focus')?.getAttribute('aria-expanded') === 'true'",
        root: '#pisi-map-focus-degree-menu',
        alsoRoot: '#right-tab-mindmap'
    },
    {
        name: 'mind map relationship menu',
        view: openMindMap,
        open: "document.getElementById('pisi-map-operational-relationship-button').click(), true",
        ready: "document.getElementById('pisi-map-operational-relationship-button')?.getAttribute('aria-expanded') === 'true'",
        root: '#pisi-map-relationship-menu'
    },
    {
        // The relationship button while its menu is open and a relationship is chosen (the app's own attributes, set here
        // without changing the map's saved filter; the mind map resyncs them on its own renders, so they are held while measured).
        name: 'mind map relationship button',
        view: async () => {
            await openMindMap();
            await sleep(1000);
        },
        open: `(() => {
            const hold = () => {
                const button = document.getElementById('pisi-map-operational-relationship-button');
                if (!button) return;
                if (button.getAttribute('aria-expanded') !== 'true') button.setAttribute('aria-expanded', 'true');
                if (button.getAttribute('aria-pressed') !== 'true') button.setAttribute('aria-pressed', 'true');
            };
            window.pisiE2eHold = new MutationObserver(hold);
            window.pisiE2eHold.observe(document.getElementById('right-tab-mindmap'), {
                subtree: true,
                childList: true,
                attributes: true,
                attributeFilter: ['aria-expanded', 'aria-pressed']
            });
            hold();
            return true;
        })()`,
        ready: 'document.getElementById(\'pisi-map-operational-relationship-button\')?.matches(\'[aria-expanded="true"][aria-pressed="true"]\')',
        root: '#right-tab-mindmap',
        after: `(() => {
            window.pisiE2eHold?.disconnect();
            const button = document.getElementById('pisi-map-operational-relationship-button');
            button.setAttribute('aria-expanded', 'false');
            button.setAttribute('aria-pressed', 'false');
            return true;
        })()`
    },
    {
        name: 'tutorial page',
        view: openNote,
        open: "void window.openPisiCommandCenter('tutorial'), true",
        ready: "Boolean(document.querySelector('.pisi-tutorial-page-card .pisi-tutorial-page-start'))",
        root: '#pisi-command-center-overlay'
    },
    {
        name: 'tutorial step',
        view: openNote,
        open: 'window.startPisiTutorial(), true',
        ready: "Boolean(document.querySelector('#pisi-tutorial-overlay:not([hidden]) .pisi-tutorial-card .pisi-tutorial-primary'))",
        root: '#pisi-tutorial-overlay',
        after: 'window.finishPisiTutorial(true), true'
    },
    {
        // An image block selected in the note, with its toolbar and the alt text field. The block is only shown, never saved.
        name: 'image controls',
        view: openNote,
        open: `(() => {
            const block = document.createElement('div');
            block.className = 'pisi-editor-block pisi-image-block';
            block.dataset.pisiBlockType = 'image';
            block.dataset.e2eImage = '';
            block.contentEditable = 'false';
            const img = document.createElement('img');
            img.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="160"><rect width="320" height="160" fill="#c9b27c"/></svg>');
            img.alt = 'Örnek görsel';
            img.width = 320;
            img.height = 160;
            block.append(img);
            document.getElementById('center-node-editor-content').append(block);
            block.scrollIntoView({ block: 'center' });
            img.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }));
            document.querySelector('.pisi-image-controls [data-pisi-image-action="alt"]').click();
            return true;
        })()`,
        ready: "Boolean(document.querySelector('.pisi-image-controls:not([hidden]) .pisi-image-controls-alt:not([hidden])'))",
        root: '.pisi-image-controls',
        after: `(() => {
            document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }));
            document.querySelector('[data-e2e-image]')?.remove();
            return true;
        })()`
    },
    {
        // A web link in the note under the pointer: its tooltip. The paragraph is only shown, never saved.
        name: 'link tooltip',
        // Scrolled into view first: the tooltip hides on scroll.
        view: async () => {
            await openNote();
            await run(`(() => {
                const paragraph = document.createElement('div');
                paragraph.className = 'pisi-editor-block';
                paragraph.dataset.e2eLink = '';
                paragraph.innerHTML = 'Kaynak: <a href="https://example.com/kaynak">örnek kaynak</a>';
                document.getElementById('center-node-editor-content').append(paragraph);
                paragraph.scrollIntoView({ block: 'center' });
                return true;
            })()`);
            await sleep(300);
        },
        open: "document.querySelector('[data-e2e-link] a').dispatchEvent(new PointerEvent('pointerover', { bubbles: true })), true",
        ready: "Boolean(document.querySelector('.pisi-link-tooltip:not([hidden]) .pisi-link-tooltip-url')?.textContent)",
        root: '.pisi-link-tooltip',
        after: `(() => {
            document.body.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
            document.querySelector('[data-e2e-link]')?.remove();
            return true;
        })()`
    },
    {
        name: 'link editor',
        view: async () => {
            await openNote();
            await run(caretAtEnd);
        },
        open: "window.openPisiLinkDialog(document.getElementById('center-node-editor-content')), true",
        ready: "Boolean(document.querySelector('.pisi-link-editor:not([hidden]) [data-pisi-link-url]'))",
        root: '.pisi-link-editor',
        after: 'window.closePisiLinkDialog(), true'
    },
    {
        // The chooser a [[Title]] link opens when several notes have the title (its markup, as pisi-wiki-links.mjs builds it).
        name: 'wiki chooser',
        view: openNote,
        open: `(() => {
            const chooser = document.createElement('div');
            chooser.className = 'pisi-wiki-chooser';
            chooser.setAttribute('role', 'menu');
            chooser.style.left = '240px';
            chooser.style.top = '160px';
            const heading = document.createElement('div');
            heading.className = 'pisi-wiki-chooser-heading';
            heading.textContent = 'Bu başlığı taşıyan birden fazla not var';
            chooser.append(heading);
            for (const [title, where] of [['Ders', 'Notlar/Ders.node'], ['Ders', 'Arşiv/Ders.node']]) {
                const option = document.createElement('button');
                option.type = 'button';
                option.setAttribute('role', 'menuitem');
                const strong = document.createElement('strong');
                strong.textContent = title;
                const span = document.createElement('span');
                span.textContent = where;
                option.append(strong, span);
                chooser.append(option);
            }
            chooser.dataset.e2eChooser = '';
            document.body.append(chooser);
            return true;
        })()`,
        root: '.pisi-wiki-chooser',
        after: "(document.querySelector('[data-e2e-chooser]')?.remove(), true)"
    },
    {
        // A relationship's operational label and a task dependency line with its label (their markup, as
        // pisi-map-operational-render.mjs draws them when the map's operational view asks for them).
        name: 'map operational labels',
        view: openMap,
        open: `(() => {
            const svg = document.getElementById('map-connections');
            const group = svg.querySelector('.map-edge-group[data-edge-id]');
            const point = group.querySelector('.map-edge').getPointAtLength(group.querySelector('.map-edge').getTotalLength() / 2);
            const make = (name, className, attributes, text) => {
                const element = document.createElementNS('http://www.w3.org/2000/svg', name);
                element.classList.add(className);
                for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
                if (text) element.textContent = text;
                return element;
            };
            group.appendChild(make('text', 'pisi-map-edge-operational-label', { x: point.x, y: point.y - 8, 'data-e2e-label': '' }, 'ilgili'));
            const dependencies = make('g', 'pisi-e2e-dependencies', { id: 'pisi-map-task-dependencies', 'data-pisi-derived': 'task-dependencies' });
            dependencies.appendChild(make('path', 'pisi-map-task-dependency', { d: 'M ' + point.x + ' ' + (point.y + 40) + ' h 160' }));
            dependencies.appendChild(make('text', 'pisi-map-task-dependency-label', { x: point.x + 40, y: point.y + 49 }, 'blocked by'));
            svg.appendChild(dependencies);
            return true;
        })()`,
        root: '#map-connections',
        after: `(() => {
            document.querySelector('[data-e2e-label]')?.remove();
            document.getElementById('pisi-map-task-dependencies')?.remove();
            return true;
        })()`
    },
    {
        // A card's property badges: text, multiselect and the overflow count (their markup, as pisi-map-property-badges.mjs
        // draws them for the badges chosen in the preferences).
        name: 'map property badges',
        view: openMap,
        open: `(() => {
            const host = document.createElement('div');
            host.className = 'pisi-map-property-badges';
            host.dataset.e2eBadges = '';
            for (const [type, text] of [['text', 'Kimya'], ['multiselect', 'sınav'], ['overflow', '+2']]) {
                const badge = document.createElement('span');
                badge.className = 'pisi-map-property-badge pisi-map-property-badge-' + type;
                badge.textContent = text;
                host.appendChild(badge);
            }
            ${FIRST_CARD}.appendChild(host);
            return true;
        })()`,
        root: '#map-board .map-node-box',
        after: "(document.querySelector('[data-e2e-badges]')?.remove(), true)"
    },
    {
        // The map badge preferences with two badges chosen and the picker's types open.
        name: 'badge preferences',
        view: async () => {
            await openMap();
            // The map's customization context settles first: its event rebuilds the preferences group.
            await sleep(1000);
            await run(`(() => {
                const store = JSON.parse(localStorage.getItem('pisi.map.propertyBadges.v1') || '{}');
                store[window.activeMapPath] = [
                    { id: 'puan', name: 'Puan', type: 'number' },
                    { id: 'etiketler', name: 'Etiketler', type: 'multiselect' }
                ];
                localStorage.setItem('pisi.map.propertyBadges.v1', JSON.stringify(store));
                return true;
            })()`);
            await run("window.openPisiCommandCenter('preferences')");
            await waitUntil('badge preferences', () =>
                run("Boolean(document.querySelector('#pisi-map-property-badge-preferences .pisi-badge-preference-item'))")
            );
        },
        open: "document.getElementById('pisi-add-map-property-badge').click(), true",
        ready: "Boolean(document.querySelector('.pisi-badge-picker:not([hidden]) .pisi-badge-picker-option'))",
        root: '#pisi-map-property-badge-preferences',
        // The picker is moved to the body (pisi-map-property-badge-portal.mjs).
        alsoRoot: 'body > .pisi-badge-picker.pisi-badge-picker-portal'
    },
    {
        name: 'badge picker properties',
        view: async () => {
            await openMap();
            // The map's customization context settles first: its event rebuilds the preferences group.
            await sleep(1000);
            await run("window.openPisiCommandCenter('preferences')");
            await waitUntil('badge preferences', () => run("Boolean(document.getElementById('pisi-add-map-property-badge'))"));
            await sleep(500);
            await run("document.getElementById('pisi-add-map-property-badge').click(), true");
            await waitUntil('badge types', () => run("Boolean(document.querySelector('.pisi-badge-picker:not([hidden]) .pisi-badge-picker-option'))"));
        },
        // Shown again once the property list is in, so the portal places it for its final height.
        open: `(() => {
            const picker = document.querySelector('.pisi-badge-picker');
            picker.querySelector('.pisi-badge-picker-option').click();
            picker.hidden = true;
            picker.hidden = false;
            return true;
        })()`,
        ready: "Boolean(document.querySelector('.pisi-badge-picker:not([hidden]) .pisi-badge-picker-back'))",
        root: '#pisi-map-property-badge-preferences',
        // The picker is moved to the body (pisi-map-property-badge-portal.mjs).
        alsoRoot: 'body > .pisi-badge-picker.pisi-badge-picker-portal',
        after: `(() => {
            const store = JSON.parse(localStorage.getItem('pisi.map.propertyBadges.v1') || '{}');
            delete store[window.activeMapPath];
            localStorage.setItem('pisi.map.propertyBadges.v1', JSON.stringify(store));
            return true;
        })()`
    },
    {
        // A property filter chip in the mind map tab and the pressed "dim filtered" button (the chip's markup and the app's
        // attribute, held while measured: the tab resyncs them on its own renders).
        name: 'mind map scope filter',
        view: async () => {
            await openMindMap();
            await sleep(1000);
        },
        open: `(() => {
            const hold = () => {
                const chips = document.getElementById('pisi-map-scope-filter-chips');
                if (chips && !chips.querySelector('.pisi-map-scope-filter-chip')) {
                    const chip = document.createElement('button');
                    chip.type = 'button';
                    chip.className = 'pisi-map-scope-filter-chip';
                    chip.textContent = 'Puan > 50 ×';
                    chips.appendChild(chip);
                }
                const dim = document.getElementById('pisi-map-dim-filtered');
                if (dim && dim.getAttribute('aria-pressed') !== 'true') dim.setAttribute('aria-pressed', 'true');
            };
            window.pisiE2eHold = new MutationObserver(hold);
            window.pisiE2eHold.observe(document.getElementById('right-tab-mindmap'), {
                subtree: true,
                childList: true,
                attributes: true,
                attributeFilter: ['aria-pressed']
            });
            hold();
            return true;
        })()`,
        ready: "Boolean(document.querySelector('#pisi-map-scope-filter-chips .pisi-map-scope-filter-chip')) && document.getElementById('pisi-map-dim-filtered')?.getAttribute('aria-pressed') === 'true'",
        root: '#right-tab-mindmap',
        after: `(() => {
            window.pisiE2eHold?.disconnect();
            document.querySelectorAll('#pisi-map-scope-filter-chips .pisi-map-scope-filter-chip').forEach((chip) => chip.remove());
            document.getElementById('pisi-map-dim-filtered')?.setAttribute('aria-pressed', 'false');
            return true;
        })()`
    },
    {
        // Quick Add when the note list could not load: the error replaces the form.
        name: 'Quick Add error',
        view: openNote,
        open: 'window.openPisiQuickAddModal(), true',
        ready: `(() => {
            const body = document.querySelector('.pisi-quick-add-overlay:not([hidden]) .pisi-quick-add-body');
            if (!body?.querySelector('form, .pisi-quick-add-form')) return false;
            const error = document.createElement('div');
            error.className = 'pisi-quick-add-error';
            error.textContent = 'Görev eklenemedi.';
            body.replaceChildren(error);
            return true;
        })()`,
        root: '.pisi-quick-add-overlay:not([hidden])'
    },
    {
        // The Integrity report in Settings with findings of each kind (drawn from a fixed report: the project is clean).
        name: 'Integrity report',
        view: openNote,
        open: "void window.openPisiCommandCenter('settings'), true",
        ready: `(() => {
            const root = document.querySelector('.pisi-integrity-expanded .pisi-integrity-report');
            if (!root) return false;
            const repair = (safety, action, description) => ({ id: 'r-' + action, safety, action, description, path: 'Notlar/Proje.node' });
            window.renderIntegrityReport(root, {
                healthy: false,
                clean: false,
                auditedAt: '2026-12-01T09:30:00.000Z',
                summary: { files: 12, nodes: 8, maps: 1, tasks: 4, relationships: 2, trashItems: 1, mutationJournals: 0, critical: 0, errors: 1, warnings: 1, safeRepairs: 1 },
                authorities: { tasks: 'tasks.json', relationships: 'relationships.json', mapState: 'maps' },
                repairPlan: { safe: [repair('safe', 'rebuild-index', 'Dizini yeniden kur')], review: [repair('review', 'task-place-in-today-diary', 'Görevi bugünün günlüğüne koy')], manual: [] },
                issues: [
                    { severity: 'error', domain: 'tasks', code: 'task-place-missing', message: 'Görevin yeri yok.', path: 'Notlar/Proje.node', entityId: 'task_1', repair: repair('review', 'task-place-in-today-diary', 'Görevi bugünün günlüğüne koy') },
                    { severity: 'warning', domain: 'project', code: 'index-stale', message: 'Dizin eski.', path: '.pisi/index.json', repair: repair('safe', 'rebuild-index', 'Dizini yeniden kur') }
                ]
            }, { onRepair: () => {} });
            root.closest('.pisi-integrity-expanded').scrollIntoView({ block: 'start' });
            return true;
        })()`,
        root: '.pisi-integrity-expanded'
    },
    {
        name: 'Integrity report clean',
        view: openNote,
        open: "void window.openPisiCommandCenter('settings'), true",
        ready: `(() => {
            const root = document.querySelector('.pisi-integrity-expanded .pisi-integrity-report');
            if (!root) return false;
            window.renderIntegrityReport(root, {
                healthy: true,
                clean: true,
                auditedAt: '2026-12-01T09:30:00.000Z',
                summary: { files: 12, nodes: 8, maps: 1, tasks: 4, relationships: 2, trashItems: 0, mutationJournals: 0, critical: 0, errors: 0, warnings: 0, safeRepairs: 0 },
                authorities: { tasks: 'tasks.json', relationships: 'relationships.json', mapState: 'maps' },
                repairPlan: { safe: [], review: [], manual: [] },
                issues: []
            });
            root.closest('.pisi-integrity-expanded').scrollIntoView({ block: 'start' });
            return true;
        })()`,
        root: '.pisi-integrity-expanded'
    }
];

async function openSurface(surface) {
    await run(closeAll);
    await sleep(100);
    await surface.view();
    await run(typeof surface.open === 'function' ? surface.open() : surface.open);
    if (surface.type) await app.cdp.request('Input.insertText', { text: surface.type });
    await waitUntil(surface.name + ' open', () => run(`Boolean(document.querySelector(${json(surface.root)})?.getClientRects().length)`));
    if (surface.ready) await waitUntil(surface.name + ' ready', () => run(surface.ready));
    await sleep(200);
}

async function choose(id) {
    await run(closeAll);
    await run("window.openPisiCommandCenter('preferences')");
    await waitUntil('appearance card ' + id, () => run(`Boolean(document.querySelector('.pisi-theme-option[data-theme="${id}"]'))`));
    await run(`document.querySelector('.pisi-theme-option[data-theme="${id}"]').click()`);
    await waitUntil('appearance ' + id, () => run(`document.querySelector('.pisi-theme-option[data-theme="${id}"]').getAttribute('aria-pressed') === 'true'`));
    await run('window.closePisiCommandCenter(), true');
    await sleep(150);
}

try {
    await generatePisiProjectFixture(projectPath, { notes: 4, perMap: 2, tasks: 2, taskModel: 2, relationships: true, today: getPisiTodayIsoDate() });
    const folder = (await fs.readdir(projectPath)).find((name) => name.startsWith('nd_'));
    notePath = path.join(
        projectPath,
        folder,
        (await fs.readdir(path.join(projectPath, folder))).find((name) => name.endsWith('.node'))
    );
    mapPath = path.join(
        projectPath,
        (await fs.readdir(projectPath)).find((name) => name.endsWith('.map'))
    );
    app = await pisi.launch(projectPath);
    await app.cdp.request('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await run(`window.openPisiFileTab({ fullPath: ${json(notePath)}, name: ${json(path.basename(notePath))}, isFile: true }), true`);
    await waitUntil('note open', () => run("Boolean(document.querySelector('#center-node-editor-content')?.textContent.trim())"));

    // A sheet with a select column and a date column.
    await run(caretAtEnd);
    await run("document.querySelector('#center-node-editor [data-pisi-table-trigger]').click(), true");
    await waitUntil('sheet inserted', () => run(`Boolean(${TABLE}?.querySelector('td[data-cell]'))`));
    await run(`(() => {
        const table = ${TABLE};
        const rows = [['Ders', 'Puan', 'Durum', 'Tarih'], ['Tarih', '82', 'iyi', '2026-12-01'], ['Kimya', '45', 'zayıf', '2026-12-02']];
        rows.forEach((row, r) => row.forEach((value, c) => window.setPisiSheetCellSource(table, r, c, { value, formula: null })));
        window.updatePisiSheetField(table, 2, { type: 'select', options: [{ label: 'iyi' }, { label: 'orta' }, { label: 'zayıf' }] });
        window.updatePisiSheetField(table, 3, { type: 'date' });
        window.renderPisiSheetDatabase(table);
        return true;
    })()`);

    // A Rollup block that counts the notes this one relates to (a relation property with two notes).
    const others = (await fs.readdir(path.dirname(notePath))).filter((name) => name.endsWith('.node') && path.join(path.dirname(notePath), name) !== notePath);
    await run(caretAtEnd);
    await run("document.querySelector('#center-node-editor [data-pisi-rollup-trigger]').click(), true");
    await waitUntil('Rollup editor open', () =>
        run("Boolean(document.querySelector('.pisi-rollup-block-overlay:not([hidden]) .pisi-rollup-block-editor-form'))")
    );
    await run("(window.pisiRollupBlockState.isNew = false, document.querySelector('.pisi-rollup-block-dialog-close').click(), true)");
    await run(`(() => {
        const block = document.querySelector('#center-node-editor .pisi-rollup-block');
        block.dataset.pisiRollupRelation = 'İlgili';
        block.dataset.pisiRollupAggregate = 'count';
        const documents = ${json(others)}.map((name) => ({ path: name, title: name, properties: [] }));
        void window.renderPisiRollupBlock(block, {
            currentRecord: { properties: [{ id: 'ilgili', name: 'İlgili', type: 'relation', value: documents.map((item) => item.path) }] },
            documents
        });
        return true;
    })()`);

    // The templates page without a template, then a template for the page.
    const emptyTemplates = {
        name: 'templates empty',
        view: openNote,
        open: "void window.openPisiCommandCenter('templates'), true",
        ready: "Boolean(document.querySelector('.pisi-property-template-empty'))",
        root: '#pisi-command-center-overlay'
    };
    for (const appearance of ['tezhip', 'tezhip-night']) {
        await choose(appearance);
        await openSurface(emptyTemplates);
        await fingerprint.capture(emptyTemplates.name + ' under ' + appearance, emptyTemplates.root);
    }
    const saved = await run(`window.pisiProject.saveDatabaseTemplate(window.currentProjectFolder, {
        name: 'Ders kaydı',
        description: 'Ders ve puan',
        nodeType: 'note',
        properties: [{ id: 'puan', name: 'Puan', type: 'number', value: 0 }]
    }).then((result) => Boolean(result?.ok))`);
    assert(saved, 'A property template is saved for the templates page');

    for (const appearance of ['tezhip', 'tezhip-night']) {
        await choose(appearance);
        for (const surface of SURFACES) {
            await openSurface(surface);
            const where = surface.name + ' under ' + appearance;
            await fingerprint.capture(where, surface.root);
            if (surface.alsoRoot) await fingerprint.capture(surface.name + ' (' + surface.alsoRoot + ') under ' + appearance, surface.alsoRoot);
            if (surface.after) await run(surface.after);
        }
        await run(closeAll);
    }

    // The Trash page, empty and then with one note in it. Earlier steps may have put items there, so it is emptied first; the
    // card's lines (path, time) are fixed so that two runs measure the same text.
    const trash = (name, ready) => ({
        name,
        view: openNote,
        open: "void window.openPisiCommandCenter('trash'), true",
        ready,
        root: '#pisi-command-center-overlay'
    });
    const emptyTrash = trash('trash empty', "Boolean(document.querySelector('.pisi-trash-empty'))");
    const fullTrash = trash(
        'trash',
        `(() => {
            const metas = document.querySelectorAll('.pisi-trash-card .pisi-trash-meta');
            if (!metas.length) return false;
            metas.forEach((meta, index) => (meta.textContent = ['Yer: Notlar/Ders.node', 'Silinme: 01.12.2026 09:30', 'Bağlantılar: 0'][index % 3]));
            return true;
        })()`
    );
    await run(closeAll);
    const emptied = await run(
        "window.pisiDomain.command('trash.empty.v1', { projectFolder: window.currentProjectFolder }).then((result) => Boolean(result?.ok))"
    );
    assert(emptied, 'The Trash is emptied');
    for (const appearance of ['tezhip', 'tezhip-night']) {
        await choose(appearance);
        await openSurface(emptyTrash);
        await fingerprint.capture(emptyTrash.name + ' under ' + appearance, emptyTrash.root);
    }
    await run(closeAll);
    const trashed = await run(
        `window.pisiDomain.command('project.item.delete.v1', { targetPath: ${json(path.join(path.dirname(notePath), others[0]))} }).then((result) => Boolean(result?.ok))`
    );
    assert(trashed, 'A note goes to the Trash');
    for (const appearance of ['tezhip', 'tezhip-night']) {
        await choose(appearance);
        await openSurface(fullTrash);
        await fingerprint.capture(fullTrash.name + ' under ' + appearance, fullTrash.root);
    }
    await run(closeAll);

    await assertIntegrityClean(app, 'rare surfaces');
    await fingerprint.save();
    console.log('Rare surfaces E2E passed: ' + (SURFACES.length + 3) + ' surfaces under Tezhip and Tezhip gece.');
} finally {
    await pisi.stop();
    await fs.rm(tempRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
