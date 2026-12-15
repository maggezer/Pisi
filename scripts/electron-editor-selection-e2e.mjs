import assert from 'node:assert/strict';

export async function testEditorSelection(cdp) {
    await cdp.evaluate(`(() => {
        const editor = document.getElementById('center-node-editor-content');
        window.setPisiEditorContent(editor, '<div>abcdef</div><div>uvwxyz</div>');
        editor.focus();
        const [first, last] = editor.children;
        window.getSelection().setBaseAndExtent(last.firstChild, 4, first.firstChild, 2);
        const toolbar = document.querySelector('.pisi-word-toolbar[data-editor-target="center-node-editor-content"]');
        toolbar.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        toolbar.querySelector('select[data-pisi-unified-command="fontSize"]').focus();
        for (const block of Array.from(editor.children)) {
            const replacement = document.createElement('h2');
            for (const attr of block.attributes) replacement.setAttribute(attr.name, attr.value);
            replacement.dataset.pisiBlockType = 'heading2';
            replacement.innerHTML = '<em>' + block.textContent + '</em>';
            block.replaceWith(replacement);
        }
    })()`);
    const result = await cdp.evaluate(`(() => {
        const editor = document.getElementById('center-node-editor-content');
        const toolbar = document.querySelector('.pisi-word-toolbar[data-editor-target="center-node-editor-content"]');
        const select = toolbar.querySelector('select[data-pisi-unified-command="fontSize"]');
        select.value = '24';
        select.dispatchEvent(new Event('change', { bubbles: true }));
        const selection = window.getSelection();
        const anchor = selection.anchorNode?.nodeType === Node.TEXT_NODE ? selection.anchorNode.parentElement : selection.anchorNode;
        const focus = selection.focusNode?.nodeType === Node.TEXT_NODE ? selection.focusNode.parentElement : selection.focusNode;
        return {
            styled: Array.from(editor.querySelectorAll('[style*="24px"]')).map(el => el.textContent),
            text: editor.textContent,
            selection: selection.toString(),
            ids: Array.from(editor.children).map(el => el.dataset.pisiBlockId),
            html: editor.innerHTML,
            backward: anchor?.closest('.pisi-editor-block') === editor.lastElementChild && focus?.closest('.pisi-editor-block') === editor.firstElementChild
        };
    })()`);
    assert.deepEqual(result.styled, ['cdef', 'uvwx'], 'toolbar must format the original text after a block DOM rebuild: ' + JSON.stringify(result));
    assert.equal(result.text, 'abcdefuvwxyz');
    assert.equal(result.selection.replace(/\n/g, ''), 'cdefuvwx');
    assert.equal(result.backward, true, 'backward selection direction must survive DOM rebuild and formatting');
    await cdp.evaluate(`(() => {
        const editor = document.getElementById('center-node-editor-content');
        window.setPisiEditorContent(editor, '<div>untouched</div><div>A😀BC</div>');
        editor.focus();
        window.getSelection().setPosition(editor.lastElementChild.firstChild, 3);
        const toolbar = document.querySelector('.pisi-word-toolbar[data-editor-target="center-node-editor-content"]');
        toolbar.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        toolbar.querySelector('select[data-pisi-unified-command="fontSize"]').focus();
        editor.lastElementChild.innerHTML = '<strong>A😀BC</strong>';
    })()`);
    const change = (editorId = 'center-node-editor-content', command = 'fontSize', value = '24') =>
        cdp.evaluate(`(() => {
        const toolbar = document.querySelector('.pisi-word-toolbar[data-editor-target="${editorId}"]');
        const select = toolbar.querySelector('select[data-pisi-unified-command="${command}"]');
        select.value = '${value}';
        select.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await change();
    await cdp.request('Input.insertText', { text: 'X' });
    assert.deepEqual(await cdp.evaluate(`Array.from(document.getElementById('center-node-editor-content').children).map(el => el.textContent)`), [
        'untouched',
        'A😀XBC'
    ]);

    await cdp.evaluate(`(() => {
        const editor = document.getElementById('center-node-editor-content');
        window.setPisiEditorContent(editor, '<div>one<br>two</div>');
        editor.focus();
        window.getSelection().setBaseAndExtent(editor.firstElementChild.lastChild, 1, editor.firstElementChild.lastChild, 3);
        const toolbar = document.querySelector('.pisi-word-toolbar[data-editor-target="center-node-editor-content"]');
        toolbar.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        toolbar.querySelector('select[data-pisi-unified-command="fontSize"]').focus();
        editor.firstElementChild.innerHTML = '<em>one<br>two</em>';
    })()`);
    await change();
    assert.deepEqual(
        await cdp.evaluate(`Array.from(document.querySelectorAll('#center-node-editor-content [style*="24px"]')).map(el => el.textContent)`),
        ['wo'],
        'soft breaks must count as bookmark positions'
    );

    await cdp.evaluate(`(() => {
        const editor = document.getElementById('center-node-editor-content');
        window.setPisiEditorContent(editor, '<div>abcdef</div>');
        editor.focus();
        window.getSelection().setBaseAndExtent(editor.firstElementChild.firstChild, 4, editor.firstElementChild.firstChild, 1);
        const toolbar = document.querySelector('.pisi-word-toolbar[data-editor-target="center-node-editor-content"]');
        toolbar.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        toolbar.querySelector('select').focus();
        editor.firstElementChild.innerHTML = '<em>abcdef</em>';
    })()`);
    await cdp.evaluate(
        `document.querySelector('.pisi-word-toolbar[data-editor-target="center-node-editor-content"] button[data-pisi-unified-command="bold"]').click()`
    );
    assert.deepEqual(
        await cdp.evaluate(`(() => {
        const editor = document.getElementById('center-node-editor-content');
        return { styled: Array.from(editor.querySelectorAll('.pisi-inline-command-style')).map(el => el.textContent), selected: window.getSelection().toString(), backward: window.getSelection().anchorOffset > window.getSelection().focusOffset };
    })()`),
        { styled: ['bcd'], selected: 'bcd', backward: true },
        'inline authority must restore the same backward selection'
    );

    for (const mutation of ['remove', 'duplicate', 'load']) {
        await cdp.evaluate(`(() => {
            const editor = document.getElementById('center-node-editor-content');
            window.setPisiEditorContent(editor, '<div class="pisi-editor-block" data-pisi-block-id="blk_bookmark_source">selected</div><div>keep</div>');
            editor.focus();
            window.getSelection().setBaseAndExtent(editor.firstElementChild.firstChild, 1, editor.firstElementChild.firstChild, 5);
            const toolbar = document.querySelector('.pisi-word-toolbar[data-editor-target="center-node-editor-content"]');
            toolbar.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
            toolbar.querySelector('select[data-pisi-unified-command="fontSize"]').focus();
            if ('${mutation}' === 'remove') editor.firstElementChild.remove();
            if ('${mutation}' === 'duplicate') editor.append(editor.firstElementChild.cloneNode(true));
            if ('${mutation}' === 'load') window.setPisiEditorContent(editor, '<div class="pisi-editor-block" data-pisi-block-id="blk_bookmark_source">new document</div>');
        })()`);
        const before = await cdp.evaluate(`document.getElementById('center-node-editor-content').innerHTML`);
        await change();
        await change();
        assert.equal(
            await cdp.evaluate(`document.getElementById('center-node-editor-content').innerHTML`),
            before,
            mutation + ': invalid bookmark must not format unrelated content'
        );
    }

    await cdp.evaluate(`(() => {
        const editor = document.getElementById('center-node-editor-content');
        window.setPisiEditorContent(editor, '<div>abcdef</div><div>uvwxyz</div>');
        editor.focus();
        window.getSelection().setBaseAndExtent(editor.lastElementChild.firstChild, 4, editor.firstElementChild.firstChild, 2);
        const toolbar = document.querySelector('.pisi-word-toolbar[data-editor-target="center-node-editor-content"]');
        toolbar.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        toolbar.querySelector('select[data-pisi-unified-command="formatBlock"]').focus();
    })()`);
    await change('center-node-editor-content', 'formatBlock', 'h2');
    assert.deepEqual(await cdp.evaluate(`Array.from(document.getElementById('center-node-editor-content').children).map(el => el.tagName)`), ['H2', 'H2']);
    await change();
    assert.equal(
        (await cdp.evaluate('window.getSelection().toString()')).replace(/\n/g, ''),
        'cdefuvwx',
        'heading then font formatting must keep the same selection'
    );

    const centerText = await cdp.evaluate(`document.getElementById('center-node-editor-content').textContent`);
    const opened = await cdp.evaluate(`(async () => {
        const box = document.createElement('div');
        box.className = 'map-node-box';
        box.dataset.nodePath = window.activeCenterNode.path;
        if (!(await window.openNodeModalFromBox(box))) return false;
        const editor = document.getElementById('node-modal-content');
        window.setPisiEditorContent(editor, '<div>modal text</div>');
        editor.focus();
        window.getSelection().setBaseAndExtent(editor.firstElementChild.firstChild, 6, editor.firstElementChild.firstChild, 10);
        const toolbar = document.querySelector('.pisi-word-toolbar[data-editor-target="node-modal-content"]');
        toolbar.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        toolbar.querySelector('select[data-pisi-unified-command="fontSize"]').focus();
        editor.firstElementChild.innerHTML = '<strong>modal text</strong>';
        return true;
    })()`);
    assert.equal(opened, true);
    await change('node-modal-content');
    assert.deepEqual(await cdp.evaluate(`Array.from(document.querySelectorAll('#node-modal-content [style*="24px"]')).map(el => el.textContent)`), ['text']);
    assert.equal(
        await cdp.evaluate(`document.getElementById('center-node-editor-content').textContent`),
        centerText,
        'modal formatting must not target the center editor bookmark'
    );
    await cdp.evaluate('window.closeNodeModalAndSave()');
    await testSelectionHasNoLineGaps(cdp);
    console.log('EDITOR_SELECTION_E2E_OK: toolbar selection survives block DOM replacement; a selected paragraph has no gaps between its lines');
}

const GAP_TEXT =
    'Tam 6 hedef koymuştum. Pek iyi hatırlamıyorum ne zaman koyduğumu. Yine de sene başı diyelim ona. Bunlardan en önemlisi doktorayı ' +
    'bitirmekti ve bitirdim. Sonra 2 makale, 1 uygulama ve 1 de kilo hedefim vardı. Makalelerden simülasyon makalesinde baya uğraştım ve ' +
    'bitmeyince kaldı. O an gelen RHEA makalesine dönüş fikri çok iyi geldi. Ancak o makalede kabul almadı. SPS makalesini ise yarıladım ' +
    'ama yayına hazır değil. Pisi uygulaması şu an düzgün şekilde çalışacak kadar ilerledi.';

// A selected multi-line paragraph is painted line by line at the line box height. With a fractional line height
// (15px × 1.55 = 23.25px) some line boundaries were left unpainted: a thin light line between selected lines.
// Under the default and a 125% screen scale, no pixel row between the first and the last line may lose the
// selection colour. Text with its own font size keeps its 1.55 line.
async function testSelectionHasNoLineGaps(cdp) {
    for (const scale of [1, 1.25]) {
        await cdp.request('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: scale, mobile: false });
        const box = await cdp.evaluate(`(() => {
            const editor = document.getElementById('center-node-editor-content');
            window.setPisiEditorContent(editor, '<div>' + ${JSON.stringify(GAP_TEXT)} + '</div><div>Büyük <span style="font-size: 24px">yazı</span></div>');
            const block = editor.firstElementChild;
            block.scrollIntoView({ block: 'center' });
            editor.focus();
            const range = document.createRange();
            range.selectNodeContents(block);
            window.getSelection().removeAllRanges();
            window.getSelection().addRange(range);
            const rect = block.getBoundingClientRect();
            const lineHeight = parseFloat(getComputedStyle(block).lineHeight);
            const span = editor.lastElementChild.querySelector('span');
            return { x: rect.left, y: rect.top, width: Math.min(rect.width, 600), height: rect.height, lineHeight, spanLine: parseFloat(getComputedStyle(span).lineHeight) };
        })()`);
        assert.ok(Math.abs(box.spanLine - 24 * 1.55) < 0.01, 'text with its own font size keeps its 1.55 line: ' + JSON.stringify(box));
        assert.ok(box.height >= box.lineHeight * 4, 'the paragraph wraps to several lines: ' + JSON.stringify(box));
        await new Promise((resolve) => setTimeout(resolve, 250));
        const shot = await cdp.request('Page.captureScreenshot', {
            format: 'png',
            clip: { x: box.x, y: box.y, width: box.width, height: box.height, scale: 1 }
        });
        const gaps = await cdp.evaluate(`(async () => {
            const image = new Image();
            image.src = 'data:image/png;base64,${shot.data}';
            await image.decode();
            const canvas = document.createElement('canvas');
            canvas.width = image.width;
            canvas.height = image.height;
            const context = canvas.getContext('2d');
            context.drawImage(image, 0, 0);
            const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
            // The selection colour is the most common colour of the selected paragraph.
            const counts = new Map();
            for (let i = 0; i < data.length; i += 4) {
                const key = data[i] + ',' + data[i + 1] + ',' + data[i + 2];
                counts.set(key, (counts.get(key) || 0) + 1);
            }
            const selected = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number);
            const near = (i) => Math.abs(data[i] - selected[0]) + Math.abs(data[i + 1] - selected[1]) + Math.abs(data[i + 2] - selected[2]) < 60;
            const rows = [];
            for (let y = 0; y < canvas.height; y++) {
                let hits = 0;
                for (let x = 0; x < canvas.width; x++) if (near((y * canvas.width + x) * 4)) hits++;
                rows.push(hits / canvas.width);
            }
            // From the middle of the first line to the middle of the last full line.
            const line = canvas.height / Math.round(${box.height} / ${box.lineHeight});
            const inner = rows.slice(Math.round(line / 2), Math.round(canvas.height - line * 1.5));
            return { selected, gapRows: inner.map((value, index) => [index, value]).filter(([, value]) => value < 0.3).map(([index]) => index) };
        })()`);
        assert.deepEqual(gaps.gapRows, [], 'no light line between the selected lines at scale ' + scale + ': ' + JSON.stringify(gaps));
        assert.equal(box.lineHeight % 1, 0, 'a paragraph line is a whole number of pixels at ' + scale + ': ' + JSON.stringify(box));
    }
    await cdp.request('Emulation.clearDeviceMetricsOverride');
    await cdp.evaluate(`(() => { window.getSelection().removeAllRanges(); return true; })()`);
}
