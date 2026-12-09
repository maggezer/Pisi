const PISI_MAP_CONNECTION_BASE_METRICS = Object.freeze({
    plainLineGap: 6,
    arrowGap: 24,
    tempEndpointOffset: 14,
    connectionControlMin: 60,
    connectionControlMax: 190,
    tempControlMin: 60,
    tempControlMax: 170,
    edgeStrokeWidth: 2.5,
    edgeHoverStrokeWidth: 4,
    tempEdgeStrokeWidth: 2
});

function normalizePisiMapRenderZoom(value) {
    const zoom = Number(value);
    return Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
}

function getPisiMapConnectionMetrics(zoomValue) {
    const zoom = normalizePisiMapRenderZoom(zoomValue);
    const metrics = { zoom };

    for (const [name, value] of Object.entries(PISI_MAP_CONNECTION_BASE_METRICS)) {
        metrics[name] = value * zoom;
    }

    return metrics;
}

/** The zoom of a map board's `translate(…) scale(z)` transform in whole percent; 100 when there is none (TD4). */
function getPisiMapZoomPercent(transform) {
    const match = /scale\(\s*([0-9.]+)/.exec(String(transform || ''));
    const zoom = match ? Number(match[1]) : 1;
    return Math.round((Number.isFinite(zoom) && zoom > 0 ? zoom : 1) * 100);
}

export { getPisiMapConnectionMetrics, getPisiMapZoomPercent, normalizePisiMapRenderZoom, PISI_MAP_CONNECTION_BASE_METRICS };
