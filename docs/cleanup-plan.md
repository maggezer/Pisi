# Pisi — Kod temizliği planı

Durum: CL1–CL8 yapıldı (14-12-2026). Fonksiyon fonksiyon kararlar ve kanıtlar:
[`cleanup-functions.md`](cleanup-functions.md).

Amaç: uygulamanın davranışını ve görünümünü değiştirmeden kullanılmayan dosyaları, kayıtları, metinleri ve kuralları kaldırmak.
Her faz ayrı bir PR'dır (CLAUDE.md kural 1). Her PR'da `npm run validate` geçer; arayüze dokunan fazlarda `xvfb-run -a npm run test:e2e`
de geçer. CSS fazında TV10 görünüm parmak izi önce ve sonra alınır. Her faz `pisi-update.md`'ye tarihli bir girişle yazılır.

## 1. Tarama sonucu (13-12-2026, `main` 52bd925)

Nasıl tarandı: `main.mjs`, `renderer/bootstrap.mjs`, `preload.js` ve `mobile/src/main.mjs`'ten import ağacı çıkarıldı. İki
manifestteki 1.186 global kaydın her biri bütün üretim kodunda, testlerde ve scriptlerde arandı. CSS sınıfları, locale metinleri,
`assets/` dosyaları, `scripts/`, `docs/` ve bağımlılıklar kodda arandı. Bulunanlar elle doğrulandı. Dinamik adlar ayrıca kontrol edildi:
`assets/toolbar/<ad>.svg`, `icons.json`'daki emoji ikonları ve `project-read-worker.js` (Worker ile yükleniyor).

Temiz çıkanlar (dokunulmayacak):

- Mobil `src/` içinde öksüz modül yok. `memory-driver` ve `node-fs-driver` testlerde kullanılıyor.
- `scripts/electron-*-e2e.mjs` dosyalarının hepsi `test:e2e`, CI ya da bir başka E2E üzerinden çalışıyor.
- `package.json`'daki bütün geliştirme bağımlılıkları kullanılıyor.
- Eski görev modelinin (`missionIndex`, `sync-projection`, Inbox) ve eski düz temanın (`light-theme`) kodu zaten kaldırılmış.

## 2. Fazlar

Fazlar az riskliden çok riskliye doğru sıralanmıştır.

### CL1: Ölü dosyalar, varlıklar ve boş sarmalayıcılar (düşük risk) — yapıldı (14-12-2026)

- `assets/editor-paint.svg`, `editor-table.svg`, `editor-text.svg`, `assets/todo/completed.svg`, `filter.svg`, `status-filter.svg`,
  `workspace.svg`, `assets/pisi-source.png` (yaklaşık 252 KB). Hiçbir kod, CSS, `icons.json` ya da build ayarı bunlara başvurmuyor.
- `pinegrow.json`: Pinegrow editörünün ayarı. Gösterdiği `dev/toolbar-lab.html` ve `css/theme.css` depoda yok.
- `main/functions/sync-client-actions.js`: S5'ten beri hiçbir dosya import etmiyor (motor `shared/sync-actions.mjs`'i doğrudan kullanıyor).
- `renderer/productivity/pisi-date-parser.mjs`: yalnız `tests/shared-desktop-wrappers.test.mjs` import ediyor. Testteki ilgili satır da
  kalkar. Kalkınca `renderer/productivity/` klasörü boşalır.
- Yalnız `shared/`'dan aldığını aynen dışa veren üç sarmalayıcı: `main/functions/wiki-link-core.js` (tek kullanıcısı
  `wiki-link-store.js`), `renderer/editor/pisi-wiki-link-core.mjs` (`pisi-wiki-links`, `pisi-block-editor`, `pisi-node-editor`),
  `renderer/map/pisi-map-collapse-core.mjs` (`pisi-map-hub-interactions`, `pisi-map-interactions`). Kullanıcıları
  `shared/wiki-link-core.mjs` ve `shared/map-view.mjs`'i doğrudan import eder. `tests/shared-desktop-wrappers.test.mjs` ve
  `tests/pisi-map-collapse-core.test.mjs` shared modülü sınar ya da `tests/shared-*` testlerine katılır. Hiçbiri global kayıt değildir.
  İçinde kendi kodu olan sarmalayıcılar kalır: `sync-client-engine.js`/`sync-client-http.js` (Node varsayılanları), `document-store.js`,
  `path-security.js`, `pisi-search-core.mjs` (kayıtlı global bağlamalar).
- `scripts/check-architecture.js`: var olmayan `renderer/tags/pisi-todo-third-*` dosyaları için konmuş 650 satır sınırı kalkar.
- CLAUDE.md'de bu dosyaların adları güncellenir.

### CL2: Üretimde ölü kod (düşük-orta risk) — yapıldı (14-12-2026)

[`cleanup-functions.md`](cleanup-functions.md) §1, 105 bildirim. Hepsinin kodu tek tek okundu:

- **Sil (48, ~750 satır):** eski sekmeli Word/Paint/Excel araç çubuğu kurucuları (`pisi-editor-paint.mjs`), eski `map.edges`
  tek-ebeveyn kuralı (`filesystem-core.js`, `pisi-map-interactions.mjs`), `savePisiNodePropertiesStable` zinciri
  (`property-schema-store.js`, ~190 satır), kullanılmayan Sheet yardımcıları, `getAllNodeDocsInMap` ve öteki çağrılmayan yardımcılar.
- **Sil + test (21, ~270 satır):** yalnız kendi testi kalan fonksiyonlar. Sürüm 1 `todo.*` dilbilgisi (aşağıda CL3), eski
  `task_source_…` kimliği (`shared/ids.mjs`), NaN döndüren eski formül sarmalayıcıları (`formula.test.js` `*Result` sürümlerine çevrilir).
- **Üretimde kullan (3):** `isPisiTaskShortcutMarker`, `PISI_SYNC_PROTOCOL_VERSION`, `PISI_SYNC_DEFAULT_MAX_BLOB_BYTES`. Aynı kural
  başka yerde elle tekrarlanıyor; tekrar bu tanımla değiştirilir.
- **Silindi (3):** `duplicatePisiBlock`, `deletePisiBlock`, `copyPisiBlockReference`. Arayüzde girişleri yoktu; kullanıcı kararıyla
  testleri ve E2E adımlarıyla birlikte kaldırıldı (13-12-2026).
- **İncele (2):** `stripPisiTaskBlocks` ve onun kullandığı `isDiarySection`, `makePisiSyncConflictContent` ile karşılaştırılır.
- **Kalsın (27):** test ya da E2E kancaları, sürüm aracı, test sürücüleri ve verisi. **Sadeleştir (1):** okunmayan `installedBridge` değişkeni.

### CL3: Görev sürüm 1 dilbilgisinin yalnız testlerde kalan parçaları (orta risk) — yapıldı (14-12-2026)

`shared/task-model.mjs` ve `shared/task-views.mjs` içinde üretimden erişilemeyen sürüm 1 işlevleri (CL2'nin parçası, ayrı PR):
`normalizePisiTaskRecord`, `normalizePisiTaskSource`, `normalizePisiFirstClass*` (4), `formatPisiTodoTag`, `parsePisiTodoIsoDate`,
`parsePisiTaskPriority`, `parsePisiTaskDueDateFromTag`, `getPisiTodoStatusOption`, `parsePisiTodoTagValue`, `matchesPisiTodoFilter`,
`getPisiTodoDateBucket`, `getPisiTodoFilterOption`. `getPisiTaskWorkOrder` ve `getPisiTaskDaysLeft` üretimden erişiliyor, kalır.

- **Kalan:** `.pisi/tasks.json` sürüm 1 dosyalarını **okuyan** yol (`task-store.js`: "Versions 1 and 2 are read") ve masaüstü ile mobilin
  kullandığı her şey. Silmeden önce her işlev için masaüstü, mobil ve `shared/` içinde dolaylı kullanım da (aynı modül içinden) denetlenir.
  Bir işlevin tek kullanıcısı silinen başka bir işlevse o da silinir.
- `scripts/generate-project-fixture.mjs`'in sürüm 1 görev kipi kalkar; üreteç her zaman sürüm 2 yazar ve `taskModel` seçeneği kalkar. `taskModel` vermeyen çağıranlar
  (harita ölçümü, senkron aktarım ölçümü ve benzerleri) bir kez gözden geçirilir.
- Kalkan testler: `tests/todo-tag.test.js`, `tests/pisi-todo-blocks.test.mjs`, ayrıca `shared-task-model`, `shared-task-views` ve
  `project-fixture-generator` testlerinin sürüm 1 bölümleri.
- Doğrulama: kök `npm test` (`mobile-desktop-compat` dahil), `npm --prefix mobile run validate`, görev E2E'leri.

### CL4: Kullanılmayan locale metinleri (düşük-orta risk) — yapıldı (14-12-2026)

- `locales/lang-tr.json` / `lang-eng.json`: 1.588 metnin yaklaşık 138'i kodda geçmiyor. Bunların çoğu eski "Mission", "Diary sync",
  "parent/stream" bağlantı ve görev indeksi iletileridir.
- `locales/ui-translations.json`: 186 metnin yaklaşık 29'u kodda geçmiyor (To-do çalışma alanı, Planlama, Eksik bağımlılık vb.).
- Her aday tek tek doğrulanır: `{value}` parçaları ve birleştirilerek kurulan metinler aranır, ana süreç hata iletileri de taranır.
  TR ve ENG birlikte silinir (`check:i18n`).
- Uygulama: adaylar önce düz metin olarak, sonra kaynak ağacından (şablon metinleri, `?:` ve `||` seçenekleri, `+` zincirleri)
  kurulan kalıplarla arandı. Kalıpla eşleşen 15 metin kaldı (bütünlük iletileri, örn. `Aynı ${tür} kimliği …`, ve
  `${biçim} dışa aktar` düğmeleri). Silinen: `lang-*.json`'dan 147, `ui-translations.json`'dan 29 metin.

### CL5: Kullanılmayan CSS kuralları ve yama dosyası (orta risk, görünüm) — yapıldı (14-12-2026)

- Yaklaşık 51 sınıf hiçbir JS ya da HTML'de geçmiyor: `pisi-third-*` (eski görev planlama/bağımlılık görünümü), `pisi-word-*`,
  `pisi-office-table-*`, `map-edge-delete-*`, `pisi-tags-list`, `pisi-tag-filter-chip` vb. Yalnız bu sınıflara bağlı kurallar silinir.
  Başka seçicilerle paylaşılan kurallarda yalnız ölü seçici çıkar.
- `renderer/map/pisi-map-toolbar-layout-fix.{mjs,css}`: ayrı yüklenen bir yama dosyası. Kuralları sahibi olan tembel
  `pisi-map-right-panel.css`'e taşınır, modül ve kaynağı regex ile okuyan `tests/mindmap-toolbar-layout-source.test.js` kalkar. Yerine
  davranış ölçümü gelir: harita E2E'sinde araç çubuğu düzeni.
- TV10: önce ve sonra `PISI_APPEARANCE_FINGERPRINT` ile Tezhip E2E'leri çalıştırılır, `compare-appearance-fingerprint.mjs` fark
  göstermemelidir.
- Uygulama: `styles/` ve tembel CSS'teki 1.013 sınıftan 59'u kaynakta ne düz ne de `önek-${…}` biçiminde geçiyordu. Bunlardan
  dördü (`pisi-diary-task-marker`, `pisi-diary-task-text`, `pisi-diary-managed-meta`, `has-parent`) eski günlüklerin dosyaya yazılmış
  yönetilen bölümünde durur; eski günlükler açılınca hâlâ çizildiği için kaldı. Öteki 55 sınıfın 87 kuralı silindi, iki kuraldan yalnız
  ölü seçici çıktı; ardından sonraki bir kuralla tamamen ezilen ilk `.pisi-ribbon-btn-canvas` kuralı da kalktı. Harita araç çubuğunun
  düzeni panellerin Tezhip E2E'sinde ölçülür (`electron-tezhip-panels-e2e.mjs`).

### CL6: Biten geçişlerin tek seferlik araçları (düşük risk) — yapıldı (14-12-2026)

- `scripts/css-theme-cleanup.mjs` (`dead`/`fold`/`regate`): TK0–TK4 bitti, düz temalar yok. Bu araç ve `css-cascade-core.mjs` içinde
  yalnız onun kullandığı parçalar (`PISI_REGATE_FACTS` vb.) kalkar.
- `css-move-check.mjs`, `css-theme-states.mjs`, `compare-appearance-fingerprint.mjs` kalır, çünkü `styles/README.md` CSS taşımak için
  bunları kullanıyor. `postcss` bağımlılığı bu yüzden kalır.
- Yapılan: `css-theme-cleanup.mjs` (713 satır) silindi. `css-cascade-core.mjs` 1.132 satırdan 572'ye indi: `findPisiDeadDeclarations`,
  `planPisiThemeFold`, `planPisiThemeRegate`, `makePisiSkinGatedSelector`, `makePisiSplitSelector`, `makePisiToneVariableName`,
  `comparePisiRulePrecedence`, `PISI_SKIN_GATE` ve yalnız onların kullandığı iç fonksiyonlar kalktı. `css-move-check.mjs`'in araçtan
  aldığı üç yardımcı (`listPisiStylesheets`, `readPisiElementKnowledge`, `readPisiSurfaceDom`) değişmeden `css-project-model.mjs`'e
  taşındı. `tests/css-cascade-core.test.mjs` kalan işlevlerin beş testini tutar. Denetim: `css-move-check.mjs` eski ve yeni hâliyle
  aynı girdilerde (`main`'e karşı değişiklik yok; yapay bir sıra değişikliği, `--dom` ile) aynı çıktıyı verdi.

### CL7: Global yüzeyin ve export'ların daraltılması (orta risk, mekanik, en büyük faz) — yapıldı (14-12-2026)

- [`cleanup-functions.md`](cleanup-functions.md) §2: **360 kayıt** yalnız kendi dosyasında kullanılıyor ve hiçbir test ya da E2E
  dokunmuyor. Kayıt nesnesinden ve manifestten çıkar; fonksiyon modül içinde kalır. Her satırda onu çağıran fonksiyonlar yazılı.
- §3: testlerin (70) ya da E2E'nin (51) dokunduğu 121 kayıt global kalır.
- §4: başka dosyanın import etmediği 551 `export`'un 329'u testsizdir; bunlarda yalnız `export` kalkar.
- Klasör klasör ilerlenir: editor, map, shell+tree, tags+tasks, data+portability+sync, main. Gerekirse birkaç PR'a bölünür.
- Kazanç: daha küçük global ad alanı, daha kısa manifest ve `runtime-globals.d.ts`, çakışma riski daha az.
- İlerleme: liste her PR'dan önce bugünkü koddan yeniden çıkarılır. Bir kayıt, adı kendi dosyası dışında hiçbir üretim
  dosyasında, testte, betikte ya da E2E'de geçmiyorsa ve kendi dosyasında yerel olarak tanımlıysa globalden çıkar. 14-12-2026
  taraması: 1.149 kaydın 361'i.
    - `renderer/editor` — yapıldı (14-12-2026): 26 dosyadan 101 kayıt. Yalnız kayıt için konmuş `export`'lar da kalktı. Bağlaması
      boşalan üç modül (`editor.note-heading`, `editor.clipboard`, `editor.block-drag`) adlarını boş bir nesneyle kaydetmeye devam
      eder.
    - `renderer/map` — yapıldı (14-12-2026): 11 dosyadan 42 kayıt. Bağlaması boşalan `map.touch` ve `map.key` de adlarını boş bir
      nesneyle kaydeder.
    - `renderer/shell` ve `renderer/tree` — yapıldı (14-12-2026): 12 dosyadan 57 kayıt (shell 38, tree 19). Bağlaması boşalan
      `shell.diagnostics` adını boş bir nesneyle kaydeder.
    - Kalanlar tek PR'da — yapıldı (14-12-2026): `renderer/` altındaki öteki klasörler (tags 22, portability 17, sync 14, data 12,
      core 8, search 6, tasks 6, navigation 1, calendar 1) ve `main/functions` (74). Bunların 4'ü başka bir adın takma adıydı
      (`project-integrity.js`, `property-schema-mutations.js`) ve elle kaldırıldı. Toplam 161 kayıt. Bağlaması boşalan iki renderer ve
      yedi main modülü adını boş bir nesneyle kaydeder.
- §4'ün güncel hâli (14-12-2026 taraması): `main/`, `renderer/` ve `shared/` içinde adı başka hiçbir dosyada (üretim, test, betik,
  E2E, mobil) geçmeyen 292 `export`'ta yalnız `export` sözcüğü kalktı (104 dosya; 74 main, 173 renderer, 45 shared). Her biri kendi
  dosyasında hâlâ kullanılıyor (`no-unused-vars` bulgu vermedi). Namespace import'larının hepsi adla okunuyor; adı dizgiyle okuyan
  tek test (`shared-reminder-schedule.test.mjs`) adları açıkça yazıyor.
- Sonuç: bu son PR'da renderer manifesti 669 → 582, main manifesti 280 → 206 kayıt oldu; CL7 boyunca bütün projede 1.149 kaydın
  361'i globalden çıktı.

### CL8: Belgeler (düşük risk) — yapıldı (14-12-2026)

- `pisi-update.md` (3.424 satır, 182 giriş) aya göre bölündü. Kökte yalnız içinde bulunulan ay kalır (Aralık 2026, 82 giriş); önceki
  aylar `docs/changelog/YYYY-MM.md` dosyalarındadır (`2026-07`, `2026-09`, `2026-10`, `2026-11`). Taslaktaki "son 3 ay" yerine tek ay
  seçildi: son 3 ay yine 3.000 satırın üstündeydi. Ay değişince geçen ayın girişleri `docs/changelog/`'a taşınır (CLAUDE.md kural 6).
  Taşıma metni değiştirmedi: satırlar sıralanıp karşılaştırıldı, giriş sayısı aynı.
- Tamamlanan planlar kısaldı: `theme-removal-plan.md` 352 → 111 satır, `project-merge-plan.md` 221 → 185 satır. Kararlar (R1–R8),
  değişmez kurallar (BV1–BV8), TV10 görünüm parmak izi (§3.3) ve kodun başvurduğu bütün bölüm adları kaldı; faz faz yapılacaklar
  kısa "yapıldı" özetine indi. `task-plan.md`, `sync-plan.md` ve `mobile-plan.md` kurallar (GV, SV) içerdiği için dokunulmadı.
- Hiçbir yerden başvurulmayan dört mimari belge silindi: `bases-lite-hardening.md`, `global-search-navigation.md`,
  `operational-map.md`, `rebuildable-index-architecture.md`. Onlara yalnız eski changelog girişleri değiniyordu.
- CLAUDE.md'deki dosya yolları denetlendi: hepsi var ya da kaldırıldığı açıkça yazılı. Tek düzeltme: mobil büyük proje ölçümünün
  sonucu (`large-project-timing.json`) depoda değil, CI artifact'ındadır.

## 3. Kapsam dışı

- Kaynağı regex ile okuyan 35 test dosyasının davranış testine çevrilmesi. Yalnız dokunulan dosyalarınki çevrilir (kural 3).
- Kullanıcı verisinin biçimi. Hiçbir faz `.node`, `.map` ya da `.pisi/` biçimini değiştirmez; sürüm 1 görev dosyası okunmaya devam eder.
- Sürüm numarası.
