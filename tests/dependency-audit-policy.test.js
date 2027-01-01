'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const yaml = require('js-yaml');

const root = path.resolve(__dirname, '..');
const { validateFullAudit, validateRuntimeAudit } = require('../scripts/audit-dependencies.js');

function readJson(relativePath) {
    return JSON.parse(fs.readFileSync(path.join(root, relativePath), 'utf8'));
}

const cleanReport = {
    vulnerabilities: {},
    metadata: { vulnerabilities: { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 } }
};

function makeReport(severity) {
    return {
        vulnerabilities: {
            minimatch: {
                severity,
                nodes: ['node_modules/minimatch']
            }
        }
    };
}

test('dependency audit script requires a clean runtime audit', () => {
    const packageJson = readJson('package.json');
    assert.equal(packageJson.scripts.audit, 'node scripts/audit-dependencies.js');

    assert.doesNotThrow(() => validateRuntimeAudit(cleanReport, 0));
    assert.throws(() => validateRuntimeAudit(makeReport('moderate'), 1), /Runtime dependency audit is not clean/);
    assert.throws(() => validateRuntimeAudit(cleanReport, 1), /npm audit exit 1/);
});

test('full dependency audit fails closed on any moderate+ finding without exceptions', () => {
    assert.doesNotThrow(() => validateFullAudit(cleanReport, 0));
    assert.doesNotThrow(() => validateFullAudit(makeReport('low'), 0));
    for (const severity of ['moderate', 'high', 'critical']) {
        assert.throws(() => validateFullAudit(makeReport(severity), 1), /Full dependency audit is not clean at moderate\+: minimatch/);
    }
    assert.throws(() => validateFullAudit({ error: { summary: 'offline' } }, 1), /failed to produce a vulnerability report/);
});

test('audit policy runs in release without suppressing npm audit', () => {
    const release = fs.readFileSync(path.join(root, '.github/workflows/release.yml'), 'utf8');
    const script = fs.readFileSync(path.join(root, 'scripts/audit-dependencies.js'), 'utf8');

    assert.match(script, /--omit=dev/);
    assert.doesNotMatch(script, /KNOWN_DEV_AUDIT_EXCEPTION/);
    assert.match(release, /npm run audit/);
    assert.doesNotMatch(release, /npm run audit\s*\|\|\s*true/);
});

for (const workflowPath of ['.github/workflows/ci.yml', '.github/workflows/mobile.yml']) {
    test(workflowPath + ': the audit is its own failing job and does not gate validation', () => {
        const workflow = yaml.load(fs.readFileSync(path.join(root, workflowPath), 'utf8'));
        const runsAudit = (job) => (job.steps || []).some((step) => /\bnpm run audit\b/.test(String(step.run || '')));
        const auditJobs = Object.entries(workflow.jobs).filter(([, job]) => runsAudit(job));

        assert.deepEqual(
            auditJobs.map(([name]) => name),
            ['audit'],
            'only the audit job runs npm run audit'
        );
        const audit = workflow.jobs.audit;
        assert.notEqual(audit['continue-on-error'], true, 'a red audit must fail the check');
        for (const step of audit.steps) {
            assert.notEqual(step['continue-on-error'], true, 'audit step ' + step.name + ' must not be allowed to fail');
            assert.doesNotMatch(String(step.run || ''), /npm run audit\s*\|\|/, 'npm audit is not suppressed');
        }
        assert.equal(audit.if, undefined, 'the audit runs on every trigger');
        for (const [name, job] of Object.entries(workflow.jobs)) {
            const needs = [].concat(job.needs || []);
            assert.ok(!needs.includes('audit'), name + ' does not wait for the audit');
        }
        assert.ok(workflow.jobs.validate, 'validation stays a separate job');
    });
}

function lockedVersions(packageLock, name) {
    const pattern = new RegExp('(^|/)node_modules/' + name + '$');
    return Object.entries(packageLock.packages)
        .filter(([node]) => pattern.test(node))
        .map(([node, entry]) => [node, entry.version.split('.').map(Number)]);
}

test('vulnerable minimatch 7.4.0-11.0.24 is overridden to a patched release', () => {
    const packageJson = readJson('package.json');
    const packageLock = readJson('package-lock.json');
    assert.equal(packageJson.overrides?.['minimatch@>=7.0.0 <11.0.25'], '^11.0.33');

    for (const [node, [major, minor, patch]] of lockedVersions(packageLock, 'minimatch')) {
        const atLeast740 = major > 7 || (major === 7 && minor >= 4);
        const below11025 = major < 11 || (major === 11 && minor === 0 && patch < 25);
        assert.equal(atLeast740 && below11025, false, node + '@' + [major, minor, patch].join('.'));
    }
});

test('vulnerable tar before 8.2.1 is locked in neither package; the desktop still needs its override', () => {
    // electron-builder (app-builder-lib) still asks for tar ^7; @capacitor/cli 8.7.1 asks for ^8.0.2 itself (pisi-error eski §5j).
    assert.equal(readJson('package.json').overrides?.['tar@<8.2.1'], '^8.2.4');
    assert.equal(readJson(path.join('mobile', 'package.json')).overrides?.['tar@<8.2.1'], undefined);
    for (const dir of ['.', 'mobile']) {
        const packageLock = readJson(path.join(dir, 'package-lock.json'));
        const locked = lockedVersions(packageLock, 'tar');
        assert.ok(locked.length > 0, dir + ' locks tar');
        for (const [node, [major, minor, patch]] of locked) {
            const vulnerable = major < 8 || (major === 8 && (minor < 2 || (minor === 2 && patch < 1)));
            assert.equal(vulnerable, false, dir + ' ' + node + '@' + [major, minor, patch].join('.'));
        }
    }
});

test('glob, js-yaml, rimraf, ws and the minimatch matcher are locked at patched releases in both packages', () => {
    const isBelow = (version, limit) => {
        const index = version.findIndex((part, position) => part !== limit[position]);
        return index >= 0 && version[index] < limit[index];
    };
    const patched = {
        glob: [15, 0, 14],
        'js-yaml': [4, 3, 3],
        rimraf: [6, 1, 5],
        ws: [8, 23, 4],
        '@isaacs/nonrecursive-glob-match': [1, 1, 11]
    };
    for (const dir of ['.', 'mobile']) {
        const packageLock = readJson(path.join(dir, 'package-lock.json'));
        for (const [name, limit] of Object.entries(patched)) {
            for (const [node, version] of lockedVersions(packageLock, name)) {
                assert.equal(isBelow(version, limit), false, dir + ' ' + node + '@' + version.join('.'));
            }
        }
    }
});

test('node-gyp is a release written for tar 8, so a native rebuild can download headers (pisi-error eski §5j)', () => {
    // node-gyp before 13.2 calls tar.extract() without a file, which tar 8 refuses ("extract needs input or file").
    assert.equal(readJson('package.json').overrides?.['node-gyp@<13.2.0'], '^13.2.0');
    const locked = lockedVersions(readJson('package-lock.json'), 'node-gyp');
    assert.ok(locked.length > 0, 'electron-builder locks node-gyp');
    for (const [node, [major, minor]] of locked) assert.ok(major > 13 || (major === 13 && minor >= 2), node + '@' + major + '.' + minor);
});
