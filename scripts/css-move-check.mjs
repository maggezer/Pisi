// Checks that moving CSS rules between the global bundles (or their sections) changed no cascade result.
//
//   node scripts/css-move-check.mjs --before <checkout> [--after <checkout>] [--dom <fingerprint dir>]
//
// Both checkouts must hold the same rules. A rule that only one side has is listed (a move must not edit a rule). Then every pair
// of rules whose order flipped is checked: when both may set the same longhand of one element to different values at equal
// specificity, the pair is listed with the rule that used to win. --dom reads which classes the app's elements carry
// (PISI_APPEARANCE_FINGERPRINT=<dir>) so that rules for elements that never meet are not listed. Then check the look with the
// appearance fingerprint (docs/theme-removal-plan.md §3.3) and scripts/css-theme-states.mjs.
// With --dom each pair is also matched against the recorded surfaces: 'seen' when one recorded element matches both selectors
// (states left out) or a selector cannot be matched there, 'apart' otherwise. Only seen pairs fail the check; apart pairs are
// listed for a review by hand (an element the fingerprint never recorded may still meet both).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findPisiOrderChanges, readPisiStylesheets, stripPisiSelectorStates } from './css-cascade-core.mjs';
import { listPisiStylesheets, readPisiElementKnowledge, readPisiSurfaceDom } from './css-project-model.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function checkPisiCssMove({ before, after = ROOT, domDir = '' }) {
    const beforeSources = listPisiStylesheets(before);
    const afterSources = listPisiStylesheets(after);
    const knowledge = readPisiElementKnowledge(afterSources, { root: after, domDir });
    const result = findPisiOrderChanges(readPisiStylesheets(beforeSources), readPisiStylesheets(afterSources), { knowledge });
    if (!domDir) return { ...result, apart: [] };
    const plain = (text) => stripPisiSelectorStates(text).text;
    const texts = [...new Set(result.changes.flatMap((item) => [plain(item.winner.selector), plain(item.loser.selector)]))];
    const dom = await readPisiSurfaceDom(domDir, texts, after);
    const seen = (item) => {
        const a = dom.match(plain(item.winner.selector));
        const b = dom.match(plain(item.loser.selector));
        if (!a || !b) return true;
        for (const id of a) if (b.has(id)) return true;
        return false;
    };
    return { ...result, changes: result.changes.filter(seen), apart: result.changes.filter((item) => !seen(item)) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const option = (name) => {
        const index = process.argv.indexOf(name);
        return index > 0 ? process.argv[index + 1] : '';
    };
    if (!option('--before')) {
        console.error('usage: node scripts/css-move-check.mjs --before <checkout> [--after <checkout>] [--dom <fingerprint dir>]');
        process.exit(2);
    }
    const { changes, unmatched, matched, apart } = await checkPisiCssMove({
        before: option('--before'),
        after: option('--after') || ROOT,
        domDir: option('--dom')
    });
    for (const item of unmatched) console.log(`only ${item.side}: ${item.file}:${item.line} ${item.selector.replace(/\s+/g, ' ')}`);
    const line = (item) =>
        `${item.longhands.join(', ')}: ${item.winner.file}:${item.winner.line} ${item.winner.selector} used to beat ${item.loser.file}:${item.loser.line} ${item.loser.selector}`;
    for (const item of apart) console.log(`apart, flipped on ${line(item)}`);
    for (const item of changes) {
        console.log(
            `order flipped on ${item.longhands.join(', ')}: ${item.winner.file}:${item.winner.line} ${item.winner.selector} used to beat ${item.loser.file}:${item.loser.line} ${item.loser.selector}`
        );
    }
    console.log(`${matched} rules matched, ${unmatched.length} unmatched, ${changes.length} order changes, ${apart.length} apart.`);
    if (unmatched.length || changes.length) process.exitCode = 1;
}
