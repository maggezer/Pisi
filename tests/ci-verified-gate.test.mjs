import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createRequire } from 'node:module';

import { getPisiCiGateDecision } from '../scripts/ci-verified-gate.mjs';

const require = createRequire(import.meta.url);
const yaml = require('js-yaml');
const root = path.resolve(import.meta.dirname, '..');

const SHA = 'c742ff92aaaa';
const HEAD = '98e8fd2bbbbb';
const passed = (name) => ({ name, status: 'completed', conclusion: 'success' });
const verified = (overrides = {}) => ({
    event: 'push',
    ref: 'refs/heads/main',
    sha: SHA,
    commitTree: 'tree-1',
    pull: { mergeCommitSha: SHA, headSha: HEAD },
    headTree: 'tree-1',
    prRun: { conclusion: 'success' },
    prJobs: [passed('validate'), passed('audit')],
    requiredJobs: ['validate'],
    ...overrides
});

test('main is skipped only when it is the tested pull request head and the jobs passed there', () => {
    const decision = getPisiCiGateDecision(verified());
    assert.equal(decision.skip, true);
    assert.match(decision.reason, /98e8fd2/);
});

test('a red audit on the pull request does not rerun validate on main', () => {
    const decision = getPisiCiGateDecision(
        verified({ prRun: { conclusion: 'failure' }, prJobs: [passed('validate'), { name: 'audit', status: 'completed', conclusion: 'failure' }] })
    );
    assert.equal(decision.skip, true);
});

test('every doubt runs the jobs', () => {
    const cases = {
        'a pull request event': { event: 'pull_request' },
        'another branch': { ref: 'refs/heads/feature' },
        'no job named': { requiredJobs: [] },
        'a direct push to main': { pull: null },
        'a pull request merged into another commit': { pull: { mergeCommitSha: 'other', headSha: HEAD } },
        'the branch was behind main': { headTree: 'tree-2' },
        'unknown tree': { commitTree: null, headTree: null },
        'no run on the pull request': { prRun: null, prJobs: [] },
        'the job did not run there': { prJobs: [passed('audit')] },
        'the job failed there': { prJobs: [{ name: 'validate', status: 'completed', conclusion: 'failure' }] },
        'merged before the job finished': { prJobs: [{ name: 'validate', status: 'in_progress', conclusion: null }] },
        'the job was skipped there': { prJobs: [{ name: 'validate', status: 'completed', conclusion: 'skipped' }] }
    };
    for (const [label, overrides] of Object.entries(cases)) {
        assert.equal(getPisiCiGateDecision(verified(overrides)).skip, false, label);
    }
});

test('a matrix needs every one of its jobs to have passed', () => {
    const names = ['electron-smoke-e2e (ubuntu-latest)', 'electron-smoke-e2e (windows-latest)'];
    assert.equal(getPisiCiGateDecision(verified({ requiredJobs: names, prJobs: names.map(passed) })).skip, true);
    assert.equal(getPisiCiGateDecision(verified({ requiredJobs: names, prJobs: [passed(names[0])] })).skip, false);
});

// The gate names the jobs it skips; a renamed job must not leave main untested or skip a job unchecked.
function gatedJobNames(job) {
    if (!String(job.name || '').includes('${{ matrix.os }}')) return [job.name || null];
    // The default matrix (no workflow_dispatch input): the last JSON list in the os expression.
    const lists = String(job.strategy.matrix.os).match(/'\[[^\]]*\]'/g);
    return JSON.parse(lists.at(-1).slice(1, -1)).map((os) => job.name.replace('${{ matrix.os }}', os));
}

for (const [file, gated, free] of [
    ['ci.yml', ['validate'], ['audit']],
    ['coverage.yml', ['coverage'], []],
    ['electron-e2e.yml', ['electron-smoke-e2e'], []]
]) {
    test(`${file}: the gate runs only on a push to main and names exactly the jobs it can skip`, () => {
        const workflow = yaml.load(fs.readFileSync(path.join(root, '.github/workflows', file), 'utf8'));
        const gate = workflow.jobs.gate;
        assert.equal(gate.if, "github.event_name == 'push' && github.ref == 'refs/heads/main'");
        const command = gate.steps.find((step) => step.id === 'gate').run;
        const named = [...command.matchAll(/--job '([^']+)'/g)].map((match) => match[1]);

        const expected = [];
        for (const id of gated) {
            const job = workflow.jobs[id];
            assert.equal(job.needs, 'gate', `${id} waits for the gate`);
            assert.equal(job.if, "${{ !cancelled() && needs.gate.outputs.skip != 'true' }}", `${id} runs unless the gate says skip`);
            expected.push(...gatedJobNames({ ...job, name: job.name || id }));
        }
        assert.deepEqual(named, expected);
        for (const id of free) assert.equal(workflow.jobs[id].needs, undefined, `${id} always runs`);
    });
}
