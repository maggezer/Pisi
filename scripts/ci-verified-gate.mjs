// CI gate for pushes to main: skip a workflow's jobs when main is exactly the code its pull
// request already tested and those jobs passed there. A merge whose tree differs from the PR head
// (the branch was behind main), a red or missing PR run, or any error runs the jobs. The workflow
// runs this only on a push to main and lets the gated jobs run when this job fails.
//
//   node scripts/ci-verified-gate.mjs --job validate --job audit
//
// Writes skip=true|false to $GITHUB_OUTPUT and the reason to the job summary.

import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

/**
 * @param {{
 *   event: string, ref: string, sha: string, commitTree: string | null,
 *   pull: { mergeCommitSha: string, headSha: string } | null, headTree: string | null,
 *   prRun: { conclusion: string | null } | null,
 *   prJobs: Array<{ name: string, status: string, conclusion: string | null }>,
 *   requiredJobs: string[]
 * }} input
 * @returns {{ skip: boolean, reason: string }}
 */
export function getPisiCiGateDecision(input) {
    const run = (reason) => ({ skip: false, reason });
    if (input.event !== 'push' || input.ref !== 'refs/heads/main') return run('not a push to main');
    if (!input.requiredJobs.length) return run('no jobs named');
    if (!input.pull || input.pull.mergeCommitSha !== input.sha) return run('no merged pull request made this commit');
    if (!input.commitTree || input.commitTree !== input.headTree) return run('main differs from the code the pull request tested');
    if (!input.prRun) return run('this workflow did not run on the pull request head');
    for (const name of input.requiredJobs) {
        const job = input.prJobs.find((entry) => entry.name === name);
        if (!job) return run(`job "${name}" did not run on the pull request head`);
        if (job.status !== 'completed' || job.conclusion !== 'success') return run(`job "${name}" did not pass on the pull request head`);
    }
    return { skip: true, reason: `main is the pull request head ${input.pull.headSha.slice(0, 7)} and ${input.requiredJobs.join(', ')} passed there` };
}

async function readGateInput(env, requiredJobs) {
    const api = env.GITHUB_API_URL || 'https://api.github.com';
    const repo = env.GITHUB_REPOSITORY;
    const sha = env.GITHUB_SHA;
    const get = async (path) => {
        const response = await fetch(api + '/repos/' + repo + path, {
            headers: { accept: 'application/vnd.github+json', authorization: 'Bearer ' + env.GITHUB_TOKEN, 'x-github-api-version': '2022-11-28' }
        });
        if (!response.ok) throw new Error(`GET ${path}: HTTP ${response.status}`);
        return response.json();
    };
    const base = { event: env.GITHUB_EVENT_NAME, ref: env.GITHUB_REF, sha, requiredJobs };
    if (base.event !== 'push' || base.ref !== 'refs/heads/main') {
        return { ...base, commitTree: null, pull: null, headTree: null, prRun: null, prJobs: [] };
    }

    const pulls = await get(`/commits/${sha}/pulls`);
    const merged = pulls.find((entry) => entry.merge_commit_sha === sha);
    const pull = merged ? { mergeCommitSha: merged.merge_commit_sha, headSha: merged.head.sha } : null;
    const commitTree = (await get(`/git/commits/${sha}`)).tree.sha;
    if (!pull) return { ...base, commitTree, pull, headTree: null, prRun: null, prJobs: [] };
    const headTree = (await get(`/git/commits/${pull.headSha}`)).tree.sha;

    // The workflow file is the same on the PR and on main ("owner/repo/.github/workflows/x.yml@ref").
    const workflowPath = String(env.GITHUB_WORKFLOW_REF || '')
        .replace(/^[^/]+\/[^/]+\//, '')
        .replace(/@.*$/, '');
    const runs = (await get(`/actions/runs?head_sha=${pull.headSha}&event=pull_request&per_page=100`)).workflow_runs;
    const prRun = runs.filter((entry) => entry.path === workflowPath).sort((a, b) => b.run_number - a.run_number)[0] || null;
    const prJobs = prRun ? (await get(`/actions/runs/${prRun.id}/jobs?filter=latest&per_page=100`)).jobs : [];
    return {
        ...base,
        commitTree,
        pull,
        headTree,
        prRun: prRun && { conclusion: prRun.conclusion },
        prJobs: prJobs.map((job) => ({ name: job.name, status: job.status, conclusion: job.conclusion }))
    };
}

async function main() {
    const args = process.argv.slice(2);
    const requiredJobs = args.flatMap((arg, index) => (arg === '--job' && args[index + 1] ? [args[index + 1]] : []));
    let decision;
    try {
        decision = getPisiCiGateDecision(await readGateInput(process.env, requiredJobs));
    } catch (error) {
        decision = { skip: false, reason: 'could not check the pull request (' + (error?.message || error) + ')' };
    }
    const line = (decision.skip ? 'Skipped: ' : 'Running: ') + decision.reason;
    console.log(line);
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `skip=${decision.skip}\n`);
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, line + '\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
