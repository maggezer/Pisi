'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('Dependencies and Work Badges default off and remember explicit toggles', () => {
    const bootstrap = read('renderer/bootstrap.mjs');
    const defaults = read('renderer/map/pisi-map-overlay-visibility-defaults.mjs');

    assert.match(bootstrap, /pisi-map-overlay-visibility-defaults\.mjs/);
    assert.match(defaults, /stateKey:\s*'showTaskDependencies'/);
    assert.match(defaults, /stateKey:\s*'showWorkBadges'/);
    assert.match(defaults, /if \(!value\) return false;/);
    assert.match(defaults, /return \['1', 'true', 'on', 'visible'\]\.includes\(value\)/);
    assert.match(defaults, /capturePisiMindMapOverlayPreference/);
    assert.match(defaults, /setPisiStoredOverlayVisibility/);
    assert.match(defaults, /attributeFilter:\s*\['aria-pressed'\]/);
});

test('Property Badges default off but remain user-toggleable', () => {
    const badges = read('renderer/map/pisi-map-property-badges-toggle.mjs');

    assert.match(badges, /if \(!value\) return false;/);
    assert.match(badges, /return \['1', 'true', 'on', 'visible'\]\.includes\(value\)/);
    assert.match(badges, /setPisiPropertyBadgesVisible\(!getPisiPropertyBadgesVisible\(\)\)/);
});
