// The note links in a task title (docs/task-plan.md G6). A link is plain
// `[[Başlık]]` text, resolved by the note's title like on the desktop
// (shared/wiki-link-core.mjs); no id is written. Rows show the title as it
// reads; the detail sheet gives each linked note its own button.

import { normalizePisiWikiTitle, splitPisiWikiText } from '../../../../shared/wiki-link-core.mjs';

/** The distinct notes a title links to, in order: `[{ title, block }]`. */
export function getTaskTitleLinks(title) {
    const seen = new Set();
    const links = [];
    for (const part of splitPisiWikiText(title)) {
        if (part.kind !== 'link') continue;
        const key = normalizePisiWikiTitle(part.title);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        links.push({ title: part.title, block: part.block });
    }
    return links;
}

/**
 * The note a link opens among `notes` (the project index, most recently
 * changed first): the first one with that title, or null. When several notes
 * carry the title, the most recently changed one opens.
 */
export function findLinkedNote(notes, title) {
    const key = normalizePisiWikiTitle(title);
    return key ? (notes.find((note) => normalizePisiWikiTitle(note.title) === key) ?? null) : null;
}
