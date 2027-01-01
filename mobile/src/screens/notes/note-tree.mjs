// The Notes tab's tree: the desktop Explorer's (renderer/tree/, the list in
// main/functions/project-operations.js) for reading. Folders come first, then
// maps and notes together, by file name in Turkish order. A map holds its notes, nested by its
// hierarchy (shared/map-view.mjs). The managed `nd_…` folder of a map is not a
// folder of the tree; a note left in one without its map stands where that
// folder is, so no note is out of reach. Pure: nothing is read or written here.

import { isPisiManagedSidecarFolder } from '../../../../shared/document-naming.mjs';
import { buildPisiMapNoteTree } from '../../../../shared/map-view.mjs';
import { baseName, joinKey, parentKey } from '../../data/drivers/keys.mjs';
import { getMapTitleFromKey } from '../../data/map-repo.mjs';

const byName = new Intl.Collator('tr');
const compare = (a, b) => Number(b.type === 'folder') - Number(a.type === 'folder') || byName.compare(a.name, b.name);

/**
 * The project's tree from the index entries: `{ type: 'folder', key, name, children }`,
 * `{ type: 'map', key, name, title }` and `{ type: 'note', key, name, note }`.
 * A diary day is not in it, and a folder without a note or a map is left out.
 */
export function buildNoteTree({ notes, maps }) {
    const root = { type: 'folder', key: '', name: '', children: [] };
    const folders = new Map([['', root]]);
    const mapIds = new Set(maps.map((map) => `${parentKey(map.key)}\n${map.id}`));

    function getFolder(key) {
        let folder = folders.get(key);
        if (!folder) {
            folder = { type: 'folder', key, name: baseName(key), children: [] };
            folders.set(key, folder);
            getFolder(parentKey(key)).children.push(folder);
        }
        return folder;
    }
    const isOnMap = (folder) => mapIds.has(`${parentKey(folder)}\n${baseName(folder).split('__').at(-1)}`);

    for (const note of notes) {
        if (note.kind !== 'note') continue;
        let folder = parentKey(note.key);
        if (isPisiManagedSidecarFolder(baseName(folder))) {
            if (isOnMap(folder)) continue;
            folder = parentKey(folder);
        }
        getFolder(folder).children.push({ type: 'note', key: note.key, name: baseName(note.key), note });
    }
    for (const map of maps) {
        getFolder(parentKey(map.key)).children.push({ type: 'map', key: map.key, name: baseName(map.key), title: getMapTitleFromKey(map.key, map.id) });
    }
    for (const folder of folders.values()) folder.children.sort(compare);
    return root.children;
}

/** A map read by `project.maps.read` as the tree needs it: its notes nested, or null when it cannot be read. */
export const getMapBranch = (map) => (map?.ok ? buildPisiMapNoteTree(map.nodes, map.edges) : null);

/**
 * The rows to draw, top to bottom. `open` holds the ids of the open branches;
 * `branches` the read maps (`key → getMapBranch()`), a map not read yet has no
 * rows under it; `getNote(key)` the index entry of a note on a map.
 */
export function listTreeRows(tree, { open, branches, getNote }) {
    const rows = [];
    const push = (row) => rows.push({ open: false, expandable: false, ...row });

    function addMapNotes(mapKey, items, level) {
        for (const { node, children } of items) {
            const note = getNote(node.key);
            if (!note) continue;
            const id = joinKey(mapKey, node.id);
            const expandable = children.length > 0;
            push({ id, type: 'note', level, note, expandable, open: expandable && open.has(id) });
            if (expandable && open.has(id)) addMapNotes(mapKey, children, level + 1);
        }
    }
    function add(items, level) {
        for (const item of items) {
            if (item.type === 'note') {
                push({ id: item.key, type: 'note', level, note: item.note });
                continue;
            }
            const isOpen = open.has(item.key);
            push({ id: item.key, type: item.type, level, title: item.title ?? item.name, expandable: true, open: isOpen });
            if (!isOpen) continue;
            if (item.type === 'folder') add(item.children, level + 1);
            else if (branches.has(item.key)) {
                const branch = branches.get(item.key);
                if (branch?.length) addMapNotes(item.key, branch, level + 1);
                else push({ id: `${item.key}#`, type: branch ? 'empty' : 'failed', level: level + 1 });
            }
        }
    }
    add(tree, 0);
    return rows;
}
