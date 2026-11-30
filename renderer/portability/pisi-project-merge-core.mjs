// The rules of the "Başka bir Pisi projesini bu projeye ekle" window
// (docs/project-merge-plan.md PB3) without the DOM: what each stopping reason and
// warning of the preview says, which counts the preview and the result show, the
// request the window sends, what an apply error means, and which Project
// Integrity findings after the merge are new (BV8).
//
// Messages are the Turkish locale keys; the window translates them. Values that
// come from the projects (names, paths, days, ids) are never translated.

/** How many names a list under a message shows; the rest is counted. */
export const PISI_MERGE_ITEM_LIMIT = 8;

const BLOCKER_MESSAGES = Object.freeze({
    'same-project': 'Seçilen klasör açık projenin kendisi.',
    'nested-project': 'Seçilen klasör açık projenin içinde ya da açık proje onun içinde.',
    'not-a-project': 'Seçilen klasör bir Pisi projesi değil.',
    locked: 'Kaynak proje başka bir Pisi penceresinde açık. Önce orada kapatın.',
    'id-collision': 'İki projede aynı kimliği taşıyan kayıtlar var. Seçilen klasör bu projenin bir kopyası ya da yedeği olabilir.',
    'folder-name-invalid': 'Bu klasör adı kullanılamaz. Başka bir ad yazın.',
    'property-conflict': 'Aynı kimlikli bir özellik iki projede farklı türde.',
    'relationship-conflict': 'Bir ilişki birleşik projede geçersiz olur.',
    'relationship-invalid': 'Kaynak projede geçersiz ilişki kayıtları var.',
    'diary-markup': 'Bir günlüğün görev bölümü okunamadı.',
    symlinks: 'Kaynak projede sembolik bağlantı var. Bağlantılı klasörler eklenemez.',
    'too-many-entries': 'Projede çok fazla dosya var.',
    'not-enough-space': 'Diskte yeterli boş yer yok.',
    'source-missing': 'Seçilen klasör okunamadı.'
});

const PROJECT_BLOCKER_MESSAGES = Object.freeze({
    'pending-mutations': {
        source: "Kaynak projede yarım kalmış bir işlem var. O projeyi bir kez Pisi'de açın; kurtarma orada çalışır.",
        target: 'Açık projede yarım kalmış bir işlem var. Projeyi kapatıp yeniden açın.'
    },
    'store-unreadable': {
        source: 'Kaynak projede okunamayan bir kayıt dosyası var.',
        target: 'Açık projede okunamayan bir kayıt dosyası var.'
    },
    'folder-unreadable': {
        source: 'Kaynak projede okunamayan klasör ya da dosya var.',
        target: 'Açık projede okunamayan klasör ya da dosya var.'
    }
});

const WARNING_MESSAGES = Object.freeze({
    'source-document-unreadable': 'Kaynak projede okunamayan notlar var; olduğu gibi kopyalanır.',
    'tasks-legacy-version': 'Kaynak projenin görev dosyası eski sürümde.',
    'ambiguous-titles': 'Bu projede aynı başlıklı notlar var. Başlıkla yazılmış [[bağlantılar]] açılırken hangi notun kastedildiği sorulur.',
    'path-markers': 'Yol taşıyan eski bağlantı işaretleri yeniden yazılmaz.',
    'empty-source': 'Kaynak projede not ya da görev yok.',
    'no-backup-folder': 'Yedek klasörü seçilmedi; eklemeden önce yedek alınmaz.'
});

const APPLY_ERROR_MESSAGES = Object.freeze({
    MERGE_BLOCKED: 'Proje eklenemez.',
    MERGE_PREVIEW_STALE: 'Önizlemeden sonra projelerden biri değişti. Önizleme yenilendi; yeniden bakıp onaylayın.',
    MERGE_BACKUP_FAILED: 'Yedek alınamadı; proje eklenmedi.',
    MERGE_TARGET_CHANGED: 'Proje ekleme sırasında değişti; hiçbir şey yazılmadı.',
    MERGE_RUNNING: 'Bir proje ekleme zaten sürüyor.',
    MERGE_SOURCE_NOT_CHOSEN: 'Eklenecek proje klasörü seçilmedi.',
    INVALID_FIELD: 'Proje ekleme isteği geçersiz.'
});
const APPLY_ERROR_FALLBACK = 'Proje eklenemedi; açık projede hiçbir şey değişmedi.';

const asCount = (value) => (Number.isFinite(Number(value)) && Number(value) > 0 ? Math.floor(Number(value)) : 0);

/** The names a finding lists (paths, ids, titles), at most PISI_MERGE_ITEM_LIMIT; `more` counts the rest. */
function listItems(issue) {
    const items = [issue.paths, issue.ids, issue.titles].find((list) => Array.isArray(list) && list.length) || [];
    const values = items.map((item) => String(item ?? '')).filter(Boolean);
    const count = Math.max(asCount(issue.count), values.length);
    const shown = values.slice(0, PISI_MERGE_ITEM_LIMIT);
    return { items: shown, more: Math.max(0, count - shown.length) };
}

/** The one value a finding names besides its list: a store path, a folder name, a day, a property, a limit. */
function detailOf(issue) {
    if (issue.code === 'store-unreadable') return String(issue.path || '');
    if (issue.code === 'folder-name-invalid') return String(issue.name || '');
    if (issue.code === 'diary-markup') return String(issue.day || '');
    if (issue.code === 'property-conflict') return String(issue.name || issue.id || '');
    if (issue.code === 'relationship-conflict') return [issue.id, issue.violation].filter(Boolean).join(' · ');
    if (issue.code === 'source-missing') return String(issue.error || '');
    return '';
}

/**
 * What the preview says about one stopping reason (`kind` 'blocker') or warning
 * (`kind` 'warning') of `project.merge.inspect.v1`:
 * `{ code, kind, message, detail, count, items, more, needed, available, limit }`.
 * `message` is a locale key; an unknown code keeps its code as the message.
 * @param {Record<string, any>} issue
 * @param {'blocker' | 'warning'} kind
 */
export function describePisiMergeIssue(issue, kind = 'blocker') {
    const code = String(issue?.code || 'unknown');
    const project = issue?.project === 'target' ? 'target' : 'source';
    const message =
        (kind === 'warning' ? WARNING_MESSAGES[code] : (PROJECT_BLOCKER_MESSAGES[code]?.[project] ?? BLOCKER_MESSAGES[code])) ??
        WARNING_MESSAGES[code] ??
        BLOCKER_MESSAGES[code] ??
        code;
    const { items, more } = listItems(issue || {});
    return {
        code,
        kind,
        message,
        detail: detailOf(issue || {}),
        count: asCount(issue?.count),
        items,
        more,
        needed: asCount(issue?.needed),
        available: asCount(issue?.available),
        limit: asCount(issue?.limit)
    };
}

/** The locale key of an apply answer that is not `ok` (`code` of `project.merge.apply.v1`). */
export function describePisiMergeApplyError(code) {
    return APPLY_ERROR_MESSAGES[String(code || '')] ?? APPLY_ERROR_FALLBACK;
}

/** Whether an apply answer brings a new preview the window shows instead of an error alone. */
export function isPisiMergePreviewAnswer(result) {
    return Boolean(result && !result.ok && (result.code === 'MERGE_PREVIEW_STALE' || result.code === 'MERGE_BLOCKED') && result.preview);
}

// What the preview and the result count. The first rows are always shown; the rest only when they are not zero.
const SUMMARY_ROWS = Object.freeze([
    { key: 'notes', label: 'Not', always: true },
    { key: 'maps', label: 'Harita', always: true },
    { key: 'diaryDaysAdded', label: 'Yeni günlük günü', always: true },
    { key: 'diaryDaysMerged', label: 'Birleşen günlük günü', always: true },
    { key: 'tasks', label: 'Görev', always: true },
    { key: 'relationships', label: 'İlişki', always: true },
    { key: 'properties', label: 'Özellik', always: false },
    { key: 'propertiesRenamed', label: 'Adı değişen özellik', always: false },
    { key: 'views', label: 'Görünüm', always: false },
    { key: 'templates', label: 'Şablon', always: false },
    { key: 'historyFolders', label: 'Not geçmişi', always: false },
    { key: 'files', label: 'Kopyalanan dosya', always: true }
]);

/** The rows of a merge summary: `[{ key, label, value }]`, `label` a locale key. */
export function getPisiMergeSummaryRows(summary) {
    if (!summary || typeof summary !== 'object') return [];
    return SUMMARY_ROWS.filter((row) => row.always || asCount(summary[row.key]) > 0).map((row) => ({
        key: row.key,
        label: row.label,
        value: asCount(summary[row.key])
    }));
}

/** A byte count as "12,4 MB" / "12.4 MB" (`locale` 'tr-TR' or 'en-US'). */
export function formatPisiMergeBytes(bytes, locale = 'tr-TR') {
    const value = Math.max(0, Number(bytes) || 0);
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let size = value;
    let unit = 0;
    while (size >= 1024 && unit < units.length - 1) {
        size /= 1024;
        unit += 1;
    }
    const digits = unit === 0 || size >= 100 ? 0 : 1;
    return `${size.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits })} ${units[unit]}`;
}

/**
 * The fields of `project.merge.inspect.v1` / `project.merge.apply.v1` for where
 * the source goes: 'folder' with the typed folder name (empty: the source's
 * name), or 'root'. The apply adds `fingerprint`.
 * @param {{ projectFolder?: string, sourceFolder?: string, placement?: string, folderName?: string }} [input]
 * @returns {{ projectFolder: string, sourceFolder: string, placement: 'folder' | 'root', folderName?: string }}
 */
export function makePisiMergeRequest({ projectFolder, sourceFolder, placement, folderName } = {}) {
    /** @type {{ projectFolder: string, sourceFolder: string, placement: 'folder' | 'root', folderName?: string }} */
    const request = {
        projectFolder: String(projectFolder || ''),
        sourceFolder: String(sourceFolder || ''),
        placement: placement === 'root' ? 'root' : 'folder'
    };
    const name = String(folderName ?? '')
        .trim()
        .slice(0, 200);
    if (request.placement === 'folder' && name) request.folderName = name;
    return request;
}

const findingKey = (finding) => [finding?.code, finding?.entityId || '', finding?.path || ''].join('\u001f');

/** Whether a finding after the merge is one the source already had: same code, same id, or the same path under the added folder. */
function isFromSource(finding, sourceFindings) {
    return sourceFindings.some((source) => {
        if (source?.code !== finding.code) return false;
        if (source.entityId && finding.entityId) return source.entityId === finding.entityId;
        const sourcePath = String(source.path || '');
        const path = String(finding.path || '');
        return Boolean(sourcePath) && (path === sourcePath || path.endsWith(`/${sourcePath}`));
    });
}

/**
 * Sorts the Project Integrity findings after a merge (BV8): `existing` the open
 * project had before it, `fromSource` the source project already had, `fresh`
 * the rest, which the merge must not make. `sourceFindings` null (the source
 * could not be audited) counts no finding as the source's.
 * @param {{ before?: Array<Record<string, any>>, after?: Array<Record<string, any>>, sourceFindings?: Array<Record<string, any>> | null }} input
 */
export function classifyPisiMergeFindings({ before = [], after = [], sourceFindings = [] } = {}) {
    const known = new Set((Array.isArray(before) ? before : []).map(findingKey));
    const source = Array.isArray(sourceFindings) ? sourceFindings : [];
    const result = { existing: [], fromSource: [], fresh: [] };
    for (const finding of Array.isArray(after) ? after : []) {
        if (!finding || typeof finding !== 'object') continue;
        if (known.has(findingKey(finding))) result.existing.push(finding);
        else if (isFromSource(finding, source)) result.fromSource.push(finding);
        else result.fresh.push(finding);
    }
    return result;
}
