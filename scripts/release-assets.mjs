import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// Decides which release files are shown on the GitHub release page.
//
//   node scripts/release-assets.mjs <version> <all-files-dir> <shown-dir> <notes-file>
//     moves the shown downloads from <all-files-dir> to <shown-dir> and appends
//     their SHA-256 checksums to <notes-file>. It fails if one of them is missing.
//
// The release page shows one download per platform, plus the Windows portable
// build. Everything left in <all-files-dir> (ARM64 Windows builds, the Linux
// deb, the update feed manifest and its signature, checksum lists, the GPG
// signature) is kept by the release job as a workflow artifact instead.

export function getPisiShownReleaseAssets(version) {
    return [
        { platform: 'Windows', name: `Pisi-${version}-Setup-x64.exe` },
        { platform: 'Windows Portable', name: `Pisi-${version}-Portable-x64.exe` },
        { platform: 'macOS', name: `Pisi-${version}-mac-universal.dmg` },
        { platform: 'Linux', name: `Pisi-${version}-linux-x86_64.AppImage` },
        { platform: 'Android', name: `Pisi-${version}-Android.apk` }
    ];
}

export function splitPisiReleaseAssets(fileNames, version) {
    const shown = getPisiShownReleaseAssets(version).map((asset) => asset.name);
    const present = new Set(fileNames);
    const missing = shown.filter((name) => !present.has(name));
    if (missing.length > 0) throw new Error(`Missing release download: ${missing.join(', ')}`);
    const extra = [...present].filter((name) => !shown.includes(name)).sort();
    return { shown, extra };
}

export function formatPisiReleaseChecksums(entries) {
    const lines = entries.map((entry) => `${entry.sha256}  ${entry.name}`);
    return ['', '<details>', '<summary>SHA-256</summary>', '', '```text', ...lines, '```', '', '</details>', ''].join('\n');
}

async function sha256File(filePath) {
    const hash = crypto.createHash('sha256');
    for await (const chunk of fs.createReadStream(filePath)) hash.update(chunk);
    return hash.digest('hex');
}

export async function movePisiShownReleaseAssets(version, allFilesDir, shownDir) {
    const fileNames = fs
        .readdirSync(allFilesDir, { withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => entry.name);
    const { shown, extra } = splitPisiReleaseAssets(fileNames, version);
    fs.mkdirSync(shownDir, { recursive: true });
    const entries = [];
    for (const name of shown) {
        const target = path.join(shownDir, name);
        fs.renameSync(path.join(allFilesDir, name), target);
        entries.push({ name, sha256: await sha256File(target) });
    }
    return { entries, extra };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
    const [version, allFilesDir, shownDir, notesFile] = process.argv.slice(2);
    try {
        if (!version || !allFilesDir || !shownDir || !notesFile) {
            throw new Error('Usage: node scripts/release-assets.mjs <version> <all-files-dir> <shown-dir> <notes-file>');
        }
        const { entries, extra } = await movePisiShownReleaseAssets(version, allFilesDir, shownDir);
        fs.appendFileSync(notesFile, formatPisiReleaseChecksums(entries), 'utf8');
        console.log(`Shown on the release page: ${entries.map((entry) => entry.name).join(', ')}`);
        console.log(`Kept as a workflow artifact: ${extra.join(', ') || '(none)'}`);
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}
