# Proje birleştirme planı (PB0–PB4)

Ayarlar → **"Başka bir Pisi projesini bu projeye ekle"**: seçilen bir Pisi proje klasörünün bütün içeriği (notlar, haritalar, günlükler, görevler, ilişkiler, özellikler, ekler, not geçmişi) açık projeye tek bir atomik mutation ile eklenir. Kaynak klasöre dokunulmaz. Senkron bunu sıradan yerel değişiklik olarak gönderir; telefonda bir şey yapmak gerekmez.

Durum: tamamlandı. Plan 30-11-2026'da onaylandı (kararlar §6), PB0–PB4 01-12-2026'da bitti. Belge temizlikte (CL8, 14-12-2026)
kısaltıldı: kurallar (§2), hedef davranış (§3), mimari (§4) ve sözleşmeler (PB2) aynen kaldı, fazlar kısa özetlere indi; ayrıntılar
git geçmişinde, `docs/changelog/2026-11.md`'de ve `pisi-update.md`'nin 01-12-2026 girişlerindedir.

## 1. Otoriteler ve birleştirmedeki karşılıkları

Bir projenin bilgisi birçok otoriteye dağılmıştır (`pisi-definition.md` "Canonical otorite matrisi"). Atomik mutation
(`docs/atomic-mutations.md`) yeni yolları "önceden yoktu" diye kaydettiği için büyük bir ekleme tek mutation olabilir: yarıda kalırsa
geri alma eklenen her şeyi siler. Masaüstü senkronu eklenen dosyaları sonraki turda akışlı gönderimle yollar.

| Otorite                                                                                                                                | Birleştirmede                                                                                                                            |
| -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `*.node` + `inv_<başlık>__<node-id>/` (görsel, dosya, paint, sheet)                                                                    | Kopyalanır. Kimlikler UUID olduğu için farklı projelerde çakışmaz.                                                                       |
| `*.map` + `nd_<başlık>__<map-id>/` (fiziksel alt notlar)                                                                               | Kopyalanır. `map.references[].path` proje köküne göre yol taşır; hedef klasöre göre yeniden yazılır.                                     |
| `diary/YYYY-MM-DD.node`                                                                                                                | **Aynı gün iki projede de olabilir.** Elle taşımada en büyük kayıp riski burada; birleştirilir (§3.4).                                   |
| `.pisi/tasks.json` (sürüm 2)                                                                                                           | Kayıtlar birleştirilir. Görev yeri `noteId` ya da `diaryDate`; ikisi de birleştirmeden sonra geçerli kalır.                              |
| `.pisi/relationships.json`                                                                                                             | Kayıtlar birleştirilir. Uçlar yalnız kaynak notlarıdır, yani iki proje arasında çapraz kenar yoktur.                                     |
| `.pisi/properties.json`                                                                                                                | Tanımlar birleştirilir. Kimlik ad+türden belirlenimci üretildiği için (`makeDeterministicPropertyId`) aynı ad ve tür aynı kimliği verir. |
| `.pisi-views.json`, `.pisi-templates.json`                                                                                             | Kimliğe göre birleştirilir.                                                                                                              |
| `.pisi-history/<node-id>/`                                                                                                             | Kopyalanır.                                                                                                                              |
| `.pisi/trash/`, `.pisi-history/stores/`, `.pisi/mutations/`, `.pisi/reminder-state.json`, `.pisi.lock`, `.pisi-sync/`, `*.pisi-backup` | Alınmaz (§3.6).                                                                                                                          |

## 2. Değişmez kurallar (BV)

- **BV1 · Kaynak salt okunur:** Kaynak klasöre hiçbir şey yazılmaz: kilit, günlük, geçmiş, senkron durumu dahil. Kaynağın senkron alanı ve eşleşmeleri olduğu gibi kalır.
- **BV2 · Hep ya da hiç:** Uygulama tek bir atomik mutation'dır (`project.merge.apply.v1`). Yarıda kesilirse proje birleştirmeden önceki hâline döner (fault injection ile sınanır).
- **BV3 · Önce önizleme:** Hiçbir şey yazılmadan önce aynı saf planlayıcı bir rapor üretir: kaç not, harita, günlük günü, görev, ilişki ve ek; boyut; çakışmalar. Kullanıcı raporu görüp onaylar. Uygulama, önizlemeden sonra kaynak ya da hedef değiştiyse durur ve önizlemeyi yeniler.
- **BV4 · Sessiz kayıp yok:** Okunamayan ya da bozuk bir kaynak otoritesi (`tasks.json`, `relationships.json`, `properties.json`) birleştirmeyi durdurur; boş sayılmaz. Hedefte okunamayan otorite de aynı şekilde durdurur (V7: okunamayan dosya ezilmez).
- **BV5 · Kimlik çakışması:** Kaynak ile hedefte aynı `node_`/`map_`/`task_`/`edge_` kimliği varsa (kaynak, hedefin bir kopyası ya da yedeğiyse) birleştirme **reddedilir** ve kaç kimliğin çakıştığını söyler. Yeni kimliklerle kopya alma yapılmayacak (karar §6).
- **BV6 · Görev kuralları:** Görevler `shared/task-model.mjs` ile normalize edilir. Değişen her günün günlük görev bölümü `shared/task-diary.mjs` kuralından yeniden üretilir (GV15 ile aynı baytlar). Bir görevin tek bloğu olur.
- **BV7 · Senkron:** Senkron metadata'sı ne okunur ne yazılır (SV2). Birleştirme senkronu sıfırlamaz. Eklenen dosyalar sıradan yerel değişikliktir; telefon bir şey yapmadan alır.
- **BV8 · Sonunda denetim:** Birleştirmeden sonra Project Integrity çalışır ve yeni bulgu üretmemelidir. Kaynakta zaten olan bulgular raporda "kaynaktan geldi" diye ayrılır.

## 3. Hedef davranış

### 3.1 Akış

1. Ayarlar → Proje bölümü → **"Başka bir Pisi projesini bu projeye ekle"**.
2. Önce açık belgelerin bekleyen kayıtları yazılır (`flushPisiPendingSaves`).
3. Klasör seçilir (`project.merge.source.choose.v1`; testte `PISI_TEST_MERGE_SOURCE_DIR`).
4. Önizleme gösterilir (`project.merge.inspect.v1`, query). Durduran sorunlar kırmızı, uyarılar sarı gösterilir. Hedef klasör adı burada düzenlenebilir (§3.2).
5. Yedekleme klasörü tanımlıysa önce **otomatik yedek** alınır (var olan `external-backup`); bu adım atlanamaz ve yedek alınamazsa birleştirme başlamaz. Yedek klasörü tanımlı değilse önizlemede uyarılır.
6. **Ekle** → `project.merge.apply.v1` çalışır; ilerleme şeridi gösterilir (`pisiNotifyProgress`).
7. Bittiğinde Explorer, görev deposu, ilişkiler, takvim ve arama dizini yenilenir. Project Integrity çalışır. Sonuç penceresi neyin eklendiğini ve nereye konduğunu gösterir.

### 3.2 Dosyalar nereye gider

Önerilen varsayılan: kaynak projenin notları ve haritaları hedefte **`<kaynak klasör adı>/`** alt klasörüne gider. Ad çakışırsa `… (2)` olur.

- Böylece ad çakışmaları kaynak projenin kendi içinde kalır ve birleştirilen içerik ayrı durur.
- Kaynaktaki alt klasör yapısı korunur.
- `map.references[].path` yeni klasöre göre yeniden yazılır.
- Not ve harita yan klasörleri (`inv_`, `nd_`) dosyalarıyla birlikte taşınır; adları değişmez, çünkü başlık ve kimlik aynı kalır.

Seçenek: "Köke ekle". Bu seçenekte ad çakışmaları uygulamanın kendi kuralıyla çözülür:

- Not ve harita dosyasının adı `Başlık__<kimlik>.node` olur (`shared/document-naming.mjs` `getPisiPhysicalFileName`). Görünen başlık ve yan klasör adı değişmez, çünkü yan klasör adı zaten kimliği taşır.
- Sıradan dosya `ad (2).uzantı` olur.
- Aynı adlı kullanıcı klasörlerinin içeriği birleşir.
- Karşılaştırma büyük küçük harfe duyarsızdır (Windows ve macOS).
- Taşınan yollar `map.references[].path` ve `relation` değerlerinde yeniden yazılır.

### 3.3 Görevler, ilişkiler, özellikler

- **Görevler:** Kaynak kayıtları hedef `tasks.json`'a eklenir. Bağımlılıklar kaynak içinde kaldığı için geçerlidir. `manualOrder` korunur. Hatırlatması olan gelecek görevler hedefte de hatırlatır (masaüstü ve telefon).
- **İlişkiler:** Kaynak kayıtları eklenir. Graf kuralları (`relationship-store`) birleşik graf üzerinde yeniden doğrulanır; çapraz kenar olmadığı için yeni ihlal beklenmez. İhlal çıkarsa uygulama durur.
- **Özellikler:** Aynı kimlikli tanım tek kalır.
    - Aynı ad ama farklı tür (farklı kimlik) olursa kaynak tanım `Ad (Kaynak adı)` olur. Notlardaki okunabilir ad kopyası da buna göre yazılır.
    - `relation` değerleri not kimliği taşır; kimlikler değişmediği için geçerli kalır.
- **Görünümler ve şablonlar:** Kimliğe göre eklenir. Aynı kimlikte içerik farklıysa kaynaktaki yeni kimlik alır.

### 3.4 Aynı günün günlüğü

İki projede de `diary/2026-11-20.node` varsa:

- Hedefteki dosya ve kimliği kalır. Kaynağın görev bölümü dışındaki blokları, hedefin görev bölümünden hemen önce eklenir.
- Araya bir ayraç başlığı (başlık 2) girer: "‹Kaynak adı› projesinden" (metin uygulamanın dilindedir). Görev bölümü birleşik `tasks.json`'dan yeniden üretilir.
- Kaynak günlüğün yan klasöründeki ekler (görsel, dosya, paint, sheet) hedef günlüğün yan klasörüne kopyalanır; içerik adresli oldukları için çakışmaz.
- Kaynak günlüğün kimliği hedef günlüğün kimliğine eşlenir. Bu eşleme şu yerlere uygulanır:
    - kaynak notlardaki `pisi-wiki-link data-pisi-node-id`;
    - `relationships.json` uçları;
    - harita `nodes` ve `references` kayıtları;
    - `relation` özellik değerleri.
- Kaynak günlüğün not geçmişi alınmaz. Hedef günlüğün değişmeden önceki hâli not geçmişine "birleştirmeden önce" anlık görüntüsü olarak yazılır.
- Hedefte o gün yoksa kaynak günlük olduğu gibi `diary/`'ye kopyalanır. Günlükler alt klasöre değil, her zaman `diary/`'ye gider.
- Blok kimlikleri UUID'dir; görev bölümünün belirlenimci kimliği yeniden üretildiği için çakışmaz.

### 3.5 Bağlantılar

- Kimlikli bağlantılar (`data-pisi-node-id`) birleştirmeden sonra aynen çalışır.
- Eski içerikte yol taşıyan işaretler (`data-pisi-block-ref`, eski günlük yönetilen bölümü) yeniden yazılmaz; önizleme bunları sayar.
- Kimliksiz eski `[[Başlık]]` metinleri ve görev başlıklarındaki `[[Başlık]]` başlıkla çözülür. Hedefte aynı başlıklı not varsa bağlantı belirsizleşir (seçici açılır). Önizleme bu başlıkları sayar ve listeler; metne dokunulmaz.

### 3.6 Alınmayanlar

- Kaynağın çöp kutusu, otorite geçmişi (`.pisi-history/stores`), mutation günlükleri, hatırlatma sunum durumu, kilidi, eski senkron klasörü ve `.pisi-backup` dosyaları alınmaz.
- Proje kökündeki sıradan kullanıcı dosyaları (`.pdf`, resim vb.) seçilen klasöre kopyalanır.
- Sembolik bağlantı ve junction'lar reddedilir (path-security kuralı).

### 3.7 Durduran durumlar

Aşağıdakilerden biri varsa önizleme "Eklenemez" der ve nedenini yazar:

- Seçilen klasör hedefin kendisi, hedefin içinde ya da hedef onun içinde.
- Klasör bir Pisi projesi değil: ne `.pisi/` ne `diary/.pisi-diary` ne de `.node`/`.map` var.
- Kaynakta bitmemiş atomik mutation günlüğü var. Kullanıcıdan o projeyi bir kez Pisi'de açması istenir; kurtarma orada çalışır.
- Kaynakta ya da hedefte okunamayan otorite dosyası var (BV4).
- Kimlik çakışması var (BV5).
- Kaynağın `.pisi.lock` dosyası canlı başka bir Pisi sürecine ait.

## 4. Mimari

```text
renderer/portability/pisi-project-merge.mjs (Ayarlar bölümü, önizleme, onay, ilerleme, sonuç)
  → preload/domain client → 'pisi:domain-query' / 'pisi:domain-command'
  → main/functions/project-merge-domain.js
        project.merge.source.choose.v1, project.merge.inspect.v1, project.merge.apply.v1
  → main/functions/project-merge.js       (kaynağı salt okur, planı uygular, atomik mutation, ilerleme)
  → main/functions/project-merge-core.js  (SAF planlayıcı: listeler + otoriteler → işlem listesi ve rapor)
  → task-model / task-diary (shared), relationship-store, property-schema-core, document-naming (shared)
```

- `project-merge-core.js` saftır. Girdi olarak iki projenin dosya listesini ve otorite içeriklerini alır; çıktı olarak kopyalama, yeniden yazma ve birleştirme işlemleri ile raporu verir. Saat, rastgelelik ve yollar parametre olarak gelir. Bütün kurallar burada ve `tests/project-merge-core.test.mjs`'te sınanır.
- Dosya boyutu sınırı (`main/functions` ≤ 1100 satır) için çekirdek, uygulayıcı ve domain ayrı dosyalardır.
- Mobile dokunulmaz: biçim değişmiyor, telefon birleşik projeyi senkronla alır.

## 5. Fazlar (hepsi yapıldı)

### PB0 — Plan

Bu belge ve CLAUDE.md'deki kısa bölüm.

### PB1 — Saf planlayıcı (30-11-2026)

`main/functions/project-merge-core.js` (`planPisiProjectMerge`): kaynak doğrulama, kimlik çakışması, yer seçimi ve ad çakışması,
`map.references` yeniden yazımı, otoritelerin birleşimi, günlük birleşimi ve kimlik eşlemesi, rapor. Test
`tests/project-merge-core.test.mjs`: birleşik otoriteler masaüstü Project Integrity'sinden bulgusuz geçer, aynı girdi aynı planı verir.

### PB2 — Main servisi ve sözleşmeler (30-11-2026)

`project-merge.js` kaynağı salt okuyarak tarar, planı tek atomik mutation'da uygular ve ilerleme olayı üretir; değişen günlüklerin
önceki hâli not geçmişine girer. `project-merge-domain.js` üç sözleşmeyi kaydeder. Test `tests/project-merge-service.test.mjs`
(gerçek dosya sistemi; fault injection ilk yazmadan sonra, yarıda ve commit'ten hemen önce keser, sonuç her seferinde tam önceki
hâldir; kaynağın baytları değişmez, BV1). Sözleşmeler:

- `project.merge.source.choose.v1` (command) `{ projectFolder }` → `{ ok, canceled }` ya da `{ ok, sourceFolder, name }`. Seçilen klasör uygulama açık kaldıkça hatırlanır; öteki iki sözleşme yalnız böyle seçilmiş bir klasörü okur (`MERGE_SOURCE_NOT_CHOSEN`). Testte pencere yerine `PISI_TEST_MERGE_SOURCE_DIR`.
- `project.merge.inspect.v1` (query) `{ projectFolder, sourceFolder, placement?, folderName? }` → `{ ok, canMerge, blockers, warnings, summary, folder, placement, source: { folder, name }, fingerprint, backup: { folderSet } }`. Planlayıcının durduran durumlarına servisinkiler eklenir: `symlinks`, `folder-unreadable`, `too-many-entries` (200.000 girdi), `not-enough-space`, `relationship-invalid` (masaüstünün ilişki deposunun yazarken düşüreceği kayıt, BV4), `source-missing`. Yedek klasörü yoksa `no-backup-folder` uyarısı.
- `project.merge.apply.v1` (command) `{ projectFolder, sourceFolder, placement?, folderName?, fingerprint }` → `{ ok, folder, summary, warnings, stores, updatedPaths, atomic }` ya da `{ ok: false, code }`: `MERGE_BLOCKED`, `MERGE_PREVIEW_STALE` (yeni `preview` ile), `MERGE_BACKUP_FAILED`, `MERGE_TARGET_CHANGED`, `MERGE_RUNNING`. `updatedPaths` yeniden yazılan, var olan belgelerdir (birleşen günlükler); PB3 açıksa onları editörde yeniler.
- Bilinmeyen alan her üçünde `INVALID_FIELD` (`field` adıyla) döner.
- İlerleme `pisi:progress` olayıyla, `operation: 'merge'` olarak gider. Şeridin etiketi "Proje ekleme"dir (PB3, `PISI_PROGRESS_LABELS.merge`). Görevler commit'ten sonra `pisi:tasks-changed` (`source: 'merge'`) ile duyurulur.
- Parmak izi kaynağın her girdisini (yol, tür, boyut, zaman) ve okunan metinleri, açık projenin adlarını ve okunan metinlerini, yerleşim ile klasör adını kapsar. Açık projede yalnız ad ve metin sayılır; arka plandaki yazmalar (`.pisi/` içi, not geçmişinin içi) önizlemeyi eskitmez.
- Mutation içinde, yazmadan önce, planın oluşturacağı her yolun boş ve yeniden yazacağı her dosyanın önizlemedeki metinle aynı olduğu denetlenir (`MERGE_TARGET_CHANGED`).
- Kopyalar hedefin yanında geçici dosyaya yazılıp yeniden adlandırılır, böylece atomik günlük her yeni yolu kaydeder.

### PB3 — Ayarlar arayüzü (30-11-2026)

Ayarlar'da "Başka bir projeyi ekle" bölümü ve proje ekleme penceresi (`renderer/portability/pisi-project-merge.mjs`, lazy CSS, `z-index`
33000): kaynak, yer seçimi, önizleme (durduran nedenler kırmızı, uyarılar sarı, yedek notu), "Ekle" / "Vazgeç". "Ekle" önce bekleyen
kayıtları yazar ve açık projede Integrity'yi çalıştırır, sonra `project.merge.apply.v1`'i; eskiyen önizleme yenilenir. Başarıdan sonra
arama dizini, Explorer, görev deposu, takvim ve `updatedPaths` yenilenir, `pisi:project-merged` olayı gider. Integrity bulguları
"önceden vardı / kaynaktan geldi / yeni" diye ayrılır (BV8, `classifyPisiMergeFindings`). Saf kurallar
`pisi-project-merge-core.mjs` (`tests/project-merge-window-core.test.mjs`); E2E `scripts/electron-project-merge-e2e.mjs` (görevler,
takvim, harita, aynı günün günlüğü, ek, özellik, hatırlatma, kimlik çakışması ve bozuk `tasks.json` reddi), pencere katmanı
`electron-dialog-layering-e2e.mjs`.

### PB4 — Senkron ve telefon (01-12-2026)

S7 matrisinin 23. senaryosu (`scripts/sync-e2e-matrix.mjs`, kaynak `scripts/sync-e2e/merge-source.mjs`) eşleşmiş masaüstünde
arayüzden proje ekler ve şunları denetler: ekleme yalnız eklenen klasöre, `diary/`'ye ve `.pisi/` otoritelerine yazar; sunucuya her
dosya bir kez gider, alan ve eşleşme değişmez (BV7); telefon bütün görevleri, günlükleri ve haritayı alır, eklenen görevin
hatırlatması planlanır; kaynak değişmez (BV1); iki tarafta Integrity yeni bulgu vermez ve iki cihaz en çok 4 turda durulur. Cihazda
kabul `docs/sync-qa.md` §7.1 ve `docs/mobile-qa.md` §4. Bu fazda ölçüm üretecinin günlük yan klasörlerini oluşturmaması düzeltildi
(üretilen proje artık Integrity bulgusu vermez).

## 6. Verilen kararlar (30-11-2026)

1. **Dosyaların yeri:** Varsayılan `<kaynak adı>/` alt klasörüdür; "Köke ekle" seçenektir (§3.2).
2. **Aynı günün günlüğü:** Tek günlükte birleşir; araya "‹Kaynak› projesinden" ayracı girer (§3.4).
3. **Kimlik çakışması:** Reddedilir. Kopya olarak ekleme yapılmayacak (BV5).
4. **Otomatik yedek:** Yedek klasörü tanımlıysa birleştirmeden önce yedek zorunludur (§3.1).
5. **Kaynak proje:** Dokunulmadan kalır. Silme ya da çöp kutusuna taşıma seçeneği yoktur (BV1).
