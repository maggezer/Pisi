// The Tags panel's document cache (pisi-error.md §5h): the tag blocks of each
// note and diary the panel shows are kept per file and read again only when
// that file changes. Before, every editor change read the active map's notes
// and every diary from the main process one by one (~12 s for a large
// project). Missing files are read in batches of 100 (`document.read-batch.v1`);
// a change event (Pisi's own write or one from outside) drops only the files it
// names. No DOM and no registry: the caller passes the reads and the tag
// extraction.

const PISI_TAG_CACHE_BATCH = 100;

function pathKey(value, caseless) {
    const normalized = String(value || '').replace(/[\\/]+/g, '/');
    return caseless ? normalized.toLowerCase() : normalized;
}

/** The diary file of `date` in the project (`diary/YYYY-MM-DD.node`, shared/diary-rules.mjs), with the project's separator. */
export function getPisiTagDiaryPath(projectFolder, date) {
    const folder = String(projectFolder || '');
    const separator = folder.includes('\\') && !folder.includes('/') ? '\\' : '/';
    return `${folder.replace(/[\\/]+$/, '')}${separator}diary${separator}${date}.node`;
}

/**
 * @typedef {{ path: string, kind: string, [key: string]: any }} PisiTagCacheItem
 * @typedef {{ ok: boolean, data?: { content?: string }, metadata?: { title?: string }, error?: string }} PisiTagCacheRead
 * @param {{
 *   readBatch: (filePaths: string[]) => Promise<PisiTagCacheRead[] | null>,
 *   readOne: (item: PisiTagCacheItem) => Promise<PisiTagCacheRead>,
 *   extract: (input: { html: string, item: PisiTagCacheItem, result: PisiTagCacheRead }) => any[],
 *   caseless?: boolean
 * }} options
 */
export function createPisiTagDocumentCache(options) {
    const caseless = options.caseless === true;
    // path key → kind → blocks. The same file can be shown as a map note and as a diary.
    /** @type {Map<string, Map<string, any[]>>} */
    const entries = new Map();
    let projectKey = null;
    let reads = 0;
    // Bumped by every change: a read that was in flight across a change is used for that
    // refresh only and not kept (it may hold the file from before the change).
    let epoch = 0;

    function cached(key, kind) {
        return entries.get(key)?.get(kind);
    }

    function keep(key, kind, blocks) {
        if (!entries.has(key)) entries.set(key, new Map());
        entries.get(key).set(kind, blocks);
    }

    /**
     * The tag blocks of `items` in their order: `{ results: [{ item, blocks }], errors }`. Only the
     * files that are not cached are read; a file that cannot be read is left out and reported.
     * @param {string} projectFolder
     * @param {PisiTagCacheItem[]} items
     */
    async function read(projectFolder, items) {
        const project = pathKey(projectFolder, caseless);
        if (project !== projectKey) {
            entries.clear();
            epoch += 1;
            projectKey = project;
        }
        const list = (Array.isArray(items) ? items : []).filter((item) => item?.path && item.kind);
        /** @type {Map<PisiTagCacheItem, any[]>} */
        const fresh = new Map();
        const errors = [];
        const missing = list.filter((item) => !cached(pathKey(item.path, caseless), item.kind));
        for (let offset = 0; offset < missing.length; offset += PISI_TAG_CACHE_BATCH) {
            const batch = missing.slice(offset, offset + PISI_TAG_CACHE_BATCH);
            const readEpoch = epoch;
            reads += 1;
            const results = await options.readBatch(batch.map((item) => item.path));
            const usable = Array.isArray(results) && results.length === batch.length;
            for (const [index, item] of batch.entries()) {
                let result = usable ? results[index] : null;
                if (!result?.ok) {
                    reads += 1;
                    result = await options.readOne(item);
                }
                if (!result?.ok) {
                    errors.push(result?.error || `Not okunamadı: ${item.path}`);
                    continue;
                }
                const extracted = options.extract({ html: String(result.data?.content || ''), item, result });
                const blocks = Array.isArray(extracted) ? extracted : [];
                fresh.set(item, blocks);
                if (epoch === readEpoch && projectKey === project) keep(pathKey(item.path, caseless), item.kind, blocks);
            }
        }
        const output = [];
        for (const item of list) {
            const blocks = fresh.get(item) || cached(pathKey(item.path, caseless), item.kind);
            if (blocks) output.push({ item, blocks });
        }
        return { results: output, errors };
    }

    /**
     * Drops the cached files among `paths` (files that changed). A folder drops every cached
     * file inside it; other files (images, JSON) are ignored.
     * @param {string[]} paths
     */
    function invalidate(paths) {
        for (const value of Array.isArray(paths) ? paths : []) {
            const key = pathKey(value, caseless);
            if (!key) continue;
            if (/\.(?:node|map)$/i.test(key)) {
                entries.delete(key);
            } else if (/\.[a-z0-9]{1,8}$/i.test(key)) {
                continue; // another file (an image, a JSON): not a note, not a folder
            } else {
                const prefix = key.replace(/\/+$/, '') + '/';
                for (const cachedKey of [...entries.keys()]) if (cachedKey.startsWith(prefix)) entries.delete(cachedKey);
            }
            epoch += 1;
        }
    }

    function clear() {
        entries.clear();
        epoch += 1;
    }

    return {
        read,
        invalidate,
        clear,
        /** For measurements and tests: cached files and read calls made. */
        stats: () => ({ cached: entries.size, reads })
    };
}
