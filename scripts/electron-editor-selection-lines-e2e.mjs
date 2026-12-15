import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { getPisiTodayIsoDate } from '../shared/task-model.mjs';
import { assert, createPisiTasksE2E, sleep } from './e2e-tasks-app.mjs';
import { generatePisiProjectFixture } from './generate-project-fixture.mjs';

// A selected paragraph has no line between its lines, in the real app over CDP. A selection paints each line as tall
// as its line box; a line boundary between two screen pixels left a light (gap) or dark (overlap) pixel row between
// some selected lines. Text blocks round their line height to whole screen pixels (styles/40-editor.css,
// renderer/editor/pisi-editor-pixel-ratio.mjs). The app is started at real screen scales (100%, 125%, 150%), since
// the DevTools scale emulation draws differently. The pixel rows at each boundary between full lines must keep the
// selection colour; text with its own font size keeps its 1.55 line. PISI_SELECTION_LINES_SHOTS=<folder> keeps the
// screenshots.

const tempRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'pisi-electron-selection-lines-')));
const projectPath = path.join(tempRoot, 'project');
const pisi = createPisiTasksE2E({ tempRoot, port: 9431, inspectPort: 9432 });
const { waitUntil } = pisi;

const TEXT =
    'Tam 6 hedef koymuştum. Pek iyi hatırlamıyorum ne zaman koyduğumu. Yine de sene başı diyelim ona. Bunlardan en önemlisi doktorayı ' +
    'bitirmekti ve bitirdim. Sonra 2 makale, 1 uygulama ve 1 de kilo hedefim vardı. Makalelerden simülasyon makalesinde baya uğraştım ve ' +
    'bitmeyince kaldı. O an gelen RHEA makalesine dönüş fikri çok iyi geldi. Ancak o makalede kabul almadı. SPS makalesini ise yarıladım ' +
    'ama yayına hazır değil. Pisi uygulaması şu an düzgün şekilde çalışacak kadar ilerledi.';

let app = null;
const run = (expression) => app.cdp.evaluate(expression);

// The selection colour is the most common colour of the selected lines; a row next to a line boundary is a seam when
// its most common colour is another one (lighter: a gap, darker: an overlap).
const SEAMS = (data, lines) => `(async () => {
    const image = new Image();
    image.src = 'data:image/png;base64,${data}';
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const rowColour = (y) => {
        const counts = new Map();
        for (let x = 0; x < canvas.width; x++) {
            const i = (y * canvas.width + x) * 4;
            const key = pixels[i] + ',' + pixels[i + 1] + ',' + pixels[i + 2];
            counts.set(key, (counts.get(key) || 0) + 1);
        }
        return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
    };
    const rows = Array.from({ length: canvas.height }, (_, y) => rowColour(y));
    const tally = new Map();
    for (const colour of rows) tally.set(colour, (tally.get(colour) || 0) + 1);
    const selected = [...tally.entries()].sort((a, b) => b[1] - a[1])[0][0];
    // Only the rows around a line boundary: inside a line the selected text's colour can win a row (Windows).
    const line = canvas.height / ${lines};
    const seams = [];
    for (let k = 1; k < ${lines}; k++) {
        for (let y = Math.round(k * line) - 2; y <= Math.round(k * line) + 1; y++) if (rows[y] !== selected) seams.push(y + ':' + rows[y]);
    }
    return { selected, height: canvas.height, seams };
})()`;

try {
    await generatePisiProjectFixture(projectPath, { notes: 2, perMap: 1, tasks: 0, relationships: false, today: getPisiTodayIsoDate() });
    const folder = (await fs.readdir(projectPath)).find((name) => name.startsWith('nd_'));
    const notePath = path.join(
        projectPath,
        folder,
        (await fs.readdir(path.join(projectPath, folder))).find((name) => name.endsWith('.node'))
    );
    for (const scale of [1, 1.25, 1.5]) {
        app = await pisi.launch(projectPath, { args: ['--force-device-scale-factor=' + scale] });
        await run(`window.openPisiFileTab({ fullPath: ${JSON.stringify(notePath)}, name: ${JSON.stringify(path.basename(notePath))}, isFile: true }), true`);
        await waitUntil('note open', () => run("Boolean(document.querySelector('#center-node-editor-content')?.textContent.trim())"));
        const box = await run(`(() => {
            const editor = document.getElementById('center-node-editor-content');
            window.setPisiEditorContent(editor, '<div>' + ${JSON.stringify(TEXT)} + '</div><div>Büyük <span style="font-size: 24px">yazı</span></div>');
            const block = editor.firstElementChild;
            document.getElementById('center-node-editor').scrollTop = 0;
            editor.focus();
            const range = document.createRange();
            range.selectNodeContents(block);
            window.getSelection().removeAllRanges();
            window.getSelection().addRange(range);
            const rect = block.getBoundingClientRect();
            const lineHeight = parseFloat(getComputedStyle(block).lineHeight);
            // Only the lines that show above the day ruler.
            const bottom = Math.min(rect.bottom, document.getElementById('center-node-editor').getBoundingClientRect().bottom);
            const lines = Math.floor((bottom - rect.top) / lineHeight + 0.01);
            const span = editor.lastElementChild.querySelector('span');
            return {
                ratio: devicePixelRatio,
                x: rect.left,
                y: rect.top,
                width: Math.min(rect.width, 280),
                lines,
                height: lines * lineHeight,
                lineHeight,
                spanLine: parseFloat(getComputedStyle(span).lineHeight)
            };
        })()`);
        const where = 'at ' + scale * 100 + '%';
        assert(box.ratio === scale, 'the app runs ' + where, box);
        assert(box.lines >= 4, 'the selected paragraph shows several lines ' + where, box);
        assert(Math.abs(box.lineHeight - 15 * 1.55) < 0.5, 'the line stays about 1.55 times the text ' + where, box);
        assert(Math.abs(box.spanLine - 24 * 1.55) < 0.01, 'text with its own font size keeps its 1.55 line ' + where, box);
        await sleep(300);
        // The last line is partly selected: the lines above it are measured.
        const lines = box.lines - 1;
        const shot = await app.cdp.request('Page.captureScreenshot', {
            format: 'png',
            clip: { x: box.x, y: box.y, width: box.width, height: lines * box.lineHeight, scale: 1 }
        });
        if (process.env.PISI_SELECTION_LINES_SHOTS) {
            await fs.writeFile(path.join(process.env.PISI_SELECTION_LINES_SHOTS, 'selection-' + scale * 100 + '.png'), Buffer.from(shot.data, 'base64'));
        }
        const result = await run(SEAMS(shot.data, lines));
        assert(result.seams.length === 0, 'no light or dark line between the selected lines ' + where, result);
        assert(Math.abs(box.lineHeight * scale - Math.round(box.lineHeight * scale)) < 0.01, 'a line is a whole number of screen pixels ' + where, box);
        await pisi.stop();
        app = null;
    }
    console.log('[E2E] Selection lines passed: a selected paragraph keeps one colour between its lines at 100%, 125% and 150%.');
} finally {
    await pisi.stop();
    await fs.rm(tempRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
