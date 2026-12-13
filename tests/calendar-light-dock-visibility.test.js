'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { readGlobalCss } = require('./source-bundle');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const rendererRuntimeFiles = [
    'renderer/runtime.mjs',
    'renderer/runtime-lifecycle.mjs',
    'renderer/runtime-events.mjs',
    'renderer/calendar/pisi-calendar-state.mjs',
    'renderer/calendar/pisi-calendar-ui.mjs',
    'renderer/calendar/pisi-calendar-diary.mjs',
    'renderer/calendar/pisi-calendar-runtime.mjs'
];
const readRendererRuntime = () => rendererRuntimeFiles.map(read).join('\n');

test('calendar drag exposes equal left and right dock targets slightly larger than the calendar', () => {
    const css = readGlobalCss();
    const runtime = readRendererRuntime();

    assert.match(css, /#right-panel > \.pisi-calendar-dock-zone\[data-calendar-dock-zone=["\']right["\']\] \{[\s\S]*?height: 0;[\s\S]*?overflow: hidden;/);
    assert.match(runtime, /document\.body\.classList\.add\('pisi-calendar-is-dragging'\)/);
    assert.match(
        css,
        /body\.pisi-calendar-is-dragging #left-panel > \.pisi-calendar-dock-zone\[data-calendar-dock-zone=["\']left["\']\]:not\(\.has-calendar\),[\s\S]*?body\.pisi-calendar-is-dragging #right-panel > \.pisi-calendar-dock-zone\[data-calendar-dock-zone=["\']right["\']\]:not\(\.has-calendar\) \{[\s\S]*?z-index: 7000;[\s\S]*?width: 238px;[\s\S]*?height: 270px;[\s\S]*?min-height: 270px;[\s\S]*?max-height: 270px;[\s\S]*?overflow: visible;/
    );
    assert.match(css, /max-width: calc\(100% - 4px\);/);
    assert.match(css, /\.active-drop-target,[\s\S]*?\.active-drop-target \{[\s\S]*?z-index: 7001;/);

    // The drag targets come after the resting zone in the cascade.
    const restIndex = css.indexOf("#right-panel > .pisi-calendar-dock-zone[data-calendar-dock-zone='right'] {");
    const dragIndex = css.indexOf('body.pisi-calendar-is-dragging #left-panel');
    assert.ok(restIndex >= 0 && dragIndex > restIndex);
});

test('calendar day cells are square and diary indicators are centered in bottom space', () => {
    const productivity = read('styles/50-productivity.css');

    assert.match(productivity, /\.pisi-calendar-day \{[\s\S]*?aspect-ratio:\s*1;[\s\S]*?\}/);
    assert.match(
        productivity,
        /\.pisi-calendar-day\.has-diary-node::after \{[\s\S]*?position:\s*absolute;[\s\S]*?left:\s*50%;[\s\S]*?bottom:\s*4px;[\s\S]*?width:\s*5px;[\s\S]*?height:\s*5px;/
    );
});
