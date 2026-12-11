import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// pisi-error.md §5g: a test file that loads the desktop logger and then crashes while
// importing must fail under `node --test`, not pass as one silent test.
const loggerUrl = pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'main', 'functions', 'logger.js')).href;

function runTestFile(body) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pisi-import-crash-'));
    try {
        const file = path.join(dir, 'crash.test.mjs');
        fs.writeFileSync(
            file,
            `import Module from 'node:module';
import test from 'node:test';
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
    if (request === 'electron') {
        return { app: { isPackaged: true, getPath: () => ${JSON.stringify(dir)}, getVersion: () => '0.0.0' }, ipcMain: { on() {} }, BrowserWindow: class {}, Menu: {}, dialog: {}, shell: {} };
    }
    return originalLoad.call(this, request, parent, isMain);
};
await import(${JSON.stringify(loggerUrl)});
${body}
`
        );
        // NODE_TEST_CONTEXT would make the child report to this runner instead of running on its own.
        const env = { ...process.env };
        delete env.NODE_TEST_CONTEXT;
        return spawnSync(process.execPath, ['--test', '--test-reporter=tap', file], { cwd: dir, env, encoding: 'utf8', timeout: 30000 });
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
}

test('a crash while importing after the logger is loaded fails the test run', () => {
    const result = runTestFile(`await import('./eksik-modul.js');\ntest('hiç çalışmamalı', () => {});`);
    assert.notEqual(result.status, 0, `node --test exited 0:\n${result.stdout}`);
    assert.match(result.stdout, /# fail [1-9]/);
    assert.doesNotMatch(result.stdout, /ok \d+ - hiç çalışmamalı/);
});

test('an unhandled rejection after the logger is loaded fails the test run', () => {
    const result = runTestFile(
        `Promise.reject(new Error('red edildi'));\ntest('bekler', async () => { await new Promise((resolve) => setTimeout(resolve, 50)); });`
    );
    assert.notEqual(result.status, 0, `node --test exited 0:\n${result.stdout}`);
});

test('a healthy file that loads the logger still passes', () => {
    const result = runTestFile(`test('çalışır', () => {});`);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /# pass 1/);
});
