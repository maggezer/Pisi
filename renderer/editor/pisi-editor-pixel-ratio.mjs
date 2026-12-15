// The screen's pixel ratio for the editor's line boxes (styles/40-editor.css). A selection paints each line as tall
// as its line box; a line boundary that falls between two screen pixels left a light or a dark line between selected
// lines. Text blocks round their line height to whole screen pixels with `--pisi-dpr`, which follows the zoom and
// the screen the window is on.

function updatePisiPixelRatio() {
    const ratio = window.devicePixelRatio || 1;
    document.documentElement.style.setProperty('--pisi-dpr', String(ratio));
    window.matchMedia?.(`(resolution: ${ratio}dppx)`)?.addEventListener('change', updatePisiPixelRatio, { once: true });
}

updatePisiPixelRatio();
