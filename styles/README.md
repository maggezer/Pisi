# Pisi CSS architecture

P3.7 consolidates the desktop application's global CSS into a small set of
ordered bundles. `style.css` is the only global stylesheet entry point and
must keep the bundle order stable because all global rules share the
`pisi` cascade layer.

## Global bundles

In `style.css` order:

- `00-foundation.css` — fonts, reset, variables, window frame and base layout.
- `10-shell-map.css` — app menu, Explorer tree, map and map interactions.
- `30-shell-panels.css` — side panels and tabs, center tabs, the late tree, map, Mind map and node-window rules, and their
  Tezhip rules.
- `40-editor.css` — base rich-text/editor styling and the editor command menu.
- `50-productivity.css` — tags, tasks, search and links, right-panel search and the calendar.
- `55-workspaces.css` — command center, Bases, properties and property templates, version history and export.
- `56-windows.css` — Quick Add, the shared Tezhip window frame ("Tezhip windows", TD7) and the Tezhip Bases and node
  properties (TD9).
- `59-platform.css` — block editor platform (blocks, drag, Rollup) and customization.
- `61-system.css` — trash, Project Integrity and the Tezhip rules of the workspace and platform surfaces.
- `65-toolbar.css` — unified toolbar (with its Tezhip popovers) and the document ink layer.
- `70-components.css` — Canvas and Sheet sections, Sheet menus and dialogs, Paint, and "Tezhip Sheet and Paint" (TD8).
- `75-shared-ui.css` — popup layering, toolbar data stack, tutorial and the Tezhip rules of the toolbar and Sheet.
- `90-themes.css` — Tezhip day/night variables only: the skin's own values and the `--pisi-tone-*` tones that carry the
  day/night differences of surface rules. It holds no surface rule.

A bundle holds at most 2000 lines (`check:architecture`). One that would grow past it is split along its source sections into
consecutive files, in the same order and with the next free number, so no rule changes its place in the cascade (13-12-2026:
`10-shell-map-panels.css` became `10` and `30`, `58-workspaces-platform.css` became `55`, `56`, `59` and `61`, `65-shared-ui.css`
became `65`, `70` and `75`).

The late override bundles `92-compatibility.css` and `105-feature-polish.css` were folded into the bundles that own their surfaces
(13-12-2026): each of their sections closes that bundle's part (the tree, map, right panel and center tabs in `30-shell-panels.css`,
the editor and its command menu in `40-editor.css`, right-panel search and the calendar in `50-productivity.css`, popup layering,
the toolbar and the tutorial in `75-shared-ui.css`, fonts in `00-foundation.css`). The Tezhip surface rules that `90-themes.css`
used to hold (Preferences, the window frame, dialogs, toolbar, Sheet, Rollup, menus and inputs) moved the same way: each former
bundle ends with a `90-tezhip-*` section of its own Tezhip rules.

The source-section comments inside consolidated bundles preserve the old file
boundaries for easier blame/search while avoiding dozens of global stylesheet
requests.

## Component-owned CSS

CSS files below `renderer/` are intentionally not imported by `style.css`.
They belong to renderer modules and are loaded on demand by those modules.
Keep feature-specific, lazy styles next to their owning module rather than
moving them into the global bundles.

## Themes

The desktop app has one look, Tezhip, by day and at night (`docs/theme-removal-plan.md`). `data-pisi-skin='tezhip'` is always
set and `data-pisi-theme` (`light`/`dark`) is Tezhip's day/night switch. A surface rule is written once, in the bundle (or lazy
file) that owns the surface, as `html[data-pisi-skin='tezhip'] …` (or `:root[data-pisi-skin='tezhip'] body …`); a value that differs
between day and night reads a `--pisi-tone-*` variable set in both `90-themes.css` blocks. Lazy CSS is unlayered and beats every
rule of the `pisi` layer, so a lazy rule is overridden in its own file. A change that must not alter the look is checked with the
appearance fingerprint against `main` (TV10, §3.3 of the plan).

## Rules for future changes

1. Prefer editing the semantic global bundle that owns the affected surface.
2. Do not create numbered one-off global patch files for a single fix.
3. Preserve the import order in `style.css`; precedence between bundles
   depends on it.
4. Put truly module-local lazy styles beside the renderer module.
5. Update `tests/css-consolidation.test.mjs` if the global architecture
   intentionally changes.

## Moving rules

Moving a rule to another bundle or section changes its place in the cascade, so a rule of equal specificity that it used to beat
(or lose to) may now win. Move whole rules without editing them, then check:

```bash
node scripts/css-move-check.mjs --before <checkout of main> --dom <fingerprint dir of main>
```

It matches the rules of both checkouts by their text, lists any rule only one side has, and lists every pair whose order flipped
while both may set the same property of one element to different values. With `--dom` (a `PISI_APPEARANCE_FINGERPRINT` run) a
pair whose selectors never meet on a recorded element is listed as `apart`, for a review by hand. Then compare the appearance
fingerprint and the states (`scripts/css-theme-states.mjs`, which rechecks every moved rule) against `main`.

## Regression tests

Tests of a surface read the global stylesheet as the app loads it (`readGlobalCss` from `tests/source-bundle.js`), or one section
of it (`readGlobalCssSection`), not the bundle that holds the rule today, so a rule can move between bundles without breaking them.
For checks scoped to one historical source section (especially negative
assertions), use `readCssSection` from `tests/source-bundle.js`. It reads the
real bundle and fails if the section marker is missing; it does not recreate
legacy stylesheets or change production loading. Cascade-order checks within
a bundle compare the relevant section positions, not the same import twice.

The consolidation tests also protect the global entry point, desktop package
inclusion and relative asset URLs. Run `npm run validate` after CSS changes.
