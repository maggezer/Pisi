// Identifier formats of a Pisi project: node_/map_ documents, task_ tasks and
// blk_ editor blocks. Nothing here creates randomness: the caller passes the
// UUID (node:crypto in the desktop main process, Web Crypto in the renderer and
// on mobile), so every platform writes the same formats.

const PISI_TASK_ID = /^task_[A-Za-z0-9._:-]{4,180}$/;

/** map_<token> for a .map document, node_<token> for every other document. */
function formatPisiDocumentId(ext, token) {
    const prefix = ext === '.map' ? 'map' : 'node';
    return `${prefix}_${token}`;
}

function normalizePisiId(value, ext = '') {
    const id = String(value || '').trim();
    const expectedPrefix = ext === '.map' ? 'map_' : ext === '.node' ? 'node_' : '';

    if (!id || id.length > 101 || !/^(?:map|node)_[A-Za-z0-9_-]+$/.test(id) || (expectedPrefix && !id.startsWith(expectedPrefix))) {
        return null;
    }

    return id;
}

function isPisiTaskId(value) {
    return PISI_TASK_ID.test(String(value || ''));
}

/** The trimmed id when it is a valid task id, otherwise null. */
function normalizePisiTaskId(value) {
    const raw = String(value || '').trim();
    return PISI_TASK_ID.test(raw) ? raw : null;
}

function formatPisiTaskId(token) {
    return `task_${token}`;
}

function formatPisiBlockId(token) {
    return `blk_${token}`;
}

export { formatPisiBlockId, formatPisiDocumentId, formatPisiTaskId, isPisiTaskId, normalizePisiId, normalizePisiTaskId };
