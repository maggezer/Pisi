import { buildPisiMapNoteTree } from '../../shared/map-view.mjs';

export function isPisiInternalTreeItem(item) {
    const pathName = String(item?.fullPath || '')
        .split(/[\\/]/)
        .filter(Boolean)
        .pop();
    const name = String(item?.name || item?.fileName || pathName || '')
        .trim()
        .toLowerCase();

    return name === '.pisi-history';
}

const folderTreeLoadRequests = new WeakMap();

export async function loadFolderChildren(folderPath, containerEl, level, rootRender = null) {
    const request = {};
    const projectFolder = window.currentProjectFolder;
    folderTreeLoadRequests.set(containerEl, request);
    const isCurrent = () =>
        folderTreeLoadRequests.get(containerEl) === request &&
        window.currentProjectFolder === projectFolder &&
        (!rootRender || isCurrentPisiTreeRootRender(rootRender.renderId, rootRender.rootPath));

    if (!isCurrent()) return false;

    const result = await window.pisiProject?.listFolder?.(folderPath);
    if (!isCurrent()) return false;

    if (!result || !result.ok) {
        const fragment = document.createDocumentFragment();
        const errorRow = document.createElement('div');
        errorRow.className = 'tree-row';
        errorRow.style.paddingLeft = `${level * 14 + 6}px`;
        errorRow.textContent = '⚠️ ' + (result?.error || 'Klasör okunamadı');
        fragment.appendChild(errorRow);
        containerEl.replaceChildren(fragment);
        return false;
    }

    const fragment = document.createDocumentFragment();

    const visibleItems = Array.isArray(result.items) ? result.items.filter((item) => !isPisiInternalTreeItem(item)) : [];

    for (const item of visibleItems) {
        const childNode = await createTreeNode(item, level);
        if (!isCurrent()) return false;
        fragment.appendChild(childNode);
    }

    if (!isCurrent()) return false;
    containerEl.replaceChildren(fragment);
    return true;
}

export function makeTreeItemFromMapNode(mapNode, children = []) {
    return {
        name: mapNode.fileName,
        displayName: mapNode.metadata?.title || mapNode.fileName.replace(/\.node$/i, ''),
        fullPath: mapNode.fullPath,
        type: 'file',
        isDirectory: false,
        isFile: true,
        metadata: mapNode.metadata || null,
        sidecarPath: mapNode.metadata?.sidecar || null,
        children
    };
}

/** The map's notes as tree items, nested by the shared hierarchy rule (shared/map-view.mjs). */
export function buildMapNodeTreeItems(nodes = [], edges = []) {
    const toTreeItem = ({ node, children }) => makeTreeItemFromMapNode(node, children.map(toTreeItem));
    return buildPisiMapNoteTree(nodes, edges).map(toTreeItem);
}

export async function loadSyntheticTreeChildren(items, containerEl, level) {
    const fragment = document.createDocumentFragment();

    for (const item of items) {
        const childNode = await createTreeNode(item, level);
        fragment.appendChild(childNode);
    }

    containerEl.replaceChildren(fragment);
}

const mapTreeLoadRequests = new WeakMap();

export async function loadMapTreeChildren(mapPath, containerEl, level) {
    const request = {};
    const projectFolder = window.currentProjectFolder;
    mapTreeLoadRequests.set(containerEl, request);
    const isCurrent = () => mapTreeLoadRequests.get(containerEl) === request && window.currentProjectFolder === projectFolder;
    try {
        const result = await window.pisiProject?.listMapNodes?.(mapPath);
        if (!isCurrent()) return;

        if (!result || !result.ok) {
            const fragment = document.createDocumentFragment();
            const errorRow = document.createElement('div');
            errorRow.className = 'tree-row';
            errorRow.style.paddingLeft = `${level * 14 + 6}px`;
            errorRow.textContent = '⚠️ ' + (result?.error || 'Haritanın not listesi okunamadı');

            fragment.appendChild(errorRow);
            containerEl.replaceChildren(fragment);
            return;
        }

        const treeItems = buildMapNodeTreeItems(result.nodes || [], result.edges || []);

        const fragment = document.createDocumentFragment();

        for (const item of treeItems) {
            const childNode = await createTreeNode(item, level);
            if (!isCurrent()) return;
            fragment.appendChild(childNode);
        }

        containerEl.replaceChildren(fragment);
    } catch (error) {
        if (!isCurrent()) return;
        console.error('[PISI] Harita ağacı yüklenirken hata:', error);

        const fragment = document.createDocumentFragment();
        const errorRow = document.createElement('div');
        errorRow.className = 'tree-row';
        errorRow.style.paddingLeft = `${level * 14 + 6}px`;
        errorRow.textContent = '⚠️ Map tree hatası: ' + error.message;

        fragment.appendChild(errorRow);
        containerEl.replaceChildren(fragment);
    }
}
