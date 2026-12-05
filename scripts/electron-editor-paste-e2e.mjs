import assert from 'node:assert/strict';

export async function testEditorPaste(cdp) {
    const paste = (html, plain = '', initial = '<div><br></div>', start = 0, end = start, startIndex = 0, endIndex = startIndex) =>
        cdp.evaluate(`(() => {
        const editor = document.getElementById('center-node-editor-content');
        window.setPisiEditorContent(editor, ${JSON.stringify(initial)});
        editor.focus();
        const block = editor.children[${startIndex}];
        const last = editor.children[${endIndex}];
        const range = document.createRange();
        if (${start} < 0) range.selectNodeContents(editor);
        else {
            range.setStart(block.firstChild?.nodeType === Node.TEXT_NODE ? block.firstChild : block, ${start});
            range.setEnd(last.firstChild?.nodeType === Node.TEXT_NODE ? last.firstChild : last, ${end});
        }
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
        const data = new DataTransfer();
        data.setData('text/html', ${JSON.stringify(html)});
        data.setData('text/plain', ${JSON.stringify(plain)});
        const event = new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true });
        editor.dispatchEvent(event);
        return { handled: event.defaultPrevented, html: editor.innerHTML, blocks: Array.from(editor.children).map(el => ({ type: el.dataset.pisiBlockType, text: el.textContent, id: el.dataset.pisiBlockId })) };
    })()`);

    paste.editorValue = (expression) => cdp.evaluate(expression);
    let result = await paste('', 'İlk satır\n\nSon 👨‍👩‍👧‍👦 e\u0301\n');
    assert.equal(result.handled, true);
    assert.deepEqual(
        result.blocks.map((b) => b.text),
        ['İlk satır', '', 'Son 👨‍👩‍👧‍👦 e\u0301', ''],
        'plain text must retain blank lines and Unicode'
    );
    result = await paste('<pre>  one\n\n    two\n</pre>');
    assert.equal(result.blocks[0].text, '  one\n\n    two\n', 'code whitespace is content');
    result = await paste(
        '<p><span style="font-weight:700;color:rgb(255, 0, 0);font-size:18pt" onclick="window.__pasteAttack=1">Word</span><br>web <a href="https://example.com/a?b=1" onmouseover="window.__pasteAttack=1">link</a></p><p><br></p><p>end</p>'
    );
    assert.equal(result.blocks.length, 3);
    assert.match(result.html, /font-weight:\s*bold/, 'bold survives');
    assert.match(result.html, /<font color="#ff0000">Word<\/font>/, 'a text color goes into <font color> so the theme keeps it readable');
    assert.doesNotMatch(result.html, /font-size/, 'the note keeps its own font size');
    assert.match(result.html, /https:\/\/example.com/);
    assert.doesNotMatch(result.html, /onclick|onmouseover/);
    assert.match(result.html, /<br/);
    result = await paste('<ol><li>one<ul><li>nested</li></ul>tail</li><li>two</li></ol>');
    assert.deepEqual(
        result.blocks.map((b) => b.text),
        ['one', 'nested', 'tail', 'two']
    );
    assert.equal(result.blocks[1].type, 'bullet');
    result = await paste(
        '<script>window.__pasteAttack=1</script><p><a href="javascript:alert(1)">safe text</a><img src=x onerror="window.__pasteAttack=1" alt="image label"></p>'
    );
    assert.doesNotMatch(result.html, /javascript:|onerror|<script|src="x"/i);
    assert.equal(await cdp.evaluate('window.__pasteAttack || 0'), 0);
    assert.match(result.blocks.map((b) => b.text).join(''), /safe text/);
    result = await paste('<table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>');
    assert.equal(result.handled, true, 'external tables must be sanitized by the app');
    assert.match(result.html, /<table/);
    assert.match(result.html, /<td>2<\/td>/);
    result = await paste('<b>XY</b>', 'XY', '<div>abcdef</div>', 2, 4);
    assert.equal(result.blocks[0].text, 'abXYef', 'partial selection must retain both unselected ends');
    assert.match(result.html, /<b>XY<\/b>/);
    result = await paste('', 'replacement\n\nlast', '<div>first</div><div>second</div>', -1);
    assert.deepEqual(
        result.blocks.map((b) => b.text),
        ['replacement', '', 'last'],
        'whole-note replacement must insert all content'
    );
    result = await paste('<b>XY</b>', 'XY', '<div>abcdef</div><div>ghijkl</div>', 2, 3, 0, 1);
    assert.deepEqual(
        result.blocks.map((b) => b.text),
        ['abXYjkl'],
        'cross-block selection retains its prefix and suffix'
    );
    result = await paste('', '## Title', '<div>abcdef</div>', 2, 4);
    assert.deepEqual(
        result.blocks.map((b) => b.text),
        ['ab', 'Title', 'ef'],
        'block paste must not absorb trailing text into a heading'
    );
    result = await paste('', '  x\n\n y', '<pre>abCD</pre>', 2);
    assert.equal(result.blocks.length, 1);
    assert.equal(result.blocks[0].type, 'code');
    assert.equal(result.blocks[0].text, 'ab  x\n\n yCD');
    result = await paste(
        '<h2 class="pisi-editor-block" data-pisi-block-id="blk_original_heading" data-pisi-block-type="heading2">Pisi heading</h2><div class="pisi-editor-block" data-pisi-block-id="blk_original_body" data-pisi-block-type="paragraph" data-pisi-heading-parent="blk_original_heading"><strong>Pisi body</strong></div>'
    );
    assert.deepEqual(
        result.blocks.map((b) => b.type),
        ['heading2', 'paragraph']
    );
    assert.ok(
        result.blocks.every((b) => !['blk_original_heading', 'blk_original_body'].includes(b.id)),
        'copied block IDs must be new'
    );
    assert.equal(await cdp.evaluate(`document.getElementById('center-node-editor-content').children[1].dataset.pisiHeadingParent`), result.blocks[0].id);
    // A Pisi task block whose task exists nowhere (no record on the clipboard, none in the project) is not pasted (docs/editor-paste-rules.md).
    await paste(
        '<div class="pisi-editor-block pisi-task-block" data-pisi-block-id="blk_source_task" data-pisi-block-type="task" data-pisi-task-id="task_00000000-0000-4000-8000-00000000dead" contenteditable="false"></div><div class="pisi-editor-block" data-pisi-block-id="blk_after" data-pisi-block-type="paragraph">after</div>'
    );
    const waitForEditor = async (label, probe) => {
        for (let attempt = 0; attempt < 100; attempt += 1) {
            if (await cdp.evaluate(probe)) return;
            await new Promise((resolve) => setTimeout(resolve, 50));
        }
        throw new Error('Timed out: ' + label);
    };
    await waitForEditor('the unknown task block is dropped', `!document.getElementById('center-node-editor-content').querySelector('.pisi-task-block')`);
    result = await paste('', '# Markdown\n\n- one\n  - nested\n1. numbered\n> quote\n- [x] done');
    assert.deepEqual(
        result.blocks.map((b) => b.type),
        ['heading1', 'paragraph', 'bullet', 'bullet', 'number', 'quote', 'task', 'paragraph'],
        'a task line is a block of its own; the caret goes to a paragraph after it'
    );
    // The `- [x]` line becomes a real, completed task (task.create.v1, then task.complete.v1).
    await waitForEditor(
        'the pasted task line is a task',
        `(() => { const block = document.getElementById('center-node-editor-content').querySelector('.pisi-task-block[data-pisi-task-id]'); const task = block && window.getPisiTask(block.dataset.pisiTaskId); return task?.title === 'done' && task.status === 'done'; })()`
    );
    result = await paste('<p><a href="#anchor">anchor</a></p><table><tr><td colspan="2">merged</td></tr></table>');
    const persisted = await cdp.evaluate(`window.getPisiEditorContent(document.getElementById('center-node-editor-content'))`);
    assert.match(persisted, /href="#anchor"/);
    assert.match(persisted, /colspan="2"/);
    result = await paste('<b>replacement</b>', 'replacement', '<div>original</div>', -1);
    const pastedState = await cdp.evaluate(`window.getPisiEditorContent(document.getElementById('center-node-editor-content'))`);
    for (const [redo, expected] of [
        [false, 'original'],
        [true, 'replacement']
    ]) {
        const params = { key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: redo ? 10 : 2 };
        await cdp.request('Input.dispatchKeyEvent', { type: 'keyDown', ...params });
        await cdp.request('Input.dispatchKeyEvent', { type: 'keyUp', ...params });
        assert.equal(await cdp.evaluate(`document.getElementById('center-node-editor-content').textContent`), expected, 'paste must form one undo/redo step');
    }
    assert.equal(await cdp.evaluate(`window.getPisiEditorContent(document.getElementById('center-node-editor-content'))`), pastedState);
    const compositePayload = await cdp.evaluate(`(async () => {
        const editor = document.getElementById('center-node-editor-content');
        window.setPisiEditorContent(editor, '<div><br></div>');
        editor.focus();
        const range = document.createRange();
        range.selectNodeContents(editor.firstElementChild);
        range.collapse(true);
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
        window.insertPisiSheet(editor, 2, 2);
        const table = editor.querySelector('table[data-pisi-sheet]');
        const database = window.getPisiSheetDatabase(table);
        database.items[0].values[database.fields[0].id] = { value: 'KEEP_CLIPBOARD', formula: null, format: {} };
        window.persistPisiSheetDatabase(table);
        window.renderPisiSheetDatabase(table);
        const module = await import('./renderer/editor/pisi-editor-composite-blocks.mjs');
        if (!module.copyPisiCompositeBlock(table.closest('.pisi-sheet-block'))) throw new Error('Sheet clipboard copy failed');
        return module.serializePisiCompositePayload({ version: 1, type: 'sheet', database, alignment: 'center' });
    })()`);
    assert.match(compositePayload, /^PISI_COMPOSITE_BLOCK_V1:/);
    result = await paste('', compositePayload);
    assert.match(result.html, /data-pisi-sheet/);
    assert.equal(
        await cdp.evaluate(`(() => {
        const table = document.querySelector('#center-node-editor-content table[data-pisi-sheet]');
        const model = window.getPisiSheetDatabase(table);
        return model.items[0].values[model.fields[0].id].value;
    })()`),
        'KEEP_CLIPBOARD'
    );
    result = await paste('<p>Fresh web text</p>');
    assert.deepEqual(
        result.blocks.map((b) => b.text),
        ['Fresh web text'],
        'HTML-only clipboard must outrank an older composite copy'
    );
    await testEditorExternalSources(paste);
    await testEditorRealClipboard(cdp);
    console.log('EDITOR_PASTE_E2E_OK: Word/web/Unicode/code/tables and partial selections');
}

// Clipboard HTML as Google Docs, Word, a web page and a pretty-printed page write it (docs/editor-paste-rules.md).
async function testEditorExternalSources(paste) {
    const plainBlocks = (result) => result.blocks.map((b) => (b.type === 'paragraph' ? '' : b.type + ':') + b.text);
    let result = await paste(
        '<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1"><p dir="ltr" style="line-height:1.38;margin-top:0pt"><span style="font-size:11pt;font-family:Arial,sans-serif;color:#000000;background-color:transparent;font-weight:400;white-space:pre-wrap;">Birinci paragraf</span></p><br><p dir="ltr"><span style="font-size:11pt;color:#000000;background-color:#ffff00;font-weight:700;">Vurgulu kalın</span></p></b>'
    );
    assert.deepEqual(plainBlocks(result), ['Birinci paragraf', '', 'Vurgulu kalın'], 'Google Docs paragraphs stay separate blocks');
    assert.doesNotMatch(result.html, /font-family|font-size|#000000|rgb\(0, 0, 0\)/, 'Google Docs font, size and default black are not kept');
    assert.match(result.html, /background-color: rgb\(255, 255, 0\); font-weight: bold;">Vurgulu kalın/, 'a highlight and bold survive');

    result = await paste(`<html xmlns:o="urn:schemas-microsoft-com:office:office"><body><!--StartFragment-->
<p class=MsoNormal>Normal   paragraf
metni<o:p></o:p></p>
<p class=MsoListParagraphCxSpFirst style='text-indent:-18.0pt;mso-list:l0 level1 lfo1'><![if !supportLists]><span style='font-family:Symbol'><span style='mso-list:Ignore'>·<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
</span></span></span><![endif]>Birinci madde<o:p></o:p></p>
<p class=MsoListParagraphCxSpMiddle style='margin-left:72.0pt;text-indent:-18.0pt;mso-list:l0 level2 lfo1'><![if !supportLists]><span style='font-family:"Courier New"'><span style='mso-list:Ignore'>o<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;
</span></span></span><![endif]>Alt madde<o:p></o:p></p>
<p class=MsoListParagraphCxSpLast style='text-indent:-18.0pt;mso-list:l1 level1 lfo2'><![if !supportLists]><span><span style='mso-list:Ignore'>1.<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;
</span></span></span><![endif]>Numaralı<o:p></o:p></p>
<p class=MsoNormal><span style='background:yellow;mso-highlight:yellow'>sarı</span> son<o:p></o:p></p>
<!--EndFragment--></body></html>`);
    assert.deepEqual(
        plainBlocks(result),
        ['Normal paragraf metni', 'bullet:Birinci madde', 'bullet:Alt madde', 'number:Numaralı', 'sarı son'],
        'Word list paragraphs become list blocks without their marker, source line breaks are spaces'
    );
    assert.equal(
        await paste.editorValue(`document.getElementById('center-node-editor-content').children[2].dataset.pisiBulletIndent`),
        '1',
        'a level 2 Word item is indented once'
    );
    assert.match(result.html, /<span style="background-color: yellow;">sarı<\/span> son/);

    result = await paste(
        '<h2 style="color: rgb(33, 37, 41); font-size: 2rem; background-color: rgb(255, 255, 255); orphans: 2; widows: 2;">Başlık</h2><p style="color: rgb(33, 37, 41); font-size: 16px; background-color: rgb(255, 255, 255); orphans: 2; widows: 2; -webkit-text-stroke-width: 0px;">Bir <strong>kalın</strong> paragraf.</p><br class="Apple-interchange-newline">'
    );
    assert.deepEqual(plainBlocks(result), ['heading2:Başlık', 'Bir kalın paragraf.'], 'no extra empty line after a web selection');
    assert.doesNotMatch(result.html, /style=/, 'a web page background, color and size are not kept');

    result = await paste(
        '<div>\n    <p>\n        Girintili   HTML\n        satırı\n    </p>\n    <ul>\n        <li>madde <b>bir</b>\n        </li>\n    </ul>\n</div>'
    );
    assert.deepEqual(plainBlocks(result), ['Girintili HTML satırı', 'bullet:madde bir'], 'HTML formatting whitespace is not pasted as spaces');
}

const editorExpr = `document.getElementById('center-node-editor-content')`;

// Real Ctrl+C / Ctrl+X / Ctrl+V through Chromium's clipboard (renderer/editor/pisi-editor-clipboard.mjs).
async function testEditorRealClipboard(cdp) {
    const key = async (key, code, vk, commands) => {
        const params = { key, code, windowsVirtualKeyCode: vk, modifiers: 2, commands };
        await cdp.request('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...params });
        await cdp.request('Input.dispatchKeyEvent', { type: 'keyUp', ...params });
        await new Promise((resolve) => setTimeout(resolve, 150));
    };
    const copy = () => key('c', 'KeyC', 67, ['copy']);
    const cut = () => key('x', 'KeyX', 88, ['cut']);
    const pasteKey = () => key('v', 'KeyV', 86, ['paste']);
    const setup = (html) =>
        cdp.evaluate(`(() => { const editor = ${editorExpr}; window.setPisiEditorContent(editor, ${JSON.stringify(html)}); editor.focus(); return true; })()`);
    // Selects from (block, offset) to (block, offset); offsets count text characters of the block.
    const select = (startBlock, start, endBlock, end) =>
        cdp.evaluate(`(() => {
        const editor = ${editorExpr};
        const point = (index, offset) => {
            const block = editor.children[index];
            const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
            while (walker.nextNode()) {
                if (offset <= walker.currentNode.length) return [walker.currentNode, offset];
                offset -= walker.currentNode.length;
            }
            return [block, block.childNodes.length];
        };
        window.getSelection().setBaseAndExtent(...point(${startBlock}, ${start}), ...point(${endBlock}, ${end}));
        return window.getSelection().toString();
    })()`);
    const blocks = () =>
        cdp.evaluate(
            `Array.from(${editorExpr}.children).map((el) => ({ type: el.dataset.pisiBlockType, text: el.textContent, styled: Boolean(el.querySelector('[style], font')) || el.hasAttribute('style') }))`
        );

    await setup('<div>Akademik Puan</div><div>SPS Makale ve Simülasyon</div><div>Son </div>');
    assert.equal(await select(1, 4, 1, 10), 'Makale');
    await copy();
    await select(2, 4, 2, 4);
    await pasteKey();
    let result = await blocks();
    assert.deepEqual(
        result.map((b) => [b.type, b.text, b.styled]),
        [
            ['paragraph', 'Akademik Puan', false],
            ['paragraph', 'SPS Makale ve Simülasyon', false],
            ['paragraph', 'Son Makale', false]
        ],
        'text copied inside a block pastes inline, without the theme colors or a background'
    );

    await setup('<h2>Akademik Puan</h2><div>Normal satır </div>');
    await select(0, 0, 0, 8);
    await copy();
    await select(1, 13, 1, 13);
    await pasteKey();
    result = await blocks();
    assert.deepEqual(
        result.map((b) => [b.type, b.text, b.styled]),
        [
            ['heading2', 'Akademik Puan', false],
            ['paragraph', 'Normal satır Akademik', false]
        ],
        'a word of a heading pasted into a paragraph is paragraph text'
    );

    await setup('<div data-pisi-block-type="bullet">SPS Makale</div><div data-pisi-block-type="bullet">Simülasyon Makale</div><div><br></div>');
    await select(0, 0, 1, 17);
    await copy();
    await select(2, 0, 2, 0);
    await pasteKey();
    result = await blocks();
    assert.deepEqual(
        result.map((b) => [b.type, b.text, b.styled]),
        [
            ['bullet', 'SPS Makale', false],
            ['bullet', 'Simülasyon Makale', false],
            ['bullet', 'SPS Makale', false],
            ['bullet', 'Simülasyon Makale', false]
        ],
        'copied blocks keep their type and no fixed color: they follow the theme'
    );

    // A triple click selects a line up to the next block: no extra empty line is pasted.
    await setup('<div>Birinci satır burada</div><div>İkinci satır</div><div><br></div>');
    const point = await cdp.evaluate(
        `(() => { const r = ${editorExpr}.children[0].getBoundingClientRect(); return { x: r.left + 30, y: r.top + r.height / 2 }; })()`
    );
    for (let clickCount = 1; clickCount <= 3; clickCount += 1) {
        await cdp.request('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount });
        await cdp.request('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount });
    }
    await copy();
    await select(2, 0, 2, 0);
    await pasteKey();
    result = await blocks();
    assert.deepEqual(
        result.map((b) => b.text),
        ['Birinci satır burada', 'İkinci satır', 'Birinci satır burada'],
        'a triple-clicked line pastes without an extra empty line'
    );

    await setup('<div>Birinci satır</div><div>İkinci satır</div><div>Üçüncü</div>');
    await select(0, 3, 1, 6);
    await cut();
    result = await blocks();
    assert.deepEqual(
        result.map((b) => b.text),
        ['Bir satır', 'Üçüncü'],
        'cutting across blocks joins their ends'
    );
    await select(1, 6, 1, 6);
    await pasteKey();
    result = await blocks();
    assert.deepEqual(
        result.map((b) => b.text),
        ['Bir satır', 'Üçüncüinci satır', 'İkinci'],
        'the cut text pastes back as its blocks'
    );
    const undo = async () => {
        const params = { key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 };
        await cdp.request('Input.dispatchKeyEvent', { type: 'keyDown', ...params });
        await cdp.request('Input.dispatchKeyEvent', { type: 'keyUp', ...params });
    };
    await undo();
    await undo();
    assert.equal(await cdp.evaluate(`${editorExpr}.textContent`), 'Birinci satırİkinci satırÜçüncü', 'cut and paste undo step by step');
}
