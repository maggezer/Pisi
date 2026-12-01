# Proje birleştirme planı (PB0–PB4)

Ayarlar → **"Başka bir Pisi projesini bu projeye ekle"**: seçilen bir Pisi proje klasörünün bütün içeriği (notlar, haritalar, günlükler, görevler, ilişkiler, özellikler, ekler, not geçmişi) açık projeye tek bir atomik mutation ile eklenir. Kaynak klasöre dokunulmaz. Senkron bunu sıradan yerel değişiklik olarak gönderir; telefonda bir şey yapmak gerekmez.

Plan 30-11-2026'da onaylandı; verilen kararlar §6'dadır. Birden fazla modüle dokunduğu için kod yazılmadan önce onay beklendi (CLAUDE.md §5).

## 0. Çalışma biçimi

- Her faz ayrı dal ve tek PR'dır (PB0 belgesi PB1 ile aynı PR'da gelir). PR açıklamasında faz kodu (ör. `PB2`) ve neyin nasıl sınandığı yazılır.
- `npm run validate` geçer. Arayüze dokunan fazlarda `xvfb-run -a npm run test:e2e` de geçer.
- Saf kurallar doğrudan import eden `.mjs` testlerle, kullanıcı akışı `scripts/` altındaki CDP kalıbıyla Electron E2E'si olarak sınanır. Kaynağı regex ile okuyan yeni test yazılmaz.
- Yeni export edilen her bağlama `main/module-manifest.json` / `renderer/module-manifest.json`'a, her yeni metin TR ve ENG locale'e yazılır. Her faz `pisi-update.md`'ye tarihli girişle yazılır.

## 1. Bugünkü durum (incelenen kod)

- Projeden projeye aktarma yok. Yalnız Markdown dışa/içe aktarma var (`main/functions/portability.js`); o yol haritaları, ilişkileri, özellikleri ve ekleri taşımaz.
- Bir projenin bilgisi birçok otoriteye dağılmış durumda (`pisi-definition.md` "Canonical otorite matrisi"):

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

- Atomik mutation (`docs/atomic-mutations.md`) yeni yolları "önceden yoktu" diye kaydeder, değişen dosyaların ise önceki hâlini saklar. Büyük bir içe aktarma bu yüzden tek mutation olabilir: yarıda kalırsa geri alma eklenen her şeyi siler.
- Masaüstü senkronu her turda proje dosyalarını tarar. Mutation commit edilince eklenen dosyalar sonraki turda akışlı gönderimle gider (S6). Senkron uygulaması da aynı proje kuyruğunda çalıştığı için birleştirme ile senkron turu iç içe geçmez.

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

## 5. Fazlar

### PB0 — Plan (bu belge)

`docs/project-merge-plan.md`, CLAUDE.md'ye kısa bölüm. Kod yok.

### PB1 — Saf planlayıcı

- `main/functions/project-merge-core.js`: kaynak doğrulama, kimlik çakışması, yer seçimi ve ad çakışması, `map.references` yeniden yazımı, `tasks.json` / `relationships.json` / `properties.json` / görünüm / şablon birleşimi, günlük birleşimi ve kimlik eşlemesi, rapor.
- Test: `tests/project-merge-core.test.mjs`. Örnek iki proje `tests/fixtures/` altında kod ile üretilir (`scripts/generate-project-fixture.mjs` seçenekleri).
- Kabul: birleşik otoriteler masaüstü Project Integrity çekirdeğinden bulgusuz geçer; aynı girdi aynı planı verir.

### PB2 — Main servisi ve sözleşmeler

- `project-merge.js`: kaynağı salt okuyarak tarar (sembolik bağlantı reddi, boyut ve sayı), planı tek atomik mutation'da uygular, ilerleme olayları üretir. Hedef günlükler için birleştirme öncesi not geçmişi anlık görüntüsü alınır.
- `project-merge-domain.js`: üç `*.v1` sözleşmesi. Bilinmeyen alan reddedilir. Önizleme ile uygulama arasında kaynak ya da hedef değişirse uygulama durur (parmak izi).
- Test: `tests/project-merge-service.test.mjs` (geçici klasörlerle gerçek dosya sistemi). Fault injection: ilk yazmadan sonra, yarıda, commit'ten hemen önce kesilir; sonuç her seferinde tam önceki hâldir. Kaynağın baytları önce ve sonra aynıdır (BV1).

**Yapıldı (30-11-2026).** Sözleşmeler:

- `project.merge.source.choose.v1` (command) `{ projectFolder }` → `{ ok, canceled }` ya da `{ ok, sourceFolder, name }`. Seçilen klasör uygulama açık kaldıkça hatırlanır; öteki iki sözleşme yalnız böyle seçilmiş bir klasörü okur (`MERGE_SOURCE_NOT_CHOSEN`). Testte pencere yerine `PISI_TEST_MERGE_SOURCE_DIR`.
- `project.merge.inspect.v1` (query) `{ projectFolder, sourceFolder, placement?, folderName? }` → `{ ok, canMerge, blockers, warnings, summary, folder, placement, source: { folder, name }, fingerprint, backup: { folderSet } }`. Planlayıcının durduran durumlarına servisinkiler eklenir: `symlinks`, `folder-unreadable`, `too-many-entries` (200.000 girdi), `not-enough-space`, `relationship-invalid` (masaüstünün ilişki deposunun yazarken düşüreceği kayıt, BV4), `source-missing`. Yedek klasörü yoksa `no-backup-folder` uyarısı.
- `project.merge.apply.v1` (command) `{ projectFolder, sourceFolder, placement?, folderName?, fingerprint }` → `{ ok, folder, summary, warnings, stores, updatedPaths, atomic }` ya da `{ ok: false, code }`: `MERGE_BLOCKED`, `MERGE_PREVIEW_STALE` (yeni `preview` ile), `MERGE_BACKUP_FAILED`, `MERGE_TARGET_CHANGED`, `MERGE_RUNNING`. `updatedPaths` yeniden yazılan, var olan belgelerdir (birleşen günlükler); PB3 açıksa onları editörde yeniler.
- Bilinmeyen alan her üçünde `INVALID_FIELD` (`field` adıyla) döner.
- İlerleme `pisi:progress` olayıyla, `operation: 'merge'` olarak gider. Arayüzdeki şerit etiketi PB3'te eklenecek. Görevler commit'ten sonra `pisi:tasks-changed` (`source: 'merge'`) ile duyurulur.
- Parmak izi kaynağın her girdisini (yol, tür, boyut, zaman) ve okunan metinleri, açık projenin adlarını ve okunan metinlerini, yerleşim ile klasör adını kapsar. Açık projede yalnız ad ve metin sayılır; arka plandaki yazmalar (`.pisi/` içi, not geçmişinin içi) önizlemeyi eskitmez.
- Mutation içinde, yazmadan önce, planın oluşturacağı her yolun boş ve yeniden yazacağı her dosyanın önizlemedeki metinle aynı olduğu denetlenir (`MERGE_TARGET_CHANGED`).
- Kopyalar hedefin yanında geçici dosyaya yazılıp yeniden adlandırılır, böylece atomik günlük her yeni yolu kaydeder.

PB1'de bulunan iki hata da bu fazda düzeltildi:

- Birleşen günlüğün kimlik eşlemesi `relation` değerlerine uygulanmıyordu.
- `.git`, `node_modules`, `.tmp` ve `~$` dosyaları kopyalanıyordu.

### PB3 — Ayarlar arayüzü

- `renderer/portability/pisi-project-merge.mjs` (+ lazy CSS): Ayarlar'da bölüm, önizleme penceresi, hedef klasör adı, otomatik yedek, ilerleme, sonuç.
- Uygulamadan sonra Explorer, görev deposu, ilişkiler, takvim ve arama yenilenir; Integrity sonucu gösterilir.
- Locale TR/ENG, renderer manifest.
- E2E: `scripts/electron-project-merge-e2e.mjs`. İki gerçek proje kurulur: notlarda ve günlükte görevler, aynı gün iki günlük, ilişkili harita, ek dosyası, özellik. Senaryo birleştirip şunları denetler: görevler panelde ve takvimde, harita çizgileri, günlük tek ve iki içerikli, ek açılıyor, Integrity temiz, kaynak değişmemiş. Kimlik çakışması ve bozuk `tasks.json` reddi de sınanır. Pencere katmanı `electron-dialog-layering-e2e` ile denetlenir.

**Yapıldı (30-11-2026).**

- Ayarlar'da "Başka bir projeyi ekle" bölümü (`pisi-project-merge.mjs`, `pisi:render-settings-sections`; Yedekleme ile Proje bütünlüğü arasında). Düğme önce `flushPisiPendingSaves` çağırır, sonra klasörü seçtirir.
- Pencere Ayarlar'ın üstündedir (`z-index` 33000; onay ve bildirim şeritleri üstte kalır). İçinde kaynak, yer seçimi (klasör adı alanı; "Projenin köküne"), önizleme (sayılar, kırmızı durduran nedenler, sarı uyarılar, yedek notu), "Ekle" / "Vazgeç" vardır. Klasör adı yazılınca 400 ms sonra, yer değişince hemen önizleme yenilenir; sonraki istek kazanır.
- "Ekle":
    1. bekleyen kayıtlar yeniden yazılır;
    2. açık projede Project Integrity çalışır (önceki bulgular);
    3. `project.merge.apply.v1` çalışır;
    4. `MERGE_PREVIEW_STALE` ya da `MERGE_BLOCKED` gelirse önizleme yenilenip sarı iletiyle gösterilir; öteki hatalar pencerede ve bildirimde gösterilir.
- Başarıdan sonra şunlar yenilenir: arama dizini, Explorer, görev deposu (`loadPisiTaskStore({ force: true })`), takvimin günlük günleri. `updatedPaths` (ve ilişkiler ya da özellikler değiştiyse etkin harita) `reloadPisiWorkspaceAfterExternalChange` ile yeniden okunur. Ardından `pisi:project-merged` olayı gider.
- Project Integrity yeniden çalışır. Bulgular üçe ayrılır (`classifyPisiMergeFindings`, BV8): önceden vardı, kaynaktan geldi, yeni. Kaynağın bulguları `project.merge.apply.v1` yanıtındaki `sourceFindings`'tir (kaynak yalnız okunarak denetlenir). Eşleşme kod ve kimlikle, kimlik yoksa eklenen klasörün altındaki aynı yolla yapılır.
- İlerleme şeridinin etiketi "Proje ekleme"dir (`PISI_PROGRESS_LABELS.merge`).
- Saf kurallar `renderer/portability/pisi-project-merge-core.mjs` (`tests/project-merge-window-core.test.mjs`).
- E2E'nin kaynağı masaüstünün yaptığı projedir (`tests/fixtures/desktop-project`, özellik ve 14 Kasım metni eklenir); açık proje veri katmanıyla kurulur. Takvim Kasım 2026'ya çevrilip denetlenir. PDF açılışı `PISI_TEST_CAPTURE_EXTERNAL` günlüğüyle doğrulanır.

### PB4 — Senkron ve telefon

- `tests/sync-server-contract-desktop.test.mjs` ya da S7 matrisine bir senaryo: senkronlu masaüstünde birleştirme yapılır, telefon (mobil derleme) bütün notları, görevleri ve günlükleri alır. İki tarafta Integrity temiz, en çok 4 turda durulur.
- `docs/sync-qa.md` ve `docs/mobile-qa.md`'ye cihazda kabul maddesi.

**Yapıldı (01-12-2026).**

- S7 matrisine 23. senaryo (`scripts/sync-e2e-matrix.mjs`; matris artık 22 senaryo çalıştırır). Eşleşmiş masaüstünde bugünün günlüğü editörde açıkken Ayarlar → "Başka bir Pisi projesini bu projeye ekle" arayüzden çalışır (`desktop.mergeProject()`, klasör penceresi `PISI_TEST_MERGE_SOURCE_DIR`). Senaryo şunları denetler:
    - önizleme sayıları kaynağınkilerle aynı; sonuç penceresinde Integrity temiz; proje baştan yüklenmez, açık günlük yerinde yenilenir;
    - ekleme yalnız eklenen klasöre, `diary/`'ye ve `.pisi/` otoritelerine yazar, hiçbir dosya silinmez;
    - sunucuya eklenen ve birleşen her dosya **bir kez** gider, başka dosya gitmez; alan ve masaüstünün cihaz kaydı aynı kalır (BV7);
    - telefon bütün görevleri, bütün günlükleri ve aynı kimlikli tek bugünkü günlüğü alır; Pisi sekmesinde iki projenin günlük metni, Görevler sekmesinde eklenen görev görünür; eklenen görevin hatırlatması telefonda planlanır (§3.3); eklenen harita notlarıyla ve çizgileriyle çizilir, haritadan açılan notun görseli iner;
    - kaynak klasörün baytları değişmez (BV1); iki tarafta Integrity yeni bulgu vermez ve iki cihaz en çok 4 turda durulur.
- Kaynak proje `scripts/sync-e2e/merge-source.mjs`'tedir: ölçüm üreteci (iki harita, ilişkiler, iki görsel, sürüm 2 görevler, günlükler) ve mobil veri katmanıyla eklenen günlük satırı ve hatırlatmalı görev. Bugün ve yarın iki projede de günlüklüdür; o iki gün birleşir.
- Masaüstünde hatırlatma (§3.3): `scripts/electron-project-merge-e2e.mjs` kaynağa bir iki dakika sonrasına hatırlatmalı bir görev ekler; eklemeden sonra masaüstü onu planlar ve bildirimi gösterir.
- Cihazda kabul: `docs/sync-qa.md` §7.1 ve `docs/mobile-qa.md` §4 "Senkron ve eşleştirme".
- Bu fazda bulunan ve düzeltilenler:
    - Proje üreteci (`scripts/generate-project-fixture.mjs`) günlüklerin yan klasörünü (`inv_GG-AA-YYYY__…`) oluşturmuyordu; Project Integrity her günlük için `document-sidecar-missing` veriyordu. Böyle bir kaynak eklenince bulgu hedefe de geçiyordu. Üretilen proje artık hiç bulgu vermez (`tests/project-fixture-generator-v2.test.mjs` bütün raporu denetler).
    - Matrisin telefon denetimi, henüz inmemiş eki yalnız proje kökündeki notlar için "bekliyor" sayıyordu; alt klasördeki (eklenen projenin) notlarda eksik ek bulgusu sanıyordu.
    - `sync-server.yml` proje birleştirme dosyaları değişince de çalışır.

## 6. Verilen kararlar (30-11-2026)

1. **Dosyaların yeri:** Varsayılan `<kaynak adı>/` alt klasörüdür; "Köke ekle" seçenektir (§3.2).
2. **Aynı günün günlüğü:** Tek günlükte birleşir; araya "‹Kaynak› projesinden" ayracı girer (§3.4).
3. **Kimlik çakışması:** Reddedilir. Kopya olarak ekleme yapılmayacak (BV5).
4. **Otomatik yedek:** Yedek klasörü tanımlıysa birleştirmeden önce yedek zorunludur (§3.1).
5. **Kaynak proje:** Dokunulmadan kalır. Silme ya da çöp kutusuna taşıma seçeneği yoktur (BV1).
