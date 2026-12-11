import * as fs from 'node:fs';
import * as path from 'node:path';
import * as schemaStore from './property-schema-store.js';
import * as shared from './project-integrity-shared.js';

const contract = schemaStore.propertySchemaContract;

function getPropertyEntries(properties = {}) {
    if (!properties || typeof properties !== 'object') return [];
    return Array.isArray(properties) ? properties.map((item, index) => [item?.id || item?.name || String(index), item]) : Object.entries(properties);
}

function issueProperty(context, record, repair = null) {
    shared.issue(context, { domain: 'properties', ...record }, repair);
}

function auditPropertyDefinitionSet(context, schema) {
    const byId = new Map();
    const byName = new Map();
    const definitions = Array.isArray(schema?.definitions) ? schema.definitions : [];
    for (const raw of definitions) {
        const definition = contract.normalizePropertyDefinition(raw);
        if (!definition) {
            issueProperty(
                context,
                {
                    severity: 'error',
                    code: 'property-schema-definition-invalid',
                    entityId: raw?.id,
                    message: 'Proje özellik şemasında geçersiz bir tanım var.'
                },
                {
                    safety: 'review',
                    action: 'repair-property-schema-definition',
                    description: 'Geçersiz tanımın kimliğini, adını ve türünü veriyi kaybetmeden inceleyin.'
                }
            );
            continue;
        }
        if (byId.has(definition.id)) {
            issueProperty(
                context,
                {
                    severity: 'critical',
                    code: 'property-schema-duplicate-id',
                    entityId: definition.id,
                    message: `Aynı özellik kimliğini birden fazla tanım kullanıyor: ${definition.id}`
                },
                {
                    safety: 'manual',
                    action: 'resolve-property-schema-duplicate-id',
                    description: 'Değerlerin hangi tanıma ait olduğunu belirlemeden kimliği değiştirmeyin.'
                }
            );
        } else {
            byId.set(definition.id, definition);
        }
        const nameKey = contract.normalizePropertyNameKey(definition.name);
        if (byName.has(nameKey) && byName.get(nameKey).id !== definition.id) {
            issueProperty(
                context,
                {
                    severity: 'error',
                    code: 'property-schema-duplicate-name',
                    entityId: definition.id,
                    message: `Aynı özellik adı farklı kimliklerle kullanılıyor: ${definition.name}`
                },
                {
                    safety: 'review',
                    action: 'merge-property-schema-names',
                    description: 'Türler ve değerler uyuşuyorsa tanımları tek bir kalıcı kimlikte birleştirin.'
                }
            );
        } else {
            byName.set(nameKey, definition);
        }
    }
    for (const conflict of Array.isArray(schema?.conflicts) ? schema.conflicts : []) {
        issueProperty(
            context,
            {
                severity: 'error',
                code: `property-schema-conflict-${String(conflict?.code || 'conflict')}`,
                path: conflict?.path,
                entityId: conflict?.propertyId || conflict?.ownerId,
                message: `Özellik şemasında çözülmemiş bir çakışma var: ${String(conflict?.code || 'conflict')}`
            },
            {
                safety: 'review',
                action: 'resolve-property-schema-conflict',
                description: 'Çakışan özelliğin kimliğini, türünü ya da değerini proje şemasına göre inceleyip çözün.'
            }
        );
    }
    return { byId, byName, definitions };
}

function auditNodePropertyAgainstSchema(context, doc, indexes) {
    if (doc.type !== 'node' || doc.data?.properties == null) return;
    const properties = doc.data.properties;
    if (!properties || typeof properties !== 'object') return;
    const seen = new Set();
    for (const [rawKey, property] of getPropertyEntries(properties)) {
        if (!property || typeof property !== 'object') continue;
        const rawType = String(property.type || '').toLowerCase();
        const type = contract.normalizePropertyType(rawType);
        const id = contract.normalizeStablePropertyId(property.id || rawKey);
        if (!id) {
            issueProperty(
                context,
                {
                    severity: 'error',
                    code: 'node-property-id-invalid',
                    path: doc.storedPath,
                    entityId: doc.metadata?.id,
                    message: `Nottaki özelliğin kalıcı kimliği yok: ${String(property.name || rawKey)}`
                },
                {
                    safety: 'review',
                    action: 'resolve-node-property-id',
                    description: 'Proje şemasındaki karşılığını doğrulayıp kalıcı kimliği belirleyin; ad benzerliği tek başına yetmez.'
                }
            );
            continue;
        }
        if (seen.has(id)) {
            issueProperty(
                context,
                {
                    severity: 'error',
                    code: 'node-property-duplicate-id',
                    path: doc.storedPath,
                    entityId: id,
                    message: `Aynı özellik kimliği notta birden fazla kez geçiyor: ${id}`
                },
                {
                    safety: 'review',
                    action: 'dedupe-node-property',
                    description: 'Hangi değerin kalacağını incelemeden yinelenen özelliği silmeyin.'
                }
            );
        }
        seen.add(id);

        const definition = indexes.byId.get(id);
        if (!definition) {
            issueProperty(
                context,
                {
                    severity: 'error',
                    code: 'node-property-schema-orphan',
                    path: doc.storedPath,
                    entityId: id,
                    message: `Nottaki özellik kimliği proje şemasında tanımlı değil: ${id}`
                },
                {
                    safety: 'review',
                    action: 'register-or-remap-property-definition',
                    description: 'Özelliği yeni tanım olarak kaydetmeden önce aynı anlamdaki mevcut kimlikleri kontrol edin.'
                }
            );
        } else {
            if (contract.normalizePropertyName(property.name) !== definition.name) {
                issueProperty(
                    context,
                    {
                        severity: 'warning',
                        code: 'node-property-name-drift',
                        path: doc.storedPath,
                        entityId: id,
                        message: `Nottaki özelliğin adı proje şemasındakiyle uyuşmuyor: ${String(property.name || '')} → ${definition.name}`
                    },
                    {
                        safety: 'review',
                        action: 'sync-property-definition-copy',
                        description: 'Kalıcı kimliği değiştirmeden nottaki ad kopyasını proje şemasıyla eşitle.'
                    }
                );
            }
            if (type !== definition.type) {
                issueProperty(
                    context,
                    {
                        severity: 'error',
                        code: 'node-property-type-drift',
                        path: doc.storedPath,
                        entityId: id,
                        message: `Nottaki özelliğin türü proje şemasındakiyle uyuşmuyor: ${rawType || '?'} → ${definition.type}`
                    },
                    {
                        safety: 'review',
                        action: 'resolve-property-type-drift',
                        description: 'Şemadaki türün projedeki bütün değerlerle uyumunu doğrulamadan türü değiştirmeyin.'
                    }
                );
            }
        }

        if (!contract.isSupportedPropertyType(type)) {
            issueProperty(
                context,
                {
                    severity: 'error',
                    code: 'node-property-type-invalid',
                    path: doc.storedPath,
                    entityId: id,
                    message: `Desteklenmeyen özellik türü: ${rawType || '?'}`
                },
                {
                    safety: 'manual',
                    action: 'resolve-invalid-property-type',
                    description: 'Bilinmeyen tür kendiliğinden metne çevrilmez; doğru türü sizin seçmeniz gerekir.'
                }
            );
        }

        const validation = contract.validatePropertyValue(type, property.value);
        if (!validation.ok) {
            issueProperty(
                context,
                {
                    severity: 'error',
                    code: 'node-property-value-invalid',
                    path: doc.storedPath,
                    entityId: id,
                    message: `Özellik değeri ${type} türüyle uyumlu değil: ${String(property.name || id)}`
                },
                {
                    safety: 'review',
                    action: 'repair-property-value',
                    description: 'Değeri değiştirmeden önce ne kastedildiğini ve özelliğin türünü doğrulayın.'
                }
            );
        }
    }
}

function auditTemplateProperties(projectFolder, context, indexes) {
    const templatePath = path.join(projectFolder, '.pisi-templates.json');
    if (!fs.existsSync(templatePath)) return;
    let data;
    try {
        data = JSON.parse(fs.readFileSync(templatePath, 'utf8'));
    } catch {
        return;
    }
    for (const template of Array.isArray(data?.templates) ? data.templates : []) {
        for (const [rawKey, property] of getPropertyEntries(template?.properties)) {
            if (!property || typeof property !== 'object') continue;
            const id = contract.normalizeStablePropertyId(property.id || rawKey);
            const definition = id ? indexes.byId.get(id) : null;
            if (!definition) {
                issueProperty(
                    context,
                    {
                        severity: 'warning',
                        code: 'template-property-schema-orphan',
                        path: '.pisi-templates.json',
                        entityId: id || template.id,
                        message: `Şablondaki özellik proje şemasında tanımlı değil: ${String(property.name || rawKey)}`
                    },
                    {
                        safety: 'review',
                        action: 'register-or-remap-template-property',
                        description: 'Şablondaki özelliği proje şemasındaki bir tanımla eşleştirin ya da yeni tanım olarak kaydedin.'
                    }
                );
                continue;
            }
            if (contract.normalizePropertyName(property.name) !== definition.name || contract.normalizePropertyType(property.type) !== definition.type) {
                issueProperty(
                    context,
                    {
                        severity: 'warning',
                        code: 'template-property-schema-drift',
                        path: '.pisi-templates.json',
                        entityId: id,
                        message: `Şablondaki özellik proje şemasındaki tanımla uyuşmuyor: ${definition.name}`
                    },
                    {
                        safety: 'review',
                        action: 'sync-template-property-schema',
                        description: 'Kalıcı kimliği koruyarak şablondaki ad ve tür kopyasını proje şemasıyla eşitle.'
                    }
                );
            }
        }
    }
}

function auditPisiPropertySchema(projectFolder, context, inventory) {
    const read = schemaStore.readPisiPropertySchema(projectFolder);
    const nodesWithProperties = inventory.docs.filter(
        (doc) => doc.type === 'node' && doc.data?.properties && getPropertyEntries(doc.data.properties).length > 0
    );
    if (!read.ok) {
        issueProperty(
            context,
            {
                severity: 'critical',
                code: read.code || 'property-schema-unreadable',
                path: schemaStore.PISI_PROPERTY_SCHEMA_RELATIVE_PATH,
                message: read.error || 'Proje özellik şeması okunamıyor.'
            },
            {
                safety: 'manual',
                action: 'recover-property-schema',
                description: 'Şema dosyasını yedekten ya da geçmişten geri getirin; notlardaki değerlerden körlemesine yeniden yazmayın.'
            }
        );
        return { definitions: [], exists: read.exists, valid: false };
    }
    if (!read.exists) {
        if (nodesWithProperties.length) {
            issueProperty(
                context,
                {
                    severity: 'critical',
                    code: 'property-schema-authority-missing',
                    path: schemaStore.PISI_PROPERTY_SCHEMA_RELATIVE_PATH,
                    message: 'Notlarda özellik verisi var ama proje özellik şeması yok.'
                },
                {
                    safety: 'review',
                    action: 'recover-property-schema-authority',
                    description:
                        'Şema dosyasını yedekten ya da geçmişten geri getirin veya özellikleri açıkça yeniden tanımlayın; notlardaki veriden kendiliğinden şema üretmeyin.'
                }
            );
        }
        return { definitions: [], exists: false, valid: true };
    }

    const indexes = auditPropertyDefinitionSet(context, read.schema);
    for (const doc of inventory.docs) {
        auditNodePropertyAgainstSchema(context, doc, indexes);
    }
    auditTemplateProperties(projectFolder, context, indexes);
    return {
        definitions: indexes.definitions,
        exists: true,
        valid: true,
        conflicts: Array.isArray(read.schema.conflicts) ? read.schema.conflicts.length : 0
    };
}

export { auditPisiPropertySchema, auditPropertyDefinitionSet, auditNodePropertyAgainstSchema, auditTemplateProperties };
