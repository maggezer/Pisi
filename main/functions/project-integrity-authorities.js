import * as fs from 'node:fs';
import { modules } from '../module-registry.js';
import * as shared from './project-integrity-shared.js';

const relationshipStore = modules['main.relationshipStore'];
const filesystemCore = modules['main.filesystemCore'];

function auditRelationships(projectFolder, context, inventory) {
    const storePath = relationshipStore.getPisiRelationshipStorePath(projectFolder);
    if (!fs.existsSync(storePath)) return { relationships: [], byId: new Map() };
    const read = shared.readJson(storePath);
    if (!read.ok || !read.data || !Array.isArray(read.data.relationships)) {
        shared.issue(
            context,
            {
                severity: 'critical',
                code: 'relationship-store-invalid',
                domain: 'relationships',
                path: shared.relativePath(projectFolder, storePath),
                message: `İlişki kaydı (.pisi/relationships.json) okunamıyor: ${read.error || 'relationships dizisi yok.'}`
            },
            {
                safety: 'manual',
                action: 'recover-relationship-store',
                description:
                    'relationships.json dosyasını yedekten ya da kurtarma kaynaklarından geri getirin; haritalardaki bağlantı görünümlerini ilişkilerin asıl kaydı saymayın.'
            }
        );
        return { relationships: [], byId: new Map() };
    }

    const relationships = read.data.relationships.filter((item) => item && typeof item === 'object');
    const byId = new Map();
    const semanticKeys = new Map();
    const parentByChild = new Map();

    for (const relationship of relationships) {
        const relationshipId = String(relationship.id || '');
        if (!shared.integrityCore.validPisiIntegrityId('relationship', relationshipId)) {
            shared.issue(
                context,
                {
                    severity: 'error',
                    code: 'relationship-id-invalid',
                    domain: 'relationships',
                    path: '.pisi/relationships.json',
                    entityId: relationshipId,
                    message: `İlişki kimliği geçersiz: ${relationshipId || '?'}`
                },
                {
                    safety: 'manual',
                    action: 'recover-relationship-id',
                    description: 'Haritalardaki bağlantı görünümlerini koparmadan kimliği elle düzeltin.'
                }
            );
        } else if (byId.has(relationshipId)) {
            shared.issue(
                context,
                {
                    severity: 'critical',
                    code: 'relationship-duplicate-id',
                    domain: 'relationships',
                    path: '.pisi/relationships.json',
                    entityId: relationshipId,
                    message: `İlişki kaydında aynı kimlik birden fazla kez geçiyor: ${relationshipId}`
                },
                {
                    safety: 'manual',
                    action: 'resolve-duplicate-relationship-id',
                    description: 'İlişki kimliğini ve haritalardaki bağlantı görünümlerini (relationshipViews) birlikte düzeltin.'
                }
            );
        } else {
            byId.set(relationshipId, relationship);
        }

        for (const endpoint of ['sourceId', 'targetId']) {
            const nodeId = String(relationship[endpoint] || '');
            if (!inventory.nodeById.has(nodeId)) {
                shared.issue(
                    context,
                    {
                        severity: 'error',
                        code: 'relationship-endpoint-missing',
                        domain: 'relationships',
                        path: '.pisi/relationships.json',
                        entityId: relationshipId,
                        message: `İlişkinin ${endpoint === 'sourceId' ? 'kaynak' : 'hedef'} notu bulunamadı: ${nodeId || '?'}`
                    },
                    {
                        safety: 'manual',
                        action: 'repair-relationship-endpoint',
                        description:
                            'Eksik notu Çöp Kutusu’ndan ya da yedekten geri getirin; notun gerçekten gittiğine karar verdiyseniz ilişkiyi ilişki kaydından kaldırın.'
                    }
                );
            }
        }

        const semanticKey = relationshipStore.getPisiRelationshipSemanticKey(relationship);
        if (semanticKey && semanticKeys.has(semanticKey) && semanticKeys.get(semanticKey) !== relationshipId) {
            shared.issue(
                context,
                {
                    severity: 'error',
                    code: 'relationship-semantic-duplicate',
                    domain: 'relationships',
                    path: '.pisi/relationships.json',
                    entityId: relationshipId,
                    message: `Aynı ilişki farklı bir kimlikle yeniden kaydedilmiş: ${semanticKeys.get(semanticKey)}`
                },
                {
                    safety: 'manual',
                    action: 'merge-semantic-duplicates',
                    description: 'Kalacak ilişki kaydını seçin ve haritalardaki bütün bağlantı görünümlerini (relationshipViews) ona bağlayın.'
                }
            );
        } else if (semanticKey) {
            semanticKeys.set(semanticKey, relationshipId);
        }

        if (!filesystemCore.isHierarchyEdge(relationship)) continue;
        const child = String(relationship.targetId || '');
        const parent = String(relationship.sourceId || '');
        if (parentByChild.has(child) && parentByChild.get(child) !== parent) {
            shared.issue(
                context,
                {
                    severity: 'error',
                    code: 'relationship-second-parent',
                    domain: 'relationships',
                    path: '.pisi/relationships.json',
                    entityId: relationshipId,
                    message: `Notun birden fazla üst notu var: ${child}`
                },
                {
                    safety: 'manual',
                    action: 'resolve-second-parent',
                    description: 'Hangi bağlantının hiyerarşi, hangisinin akış olacağına siz karar verin.'
                }
            );
            continue;
        }
        if (filesystemCore.wouldCreatePisiHierarchyCycle(parentByChild, parent, child)) {
            shared.issue(
                context,
                {
                    severity: 'critical',
                    code: 'relationship-hierarchy-cycle',
                    domain: 'relationships',
                    path: '.pisi/relationships.json',
                    entityId: relationshipId,
                    message: `Not hiyerarşisinde döngü var: ${parent} → ${child}`
                },
                {
                    safety: 'manual',
                    action: 'resolve-hierarchy-cycle',
                    description: 'Döngüyü oluşturan bağlantının hiyerarşi ya da akış olduğunu elle düzeltin.'
                }
            );
        }
        parentByChild.set(child, parent);
    }
    return { relationships, byId };
}

export { auditRelationships };
