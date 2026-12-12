import { registerModule } from '../core/module-registry.mjs';
import { invalidatePisiSearchIndex } from '../search/pisi-search-index.mjs';
import {
    PISI_MERGE_ITEM_LIMIT,
    classifyPisiMergeFindings,
    describePisiMergeApplyError,
    describePisiMergeIssue,
    formatPisiMergeBytes,
    getPisiMergeSummaryRows,
    isPisiMergePreviewAnswer,
    makePisiMergeRequest
} from './pisi-project-merge-core.mjs';

// Settings → "Başka bir Pisi projesini bu projeye ekle" (docs/project-merge-plan.md
// PB3, §3.1). The open documents are saved first, the folder is chosen
// (project.merge.source.choose.v1), and a window shows the preview
// (project.merge.inspect.v1): where the notes go (a folder, whose name can be
// changed, or the root), what is added, what stops it (red) and what it warns
// about (yellow). "Ekle" runs project.merge.apply.v1 (a backup first when a backup
// folder is set; the progress strip follows `merge`). Afterwards the Explorer, the
// task store, the calendar, the search index and the open documents the merge
// rewrote are brought up to date, and Project Integrity runs: findings the project
// had before and findings the source already had are told apart from new ones
// (BV8). The rules without the DOM are pisi-project-merge-core.mjs.

const PISI_MERGE_FOLDER_INPUT_DELAY_MS = 400;

const pisiProjectMergeState = {
    initialized: false,
    overlay: null,
    opener: null,
    // closed | loading | preview | applying | done
    stage: 'closed',
    request: null,
    preview: null,
    result: null,
    inspectSequence: 0,
    folderTimer: null
};

function pisiMergeTranslate(value) {
    return window.pisiT?.(value) ?? String(value ?? '');
}

function getPisiMergeLocale() {
    return window.pisiI18n?.getLanguage?.() === 'eng' ? 'en-US' : 'tr-TR';
}

function formatPisiMergeNumber(value) {
    return Number(value || 0).toLocaleString(getPisiMergeLocale());
}

function ensurePisiProjectMergeStyles() {
    if (document.querySelector('link[data-pisi-project-merge-style]')) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'renderer/portability/pisi-project-merge.css';
    link.dataset.pisiProjectMergeStyle = '1';
    document.head.appendChild(link);
}

function makePisiMergeElement(tag, className = '', text = undefined) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = pisiMergeTranslate(text);
    return element;
}

function makePisiMergeButton(label, className, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = pisiMergeTranslate(label);
    button.dataset.pisiMergeAction = action;
    return button;
}

/** A path of the open project as the user knows it: relative to the project folder. */
function getPisiMergeRelativePath(projectFolder, absolute) {
    const root = String(projectFolder || '').replace(/[\\/]+$/, '');
    const value = String(absolute || '');
    const inside = value.slice(0, root.length).toLowerCase() === root.toLowerCase() && /^[\\/]/.test(value.slice(root.length));
    return (inside ? value.slice(root.length + 1) : value).replace(/\\/g, '/');
}

// ---- Settings section ------------------------------------------------------------

function renderPisiProjectMergeSettings(container) {
    if (!container || container.querySelector('.pisi-project-merge-settings')) return;
    const section = makePisiMergeElement('section', 'pisi-portable-section pisi-project-merge-settings');
    const heading = makePisiMergeElement('h2', '', 'Başka bir projeyi ekle');
    const note = makePisiMergeElement(
        'p',
        'pisi-portable-description',
        'Seçilen Pisi projesinin notları, haritaları, günlükleri, görevleri, ilişkileri, özellikleri ve ekleri bu projeye eklenir. Seçilen klasöre dokunulmaz; eklemeden önce ne ekleneceği gösterilir.'
    );
    const actions = makePisiMergeElement('div', 'pisi-portable-actions');
    const start = makePisiMergeButton('Başka bir Pisi projesini bu projeye ekle', 'pisi-secondary-button', 'start');
    start.disabled = !window.currentProjectFolder;
    start.addEventListener('click', () => void startPisiProjectMerge(start));
    actions.append(start);
    section.append(heading, note, actions);
    container.append(section);
}

// ---- Window ----------------------------------------------------------------------------

function getPisiMergePart(name) {
    return pisiProjectMergeState.overlay?.querySelector(`[data-pisi-merge-part="${name}"]`) || null;
}

function makePisiMergePart(tag, className, name) {
    const element = makePisiMergeElement(tag, className);
    element.dataset.pisiMergePart = name;
    return element;
}

function buildPisiProjectMergePlacement() {
    const fieldset = makePisiMergePart('fieldset', 'pisi-project-merge-placement', 'placement');
    const legend = makePisiMergeElement('legend', '', 'Notlar ve haritalar nereye eklensin?');
    const folderRow = makePisiMergeElement('label', 'pisi-project-merge-choice');
    const folderRadio = document.createElement('input');
    folderRadio.type = 'radio';
    folderRadio.name = 'pisi-project-merge-placement';
    folderRadio.value = 'folder';
    folderRadio.dataset.pisiMergePlacement = 'folder';
    const folderText = makePisiMergeElement('span', '', 'Yeni bir klasöre');
    const folderName = document.createElement('input');
    folderName.type = 'text';
    folderName.className = 'pisi-project-merge-folder-name';
    folderName.dataset.pisiMergeFolderName = '';
    folderName.maxLength = 200;
    folderName.setAttribute('aria-label', pisiMergeTranslate('Klasör adı'));
    folderRow.append(folderRadio, folderText, folderName);
    const rootRow = makePisiMergeElement('label', 'pisi-project-merge-choice');
    const rootRadio = document.createElement('input');
    rootRadio.type = 'radio';
    rootRadio.name = 'pisi-project-merge-placement';
    rootRadio.value = 'root';
    rootRadio.dataset.pisiMergePlacement = 'root';
    const rootText = makePisiMergeElement('span', '', 'Projenin köküne (aynı adlı notların dosya adına kimlik eklenir)');
    rootRow.append(rootRadio, rootText);
    const diaries = makePisiMergeElement(
        'p',
        'pisi-project-merge-muted',
        'Günlükler her zaman diary klasörüne gider; aynı günün günlükleri tek günlükte birleşir.'
    );
    fieldset.append(legend, folderRow, rootRow, diaries);

    const changed = () => {
        const request = pisiProjectMergeState.request;
        if (!request) return;
        request.placement = rootRadio.checked ? 'root' : 'folder';
        request.folderName = folderName.value;
        folderName.disabled = request.placement === 'root';
    };
    for (const radio of [folderRadio, rootRadio]) {
        radio.addEventListener('change', () => {
            changed();
            void inspectPisiProjectMergeSource();
        });
    }
    folderName.addEventListener('input', () => {
        changed();
        clearTimeout(pisiProjectMergeState.folderTimer);
        setPisiProjectMergeApplyEnabled(false);
        pisiProjectMergeState.folderTimer = setTimeout(() => void inspectPisiProjectMergeSource(), PISI_MERGE_FOLDER_INPUT_DELAY_MS);
    });
    return fieldset;
}

function buildPisiProjectMergeDialog() {
    const overlay = makePisiMergeElement('div', 'pisi-project-merge-overlay');
    const dialog = makePisiMergeElement('section', 'pisi-project-merge-dialog');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    const title = makePisiMergeElement('h2', '', 'Başka bir Pisi projesini bu projeye ekle');
    title.id = 'pisi-project-merge-title';
    dialog.setAttribute('aria-labelledby', title.id);
    const close = makePisiMergeButton('×', 'pisi-project-merge-close', 'close');
    close.setAttribute('aria-label', pisiMergeTranslate('Kapat'));
    close.title = pisiMergeTranslate('Kapat');
    const source = makePisiMergePart('div', 'pisi-project-merge-source', 'source');
    source.setAttribute('data-pisi-user-content', '');
    const placement = buildPisiProjectMergePlacement();
    const status = makePisiMergePart('p', 'pisi-project-merge-status', 'status');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    const preview = makePisiMergePart('div', 'pisi-project-merge-preview', 'preview');
    const result = makePisiMergePart('div', 'pisi-project-merge-result', 'result');
    result.hidden = true;
    const actions = makePisiMergeElement('div', 'pisi-portable-actions pisi-project-merge-actions');
    const apply = makePisiMergeButton('Ekle', 'pisi-primary-button', 'apply');
    const cancel = makePisiMergeButton('Vazgeç', 'pisi-secondary-button', 'cancel');
    actions.append(apply, cancel);
    dialog.append(close, title, source, placement, status, preview, result, actions);
    overlay.append(dialog);

    close.addEventListener('click', () => closePisiProjectMergeDialog());
    cancel.addEventListener('click', () => closePisiProjectMergeDialog());
    apply.addEventListener('click', () => void applyPisiProjectMergeFromPreview());
    overlay.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        closePisiProjectMergeDialog();
    });
    return overlay;
}

function openPisiProjectMergeDialog(opener = null) {
    ensurePisiProjectMergeStyles();
    const state = pisiProjectMergeState;
    state.overlay?.remove();
    state.overlay = buildPisiProjectMergeDialog();
    state.opener = opener || document.activeElement;
    document.body.append(state.overlay);
    document.body.classList.add('pisi-project-merge-open');
    const request = state.request;
    const source = getPisiMergePart('source');
    const name = makePisiMergeElement('strong');
    name.textContent = request.name;
    const folder = makePisiMergeElement('span', 'pisi-project-merge-muted');
    folder.textContent = request.sourceFolder;
    const label = makePisiMergeElement('span', '', 'Eklenecek proje');
    label.append(':');
    source.append(label, name, folder);
    state.overlay.querySelector('[data-pisi-merge-placement="folder"]').checked = request.placement !== 'root';
    state.overlay.querySelector('[data-pisi-merge-placement="root"]').checked = request.placement === 'root';
    const folderName = state.overlay.querySelector('[data-pisi-merge-folder-name]');
    folderName.value = request.folderName || '';
    folderName.disabled = request.placement === 'root';
    state.overlay.querySelector('[data-pisi-merge-placement="folder"]').focus();
}

/** Closes the window; not while the merge is being written (it cannot be stopped halfway, BV2). */
function closePisiProjectMergeDialog() {
    const state = pisiProjectMergeState;
    if (state.stage === 'applying') return false;
    clearTimeout(state.folderTimer);
    state.inspectSequence += 1;
    state.overlay?.remove();
    state.overlay = null;
    state.stage = 'closed';
    state.preview = null;
    document.body.classList.remove('pisi-project-merge-open');
    if (state.opener?.isConnected) state.opener.focus();
    state.opener = null;
    return true;
}

function setPisiProjectMergeApplyEnabled(enabled) {
    const apply = pisiProjectMergeState.overlay?.querySelector('[data-pisi-merge-action="apply"]');
    if (apply) apply.disabled = !enabled;
}

function setPisiProjectMergeStage(stage, statusText = '', tone = '') {
    const state = pisiProjectMergeState;
    state.stage = stage;
    const overlay = state.overlay;
    if (!overlay) return;
    overlay.querySelector('.pisi-project-merge-dialog').dataset.stage = stage;
    const status = getPisiMergePart('status');
    status.textContent = statusText ? pisiMergeTranslate(statusText) : '';
    status.dataset.tone = tone;
    const busy = stage === 'loading' || stage === 'applying';
    overlay.querySelector('.pisi-project-merge-dialog').setAttribute('aria-busy', busy ? 'true' : 'false');
    const done = stage === 'done';
    getPisiMergePart('placement').disabled = stage === 'applying' || done;
    getPisiMergePart('placement').hidden = done;
    getPisiMergePart('preview').hidden = done;
    getPisiMergePart('result').hidden = !done;
    const apply = overlay.querySelector('[data-pisi-merge-action="apply"]');
    apply.hidden = done;
    apply.disabled = stage !== 'preview' || !state.preview?.canMerge;
    const cancel = overlay.querySelector('[data-pisi-merge-action="cancel"]');
    cancel.textContent = pisiMergeTranslate(done ? 'Kapat' : 'Vazgeç');
    cancel.disabled = stage === 'applying';
    overlay.querySelector('[data-pisi-merge-action="close"]').disabled = stage === 'applying';
}

// ---- Preview -------------------------------------------------------------------------

function renderPisiMergeSummary(summary) {
    const list = makePisiMergeElement('dl', 'pisi-project-merge-summary');
    for (const row of getPisiMergeSummaryRows(summary)) {
        const item = makePisiMergeElement('div', 'pisi-project-merge-summary-row');
        item.dataset.pisiMergeCount = row.key;
        const label = makePisiMergeElement('dt', '', row.label);
        const value = makePisiMergeElement('dd');
        value.textContent = formatPisiMergeNumber(row.value);
        item.append(label, value);
        list.append(item);
    }
    const size = makePisiMergeElement('div', 'pisi-project-merge-summary-row');
    size.dataset.pisiMergeCount = 'bytes';
    const label = makePisiMergeElement('dt', '', 'Boyut');
    const value = makePisiMergeElement('dd');
    value.textContent = formatPisiMergeBytes(summary?.bytes, getPisiMergeLocale());
    size.append(label, value);
    list.append(size);
    return list;
}

function renderPisiMergeIssue(issue, kind) {
    const view = describePisiMergeIssue(issue, kind);
    const row = makePisiMergeElement('li', 'pisi-project-merge-issue');
    row.dataset[kind === 'warning' ? 'pisiMergeWarning' : 'pisiMergeBlocker'] = view.code;
    const message = makePisiMergeElement('span', '', view.message);
    row.append(message);
    const extra = [];
    if (view.detail) extra.push(view.detail);
    if (view.count && !view.items.length) extra.push(formatPisiMergeNumber(view.count));
    if (view.code === 'not-enough-space' && view.needed) extra.push(formatPisiMergeBytes(view.needed, getPisiMergeLocale()));
    if (view.code === 'too-many-entries' && view.limit) extra.push(formatPisiMergeNumber(view.limit));
    if (extra.length) {
        const detail = makePisiMergeElement('span', 'pisi-project-merge-issue-detail');
        detail.setAttribute('data-pisi-user-content', '');
        detail.textContent = extra.join(' · ');
        row.append(document.createTextNode(' '), detail);
    }
    if (view.items.length) {
        const items = makePisiMergeElement('ul', 'pisi-project-merge-issue-items');
        items.setAttribute('data-pisi-user-content', '');
        for (const value of view.items.slice(0, PISI_MERGE_ITEM_LIMIT)) {
            const item = makePisiMergeElement('li');
            item.textContent = value;
            items.append(item);
        }
        if (view.more) {
            const more = makePisiMergeElement('li', 'pisi-project-merge-muted');
            more.textContent = `+${formatPisiMergeNumber(view.more)}`;
            items.append(more);
        }
        row.append(items);
    }
    return row;
}

function renderPisiMergeIssues(issues, kind) {
    const list = makePisiMergeElement('ul', `pisi-project-merge-issues pisi-project-merge-${kind}s`);
    for (const issue of issues) list.append(renderPisiMergeIssue(issue, kind));
    return list;
}

function renderPisiProjectMergePreview(preview) {
    const root = getPisiMergePart('preview');
    if (!root) return;
    root.replaceChildren();
    const blockers = Array.isArray(preview.blockers) ? preview.blockers : [];
    const warnings = Array.isArray(preview.warnings) ? preview.warnings : [];
    const verdict = makePisiMergeElement('p', 'pisi-project-merge-verdict', preview.canMerge ? 'Eklenebilir.' : 'Eklenemez.');
    verdict.dataset.pisiMergeVerdict = preview.canMerge ? 'ok' : 'blocked';
    root.append(verdict);
    if (preview.canMerge || preview.summary) {
        const where = makePisiMergeElement('p', 'pisi-project-merge-where');
        where.dataset.pisiMergeWhere = preview.placement === 'root' ? 'root' : 'folder';
        if (preview.placement === 'root') where.textContent = pisiMergeTranslate('Notlar ve haritalar projenin köküne eklenir.');
        else if (preview.folder) {
            const folder = makePisiMergeElement('strong');
            folder.setAttribute('data-pisi-user-content', '');
            folder.textContent = preview.folder;
            where.append(makePisiMergeElement('span', '', 'Notlar ve haritalar bu klasöre eklenir'), document.createTextNode(': '), folder);
        }
        root.append(where);
    }
    if (preview.summary) root.append(renderPisiMergeSummary(preview.summary));
    if (blockers.length) root.append(renderPisiMergeIssues(blockers, 'blocker'));
    if (warnings.length) root.append(renderPisiMergeIssues(warnings, 'warning'));
    if (preview.backup?.folderSet && preview.canMerge) {
        root.append(makePisiMergeElement('p', 'pisi-project-merge-muted', 'Eklemeden önce yedek klasörüne bir yedek alınır.'));
    }
}

/** Asks for the preview of the chosen folder with the placement in the window; a later request wins. */
async function inspectPisiProjectMergeSource() {
    const state = pisiProjectMergeState;
    clearTimeout(state.folderTimer);
    if (!state.request || !state.overlay || state.stage === 'applying' || state.stage === 'done') return null;
    const sequence = ++state.inspectSequence;
    setPisiProjectMergeStage('loading', 'Önizleme hazırlanıyor…');
    let preview;
    try {
        preview = await window.pisiDomain?.query?.('project.merge.inspect.v1', makePisiMergeRequest(state.request));
    } catch (error) {
        preview = { ok: false, error: error?.message };
    }
    if (sequence !== state.inspectSequence || !state.overlay) return null;
    if (!preview?.ok) {
        state.preview = null;
        getPisiMergePart('preview').replaceChildren();
        setPisiProjectMergeStage('preview', preview?.error || 'Önizleme hazırlanamadı.', 'error');
        return null;
    }
    state.preview = preview;
    renderPisiProjectMergePreview(preview);
    setPisiProjectMergeStage('preview');
    return preview;
}

// ---- Apply ----------------------------------------------------------------------------

/** The findings of Project Integrity in the open project, or null when it could not run. */
async function auditPisiProjectMergeFindings(projectFolder) {
    try {
        const report = await window.pisiDomain?.query?.('integrity.audit.v1', { projectFolder });
        const issues = Array.isArray(report?.issues) ? report.issues : report?.report?.issues;
        return report?.ok === false || !Array.isArray(issues) ? null : issues;
    } catch {
        return null;
    }
}

/** Every surface that shows what the merge added; the open documents it rewrote (merged diaries) are read again. */
async function refreshPisiWorkspaceAfterMerge(result) {
    invalidatePisiSearchIndex();
    await Promise.all([window.refreshCurrentProjectTree?.(), window.loadPisiTaskStore?.({ force: true }), window.refreshPisiCalendarDates?.()]);
    const changed = Array.isArray(result?.updatedPaths) ? [...result.updatedPaths] : [];
    const stores = Array.isArray(result?.stores) ? result.stores : [];
    if (window.activeMapPath && stores.some((store) => store === 'relationships' || store === 'properties')) changed.push(window.activeMapPath);
    if (changed.length) await window.reloadPisiWorkspaceAfterExternalChange?.(changed);
    document.dispatchEvent(new CustomEvent('pisi:project-merged', { detail: { folder: result?.folder || null, summary: result?.summary || null, stores } }));
}

function renderPisiMergeFindingList(findings) {
    const list = makePisiMergeElement('ul', 'pisi-project-merge-findings');
    list.setAttribute('data-pisi-user-content', '');
    for (const finding of findings.slice(0, PISI_MERGE_ITEM_LIMIT)) {
        const item = makePisiMergeElement('li');
        item.dataset.severity = finding.severity || 'warning';
        item.textContent = [finding.code, finding.path, finding.message && pisiMergeTranslate(finding.message)].filter(Boolean).join(' · ');
        list.append(item);
    }
    if (findings.length > PISI_MERGE_ITEM_LIMIT) {
        const more = makePisiMergeElement('li', 'pisi-project-merge-muted');
        more.textContent = `+${formatPisiMergeNumber(findings.length - PISI_MERGE_ITEM_LIMIT)}`;
        list.append(more);
    }
    return list;
}

function renderPisiProjectMergeIntegrity(root, { before, after, sourceFindings }) {
    root.replaceChildren();
    if (!after) {
        const failed = makePisiMergeElement('p', '', 'Proje bütünlüğü denetlenemedi.');
        root.dataset.pisiMergeIntegrity = 'failed';
        root.append(failed);
        return;
    }
    const sorted = classifyPisiMergeFindings({ before: before || [], after, sourceFindings });
    root.dataset.pisiMergeIntegrity = sorted.fresh.length ? 'fresh' : 'clean';
    const verdict = makePisiMergeElement(
        'p',
        'pisi-project-merge-verdict',
        sorted.fresh.length ? 'Eklemeden sonra yeni bulgu var. Ayarlar → Proje bütünlüğü bölümünden inceleyin.' : 'Proje bütünlüğü: yeni bulgu yok.'
    );
    verdict.dataset.pisiMergeVerdict = sorted.fresh.length ? 'blocked' : 'ok';
    root.append(verdict);
    if (sorted.fresh.length) root.append(renderPisiMergeFindingList(sorted.fresh));
    if (sorted.fromSource.length) {
        const line = makePisiMergeElement('p', 'pisi-project-merge-muted');
        line.dataset.pisiMergeFindings = 'source';
        line.append(
            makePisiMergeElement('span', '', 'Kaynaktan geldi (kaynak projede de vardı)'),
            document.createTextNode(`: ${formatPisiMergeNumber(sorted.fromSource.length)}`)
        );
        root.append(line, renderPisiMergeFindingList(sorted.fromSource));
    }
    if (sorted.existing.length) {
        const line = makePisiMergeElement('p', 'pisi-project-merge-muted');
        line.dataset.pisiMergeFindings = 'existing';
        line.append(
            makePisiMergeElement('span', '', 'Bu projede önceden vardı'),
            document.createTextNode(`: ${formatPisiMergeNumber(sorted.existing.length)}`)
        );
        root.append(line);
    }
}

function renderPisiProjectMergeResult(result, { backedUp }) {
    const root = getPisiMergePart('result');
    root.replaceChildren();
    const heading = makePisiMergeElement('h3', '', 'Proje eklendi.');
    const where = makePisiMergeElement('p', 'pisi-project-merge-where');
    if (result.folder) {
        const folder = makePisiMergeElement('strong');
        folder.setAttribute('data-pisi-user-content', '');
        folder.dataset.pisiMergeResultFolder = '';
        folder.textContent = getPisiMergeRelativePath(pisiProjectMergeState.request?.projectFolder, result.folder);
        where.append(makePisiMergeElement('span', '', 'Notlar ve haritalar bu klasörde'), document.createTextNode(': '), folder);
    } else {
        where.textContent = pisiMergeTranslate('Notlar ve haritalar projenin kökünde.');
    }
    root.append(heading, where);
    if (result.summary?.diaryDaysAdded || result.summary?.diaryDaysMerged)
        root.append(makePisiMergeElement('p', 'pisi-project-merge-muted', 'Günlükler diary klasöründe.'));
    if (backedUp) root.append(makePisiMergeElement('p', 'pisi-project-merge-muted', 'Eklemeden önce yedek alındı.'));
    root.append(renderPisiMergeSummary(result.summary));
    const integrity = makePisiMergeElement('div', 'pisi-project-merge-integrity');
    integrity.dataset.pisiMergeIntegrity = 'running';
    integrity.append(makePisiMergeElement('p', '', 'Proje bütünlüğü denetleniyor…'));
    root.append(integrity);
    return integrity;
}

/** "Ekle": the merge the preview showed, then the surfaces and Project Integrity. */
async function applyPisiProjectMergeFromPreview() {
    const state = pisiProjectMergeState;
    const preview = state.preview;
    if (state.stage !== 'preview' || !preview?.canMerge || !state.request) return null;
    const projectFolder = state.request.projectFolder;
    if (projectFolder !== window.currentProjectFolder) {
        setPisiProjectMergeStage('preview', 'Açık proje değişti; pencereyi kapatıp yeniden deneyin.', 'error');
        return null;
    }
    setPisiProjectMergeStage('applying', 'Açık belgeler kaydediliyor…');
    if (typeof window.flushPisiPendingSaves === 'function' && !(await window.flushPisiPendingSaves())) {
        setPisiProjectMergeStage('preview', 'Açık belgeler kaydedilemedi; proje eklenmedi.', 'error');
        return null;
    }
    setPisiProjectMergeStage('applying', 'Proje bütünlüğü denetleniyor…');
    const before = await auditPisiProjectMergeFindings(projectFolder);
    setPisiProjectMergeStage('applying', preview.backup?.folderSet ? 'Yedek alınıyor ve proje ekleniyor…' : 'Proje ekleniyor…');
    let result;
    try {
        result = await window.pisiDomain?.command?.('project.merge.apply.v1', { ...makePisiMergeRequest(state.request), fingerprint: preview.fingerprint });
    } catch (error) {
        result = { ok: false, code: 'MERGE_FAILED', error: error?.message };
    }
    if (!state.overlay) return result;
    if (!result?.ok) {
        const message = describePisiMergeApplyError(result?.code);
        if (isPisiMergePreviewAnswer(result)) {
            // The preview is shown again as it is now; nothing was written (BV3).
            state.stage = 'preview';
            await inspectPisiProjectMergeSource();
            if (state.overlay) setPisiProjectMergeStage('preview', message, 'warning');
        } else {
            setPisiProjectMergeStage('preview', message, 'error');
            window.pisiNotifyError?.(pisiMergeTranslate(message), { detail: result?.error || '' });
        }
        return result;
    }
    state.result = result;
    const integrity = renderPisiProjectMergeResult(result, { backedUp: preview.backup?.folderSet === true });
    setPisiProjectMergeStage('done');
    await refreshPisiWorkspaceAfterMerge(result);
    window.pisiNotifySuccess?.(pisiMergeTranslate('Proje eklendi.'));
    const after = await auditPisiProjectMergeFindings(projectFolder);
    if (integrity.isConnected) renderPisiProjectMergeIntegrity(integrity, { before, after, sourceFindings: result.sourceFindings ?? null });
    return result;
}

/** Settings → "Başka bir Pisi projesini bu projeye ekle": saves, asks for the folder and opens the preview. */
async function startPisiProjectMerge(trigger = null) {
    const projectFolder = window.currentProjectFolder;
    if (!projectFolder) {
        window.pisiNotifyWarning?.(pisiMergeTranslate('Önce bir proje açın.'));
        return false;
    }
    if (pisiProjectMergeState.stage !== 'closed') return false;
    if (trigger) trigger.disabled = true;
    try {
        if (typeof window.flushPisiPendingSaves === 'function' && !(await window.flushPisiPendingSaves())) {
            window.pisiNotifyError?.(pisiMergeTranslate('Açık belgeler kaydedilemedi; proje eklenmedi.'));
            return false;
        }
        const chosen = await window.pisiDomain?.command?.('project.merge.source.choose.v1', { projectFolder });
        if (!chosen?.ok) {
            window.pisiNotifyError?.(pisiMergeTranslate(describePisiMergeApplyError(chosen?.code)), { detail: chosen?.error || '' });
            return false;
        }
        if (chosen.canceled) return false;
        pisiProjectMergeState.request = { projectFolder, sourceFolder: chosen.sourceFolder, name: chosen.name, placement: 'folder', folderName: chosen.name };
        pisiProjectMergeState.result = null;
        openPisiProjectMergeDialog(trigger);
        await inspectPisiProjectMergeSource();
        return true;
    } finally {
        if (trigger) trigger.disabled = !window.currentProjectFolder;
    }
}

function initializePisiProjectMerge() {
    if (pisiProjectMergeState.initialized) return false;
    pisiProjectMergeState.initialized = true;
    document.addEventListener('pisi:render-settings-sections', (event) => renderPisiProjectMergeSettings(event.detail?.container));
    // Another project opened: a preview of the old one must not be applied to it.
    document.addEventListener('pisi:project-loaded', () => {
        if (pisiProjectMergeState.stage !== 'applying') closePisiProjectMergeDialog();
    });
    return true;
}

const moduleApi = {
    pisiProjectMergeState,
    renderPisiProjectMergeSettings,
    startPisiProjectMerge,
    inspectPisiProjectMergeSource,
    applyPisiProjectMergeFromPreview,
    closePisiProjectMergeDialog,
    initializePisiProjectMerge
};

registerModule('portability.projectMerge', moduleApi);
initializePisiProjectMerge();
