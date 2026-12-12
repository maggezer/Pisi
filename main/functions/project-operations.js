import { shell } from '../electron-bridge.js';
import * as path from 'node:path';
import * as fs from 'node:fs';
import * as fsPromises from 'node:fs/promises';
import { modules, registerMainModule } from '../module-registry.js';
import {
    createPisiProjectWatcher,
    isPisiInternalWatchEvent,
    selectPisiWrittenDiaryPaths,
    selectPisiWrittenDocumentPaths,
    shouldUsePisiRecursiveWatch
} from './project-watcher-core.js';

function findParentMapPathForNode(nodePath, nodeInfo = null) {
    const nodeDir = path.dirname(nodePath);
    const possibleMapDir = path.dirname(nodeDir);
    const nodeSidecarFolderName = path.basename(nodeDir);

    if (!fs.existsSync(possibleMapDir)) {
        return null;
    }

    const entries = fs.readdirSync(possibleMapDir, { withFileTypes: true });

    for (const entry of entries) {
        if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.map')) {
            continue;
        }

        const mapPath = path.join(possibleMapDir, entry.name);
        const mapInfo = ensurePisiFileMetadata(mapPath);

        if (!mapInfo.ok) continue;

        const sameSidecar = mapInfo.metadata.sidecar === nodeSidecarFolderName;

        const sameParentId = nodeInfo?.metadata?.parentMap && nodeInfo.metadata.parentMap !== 'none' && mapInfo.metadata.id === nodeInfo.metadata.parentMap;

        if (sameSidecar || sameParentId) {
            return mapPath;
        }
    }

    return null;
}

function cleanupDeletedNodeFromParentMap(parentMapPath, deletedNodeId, deletionTransaction = null, removedRelationshipIds = []) {
    if (!parentMapPath || !deletedNodeId || !fs.existsSync(parentMapPath)) {
        return {
            parentMapPath: null,
            removedRelationshipIds: []
        };
    }

    const mapInfo = ensurePisiFileMetadata(parentMapPath);

    if (!mapInfo.ok || !mapInfo.data.map) {
        return {
            parentMapPath,
            removedRelationshipIds: []
        };
    }

    if (!Array.isArray(mapInfo.data.map.nodes)) {
        mapInfo.data.map.nodes = [];
    }

    mapInfo.data.map.nodes = mapInfo.data.map.nodes.filter((node) => {
        return node.id !== deletedNodeId;
    });

    const removedRelationshipIdSet = new Set(
        (Array.isArray(removedRelationshipIds) ? removedRelationshipIds : []).map((relationshipId) => String(relationshipId || '')).filter(Boolean)
    );

    if (Array.isArray(mapInfo.data.map.relationshipViews) && removedRelationshipIdSet.size) {
        mapInfo.data.map.relationshipViews = mapInfo.data.map.relationshipViews.filter((view) => {
            return !removedRelationshipIdSet.has(String(view?.relationshipId || ''));
        });
    }

    mapInfo.data.pisi.updatedAt = new Date().toISOString();

    if (deletionTransaction) {
        writePisiDeletionMetadata(deletionTransaction, parentMapPath, mapInfo.data);
    } else {
        writePisiDocument(parentMapPath, mapInfo.data);
    }

    return {
        parentMapPath,
        removedRelationshipIds: Array.from(removedRelationshipIdSet)
    };
}

function backupPisiDeletionFile(transaction, filePath) {
    if (!transaction || !filePath || !fs.existsSync(filePath)) {
        return null;
    }

    let backup = transaction.fileBackups.find((entry) => {
        return normalizePathForCompare(entry.originalPath) === normalizePathForCompare(filePath);
    });

    if (backup) return backup;

    const backupPath = path.join(transaction.directoryPath, `file-${transaction.fileBackups.length}.bak`);

    fs.copyFileSync(filePath, backupPath);
    backup = {
        originalPath: filePath,
        backupPath
    };
    transaction.fileBackups.push(backup);
    return backup;
}

function writePisiDeletionMetadata(transaction, filePath, data) {
    if (!transaction) {
        writePisiDocument(filePath, data);
        return;
    }

    backupPisiDeletionFile(transaction, filePath);
    writePisiDocument(filePath, data);
}

function deletePisiCanonicalRelationshipsForNodes(transaction, nodeIds) {
    const relationshipStore = modules['main.relationshipStore'];
    if (!relationshipStore || typeof relationshipStore.deletePisiSemanticRelationshipsForNodes !== 'function') {
        throw new Error('Canonical relationship store yüklenmemiş.');
    }

    const projectFolder = globalThis.activeProjectFolder;
    if (!projectFolder) {
        throw new Error('Aktif proje klasörü yok.');
    }

    const relationshipStorePath = relationshipStore.getPisiRelationshipStorePath(projectFolder);
    backupPisiDeletionFile(transaction, relationshipStorePath);

    const result = relationshipStore.deletePisiSemanticRelationshipsForNodes(projectFolder, nodeIds);
    if (!result?.ok) {
        throw new Error(result?.error || 'Canonical relationship temizliği tamamlanamadı.');
    }

    return result;
}

function createPisiDeletionTransaction(targetPath) {
    const directoryPath = fs.mkdtempSync(path.join(path.dirname(targetPath), '.pisi-delete-'));
    markInternalFileChange(directoryPath);

    return {
        directoryPath,
        stagedPaths: [],
        fileBackups: []
    };
}

function stagePisiDeletionPath(transaction, originalPath) {
    if (!originalPath || !fs.existsSync(originalPath)) {
        return;
    }

    const stagedPath = path.join(transaction.directoryPath, path.basename(originalPath));

    if (fs.existsSync(stagedPath)) {
        throw new Error(`Geçici silme hedefi zaten var: ${stagedPath}`);
    }

    renamePathInternal(originalPath, stagedPath);
    transaction.stagedPaths.push({
        originalPath,
        stagedPath
    });
}

function rollbackPisiDeletionTransaction(transaction) {
    const rollbackErrors = [];

    if (!fs.existsSync(transaction.directoryPath)) {
        return ['Geçici silme klasörü bulunamadığı için otomatik geri alma yapılamadı.'];
    }

    for (const backup of [...transaction.fileBackups].reverse()) {
        if (!fs.existsSync(backup.backupPath)) {
            rollbackErrors.push(`${backup.originalPath} için işlem yedeği bulunamadı.`);
            continue;
        }

        try {
            fs.copyFileSync(backup.backupPath, backup.originalPath);
            fs.unlinkSync(backup.backupPath);
        } catch (error) {
            rollbackErrors.push(`${backup.originalPath} geri yüklenemedi: ${error.message}`);
        }
    }

    for (const staged of [...transaction.stagedPaths].reverse()) {
        if (!fs.existsSync(staged.stagedPath)) {
            if (!fs.existsSync(staged.originalPath)) {
                rollbackErrors.push(`${staged.originalPath} için geçici yedek bulunamadı.`);
            }
            continue;
        }

        try {
            if (fs.existsSync(staged.originalPath)) {
                throw new Error('Orijinal yol yeniden oluşturulmuş.');
            }

            renamePathInternal(staged.stagedPath, staged.originalPath);
        } catch (error) {
            rollbackErrors.push(`${staged.originalPath} geri taşınamadı: ${error.message}`);
        }
    }

    try {
        if (fs.existsSync(transaction.directoryPath) && fs.readdirSync(transaction.directoryPath).length === 0) {
            fs.rmdirSync(transaction.directoryPath);
        }
    } catch (error) {
        rollbackErrors.push(`Geçici silme klasörü temizlenemedi: ${error.message}`);
    }

    return rollbackErrors;
}

async function deletePisiFile(targetPath) {
    let transaction = null;

    try {
        if (!targetPath || !fs.existsSync(targetPath)) {
            return {
                ok: false,
                error: 'Silinecek dosya bulunamadı.'
            };
        }

        const ext = getPisiFileExt(targetPath);

        if (ext !== '.map' && ext !== '.node') {
            return {
                ok: false,
                error: 'Yalnız notlar ve haritalar silinebilir.'
            };
        }

        const info = ensurePisiFileMetadata(targetPath);

        if (!info.ok) {
            return info;
        }

        const dir = path.dirname(targetPath);
        const sidecarPath = info.metadata.sidecar ? path.join(dir, info.metadata.sidecar) : null;

        const deletedNodeId = ext === '.node' ? info.metadata.id : null;
        const parentMapPath = ext === '.node' ? findParentMapPathForNode(targetPath, info) : null;
        const childNodePaths = [];
        const childNodeIds = [];

        if (ext === '.map' && sidecarPath && fs.existsSync(sidecarPath)) {
            const entries = fs.readdirSync(sidecarPath, { withFileTypes: true });
            for (const entry of entries) {
                if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.node')) {
                    continue;
                }

                const childNodePath = path.join(sidecarPath, entry.name);
                childNodePaths.push(childNodePath);

                const childInfo = ensurePisiFileMetadata(childNodePath, {
                    persist: false,
                    ensureSidecar: false
                });
                if (childInfo?.ok && childInfo.metadata?.id) {
                    childNodeIds.push(childInfo.metadata.id);
                }
            }
        }

        transaction = createPisiDeletionTransaction(targetPath);
        stagePisiDeletionPath(transaction, targetPath);
        stagePisiDeletionPath(transaction, sidecarPath);

        const relationshipNodeIds = ext === '.node' ? [deletedNodeId] : childNodeIds;
        const relationshipCleanup = relationshipNodeIds.filter(Boolean).length
            ? deletePisiCanonicalRelationshipsForNodes(transaction, relationshipNodeIds)
            : {
                  removed: 0,
                  removedRelationshipIds: []
              };

        if (ext === '.map') {
            await shell.trashItem(path.resolve(transaction.directoryPath));

            return {
                ok: true,
                type: 'map',
                deletedPath: targetPath,
                deletedMapId: info.metadata.id,
                deletedSidecarPath: sidecarPath,
                childNodePaths,
                childNodeCount: childNodePaths.length,
                removedRelationshipCount: relationshipCleanup.removed || 0,
                removedRelationshipIds: relationshipCleanup.removedRelationshipIds || [],
                movedToTrash: true
            };
        }

        const cleanupResult = cleanupDeletedNodeFromParentMap(parentMapPath, deletedNodeId, transaction, relationshipCleanup.removedRelationshipIds);

        await shell.trashItem(path.resolve(transaction.directoryPath));

        return {
            ok: true,
            type: 'node',
            deletedPath: targetPath,
            deletedNodeId,
            parentMapPath: cleanupResult.parentMapPath,
            removedRelationshipCount: relationshipCleanup.removed || 0,
            removedRelationshipIds: relationshipCleanup.removedRelationshipIds || [],
            movedToTrash: true
        };
    } catch (error) {
        const rollbackErrors = transaction ? rollbackPisiDeletionTransaction(transaction) : [];

        return {
            ok: false,
            error: rollbackErrors.length > 0 ? `${error.message} Geri alma tamamlanamadı: ${rollbackErrors.join(' | ')}` : error.message,
            rolledBack: Boolean(transaction) && rollbackErrors.length === 0
        };
    }
}

function deleteNodeFromMap(nodePath) {
    return deletePisiFile(nodePath);
}

async function deleteProjectPath(targetPath) {
    if (!targetPath || !fs.existsSync(targetPath)) {
        return {
            ok: false,
            error: 'Silinecek yol bulunamadı.'
        };
    }

    await shell.trashItem(path.resolve(targetPath));

    return {
        ok: true,
        deletedPath: targetPath,
        movedToTrash: true
    };
}

function isPisiManagedDiaryFolder(folderPath) {
    if (!folderPath || path.basename(folderPath).toLowerCase() !== 'diary') {
        return false;
    }

    if (fs.existsSync(path.join(folderPath, '.pisi-diary'))) {
        return true;
    }

    try {
        const entries = fs.readdirSync(folderPath, { withFileTypes: true });

        return entries.some((entry) => {
            if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.node')) {
                return false;
            }

            const result = readJsonFileResult(path.join(folderPath, entry.name));
            return Boolean(result.ok && normalizePisiDiaryIsoDate(result.data?.pisi?.diaryDate));
        });
    } catch {
        return false;
    }
}

function safeListFolder(folderPath) {
    try {
        if (!folderPath || !fs.existsSync(folderPath)) {
            return {
                ok: false,
                error: 'Klasör bulunamadı.',
                items: []
            };
        }

        const entries = fs.readdirSync(folderPath, { withFileTypes: true });

        const items = entries
            .filter((entry) => {
                if (isPisiManagedSidecarFolder(entry.name)) return false;

                if (entry.isDirectory() && entry.name.toLowerCase() === '.pisi-history') {
                    return false;
                }

                if (entry.isDirectory() && (entry.name.startsWith('.pisi-delete-') || entry.name.startsWith('.pisi-transaction-'))) {
                    return false;
                }

                const fullPath = path.join(folderPath, entry.name);
                if (entry.isDirectory() && isPisiManagedDiaryFolder(fullPath)) {
                    return false;
                }

                if (entry.isDirectory()) return true;
                return isPisiVisibleFile(entry.name);
            })
            .map((entry) => {
                const fullPath = path.join(folderPath, entry.name);
                let metadata = null;
                let sidecarPath = null;
                let itemError = null;
                let recoveryPath = null;

                if (entry.isFile() && isPisiVisibleFile(entry.name)) {
                    try {
                        const inspected = ensurePisiFileMetadata(fullPath, {
                            persist: false,
                            ensureSidecar: false
                        });

                        if (inspected?.ok) {
                            metadata = inspected.metadata;
                            sidecarPath = inspected.sidecarPath;
                        } else {
                            itemError = inspected?.error || 'Dosya okunamadı.';
                            recoveryPath = inspected?.backupPath || null;
                        }
                    } catch (error) {
                        itemError = error.message;
                    }
                }

                return {
                    name: entry.name,
                    fullPath,
                    type: entry.isDirectory() ? 'folder' : 'file',
                    isDirectory: entry.isDirectory(),
                    isFile: entry.isFile(),
                    metadata,
                    sidecarPath,
                    error: itemError,
                    recoveryPath
                };
            });

        items.sort((a, b) => {
            if (a.type !== b.type) {
                return a.type === 'folder' ? -1 : 1;
            }

            return a.name.localeCompare(b.name, 'tr');
        });

        return {
            ok: true,
            items
        };
    } catch (error) {
        return {
            ok: false,
            error: error.message,
            items: []
        };
    }
}

let activePisiProjectWatcher = null;

function stopProjectWatcher() {
    activePisiProjectWatcher?.close();
    activePisiProjectWatcher = null;
    for (const watcher of projectWatchers.values()) {
        try {
            watcher.close();
        } catch (error) {
            console.warn('[PISI] Watcher kapatılamadı:', error.message);
        }
    }

    projectWatchers.clear();
    clearTimeout(projectWatchTimer);
    projectWatchTimer = null;
    clearTimeout(projectWatcherRescanTimer);
    projectWatcherRescanTimer = null;
    pendingProjectChangedPaths.clear();
}

function notifyProjectChanged(reason = 'changed', changedPath = null) {
    if (!mainWindow || mainWindow.isDestroyed()) return;

    if (changedPath) {
        pendingProjectChangedPaths.add(path.resolve(changedPath));
    }

    clearTimeout(projectWatchTimer);

    projectWatchTimer = setTimeout(() => {
        mainWindow.webContents.send('project:filesystem-changed', {
            reason,
            folderPath: activeProjectFolder,
            changedPaths: Array.from(pendingProjectChangedPaths)
        });
        pendingProjectChangedPaths.clear();
    }, 250);
}

function handlePisiProjectWatchEvent(eventType, changedPath, directoryPath) {
    // Pisi's own writes are marked by path-security; only outside changes reach the renderer.
    const isInternalChange = isPisiInternalWatchEvent(changedPath, directoryPath, {
        isRecentFile: isRecentInternalFileChange,
        hasRecentDirectory: hasRecentInternalDirectoryChange,
        hasRecentFileInside: hasRecentInternalFileChangeInside
    });
    if (!isInternalChange) notifyProjectChanged(eventType || 'filesystem', changedPath);
}

// Pisi's own writes of notes and maps go to the renderer on their own channel, so the
// search index can update just those documents (the watcher above drops them).
const PISI_INTERNAL_WRITE_NOTIFY_MS = 250;
const pendingPisiInternalWrites = new Set();
const pendingPisiInternalDiaryWrites = new Set();
let pisiInternalWriteTimer = null;
let pisiInternalWriteSubscribed = false;

function queuePisiInternalWrites(filePaths) {
    const written = selectPisiWrittenDocumentPaths(activeProjectFolder, filePaths, { isExcludedFolder: isPisiManagedDiaryFolder });
    const diaries = selectPisiWrittenDiaryPaths(activeProjectFolder, filePaths);
    if ((!written.length && !diaries.length) || !mainWindow || mainWindow.isDestroyed()) return;
    written.forEach((filePath) => pendingPisiInternalWrites.add(filePath));
    diaries.forEach((filePath) => pendingPisiInternalDiaryWrites.add(filePath));
    if (pisiInternalWriteTimer) return;
    pisiInternalWriteTimer = setTimeout(() => {
        pisiInternalWriteTimer = null;
        const changedPaths = Array.from(pendingPisiInternalWrites);
        const diaryPaths = Array.from(pendingPisiInternalDiaryWrites);
        pendingPisiInternalWrites.clear();
        pendingPisiInternalDiaryWrites.clear();
        if ((!changedPaths.length && !diaryPaths.length) || !mainWindow || mainWindow.isDestroyed()) return;
        mainWindow.webContents.send('project:internal-files-changed', { folderPath: activeProjectFolder, changedPaths, diaryPaths });
    }, PISI_INTERNAL_WRITE_NOTIFY_MS);
}

function subscribePisiInternalWrites() {
    if (pisiInternalWriteSubscribed) return;
    pisiInternalWriteSubscribed = true;
    onPisiInternalFileChange(queuePisiInternalWrites);
}

/**
 * Starts watching the project: one recursive watcher on macOS and Windows, one
 * per directory on Linux (set up asynchronously; rescans limited to the
 * affected directory). See project-watcher-core.js for why.
 */
async function syncProjectWatchers(folderPath) {
    if (!folderPath || !fs.existsSync(folderPath)) return null;
    subscribePisiInternalWrites();
    activePisiProjectWatcher?.close();
    const watcher = createPisiProjectWatcher({
        root: folderPath,
        watch: (target, options, listener) => fs.watch(target, options, listener),
        readdir: (directory) => fsPromises.readdir(directory, { withFileTypes: true }),
        recursive: shouldUsePisiRecursiveWatch(),
        watchers: projectWatchers,
        onChange: handlePisiProjectWatchEvent,
        onError: (error, directoryPath) => console.warn(`[PISI] Watcher hatası (${directoryPath}):`, error.message)
    });
    activePisiProjectWatcher = watcher;
    const result = await watcher.start();
    return result;
}

const moduleApi = {};
Object.defineProperties(moduleApi, {
    findParentMapPathForNode: {
        enumerable: true,
        get() {
            return findParentMapPathForNode;
        }
    },
    cleanupDeletedNodeFromParentMap: {
        enumerable: true,
        get() {
            return cleanupDeletedNodeFromParentMap;
        }
    },
    writePisiDeletionMetadata: {
        enumerable: true,
        get() {
            return writePisiDeletionMetadata;
        }
    },
    createPisiDeletionTransaction: {
        enumerable: true,
        get() {
            return createPisiDeletionTransaction;
        }
    },
    stagePisiDeletionPath: {
        enumerable: true,
        get() {
            return stagePisiDeletionPath;
        }
    },
    rollbackPisiDeletionTransaction: {
        enumerable: true,
        get() {
            return rollbackPisiDeletionTransaction;
        }
    },
    deletePisiFile: {
        enumerable: true,
        get() {
            return deletePisiFile;
        }
    },
    deleteNodeFromMap: {
        enumerable: true,
        get() {
            return deleteNodeFromMap;
        }
    },
    deleteProjectPath: {
        enumerable: true,
        get() {
            return deleteProjectPath;
        }
    },
    isPisiManagedDiaryFolder: {
        enumerable: true,
        get() {
            return isPisiManagedDiaryFolder;
        }
    },
    safeListFolder: {
        enumerable: true,
        get() {
            return safeListFolder;
        }
    },
    stopProjectWatcher: {
        enumerable: true,
        get() {
            return stopProjectWatcher;
        }
    },
    notifyProjectChanged: {
        enumerable: true,
        get() {
            return notifyProjectChanged;
        }
    },
    syncProjectWatchers: {
        enumerable: true,
        get() {
            return syncProjectWatchers;
        }
    }
});
registerMainModule('main.projectOperations', moduleApi);
