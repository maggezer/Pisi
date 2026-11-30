// The contracts of "Başka bir Pisi projesini bu projeye ekle" (docs/project-merge-plan.md
// PB2, §3.1):
//   project.merge.source.choose.v1 (command): the folder dialog; the chosen folder is
//     remembered, and only a folder chosen here is read by the other two contracts.
//   project.merge.inspect.v1 (query): the preview (project-merge.js) and whether a
//     backup folder is set.
//   project.merge.apply.v1 (command): a backup first when a backup folder is set (a
//     failed backup stops the merge), then the merge in one atomic mutation, with
//     progress (`pisi:progress`, operation `merge`); a merge that is done also
//     brings the source's own Project Integrity findings (`sourceFindings`, PB3).
// A field a contract does not take is refused (INVALID_FIELD).

import fs from 'node:fs';
import path from 'node:path';
import { app, dialog } from '../electron-bridge.js';
import { modules, registerMainModule } from '../module-registry.js';
import { applyPisiProjectMerge, inspectPisiProjectMerge } from './project-merge.js';

const domain = modules['main.domainCommandQuery'];
const electronIpc = modules['main.electronIpc'];

const PISI_PROJECT_MERGE_FIELDS = Object.freeze({
    'project.merge.source.choose.v1': ['projectFolder'],
    'project.merge.inspect.v1': ['projectFolder', 'sourceFolder', 'placement', 'folderName'],
    'project.merge.apply.v1': ['projectFolder', 'sourceFolder', 'placement', 'folderName', 'fingerprint']
});
// Folders chosen in the dialog during this run of the app (real paths, compared as the file system does).
const chosenPisiMergeSources = new Set();
const mergeState = { running: false };

function translate(text) {
    return modules['main.i18n']?.translatePisiMain?.(text) ?? text;
}

function getPisiMergeSourceKey(folder) {
    try {
        return electronIpc.normalizePathForCompare(fs.realpathSync.native(path.resolve(String(folder))));
    } catch {
        return null;
    }
}

function refuse(code, error, extra = {}) {
    return { ok: false, code, error, ...extra };
}

/** The payload's fields as the contract takes them (`{ request }`), or the answer that refuses it (`{ refusal }`). */
function readPisiProjectMergePayload(name, payload) {
    const invalid = (field, error = `Geçersiz alan: ${field}`) => ({ refusal: refuse('INVALID_FIELD', error, { field }), request: null });
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return invalid(null, 'Geçersiz istek.');
    const allowed = PISI_PROJECT_MERGE_FIELDS[name];
    const unknown = Object.keys(payload).find((key) => !allowed.includes(key));
    if (unknown !== undefined) return invalid(unknown, `Bilinmeyen alan: ${unknown}`);
    if (payload.placement !== undefined && payload.placement !== 'folder' && payload.placement !== 'root') return invalid('placement');
    if (payload.folderName !== undefined && (typeof payload.folderName !== 'string' || payload.folderName.length > 200)) return invalid('folderName');
    if (allowed.includes('sourceFolder') && (typeof payload.sourceFolder !== 'string' || !payload.sourceFolder)) return invalid('sourceFolder');
    if (allowed.includes('fingerprint') && (typeof payload.fingerprint !== 'string' || !/^[0-9a-f]{64}$/.test(payload.fingerprint)))
        return invalid('fingerprint');
    let projectFolder;
    try {
        projectFolder = electronIpc.assertProjectPath(payload.projectFolder, { type: 'directory' });
    } catch {
        return invalid('projectFolder');
    }
    if (electronIpc.normalizePathForCompare(projectFolder) !== electronIpc.normalizePathForCompare(globalThis.activeProjectFolder)) {
        return invalid('projectFolder', 'Proje ekleme yalnız açık projede çalışır.');
    }
    if (allowed.includes('sourceFolder') && !chosenPisiMergeSources.has(getPisiMergeSourceKey(payload.sourceFolder))) {
        return { refusal: refuse('MERGE_SOURCE_NOT_CHOSEN', 'Eklenecek proje klasörü seçilmedi.'), request: null };
    }
    const request = {
        projectFolder,
        sourceFolder: String(payload.sourceFolder ?? ''),
        placement: payload.placement,
        folderName: payload.folderName,
        fingerprint: String(payload.fingerprint ?? '')
    };
    return { refusal: null, request };
}

function isPisiBackupFolderSet() {
    return Boolean(modules['main.externalBackup']?.getPisiBackupStatus?.()?.folder);
}

function makePisiMergeOptions(request) {
    return {
        placement: request.placement,
        folderName: request.folderName,
        // The heading between two diaries of one day, in the app's language (§3.4).
        separatorTitle: (sourceName) => translate(`${sourceName} projesinden`)
    };
}

async function choosePisiProjectMergeSource(payload) {
    const { refusal } = readPisiProjectMergePayload('project.merge.source.choose.v1', payload);
    if (refusal) return refusal;
    // Test-only: E2E runs choose a fixed folder instead of answering the dialog.
    const testFolder = !app.isPackaged ? String(process.env.PISI_TEST_MERGE_SOURCE_DIR || '') : '';
    const result = testFolder
        ? { canceled: false, filePaths: [testFolder] }
        : await dialog.showOpenDialog(globalThis.mainWindow, { title: translate('Eklenecek Pisi projesini seç'), properties: ['openDirectory'] });
    if (result.canceled || !result.filePaths?.[0]) return { ok: true, canceled: true };
    const key = getPisiMergeSourceKey(result.filePaths[0]);
    if (!key) return refuse('MERGE_SOURCE_MISSING', 'Seçilen klasör bulunamadı.');
    chosenPisiMergeSources.add(key);
    const sourceFolder = fs.realpathSync.native(path.resolve(result.filePaths[0]));
    return { ok: true, canceled: false, sourceFolder, name: path.basename(sourceFolder) };
}

async function inspectPisiProjectMergeContract(payload) {
    const { refusal, request } = readPisiProjectMergePayload('project.merge.inspect.v1', payload);
    if (refusal) return refusal;
    const preview = await inspectPisiProjectMerge(request.projectFolder, request.sourceFolder, makePisiMergeOptions(request));
    const backupFolderSet = isPisiBackupFolderSet();
    // Without a backup folder nothing is backed up first: the preview says so (§3.1).
    const warnings = backupFolderSet ? preview.warnings : [...preview.warnings, { code: 'no-backup-folder' }];
    return { ok: true, ...preview, warnings, backup: { folderSet: backupFolderSet } };
}

/**
 * The source project's own Project Integrity findings (`{ code, entityId, path }`,
 * paths relative to the source), so that the result can tell them from findings
 * the merge would have made (BV8). The audit only reads (BV1); null when it fails.
 */
async function listPisiMergeSourceFindings(sourceFolder) {
    try {
        const report = await modules['main.projectIntegrity'].auditPisiProjectIntegrityAsync(sourceFolder);
        return (Array.isArray(report?.issues) ? report.issues : []).map((issue) => ({
            code: issue.code,
            entityId: issue.entityId || null,
            path: issue.path || ''
        }));
    } catch {
        return null;
    }
}

async function applyPisiProjectMergeContract(payload) {
    const { refusal, request } = readPisiProjectMergePayload('project.merge.apply.v1', payload);
    if (refusal) return refusal;
    if (mergeState.running) return refuse('MERGE_RUNNING', 'Bir proje ekleme zaten sürüyor.');
    mergeState.running = true;
    try {
        const backup = isPisiBackupFolderSet() ? () => modules['main.externalBackup'].runPisiProjectBackup('project-merge') : null;
        const result = await applyPisiProjectMerge(request.projectFolder, request.sourceFolder, {
            ...makePisiMergeOptions(request),
            fingerprint: request.fingerprint,
            backup,
            onProgress: (done, total) => modules['main.projectRead']?.sendPisiProgress('merge', done, total)
        });
        // The source is unchanged by the merge (BV1): its findings now are its findings before it.
        if (result?.ok) result.sourceFindings = await listPisiMergeSourceFindings(request.sourceFolder);
        return result;
    } finally {
        mergeState.running = false;
    }
}

function installPisiProjectMergeContracts() {
    domain.registerPisiDomainCommand('project.merge.source.choose.v1', choosePisiProjectMergeSource);
    domain.registerPisiDomainQuery('project.merge.inspect.v1', inspectPisiProjectMergeContract);
    domain.registerPisiDomainCommand('project.merge.apply.v1', applyPisiProjectMergeContract);
}

installPisiProjectMergeContracts();

const moduleApi = {
    PISI_PROJECT_MERGE_FIELDS,
    choosePisiProjectMergeSource,
    inspectPisiProjectMergeContract,
    applyPisiProjectMergeContract,
    listPisiMergeSourceFindings
};

registerMainModule('main.projectMergeDomain', moduleApi);
