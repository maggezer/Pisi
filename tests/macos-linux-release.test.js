'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const yaml = require('js-yaml');

const root = path.resolve(__dirname, '..');
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8');

test('electron-builder builds one universal macOS DMG and x64 Linux packages', () => {
    const packageJson = JSON.parse(read('package.json'));
    const build = packageJson.build;

    assert.equal(build.mac.icon, 'assets/pisi.png');
    assert.equal(build.mac.hardenedRuntime, true);
    assert.equal(build.mac.entitlements, 'build/entitlements.mac.plist');
    assert.equal(build.mac.entitlementsInherit, 'build/entitlements.mac.inherit.plist');

    assert.deepEqual(build.mac.target, [{ target: 'dmg', arch: ['universal'] }]);
    assert.deepEqual(build.linux.target, [
        { target: 'AppImage', arch: ['x64'] },
        { target: 'deb', arch: ['x64'] }
    ]);

    assert.equal(packageJson.scripts['dist:mac'], 'electron-builder --mac dmg --universal --publish never');
    assert.equal(packageJson.scripts['dist:linux'], 'electron-builder --linux AppImage deb --x64 --publish never');
});

test('macOS release signing and notarization are credential-gated', () => {
    const workflow = read('.github/workflows/release.yml');

    assert.match(workflow, /MAC_CSC_LINK/);
    assert.match(workflow, /PISI_APPLE_API_KEY_BASE64/);
    assert.match(workflow, /APPLE_API_KEY_ID/);
    assert.match(workflow, /APPLE_API_ISSUER/);
    assert.match(workflow, /PISI_MAC_SIGNING_ENABLED/);
    assert.match(workflow, /PISI_MAC_NOTARIZE_ENABLED/);
    assert.match(workflow, /-c\.mac\.identity=null/);
    assert.match(workflow, /-c\.mac\.hardenedRuntime=false/);
    assert.match(workflow, /codesign --verify --deep --strict/);
    assert.match(workflow, /spctl --assess --verbose --type execute/);
    assert.match(workflow, /xcrun stapler validate/);
});

test('Linux release provides AppImage, deb, checksums and optional GPG signature', () => {
    const workflow = read('.github/workflows/release.yml');

    assert.match(workflow, /Build Linux AppImage and deb packages/);
    assert.match(workflow, /SHA256SUMS-Linux\.txt/);
    assert.match(workflow, /PISI_GPG_PRIVATE_KEY_BASE64/);
    assert.match(workflow, /--detach-sign/);
    assert.match(workflow, /gpg --verify/);
});

test('one final release is created after all platform jobs', () => {
    const workflow = read('.github/workflows/release.yml');

    const windowsPublish = workflow.indexOf('Publish GitHub beta release');
    const finalJob = workflow.indexOf('publish-release:');
    assert.ok(finalJob >= 0);
    assert.ok(windowsPublish > finalJob, 'GitHub release creation must live in final publish job');

    assert.match(workflow, /pisi-release-windows/);
    assert.match(workflow, /pisi-release-macos/);
    assert.match(workflow, /pisi-release-linux/);
    assert.match(workflow, /merge-multiple: true/);
    assert.match(workflow, /needs:\s*\n\s*- windows-release\s*\n\s*- macos-release\s*\n\s*- linux-release/);
});

test('cross-platform release workflow and entitlements remain parseable', () => {
    assert.doesNotThrow(() => yaml.load(read('.github/workflows/release.yml')));

    for (const plist of ['build/entitlements.mac.plist', 'build/entitlements.mac.inherit.plist']) {
        const content = read(plist);
        assert.match(content, /com\.apple\.security\.cs\.allow-jit/);
        assert.match(content, /com\.apple\.security\.cs\.allow-unsigned-executable-memory/);
    }
});

test('the release also builds the Android APK and publishes it with its checksum', () => {
    const workflow = yaml.load(read('.github/workflows/release.yml'));
    const android = workflow.jobs['android-release'];
    assert.ok(android, 'android-release job');
    assert.equal(android.needs, 'validate');
    assert.equal(android.defaults.run['working-directory'], 'mobile');

    const runs = android.steps.map((step) => String(step.run || ''));
    assert.ok(
        runs.some((run) => run.trim() === 'npm run validate'),
        'mobile validate runs before the APK is built'
    );
    assert.ok(
        runs.some((run) => run.includes('actions/workflows/mobile.yml/runs')),
        'version code follows the Mobile test APKs'
    );
    assert.ok(runs.some((run) => run.trim() === './gradlew assembleDebug'));
    assert.ok(runs.some((run) => run.includes('Pisi-${version_name}-Android.apk') && run.includes('SHA256SUMS-Android.txt')));
    assert.ok(!JSON.stringify(android.env || {}).includes('VITE_PISI_DEVELOPER'), 'the release APK has no developer section');

    const upload = android.steps.find((step) => String(step.uses || '').startsWith('actions/upload-artifact'));
    assert.equal(upload.with.name, 'pisi-release-android');

    const publish = workflow.jobs['publish-release'];
    assert.ok(publish.needs.includes('android-release'), 'publish waits for the APK');
    const verify = publish.steps.find((step) => step.name === 'Verify release payload').run;
    assert.match(verify, /"Pisi-\$version-Android\.apk"/);
    assert.match(verify, /"SHA256SUMS-Android\.txt"/);
});

test('the final job publishes the release instead of leaving it as a draft', () => {
    const workflow = yaml.load(read('.github/workflows/release.yml'));
    const publish = workflow.jobs['publish-release'].steps.find((step) => step.name === 'Publish GitHub beta release').run;
    const edit = publish.slice(publish.indexOf('gh release edit'));
    assert.match(edit, /--prerelease/);
    assert.match(edit, /--draft=false/);
    assert.match(publish, /--json isDraft/);
});

test('the release page gets only the chosen downloads; the other files stay a workflow artifact', () => {
    const workflow = yaml.load(read('.github/workflows/release.yml'));
    const steps = workflow.jobs['publish-release'].steps;
    const names = steps.map((step) => step.name);

    const choose = steps.find((step) => step.name === 'Choose the files shown on the release page');
    assert.ok(choose, 'publish job chooses the shown files');
    assert.match(choose.run, /node scripts\/release-assets\.mjs "\$version" final-release release-assets "\$RUNNER_TEMP\/release-notes\.md"/);

    const keep = steps.find((step) => step.name === 'Keep the other release files as a workflow artifact');
    assert.equal(keep.with.path, 'final-release/*');
    assert.ok(!keep.with.name.startsWith('pisi-release-'), 'the cleanup step must not delete the kept files');

    const publish = steps.find((step) => step.name === 'Publish GitHub beta release').run;
    assert.match(publish, /find release-assets -maxdepth 1 -type f/);
    assert.doesNotMatch(publish, /find final-release/);
    assert.match(publish, /--notes-file "\$RUNNER_TEMP\/release-notes\.md"/);

    const order = [
        'Verify release payload',
        'Choose the files shown on the release page',
        'Keep the other release files as a workflow artifact',
        'Publish GitHub beta release'
    ];
    const positions = order.map((name) => names.indexOf(name));
    assert.ok(
        positions.every((position, index) => position >= 0 && (index === 0 || position > positions[index - 1])),
        `step order: ${positions.join(', ')}`
    );
});
