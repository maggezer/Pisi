# Note editor paste rules

External HTML and Pisi block HTML have separate parsing paths. Both are sanitized
before insertion. External HTML keeps formatting, links, headings, lists, code and
table structure. Page layout, event handlers, scripts, embedded documents and
application metadata are not imported from external HTML.

- Copy and cut in a note write the note's own HTML, not the computed style the
  browser would copy (`renderer/editor/pisi-editor-clipboard.mjs`). Text selected
  inside one block is inline text: pasted, it joins the block at the caret and
  takes that block's type (a word of a heading pasted into a paragraph is
  paragraph text). A selection that reaches into the next block copies blocks
  with their types; a triple-clicked line copies its block without an extra
  empty line. Selections with task, image, file, sheet, canvas or rollup blocks
  keep their own handlers or the browser's copy.
- Chromium's computed style on copied text (recognized by `orphans`, `widows` or
  `-webkit-text-stroke-width`) is not formatting: its colors, background, font
  and size are dropped, bold, italic, underline, strike and alignment stay. This
  applies to Pisi and external HTML (`renderer/tags/pisi-paste-style-core.mjs`).

- Plain text keeps Unicode, indentation, empty paragraphs and trailing lines.
- Supported Markdown headings, lists, quotes, task markers and fenced code become
  editor blocks. Text pasted into an existing code block stays literal text.
- Explicit HTML blank paragraphs and soft line breaks are preserved. Formatting
  whitespace between HTML block elements does not create extra paragraphs.
- HTML whitespace collapses as a browser shows it: runs of spaces, tabs and line
  breaks become one space and spaces at line edges go, because the editor shows
  spaces as they are. `pre`, `pre-wrap` and `break-spaces` text and `&nbsp;` keep
  theirs. Chromium's `Apple-interchange-newline` marker adds no empty line.
- Bold, italic, underline, strike and alignment other than the start survive. A
  highlight (a background with a hue, on inline text) survives; a page or block
  background (white, grey, black, transparent) does not. A text color becomes a
  `<font color>`, the toolbar's form, so the theme keeps it readable (its lightness
  is mirrored on screen like Word's dark mode, `styles/40-editor.css`); plain black
  is dropped. An inline text color of a note pasted before this rule becomes a
  `<font color>` the same way when the note is read
  (`renderer/editor/pisi-editor-ink.mjs`). Text on a highlight is drawn dark on a
  light highlight and light on a dark one. Font family and size are dropped: the
  note's own font applies.
  Headings take Pisi's heading look. External paragraph margins and padding are
  removed.
- An inline wrapper around blocks (Google Docs' `<b id="docs-internal-guid…">`)
  is not a block: its paragraphs stay separate. Word list paragraphs
  (`mso-list: l0 level2`) become bullet or numbered blocks of their level, without
  the marker Word writes as text.
- Web, mail and local anchor links survive. Script, data-document and local file
  link destinations are removed. Unsupported remote images retain their alt text.
- Pisi copies get new block identities, with copied internal references remapped
  together. Native composite clipboard payloads keep their existing path.
- Task blocks (docs/task-plan.md §3.3): copying or cutting a selection with task
  blocks puts their records on the clipboard (`application/x-pisi-tasks`), the
  bare blocks in the HTML and `- [ ] Title` lines in the plain text. Cutting
  saves the note at once, so the task is in the Trash. A pasted task block keeps
  its id when it was cut in this project (the note save brings the task back,
  in its new place: a move); otherwise it is a copy with a new id and the copied
  fields (open, without its completed days). Pasting into another project always
  copies. A block whose task exists nowhere is not pasted. Duplicating a block
  copies its tasks. In a diary pasted tasks become tasks of that day's diary and
  show in its task section, not as blocks.
- `- [ ]` and `- [x]` lines (plain text, Markdown, the Markdown source view)
  become new tasks; `[x]` is completed. A task line of the Markdown source that
  carries its task id stays that task, and a changed title is written to it.
- Partial and cross-block replacements retain unselected prefix/suffix text.
  A pasted heading or code block does not absorb the trailing paragraph text.
- Table cell spans and anchor links remain present in saved editor content.
- An image-only clipboard (a screenshot, or an image copied from a browser) becomes
  image blocks stored in the note's sidecar folder. A paste that also carries text
  (for example a Word selection) keeps the ordinary HTML path. Pisi image blocks
  copied between notes keep their reference and their file is copied into the
  target note's sidecar.

Paste uses the ordinary editor input, save and undo/redo pipeline. The Electron
suite tests the real paste handler with Word, Google Docs and web HTML, Markdown,
Pisi blocks, plain text, unsafe markup, tables, Unicode, code whitespace,
selections and undo/redo, and real Ctrl+C, Ctrl+X and Ctrl+V through Chromium's
clipboard (`scripts/electron-editor-paste-e2e.mjs`). The pure parser, style
rules (`tests/editor-paste-style-core.test.mjs`) and link policy also have unit
tests.
