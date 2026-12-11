import * as fs from 'node:fs';
import * as path from 'node:path';
import { modules } from '../module-registry.js';
import * as shared from './project-integrity-shared.js';
import * as atomicCore from './atomic-mutation-core.js';

const trashStore = modules['main.trashStore'];

function auditTrash(projectFolder, context) {
    const itemsRoot = trashStore.getPisiTrashItemsRoot(projectFolder);
    if (!fs.existsSync(itemsRoot)) return 0;
    let count = 0;
    for (const entry of fs.readdirSync(itemsRoot, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        count += 1;
        const itemPath = path.join(itemsRoot, entry.name);
        const result = trashStore.readPisiTrashManifest(projectFolder, entry.name);
        if (!result.ok) {
            shared.issue(
                context,
                {
                    severity: 'error',
                    code: 'trash-manifest-invalid',
                    domain: 'trash',
                    path: shared.relativePath(projectFolder, itemPath),
                    entityId: entry.name,
                    message: `Çöp Kutusu öğesinin kaydı (manifest) okunamıyor: ${result.error}`
                },
                {
                    safety: 'manual',
                    action: 'inspect-trash-item',
                    description: 'Bir şey silmeden önce öğenin kaydını ve dosyasını elle inceleyin; geçersiz Çöp Kutusu öğesi kendiliğinden temizlenmez.'
                }
            );
            continue;
        }

        const manifest = result.manifest;
        const seenDestinations = new Set();
        for (const item of manifest.entries || []) {
            const originalPath = shared.integrityCore.normalizePisiIntegrityPath(item.originalPath || '');
            const compare = shared.integrityCore.normalizePisiIntegrityComparePath(originalPath);
            if (!originalPath || seenDestinations.has(compare)) {
                shared.issue(
                    context,
                    {
                        severity: 'error',
                        code: 'trash-duplicate-restore-destination',
                        domain: 'trash',
                        path: shared.relativePath(projectFolder, itemPath),
                        entityId: manifest.id,
                        message: `Çöp Kutusu’ndaki geri yükleme hedefi yinelenmiş ya da geçersiz: ${originalPath || '?'}`
                    },
                    {
                        safety: 'manual',
                        action: 'repair-trash-manifest',
                        description: 'Yinelenen geri yükleme hedeflerini öğelerin dosyalarıyla eşleştirerek elle düzeltin.'
                    }
                );
            }
            seenDestinations.add(compare);

            const payloadPath = shared.integrityCore.normalizePisiIntegrityPath(item.payloadPath || '');
            const payload = path.resolve(itemPath, ...payloadPath.split('/'));
            const payloadValid =
                payloadPath.startsWith('payload/') && shared.integrityCore.isPisiIntegrityPathInsideProject(itemPath, payload) && fs.existsSync(payload);
            if (!payloadValid) {
                shared.issue(
                    context,
                    {
                        severity: 'critical',
                        code: 'trash-payload-missing',
                        domain: 'trash',
                        path: shared.relativePath(projectFolder, itemPath),
                        entityId: manifest.id,
                        message: `Çöp Kutusu öğesinin dosyası bulunamadı ya da öğenin klasörü dışını gösteriyor: ${payloadPath || '?'}`
                    },
                    {
                        safety: 'manual',
                        action: 'recover-trash-payload',
                        description: 'Çöp Kutusu öğesini silmeden önce kayıp dosyayı yedekten geri getirin.'
                    }
                );
            }
        }

        for (const [kind, values] of [
            ['node', manifest.nodeIds],
            ['map', manifest.mapIds]
        ]) {
            const seen = new Set();
            for (const id of Array.isArray(values) ? values : []) {
                if (!shared.integrityCore.validPisiIntegrityId(kind, id) || seen.has(id)) {
                    shared.issue(
                        context,
                        {
                            severity: 'error',
                            code: 'trash-identity-invalid',
                            domain: 'trash',
                            path: shared.relativePath(projectFolder, itemPath),
                            entityId: manifest.id,
                            message: `Çöp Kutusu kaydındaki ${kind === 'map' ? 'harita' : 'not'} kimlikleri geçersiz ya da yinelenmiş: ${String(id)}`
                        },
                        {
                            safety: 'manual',
                            action: 'repair-trash-identities',
                            description: 'Kayıttaki kimlik listesini öğenin dosyalarındaki Pisi bilgisiyle karşılaştırın.'
                        }
                    );
                }
                seen.add(id);
            }
        }
    }
    return count;
}

function auditAtomic(projectFolder, context) {
    const mutationRoot = atomicCore.getAtomicMutationRoot(projectFolder);
    if (!fs.existsSync(mutationRoot)) return 0;
    let count = 0;
    for (const entry of fs.readdirSync(mutationRoot, { withFileTypes: true })) {
        if (!entry.isDirectory() || !entry.name.startsWith('mut_')) continue;
        count += 1;
        const directoryPath = path.join(mutationRoot, entry.name);
        let manifest = null;
        try {
            manifest = atomicCore.readAtomicManifest(directoryPath);
        } catch (error) {
            shared.issue(
                context,
                {
                    severity: 'critical',
                    code: 'atomic-manifest-invalid',
                    domain: 'recovery',
                    path: shared.relativePath(projectFolder, directoryPath),
                    entityId: entry.name,
                    message: `Bir yazma işleminin günlüğü (mutation journal) okunamıyor: ${error.message}`
                },
                {
                    safety: 'manual',
                    action: 'inspect-atomic-journal',
                    description: 'Günlüğü ve anlık görüntüleri silmeden önce elle inceleyin; kurtarma güvenli bir karar veremiyor.'
                }
            );
            continue;
        }

        if (manifest.phase === 'committed') {
            shared.issue(
                context,
                {
                    severity: 'warning',
                    code: 'atomic-committed-cleanup-pending',
                    domain: 'recovery',
                    path: shared.relativePath(projectFolder, directoryPath),
                    entityId: manifest.id,
                    message: 'Tamamlanmış bir yazma işleminin günlüğü temizlenmeyi bekliyor.'
                },
                {
                    safety: 'review',
                    action: 'retry-atomic-recovery',
                    description: 'Projeyi yeniden açın: açılıştaki kurtarma adımı temizliği yeniden dener.'
                }
            );
        } else if (manifest.phase === 'rollback-failed') {
            shared.issue(
                context,
                {
                    severity: 'critical',
                    code: 'atomic-rollback-failed',
                    domain: 'recovery',
                    path: shared.relativePath(projectFolder, directoryPath),
                    entityId: manifest.id,
                    message: `Yarım kalan bir yazma işlemi geri alınamadı: ${(manifest.rollbackErrors || []).join(' | ') || 'detay yok'}`
                },
                {
                    safety: 'manual',
                    action: 'inspect-atomic-journal',
                    description: 'Anlık görüntüleri ve günlüğü inceledikten sonra kurtarmayı yeniden çalıştırın.'
                }
            );
        } else {
            shared.issue(
                context,
                {
                    severity: 'error',
                    code: 'atomic-recovery-pending',
                    domain: 'recovery',
                    path: shared.relativePath(projectFolder, directoryPath),
                    entityId: manifest.id,
                    message: `Tamamlanmamış bir yazma işlemi bulundu: ${String(manifest.phase || '?')}`
                },
                {
                    safety: 'review',
                    action: 'retry-atomic-recovery',
                    description: 'Projeyi yeniden açın: açılıştaki kurtarma adımı yarım kalan işlemi tamamlar ya da geri alır.'
                }
            );
        }
    }
    return count;
}

export { auditTrash, auditAtomic };
