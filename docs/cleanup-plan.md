# Pisi — Kod temizliği planı

Durum: taslak, onay bekliyor (13-12-2026). Hiçbir dosya silinmedi.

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

### CL1: Ölü dosyalar, varlıklar ve boş sarmalayıcılar (düşük risk)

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

### CL2: Hiç kullanılmayan global kayıtlar (düşük risk)

- `getPisiMapViewportStats` (`renderer/map/pisi-map-viewport.mjs`): fonksiyon ve kaydı silinir.
- `preparePisiPropertyDefinitionRewrite`, `resolveSubmittedPisiPropertyDefinition` (`property-schema-mutations.js`),
  `walkIntegrityProjectDocuments`, `collectPisiDocumentInventory` (`project-integrity.js`): fonksiyonlar dosya içinde kullanılıyor,
  yalnız global kayıtları ve manifest satırları kalkar.
- Yalnız testlerin kullandığı 7 kayıt (`setPisiTaskServiceClock`, `setPisiTaskServiceFaultHook` vb.) test kancasıdır ve kalır.

### CL3: Görev sürüm 1 dilbilgisinin yalnız testlerde kalan parçaları (orta risk)

`shared/task-model.mjs` (997 satır) ve `shared/task-views.mjs` içinde yalnız testlerin çağırdığı sürüm 1 işlevleri var:
`normalizePisiTaskRecord`, `normalizePisiTaskSource`, `normalizePisiFirstClass*`, `formatPisiTodoTag`, `parsePisiTaskPriority`,
`parsePisiTaskDueDateFromTag`, `getPisiTodoStatusOption`, `parsePisiTodoTagValue`, `matchesPisiTodoFilter`, `getPisiTodoDateBucket`,
`getPisiTodoFilterOption`, `getPisiTaskWorkOrder`, `getPisiTaskDaysLeft` ve yalnız bunların kullandığı sabitler.

- **Kalan:** `.pisi/tasks.json` sürüm 1 dosyalarını **okuyan** yol (`task-store.js`: "Versions 1 and 2 are read") ve masaüstü ile mobilin
  kullandığı her şey. Silmeden önce her işlev için masaüstü, mobil ve `shared/` içinde dolaylı kullanım da (aynı modül içinden) denetlenir.
  Bir işlevin tek kullanıcısı silinen başka bir işlevse o da silinir.
- `scripts/generate-project-fixture.mjs`'in sürüm 1 görev kipi kalkar ve varsayılan `taskModel: 2` olur. `taskModel` vermeyen çağıranlar
  (harita ölçümü, senkron aktarım ölçümü ve benzerleri) bir kez gözden geçirilir.
- Kalkan testler: `tests/todo-tag.test.js`, `tests/pisi-todo-blocks.test.mjs`, ayrıca `shared-task-model`, `shared-task-views` ve
  `project-fixture-generator` testlerinin sürüm 1 bölümleri.
- Doğrulama: kök `npm test` (`mobile-desktop-compat` dahil), `npm --prefix mobile run validate`, görev E2E'leri.

### CL4: Kullanılmayan locale metinleri (düşük-orta risk)

- `locales/lang-tr.json` / `lang-eng.json`: 1.588 metnin yaklaşık 138'i kodda geçmiyor. Bunların çoğu eski "Mission", "Diary sync",
  "parent/stream" bağlantı ve görev indeksi iletileridir.
- `locales/ui-translations.json`: 186 metnin yaklaşık 29'u kodda geçmiyor (To-do çalışma alanı, Planlama, Eksik bağımlılık vb.).
- Her aday tek tek doğrulanır: `{value}` parçaları ve birleştirilerek kurulan metinler aranır, ana süreç hata iletileri de taranır.
  TR ve ENG birlikte silinir (`check:i18n`).

### CL5: Kullanılmayan CSS kuralları ve yama dosyası (orta risk, görünüm)

- Yaklaşık 51 sınıf hiçbir JS ya da HTML'de geçmiyor: `pisi-third-*` (eski görev planlama/bağımlılık görünümü), `pisi-word-*`,
  `pisi-office-table-*`, `map-edge-delete-*`, `pisi-tags-list`, `pisi-tag-filter-chip` vb. Yalnız bu sınıflara bağlı kurallar silinir.
  Başka seçicilerle paylaşılan kurallarda yalnız ölü seçici çıkar.
- `renderer/map/pisi-map-toolbar-layout-fix.{mjs,css}`: ayrı yüklenen bir yama dosyası. Kuralları sahibi olan tembel
  `pisi-map-right-panel.css`'e taşınır, modül ve kaynağı regex ile okuyan `tests/mindmap-toolbar-layout-source.test.js` kalkar. Yerine
  davranış ölçümü gelir: harita E2E'sinde araç çubuğu düzeni.
- TV10: önce ve sonra `PISI_APPEARANCE_FINGERPRINT` ile Tezhip E2E'leri çalıştırılır, `compare-appearance-fingerprint.mjs` fark
  göstermemelidir.

### CL6: Biten geçişlerin tek seferlik araçları (düşük risk, kullanıcı kararı gerekli)

- `scripts/css-theme-cleanup.mjs` (`dead`/`fold`/`regate`): TK0–TK4 bitti, düz temalar yok. Bu araç ve `css-cascade-core.mjs` içinde
  yalnız onun kullandığı parçalar (`PISI_REGATE_FACTS` vb.) kalkar.
- `css-move-check.mjs`, `css-theme-states.mjs`, `compare-appearance-fingerprint.mjs` kalır, çünkü `styles/README.md` CSS taşımak için
  bunları kullanıyor. `postcss` bağımlılığı bu yüzden kalır.

### CL7: Global yüzeyin daraltılması (orta risk, mekanik, en büyük faz)

- 1.186 global kaydın 517'si yalnız tanımlandığı dosyada kullanılıyor. Bunların 136'sına testler ya da E2E scriptleri (CDP ile
  `window.…`) dokunuyor ve kalıyor. Geri kalan yaklaşık **381 kayıt** (renderer 300 civarı, main 80 civarı) modül içi fonksiyon olarak
  kalır; yalnız `registerModule`/`registerMainModule` nesnesinden ve manifestten çıkar.
- En çok olanlar: `pisi-editor-paint` (19), `pisi-node-preview` (18), `pisi-editor-document-ink` (15), `pisi-customizations` (14),
  `pisi-tree-dnd` (13), `pisi-tag-index` (13), harita (`edges`, `export`, `editing`).
- Önce `window[ad]`, `globalThis[ad]` ve dizeyle çağrı aranır. Klasör klasör ilerlenir (editor, map, shell+tree, tags+tasks,
  data+portability+sync, main). Gerekirse birkaç PR'a bölünür.
- Kazanç: daha küçük global ad alanı, daha kısa manifest ve `runtime-globals.d.ts`, çakışma riski daha az.

### CL8: Belgeler (düşük risk, kullanıcı kararı gerekli)

- `pisi-update.md` 3.424 satır (272 KB). Öneri: son 3 ayı tut, öncesini `docs/changelog/` altına yıl-ay dosyalarına taşı. Git geçmişi zaten
  her şeyi tutuyor.
- Tamamlanan planlar (`theme-removal-plan.md` TK0–TK4, `project-merge-plan.md` PB0–PB4): değişmez kurallar (R, BV) ve araç bölümü kalır;
  faz faz yapılacaklar listesi kısa bir "yapıldı" özetine iner. `task-plan.md`, `sync-plan.md` ve `mobile-plan.md` kurallar (GV, SV)
  içerdiği için şimdilik dokunulmaz.
- Hiçbir yerden başvurulmayan mimari belgeler (`bases-lite-hardening`, `global-search-navigation`, `operational-map`,
  `rebuildable-index-architecture`): kodla karşılaştırılır. Güncel değilse düzeltilir ya da silinir.
- CLAUDE.md artık var olmayan dosyalardan arındırılır.

## 3. Kapsam dışı

- Kaynağı regex ile okuyan 35 test dosyasının davranış testine çevrilmesi. Yalnız dokunulan dosyalarınki çevrilir (kural 3).
- Kullanıcı verisinin biçimi. Hiçbir faz `.node`, `.map` ya da `.pisi/` biçimini değiştirmez; sürüm 1 görev dosyası okunmaya devam eder.
- Sürüm numarası.
