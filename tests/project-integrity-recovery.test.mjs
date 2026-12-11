// Project Integrity's atomic journal findings: an unfinished or committed
// mutation journal is reported for review and never repaired from inside an
// integrity repair (recovery runs when the project opens).

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { auditAtomic } from '../main/functions/project-integrity-recovery.js';
import { makeRepairPlan } from '../main/functions/project-integrity-shared.js';

function projectWithJournal(t, phase) {
    const project = fs.mkdtempSync(path.join(os.tmpdir(), 'pisi-integrity-recovery-'));
    t.after(() => fs.rmSync(project, { recursive: true, force: true }));
    const directory = path.join(project, '.pisi', 'mutations', 'mut_test');
    fs.mkdirSync(directory, { recursive: true });
    const manifest = { version: 1, id: 'mut_test', phase, entries: [] };
    fs.writeFileSync(path.join(directory, 'manifest.json'), JSON.stringify(manifest));
    return { project, directory, manifest };
}

for (const [phase, code] of [
    ['running', 'atomic-recovery-pending'],
    ['committed', 'atomic-committed-cleanup-pending']
]) {
    test(`a ${phase} mutation journal is a review finding, not a safe repair`, (t) => {
        const { project, directory, manifest } = projectWithJournal(t, phase);
        const context = { issues: [] };

        assert.equal(auditAtomic(project, context), 1);
        assert.equal(context.issues.length, 1);
        const [issue] = context.issues;
        assert.equal(issue.code, code);
        assert.equal(issue.path, '.pisi/mutations/mut_test');
        assert.equal(issue.repair.safety, 'review');
        assert.equal(issue.repair.action, 'retry-atomic-recovery');
        assert.match(issue.repair.description, /Projeyi yeniden açın/);

        const plan = makeRepairPlan(context.issues);
        assert.deepEqual(plan.safe, []);
        assert.equal(plan.review.length, 1);
        assert.deepEqual(JSON.parse(fs.readFileSync(path.join(directory, 'manifest.json'), 'utf8')), manifest, 'the audit leaves the journal as it is');
    });
}
