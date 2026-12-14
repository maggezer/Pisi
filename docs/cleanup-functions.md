# Pisi — Fonksiyon fonksiyon temizlik planı

Durum: §1'in Sil, Sil + test (CL3'ün görev sürüm 1 işlevleri dışında), Üretimde kullan, İncele ve Sadeleştir satırları CL2'de, görev sürüm 1 işlevleri CL3'te uygulandı (14-12-2026). Tarama `main` 52bd925 üzerinde yapıldı (13-12-2026). Genel plan ve fazlar: [`cleanup-plan.md`](cleanup-plan.md).

Bu belge iki manifestteki 1.186 global kaydı, kayıt dışındaki her `export`'u ve üretim kodundan erişilemeyen her üst düzey bildirimi tek tek listeler. Her satırda kanıt ve karar vardır.

## 0. Yöntem

- **Ayrıştırıcıyla (espree) okundu, metin aramasıyla değil.** Yorumlar ve dizeler sayılmadı. Kayıt nesnesindeki satır, kaydın kendisi olduğu için kullanım sayılmadı. Bu üç biçimin hepsi için geçerli: `{ ad }`, `ad: yerel` ve `Object.defineProperties(... { ad: { get() { return ad; } } })`.
- **"Başka dosya kullanıyor":** başka bir üretim dosyası (`main/`, `renderer/`, `shared/`, `preload.js`, `mobile/src`) adı çıplak olarak, `window.ad` biçiminde ya da `modules['…'].ad` üzerinden kullanıyor.
- **Erişilebilirlik:** her dosyada üst düzey bildirimlerin çağrı grafiği kuruldu. Kökler şunlar: modül düzeyinde çalışan kod, başka dosyanın kullandığı kayıt ya da export, yan etkili `const` ilkleri. Kökten erişilemeyen bildirim "üretimde ölü" sayıldı. Yalnız ölü bir fonksiyonun çağırdığı fonksiyonlar da bu yolla yakalandı.
- **Testler ve E2E:** `tests/`, `mobile/tests/`, `scripts/` ve `mobile/e2e/` içinde adın geçtiği her dosya not edildi. E2E scriptleri sayfada `window.ad` ile çağırdığı için onların dokunduğu kayıt global kalmalıdır.
- **Dinamik erişim yok:** `window[ad]` / `globalThis[ad]`, satır içi `onclick` ve `executeJavaScript` aranıp bulunmadı. Bu yüzden ad aramasının sonuçları güvenilirdir.
- Bölüm 1'deki her karar fonksiyonun kodu okunarak elle verildi. Bölüm 2–5'teki kararlar kanıttan çıkar; her satırda kanıt yazılıdır.

## Özet

| Grup                                                  | Sayı | Ne yapılır                                                                                                                                                                                                                                                                                                      |
| ----------------------------------------------------- | ---: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Üretimde erişilemeyen bildirimler                  |  105 | Elle karar: Sil 48, Sil + test 21, Kalsın (E2E kancası) 9, Kalsın (test kancası) 7, Kalsın (test verisi) 3, Silindi 3, Kalsın 3, Üretimde kullan 3, İncele 2, Sadeleştir 1, Kalsın (sürüm aracı) 1, Kalsın (test sürücüsü) 1, Kalsın (test/araç sürücüsü) 1, Kalsın (test yardımcısı) 1, Kalsın (test kâhini) 1 |
| 2. Yalnız kendi dosyasında kullanılan global kayıtlar |  360 | Kayıt ve manifest satırı kalkar, fonksiyon modül içinde kalır                                                                                                                                                                                                                                                   |
| 3. Testlerin ya da E2E'nin kullandığı global kayıtlar |  121 | Kalır: E2E 51, test 70                                                                                                                                                                                                                                                                                          |
| 4. Yalnız kendi dosyasında kullanılan `export`'lar    |  551 | Testsiz 329 tanesinde `export` kalkar; testin import ettiği 222 tanesi kalır                                                                                                                                                                                                                                    |
| 5. Başka modüllerin kullandığı kayıtlar               |  653 | Kalır                                                                                                                                                                                                                                                                                                           |

## 1. Üretimde erişilemeyen bildirimler (elle değerlendirildi)

Kararlar: **Sil**: kod, kaydı, manifest satırı ve `export`'u kalkar. **Sil + test**: ayrıca yalnız bu fonksiyonu sınayan test ya da test bölümü kalkar veya üretimdeki karşılığına çevrilir. **Üretimde kullan**: aynı kural başka yerde elle tekrarlanıyor; tekrar bu fonksiyonla değiştirilir. **Karar**: kullanıcının seçimi gerekiyor. **Silindi**: bu belgeden sonra kaldırıldı. **İncele**: silmeden önce bir karşılaştırma yapılmalı. **Kalsın (…)**: test ya da E2E kancası, sürüm aracı ya da test verisi.

CL2 taraması yeniden çalıştırılınca iki işlev daha erişilemez çıktı ve silindi: `renamePisiSheetField` (`pisi-editor-sheet-database.mjs`; tek çağıranı silinen `setPisiSheetColumnLabel`'dı) ve `getPisiPostponePreset` (`shared/date-parser.mjs`; tek kullanıcısı CL1'de silinen masaüstü sarmalayıcısıydı, testiyle birlikte).

### `main/functions/electron-ipc.js`

| Ad                  | Satır         | Kim dokunuyor | Karar             | Gerekçe                                                                                |
| ------------------- | ------------- | ------------- | ----------------- | -------------------------------------------------------------------------------------- |
| `lockProjectFolder` | 421 (3 satır) | —             | **Silindi (CL2)** | `tryLockProjectFolder` doğrudan kullanılıyor; bu 3 satırlık sarmalayıcıyı çağıran yok. |

### `main/functions/filesystem-core.js`

| Ad                                  | Satır          | Kim dokunuyor                     | Karar                    | Gerekçe                                                                                                                   |
| ----------------------------------- | -------------- | --------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `enforceSingleParentForTargetInMap` | 99 (27 satır)  | —                                 | **Silindi (CL2)**        | Eski `map.edges` tek-ebeveyn kuralı. İlişkiler artık `.pisi/relationships.json`'da, `map.edges` sözleşme dışı.            |
| `normalizePisiMapEdges`             | 152 (47 satır) | data-integrity.test.js[kaynak/vm] | **Silindi + test (CL2)** | Eski `map.edges` normalleştirmesi (sözleşme dışı). `data-integrity.test.js` bunu vm'de çağıran bölümüyle birlikte kalkar. |

### `main/functions/map-store.js`

| Ad                    | Satır          | Kim dokunuyor | Karar             | Gerekçe                                                             |
| --------------------- | -------------- | ------------- | ----------------- | ------------------------------------------------------------------- |
| `getAllNodeDocsInMap` | 625 (43 satır) | —             | **Silindi (CL2)** | Haritanın yan klasöründeki notları sayan eski okuyucu; çağıran yok. |

### `main/functions/project-integrity-core.js`

| Ad                       | Satır          | Kim dokunuyor                          | Karar                    | Gerekçe                                                                                  |
| ------------------------ | -------------- | -------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------- |
| `collectDuplicateValues` | 142 (19 satır) | project-integrity-core.test.js[import] | **Silindi + test (CL2)** | Integrity denetimleri bunu kullanmıyor; yalnız `project-integrity-core.test.js` sınıyor. |

### `main/functions/project-integrity-documents.js`

| Ad                      | Satır          | Kim dokunuyor | Karar             | Gerekçe                                                                                          |
| ----------------------- | -------------- | ------------- | ----------------- | ------------------------------------------------------------------------------------------------ |
| `auditDocumentsAndMaps` | 562 (11 satır) | —             | **Silindi (CL2)** | `project-integrity.js` alt denetimleri tek tek çağırıyor; bu birleşik sarmalayıcı kullanılmıyor. |

### `main/functions/project-merge.js`

| Ad                             | Satır        | Kim dokunuyor                          | Karar                     | Gerekçe                                                  |
| ------------------------------ | ------------ | -------------------------------------- | ------------------------- | -------------------------------------------------------- |
| `setPisiProjectMergeFaultHook` | 41 (3 satır) | project-merge-service.test.mjs[import] | **Kalsın (test kancası)** | BV1 hata enjeksiyonu (`project-merge-service.test.mjs`). |

### `main/functions/project-read-client.js`

| Ad                       | Satır         | Kim dokunuyor                            | Karar                     | Gerekçe                                                             |
| ------------------------ | ------------- | ---------------------------------------- | ------------------------- | ------------------------------------------------------------------- |
| `isPisiReadWorkerActive` | 118 (3 satır) | project-read-equivalence.test.js[import] | **Kalsın (test kancası)** | `project-read-equivalence.test.js` worker'ın açıldığını denetliyor. |

### `main/functions/property-schema-core.js`

| Ad                       | Satır        | Kim dokunuyor                        | Karar                    | Gerekçe                                                      |
| ------------------------ | ------------ | ------------------------------------ | ------------------------ | ------------------------------------------------------------ |
| `isEditablePropertyType` | 40 (3 satır) | property-schema-core.test.js[import] | **Silindi + test (CL2)** | Üretimde çağıran yok; yalnız `property-schema-core.test.js`. |

### `main/functions/property-schema-store.js`

| Ad                                      | Satır          | Kim dokunuyor                       | Karar             | Gerekçe                                                                                                    |
| --------------------------------------- | -------------- | ----------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------- |
| `registerPisiSystemPropertyDefinitions` | 209 (20 satır) | —                                   | **Silindi (CL2)** | Çağıran yok, testi de yok.                                                                                 |
| `collectPropertyUses`                   | 245 (11 satır) | rewritePropertyDefinitionUses (ölü) | **Silindi (CL2)** | Yalnız silinecek `rewritePropertyDefinitionUses` çağırıyor.                                                |
| `rewritePropertyDefinitionUses`         | 257 (55 satır) | savePisiNodePropertiesStable (ölü)  | **Silindi (CL2)** | Yalnız silinecek `savePisiNodePropertiesStable` çağırıyor.                                                 |
| `resolveSubmittedProperty`              | 313 (52 satır) | savePisiNodePropertiesStable (ölü)  | **Silindi (CL2)** | Yalnız silinecek `savePisiNodePropertiesStable` çağırıyor.                                                 |
| `savePisiNodePropertiesStable`          | 366 (71 satır) | —                                   | **Silindi (CL2)** | Yerini `property-schema-mutations.js` `savePisiNodePropertiesBySchema` aldı. Zincirle birlikte ~190 satır. |

### `main/functions/storage-project-fs-bridge.js`

| Ad                | Satır         | Kim dokunuyor | Karar                    | Gerekçe                                                                          |
| ----------------- | ------------- | ------------- | ------------------------ | -------------------------------------------------------------------------------- |
| `installedBridge` | 246 (1 satır) | —             | **Sadeleştirildi (CL2)** | Değişken hiç okunmuyor; kurulum çağrısı kalır, `const installedBridge =` kalkar. |

### `main/functions/storage.js`

| Ad                             | Satır         | Kim dokunuyor                                                                  | Karar                     | Gerekçe                                                |
| ------------------------------ | ------------- | ------------------------------------------------------------------------------ | ------------------------- | ------------------------------------------------------ |
| `clearPisiProjectStorageCache` | 203 (9 satır) | storage-abstraction.test.js[import], storage-project-fs-bridge.test.js[import] | **Kalsın (test kancası)** | Depolama testleri önbelleği sıfırlamak için çağırıyor. |

### `main/functions/sync-client-pairing.js`

| Ad                      | Satır          | Kim dokunuyor | Karar             | Gerekçe                                                     |
| ----------------------- | -------------- | ------------- | ----------------- | ----------------------------------------------------------- |
| `openPisiSyncSpaceName` | 194 (11 satır) | —             | **Silindi (CL2)** | Alan adını açan yardımcı; masaüstü de mobil de kullanmıyor. |

### `main/functions/task-repair.js`

| Ad                         | Satır         | Kim dokunuyor | Karar             | Gerekçe                                                                                              |
| -------------------------- | ------------- | ------------- | ----------------- | ---------------------------------------------------------------------------------------------------- |
| `PISI_TASK_REPAIR_ACTIONS` | 17 (10 satır) | —             | **Silindi (CL2)** | `isPisiTaskRepairAction` `PISI_TASK_REPAIRS` nesnesine bakıyor; bu liste onun elle yazılmış kopyası. |

### `main/functions/task-service.js`

| Ad                            | Satır         | Kim dokunuyor                                                                                                                                                                                                                                                                                                                                                      | Karar                     | Gerekçe                                                                     |
| ----------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------- | --------------------------------------------------------------------------- |
| `setPisiTaskServiceClock`     | 62 (3 satır)  | electron-mobile-fixture-e2e.mjs[E2E], electron-tasks-editor-e2e.mjs[E2E], electron-tasks-missed-e2e.mjs[E2E], sync-e2e-matrix.mjs[E2E], mobile-desktop-compat.test.mjs[import], shared-desktop-wrappers.test.mjs[import], task-links-service.test.mjs[import], task-repair.test.mjs[import], task-service-surfaces.test.mjs[import], task-service.test.mjs[import] | **Kalsın (test kancası)** | Birim testleri ve E2E'ler saati sabitliyor.                                 |
| `setPisiTaskServiceFaultHook` | 67 (3 satır)  | task-links-service.test.mjs[import], task-service.test.mjs[import]                                                                                                                                                                                                                                                                                                 | **Kalsın (test kancası)** | Atomik mutation hata enjeksiyonu.                                           |
| `onPisiTasksChanged`          | 299 (5 satır) | task-links-service.test.mjs[import], task-service-events.test.mjs[import]                                                                                                                                                                                                                                                                                          | **Kalsın (test kancası)** | Olay testleri dinliyor; üretim `pisi:tasks-changed` IPC olayını kullanıyor. |
| `setPisiTaskActiveDayStore`   | 632 (3 satır) | sync-e2e-matrix.mjs[E2E], mobile-desktop-compat.test.mjs[import], task-service.test.mjs[import]                                                                                                                                                                                                                                                                    | **Kalsın (test kancası)** | Mobil uyumluluk ve senkron matrisi aktif günü veriyor.                      |

### `main/functions/update-signature-core.js`

| Ad                       | Satır        | Kim dokunuyor                                                                                                   | Karar                    | Gerekçe                                                        |
| ------------------------ | ------------ | --------------------------------------------------------------------------------------------------------------- | ------------------------ | -------------------------------------------------------------- |
| `signPisiUpdateManifest` | 44 (6 satır) | sign-update-manifest.mjs[E2E], auto-update-signed-feed.test.mjs[import], update-signature-core.test.mjs[import] | **Kalsın (sürüm aracı)** | `scripts/sign-update-manifest.mjs` sürüm akışında imza atıyor. |

### `mobile/src/data/drivers/memory-driver.mjs`

| Ad                   | Satır         | Kim dokunuyor                                                                                                                                      | Karar                      | Gerekçe                                                     |
| -------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ----------------------------------------------------------- |
| `createMemoryDriver` | 7 (118 satır) | data-drivers.test.mjs[import], data-helpers.mjs[import], data-writer.test.mjs[import], sync-devices.mjs[import], note-attachments.test.mjs[import] | **Kalsın (test sürücüsü)** | Mobil plan bellek sürücüsünü test ve debug için tanımlıyor. |

### `mobile/src/data/drivers/node-fs-driver.mjs`

| Ad                   | Satır         | Kim dokunuyor                                                                                                                                                                                                                                                                                                                 | Karar                           | Gerekçe                                                                |
| -------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------------- |
| `createNodeFsDriver` | 10 (62 satır) | data-drivers.test.mjs[import], electron-project-merge-e2e.mjs[E2E], merge-source.mjs[E2E], sync-smoke.mjs[E2E], mobile-desktop-compat.test.mjs[import], project-fixture-generator.test.mjs[import], project-merge-harness.mjs[import], sync-initial-transfer.test.mjs[import], sync-server-contract-transfer.test.mjs[import] | **Kalsın (test/araç sürücüsü)** | Uyumluluk testi, proje birleştirme kaynağı ve `sync-smoke` kullanıyor. |

### `mobile/src/data/map-model.mjs`

| Ad                   | Satır        | Kim dokunuyor | Karar             | Gerekçe                                                                                |
| -------------------- | ------------ | ------------- | ----------------- | -------------------------------------------------------------------------------------- |
| `normalizeMapCamera` | 66 (7 satır) | —             | **Silindi (CL2)** | Haritanın kamerası `screens/maps/map-camera.mjs`'te; bu normalleştiriciyi çağıran yok. |

### `mobile/src/data/note-inline.mjs`

| Ad             | Satır         | Kim dokunuyor                | Karar                    | Gerekçe                                  |
| -------------- | ------------- | ---------------------------- | ------------------------ | ---------------------------------------- |
| `inlineToText` | 124 (3 satır) | data-blocks.test.mjs[import] | **Silindi + test (CL2)** | Yalnız `data-blocks.test.mjs` çağırıyor. |

### `mobile/src/screens/settings/reminders-section.mjs`

| Ad                       | Satır        | Kim dokunuyor | Karar             | Gerekçe                                               |
| ------------------------ | ------------ | ------------- | ----------------- | ----------------------------------------------------- |
| `PISI_REMINDER_OVERLAYS` | 11 (1 satır) | —             | **Silindi (CL2)** | Overlay kimlikleri yönlendiricide; bu dizi okunmuyor. |

### `mobile/src/ui/contrast.mjs`

| Ad                | Satır         | Kim dokunuyor             | Karar                    | Gerekçe                                                                        |
| ----------------- | ------------- | ------------------------- | ------------------------ | ------------------------------------------------------------------------------ |
| `readColorTokens` | 42 (10 satır) | contrast.test.mjs[import] | **Kalsın (test verisi)** | Kontrast testi (`contrast.test.mjs`) renk token'larını okumak için kullanıyor. |

### `mobile/src/ui/token-pairs.mjs`

| Ad                   | Satır       | Kim dokunuyor             | Karar                    | Gerekçe                                                                             |
| -------------------- | ----------- | ------------------------- | ------------------------ | ----------------------------------------------------------------------------------- |
| `PISI_TEXT_CONTRAST` | 6 (1 satır) | contrast.test.mjs[import] | **Kalsın (test verisi)** | CLAUDE.md: renk çiftleri `token-pairs.mjs`'te tutulur ve kontrast testiyle sınanır. |
| `PISI_UI_CONTRAST`   | 7 (1 satır) | contrast.test.mjs[import] | **Kalsın (test verisi)** | Aynı gerekçe.                                                                       |

### `renderer/editor/pisi-block-editor.mjs`

| Ad                       | Satır          | Kim dokunuyor                                                                                                         | Karar       | Gerekçe                                                                                            |
| ------------------------ | -------------- | --------------------------------------------------------------------------------------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------- |
| `duplicatePisiBlock`     | 465 (49 satır) | electron-tasks-editor-e2e.mjs[E2E], block-duplication-integrity.test.js[import], editor-word-behavior.test.js[import] | **Silindi** | Kullanıcı kararı (13-12-2026): arayüzde girişi yoktu; fonksiyon, testleri ve E2E adımı kaldırıldı. |
| `deletePisiBlock`        | 514 (8 satır)  | electron-editor-history-e2e.mjs[E2E], editor-word-behavior.test.js[import]                                            | **Silindi** | Kullanıcı kararı (13-12-2026): arayüzde girişi yoktu; fonksiyon, testleri ve E2E adımı kaldırıldı. |
| `copyPisiBlockReference` | 522 (14 satır) | editor-word-behavior.test.js[import]                                                                                  | **Silindi** | Kullanıcı kararı (13-12-2026): arayüzde girişi yoktu; fonksiyon, testleri ve E2E adımı kaldırıldı. |

### `renderer/editor/pisi-editor-image-policy.mjs`

| Ad                     | Satır         | Kim dokunuyor | Karar             | Gerekçe                                      |
| ---------------------- | ------------- | ------------- | ----------------- | -------------------------------------------- |
| `formatPisiImageBytes` | 121 (6 satır) | —             | **Silindi (CL2)** | Görsel boyutunu yazan yardımcı; çağıran yok. |

### `renderer/editor/pisi-editor-paint.mjs`

| Ad                              | Satır          | Kim dokunuyor | Karar             | Gerekçe                                                                                                                         |
| ------------------------------- | -------------- | ------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `buildPisiRichToolbarControls`  | 47 (52 satır)  | —             | **Silindi (CL2)** | Eski sekmeli Word/Paint/Excel araç çubuğu. Yerini `pisi-editor-unified-toolbar.mjs` aldı. Ona bağlı `pisi-word-*` CSS'i CL5'te. |
| `buildPisiPaintToolbarControls` | 100 (19 satır) | —             | **Silindi (CL2)** | Eski sekmeli araç çubuğunun Paint sekmesi.                                                                                      |
| `buildPisiExcelToolbarControls` | 120 (53 satır) | —             | **Silindi (CL2)** | Eski sekmeli araç çubuğunun Excel sekmesi (`pisi-excel-toolbar-controls` CSS'i de ölü).                                         |
| `switchPisiToolbarTab`          | 182 (11 satır) | —             | **Silindi (CL2)** | Eski araç çubuğu sekmeleri arasında geçiş.                                                                                      |
| `insertHtmlIntoPisiEditor`      | 313 (13 satır) | —             | **Silindi (CL2)** | `execCommand('insertHTML')` sarmalayıcısı; çağıran yok.                                                                         |

### `renderer/editor/pisi-editor-sheet-database-dom.mjs`

| Ad                           | Satır         | Kim dokunuyor | Karar             | Gerekçe                                |
| ---------------------------- | ------------- | ------------- | ----------------- | -------------------------------------- |
| `capturePisiSheetCellFormat` | 10 (13 satır) | —             | **Silindi (CL2)** | Sheet hücre biçimi okuma; çağıran yok. |

### `renderer/editor/pisi-editor-sheet-database.mjs`

| Ad                       | Satır          | Kim dokunuyor | Karar             | Gerekçe                                              |
| ------------------------ | -------------- | ------------- | ----------------- | ---------------------------------------------------- |
| `setPisiSheetCellFormat` | 409 (18 satır) | —             | **Silindi (CL2)** | Sheet hücre biçimi yazma; çağıran yok, testi de yok. |
| `clearPisiSheetCell`     | 449 (21 satır) | —             | **Silindi (CL2)** | Tek hücre temizleme; çağıran yok, testi de yok.      |

### `renderer/editor/pisi-editor-sheet-formula-reference.mjs`

| Ad                                   | Satır         | Kim dokunuyor | Karar             | Gerekçe                                                    |
| ------------------------------------ | ------------- | ------------- | ----------------- | ---------------------------------------------------------- |
| `isPisiSheetFormulaReferencePicking` | 388 (3 satır) | —             | **Silindi (CL2)** | Formül başvurusu seçme durumunu soran getter; çağıran yok. |

### `renderer/editor/pisi-editor-sheet-header-selection.mjs`

| Ad                            | Satır       | Kim dokunuyor                                                  | Karar                    | Gerekçe                             |
| ----------------------------- | ----------- | -------------------------------------------------------------- | ------------------------ | ----------------------------------- |
| `getPisiSheetHeaderSelection` | 4 (3 satır) | electron-smoke-e2e.mjs[E2E], sheet-overhaul.test.js[kaynak/vm] | **Kalsın (E2E kancası)** | `electron-smoke-e2e` seçimi okuyor. |

### `renderer/editor/pisi-editor-sheet-selection-state.mjs`

| Ad                                      | Satır          | Kim dokunuyor                     | Karar                    | Gerekçe                                            |
| --------------------------------------- | -------------- | --------------------------------- | ------------------------ | -------------------------------------------------- |
| `getPisiSelectedSheetPointsForDatabase` | 164 (23 satır) | sheet-overhaul.test.js[kaynak/vm] | **Silindi + test (CL2)** | Yalnız `sheet-overhaul.test.js` (kaynak/vm testi). |

### `renderer/editor/pisi-editor-sheet-selection.mjs`

| Ad                           | Satır         | Kim dokunuyor                                                  | Karar                    | Gerekçe                                     |
| ---------------------------- | ------------- | -------------------------------------------------------------- | ------------------------ | ------------------------------------------- |
| `getPisiSheetSelectionState` | 20 (5 satır)  | electron-smoke-e2e.mjs[E2E], sheet-overhaul.test.js[kaynak/vm] | **Kalsın (E2E kancası)** | `electron-smoke-e2e` seçim durumunu okuyor. |
| `getPisiSelectedSheetCells`  | 81 (7 satır)  | —                                                              | **Silindi (CL2)**        | Çağıran yok.                                |
| `focusPisiSheetCell`         | 281 (9 satır) | —                                                              | **Silindi (CL2)**        | Çağıran yok.                                |

### `renderer/editor/pisi-editor-sheet-structure.mjs`

| Ad                        | Satır        | Kim dokunuyor | Karar             | Gerekçe                    |
| ------------------------- | ------------ | ------------- | ----------------- | -------------------------- |
| `setPisiSheetColumnLabel` | 5 (12 satır) | —             | **Silindi (CL2)** | Çağıran yok, testi de yok. |

### `renderer/editor/pisi-editor-sheet-view-state.mjs`

| Ad                           | Satır         | Kim dokunuyor                                                  | Karar                    | Gerekçe                                                                                                   |
| ---------------------------- | ------------- | -------------------------------------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------- |
| `createPisiSheetViewId`      | 4 (5 satır)   | clonePisiSheetTableView (ölü)                                  | **Kalsın**               | `clonePisiSheetTableView` kullanıyor.                                                                     |
| `clonePisiSheetTableView`    | 10 (31 satır) | electron-smoke-e2e.mjs[E2E], sheet-overhaul.test.js[kaynak/vm] | **Kalsın (E2E kancası)** | `electron-smoke-e2e` görünüm kurmak için çağırıyor. E2E arayüz yoluna çevrilirse silinebilir.             |
| `setPisiSheetActiveView`     | 42 (12 satır) | activatePisiSheetView (ölü), sheet-overhaul.test.js[kaynak/vm] | **Kalsın**               | `activatePisiSheetView` kullanıyor.                                                                       |
| `refreshPisiSheetActiveView` | 55 (3 satır)  | activatePisiSheetView (ölü)                                    | **Kalsın**               | `activatePisiSheetView` kullanıyor.                                                                       |
| `activatePisiSheetView`      | 59 (8 satır)  | electron-smoke-e2e.mjs[E2E]                                    | **Kalsın (E2E kancası)** | `electron-smoke-e2e` görünüm değiştirmek için çağırıyor. E2E arayüz yoluna çevrilirse zincir silinebilir. |

### `renderer/editor/pisi-editor-sheet-virtual-scroll.mjs`

| Ad                            | Satır          | Kim dokunuyor | Karar             | Gerekçe                                            |
| ----------------------------- | -------------- | ------------- | ----------------- | -------------------------------------------------- |
| `resetPisiSheetVirtualScroll` | 303 (13 satır) | —             | **Silindi (CL2)** | Sanal kaydırmayı sıfırlayan yardımcı; çağıran yok. |

### `renderer/editor/pisi-editor-sheet.mjs`

| Ad                                 | Satır          | Kim dokunuyor              | Karar                    | Gerekçe                                                                                                                                      |
| ---------------------------------- | -------------- | -------------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `evaluatePisiSheetFormula`         | 269 (4 satır)  | formula.test.js[kaynak/vm] | **Silindi + test (CL2)** | Üretim `evaluatePisiSheetFormulaResult` kullanıyor; `formula.test.js` bu eski NaN döndüren sürümü sınıyor. Test `*Result` sürümüne çevrilir. |
| `evaluatePisiArithmeticExpression` | 274 (4 satır)  | formula.test.js[kaynak/vm] | **Silindi + test (CL2)** | Aynı durum (`evaluatePisiFormulaExpression` kullanılıyor).                                                                                   |
| `getPisiSheetCellNumericValue`     | 287 (5 satır)  | formula.test.js[kaynak/vm] | **Silindi + test (CL2)** | Aynı durum (`getPisiSheetCellValue` kullanılıyor).                                                                                           |
| `getPisiSheetRangeValues`          | 431 (12 satır) | formula.test.js[kaynak/vm] | **Silindi + test (CL2)** | Aynı durum (`getPisiSheetRangeCellValues` kullanılıyor).                                                                                     |

### `renderer/editor/pisi-editor-unified-toolbar.mjs`

| Ad                      | Satır       | Kim dokunuyor | Karar             | Gerekçe                                                                    |
| ----------------------- | ----------- | ------------- | ----------------- | -------------------------------------------------------------------------- |
| `PISI_FONT_SIZE_LABELS` | 4 (9 satır) | —             | **Silindi (CL2)** | `execCommand fontSize` 1–7 düzeyinin etiketleri; kaydı dışında okuyan yok. |

### `renderer/map/pisi-map-interactions.mjs`

| Ad                             | Satır         | Kim dokunuyor                      | Karar             | Gerekçe                                                 |
| ------------------------------ | ------------- | ---------------------------------- | ----------------- | ------------------------------------------------------- |
| `targetAlreadyHasUpHub`        | 75 (11 satır) | enforceSingleParentForTarget (ölü) | **Silindi (CL2)** | Eski harita tek-ebeveyn kuralı (renderer).              |
| `enforceSingleParentForTarget` | 87 (13 satır) | —                                  | **Silindi (CL2)** | Eski harita tek-ebeveyn kuralı (renderer); çağıran yok. |

### `renderer/map/pisi-map-operational-core.mjs`

| Ad                             | Satır        | Kim dokunuyor | Karar             | Gerekçe      |
| ------------------------------ | ------------ | ------------- | ----------------- | ------------ |
| `normalizePisiOperationalPath` | 12 (4 satır) | —             | **Silindi (CL2)** | Çağıran yok. |

### `renderer/map/pisi-map-viewport.mjs`

| Ad                        | Satır         | Kim dokunuyor | Karar             | Gerekçe                    |
| ------------------------- | ------------- | ------------- | ----------------- | -------------------------- |
| `getPisiMapViewportStats` | 280 (3 satır) | —             | **Silindi (CL2)** | Çağıran yok, testi de yok. |

### `renderer/search/pisi-search-history.mjs`

| Ad                            | Satır         | Kim dokunuyor | Karar             | Gerekçe                                         |
| ----------------------------- | ------------- | ------------- | ----------------- | ----------------------------------------------- |
| `PISI_SEARCH_HISTORY_VERSION` | 3 (1 satır)   | —             | **Silindi (CL2)** | Okunmuyor (anahtar önekinde `v1` zaten yazılı). |
| `clearPisiSearchHistory`      | 90 (11 satır) | —             | **Silindi (CL2)** | Arayüzde "geçmişi temizle" yok; çağıran yok.    |

### `renderer/search/pisi-search-index.mjs`

| Ad                               | Satır         | Kim dokunuyor                                      | Karar                    | Gerekçe                                                                   |
| -------------------------------- | ------------- | -------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------- |
| `refreshPisiSearchIndex`         | 662 (4 satır) | —                                                  | **Silindi (CL2)**        | Çağıran yok, testi de yok.                                                |
| `applyPisiSearchFilesystemDelta` | 685 (3 satır) | search-document-delta-architecture.test.js[import] | **Silindi + test (CL2)** | Denetleyici doğrudan çağrılıyor; sarmalayıcıyı yalnız regex testi arıyor. |
| `getPisiSearchCacheStats`        | 734 (9 satır) | electron-search-new-note-e2e.mjs[E2E]              | **Kalsın (E2E kancası)** | `electron-search-new-note-e2e` önbelleği ölçüyor.                         |

### `renderer/shell/pisi-notifications.mjs`

| Ad                       | Satır         | Kim dokunuyor                         | Karar                    | Gerekçe                                                 |
| ------------------------ | ------------- | ------------------------------------- | ------------------------ | ------------------------------------------------------- |
| `clearPisiNotifications` | 185 (3 satır) | electron-dialog-layering-e2e.mjs[E2E] | **Kalsın (E2E kancası)** | `electron-dialog-layering-e2e` bildirimleri temizliyor. |

### `renderer/shell/pisi-pet-corner-core.mjs`

| Ad                     | Satır       | Kim dokunuyor                    | Karar                    | Gerekçe                                                                                           |
| ---------------------- | ----------- | -------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------- |
| `PISI_PET_CORNER_SIZE` | 8 (1 satır) | pet-corner-core.test.mjs[import] | **Silindi + test (CL2)** | Boyut CSS'te (`--pisi-pet-corner-size: 168px`); JS sabiti okunmuyor, yalnız test karşılaştırıyor. |

### `renderer/shell/pisi-pet-corner.mjs`

| Ad                      | Satır         | Kim dokunuyor                    | Karar                    | Gerekçe                                  |
| ----------------------- | ------------- | -------------------------------- | ------------------------ | ---------------------------------------- |
| `getPisiPetCornerState` | 262 (3 satır) | electron-pet-corner-e2e.mjs[E2E] | **Kalsın (E2E kancası)** | `electron-pet-corner-e2e` durumu okuyor. |

### `renderer/tags/pisi-tag-index.mjs`

| Ad                             | Satır         | Kim dokunuyor                     | Karar                    | Gerekçe                                                       |
| ------------------------------ | ------------- | --------------------------------- | ------------------------ | ------------------------------------------------------------- |
| `isPisiTagsPanelRefreshIdle`   | 95 (3 satır)  | electron-tasks-scale-e2e.mjs[E2E] | **Kalsın (E2E kancası)** | `electron-tasks-scale-e2e` panelin durulmasını bekliyor.      |
| `getPisiTagDocumentCacheStats` | 221 (3 satır) | —                                 | **Silindi (CL2)**        | Çağıran yok.                                                  |
| `extractPisiTagBlocksFromHtml` | 383 (3 satır) | —                                 | **Silindi (CL2)**        | `extractPisiTagBlocksFromHtmlDetailed` doğrudan kullanılıyor. |

### `renderer/tasks/pisi-task-edit-core.mjs`

| Ad                         | Satır        | Kim dokunuyor                   | Karar                | Gerekçe                                                                                                                               |
| -------------------------- | ------------ | ------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `isPisiTaskShortcutMarker` | 44 (7 satır) | task-edit-core.test.mjs[import] | **Kullanıldı (CL2)** | `pisi-block-editor.mjs` `applyPisiMarkdownBlockShortcut` aynı düzenli ifadeyi elle tekrarlıyor; orada bu sınanmış fonksiyon çağrılır. |

### `renderer/tasks/pisi-task-panel.mjs`

| Ad                        | Satır         | Kim dokunuyor                                                        | Karar                    | Gerekçe                              |
| ------------------------- | ------------- | -------------------------------------------------------------------- | ------------------------ | ------------------------------------ |
| `getPisiTaskPanelSurface` | 528 (3 satır) | electron-tasks-panel-e2e.mjs[E2E], electron-tasks-scale-e2e.mjs[E2E] | **Kalsın (E2E kancası)** | Görev paneli E2E'leri yüzeyi okuyor. |

### `renderer/tasks/pisi-task-popover.mjs`

| Ad                      | Satır         | Kim dokunuyor | Karar             | Gerekçe      |
| ----------------------- | ------------- | ------------- | ----------------- | ------------ |
| `isPisiTaskPopoverOpen` | 205 (3 satır) | —             | **Silindi (CL2)** | Çağıran yok. |

### `renderer/tree/pisi-tree-dom.mjs`

| Ad                        | Satır         | Kim dokunuyor | Karar             | Gerekçe                                                                                            |
| ------------------------- | ------------- | ------------- | ----------------- | -------------------------------------------------------------------------------------------------- |
| `moveTreeNodeUnderParent` | 87 (21 satır) | —             | **Silindi (CL2)** | `pisi-tree-dom.mjs` tanımlıyor, `pisi-tree-view.mjs` yalnız kaydediyor; çağıran yok, testi de yok. |

### `shared/ids.mjs`

| Ad                              | Satır         | Kim dokunuyor                                             | Karar                    | Gerekçe                                                                                                 |
| ------------------------------- | ------------- | --------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------- |
| `normalizePisiTaskIdentityPath` | 47 (4 satır)  | shared-ids.test.mjs[import]                               | **Silindi + test (CL2)** | Sürüm 1'in "nottan toplanan görev" kimliği (`task_source_…`). Sürüm 2'de kimlik `tasks.json`'dan gelir. |
| `hashPisiTaskIdentity`          | 52 (13 satır) | formatPisiSourceTaskId (ölü), shared-ids.test.mjs[import] | **Silindi (CL2)**        | Yalnız `formatPisiSourceTaskId` çağırıyor.                                                              |
| `formatPisiSourceTaskId`        | 71 (4 satır)  | shared-ids.test.mjs[import]                               | **Silindi + test (CL2)** | Aynı gerekçe (`shared-ids.test.mjs` bölümü kalkar).                                                     |

### `shared/sync-crypto.mjs`

| Ad                           | Satır         | Kim dokunuyor                                                       | Karar                        | Gerekçe                                                                            |
| ---------------------------- | ------------- | ------------------------------------------------------------------- | ---------------------------- | ---------------------------------------------------------------------------------- |
| `PISI_SYNC_PROTOCOL_VERSION` | 9 (1 satır)   | —                                                                   | **Kullanıldı (CL2)**         | `sync-http.mjs` başlığa `'1'` sabitini elle yazıyor; orada bu sabit kullanılır.    |
| `fromHex`                    | 168 (7 satır) | sync-vectors.test.mjs[import], shared-sync-vectors.test.mjs[import] | **Kalsın (test yardımcısı)** | Masaüstü ve mobil vektör testleri kullanıyor; istenirse test yardımcısına taşınır. |

### `shared/sync-merge-node.mjs`

| Ad                        | Satır        | Kim dokunuyor                             | Karar                    | Gerekçe                                                                                 |
| ------------------------- | ------------ | ----------------------------------------- | ------------------------ | --------------------------------------------------------------------------------------- |
| `getPisiSyncChangedUnits` | 92 (5 satır) | shared-sync-merge-random.test.mjs[import] | **Kalsın (test kâhini)** | Rastgele birleştirme testi beklenen sonucu bununla hesaplıyor; istenirse teste taşınır. |

### `shared/sync-paths.mjs`

| Ad                                 | Satır        | Kim dokunuyor                           | Karar                    | Gerekçe                                                             |
| ---------------------------------- | ------------ | --------------------------------------- | ------------------------ | ------------------------------------------------------------------- |
| `PISI_SYNC_DEFAULT_MAX_BLOB_BYTES` | 14 (1 satır) | —                                       | **Kullanıldı (CL2)**     | `sync-engine.mjs` aynı değeri `64 * 1024 * 1024` diye elle yazıyor. |
| `normalizePisiSyncPath`            | 83 (4 satır) | shared-sync-paths-meta.test.mjs[import] | **Silindi + test (CL2)** | Üretim `checkPisiSyncPath`'i doğrudan kullanıyor.                   |

### `shared/task-blocks.mjs`

| Ad                    | Satır         | Kim dokunuyor                                                           | Karar             | Gerekçe                                                                                                               |
| --------------------- | ------------- | ----------------------------------------------------------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------- |
| `isDiarySection`      | 69 (1 satır)  | stripPisiTaskBlocks (ölü)                                               | **Silindi (CL2)** | `makePisiSyncConflictContent` aynı işi eski biçimle birlikte yapıyor; bu ona bir şey katmıyordu, testleriyle silindi. |
| `stripPisiTaskBlocks` | 160 (5 satır) | shared-sync-merge.test.mjs[import], shared-task-blocks.test.mjs[import] | **Silindi (CL2)** | `makePisiSyncConflictContent` aynı işi eski biçimle birlikte yapıyor; bu ona bir şey katmıyordu, testleriyle silindi. |

### `shared/task-model.mjs`

| Ad                                    | Satır          | Kim dokunuyor                                                                                                     | Karar                    | Gerekçe                                                                                                                                                |
| ------------------------------------- | -------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `getPisiTodoStatusOption`             | 38 (6 satır)   | shared-task-model.test.mjs[import]                                                                                | **Silindi + test (CL3)** | Sürüm 1 `todo.*` dilbilgisi.                                                                                                                           |
| `parsePisiTodoIsoDate`                | 54 (16 satır)  | formatPisiTodoTag (ölü)                                                                                           | **Silindi (CL3)**        | Yalnız `formatPisiTodoTag` çağırıyor.                                                                                                                  |
| `formatPisiTodoTag`                   | 79 (22 satır)  | generate-project-fixture.mjs[E2E], shared-task-model.test.mjs[import], todo-tag.test.js[import]                   | **Silindi + test (CL3)** | Sürüm 1 etiketi üretir. Fixture üretecinin sürüm 1 kipiyle birlikte kalkar.                                                                            |
| `normalizePisiFirstClassTaskIso`      | 105 (9 satır)  | normalizePisiTaskRecord (ölü), shared-task-model.test.mjs[import]                                                 | **Silindi (CL3)**        | Yalnız `normalizePisiTaskRecord` çağırıyor.                                                                                                            |
| `normalizePisiFirstClassTaskStatus`   | 115 (7 satır)  | normalizePisiTaskRecord (ölü), shared-task-model.test.mjs[import]                                                 | **Silindi (CL3)**        | Yalnız `normalizePisiTaskRecord` çağırıyor.                                                                                                            |
| `normalizePisiFirstClassTaskRepeat`   | 123 (6 satır)  | normalizePisiTaskRecord (ölü), shared-task-model.test.mjs[import]                                                 | **Silindi (CL3)**        | Yalnız `normalizePisiTaskRecord` çağırıyor.                                                                                                            |
| `normalizePisiFirstClassDependencies` | 130 (5 satır)  | normalizePisiTaskRecord (ölü), shared-task-model.test.mjs[import]                                                 | **Silindi (CL3)**        | Yalnız `normalizePisiTaskRecord` çağırıyor.                                                                                                            |
| `parsePisiTaskPriority`               | 136 (4 satır)  | shared-task-model.test.mjs[import]                                                                                | **Silindi + test (CL3)** | Sürüm 1 dilbilgisi.                                                                                                                                    |
| `parsePisiTaskDueDateFromTag`         | 141 (4 satır)  | shared-task-model.test.mjs[import]                                                                                | **Silindi + test (CL3)** | Sürüm 1 dilbilgisi.                                                                                                                                    |
| `normalizePisiTaskSource`             | 151 (11 satır) | normalizePisiTaskRecord (ölü), shared-task-model.test.mjs[import]                                                 | **Silindi (CL3)**        | Yalnız `normalizePisiTaskRecord` çağırıyor.                                                                                                            |
| `normalizePisiTaskRecord`             | 169 (50 satır) | generate-project-fixture.mjs[E2E], project-fixture-generator.test.mjs[import], shared-task-model.test.mjs[import] | **Silindi + test (CL3)** | Sürüm 1 kaydının normalleştiricisi. Sürüm 1 dosyaları `normalizePisiTask` ile okunmaya devam eder. Fixture üretecinin sürüm 1 kipiyle birlikte kalkar. |

### `shared/task-views.mjs`

| Ad                        | Satır         | Kim dokunuyor                                                                                                          | Karar                    | Gerekçe                                                                                      |
| ------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------ | -------------------------------------------------------------------------------------------- |
| `getPisiTodoFilterOption` | 17 (6 satır)  | matchesPisiTodoFilter (ölü), shared-task-views.test.mjs[import]                                                        | **Silindi (CL3)**        | Yalnız `matchesPisiTodoFilter` çağırıyor.                                                    |
| `getPisiTodoDateBucket`   | 24 (17 satır) | matchesPisiTodoFilter (ölü), parsePisiTodoTagValue (ölü), shared-task-views.test.mjs[import], todo-tag.test.js[import] | **Silindi (CL3)**        | Yalnız sürüm 1 işlevleri çağırıyor.                                                          |
| `matchesPisiTodoFilter`   | 42 (5 satır)  | shared-task-views.test.mjs[import], todo-tag.test.js[import]                                                           | **Silindi + test (CL3)** | Sürüm 1 filtre dilbilgisi.                                                                   |
| `parsePisiTodoTagValue`   | 48 (40 satır) | pisi-todo-blocks.test.mjs[import], shared-task-views.test.mjs[import], todo-tag.test.js[import]                        | **Silindi + test (CL3)** | Sürüm 1 `..todo.4.07-08-26` ayrıştırıcısı (`todo-tag.test.js`, `pisi-todo-blocks.test.mjs`). |

CL3'te zincirle kalkanlar (tek kullanıcıları silinen işlevlerdi): `getPisiTodoPriorityOption`, `normalizePisiTodoTagValue`
(`shared/task-model.mjs`) ve `normalizePisiTaskId` (`shared/ids.mjs`).

## 2. Yalnız kendi dosyasında kullanılan global kayıtlar

Bu kayıtları başka hiçbir üretim dosyası, test ya da E2E kullanmıyor. Karar her satırda aynı: **globalden çıkar**. Kayıt nesnesinden ve manifestten silinir, varsa `export` listesinden de çıkar; fonksiyonun kendisi kalır. "Çağıranlar" sütunu fonksiyonu bu dosyada çağıran fonksiyonları gösterir.

### `main/functions/atomic-mutation.js` (2)

| Ad                                    | Çağıranlar (bu dosyada)           |
| ------------------------------------- | --------------------------------- |
| `capturePisiAtomicRenameBeforeChange` | `pisiAtomicRenameSync`            |
| `ensurePisiAtomicRecovery`            | `executePisiQueuedAtomicMutation` |

### `main/functions/crash-handling.js` (3)

| Ad                                | Çağıranlar (bu dosyada) |
| --------------------------------- | ----------------------- |
| `createPisiDiagnosticsBundle`     | anonim fonksiyon        |
| `openPisiLogFolder`               | anonim fonksiyon        |
| `installPisiDiagnosticsContracts` | modül düzeyi            |

### `main/functions/editor-asset-domain.js` (7)

| Ad                                      | Çağıranlar (bu dosyada)                 |
| --------------------------------------- | --------------------------------------- |
| `storePisiEditorImageAsset`             | `installPisiEditorAssetDomainContracts` |
| `readPisiEditorImageAsset`              | `installPisiEditorAssetDomainContracts` |
| `storePisiEditorFileAsset`              | `installPisiEditorAssetDomainContracts` |
| `statPisiEditorFileAsset`               | `installPisiEditorAssetDomainContracts` |
| `copyPisiEditorFileAsset`               | `installPisiEditorAssetDomainContracts` |
| `openPisiEditorFileAsset`               | `installPisiEditorAssetDomainContracts` |
| `installPisiEditorAssetDomainContracts` | modül düzeyi                            |

### `main/functions/electron-ipc.js` (2)

| Ad                             | Çağıranlar (bu dosyada) |
| ------------------------------ | ----------------------- |
| `startProjectWatcher`          | `tryLockProjectFolder`  |
| `assertNoSymbolicLinksBetween` | `assertProjectPath`     |

### `main/functions/external-backup.js` (3)

| Ad                          | Çağıranlar (bu dosyada) |
| --------------------------- | ----------------------- |
| `choosePisiBackupFolder`    | anonim fonksiyon        |
| `restorePisiProjectBackup`  | anonim fonksiyon        |
| `installPisiExternalBackup` | modül düzeyi            |

### `main/functions/external-links.js` (1)

| Ad                           | Çağıranlar (bu dosyada) |
| ---------------------------- | ----------------------- |
| `installPisiExternalLinkIpc` | modül düzeyi            |

### `main/functions/filesystem-core.js` (1)

| Ad                                | Çağıranlar (bu dosyada)                                                  |
| --------------------------------- | ------------------------------------------------------------------------ |
| `normalizePisiCustomizationColor` | `normalizePisiMapNodeCustomization`, `normalizePisiMapEdgeCustomization` |

### `main/functions/i18n.js` (1)

| Ad                      | Çağıranlar (bu dosyada)                                    |
| ----------------------- | ---------------------------------------------------------- |
| `normalizePisiLanguage` | `getPisiLanguage`, `setPisiLanguage`, `loadPisiMainLocale` |

### `main/functions/logger.js` (2)

| Ad                         | Çağıranlar (bu dosyada) |
| -------------------------- | ----------------------- |
| `handlePisiRendererReport` | `installPisiLogger`     |
| `installPisiLogger`        | modül düzeyi            |

### `main/functions/map-node-copy.js` (2)

| Ad                                | Çağıranlar (bu dosyada)           |
| --------------------------------- | --------------------------------- |
| `duplicatePisiMapNodes`           | `installPisiMapNodeCopyContracts` |
| `installPisiMapNodeCopyContracts` | modül düzeyi                      |

### `main/functions/map-store.js` (1)

| Ad                      | Çağıranlar (bu dosyada) |
| ----------------------- | ----------------------- |
| `isPathInsideDirectory` | `movePisiItem`          |

### `main/functions/path-security.js` (4)

| Ad                                | Çağıranlar (bu dosyada)                                                                     |
| --------------------------------- | ------------------------------------------------------------------------------------------- |
| `getInternalFileChangeSignature`  | `sealInternalFileChange`, `isRecentInternalFileChange`, `hasRecentInternalFileChangeInside` |
| `pruneExpiredInternalFileChanges` | `isRecentInternalFileChange`, `hasRecentInternalFileChangeInside`                           |
| `getDefaultWindowState`           | `getSavedWindowState`, `keepWindowStateInsideDisplay`                                       |
| `keepWindowStateInsideDisplay`    | `getSavedWindowState`                                                                       |

### `main/functions/perf-probe.js` (2)

| Ad                     | Çağıranlar (bu dosyada) |
| ---------------------- | ----------------------- |
| `readPisiPerfProbe`    | anonim fonksiyon        |
| `installPisiPerfProbe` | modül düzeyi            |

### `main/functions/project-integrity.js` (2)

| Ad                                                                              | Çağıranlar (bu dosyada)              |
| ------------------------------------------------------------------------------- | ------------------------------------ |
| `walkIntegrityProjectDocuments` (yerel adı `shared.walkProjectDocuments`)       | `shared.walkProjectDocuments`        |
| `collectPisiDocumentInventory` (yerel adı `documents.collectDocumentInventory`) | `documents.collectDocumentInventory` |

### `main/functions/project-merge-domain.js` (5)

| Ad                                | Çağıranlar (bu dosyada)            |
| --------------------------------- | ---------------------------------- |
| `PISI_PROJECT_MERGE_FIELDS`       | `readPisiProjectMergePayload`      |
| `choosePisiProjectMergeSource`    | `installPisiProjectMergeContracts` |
| `inspectPisiProjectMergeContract` | `installPisiProjectMergeContracts` |
| `applyPisiProjectMergeContract`   | `installPisiProjectMergeContracts` |
| `listPisiMergeSourceFindings`     | `applyPisiProjectMergeContract`    |

### `main/functions/project-operations.js` (5)

| Ad                                | Çağıranlar (bu dosyada)           |
| --------------------------------- | --------------------------------- |
| `writePisiDeletionMetadata`       | `cleanupDeletedNodeFromParentMap` |
| `createPisiDeletionTransaction`   | `deletePisiFile`                  |
| `stagePisiDeletionPath`           | `deletePisiFile`                  |
| `rollbackPisiDeletionTransaction` | `deletePisiFile`                  |
| `notifyProjectChanged`            | `handlePisiProjectWatchEvent`     |

### `main/functions/property-schema-mutations.js` (2)

| Ad                                                                                | Çağıranlar (bu dosyada) |
| --------------------------------------------------------------------------------- | ----------------------- |
| `preparePisiPropertyDefinitionRewrite` (yerel adı `prepareDefinitionRewrite`)     | anonim fonksiyon        |
| `resolveSubmittedPisiPropertyDefinition` (yerel adı `resolveSubmittedDefinition`) | anonim fonksiyon        |

### `main/functions/property-schema-store.js` (1)

| Ad                            | Çağıranlar (bu dosyada) |
| ----------------------------- | ----------------------- |
| `stabilizeTemplateProperties` | anonim fonksiyon        |

### `main/functions/reminder-service.js` (4)

| Ad                                   | Çağıranlar (bu dosyada)                                                                                                                   |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `getPisiReminderSettings`            | `updatePisiReminderSettings`, `createPisiReminderRuntimeService`, `syncPisiReminderTray`, `shouldPisiHideWindowOnClose`, anonim fonksiyon |
| `updatePisiReminderSettings`         | anonim fonksiyon                                                                                                                          |
| `startPisiReminderService`           | modül düzeyi                                                                                                                              |
| `installPisiReminderDomainContracts` | modül düzeyi                                                                                                                              |

### `main/functions/store-history.js` (4)

| Ad                                  | Çağıranlar (bu dosyada)             |
| ----------------------------------- | ----------------------------------- |
| `handlePisiStoreHistoryWrite`       | `installPisiStoreHistory`           |
| `restorePisiStoreHistoryForPayload` | `installPisiStoreHistory`           |
| `installPisiStoreHistory`           | modül düzeyi                        |
| `restorePisiTaskDiarySections`      | `restorePisiStoreHistoryForPayload` |

### `main/functions/structured-nodes.js` (4)

| Ad                               | Çağıranlar (bu dosyada)                                                                                                |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `normalizePisiPropertyReference` | `normalizePisiPropertyValue`                                                                                           |
| `normalizePisiProperties`        | `savePisiNodeProperties`, `normalizePisiDatabaseTemplate`, `applyPisiDatabaseTemplate`, `collectPisiMapReferenceNodes` |
| `normalizePisiDatabaseTemplate`  | anonim fonksiyon, `savePisiDatabaseTemplate`                                                                           |
| `resolvePisiMapReference`        | `collectPisiMapReferenceNodes`, `attachPisiMapReference`                                                               |

### `main/functions/sync-client-desktop.js` (3)

| Ad                          | Çağıranlar (bu dosyada)                                                                                              |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `getPisiSyncClientStatus`   | `installPisiSyncClientContracts`                                                                                     |
| `requestPisiSyncClientTurn` | anonim fonksiyon, `createPisiSyncSpaceForProject`, `pollPisiSyncJoin`, `rejoinPisiSyncServer`, `resumePisiSyncTurns` |
| `isPisiSyncClientBound`     | anonim fonksiyon, `resumePisiSyncTurns`                                                                              |

### `main/functions/task-domain.js` (3)

| Ad                               | Çağıranlar (bu dosyada)          |
| -------------------------------- | -------------------------------- |
| `PISI_TASK_COMMANDS`             | `installPisiTaskDomainContracts` |
| `installPisiTaskDomainContracts` | modül düzeyi                     |
| `bindPisiTaskIpc`                | modül düzeyi                     |

### `main/functions/task-service.js` (2)

| Ad                           | Çağıranlar (bu dosyada)            |
| ---------------------------- | ---------------------------------- |
| `takePisiTasksOut`           | `deletePisiTask`, anonim fonksiyon |
| `canonicalizePisiTaskBlocks` | `writePisiNoteWithTasks`           |

### `main/functions/wiki-link-domain.js` (4)

| Ad                                   | Çağıranlar (bu dosyada)              |
| ------------------------------------ | ------------------------------------ |
| `getPisiWikiRenameImpactForPayload`  | `installPisiWikiLinkDomainContracts` |
| `wrapPisiRenameWithWikiLinks`        | `installPisiWikiLinkDomainContracts` |
| `repairPisiWikiLinksForPayload`      | `installPisiWikiLinkDomainContracts` |
| `installPisiWikiLinkDomainContracts` | modül düzeyi                         |

### `main/functions/window-shell.js` (4)

| Ad                                | Çağıranlar (bu dosyada)                                                                                                      |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `getPisiShellSettings`            | `applyPisiSpellChecker`, `applyPisiZoom`, `showPisiContextMenu`, `updatePisiShellSettings`, `stepPisiZoom`, anonim fonksiyon |
| `updatePisiShellSettings`         | `stepPisiZoom`, anonim fonksiyon                                                                                             |
| `printPisiNode`                   | anonim fonksiyon                                                                                                             |
| `installPisiWindowShellContracts` | modül düzeyi                                                                                                                 |

### `renderer/calendar/pisi-day-ruler.mjs` (1)

| Ad                   | Çağıranlar (bu dosyada)                        |
| -------------------- | ---------------------------------------------- |
| `renderPisiDayRuler` | anonim fonksiyon, `syncPisiDayRulerVisibility` |

### `renderer/core/pisi-command-registry.mjs` (8)

| Ad                              | Çağıranlar (bu dosyada)                                                                                                                                       |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PISI_SHORTCUT_STORAGE_KEY`     | `loadPisiShortcutOverrides`, `savePisiShortcutOverrides`                                                                                                      |
| `normalizePisiShortcut`         | `getPisiEventShortcut`, `getPisiCommandShortcut`, `formatPisiShortcutForDisplay`, `findPisiShortcutConflict`, `setPisiCommandShortcut`, `registerPisiCommand` |
| `getPisiEventShortcut`          | `handlePisiCommandShortcut`, anonim fonksiyon                                                                                                                 |
| `listPisiCommands`              | `renderPisiCommandPalette`, `renderPisiShortcutSettings`                                                                                                      |
| `setPisiCommandShortcut`        | anonim fonksiyon                                                                                                                                              |
| `resetPisiCommandShortcut`      | anonim fonksiyon                                                                                                                                              |
| `renderPisiShortcutSettings`    | anonim fonksiyon                                                                                                                                              |
| `initializePisiCommandRegistry` | modül düzeyi                                                                                                                                                  |

### `renderer/data/pisi-bases-dialog.mjs` (5)

| Ad                          | Çağıranlar (bu dosyada)                                                                                                                                                                                                                    |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pisiBasesDialogState`      | `updatePisiBasesDialogLabels`, `installPisiBasesMapTrigger`, `syncPisiBasesMapTrigger`, `ensurePisiBasesDialog`, `renderPisiBasesDialogBody`, `openPisiBasesDialog`, `closePisiBasesDialog`, `initializePisiBasesDialog`, anonim fonksiyon |
| `ensurePisiBasesDialog`     | `openPisiBasesDialog`                                                                                                                                                                                                                      |
| `initializePisiBasesDialog` | modül düzeyi                                                                                                                                                                                                                               |
| `renderPisiBasesDialogBody` | `openPisiBasesDialog`, anonim fonksiyon                                                                                                                                                                                                    |
| `syncPisiBasesMapTrigger`   | `openPisiBasesDialog`, `initializePisiBasesDialog`, anonim fonksiyon                                                                                                                                                                       |

### `renderer/data/pisi-node-properties-ui.mjs` (3)

| Ad                               | Çağıranlar (bu dosyada)                                                                                                                                                                                                |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pisiNodePropertiesUiState`      | `closePisiNodePropertiesDrawers`, `resolvePisiNodePropertiesDrawer`, `installPisiNodePropertyDrawers`, `renderPisiNodePropertiesInfo`, `syncPisiNodePropertiesTab`, `initializePisiNodePropertiesUi`, anonim fonksiyon |
| `installPisiNodePropertyDrawers` | `initializePisiNodePropertiesUi`                                                                                                                                                                                       |
| `initializePisiNodePropertiesUi` | modül düzeyi                                                                                                                                                                                                           |

### `renderer/data/pisi-property-templates.mjs` (2)

| Ad                                | Çağıranlar (bu dosyada)           |
| --------------------------------- | --------------------------------- |
| `renderPisiPropertyTemplatesPage` | `initializePisiPropertyTemplates` |
| `initializePisiPropertyTemplates` | modül düzeyi                      |

### `renderer/data/pisi-rollup-blocks.mjs` (2)

| Ad                           | Çağıranlar (bu dosyada)                        |
| ---------------------------- | ---------------------------------------------- |
| `hydratePisiRollupBlocks`    | anonim fonksiyon, `initializePisiRollupBlocks` |
| `initializePisiRollupBlocks` | modül düzeyi                                   |

### `renderer/editor/pisi-block-drag.mjs` (1)

| Ad                        | Çağıranlar (bu dosyada)                                                                                                |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `hidePisiBlockDragHandle` | anonim fonksiyon, `showPisiBlockDragHandle`, `handlePisiBlockDragHover`, `endPisiBlockDrag`, `initializePisiBlockDrag` |

### `renderer/editor/pisi-block-editor.mjs` (2)

| Ad                           | Çağıranlar (bu dosyada) |
| ---------------------------- | ----------------------- |
| `bindPisiBlocksEditor`       | `bindAll`               |
| `initializePisiBlocksEditor` | modül düzeyi            |

### `renderer/editor/pisi-editor-clipboard.mjs` (1)

| Ad                        | Çağıranlar (bu dosyada)         |
| ------------------------- | ------------------------------- |
| `makePisiEditorClipboard` | `handlePisiEditorClipboardCopy` |

### `renderer/editor/pisi-editor-document-ink.mjs` (13)

| Ad                                | Çağıranlar (bu dosyada)                                                                                       |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `PISI_DOCUMENT_INK_MAX_WIDTH`     | `getPisiDocumentInkExtent`                                                                                    |
| `PISI_DOCUMENT_INK_MAX_HEIGHT`    | `getPisiDocumentInkExtent`                                                                                    |
| `getPisiDocumentInkLayer`         | `getPisiDocumentInkCanvas`, `getPisiDocumentInkExtent`, `ensurePisiDocumentInkLayer`                          |
| `getPisiDocumentInkCanvas`        | `resizePisiDocumentInkCanvas`, `ensurePisiDocumentInkLayer`, `savePisiDocumentInkForEditor`, anonim fonksiyon |
| `getPisiDocumentInkExtent`        | `resizePisiDocumentInkCanvas`, `ensurePisiDocumentInkLayer`                                                   |
| `resizePisiDocumentInkCanvas`     | `ensurePisiDocumentInkLayer`, `savePisiDocumentInkData`, anonim fonksiyon, `activatePisiDocumentInk`          |
| `ensurePisiDocumentInkLayer`      | `activatePisiDocumentInk`                                                                                     |
| `savePisiDocumentInkData`         | `savePisiDocumentInkForEditor`, `finish`                                                                      |
| `hydratePisiDocumentInk`          | `activatePisiDocumentInk`, anonim fonksiyon, `bindPisiInkSurface`                                             |
| `bindPisiDocumentInkCanvas`       | `ensurePisiDocumentInkLayer`, anonim fonksiyon                                                                |
| `activatePisiDocumentInk`         | `syncPisiDocumentInkForPaintTool`                                                                             |
| `syncPisiDocumentInkForPaintTool` | anonim fonksiyon                                                                                              |
| `bindPisiInkSurfaces`             | `setupPisiDocumentInkRuntime`                                                                                 |

### `renderer/editor/pisi-editor-file-block.mjs` (6)

| Ad                          | Çağıranlar (bu dosyada)                                       |
| --------------------------- | ------------------------------------------------------------- |
| `hydratePisiFilesIn`        | anonim fonksiyon, `observePisiFileMutations`                  |
| `insertPisiAttachmentFiles` | `insertPisiDroppedFiles`                                      |
| `insertPisiDroppedFiles`    | anonim fonksiyon, `handlePisiFilePaste`, `handlePisiFileDrop` |
| `openPisiFilePicker`        | anonim fonksiyon                                              |
| `openPisiFileBlock`         | `handlePisiFileClick`, `handlePisiFileKeydown`                |
| `initializePisiFileBlocks`  | modül düzeyi                                                  |

### `renderer/editor/pisi-editor-image-block.mjs` (6)

| Ad                          | Çağıranlar (bu dosyada)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pisiImageState`            | `cachePisiImageBlob`, `ensurePisiImageAsset`, anonim fonksiyon, `hydratePisiImageElement`, `storePisiImageFile`, `getPisiImageAnchorBlock`, `handlePisiImagePaste`, `ensurePisiImageControls`, `commitAlt`, `positionPisiImageControls`, `schedulePisiImageControlsPosition`, `selectPisiImageBlock`, `deselectPisiImageBlock`, `startPisiImageResize`, `move`, `end`, `openPisiImageLightbox`, `closePisiImageLightbox`, `handlePisiImagePointerDown`, `removePisiActiveImageBlock`, `handlePisiImageClipboard`, `handlePisiImageKeydown`, `observePisiImageMutations`, `initializePisiImageBlocks` |
| `hydratePisiImagesIn`       | anonim fonksiyon, `observePisiImageMutations`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `openPisiImagePicker`       | anonim fonksiyon                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `openPisiImageLightbox`     | anonim fonksiyon, `handlePisiImagePointerDown`, `handlePisiImageKeydown`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `selectPisiImageBlock`      | `handlePisiImagePointerDown`, `removePisiActiveImageBlock`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `initializePisiImageBlocks` | modül düzeyi                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

### `renderer/editor/pisi-editor-ink.mjs` (1)

| Ad                        | Çağıranlar (bu dosyada) |
| ------------------------- | ----------------------- |
| `applyPisiHighlightTones` | anonim fonksiyon        |

### `renderer/editor/pisi-editor-links.mjs` (2)

| Ad                          | Çağıranlar (bu dosyada) |
| --------------------------- | ----------------------- |
| `openPisiExternalLink`      | `handlePisiLinkClick`   |
| `initializePisiEditorLinks` | modül düzeyi            |

### `renderer/editor/pisi-editor-paint.mjs` (11)

| Ad                                  | Çağıranlar (bu dosyada)                                        |
| ----------------------------------- | -------------------------------------------------------------- |
| `updatePisiPaintStateFromToolbar`   | `setPisiPaintTool`, `runPisiPaintAction`                       |
| `insertPisiCanvasFromToolbar`       | `runPisiPaintAction`                                           |
| `bindPisiAdvancedEditorDropTargets` | `setupPisiRichToolbars`, `initializePisiAdvancedEditorContent` |
| `movePisiCaretToPoint`              | anonim fonksiyon                                               |
| `pisiBoundPaintCanvases`            | anonim fonksiyon, `bindPisiCanvas`                             |
| `pisiLoadedPaintImages`             | anonim fonksiyon, `savePisiCanvasData`                         |
| `pisiPendingPaintImages`            | `runPisiPaintAction`, anonim fonksiyon, `savePisiCanvasData`   |
| `pisiDirtyPaintCanvases`            | `runPisiPaintAction`, anonim fonksiyon, `savePisiCanvasData`   |
| `bindPisiCanvas`                    | anonim fonksiyon                                               |
| `selectPisiCanvas`                  | anonim fonksiyon                                               |
| `getPisiCanvasPoint`                | anonim fonksiyon                                               |

### `renderer/editor/pisi-editor-sheet-column-properties.mjs` (3)

| Ad                               | Çağıranlar (bu dosyada)                                                 |
| -------------------------------- | ----------------------------------------------------------------------- |
| `PISI_SHEET_MAX_COLUMN_WIDTH`    | `setPisiSheetColumnWidth`, `openPisiSheetColumnMenu`                    |
| `setPisiSheetColumnWidth`        | `autoFitPisiSheetColumn`, `movePisiSheetColumnResize`, anonim fonksiyon |
| `getPisiSheetColumnAutoFitWidth` | `autoFitPisiSheetColumn`                                                |

### `renderer/editor/pisi-editor-sheet-column-reorder.mjs` (2)

| Ad                            | Çağıranlar (bu dosyada) |
| ----------------------------- | ----------------------- |
| `movePisiSheetField`          | `movePisiSheetColumn`   |
| `getPisiSheetColumnDropIndex` | anonim fonksiyon        |

### `renderer/editor/pisi-editor-sheet-database.mjs` (2)

| Ad                            | Çağıranlar (bu dosyada)                                                      |
| ----------------------------- | ---------------------------------------------------------------------------- |
| `PISI_SHEET_DATABASE_VERSION` | `createPisiSheetDatabase`, `normalizePisiSheetDatabase`                      |
| `getPisiSheetItem`            | `getPisiSheetCellRecord`, `compactPisiSheetCellRecord`, `clearPisiSheetCell` |

### `renderer/editor/pisi-editor-sheet-formula-reference.mjs` (3)

| Ad                                  | Çağıranlar (bu dosyada)      |
| ----------------------------------- | ---------------------------- |
| `pisiSheetPointToReference`         | `pisiSheetPointsToReference` |
| `applyPisiSheetFormulaInputOnEnter` | modül düzeyi                 |
| `trackPisiSheetFormulaInput`        | modül düzeyi                 |

### `renderer/editor/pisi-editor-sheet-keyboard.mjs` (1)

| Ad                                  | Çağıranlar (bu dosyada) |
| ----------------------------------- | ----------------------- |
| `handlePisiSheetOutsidePointerDown` | modül düzeyi            |

### `renderer/editor/pisi-editor-sheet-selection-state.mjs` (3)

| Ad                                              | Çağıranlar (bu dosyada)                                                                |
| ----------------------------------------------- | -------------------------------------------------------------------------------------- |
| `clearPisiSheetSelectionStateForDatabase`       | `getPisiSheetSelectionForDatabase`, `clearPisiSheetAllSelectionStateForDatabase`       |
| `getPisiSheetHeaderSelectionStateForDatabase`   | `getPisiSheetHeaderSelectionForDatabase`                                               |
| `clearPisiSheetHeaderSelectionStateForDatabase` | `getPisiSheetHeaderSelectionForDatabase`, `clearPisiSheetAllSelectionStateForDatabase` |

### `renderer/editor/pisi-editor-sheet-selection.mjs` (1)

| Ad                             | Çağıranlar (bu dosyada) |
| ------------------------------ | ----------------------- |
| `getPisiSheetSelectionGroupId` | anonim fonksiyon        |

### `renderer/editor/pisi-editor-sheet-view-rules-ui.mjs` (1)

| Ad                              | Çağıranlar (bu dosyada)                                                          |
| ------------------------------- | -------------------------------------------------------------------------------- |
| `renderPisiSheetViewRulesPanel` | anonim fonksiyon, `renderPisiSheetViewRulesPanel`, `openPisiSheetViewRulesPanel` |

### `renderer/editor/pisi-editor-sheet.mjs` (1)

| Ad                      | Çağıranlar (bu dosyada) |
| ----------------------- | ----------------------- |
| `formatPisiSheetNumber` | `formatPisiSheetValue`  |

### `renderer/editor/pisi-editor-toolbar-menus.mjs` (3)

| Ad                        | Çağıranlar (bu dosyada)                                    |
| ------------------------- | ---------------------------------------------------------- |
| `getPisiPersonalFormulas` | `savePisiPersonalFormula`, `openPisiToolbarFormulaPopover` |
| `savePisiPersonalFormula` | anonim fonksiyon                                           |
| `applyPisiToolbarFormula` | anonim fonksiyon                                           |

### `renderer/editor/pisi-editor-toolbar-popovers.mjs` (3)

| Ad                           | Çağıranlar (bu dosyada)        |
| ---------------------------- | ------------------------------ |
| `PISI_TOOLBAR_COLORS`        | `openPisiToolbarColorPopover`  |
| `PISI_TOOLBAR_SYMBOLS`       | `openPisiToolbarSymbolPopover` |
| `positionPisiToolbarPopover` | anonim fonksiyon               |

### `renderer/editor/pisi-editor-unified-toolbar.mjs` (5)

| Ad                                 | Çağıranlar (bu dosyada)                                      |
| ---------------------------------- | ------------------------------------------------------------ |
| `buildPisiUnifiedToolbarMarkup`    | `setupPisiUnifiedToolbar`                                    |
| `getPisiUnifiedToolbarActiveTable` | `runPisiUnifiedTextCommand`, `syncPisiUnifiedToolbarContext` |
| `openPisiToolbarTodo`              | anonim fonksiyon                                             |
| `bindPisiUnifiedToolbarEvents`     | `setupPisiUnifiedToolbar`                                    |
| `getPisiToolbarIconPath`           | `pisiToolbarIcon`, anonim fonksiyon                          |

### `renderer/editor/pisi-find-replace.mjs` (4)

| Ad                          | Çağıranlar (bu dosyada)                                                          |
| --------------------------- | -------------------------------------------------------------------------------- |
| `refreshPisiFind`           | anonim fonksiyon, `replacePisiFindCurrent`, `replacePisiFindAll`, `openPisiFind` |
| `stepPisiFind`              | anonim fonksiyon, `handleKeys`, `handler`                                        |
| `replacePisiFindCurrent`    | anonim fonksiyon, `handleKeys`                                                   |
| `initializePisiFindReplace` | modül düzeyi                                                                     |

### `renderer/editor/pisi-node-preview.mjs` (18)

| Ad                                  | Çağıranlar (bu dosyada)                                                                                          |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `PISI_NODE_PREVIEW_DELAY_MS`        | `schedulePisiNodeHoverPreview`                                                                                   |
| `pisiNodePreviewTimer`              | `hidePisiNodeHoverPreview`, `schedulePisiNodeHoverPreview`, `set`                                                |
| `pisiNodePreviewRequest`            | `hidePisiNodeHoverPreview`, `showPisiNodeHoverPreview`, `schedulePisiNodeHoverPreview`, anonim fonksiyon, `set`  |
| `hidePisiCanvasHints`               | `processPisiPreviewAddedNode`, `bindPisiMapNodePreviewEvents`                                                    |
| `parsePisiNodePreviewContent`       | `refreshPisiMapNodeCanvasPreview`, `showPisiNodeHoverPreview`                                                    |
| `findPisiMapNodeForBox`             | `refreshPisiMapNodeCanvasPreview`, `refreshPisiMapNodePreviewFromDisk`, `showPisiNodeHoverPreview`               |
| `stylePisiCanvasThumbnail`          | `refreshPisiMapNodeCanvasPreview`                                                                                |
| `refreshPisiMapNodeCanvasPreview`   | `refreshPisiMapNodePreviewFromDisk`, `showPisiNodeHoverPreview`, `processPisiPreviewAddedNode`, anonim fonksiyon |
| `refreshPisiMapNodePreviewFromDisk` | anonim fonksiyon                                                                                                 |
| `stylePisiHoverLayer`               | `getPisiNodePreviewLayer`                                                                                        |
| `getPisiNodePreviewLayer`           | `showPisiNodeHoverPreview`                                                                                       |
| `hidePisiNodeHoverPreview`          | `schedulePisiNodeHoverPreview`, anonim fonksiyon, `bindPisiMapNodePreviewEvents`                                 |
| `positionPisiNodeHoverPreview`      | `showPisiNodeHoverPreview`                                                                                       |
| `appendPisiHoverPreviewContent`     | `showPisiNodeHoverPreview`                                                                                       |
| `showPisiNodeHoverPreview`          | anonim fonksiyon                                                                                                 |
| `schedulePisiNodeHoverPreview`      | anonim fonksiyon                                                                                                 |
| `processPisiPreviewAddedNode`       | anonim fonksiyon                                                                                                 |
| `bindPisiMapNodePreviewEvents`      | `setupPisiNodePreviews`                                                                                          |

### `renderer/editor/pisi-note-heading.mjs` (1)

| Ad                    | Çağıranlar (bu dosyada)                  |
| --------------------- | ---------------------------------------- |
| `syncPisiNoteHeading` | `setupPisiNoteHeading`, anonim fonksiyon |

### `renderer/editor/pisi-wiki-links.mjs` (6)

| Ad                                 | Çağıranlar (bu dosyada)                                                                                                                                                                                                                                                                        |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pisiWikiState`                    | `routePisiWikiInput`, `buildPisiWikiMenuForTrigger`, `routePisiTaskTitleWikiInput`, `convertPisiTypedWikiLink`, `closePisiWikiChooser`, `showPisiWikiChooser`, `handlePisiWikiClick`, `refreshPisiWikiDecorations`, `schedulePisiWikiDecorations`, `initializePisiWikiLinks`, anonim fonksiyon |
| `openPisiWikiTarget`               | `handlePisiWikiClick`                                                                                                                                                                                                                                                                          |
| `applyPisiWikiRenameToOpenEditors` | `renamePisiItemWithLinkReview`                                                                                                                                                                                                                                                                 |
| `repairPisiWikiLinksInProject`     | `handler`                                                                                                                                                                                                                                                                                      |
| `refreshPisiWikiDecorations`       | anonim fonksiyon                                                                                                                                                                                                                                                                               |
| `initializePisiWikiLinks`          | modül düzeyi                                                                                                                                                                                                                                                                                   |

### `renderer/map/pisi-map-clipboard.mjs` (1)

| Ad                           | Çağıranlar (bu dosyada) |
| ---------------------------- | ----------------------- |
| `initializePisiMapClipboard` | modül düzeyi            |

### `renderer/map/pisi-map-edges.mjs` (7)

| Ad                                         | Çağıranlar (bu dosyada)                                                         |
| ------------------------------------------ | ------------------------------------------------------------------------------- |
| `notifyPisiMapCustomizationContextChanged` | `selectPisiMapEdge`, `resetPisiMapConnectionInteractions`, `drawMapConnections` |
| `getMapEdgePathMidpoint`                   | `createMapEdgeDeleteButton`, `updateMapEdgeDeleteButtonPosition`                |
| `updateMapEdgeDeleteButtonPosition`        | `drawPisiMapEdge`                                                               |
| `pisiConnectionDrawFrame`                  | `scheduleDrawMapConnections`, anonim fonksiyon, `set`                           |
| `getPisiMapEdgeMarkerId`                   | `ensurePisiMapEdgeMarker`                                                       |
| `applyPisiMapEdgeCustomization`            | `drawPisiMapEdge`                                                               |
| `drawPisiMapConnectionsForNodes`           | anonim fonksiyon                                                                |

### `renderer/map/pisi-map-editing.mjs` (9)

| Ad                               | Çağıranlar (bu dosyada)                                                                                                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pisiMapEditingState`            | `loadPisiMapGridPreference`, `togglePisiMapSnapToGrid`, `ensurePisiMapGuideLayer`, `clearPisiMapSnapGuides`, `snapPisiMapDrag`, `appendPisiMapEditingMenuItems`, `initializePisiMapEditing` |
| `applyPisiMapLayoutChange`       | `alignSelectedPisiMapNodes`, `distributeSelectedPisiMapNodes`, `autoLayoutPisiMap`                                                                                                          |
| `alignSelectedPisiMapNodes`      | anonim fonksiyon, `handler`                                                                                                                                                                 |
| `distributeSelectedPisiMapNodes` | anonim fonksiyon, `handler`                                                                                                                                                                 |
| `autoLayoutPisiMap`              | anonim fonksiyon, `handler`                                                                                                                                                                 |
| `togglePisiMapSnapToGrid`        | `appendPisiMapEditingMenuItems`, `registerPisiMapEditingCommands`                                                                                                                           |
| `clearPisiMapSnapGuides`         | `snapPisiMapDrag`, `initializePisiMapEditing`                                                                                                                                               |
| `showPisiMapNodeContextMenu`     | `handlePisiMapNodeContextMenu`                                                                                                                                                              |
| `initializePisiMapEditing`       | modül düzeyi                                                                                                                                                                                |

### `renderer/map/pisi-map-export.mjs` (9)

| Ad                                | Çağıranlar (bu dosyada)                                              |
| --------------------------------- | -------------------------------------------------------------------- |
| `collectPisiMapExportNodes`       | `buildPisiMapExportSvg`                                              |
| `getPisiMapExportBounds`          | `buildPisiMapExportSvg`                                              |
| `rasterizePisiMapExportSvg`       | `exportCurrentPisiMap`                                               |
| `closePisiMapExportMenu`          | `syncPisiMapExportControl`, `exportCurrentPisiMap`, anonim fonksiyon |
| `syncPisiMapExportControl`        | `exportCurrentPisiMap`, `initializePisiMapExport`, anonim fonksiyon  |
| `exportCurrentPisiMap`            | anonim fonksiyon                                                     |
| `ensurePisiMapExportControl`      | `syncPisiMapExportControl`, `initializePisiMapExport`                |
| `updatePisiMapExportTranslations` | `ensurePisiMapExportControl`, anonim fonksiyon                       |
| `initializePisiMapExport`         | modül düzeyi                                                         |

### `renderer/map/pisi-map-far-layer.mjs` (1)

| Ad                     | Çağıranlar (bu dosyada)                                           |
| ---------------------- | ----------------------------------------------------------------- |
| `pisiMapFarLayerState` | `ensurePisiMapFarCanvas`, anonim fonksiyon, `drawPisiMapFarLayer` |

### `renderer/map/pisi-map-history.mjs` (4)

| Ad                            | Çağıranlar (bu dosyada)                                                                     |
| ----------------------------- | ------------------------------------------------------------------------------------------- |
| `undoPisiMapStep`             | `ensurePisiMapHistoryButtons`, `registerPisiMapHistoryCommands`                             |
| `redoPisiMapStep`             | `ensurePisiMapHistoryButtons`, `registerPisiMapHistoryCommands`                             |
| `updatePisiMapHistoryButtons` | `clearPisiMapHistory`, `recordPisiMapStep`, `runPisiMapHistory`, `initializePisiMapHistory` |
| `initializePisiMapHistory`    | modül düzeyi                                                                                |

### `renderer/map/pisi-map-key.mjs` (1)

| Ad                     | Çağıranlar (bu dosyada) |
| ---------------------- | ----------------------- |
| `syncPisiMapZoomLevel` | `setupPisiMapKey`       |

### `renderer/map/pisi-map-keyboard.mjs` (4)

| Ad                          | Çağıranlar (bu dosyada)                                                                                                                                                                                               |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pisiMapKeyboardState`      | `ensurePisiMapLiveRegion`, `moveFocusToNeighbour`, `moveFocusAlongConnections`, `flushPisiMapNudge`, `nudgePisiMapSelection`, `togglePisiMapKeyboardConnection`, `handlePisiMapKeyboard`, `initializePisiMapKeyboard` |
| `focusPisiMapBox`           | `focusPisiMapNodeById`                                                                                                                                                                                                |
| `flushPisiMapNudge`         | `nudgePisiMapSelection`                                                                                                                                                                                               |
| `initializePisiMapKeyboard` | modül düzeyi                                                                                                                                                                                                          |

### `renderer/map/pisi-map-touch.mjs` (2)

| Ad                       | Çağıranlar (bu dosyada)                                                                                                                                                                                                                         |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pisiMapTouchState`      | `cancelPisiMapLongPress`, `startPisiMapLongPress`, anonim fonksiyon, `getPinchGeometry`, `startPisiMapPinch`, `updatePisiMapPinch`, `handlePisiMapPointerDown`, `handlePisiMapPointerMove`, `handlePisiMapPointerEnd`, `initializePisiMapTouch` |
| `initializePisiMapTouch` | modül düzeyi                                                                                                                                                                                                                                    |

### `renderer/map/pisi-map-viewport.mjs` (3)

| Ad                          | Çağıranlar (bu dosyada)                                                                                  |
| --------------------------- | -------------------------------------------------------------------------------------------------------- |
| `getPisiMapNodeRect`        | `revealPisiMapNode`                                                                                      |
| `syncPisiMapViewport`       | `schedulePisiMapViewportSync`, `mountPisiMapViewport`, `revealPisiMapNode`, `withAllPisiMapNodesMounted` |
| `initializePisiMapViewport` | modül düzeyi                                                                                             |

### `renderer/map/pisi-map-workspace.mjs` (1)

| Ad                             | Çağıranlar (bu dosyada) |
| ------------------------------ | ----------------------- |
| `markdownTextToPisiEditorHtml` | `setPisiEditorContent`  |

### `renderer/navigation/pisi-block-navigation.mjs` (1)

| Ad                        | Çağıranlar (bu dosyada)    |
| ------------------------- | -------------------------- |
| `findPisiEditorBlockById` | `highlightPisiEditorBlock` |

### `renderer/portability/pisi-backup-settings.mjs` (3)

| Ad                             | Çağıranlar (bu dosyada) |
| ------------------------------ | ----------------------- |
| `runPisiBackupNow`             | anonim fonksiyon, `run` |
| `renderPisiBackupSettings`     | anonim fonksiyon        |
| `initializePisiBackupSettings` | modül düzeyi            |

### `renderer/portability/pisi-portability-panel.mjs` (7)

| Ad                                 | Çağıranlar (bu dosyada)                          |
| ---------------------------------- | ------------------------------------------------ |
| `makePisiSimpleDiff`               | `showPisiHistoryPreview`                         |
| `showPisiHistoryPreview`           | anonim fonksiyon                                 |
| `renderPisiExportActions`          | anonim fonksiyon                                 |
| `renderPisiIntegrityReport`        | `renderPisiIntegritySettings`                    |
| `runPisiImportAction`              | `handlePisiPortabilityAction`                    |
| `handlePisiPortabilityAction`      | anonim fonksiyon                                 |
| `initializePisiPortabilityActions` | `initializePisiPortabilityActions`, modül düzeyi |

### `renderer/portability/pisi-project-merge.mjs` (5)

| Ad                                 | Çağıranlar (bu dosyada)                                                                                                                                                                                                                                                                                                                 |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pisiProjectMergeState`            | `getPisiMergePart`, `changed`, anonim fonksiyon, `openPisiProjectMergeDialog`, `closePisiProjectMergeDialog`, `setPisiProjectMergeApplyEnabled`, `setPisiProjectMergeStage`, `inspectPisiProjectMergeSource`, `renderPisiProjectMergeResult`, `applyPisiProjectMergeFromPreview`, `startPisiProjectMerge`, `initializePisiProjectMerge` |
| `renderPisiProjectMergeSettings`   | anonim fonksiyon                                                                                                                                                                                                                                                                                                                        |
| `inspectPisiProjectMergeSource`    | anonim fonksiyon, `applyPisiProjectMergeFromPreview`, `startPisiProjectMerge`                                                                                                                                                                                                                                                           |
| `applyPisiProjectMergeFromPreview` | anonim fonksiyon                                                                                                                                                                                                                                                                                                                        |
| `initializePisiProjectMerge`       | modül düzeyi                                                                                                                                                                                                                                                                                                                            |

### `renderer/portability/pisi-store-history-panel.mjs` (2)

| Ad                               | Çağıranlar (bu dosyada)                           |
| -------------------------------- | ------------------------------------------------- |
| `formatPisiStoreHistoryDiff`     | `renderPisiStoreHistoryPreview`, anonim fonksiyon |
| `restorePisiStoreHistoryVersion` | anonim fonksiyon                                  |

### `renderer/search/pisi-links-panel.mjs` (2)

| Ad                              | Çağıranlar (bu dosyada)                   |
| ------------------------------- | ----------------------------------------- |
| `installPisiLinksPanel`         | `refreshPisiLinksPanel`, anonim fonksiyon |
| `schedulePisiLinksPanelRefresh` | anonim fonksiyon                          |

### `renderer/search/pisi-search-index.mjs` (3)

| Ad                               | Çağıranlar (bu dosyada)                                                                   |
| -------------------------------- | ----------------------------------------------------------------------------------------- |
| `createPisiSearchDocumentRecord` | `buildPisiSearchIndex`, modül düzeyi, `getPisiSearchLiveIndex`                            |
| `getPisiSearchMetadataSignature` | `getPisiSearchDocumentSignature`, `cachePisiSearchDocument`, `hydratePisiStandaloneNodes` |
| `getPisiSearchDocumentSignature` | `cachePisiSearchDocument`, `buildPisiSearchIndex`                                         |

### `renderer/search/pisi-search-panel.mjs` (1)

| Ad                            | Çağıranlar (bu dosyada)                                |
| ----------------------------- | ------------------------------------------------------ |
| `installPisiRightSearchPanel` | `rebuildPisiRightSearchPanelForLanguage`, modül düzeyi |

### `renderer/shell/pisi-command-center.mjs` (2)

| Ad                            | Çağıranlar (bu dosyada)                     |
| ----------------------------- | ------------------------------------------- |
| `ensurePisiCommandCenter`     | `openPisiCommandCenter`                     |
| `initializePisiCommandCenter` | `initializePisiCommandCenter`, modül düzeyi |

### `renderer/shell/pisi-customizations.mjs` (11)

| Ad                                 | Çağıranlar (bu dosyada)                                                                                                                                                                                                |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PISI_CUSTOMIZATION_STORAGE_KEY`   | `loadPisiCustomizationSettings`, `savePisiCustomizationSettings`                                                                                                                                                       |
| `PISI_DEFAULT_CUSTOMIZATION`       | `loadPisiCustomizationSettings`, `normalizePisiMapNodeFontFamily`, `resolvePisiCustomizationValue`, `getPisiCustomizationShownColor`, `applyPisiCustomizationSettings`, anonim fonksiyon                               |
| `PISI_CUSTOMIZATION_CSS_VARIABLES` | `getPisiCustomizationShownColor`, `applyPisiCustomizationSettings`                                                                                                                                                     |
| `loadPisiCustomizationSettings`    | `setPisiThemePreference`, `resolvePisiCustomizationValue`, `getPisiCustomizationShownColor`, `bindPisiCustomizationPreferenceControls`, `setupPisiCustomizations`, modül düzeyi                                        |
| `savePisiCustomizationSettings`    | anonim fonksiyon                                                                                                                                                                                                       |
| `isValidPisiHexColor`              | `resolvePisiCustomizationValue`, `getPisiCustomizationShownColor`, anonim fonksiyon, `applyPisiMapNodeCustomization`, `getPisiMapEdgeCustomizationColor`, `setPisiMapNodeCustomization`, `renderPisiNodeCustomization` |
| `normalizePisiSizeValue`           | `resolvePisiCustomizationValue`, anonim fonksiyon                                                                                                                                                                      |
| `applyPisiCustomizationSettings`   | `setPisiThemePreference`, anonim fonksiyon, `setupPisiCustomizations`, modül düzeyi                                                                                                                                    |
| `syncPisiCustomizationInputs`      | `setPisiThemePreference`, `bindPisiCustomizationPreferenceControls`, anonim fonksiyon                                                                                                                                  |
| `getPisiMapCustomizationContext`   | `renderPisiMapCustomizationPanel`, `syncPisiMapCustomizationTab`                                                                                                                                                       |
| `syncPisiMapCustomizationTab`      | `setupPisiCustomizations`                                                                                                                                                                                              |

### `renderer/shell/pisi-diagnostics.mjs` (4)

| Ad                              | Çağıranlar (bu dosyada)     |
| ------------------------------- | --------------------------- |
| `reportPisiRendererError`       | `initializePisiDiagnostics` |
| `reportPisiRendererRejection`   | `initializePisiDiagnostics` |
| `renderPisiDiagnosticsSettings` | anonim fonksiyon            |
| `initializePisiDiagnostics`     | modül düzeyi                |

### `renderer/shell/pisi-notifications.mjs` (2)

| Ad                        | Çağıranlar (bu dosyada)                    |
| ------------------------- | ------------------------------------------ |
| `pisiNotificationState`   | `ensurePisiNotifyRegion`                   |
| `dismissPisiNotification` | anonim fonksiyon, `clearPisiNotifications` |

### `renderer/shell/pisi-startup.mjs` (2)

| Ad                               | Çağıranlar (bu dosyada) |
| -------------------------------- | ----------------------- |
| `beginPisiOpenTabTitleRename`    | anonim fonksiyon        |
| `createPisiFileInCurrentProject` | anonim fonksiyon        |

### `renderer/shell/pisi-tabs.mjs` (9)

| Ad                                    | Çağıranlar (bu dosyada)                                                           |
| ------------------------------------- | --------------------------------------------------------------------------------- |
| `getPisiOpenTabType`                  | `ensurePisiOpenTab`                                                               |
| `clonePisiTabItem`                    | `ensurePisiOpenTab`                                                               |
| `removePisiOpenTabByPath`             | `closePisiOpenTab`                                                                |
| `replacePisiClientPathPrefix`         | `replacePath`, `isPisiPathAtOrBelow`                                              |
| `isPisiPathAtOrBelow`                 | anonim fonksiyon, `pisiClientPathsOverlap`                                        |
| `pisiClientPathsOverlap`              | anonim fonksiyon                                                                  |
| `isExternalChangeRelevantToActiveMap` | `reloadPisiWorkspaceAfterExternalChange`                                          |
| `confirmPisiExternalReload`           | `reloadPisiWorkspaceAfterExternalChange`                                          |
| `pisiFileSystemRefreshTail`           | `flushPisiExternalFileSystemChanges`, `handlePisiExternalFileSystemChange`, `set` |

### `renderer/shell/pisi-title-bar.mjs` (1)

| Ad                          | Çağıranlar (bu dosyada)   |
| --------------------------- | ------------------------- |
| `getPisiProjectDisplayName` | `syncPisiTitleBarProject` |

### `renderer/shell/pisi-window-shell.mjs` (6)

| Ad                               | Çağıranlar (bu dosyada)                                                                                 |
| -------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `pisiWindowShellState`           | `applyPisiWindowShellSettings`, `render`, `refreshPisiWindowShellSettings`, `initializePisiWindowShell` |
| `stepPisiInterfaceZoom`          | `handler`                                                                                               |
| `updatePisiWindowShellSettings`  | anonim fonksiyon                                                                                        |
| `refreshPisiWindowShellSettings` | `renderPisiWindowShellSettings`, `initializePisiWindowShell`                                            |
| `renderPisiWindowShellSettings`  | anonim fonksiyon                                                                                        |
| `initializePisiWindowShell`      | modül düzeyi                                                                                            |

### `renderer/shell/pisi-window.mjs` (1)

| Ad                 | Çağıranlar (bu dosyada)                   |
| ------------------ | ----------------------------------------- |
| `setupPisiAppMenu` | `setupPisiAppMenu`, `setupWindowControls` |

### `renderer/sync/pisi-sync-live.mjs` (6)

| Ad                             | Çağıranlar (bu dosyada)                                                                                                                                                                         |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pisiSyncLiveState`            | `reportPisiSyncDirtyPaths`, `rememberPisiSyncFlushedContent`, `handlePisiSyncFlushRequest`, `updatePisiCenterNoteFromDisk`, `handlePisiSyncApplied`, `initializePisiSyncLive`, anonim fonksiyon |
| `collectPisiSyncDirtyPaths`    | `reportPisiSyncDirtyPaths`, `handlePisiSyncFlushRequest`                                                                                                                                        |
| `handlePisiSyncFlushRequest`   | `initializePisiSyncLive`                                                                                                                                                                        |
| `updatePisiCenterNoteFromDisk` | `handlePisiSyncApplied`                                                                                                                                                                         |
| `handlePisiSyncApplied`        | anonim fonksiyon                                                                                                                                                                                |
| `initializePisiSyncLive`       | modül düzeyi                                                                                                                                                                                    |

### `renderer/sync/pisi-sync-pairing.mjs` (1)

| Ad                     | Çağıranlar (bu dosyada)                                                                                                                                                                                                     |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pisiSyncPairingState` | `stopPisiSyncPairingTimers`, `setPisiSyncPairingStage`, `showPisiSyncClaim`, `pollPisiSyncPairingOnce`, `finishPisiSyncPairing`, `answerPisiSyncPairing`, `closePisiSyncPairingDialog`, `openPisiSyncPairingDialog`, `tick` |

### `renderer/sync/pisi-sync-panel.mjs` (7)

| Ad                            | Çağıranlar (bu dosyada)                                                                                                                  |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `pisiSyncPanelState`          | `pollPisiSyncJoin`, `updatePisiSyncProgress`, `refreshPisiSyncPanel`, `renderPisiSyncPanel`, `initializePisiSyncPanel`, anonim fonksiyon |
| `formatPisiSyncProgress`      | `updatePisiSyncProgress`                                                                                                                 |
| `refreshPisiSyncPanel`        | anonim fonksiyon, `rejoinPisiSyncFromPanel`, `renderPisiSyncPanel`                                                                       |
| `rejoinPisiSyncFromPanel`     | anonim fonksiyon                                                                                                                         |
| `disconnectPisiSyncFromPanel` | anonim fonksiyon                                                                                                                         |
| `renderPisiSyncPanel`         | anonim fonksiyon                                                                                                                         |
| `initializePisiSyncPanel`     | modül düzeyi                                                                                                                             |

### `renderer/tags/pisi-editor-blocks.mjs` (2)

| Ad                         | Çağıranlar (bu dosyada)                                               |
| -------------------------- | --------------------------------------------------------------------- |
| `isPisiEditorBlockElement` | `decoratePisiEditorBlock`, `ensurePisiEditorBlocks`, anonim fonksiyon |
| `handlePisiEditorPaste`    | anonim fonksiyon                                                      |

### `renderer/tags/pisi-reminder-panel.mjs` (6)

| Ad                            | Çağıranlar (bu dosyada)                                                                                                                   |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `pisiReminderState`           | `ensurePisiReminderPanel`, `renderPisiReminderPanel`, `setPisiReminderEntries`, `handlePisiReminderAction`, `initializePisiReminderPanel` |
| `refreshPisiReminderEntries`  | `handlePisiReminderEvent`, anonim fonksiyon, `initializePisiReminderPanel`                                                                |
| `renderPisiReminderPanel`     | `setPisiReminderEntries`                                                                                                                  |
| `completePisiReminderTask`    | `handlePisiReminderAction`                                                                                                                |
| `renderPisiReminderSettings`  | anonim fonksiyon                                                                                                                          |
| `initializePisiReminderPanel` | modül düzeyi                                                                                                                              |

### `renderer/tags/pisi-tag-editor.mjs` (4)

| Ad                              | Çağıranlar (bu dosyada)                           |
| ------------------------------- | ------------------------------------------------- |
| `bindPisiTagControlsForEditor`  | `bindPisiTagControls`                             |
| `collectPisiUserTagsFromEditor` | anonim fonksiyon, `collectPisiUserTagSuggestions` |
| `getSelectionClientRect`        | `positionPisiTagMenuAtSelection`                  |
| `pisiEscapeHtml`                | anonim fonksiyon, `escapeHtml`                    |

### `renderer/tags/pisi-tag-index.mjs` (9)

| Ad                                     | Çağıranlar (bu dosyada)                                                                                       |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `bindPisiTagPickerOutsideClose`        | `bindPisiBlockIndexControls`                                                                                  |
| `extractPisiTagsFromBlock`             | `extractPisiTagBlocksFromHtmlDetailed`                                                                        |
| `normalizeClientPathForTags`           | anonim fonksiyon                                                                                              |
| `samePisiPathForTags`                  | anonim fonksiyon, `getPisiTagsActiveMapNodes`, `isPisiTagNodeOpenInEditor`, `extractPisiTagBlocksForNodeItem` |
| `getPisiTagsActiveMapPath`             | `buildPisiTagBlockIndex`                                                                                      |
| `getPisiTagsActiveMapNodes`            | `buildPisiTagBlockIndex`                                                                                      |
| `collectPisiDiaryTagNodeItems`         | `buildPisiTagBlockIndex`                                                                                      |
| `extractPisiTagBlocksForNodeItem`      | `buildPisiTagBlockIndex`                                                                                      |
| `extractPisiTagBlocksFromHtmlDetailed` | `extract`, `extractPisiTagBlocksForNodeItem`, `extractPisiTagBlocksFromHtml`                                  |

### `renderer/tags/pisi-tag-panels.mjs` (1)

| Ad                       | Çağıranlar (bu dosyada) |
| ------------------------ | ----------------------- |
| `ensurePisiTagsPanelDom` | `renderPisiTagsPanel`   |

### `renderer/tasks/pisi-task-editing.mjs` (1)

| Ad                    | Çağıranlar (bu dosyada)                 |
| --------------------- | --------------------------------------- |
| `commitPisiTaskTitle` | anonim fonksiyon, `flushPisiTaskTitles` |

### `renderer/tasks/pisi-task-panel.mjs` (1)

| Ad                 | Çağıranlar (bu dosyada) |
| ------------------ | ----------------------- |
| `dropPisiTaskCard` | anonim fonksiyon        |

### `renderer/tasks/pisi-task-quick-add.mjs` (1)

| Ad                  | Çağıranlar (bu dosyada)                                                                                   |
| ------------------- | --------------------------------------------------------------------------------------------------------- |
| `pisiQuickAddState` | `closePisiQuickAddModal`, `handlePisiQuickAddKeydown`, `ensurePisiQuickAddModal`, `openPisiQuickAddModal` |

### `renderer/tasks/pisi-task-store.mjs` (2)

| Ad                      | Çağıranlar (bu dosyada)                                                                                                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pisiTaskStoreState`    | `getPisiTasks`, `getPisiTask`, `isPisiTaskStoreReadOnly`, `isPisiTaskStoreLoaded`, `loadPisiTaskStore`, anonim fonksiyon, `applyPisiTasksChanged`, `rememberPisiTaskRecords`, `initializePisiTaskStore` |
| `applyPisiTasksChanged` | `initializePisiTaskStore`                                                                                                                                                                               |

### `renderer/tasks/pisi-task-workspace.mjs` (1)

| Ad                       | Çağıranlar (bu dosyada)                                                                                           |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `pisiTaskWorkspaceState` | `ensurePisiTaskWorkspaceElement`, `openPisiTaskWorkspace`, `closePisiTaskWorkspace`, `renderPisiTaskWorkspaceTab` |

### `renderer/tree/pisi-project-reload.mjs` (1)

| Ad                               | Çağıranlar (bu dosyada)       |
| -------------------------------- | ----------------------------- |
| `doesPisiWorkspaceDocumentExist` | `restorePisiProjectWorkspace` |

### `renderer/tree/pisi-project.mjs` (8)

| Ad                                 | Çağıranlar (bu dosyada)                                     |
| ---------------------------------- | ----------------------------------------------------------- |
| `getPisiProjectTitleFromPath`      | `updatePisiProjectTitle`                                    |
| `updatePisiProjectTitle`           | `validateCurrentProject`, `loadProject`, `renderFolderTree` |
| `validateCurrentProject`           | anonim fonksiyon                                            |
| `pisiProjectRefreshSequence`       | `refreshCurrentProjectTree`, `set`                          |
| `pisiProjectRefreshTail`           | anonim fonksiyon, `set`                                     |
| `pisiProjectRefreshWaiters`        | `resolvePisiProjectRefreshWaiters`, anonim fonksiyon        |
| `resolvePisiProjectRefreshWaiters` | anonim fonksiyon                                            |
| `pisiTreeRootRenderId`             | `isCurrentPisiTreeRootRender`, `renderFolderTree`, `set`    |

### `renderer/tree/pisi-tree-dnd.mjs` (10)

| Ad                              | Çağıranlar (bu dosyada)                     |
| ------------------------------- | ------------------------------------------- |
| `setPisiTreeDragStateItem`      | anonim fonksiyon                            |
| `clonePisiTreeDragItem`         | anonim fonksiyon                            |
| `getClientPathBaseName`         | `moveTreeItemToFolder`                      |
| `getAncestorMapItemForTreeNode` | `canDropTreeItemOnTarget`, `handleTreeDrop` |
| `isTreeDropInsideDraggedNode`   | `canDropTreeItemOnTarget`                   |
| `canDropTreeItemOnTarget`       | `handleTreeDrop`, anonim fonksiyon          |
| `reparentMapNodeFromTreeDrop`   | `handleTreeDrop`                            |
| `moveTreeItemToFolder`          | `handleTreeDrop`, anonim fonksiyon          |
| `handleTreeDrop`                | anonim fonksiyon                            |
| `bindTreeRowDragAndDrop`        | `createTreeNode`                            |

## 3. Testlerin ya da E2E'nin kullandığı global kayıtlar

Kararlar: **Kalsın (E2E)**: E2E scripti sayfada `window.ad` ile çağırıyor. **Kalsın (test)**: test, modülü vm ya da kayıt üzerinden yükleyip globalden çağırıyor, ya da kaynağı okuyor. **Globalden çıkar**: test fonksiyonu named import ile alıyor, globale gerek yok. Bu kayıtlar üretimde de kendi dosyası içinde kullanılıyor.

### `main/functions/auto-update.js` (2)

| Ad                             | Kim kullanıyor                   | Karar         |
| ------------------------------ | -------------------------------- | ------------- |
| `checkPisiForUpdates`          | auto-update-signed-feed.test.mjs | Kalsın (test) |
| `verifyPisiInstallerPublisher` | auto-update-signed-feed.test.mjs | Kalsın (test) |

### `main/functions/electron-ipc.js` (1)

| Ad                   | Kim kullanıyor          | Karar         |
| -------------------- | ----------------------- | ------------- |
| `acquireProjectLock` | project-loading.test.js | Kalsın (test) |

### `main/functions/logger.js` (1)

| Ad                           | Kim kullanıyor          | Karar         |
| ---------------------------- | ----------------------- | ------------- |
| `installPisiProcessHandlers` | logger-process.test.mjs | Kalsın (test) |

### `main/functions/map-store.js` (2)

| Ad                       | Kim kullanıyor         | Karar         |
| ------------------------ | ---------------------- | ------------- |
| `finiteNumberInRange`    | data-integrity.test.js | Kalsın (test) |
| `normalizePisiMapCamera` | data-integrity.test.js | Kalsın (test) |

### `main/functions/path-security.js` (1)

| Ad                | Kim kullanıyor               | Karar         |
| ----------------- | ---------------------------- | ------------- |
| `getSettingsPath` | windows-rename-retry.test.js | Kalsın (test) |

### `main/functions/portability.js` (4)

| Ad                       | Kim kullanıyor                                                                               | Karar         |
| ------------------------ | -------------------------------------------------------------------------------------------- | ------------- |
| `decodePisiHtmlEntities` | portability-canvas-export.test.js, project-markdown-export.test.js                           | Kalsın (test) |
| `pisiHtmlToMarkdown`     | pisi-main-domain.test.js, portability-canvas-export.test.js, project-markdown-export.test.js | Kalsın (test) |
| `pisiMarkdownToHtml`     | pisi-main-domain.test.js                                                                     | Kalsın (test) |
| `makePisiDocxBuffer`     | pisi-main-domain.test.js, portability-canvas-export.test.js                                  | Kalsın (test) |

### `main/functions/project-integrity.js` (1)

| Ad                          | Kim kullanıyor                                                                                                                                                                                                                                                                                                                                                                   | Karar        |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `auditPisiProjectIntegrity` | mobile-desktop-compat.test.mjs, pisi-main-domain.test.js, project-fixture-generator-v2.test.mjs, project-integrity-contract.test.js, project-integrity-tasks.test.mjs, project-merge-harness.mjs, project-merge-service.test.mjs, project-read-equivalence.test.js, sync-initial-transfer.test.mjs, sync-merge-integrity.test.mjs, task-repair.test.mjs, desktop-audit.mjs (E2E) | Kalsın (E2E) |

### `main/functions/structured-nodes.js` (1)

| Ad                           | Kim kullanıyor           | Karar         |
| ---------------------------- | ------------------------ | ------------- |
| `normalizePisiPropertyValue` | pisi-main-domain.test.js | Kalsın (test) |

### `renderer/core/pisi-command-registry.mjs` (3)

| Ad                         | Kim kullanıyor                        | Karar         |
| -------------------------- | ------------------------------------- | ------------- |
| `findPisiShortcutConflict` | pisi-roadmap-integration.test.js      | Kalsın (test) |
| `openPisiCommandPalette`   | electron-tezhip-windows-e2e.mjs (E2E) | Kalsın (E2E)  |
| `closePisiCommandPalette`  | electron-tezhip-windows-e2e.mjs (E2E) | Kalsın (E2E)  |

### `renderer/data/pisi-bases-dialog.mjs` (2)

| Ad                           | Kim kullanıyor                                                                                         | Karar         |
| ---------------------------- | ------------------------------------------------------------------------------------------------------ | ------------- |
| `installPisiBasesMapTrigger` | bases-lite-dialog.test.js                                                                              | Kalsın (test) |
| `openPisiBasesDialog`        | bases-lite-dialog.test.js, electron-tezhip-panels-e2e.mjs (E2E), electron-tezhip-windows-e2e.mjs (E2E) | Kalsın (E2E)  |

### `renderer/data/pisi-node-properties-ui.mjs` (3)

| Ad                               | Kim kullanıyor                       | Karar         |
| -------------------------------- | ------------------------------------ | ------------- |
| `togglePisiNodePropertiesDrawer` | electron-tezhip-panels-e2e.mjs (E2E) | Kalsın (E2E)  |
| `renderPisiNodePropertiesInfo`   | node-properties-surfaces.test.js     | Kalsın (test) |
| `syncPisiNodePropertiesTab`      | node-properties-surfaces.test.js     | Kalsın (test) |

### `renderer/data/pisi-rollup-blocks.mjs` (4)

| Ad                      | Kim kullanıyor                                                              | Karar         |
| ----------------------- | --------------------------------------------------------------------------- | ------------- |
| `pisiRollupBlockState`  | electron-appearance-rare-e2e.mjs (E2E), electron-tezhip-sheet-e2e.mjs (E2E) | Kalsın (E2E)  |
| `insertPisiRollupBlock` | property-types-simplification.test.js, rollup-controls.test.js              | Kalsın (test) |
| `openPisiRollupDialog`  | electron-tezhip-sheet-e2e.mjs (E2E)                                         | Kalsın (E2E)  |
| `renderPisiRollupBlock` | electron-appearance-rare-e2e.mjs (E2E)                                      | Kalsın (E2E)  |

### `renderer/editor/pisi-block-editor.mjs` (8)

| Ad                        | Kim kullanıyor                                                                                                | Karar         |
| ------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------- |
| `PISI_BLOCK_TYPES`        | rollup-controls.test.js                                                                                       | Kalsın (test) |
| `pisiBlocksEditorState`   | markdown-roundtrip-integrity.test.js                                                                          | Kalsın (test) |
| `pisiBlockMarkdownToHtml` | editor-word-behavior.test.js, markdown-roundtrip-integrity.test.js, pisi-roadmap-integration.test.js          | Kalsın (test) |
| `pisiBlockHtmlToMarkdown` | editor-word-behavior.test.js, markdown-roundtrip-integrity.test.js                                            | Kalsın (test) |
| `movePisiBlock`           | editor-word-behavior.test.js, electron-editor-history-e2e.mjs (E2E)                                           | Kalsın (E2E)  |
| `openPisiMarkdownSource`  | markdown-roundtrip-integrity.test.js, markdown-source-toolbar.test.js, electron-appearance-rare-e2e.mjs (E2E) | Kalsın (E2E)  |
| `closePisiMarkdownSource` | markdown-roundtrip-integrity.test.js, markdown-source-toolbar.test.js                                         | Kalsın (test) |
| `addPisiBlockBelow`       | electron-editor-history-e2e.mjs (E2E)                                                                         | Kalsın (E2E)  |

### `renderer/editor/pisi-editor-document-ink.mjs` (2)

| Ad                           | Kim kullanıyor       | Karar         |
| ---------------------------- | -------------------- | ------------- |
| `hasPisiEmbeddedPaintCanvas` | document-ink.test.js | Kalsın (test) |
| `deactivatePisiDocumentInk`  | document-ink.test.js | Kalsın (test) |

### `renderer/editor/pisi-editor-file-block.mjs` (1)

| Ad              | Kim kullanıyor                                                                 | Karar        |
| --------------- | ------------------------------------------------------------------------------ | ------------ |
| `pisiFileState` | electron-file-attachments-e2e.mjs (E2E), electron-mobile-fixture-e2e.mjs (E2E) | Kalsın (E2E) |

### `renderer/editor/pisi-editor-links.mjs` (2)

| Ad                    | Kim kullanıyor                         | Karar        |
| --------------------- | -------------------------------------- | ------------ |
| `openPisiLinkDialog`  | electron-appearance-rare-e2e.mjs (E2E) | Kalsın (E2E) |
| `closePisiLinkDialog` | electron-appearance-rare-e2e.mjs (E2E) | Kalsın (E2E) |

### `renderer/editor/pisi-editor-paint.mjs` (3)

| Ad                                | Kim kullanıyor                                                      | Karar         |
| --------------------------------- | ------------------------------------------------------------------- | ------------- |
| `insertPisiCanvas`                | electron-mobile-fixture-e2e.mjs (E2E), electron-smoke-e2e.mjs (E2E) | Kalsın (E2E)  |
| `resetPisiCanvasToWhite`          | source-invariants.test.js                                           | Kalsın (test) |
| `ensurePisiCanvasWhiteBackground` | source-invariants.test.js                                           | Kalsın (test) |

### `renderer/editor/pisi-editor-sheet-column-properties.mjs` (4)

| Ad                              | Kim kullanıyor         | Karar         |
| ------------------------------- | ---------------------- | ------------- |
| `PISI_SHEET_MIN_COLUMN_WIDTH`   | sheet-overhaul.test.js | Kalsın (test) |
| `PISI_SHEET_AUTO_FIT_MIN_WIDTH` | sheet-overhaul.test.js | Kalsın (test) |
| `PISI_SHEET_AUTO_FIT_MAX_WIDTH` | sheet-overhaul.test.js | Kalsın (test) |
| `PISI_SHEET_RESIZE_SNAP_PX`     | sheet-overhaul.test.js | Kalsın (test) |

### `renderer/editor/pisi-editor-sheet-database.mjs` (1)

| Ad                   | Kim kullanıyor         | Karar         |
| -------------------- | ---------------------- | ------------- |
| `pisiSheetDatabases` | sheet-overhaul.test.js | Kalsın (test) |

### `renderer/editor/pisi-editor-sheet-field-types-ui.mjs` (1)

| Ad                              | Kim kullanıyor               | Karar        |
| ------------------------------- | ---------------------------- | ------------ |
| `closePisiSheetTypedCellEditor` | electron-smoke-e2e.mjs (E2E) | Kalsın (E2E) |

### `renderer/editor/pisi-editor-sheet-formula-reference.mjs` (3)

| Ad                                       | Kim kullanıyor               | Karar         |
| ---------------------------------------- | ---------------------------- | ------------- |
| `pisiSheetPointsToReference`             | sheet-overhaul.test.js       | Kalsın (test) |
| `clearPisiSheetFormulaInputSession`      | electron-smoke-e2e.mjs (E2E) | Kalsın (E2E)  |
| `handlePisiSheetFormulaReferenceKeydown` | sheet-overhaul.test.js       | Kalsın (test) |

### `renderer/editor/pisi-editor-sheet-keyboard.mjs` (1)

| Ad                                | Kim kullanıyor         | Karar         |
| --------------------------------- | ---------------------- | ------------- |
| `handlePisiSheetSelectionKeydown` | sheet-overhaul.test.js | Kalsın (test) |

### `renderer/editor/pisi-editor-sheet-selection-state.mjs` (2)

| Ad                          | Kim kullanıyor         | Karar         |
| --------------------------- | ---------------------- | ------------- |
| `pisiSheetSelections`       | sheet-overhaul.test.js | Kalsın (test) |
| `pisiSheetHeaderSelections` | sheet-overhaul.test.js | Kalsın (test) |

### `renderer/editor/pisi-editor-sheet-selection.mjs` (1)

| Ad                           | Kim kullanıyor         | Karar         |
| ---------------------------- | ---------------------- | ------------- |
| `ensurePisiSheetCellVisible` | sheet-overhaul.test.js | Kalsın (test) |

### `renderer/editor/pisi-editor-sheet-structure.mjs` (3)

| Ad                                 | Kim kullanıyor                     | Karar         |
| ---------------------------------- | ---------------------------------- | ------------- |
| `refreshPisiSheetCellMetadata`     | pisi-sheet-view-selection.test.mjs | Kalsın (test) |
| `getPisiSheetMutationFocus`        | pisi-sheet-view-selection.test.mjs | Kalsın (test) |
| `updatePisiSheetFormulaReferences` | pisi-sheet-view-selection.test.mjs | Kalsın (test) |

### `renderer/editor/pisi-editor-sheet-view-rules-ui.mjs` (1)

| Ad                             | Kim kullanıyor               | Karar        |
| ------------------------------ | ---------------------------- | ------------ |
| `closePisiSheetViewRulesPanel` | electron-smoke-e2e.mjs (E2E) | Kalsın (E2E) |

### `renderer/editor/pisi-editor-sheet.mjs` (5)

| Ad                           | Kim kullanıyor                                | Karar         |
| ---------------------------- | --------------------------------------------- | ------------- |
| `buildPisiSheetHtml`         | electron-smoke-e2e.mjs (E2E)                  | Kalsın (E2E)  |
| `PISI_SHEET_MAX_RANGE_CELLS` | formula.test.js                               | Kalsın (test) |
| `getPisiSheetCellValue`      | formula.test.js, electron-smoke-e2e.mjs (E2E) | Kalsın (E2E)  |
| `parsePisiCellRef`           | formula.test.js                               | Kalsın (test) |
| `pisiColumnIndex`            | formula.test.js                               | Kalsın (test) |

### `renderer/editor/pisi-editor-toolbar-menus.mjs` (1)

| Ad                            | Kim kullanıyor                   | Karar         |
| ----------------------------- | -------------------------------- | ------------- |
| `PISI_TOOLBAR_FORMULA_GROUPS` | pisi-roadmap-integration.test.js | Kalsın (test) |

### `renderer/editor/pisi-editor-unified-toolbar.mjs` (2)

| Ad                              | Kim kullanıyor         | Karar         |
| ------------------------------- | ---------------------- | ------------- |
| `syncPisiUnifiedToolbarContext` | sheet-overhaul.test.js | Kalsın (test) |
| `syncPisiToolbarIconTheme`      | toolbar-icons.test.js  | Kalsın (test) |

### `renderer/editor/pisi-find-replace.mjs` (4)

| Ad                   | Kim kullanıyor                      | Karar        |
| -------------------- | ----------------------------------- | ------------ |
| `pisiFindState`      | electron-tasks-editor-e2e.mjs (E2E) | Kalsın (E2E) |
| `openPisiFind`       | electron-tasks-editor-e2e.mjs (E2E) | Kalsın (E2E) |
| `closePisiFind`      | electron-tasks-editor-e2e.mjs (E2E) | Kalsın (E2E) |
| `replacePisiFindAll` | electron-tasks-editor-e2e.mjs (E2E) | Kalsın (E2E) |

### `renderer/editor/pisi-node-editor.mjs` (3)

| Ad                                   | Kim kullanıyor                                                                                                                      | Karar         |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| `bindCenterNodeEditorControls`       | editor-navigation-race.test.mjs                                                                                                     | Kalsın (test) |
| `pisiCenterSaveTail`                 | editor-autosave-race.test.mjs, editor-history-restore.test.mjs, editor-recovery-departure.test.mjs                                  | Kalsın (test) |
| `performCurrentCenterNodeEditorSave` | editor-autosave-race.test.mjs, editor-history-restore.test.mjs, editor-navigation-race.test.mjs, editor-recovery-departure.test.mjs | Kalsın (test) |

### `renderer/map/pisi-map-creation.mjs` (3)

| Ad                              | Kim kullanıyor                                                                | Karar         |
| ------------------------------- | ----------------------------------------------------------------------------- | ------------- |
| `isMapBlankEventTarget`         | map-creation-module-ownership.test.js                                         | Kalsın (test) |
| `createMapNodeBoxAtClientPoint` | map-creation-module-ownership.test.js                                         | Kalsın (test) |
| `showPisiMapContextMenu`        | map-creation-module-ownership.test.js, electron-appearance-rare-e2e.mjs (E2E) | Kalsın (E2E)  |

### `renderer/map/pisi-map-edges.mjs` (5)

| Ad                          | Kim kullanıyor                                                                             | Karar         |
| --------------------------- | ------------------------------------------------------------------------------------------ | ------------- |
| `selectPisiMapEdge`         | map-edge-menu.test.js, map-personalization.test.js, electron-appearance-rare-e2e.mjs (E2E) | Kalsın (E2E)  |
| `deleteMapEdge`             | interaction-regressions.test.js, map-edge-menu.test.js, pisi-map-edge-delete-focus.test.js | Kalsın (test) |
| `createMapEdgeDeleteButton` | pisi-map-edge-delete-focus.test.js                                                         | Kalsın (test) |
| `ensurePisiMapEdgeMarker`   | map-personalization.test.js                                                                | Kalsın (test) |
| `bindPisiMapEdgeSelection`  | map-personalization.test.js                                                                | Kalsın (test) |

### `renderer/map/pisi-map-export.mjs` (3)

| Ad                                | Kim kullanıyor               | Karar         |
| --------------------------------- | ---------------------------- | ------------- |
| `escapePisiMapExportXml`          | map-export.test.js           | Kalsın (test) |
| `makePisiMapExportConnectionPath` | map-export.test.js           | Kalsın (test) |
| `buildPisiMapExportSvg`           | e2e-appearance-map.mjs (E2E) | Kalsın (E2E)  |

### `renderer/map/pisi-map-history.mjs` (2)

| Ad                    | Kim kullanıyor                                                         | Karar        |
| --------------------- | ---------------------------------------------------------------------- | ------------ |
| `pisiMapHistoryState` | electron-map-editing-e2e.mjs (E2E), electron-map-history-e2e.mjs (E2E) | Kalsın (E2E) |
| `clearPisiMapHistory` | electron-map-editing-e2e.mjs (E2E), electron-map-history-e2e.mjs (E2E) | Kalsın (E2E) |

### `renderer/map/pisi-map-workspace.mjs` (4)

| Ad                      | Kim kullanıyor                 | Karar         |
| ----------------------- | ------------------------------ | ------------- |
| `bindMapNodeBoxEvents`  | map-title-view-actions.test.js | Kalsın (test) |
| `bindMapNodeDrag`       | map-title-view-actions.test.js | Kalsın (test) |
| `bindMapNodeResize`     | map-title-view-actions.test.js | Kalsın (test) |
| `startMapNodeTitleEdit` | map-title-view-actions.test.js | Kalsın (test) |

### `renderer/portability/pisi-backup-settings.mjs` (3)

| Ad                             | Kim kullanıyor                | Karar        |
| ------------------------------ | ----------------------------- | ------------ |
| `pisiBackupSettingsState`      | electron-backup-e2e.mjs (E2E) | Kalsın (E2E) |
| `restorePisiProjectFromBackup` | electron-backup-e2e.mjs (E2E) | Kalsın (E2E) |
| `checkPisiBackupWarning`       | electron-backup-e2e.mjs (E2E) | Kalsın (E2E) |

### `renderer/portability/pisi-portability-panel.mjs` (4)

| Ad                            | Kim kullanıyor                        | Karar         |
| ----------------------------- | ------------------------------------- | ------------- |
| `renderPisiHistory`           | portability-distribution.test.js      | Kalsın (test) |
| `renderPisiBackups`           | portability-distribution.test.js      | Kalsın (test) |
| `renderPisiIntegritySettings` | portability-distribution.test.js      | Kalsın (test) |
| `openPisiExportDialog`        | electron-tezhip-windows-e2e.mjs (E2E) | Kalsın (E2E)  |

### `renderer/portability/pisi-project-merge.mjs` (2)

| Ad                            | Kim kullanıyor                        | Karar        |
| ----------------------------- | ------------------------------------- | ------------ |
| `startPisiProjectMerge`       | electron-tezhip-windows-e2e.mjs (E2E) | Kalsın (E2E) |
| `closePisiProjectMergeDialog` | electron-tezhip-windows-e2e.mjs (E2E) | Kalsın (E2E) |

### `renderer/search/pisi-global-search.mjs` (1)

| Ad                      | Kim kullanıyor                                                                                                   | Karar        |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------ |
| `closePisiGlobalSearch` | electron-appearance-e2e.mjs (E2E), electron-search-new-note-e2e.mjs (E2E), electron-tezhip-windows-e2e.mjs (E2E) | Kalsın (E2E) |

### `renderer/search/pisi-links-panel.mjs` (1)

| Ad                      | Kim kullanıyor                     | Karar        |
| ----------------------- | ---------------------------------- | ------------ |
| `refreshPisiLinksPanel` | electron-tasks-links-e2e.mjs (E2E) | Kalsın (E2E) |

### `renderer/search/pisi-search-panel.mjs` (1)

| Ad                             | Kim kullanıyor             | Karar         |
| ------------------------------ | -------------------------- | ------------- |
| `activatePisiRightSearchPanel` | right-panel-search.test.js | Kalsın (test) |

### `renderer/shell/pisi-customizations.mjs` (3)

| Ad                                | Kim kullanıyor                         | Karar         |
| --------------------------------- | -------------------------------------- | ------------- |
| `resolvePisiCustomizationValue`   | theme-preferences.test.js              | Kalsın (test) |
| `getPisiCustomizationShownColor`  | e2e-appearance-map.mjs (E2E)           | Kalsın (E2E)  |
| `renderPisiMapCustomizationPanel` | electron-appearance-rare-e2e.mjs (E2E) | Kalsın (E2E)  |

### `renderer/shell/pisi-notifications.mjs` (2)

| Ad                   | Kim kullanıyor                         | Karar        |
| -------------------- | -------------------------------------- | ------------ |
| `pisiNotifyProgress` | electron-dialog-layering-e2e.mjs (E2E) | Kalsın (E2E) |
| `pisiNotify`         | electron-dialog-layering-e2e.mjs (E2E) | Kalsın (E2E) |

### `renderer/shell/pisi-tabs.mjs` (1)

| Ad                  | Kim kullanıyor                  | Karar         |
| ------------------- | ------------------------------- | ------------- |
| `cyclePisiOpenTabs` | editor-navigation-race.test.mjs | Kalsın (test) |

### `renderer/sync/pisi-sync-live.mjs` (1)

| Ad                              | Kim kullanıyor                      | Karar        |
| ------------------------------- | ----------------------------------- | ------------ |
| `applyPisiSyncRemoteNoteBlocks` | electron-tasks-editor-e2e.mjs (E2E) | Kalsın (E2E) |

### `renderer/sync/pisi-sync-pairing.mjs` (1)

| Ad                           | Kim kullanıyor                                                                                                                             | Karar        |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------ |
| `closePisiSyncPairingDialog` | electron-sync-client-e2e.mjs (E2E), electron-tezhip-panels-e2e.mjs (E2E), electron-tezhip-windows-e2e.mjs (E2E), sync-e2e-matrix.mjs (E2E) | Kalsın (E2E) |

### `renderer/tags/pisi-tag-index.mjs` (1)

| Ad                       | Kim kullanıyor                    | Karar        |
| ------------------------ | --------------------------------- | ------------ |
| `buildPisiTagBlockIndex` | electron-tags-cache-e2e.mjs (E2E) | Kalsın (E2E) |

### `renderer/tasks/pisi-task-actions.mjs` (1)

| Ad                  | Kim kullanıyor            | Karar        |
| ------------------- | ------------------------- | ------------ |
| `rolloverPisiTasks` | sync-e2e-matrix.mjs (E2E) | Kalsın (E2E) |

### `renderer/tasks/pisi-task-block.mjs` (1)

| Ad                             | Kim kullanıyor                      | Karar        |
| ------------------------------ | ----------------------------------- | ------------ |
| `updatePisiTaskHomelessNotice` | electron-tasks-editor-e2e.mjs (E2E) | Kalsın (E2E) |

### `renderer/tasks/pisi-task-detail.mjs` (2)

| Ad                    | Kim kullanıyor                                                               | Karar        |
| --------------------- | ---------------------------------------------------------------------------- | ------------ |
| `pisiTaskDetailState` | electron-tasks-surfaces-e2e.mjs (E2E)                                        | Kalsın (E2E) |
| `closePisiTaskDetail` | electron-tasks-surfaces-e2e.mjs (E2E), electron-tezhip-windows-e2e.mjs (E2E) | Kalsın (E2E) |

### `renderer/tasks/pisi-task-panel.mjs` (1)

| Ad                   | Kim kullanıyor                     | Karar        |
| -------------------- | ---------------------------------- | ------------ |
| `pisiTaskPanelState` | electron-tasks-panel-e2e.mjs (E2E) | Kalsın (E2E) |

### `renderer/tasks/pisi-task-quick-add.mjs` (1)

| Ad                       | Kim kullanıyor                                                                                                 | Karar        |
| ------------------------ | -------------------------------------------------------------------------------------------------------------- | ------------ |
| `closePisiQuickAddModal` | electron-appearance-rare-e2e.mjs (E2E), electron-tezhip-windows-e2e.mjs (E2E), electron-tutorial-e2e.mjs (E2E) | Kalsın (E2E) |

### `renderer/tasks/pisi-task-workspace.mjs` (1)

| Ad                       | Kim kullanıyor                                                         | Karar        |
| ------------------------ | ---------------------------------------------------------------------- | ------------ |
| `closePisiTaskWorkspace` | electron-day-ruler-e2e.mjs (E2E), electron-tezhip-panels-e2e.mjs (E2E) | Kalsın (E2E) |

### `renderer/tree/pisi-tree-dnd.mjs` (3)

| Ad                         | Kim kullanıyor                                                         | Karar         |
| -------------------------- | ---------------------------------------------------------------------- | ------------- |
| `getPisiTreeDragStateItem` | tree-toggle-isolation.test.js                                          | Kalsın (test) |
| `deleteTreePisiItem`       | composite-alignment-delete-race.test.js, tree-toggle-isolation.test.js | Kalsın (test) |
| `handleDeletedMapFromTree` | composite-alignment-delete-race.test.js                                | Kalsın (test) |

## 4. Yalnız kendi dosyasında kullanılan `export`'lar (kayıt dışı)

Bu adları başka hiçbir üretim dosyası import etmiyor. Testsiz olanlarda karar **`export`'u kaldır** (fonksiyon kalır). Bir testin import ettiklerinde karar **kalsın**: test saf fonksiyonu doğrudan sınıyor, kural 3'ün istediği de budur.

- `main/functions/atomic-mutation-core.js`: export kalkar: `PISI_ATOMIC_MUTATION_DIR`
- `main/functions/backup-directory-ipc.js`: export kalkar: `listCentralizedPisiAtomicBackups`, `bindCentralizedPisiBackupIpc`; test import ediyor, kalır: `restoreCentralizedPisiAtomicBackup`
- `main/functions/backup-storage.js`: export kalkar: `PISI_BACKUP_ROOT_RELATIVE`, `PISI_ATOMIC_BACKUP_RELATIVE`, `PISI_CORRUPT_BACKUP_RELATIVE`, `getPisiBackupRoot`, `getPisiAtomicBackupRoot`, `getPisiCorruptBackupRoot`
- `main/functions/editor-asset-store.js`: export kalkar: `PISI_IMAGE_ASSET_PATTERN`, `normalizePisiEditorImageAssets`, `PISI_PAINT_ASSET_PATTERN`, `PISI_SHEET_ASSET_PATTERN`, `PISI_SHEET_MAX_BYTES`, `PISI_PAINT_MAX_BYTES`; test import ediyor, kalır: `collectPisiEditorFileReferences`, `PISI_IMAGE_ORPHAN_GRACE_MS`, `detectPisiImageFormat`, `validatePisiImageBuffer`, `getPisiSheetAssetReference`, `normalizePisiEditorPaintAssets`, `hydratePisiEditorPaintAssets`, `normalizePisiEditorSheetAssets`, `hydratePisiEditorSheetAssets`
- `main/functions/editor-file-asset-store.js`: test import ediyor, kalır: `getPisiFileExtension`, `resolvePisiFileAssetPath`
- `main/functions/external-backup-core.js`: export kalkar: `PISI_BACKUP_DAILY_MS`, `PISI_BACKUP_STALE_MS`, `PISI_BACKUP_KEEP_DAYS`, `PISI_BACKUP_KEEP_WEEKS`; test import ediyor, kalır: `parsePisiBackupFileName`, `isPisiBackupExcluded`, `isSafePisiZipEntryName`, `listPisiBackupFiles`, `readPisiZipEntries`
- `main/functions/logger-core.js`: export kalkar: `PISI_LOG_MAX_BYTES`, `PISI_LOG_MAX_PARTS_PER_DAY`, `PISI_LOG_RETENTION_DAYS`, `PISI_LOG_MAX_MESSAGE`, `PISI_LOG_MAX_STACK`, `PISI_LOG_LEVELS`, `getPisiLogFileName`; test import ediyor, kalır: `getPisiLogDate`, `parsePisiLogFileName`, `listExpiredPisiLogFiles`, `redactPisiLogPaths`, `sanitizePisiLogContext`, `formatPisiLogLine`
- `main/functions/logger.js`: test import ediyor, kalır: `shouldInstallPisiProcessHandlers`
- `main/functions/map-node-copy-core.js`: export kalkar: `PISI_MAP_COPY_SUFFIX`
- `main/functions/portability-tasks-core.js`: test import ediyor, kalır: `makePisiExportTaskRowHtml`
- `main/functions/project-integrity-core.js`: export kalkar: `PISI_INTEGRITY_SEVERITIES`, `PISI_INTEGRITY_REPAIR_SAFETY`, `sortPisiIntegrityIssues`, `summarizePisiIntegrityIssues`
- `main/functions/project-integrity-documents.js`: export kalkar: `resolveMapReference`
- `main/functions/project-integrity-properties.js`: export kalkar: `auditPropertyDefinitionSet`, `auditNodePropertyAgainstSchema`, `auditTemplateProperties`
- `main/functions/project-integrity-repairs.js`: export kalkar: `normalizeDocumentMetadata`, `ensureDocumentSidecar`, `normalizeMapOperationalState`, `applySafeRepair`
- `main/functions/project-integrity-shared.js`: export kalkar: `pushIssue`, `setRepair`
- `main/functions/project-merge-core.js`: export kalkar: `normalizePisiMergePath`
- `main/functions/project-merge.js`: export kalkar: `PISI_MERGE_MAX_ENTRIES`, `readPisiProjectMergeSnapshot`
- `main/functions/project-watcher-core.js`: test import ediyor, kalır: `isPisiWatchIgnoredPath`
- `main/functions/property-schema-core.js`: export kalkar: `normalizeRollupValue`; test import ediyor, kalır: `makeDeterministicPropertyId`
- `main/functions/reminder-schedule-core.js`: export kalkar: `PISI_REMINDER_STATE_VERSION`; test import ediyor, kalır: `PISI_REMINDER_MAX_WAIT_MS`
- `main/functions/reminder-service-core.js`: export kalkar: `PISI_REMINDER_SUMMARY_THRESHOLD`; test import ediyor, kalır: `PISI_REMINDER_MISSED_GRACE_MS`
- `main/functions/storage-core.js`: export kalkar: `PISI_STORAGE_DRIVER_METHODS`, `assertPisiStorageDriver`; test import ediyor, kalır: `PISI_STORAGE_CONTRACT_VERSION`, `normalizePisiStorageKey`, `resolvePisiStoragePath`, `getPisiStorageKeyForPath`
- `main/functions/storage-project-fs-bridge.js`: export kalkar: `PISI_STORAGE_FS_BRIDGE_VERSION`, `getPisiStorageBridgeProjectRoot`, `isPisiStorageBridgeInfrastructurePath`, `resolvePisiStorageBridgeTarget`, `installPisiStorageProjectFsBridge`; test import ediyor, kalır: `runPisiStorageBridgeForProject`, `getPisiStorageFsBridgeStats`, `resetPisiStorageFsBridgeStats`
- `main/functions/storage.js`: export kalkar: `canonicalizePisiStorageRoot`, `createPisiFileStorageDriver`; test import ediyor, kalır: `assertPisiStoragePathSafe`, `runPisiStorageDriverIo`
- `main/functions/store-history-core.js`: export kalkar: `getPisiStoreHistoryDirectory`, `getPisiStoreHistoryBudget`; test import ediyor, kalır: `PISI_STORE_HISTORY_BUDGETS`, `isPisiStoreSnapshotDue`
- `main/functions/sync-client-engine.js`: export kalkar: `pisiSyncGzip`, `pisiSyncGunzip`
- `main/functions/sync-client-pairing.js`: export kalkar: `PISI_SYNC_DESKTOP_PLATFORMS`, `getPisiSyncRoleForPlatform`, `openPisiSyncDeviceLabel`
- `main/functions/sync-client-state.js`: export kalkar: `PISI_SYNC_STATE_VERSION`, `PISI_SYNC_CONFLICT_LOG_LIMIT`; test import ediyor, kalır: `getPisiSyncProjectKey`
- `main/functions/trash-core.js`: export kalkar: `normalizePisiTrashComparePath`, `isPisiTaskAffectedByTrash`
- `main/functions/update-signature-core.js`: test import ediyor, kalır: `getPisiUpdateKeyId`, `getPisiCertificateCommonName`
- `main/functions/version-history-core.js`: export kalkar: `PISI_VERSION_HISTORY_INDEX_VERSION`, `PISI_VERSION_HISTORY_MAX_BYTES`; test import ediyor, kalır: `PISI_VERSION_HISTORY_MAX_VERSIONS`, `selectPisiVersionHistoryRetention`
- `main/functions/version-history-operation-hooks.js`: export kalkar: `rebindPisiVersionHistoryIpc`
- `main/functions/wiki-link-store.js`: export kalkar: `readPisiWikiNodes`; test import ediyor, kalır: `listPisiWikiNodeFiles`
- `main/functions/window-shell-core.js`: export kalkar: `PISI_ZOOM_STEP`, `PISI_ZOOM_DEFAULT`, `PISI_SPELLING_SUGGESTION_LIMIT`; test import ediyor, kalır: `PISI_ZOOM_MIN`, `PISI_ZOOM_MAX`, `clampPisiZoomFactor`
- `mobile/src/app/reminders.mjs`: export kalkar: `PISI_REMINDER_SCHEDULE_LIMIT`, `PISI_REMINDER_READY_WAIT_MS`; test import ediyor, kalır: `PISI_REMINDER_CHANNEL`, `getReminderNotificationId`, `planReminderNotifications`
- `mobile/src/app/router.mjs`: export kalkar: `PISI_SUB_SCREENS`
- `mobile/src/data/diary-file.mjs`: export kalkar: `PISI_DIARY_MARKER_KEY`
- `mobile/src/data/map-model.mjs`: export kalkar: `PISI_MAP_REFERENCE_LIMIT`, `getDefaultMapNodeLayout`, `normalizeMapNodeLayout`, `normalizeMapNodeCustomization`, `normalizeRelationship`, `normalizeRelationshipView`, `normalizeRelationshipViews`
- `mobile/src/data/map-repo.mjs`: export kalkar: `getMapTitleFromKey`
- `mobile/src/data/note-inline.mjs`: export kalkar: `decodeInlineText`, `escapeInlineText`
- `mobile/src/data/note-patch.mjs`: export kalkar: `escapeNoteText`, `PisiBlockPatchError`; test import ediyor, kalır: `retypeOpenTag`, `reindentOpenTag`
- `mobile/src/data/sample-map.mjs`: export kalkar: `PISI_SAMPLE_MAP_TITLE`
- `mobile/src/data/task-days.mjs`: export kalkar: `getTaskDayChanges`
- `mobile/src/platform/file-opener.mjs`: test import ediyor, kalır: `getPisiWebLinkUrl`
- `mobile/src/screens/maps/map-camera.mjs`: export kalkar: `PISI_MAP_MIN_ZOOM`, `PISI_MAP_MAX_ZOOM`; test import ediyor, kalır: `clampZoom`, `toWorld`
- `mobile/src/screens/maps/map-canvas.mjs`: export kalkar: `PISI_MAP_EDGE_KINDS`
- `mobile/src/screens/notes/block-views.mjs`: export kalkar: `getBlockKind`
- `mobile/src/screens/notes/index.mjs`: export kalkar: `PISI_OVERLAY_NEW_NOTE`
- `mobile/src/screens/notes/inline-dom.mjs`: test import ediyor, kalır: `readShownStyles`
- `mobile/src/screens/notes/note-rebase.mjs`: test import ediyor, kalır: `getSegmentKeys`
- `mobile/src/screens/notes/note.mjs`: test import ediyor, kalır: `PISI_NOTE_SAVE_DELAY_MS`
- `mobile/src/screens/notes/sheet-view.mjs`: export kalkar: `PISI_SHEET_ROW_LIMIT`; test import ediyor, kalır: `readSheetRows`
- `mobile/src/screens/pisi/diary-autosave.mjs`: test import ediyor, kalır: `PISI_DIARY_SAVE_DELAY_MS`
- `mobile/src/screens/pisi/index.mjs`: export kalkar: `PISI_OVERLAY_DATE`, `PISI_OVERLAY_MENU`
- `mobile/src/screens/pisi/sheets.mjs`: export kalkar: `PISI_MENU_ITEMS`
- `mobile/src/screens/settings/index.mjs`: test import ediyor, kalır: `formatAppVersion`
- `mobile/src/screens/settings/reminders-section.mjs`: export kalkar: `PISI_REMINDER_TIME_CHOICES`
- `mobile/src/screens/settings/sync-section.mjs`: export kalkar: `formatSyncTime`, `describeSyncState`
- `mobile/src/screens/sync/pair.mjs`: test import ediyor, kalır: `describePairingError`
- `mobile/src/screens/tasks/index.mjs`: export kalkar: `PISI_OVERLAY_QUICK_PRIORITY`
- `mobile/src/screens/tasks/task-sheets.mjs`: export kalkar: `getTaskOverlay`
- `mobile/src/sync/initial-transfer.mjs`: export kalkar: `PISI_ASIDE_PREFIX`, `PisiSetAsideError`
- `mobile/src/sync/pairing.mjs`: export kalkar: `PISI_PAIRING_POLL_MS`
- `mobile/src/sync/project-files.mjs`: export kalkar: `bytesToBase64`
- `mobile/src/sync/state-store.mjs`: export kalkar: `PISI_MOBILE_SYNC_STATE_VERSION`, `PISI_MOBILE_SYNC_CONFLICT_LOG_LIMIT`
- `mobile/src/sync/sync-service.mjs`: export kalkar: `PISI_SYNC_WRITE_DELAY_MS`
- `mobile/src/ui/button.mjs`: export kalkar: `PISI_BUTTON_VARIANTS`
- `mobile/src/ui/contrast.mjs`: test import ediyor, kalır: `parseHexColor`, `blendOver`, `relativeLuminance`
- `mobile/src/ui/dates.mjs`: export kalkar: `dateToIso`; test import ediyor, kalır: `formatMonthShort`
- `mobile/src/ui/keyboard.mjs`: test import ediyor, kalır: `isKeyboardOpen`, `getRevealDelta`
- `mobile/src/ui/snackbar.mjs`: export kalkar: `PISI_SNACKBAR_DURATION_MS`
- `mobile/src/ui/task-row.mjs`: export kalkar: `renderTaskTitle`
- `renderer/calendar/pisi-calendar-ui.mjs`: test import ediyor, kalır: `getCalendarTaskSummaryByDate`, `applyCalendarDayMarks`
- `renderer/calendar/pisi-day-ruler-core.mjs`: export kalkar: `PISI_DAY_RULER_DAYS`
- `renderer/core/i18n.mjs`: export kalkar: `translatePisiSupplementalText`; test import ediyor, kalır: `applyPisiSupplementalRoot`, `translatePisiUiText`
- `renderer/core/module-registry.mjs`: export kalkar: `getRendererOwnershipSnapshot`
- `renderer/data/pisi-bases-core.mjs`: export kalkar: `PISI_BASE_TABLE_COLUMN_LIMIT`, `canonicalizePisiBaseDocuments`, `comparePisiBaseDocuments`; test import ediyor, kalır: `PISI_BASE_CARD_COLUMN_LIMIT`, `PISI_BASE_LAYOUTS`, `collectPisiBaseColumns`, `sortPisiBaseDocuments`
- `renderer/data/pisi-bases-view.mjs`: export kalkar: `collectPisiBasesFallbackDefinitions`, `loadPisiBasesContext`, `loadPisiBasesSavedViews`, `makePisiBasesDatabaseDocuments`, `normalizePisiBasesSavedView`; test import ediyor, kalır: `pisiBasesViewState`, `renderPisiBasesCards`, `renderPisiBasesTable`
- `renderer/data/pisi-properties-core.mjs`: export kalkar: `getPisiDocumentPropertyValue`, `matchesPisiPropertyClause`, `normalizePisiPropertySearch`; test import ediyor, kalır: `aggregatePisiRollupValues`, `matchesPisiPropertyQuery`, `parsePisiPropertyQuery`
- `renderer/data/pisi-structured-view-query.mjs`: test import ediyor, kalır: `makePisiMapDatabaseDocuments`
- `renderer/domain/pisi-domain-client.mjs`: export kalkar: `PISI_DOMAIN_CLIENT_VERSION`
- `renderer/editor/pisi-block-keyboard-boundaries.mjs`: export kalkar: `mergePisiKeyboardBlocks`
- `renderer/editor/pisi-editor-asset-recovery.mjs`: test import ediyor, kalır: `getUnresolvedPisiEditorAssets`
- `renderer/editor/pisi-editor-canvas-section-ui.mjs`: test import ediyor, kalır: `normalizePisiCanvasSectionTitle`
- `renderer/editor/pisi-editor-command-authority.mjs`: export kalkar: `applyPisiAuthoritativeInlineCommand`, `getPisiAuthorityTypingStyle`, `initializePisiEditorCommandAuthority`; test import ediyor, kalır: `clearPisiAuthorityTypingStyles`, `getPisiAuthorityCommandActive`, `syncPisiAuthorityToolbarState`, `syncPisiAuthorityToolbarTypingState`
- `renderer/editor/pisi-editor-command-preferences.mjs`: export kalkar: `bindPisiEditorCommandPreferences`, `installPisiEditorCommandPreferenceRows`; test import ediyor, kalır: `setPisiDoubleDotCommandsPreference`, `setPisiLatexCommandsPreference`
- `renderer/editor/pisi-editor-command-routing.mjs`: export kalkar: `initializePisiEditorTokenRouting`, `openPisiHashTagMenu`, `refreshPisiEditorTokenRouting`; test import ediyor, kalır: `buildPisiFinalCommandItems`, `buildPisiHashTagItems`, `getPisiTokenAtCaret`, `renderPisiRoutedUnifiedMenu`, `routePisiEditorToken`
- `renderer/editor/pisi-editor-composite-blocks.mjs`: export kalkar: `insertPisiCompositePayload`; test import ediyor, kalır: `copyPisiCompositeBlock`, `parsePisiCompositePayload`, `serializePisiCompositePayload`
- `renderer/editor/pisi-editor-file-policy.mjs`: export kalkar: `PISI_FILE_REFERENCE_PATTERN`, `PISI_FILE_KINDS`, `normalizePisiFileSize`; test import ediyor, kalır: `formatPisiFileSize`
- `renderer/editor/pisi-editor-image-policy.mjs`: export kalkar: `PISI_IMAGE_REFERENCE_PATTERN`, `PISI_IMAGE_STORED_TYPES`, `PISI_IMAGE_MIN_WIDTH`, `PISI_IMAGE_MAX_WIDTH`
- `renderer/editor/pisi-editor-ink-core.mjs`: test import ediyor, kalır: `getPisiRgbLuminance`, `getPisiContrastRatio`
- `renderer/editor/pisi-editor-input-policy.mjs`: test import ediyor, kalır: `isPisiEditorEventSuppressed`
- `renderer/editor/pisi-editor-sheet-column-icon.mjs`: test import ediyor, kalır: `getPisiSheetFieldTypeIcon`
- `renderer/editor/pisi-editor-sheet-drag-fill-core.mjs`: export kalkar: `getPisiSheetLinearSeriesStep`, `normalizePisiSheetFillRect`
- `renderer/editor/pisi-editor-sheet-drag-fill.mjs`: test import ediyor, kalır: `applyPisiSheetDragFill`
- `renderer/editor/pisi-editor-sheet-pagination-core.mjs`: export kalkar: `PISI_SHEET_DEFAULT_PAGE_SIZE`, `PISI_SHEET_MAX_PAGE_SIZE`, `PISI_SHEET_MIN_PAGE_SIZE`, `PISI_SHEET_VIRTUAL_OVERSCAN`, `PISI_SHEET_VIRTUAL_ROW_HEIGHT`, `PISI_SHEET_VIRTUAL_THRESHOLD`
- `renderer/editor/pisi-editor-sheet-section-ui.mjs`: test import ediyor, kalır: `normalizePisiSheetSectionTitle`
- `renderer/editor/pisi-editor-sheet-view-query-core.mjs`: export kalkar: `PISI_SHEET_FILTER_LOGICS`, `PISI_SHEET_SORT_DIRECTIONS`, `PISI_SHEET_CONDITIONAL_COLOR_TARGETS`, `comparePisiSheetSortValues`, `evaluatePisiSheetFilterCondition`, `getPisiSheetComparableValue`, `normalizePisiSheetFilterCondition`; test import ediyor, kalır: `PISI_SHEET_FILTER_OPERATORS`, `evaluatePisiSheetFilterTree`, `matchesPisiSheetSearchQuery`, `normalizePisiSheetSearchQuery`, `resolvePisiSheetDateFilterValue`
- `renderer/editor/pisi-editor-sheet-virtual-scroll.mjs`: export kalkar: `refreshPisiSheetVirtualView`, `setPisiSheetViewPage`; test import ediyor, kalır: `ensurePisiSheetPointRendered`, `setPisiSheetViewPageSize`
- `renderer/editor/pisi-editor-text-format-core.mjs`: export kalkar: `PISI_INLINE_TEXT_COMMANDS`, `parsePisiFontWeight`
- `renderer/editor/pisi-external-url-policy.mjs`: test import ediyor, kalır: `normalizePisiLinkInput`
- `renderer/editor/pisi-find-core.mjs`: export kalkar: `foldPisiFindChar`; test import ediyor, kalır: `foldPisiFindText`
- `renderer/editor/pisi-selection-bookmarks.mjs`: test import ediyor, kalır: `resolvePisiBookmarkOffset`
- `renderer/editor/pisi-unified-command-formatting.mjs`: export kalkar: `PISI_WRITING_COMMANDS`, `PISI_WRITING_CATEGORY_ORDER`, `applyPisiNativeWritingCommand`, `applyPisiWritingCommand`
- `renderer/editor/pisi-unified-command-menu.mjs`: export kalkar: `isPisiLatexCommandExecutionEnabled`, `makePisiUnifiedBlockItems`; test import ediyor, kalır: `PISI_LATEX_COMMANDS`, `insertPisiLatexTemplate`, `makePisiUnifiedLatexItems`
- `renderer/map/pisi-map-align-core.mjs`: export kalkar: `PISI_MAP_ALIGN_MODES`
- `renderer/map/pisi-map-auto-layout-core.mjs`: test import ediyor, kalır: `PISI_MAP_LAYOUT_GAP_X`, `PISI_MAP_LAYOUT_GAP_Y`
- `renderer/map/pisi-map-filter-simplification.mjs`: export kalkar: `returnPisiFiltersToLive`, `syncSimplifiedFilterControls`, `togglePisiFrozenResults`; test import ediyor, kalır: `applyPisiFilterPreset`, `bindSimplifiedFilterControls`, `installSimplifiedFilterControls`, `mutationTouchesFilterControls`, `orderSimplifiedFilterControlsOnce`, `savePisiFilterPreset`
- `renderer/map/pisi-map-focus-menu.mjs`: export kalkar: `applyFocusDegree`, `closeFocusMenu`, `initializeFocusDegreeMenu`, `installFocusDegreeMenu`; test import ediyor, kalır: `collectConnectedNodeIds`
- `renderer/map/pisi-map-history-core.mjs`: export kalkar: `PISI_MAP_STEP_LABELS`; test import ediyor, kalır: `PISI_MAP_HISTORY_LIMIT`
- `renderer/map/pisi-map-label-preference.mjs`: export kalkar: `bindLabelsPreference`, `installLabelsPreferenceRow`, `syncOperationalLabelsPreference`
- `renderer/map/pisi-map-operational-core.mjs`: export kalkar: `getPisiOperationalNoteId`, `getPisiOperationalPropertyEntry`, `isPisiOperationalTaskBlocked`, `nodeMatchesPisiOperationalPropertyFilter`, `nodeMatchesPisiOperationalPropertyFilters`; test import ediyor, kalır: `collectPisiOperationalNeighborIds`, `isPisiOperationalTaskOverdue`
- `renderer/map/pisi-map-operational-render.mjs`: export kalkar: `getPisiOperationalTasks`, `syncPisiOperationalRelationshipLabels`, `syncPisiOperationalTaskDependencies`
- `renderer/map/pisi-map-operational.mjs`: export kalkar: `bindPisiOperationalMap`, `resetPisiOperationalScope`; test import ediyor, kalır: `createPisiOperationalLinkedNode`, `restorePisiOperationalLayout`, `savePisiOperationalLayout`
- `renderer/map/pisi-map-overlay-visibility-defaults.mjs`: export kalkar: `applyPisiMindMapOverlayPreferences`, `bindPisiMindMapOverlayVisibilityDefaults`, `getPisiStoredOverlayVisibility`, `syncPisiOverlayButton`; test import ediyor, kalır: `setPisiStoredOverlayVisibility`
- `renderer/map/pisi-map-property-badge-portal.mjs`: export kalkar: `getPisiBadgePickerPortal`, `installPisiBadgePickerPortal`, `portalizePisiBadgePicker`; test import ediyor, kalır: `positionPisiBadgePickerPortal`, `syncPisiBadgePickerPortalLayer`
- `renderer/map/pisi-map-property-badges-toggle.mjs`: export kalkar: `bindPisiPropertyBadgesToggle`, `ensurePisiPropertyBadgesToggleButton`, `syncPisiPropertyBadgesVisibility`; test import ediyor, kalır: `getPisiPropertyBadgesVisible`, `setPisiPropertyBadgesVisible`
- `renderer/map/pisi-map-property-badges.mjs`: export kalkar: `bindPisiMapPropertyBadges`, `installPisiPropertyBadgePreferences`, `normalizePisiMapPropertyBadgeSelections`; test import ediyor, kalır: `getPisiBadgePropertyValues`, `getPisiMapPropertyBadgeSelections`, `savePisiMapPropertyBadgeSelections`, `syncPisiMapPropertyBadgeForNode`, `syncPisiMapPropertyBadges`
- `renderer/map/pisi-map-relationship-menu.mjs`: export kalkar: `applyRelationship`, `closeRelationshipMenu`, `installRelationshipMenu`, `placeRelationshipButton`, `syncRelationshipMenu`
- `renderer/map/pisi-map-right-panel.mjs`: export kalkar: `installMindMapRightPanel`, `moveMindMapToolbarToRightPanel`, `refreshMindMapRightPanel`, `setMindMapFilterMenuOpen`; test import ediyor, kalır: `enhanceMindMapToolbar`
- `renderer/map/pisi-map-scopes.mjs`: export kalkar: `addPisiPropertyFilter`, `applyPisiSavedScope`, `bindScopedFilterableMaps`, `deletePisiSavedScope`, `loadScopedMapState`, `savePisiCurrentScope`; test import ediyor, kalır: `refreshPisiScopeSnapshot`
- `renderer/map/pisi-map-task-scope-retirement.mjs`: export kalkar: `installTaskScopeRetirement`, `removeTaskScopeControl`, `retireTaskStatusScope`
- `renderer/map/pisi-map-toolbar-layout-fix.mjs`: dosya CL5'te kalktı (kuralları `pisi-map-right-panel.css`'te).
- `renderer/map/pisi-map-viewport-core.mjs`: export kalkar: `PISI_MAP_INDEX_CELL`, `PISI_MAP_VIEWPORT_MARGIN`; test import ediyor, kalır: `PISI_MAP_TIER_TITLE`, `PISI_MAP_TIER_FAR`
- `renderer/map/pisi-map-zoom-core.mjs`: test import ediyor, kalır: `normalizePisiMapRenderZoom`, `PISI_MAP_CONNECTION_BASE_METRICS`
- `renderer/portability/pisi-project-integrity.mjs`: export kalkar: `PISI_INTEGRITY_UI`, `buildPisiExpandedIntegritySection`, `makeIssueRow`; test import ediyor, kalır: `integrityText`, `renderIntegrityReport`, `runIntegrityTransport`
- `renderer/search/pisi-projection-index-core.mjs`: export kalkar: `normalizeProjectionDelta`; test import ediyor, kalır: `PISI_PROJECTION_INDEX_CONTRACT_VERSION`, `PISI_PROJECTION_INDEX_STATES`
- `renderer/search/pisi-search-core.mjs`: export kalkar: `scorePisiSearchRecord`, `makePisiSearchTrigrams`; test import ediyor, kalır: `searchPisiRecords`, `containsPisiTitleMention`
- `renderer/search/pisi-search-enhanced-index.mjs`: export kalkar: `getPisiRebuildableSearchIndexStatus`, `makePisiCanonicalTaskSearchRecord`, `makePisiEnhancedSearchIndex`, `makePisiEnhancedSourceFingerprint`, `normalizePisiSearchPropertyValue`, `schedulePisiSearchWarmup`; test import ediyor, kalır: `ensurePisiEnhancedSearchIndex`, `invalidatePisiEnhancedSearchProjection`, `applyPisiCanonicalTaskSearchDelta`, `makePisiSearchPropertyFields`
- `renderer/search/pisi-search-filesystem-delta-core.mjs`: export kalkar: `getPisiSearchChangedPathExtension`, `uniquePisiSearchPaths`; test import ediyor, kalır: `PISI_SEARCH_SCOPED_DELTA_MAX_PATHS`
- `renderer/search/pisi-search-history.mjs`: export kalkar: `normalizePisiSearchHistoryEntry`, `writePisiSearchHistory`; test import ediyor, kalır: `PISI_SEARCH_HISTORY_LIMIT`, `getPisiSearchHistoryKey`, `readPisiSearchHistory`
- `renderer/search/pisi-search-index-adapter.mjs`: export kalkar: `PISI_SEARCH_INDEX_SCHEMA_VERSION`; test import ediyor, kalır: `PISI_SEARCH_MEMORY_DRIVER_ID`, `createPisiSearchMemoryIndexDriver`
- `renderer/search/pisi-search-navigation.mjs`: export kalkar: `clearPisiSearchMapFocus`, `findPisiSearchEditorTarget`, `getPisiSearchMapItem`, `getPisiSearchNodeItem`, `openPisiSearchSource`, `selectPisiSearchMapMembership`, `showPisiSearchResultOnMap`, `waitForPisiSearchMapBox`
- `renderer/search/pisi-search-query.mjs`: export kalkar: `PISI_SEARCH_QUERY_FIELD_WEIGHTS`, `normalizePisiSearchKind`, `recordPassesPisiSearchFilters`, `scorePisiAdvancedSearchRecord`, `tokenizeQuotedPisiSearchQuery`; test import ediyor, kalır: `boundedPisiEditDistance`, `parsePisiSearchQuery`
- `renderer/search/pisi-search-task-records.mjs`: test import ediyor, kalır: `getPisiTaskSearchPlace`
- `renderer/shell/pisi-center-tab-divider.mjs`: export kalkar: `bindPisiCenterTabDivider`, `schedulePisiCenterTabDividerUpdate`, `updatePisiCenterTabDivider`
- `renderer/shell/pisi-customizations.mjs`: export kalkar: `applyPisiTheme`, `getPisiThemePreference`, `normalizePisiTheme`; test import ediyor, kalır: `setPisiThemePreference`
- `renderer/shell/pisi-notify-core.mjs`: export kalkar: `PISI_NOTIFY_TYPES`, `PISI_NOTIFY_DURATIONS`, `normalizePisiNotifyType`, `getPisiNotifyKey`; test import ediyor, kalır: `PISI_NOTIFY_MAX_VISIBLE`, `getPisiNotifyDuration`, `normalizePisiNotification`
- `renderer/shell/pisi-pet-corner-core.mjs`: test import ediyor, kalır: `PISI_PET_CORNER_MIN_WIDTH`, `PISI_PET_CORNER_MIN_HEIGHT`, `countPisiTaskCompletions`
- `renderer/shell/pisi-theme-colors-core.mjs`: export kalkar: `PISI_TEZHIP_THEME_COLOR_KEYS`; test import ediyor, kalır: `PISI_THEME_COLOR_KEYS`, `isPisiThemeDefaultColor`
- `renderer/shell/pisi-trash.mjs`: export kalkar: `PISI_TRASH_TEXT`, `describePisiTrashConflict`, `formatPisiTrashDate`, `renderPisiTrashPage`; test import ediyor, kalır: `makePisiTrashCounts`, `pisiTrashText`
- `renderer/shell/pisi-tutorial.mjs`: export kalkar: `isTutorialCompleted`, `nextPisiTutorialStep`, `previousPisiTutorialStep`, `renderPisiTutorialPage`, `tutorialSteps`; test import ediyor, kalır: `PISI_TUTORIAL_COMPLETED_KEY`, `finishPisiTutorial`, `startPisiTutorial`, `tutorialState`
- `renderer/tags/pisi-paste-blocks.mjs`: export kalkar: `isPisiInternalPaste`
- `renderer/tags/pisi-paste-style-core.mjs`: test import ediyor, kalır: `isPisiPageSurfaceColor`, `isPisiDefaultTextColor`
- `renderer/tasks/pisi-task-edit-core.mjs`: export kalkar: `PISI_TASK_HISTORY_FIELDS`
- `renderer/tasks/pisi-task-panel-core.mjs`: export kalkar: `PISI_TASK_PANEL_STATUSES`
- `renderer/tasks/pisi-task-popover.mjs`: export kalkar: `closePisiTaskPopover`
- `renderer/tasks/pisi-task-tags.mjs`: export kalkar: `listPisiTaskTagSuggestions`
- `renderer/tasks/pisi-task-view.mjs`: export kalkar: `PISI_TASK_VIEW_ATTR`, `getPisiTaskReminderLabel`
- `renderer/tree/pisi-tree-internal-filter.mjs`: export kalkar: `getPisiTreePathSegments`, `initializePisiInternalTreeFilter`, `installPisiInternalTreeFilter`, `removePisiInternalTreeNodes`; test import ediyor, kalır: `isPisiInternalTreePath`
- `renderer/tree/pisi-tree-loading.mjs`: test import ediyor, kalır: `isPisiInternalTreeItem`
- `shared/diary-rules.mjs`: test import ediyor, kalır: `PISI_DIARY_EMPTY_CONTENT`
- `shared/html-tokens.mjs`: export kalkar: `findTagEnd`
- `shared/map-view.mjs`: test import ediyor, kalır: `PISI_MAP_CONNECTION_GEOMETRY`
- `shared/pet-model.mjs`: export kalkar: `PISI_PET_BLINK_EVERY_MS`, `PISI_PET_TAIL_EVERY_MS`; test import ediyor, kalır: `PISI_PET_SLEEP_AFTER_MS`, `PISI_PET_HAPPY_CYCLES`, `isPisiPetAsleep`
- `shared/reminder-schedule.mjs`: export kalkar: `isPisiReminderTaskOpen`
- `shared/sync-conflict.mjs`: export kalkar: `formatPisiSyncConflictStamp`; test import ediyor, kalır: `PISI_SYNC_CONFLICT_LABELS`, `getPisiSyncContentAssetReferences`, `makePisiSyncConflictContent`
- `shared/sync-crypto.mjs`: export kalkar: `PISI_SYNC_ENVELOPE_VERSION`, `PISI_SYNC_ENVELOPE_HEADER_BYTES`, `PISI_SYNC_TAG_BYTES`, `PISI_SYNC_NONCE_BYTES`, `PISI_SYNC_MIN_PADDED_BYTES`, `PISI_SYNC_ENVELOPE_PURPOSES`, `PISI_SYNC_SUBKEYS`, `concatBytes`, `bytesEqual`, `stringsEqual`, `hkdfSha256`, `hmacSha256`, `padPisiSyncPayload`, `unpadPisiSyncPayload`, `getPisiSyncEnvelopeAad`, `parsePisiSyncEnvelopeHeader`; test import ediyor, kalır: `toHex`, `derivePisiSyncSubkeyBytes`, `padme`, `getPisiSyncPaddedLength`
- `shared/sync-merge-authority.mjs`: export kalkar: `PISI_SYNC_AUTHORITY_LISTS`; test import ediyor, kalır: `getPisiSyncAuthorityListKey`, `enforcePisiSyncRelationshipRules`
- `shared/sync-merge-json.mjs`: test import ediyor, kalır: `stableStringify`
- `shared/sync-merge-node.mjs`: test import ediyor, kalır: `splitPisiSyncNoteUnits`, `mergePisiSyncNoteContent`
- `shared/sync-merge-tasks.mjs`: test import ediyor, kalır: `getPisiSyncCompletionKey`, `mergePisiSyncTaskCompletions`
- `shared/sync-meta.mjs`: export kalkar: `PISI_SYNC_META_VERSION`, `PISI_SYNC_LABEL_VERSION`, `PISI_SYNC_KEY_PACKAGE_VERSION`, `PISI_SYNC_PLATFORMS`, `PISI_SYNC_ID_PATTERNS`; test import ediyor, kalır: `isPisiSyncId`, `validatePisiSyncChangeMeta`
- `shared/sync-paths.mjs`: export kalkar: `PISI_SYNC_AUTHORITY_PATHS`, `PISI_SYNC_DIARY_MARKER`, `PISI_SYNC_ASSET_FOLDERS`, `getUtf8ByteLength`
- `shared/sync-reconcile.mjs`: export kalkar: `PISI_SYNC_MAX_COMMIT_CHANGES`, `sortPisiSyncActions`
- `shared/sync-recovery.mjs`: export kalkar: `PISI_SYNC_UNAPPLIED_CODES`; test import ediyor, kalır: `PISI_SYNC_UNAPPLIED_RETRY_MS`, `PISI_SYNC_FULL_CHECK_MS`
- `shared/task-blocks.mjs`: export kalkar: `isPisiBlockId`
- `shared/task-diary.mjs`: export kalkar: `getPisiTaskCompletedDay`; test import ediyor, kalır: `groupPisiTasksByDay`
- `shared/task-model.mjs`: export kalkar: `PISI_TASK_TAG_MAX_LENGTH`; test import ediyor, kalır: `PISI_TASK_FIELDS`, `getNextPisiTaskDueDate`, `PISI_TASK_CALENDAR_REPEATS`, `rollPisiTaskForward`
- `shared/task-views.mjs`: test import ediyor, kalır: `getPisiTaskDaysLeft`, `getPisiTaskWorkOrder`, `PISI_TASK_MANUAL_ORDER_STEP`

## 5. Başka modüllerin kullandığı kayıtlar (kalır)

Karar: **kalsın**. Parantez içindeki sayı, kaydı kullanan öteki üretim dosyalarının sayısıdır.

- `main/functions/atomic-mutation.js`: `runPisiAtomicMutation` (8), `PISI_ATOMIC_MUTATION_VERSION` (1), `getActivePisiAtomicMutation` (1), `onPisiAtomicMutationCommit` (1), `capturePisiAtomicPathBeforeChange` (2), `recoverPisiAtomicMutations` (1)
- `main/functions/auto-update.js`: `initializePisiAutoUpdate` (1)
- `main/functions/crash-handling.js`: `attachPisiCrashHandling` (1), `handlePisiFatalError` (1)
- `main/functions/document-store.js`: `ensurePisiSidecar` (4), `ensurePisiFileMetadata` (15), `createUniquePisiFile` (3), `normalizePisiDiaryIsoDate` (7), `ensurePisiDiaryFolder` (1), `makePisiDiaryNodeTitle` (3), `getPisiDiaryNodePath` (2), `getOrCreateDiaryNode` (3), `listPisiDiaryNodePaths` (1), `listPisiDiaryDates` (1), `createNodeUnderMap` (6), `renamePisiFile` (5)
- `main/functions/electron-ipc.js`: `folderExistsAndIsDirectory` (1), `normalizePathForCompare` (14), `isSameOrInsidePath` (1), `assertProjectPath` (15), `projectOperation` (8), `asyncProjectOperation` (7), `hideFileOnWindows` (2), `isProcessAlive` (1), `tryLockProjectFolder` (2), `unlockProjectFolder` (1), `createWindow` (1)
- `main/functions/external-backup.js`: `getPisiBackupStatus` (1), `runPisiProjectBackup` (1), `handlePisiBackupProjectOpened` (1)
- `main/functions/external-links.js`: `openPisiExternalUrl` (1), `guardPisiWindowNavigation` (1)
- `main/functions/filesystem-core.js`: `normalizePisiMapNodeCustomization` (3), `normalizePisiMapEdgeCustomization` (1), `normalizeMapEdge` (3), `isHierarchyEdge` (4), `convertEdgeToStream` (1), `getPisiEdgeSemanticKey` (1), `wouldCreatePisiHierarchyCycle` (2), `getPisiSidecarName` (7), `createPisiDocumentData` (2), `readJsonFileResult` (6), `readJsonFileSafe` (1), `fsyncDirectoryBestEffort` (1), `writeFileAtomic` (16), `addPisiAtomicWriteListener` (2), `writePisiDocument` (18), `writePisiDocumentsTransaction` (1), `backupCorruptPisiFile` (1), `findExistingSidecarById` (2)
- `main/functions/i18n.js`: `getPisiLanguage` (3), `setPisiLanguage` (1), `translatePisiMain` (11)
- `main/functions/logger.js`: `logPisiEvent` (2), `getPisiLogDirectory` (1)
- `main/functions/map-store.js`: `getUniqueDirectoryPath` (1), `movePisiItem` (3), `getPisiDocument` (21), `stripPreviewText` (2), `getDefaultNodeLayout` (1), `normalizePisiNodeLayout` (1), `listNodesForMap` (4), `saveMapNodeLayout` (3), `saveMapCamera` (8), `saveNodeContent` (4)
- `main/functions/path-security.js`: `markInternalFileChange` (8), `sealInternalFileChange` (6), `onPisiInternalFileChange` (1), `isRecentInternalFileChange` (1), `hasRecentInternalFileChangeInside` (1), `hasRecentInternalDirectoryChange` (1), `renamePathInternal` (9), `readSettings` (6), `writeSettings` (6), `getSavedWindowState` (1), `saveWindowState` (1), `scheduleWindowStateSave` (2), `isPisiVisibleFile` (1), `isPisiManagedSidecarFolder` (5), `getPisiFileExt` (9), `getPisiTypeFromExt` (3), `getPisiSidecarPrefix` (2), `sanitizePisiBaseName` (6), `stripPisiIdSuffix` (1), `getVisibleTitleFromFilePath` (2), `getUniquePisiPhysicalPath` (3), `sanitizeForSidecarName` (1), `generatePisiId` (4), `normalizePisiId` (8), `getDefaultNodeConnectionTypes` (1), `normalizeConnectionRole` (1)
- `main/functions/portability.js`: `pisiHtmlToPlainText` (1), `snapshotPisiNodeVersion` (3), `saveNodeContentWithHistory` (2), `listPisiNodeHistory` (1), `getPisiNodeHistoryVersion` (1), `restorePisiNodeHistoryVersion` (1), `makePisiStoredZip` (1), `exportPisiNodeDocument` (1), `buildPisiNodePrintHtml` (1), `exportPisiMapGraphic` (1), `exportPisiProjectMarkdown` (1), `importPisiMarkdownFolder` (1), `listPisiAtomicBackups` (2), `restorePisiAtomicBackup` (1)
- `main/functions/project-integrity.js`: `PISI_INTEGRITY_VERSION` (1), `extractLocalAttachmentCandidates` (1), `auditPisiProjectIntegrityAsync` (3), `repairPisiProjectIntegrity` (1), `rebuildPisiDerivedIntegrityState` (1), `makeRepairPlan` (1)
- `main/functions/project-operations.js`: `findParentMapPathForNode` (4), `cleanupDeletedNodeFromParentMap` (1), `deletePisiFile` (3), `deleteNodeFromMap` (2), `deleteProjectPath` (2), `isPisiManagedDiaryFolder` (1), `safeListFolder` (2), `stopProjectWatcher` (1), `syncProjectWatchers` (1)
- `main/functions/project-read-client.js`: `runPisiProjectRead` (5), `readPisiJsonFilesBatched` (2), `sendPisiProgress` (4), `stopPisiReadWorker` (1)
- `main/functions/property-schema-mutations.js`: `savePisiNodePropertiesBySchema` (1)
- `main/functions/property-schema-store.js`: `PISI_PROPERTY_SCHEMA_VERSION` (3), `PISI_PROPERTY_SCHEMA_RELATIVE_PATH` (1), `PISI_EDITABLE_PROPERTY_TYPES` (1), `PISI_INTERNAL_PROPERTY_TYPES` (1), `getPisiPropertySchemaPath` (1), `readPisiPropertySchema` (1), `ensurePisiPropertySchema` (2), `getPisiPropertySchemaDefinitions` (1), `collectPisiPropertyCarriers` (1), `savePisiDatabaseTemplateStable` (1), `applyPisiDatabaseTemplateStable` (1), `propertySchemaContract` (3)
- `main/functions/reminder-service.js`: `handlePisiReminderTasksChanged` (2), `handlePisiReminderProjectChanged` (1), `shouldPisiHideWindowOnClose` (1)
- `main/functions/store-history.js`: `flushPisiStoreHistory` (1)
- `main/functions/structured-nodes.js`: `normalizePisiPropertyId` (1), `savePisiNodeProperties` (1), `readPisiSavedViews` (1), `savePisiSavedView` (2), `deletePisiSavedView` (2), `readPisiDatabaseTemplates` (3), `savePisiDatabaseTemplate` (2), `deletePisiDatabaseTemplate` (1), `applyPisiDatabaseTemplate` (2), `createPisiPropertyMap` (1), `collectPisiMapReferenceNodes` (1), `detachPisiMapReference` (2), `attachPisiMapReference` (1)
- `main/functions/task-repair.js`: `isPisiTaskRepairAction` (2), `applyPisiTaskRepair` (1)
- `main/functions/task-service.js`: `getPisiTaskServiceNow` (1), `readPisiWritableTaskState` (1), `applyPisiTaskNoteChange` (1), `writePisiDiarySectionsForChanges` (1), `emitPisiTasksChanged` (5), `getPisiNoteDiaryDate` (2), `listPisiTasks` (1), `createPisiTask` (1), `addPisiNoteTasks` (2), `updatePisiTask` (1), `batchUpdatePisiTasks` (1), `completePisiTaskCommand` (1), `reopenPisiTaskCommand` (1), `rolloverPisiTasksCommand` (1), `movePisiTask` (1), `deletePisiTask` (1), `rewritePisiDiarySectionsForTaskChange` (3), `writePisiDiarySections` (1), `restorePisiTaskBlocks` (1), `makePisiTaskCommandContext` (2), `savePisiNoteWithTasks` (1), `writePisiRestoredNote` (1), `getOrCreatePisiDiaryWithTasks` (1), `countPisiTaskTitleLinks` (1), `renamePisiTaskTitleLinks` (1)
- `main/functions/window-shell.js`: `applyPisiSpellChecker` (1), `attachPisiWindowShell` (1)
- `renderer/calendar/pisi-day-ruler.mjs`: `getPisiDayRulerShown` (2), `setPisiDayRulerPreference` (1)
- `renderer/core/pisi-command-registry.mjs`: `registerPisiCommand` (11), `runPisiCommand` (1), `getPisiCommandShortcut` (3), `formatPisiShortcutForDisplay` (2)
- `renderer/data/pisi-bases-dialog.mjs`: `closePisiBasesDialog` (2)
- `renderer/data/pisi-structured-views.mjs`: `pisiStructuredViewState` (2), `appendPisiPropertyRow` (1), `collectPisiMapPropertyDefinitions` (1), `createPisiPropertyRow` (1), `collectPisiPropertyRows` (1), `getPisiNodePropertyMapContext` (4), `getPisiActiveMapPropertyContext` (2), `readPisiPropertyControlValue` (1), `renderPisiNodeProperties` (1), `renderPisiBases` (1)
- `renderer/editor/pisi-block-editor.mjs`: `PISI_BLOCK_SLASH_COMMANDS` (1), `getPisiBlockType` (2), `getPisiActiveBlocksEditor` (4), `getPisiActiveBlock` (2), `decoratePisiBlockTypes` (3), `applyPisiBlockType` (3), `movePisiBlockSectionTo` (1), `getPisiBlockMoveSection` (1), `selectPisiBlock` (6), `rebasePisiEditorHistory` (3), `recordPisiEditorHistory` (2), `stepPisiEditorHistory` (1)
- `renderer/editor/pisi-editor-document-ink.mjs`: `savePisiDocumentInkForEditor` (1)
- `renderer/editor/pisi-editor-image-block.mjs`: `insertPisiImageFiles` (1)
- `renderer/editor/pisi-editor-ink.mjs`: `liftPisiInlineTextColors` (1)
- `renderer/editor/pisi-editor-links.mjs`: `pisiLinkState` (1)
- `renderer/editor/pisi-editor-paint.mjs`: `getPisiToolbarEditor` (4), `notifyPisiEditorChanged` (6), `runPisiEditorCommand` (1), `setupPisiRichToolbars` (1), `getPisiPaintState` (2), `setPisiPaintTool` (2), `getPisiToolbarNumber` (1), `runPisiPaintAction` (1), `initializePisiAdvancedEditorContent` (5), `hydratePisiPaintCanvases` (1), `drawPisiCanvasShape` (1), `savePisiCanvasData` (2), `getEditorForPisiElement` (4)
- `renderer/editor/pisi-editor-sheet-column-properties.mjs`: `autoFitPisiSheetColumn` (1), `startPisiSheetColumnResize` (1), `closePisiSheetColumnMenu` (1), `openPisiSheetColumnMenu` (1)
- `renderer/editor/pisi-editor-sheet-column-reorder.mjs`: `movePisiSheetColumn` (1), `bindPisiSheetColumnReorder` (1)
- `renderer/editor/pisi-editor-sheet-database-dom.mjs`: `applyPisiSheetCellFormatToDom` (1), `hydratePisiSheetDatabase` (1), `renderPisiSheetDatabase` (7), `renderPisiSheetCellFromDatabase` (1)
- `renderer/editor/pisi-editor-sheet-database.mjs`: `PISI_SHEET_DEFAULT_COLUMN_WIDTH` (2), `PISI_SHEET_FORMAT_PROPERTIES` (1), `createPisiSheetDatabase` (1), `normalizePisiSheetDatabase` (1), `attachPisiSheetDatabase` (1), `getPisiSheetDatabase` (12), `persistPisiSheetDatabase` (7), `getPisiSheetTableView` (6), `getPisiSheetOrderedFields` (6), `getPisiSheetDatabaseDimensions` (4), `getPisiSheetField` (4), `getPisiSheetCellSource` (5), `setPisiSheetCellSource` (2), `renamePisiSheetField` (1), `setPisiSheetFieldWidth` (1), `setPisiSheetFieldHidden` (1), `isPisiSheetFieldHidden` (1), `updatePisiSheetField` (1), `insertPisiSheetItem` (1), `deletePisiSheetItems` (1), `insertPisiSheetField` (1), `deletePisiSheetFields` (1), `transformPisiSheetDatabaseFormulas` (1)
- `renderer/editor/pisi-editor-sheet-field-types-ui.mjs`: `renderPisiSheetTypedCell` (1), `beginPisiSheetTypedCellEdit` (2), `togglePisiSheetCheckboxCell` (1), `isPisiSheetTypedEditorTarget` (1)
- `renderer/editor/pisi-editor-sheet-formula-reference.mjs`: `beginPisiSheetFormulaReferencePick` (1), `updatePisiSheetFormulaReferencePick` (1), `finishPisiSheetFormulaReferencePick` (1), `closePisiSheetFormulaReferenceSession` (1), `movePisiSheetFormulaReferenceByKeyboard` (1), `isPisiSheetFormulaReferenceKeyboardNavigationActive` (1), `isPisiSheetFormulaInputActive` (1)
- `renderer/editor/pisi-editor-sheet-header-selection.mjs`: `getPisiSheetSelection` (3), `getPisiSelectedSheetPoints` (2), `selectPisiSheetRow` (1), `selectPisiSheetColumn` (3), `getPisiSheetVisibleColumnIndices` (3), `getPisiSheetNextVisibleColumn` (1)
- `renderer/editor/pisi-editor-sheet-interactions.mjs`: `pisiSheetNotifyTimers` (1), `hydratePisiSheets` (2)
- `renderer/editor/pisi-editor-sheet-selection-state.mjs`: `getPisiSheetSelectionGroupIdFromDatabase` (1), `resolvePisiSheetSelectionPoint` (1), `getPisiSheetPointByIndexFromDatabase` (1), `getPisiSheetSelectionStateForDatabase` (1), `setPisiSheetSelectionStateForDatabase` (1), `getPisiSheetSelectionForDatabase` (2), `getPisiSheetSelectionFocusForDatabase` (1), `getPisiSheetActivePointForDatabase` (1), `getPisiSheetSelectionRect` (2), `getPisiSheetActiveGroupId` (1), `setPisiSheetHeaderSelectionStateForDatabase` (1), `getPisiSheetHeaderSelectionForDatabase` (1), `clearPisiSheetAllSelectionStateForDatabase` (1)
- `renderer/editor/pisi-editor-sheet-selection.mjs`: `getPisiSheetDimensions` (3), `setPisiSheetSelectionState` (1), `getPisiSheetSelectionFocus` (2), `getPisiSheetActivePoint` (3), `getPisiSheetActiveTable` (4), `getPisiSheetPointByIndex` (5), `syncPisiSheetSelectionProjection` (3), `getPisiSheetCellPosition` (5), `getPisiSheetCell` (4), `isPisiSheetCellSelected` (1), `renderPisiSheetSelection` (2), `setPisiSheetRangeSelection` (3), `selectPisiSheetCell` (4), `selectAllPisiSheetCells` (1), `syncPisiSheetFormulaInput` (2), `beginPisiSheetCellEdit` (2), `markPisiSheetCellEditFormulaReference` (1), `getPisiSheetCellEditState` (2), `finishPisiSheetCellEdit` (6), `isPisiSheetEditingCell` (3), `extendPisiSheetSelectionByKeyboard` (1), `movePisiSheetCellFocus` (2), `reconcilePisiSheetSelection` (9), `clearPisiSheetSelection` (4)
- `renderer/editor/pisi-editor-sheet-structure.mjs`: `addPisiSheetRow` (3), `addPisiSheetColumn` (2), `deletePisiSheetRows` (2), `deletePisiSheetColumns` (3), `applyPisiSheetCellFormat` (3), `clearPisiSheetSelectedCells` (1), `schedulePisiSheetEditorNotification` (14), `setPisiSheetToolbarStatus` (2), `syncPisiSheetToolbarForTable` (3), `syncPisiSheetToolbarState` (4)
- `renderer/editor/pisi-editor-sheet-view-query.mjs`: `getPisiSheetActiveViewFilters` (1), `getPisiSheetActiveViewSorts` (1), `getPisiSheetViewRecords` (1), `getPisiSheetVisibleRowIndices` (2), `getPisiSheetNextVisibleRowIndex` (1), `refreshPisiSheetViewQuery` (1), `setPisiSheetViewFilters` (1), `setPisiSheetViewSorts` (1), `addPisiSheetViewFilterCondition` (1), `addPisiSheetViewFilterGroup` (1), `updatePisiSheetViewFilterNode` (1), `removePisiSheetViewFilterNode` (1), `addPisiSheetViewSort` (1), `updatePisiSheetViewSort` (1), `removePisiSheetViewSort` (1), `movePisiSheetViewSort` (1)
- `renderer/editor/pisi-editor-sheet-view-rules-ui.mjs`: `openPisiSheetViewRulesPanel` (1)
- `renderer/editor/pisi-editor-sheet.mjs`: `runPisiExcelAction` (2), `insertPisiSheet` (1), `PISI_SHEET_MAX_ROWS` (3), `PISI_SHEET_MAX_COLS` (2), `pisiBoundSheets` (1), `pisiEditedSheetCells` (3), `getActivePisiSheetForEditor` (1), `applyPisiSheetFormula` (2), `commitPisiSheetCell` (1), `recalcPisiSheet` (8), `pisiColumnName` (1)
- `renderer/editor/pisi-editor-toolbar-menus.mjs`: `openPisiToolbarFormulaPopover` (1), `openPisiToolbarSizePopover` (1), `openPisiToolbarShapePopover` (1)
- `renderer/editor/pisi-editor-toolbar-popovers.mjs`: `closePisiToolbarPopover` (1), `createPisiToolbarPopover` (1), `openPisiToolbarColorPopover` (1), `openPisiToolbarSymbolPopover` (1)
- `renderer/editor/pisi-editor-unified-toolbar.mjs`: `runPisiUnifiedTextCommand` (1), `insertPisiToolbarSymbol` (1), `setupPisiUnifiedToolbar` (1)
- `renderer/editor/pisi-node-editor.mjs`: `sanitizePisiEditorHtml` (5), `dispatchPisiActiveNodeChanged` (1), `openNodeModalFromBox` (3), `closeNodeModalAndSave` (5), `closeNodeModalWithoutSaving` (3), `getCenterNodeEditorElements` (4), `scheduleCenterNodeEditorSave` (1), `openCenterNodeEditor` (2), `saveCurrentCenterNodeEditor` (3), `clearCenterNodeEditor` (4), `flushPisiPendingSaves` (13)
- `renderer/editor/pisi-node-preview.mjs`: `bindNodeModalControls` (1), `refreshAllPisiMapNodePreviewsFromDisk` (1), `setupPisiNodePreviews` (1)
- `renderer/editor/pisi-wiki-links.mjs`: `applyPisiWikiMenuItem` (1), `renamePisiItemWithLinkReview` (4), `openPisiWikiTitle` (1), `routePisiTaskTitleWikiInput` (1)
- `renderer/map/pisi-map-clipboard.mjs`: `pisiMapClipboardState` (1), `copyPisiMapSelection` (1), `pastePisiMapClipboard` (1), `duplicatePisiMapSelection` (1)
- `renderer/map/pisi-map-creation.mjs`: `getMapWorldPointFromClient` (1), `hidePisiMapContextMenu` (1), `bindMapCreationEvents` (1)
- `renderer/map/pisi-map-edges.mjs`: `persistPisiMapConnection` (1), `pisiKeyboardConnectionSource` (1), `resetPisiMapConnectionInteractions` (2), `bindMapPortEvents` (1), `scheduleDrawMapConnections` (1), `drawMapConnections` (7), `scheduleDrawPisiMapConnectionsForNodes` (2)
- `renderer/map/pisi-map-editing.mjs`: `PISI_MAP_GRID_STEP` (2), `readPisiMapBoxRect` (2), `snapPisiMapDrag` (1)
- `renderer/map/pisi-map-far-layer.mjs`: `drawPisiMapFarLayer` (1)
- `renderer/map/pisi-map-history.mjs`: `isPisiMapHistoryContext` (2), `recordPisiMapStep` (6), `recordPisiMapHistoryLayout` (1), `recordPisiMapHistoryEdge` (1), `recordPisiMapHistoryCollapse` (1)
- `renderer/map/pisi-map-interactions.mjs`: `getTreeItemDisplayName` (2), `getConnectionDataFromEvent` (1), `isHierarchyEdge` (4), `getCollapsedHubPortSet` (3), `makeCollapsedHubPortKey` (1), `hasOutgoingHubEdgesFromPort` (2), `collectCollapsedHubNodeIds` (4), `syncCollapsedHubNodeVisibility` (1), `isHubEdgeCollapsed` (1), `syncHubPortCollapseVisuals` (4), `toggleHubConnectionsFromPort` (2), `convertEdgeToStream` (1), `getConnectionClass` (1), `getPisiMapBoxWorldRect` (3), `getPortPoint` (2), `getMousePointInCanvas` (2), `getPortDirection` (2), `offsetPoint` (2), `getDistance` (3), `getMapConnectionVisualMetrics` (1), `syncMapConnectionZoomStyles` (2), `makeConnectionPathFromBoxes` (2), `makeTempConnectionPath` (2), `ensureTempEdgePath` (2), `clearTempEdgePath` (2), `applyMapCamera` (7), `clampMapZoom` (2), `zoomMapAtClientPoint` (1), `zoomMapFromCenter` (1), `saveActiveMapCameraSoon` (4), `scheduleMapCameraSave` (4), `flushActiveMapCameraSave` (2), `bindMapZoomEvents` (1), `bindMapZoomControls` (1), `bindHoldZoomButton` (1), `clearSelectedMapNodes` (7), `getSelectedMapNodeBoxes` (5), `getClientSelectionRect` (1), `rectsIntersect` (1), `rectContainsRect` (1), `applyMapBoxSelection` (1), `updateMapSelectionBoxVisual` (1), `setupMapCanvasPan` (1)
- `renderer/map/pisi-map-keyboard.mjs`: `announcePisiMap` (2)
- `renderer/map/pisi-map-viewport.mjs`: `pisiMapViewportState` (1), `getPisiMapAllNodeRects` (3), `markPisiMapViewportDirty` (2), `schedulePisiMapViewportSync` (1), `mountPisiMapViewport` (1), `isPisiMapEdgeInViewport` (1), `ensurePisiMapNodeMounted` (1), `ensurePisiMapNodeMountedByPath` (1), `revealPisiMapNode` (1), `withAllPisiMapNodesMounted` (1)
- `renderer/map/pisi-map-workspace.mjs`: `isMapFileName` (2), `isNodeFileName` (1), `getFileIcon` (1), `samePisiWorkspacePath` (2), `openMapInWorkspace` (5), `clearMapWorkspace` (4), `createMapNodeBox` (2), `collectMapLayout` (1), `scheduleMapLayoutSave` (1), `saveCurrentMapLayout` (7), `setPisiEditorContent` (4), `getPisiEditorContent` (4)
- `renderer/navigation/pisi-block-navigation.mjs`: `openPisiTagBlockResult` (1), `highlightPisiEditorBlock` (1)
- `renderer/portability/pisi-portability-panel.mjs`: `openPisiHistoryDialog` (2)
- `renderer/portability/pisi-store-history-panel.mjs`: `renderPisiHistoryTabs` (1)
- `renderer/search/pisi-global-search.mjs`: `openPisiGlobalSearch` (1), `openPisiSearchResult` (4), `focusPisiSearchMapBox` (1), `highlightPisiSearchEditorTarget` (1)
- `renderer/search/pisi-search-index.mjs`: `ensurePisiSearchIndex` (5), `invalidatePisiSearchIndex` (6), `getPisiSearchCurrentNodePath` (7), `getPisiSearchLiveIndex` (2)
- `renderer/shell/pisi-command-center.mjs`: `pisiCommandCenterState` (3), `registerPisiCommandCenterPage` (4), `renderPisiCommandCenterPage` (1), `openPisiCommandCenter` (2), `closePisiCommandCenter` (1)
- `renderer/shell/pisi-customizations.mjs`: `renderPisiCustomizationPreferences` (1), `applyPisiMapNodeCustomization` (1), `getPisiMapEdgeCustomizationColor` (1), `setupPisiCustomizations` (1), `isPisiLightTheme` (2)
- `renderer/shell/pisi-dialogs.mjs`: `pisiConfirm` (15)
- `renderer/shell/pisi-notifications.mjs`: `pisiNotifyInfo` (2), `pisiNotifySuccess` (8), `pisiNotifyWarning` (14), `pisiNotifyError` (39), `pisiNotifyNoteSaveError` (2)
- `renderer/shell/pisi-pet-corner.mjs`: `getPisiPetCornerWanted` (1), `setPisiPetCornerPreference` (1)
- `renderer/shell/pisi-startup.mjs`: `selectPisiTreeFileByPath` (1), `renderPisiOpenTabs` (5), `setupProjectStartup` (1), `refocusPisiRenderer` (1), `focusPisiTextInput` (2), `escapePisiConfirmText` (1), `resetPisiKeyboardAndPointerState` (2)
- `renderer/shell/pisi-tabs.mjs`: `getPisiOpenTabsState` (2), `pisiSameTabPath` (5), `getPisiOpenTabTitle` (1), `ensurePisiOpenTab` (2), `openPisiFileTab` (6), `activatePisiOpenTab` (2), `closePisiOpenTab` (1), `resetPisiOpenTabs` (1), `updatePisiOpenTabAfterRename` (4), `applyPisiPathChanges` (1), `removePisiOpenTabsForDeletedPaths` (5), `getActiveMapTabItemForReload` (2), `reloadPisiWorkspaceAfterExternalChange` (3), `handlePisiExternalFileSystemChange` (1), `renamePisiOpenTabTitle` (1)
- `renderer/shell/pisi-title-bar.mjs`: `setupPisiTitleBar` (1)
- `renderer/shell/pisi-window-shell.mjs`: `printPisiNote` (1)
- `renderer/shell/pisi-window.mjs`: `setupWindowControls` (2), `bindRightPanelTabs` (4), `setupCenterFileTabs` (1)
- `renderer/sync/pisi-sync-pairing.mjs`: `openPisiSyncPairingDialog` (1), `ensurePisiSyncStyles` (1)
- `renderer/sync/pisi-sync-panel.mjs`: `describePisiSyncCode` (1)
- `renderer/tags/pisi-editor-blocks.mjs`: `makePisiBlockId` (7), `decoratePisiEditorBlock` (1), `ensurePisiEditorBlocks` (8), `getPisiBlockElementsFromContainer` (1), `createPisiInertHtmlTemplate` (1)
- `renderer/tags/pisi-tag-editor.mjs`: `bindPisiTagControls` (2), `collectPisiUserTagSuggestions` (2), `openPisiTagMenuForEditor` (2), `applyPisiTagMenuItem` (1), `closePisiTagMenu` (7), `movePisiTagSelection` (1), `applyPisiUserTagToEditor` (1), `normalizePisiUserTag` (2), `isValidPisiUserTag` (1), `makeRangeInElementByTextOffsets` (3), `getPisiCurrentEditorBlock` (2), `placeCaretAtEnd` (4), `positionPisiTagMenuAtSelection` (1), `escapeHtml` (4)
- `renderer/tags/pisi-tag-index.mjs`: `bindPisiBlockIndexControls` (2), `refreshPisiTagsPanelSoon` (8), `resetPisiTagsForProject` (1), `refreshPisiTagsPanel` (1)
- `renderer/tags/pisi-tag-panels.mjs`: `renderPisiTagsPanel` (1)
- `renderer/tasks/pisi-task-actions.mjs`: `getPisiOpenDocumentPaths` (8), `getPisiLastFocusedNote` (1), `resolvePisiNotePath` (1), `applyPisiTaskDeferred` (8), `runPisiTaskCommand` (7), `togglePisiTaskCompletion` (2), `createPisiTaskInTarget` (1), `openPisiTaskLocation` (6), `getPisiTaskToday` (2)
- `renderer/tasks/pisi-task-block.mjs`: `drawPisiTaskBlock` (2), `makePisiPendingTaskBlock` (1), `settlePisiPendingTaskBlock` (1), `renderPisiTaskBlocksIn` (3), `cleanPisiTaskDrawingsForSave` (2), `refreshPisiOpenTaskDrawings` (1)
- `renderer/tasks/pisi-task-clipboard.mjs`: `settlePisiPastedTasks` (2)
- `renderer/tasks/pisi-task-detail.mjs`: `openPisiTaskDetail` (5)
- `renderer/tasks/pisi-task-diary.mjs`: `syncPisiDiaryTaskSectionIn` (4), `makePisiPendingDiaryRow` (1)
- `renderer/tasks/pisi-task-editing.mjs`: `flushPisiTaskTitles` (2), `updatePisiTaskFromEditor` (2), `deletePisiTaskFromEditor` (1), `replacePisiTaskTitlesFromEditor` (1), `getPisiTaskTrashId` (1), `rememberPisiTaskTrashId` (1), `forgetPisiTaskTrashId` (1), `wasPisiTaskCreatedInEditor` (1), `createPisiTaskInEditor` (2), `convertPisiBlockToTask` (3), `handlePisiTaskBoundaryKey` (1)
- `renderer/tasks/pisi-task-history.mjs`: `capturePisiTaskHistoryState` (1), `restorePisiTaskHistoryState` (1), `makePisiTaskHistoryKey` (1)
- `renderer/tasks/pisi-task-panel.mjs`: `renderPisiTaskPanel` (1), `mountPisiTaskPanel` (1), `renderPisiTaskSurface` (1)
- `renderer/tasks/pisi-task-quick-add.mjs`: `openPisiQuickAddModal` (1)
- `renderer/tasks/pisi-task-store.mjs`: `getPisiTasks` (12), `getPisiTask` (12), `isPisiTaskStoreReadOnly` (4), `isPisiTaskStoreLoaded` (3), `loadPisiTaskStore` (3), `rememberPisiTaskRecords` (1)
- `renderer/tasks/pisi-task-workspace.mjs`: `openPisiTaskWorkspace` (2), `renderPisiTaskWorkspaceTab` (1)
- `renderer/tree/pisi-project-reload.mjs`: `capturePisiProjectWorkspace` (1), `restorePisiProjectWorkspace` (1)
- `renderer/tree/pisi-project.mjs`: `MAP_ZOOM_STEP` (1), `MAP_ZOOM_MIN` (1), `MAP_ZOOM_MAX` (1), `MAP_ZOOM_HOLD_INTERVAL` (1), `suppressNextFileSystemRefresh` (12), `shouldSuppressFileSystemRefresh` (1), `refreshCurrentProjectTree` (9), `showProjectModal` (2), `hideProjectModal` (1), `chooseAndLoadProject` (1), `loadProject` (3), `isCurrentPisiTreeRootRender` (1), `renderFolderTree` (1)
- `renderer/tree/pisi-tree-dnd.mjs`: `bindFileTreeRootDropZone` (1), `createTreeNode` (2)
- `renderer/tree/pisi-tree-view.mjs`: `handleDeletedNodeFromTree` (1), `findTreeNodeByPath` (3), `getDirectTreeChildrenContainer` (2), `rememberExpandedPathsUnder` (1), `refreshActiveMapTreeBranch` (9), `findTreeNodeByPisiId` (1), `ensureTreeChildrenContainer` (1), `setTreeNodeLevelRecursive` (1), `dedupeTreeNodeByPisiId` (1), `animateTreeRow` (3), `appendTreeItemToContainer` (1), `makeTreeItemFromCreateResult` (1), `updateTreeItemAfterRename` (4), `normalizeClientPath` (1), `sameClientPath` (4), `findMapNodeBoxByPath` (1), `animateMapBox` (3), `updateOpenMapNodeAfterRename` (4), `appendMapNodeBox` (2), `createNodeUnderMapFromTree` (1), `selectTreeFile` (2), `startRenameSelectedTreeFile` (1), `startRenameTreeFile` (2), `loadFolderChildren` (2), `makeTreeItemFromMapNode` (1), `getTreeRolesFromEdge` (1), `buildMapNodeTreeItems` (1), `loadSyntheticTreeChildren` (1), `loadMapTreeChildren` (2)
