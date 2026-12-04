import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getPisiShownReleaseAssets, movePisiShownReleaseAssets, splitPisiReleaseAssets } from '../scripts/release-assets.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const version = '1.2.3';

// Every file the platform jobs hand to the publish job.
const releasePayload = [
    'Pisi-1.2.3-Setup-x64.exe',
    'Pisi-1.2.3-Setup-arm64.exe',
    'Pisi-1.2.3-Portable-x64.exe',
    'Pisi-1.2.3-Portable-arm64.exe',
    'SHA256SUMS.txt',
    'latest.json',
    'latest.json.sig',
    'Pisi-1.2.3-mac-universal.dmg',
    'SHA256SUMS-macOS.txt',
    'Pisi-1.2.3-linux-x86_64.AppImage',
    'Pisi-1.2.3-linux-amd64.deb',
    'SHA256SUMS-Linux.txt',
    'SHA256SUMS-Linux.txt.asc',
    'Pisi-1.2.3-Android.apk',
    'SHA256SUMS-Android.txt'
];

function tempDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'pisi-release-assets-'));
}

test('sürüm sayfasında her platform için bir indirme ve Windows Portable görünür', () => {
    const shown = getPisiShownReleaseAssets(version);
    assert.deepEqual(
        shown.map((asset) => asset.platform),
        ['Windows', 'Windows Portable', 'macOS', 'Linux', 'Android']
    );

    const { shown: shownNames, extra } = splitPisiReleaseAssets(releasePayload, version);
    assert.deepEqual(shownNames, [
        'Pisi-1.2.3-Setup-x64.exe',
        'Pisi-1.2.3-Portable-x64.exe',
        'Pisi-1.2.3-mac-universal.dmg',
        'Pisi-1.2.3-linux-x86_64.AppImage',
        'Pisi-1.2.3-Android.apk'
    ]);
    assert.deepEqual(extra, [
        'Pisi-1.2.3-Portable-arm64.exe',
        'Pisi-1.2.3-Setup-arm64.exe',
        'Pisi-1.2.3-linux-amd64.deb',
        'SHA256SUMS-Android.txt',
        'SHA256SUMS-Linux.txt',
        'SHA256SUMS-Linux.txt.asc',
        'SHA256SUMS-macOS.txt',
        'SHA256SUMS.txt',
        'latest.json',
        'latest.json.sig'
    ]);
});

test('eksik ya da başka sürümden kalan indirme yayını durdurur', () => {
    const withoutDmg = releasePayload.filter((name) => !name.endsWith('.dmg'));
    assert.throws(() => splitPisiReleaseAssets(withoutDmg, version), /Missing release download: Pisi-1\.2\.3-mac-universal\.dmg/);
    assert.throws(() => splitPisiReleaseAssets(releasePayload, '1.2.4'), /Missing release download: Pisi-1\.2\.4-Setup-x64\.exe/);
});

test('görünen dosyalar ayrı klasöre taşınır, öteki dosyalar yerinde kalır', async () => {
    const dir = tempDir();
    try {
        const allFiles = path.join(dir, 'final-release');
        const shownDir = path.join(dir, 'release-assets');
        fs.mkdirSync(allFiles);
        for (const name of releasePayload) fs.writeFileSync(path.join(allFiles, name), `content of ${name}`);

        const { entries, extra } = await movePisiShownReleaseAssets(version, allFiles, shownDir);

        assert.deepEqual(fs.readdirSync(shownDir).sort(), entries.map((entry) => entry.name).sort());
        assert.deepEqual(fs.readdirSync(allFiles).sort(), extra);
        for (const entry of entries) {
            const expected = crypto.createHash('sha256').update(`content of ${entry.name}`).digest('hex');
            assert.equal(entry.sha256, expected, entry.name);
        }
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});

test('komut satırı sürüm notuna görünen dosyaların SHA-256 değerlerini ekler', () => {
    const dir = tempDir();
    try {
        const allFiles = path.join(dir, 'final-release');
        const shownDir = path.join(dir, 'release-assets');
        const notes = path.join(dir, 'notes.md');
        fs.mkdirSync(allFiles);
        for (const name of releasePayload) fs.writeFileSync(path.join(allFiles, name), `content of ${name}`);
        fs.writeFileSync(notes, '## Pisi 1.2.3 Beta\n');

        execFileSync(process.execPath, [path.join(root, 'scripts/release-assets.mjs'), version, allFiles, shownDir, notes], { stdio: 'pipe' });

        const text = fs.readFileSync(notes, 'utf8');
        assert.ok(text.startsWith('## Pisi 1.2.3 Beta\n'), 'sürüm notunun kendisi korunur');
        assert.match(text, /<details>\n<summary>SHA-256<\/summary>/);
        const sha = (name) => crypto.createHash('sha256').update(`content of ${name}`).digest('hex');
        for (const { name } of getPisiShownReleaseAssets(version)) assert.ok(text.includes(`${sha(name)}  ${name}`), name);
        assert.ok(!text.includes('Setup-arm64'), 'gizlenen dosya notta listelenmez');
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});

test('eksik indirmede komut satırı hata verir ve hiçbir şeyi taşımaz', () => {
    const dir = tempDir();
    try {
        const allFiles = path.join(dir, 'final-release');
        fs.mkdirSync(allFiles);
        for (const name of releasePayload.filter((name) => !name.endsWith('.apk'))) fs.writeFileSync(path.join(allFiles, name), 'x');
        const before = fs.readdirSync(allFiles).sort();

        assert.throws(
            () =>
                execFileSync(
                    process.execPath,
                    [path.join(root, 'scripts/release-assets.mjs'), version, allFiles, path.join(dir, 'shown'), path.join(dir, 'n.md')],
                    {
                        stdio: 'pipe'
                    }
                ),
            /Missing release download: Pisi-1\.2\.3-Android\.apk/
        );
        assert.deepEqual(fs.readdirSync(allFiles).sort(), before);
        assert.equal(fs.existsSync(path.join(dir, 'shown')), false);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});
