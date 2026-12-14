# PISI Güncelleme Takip Dosyası

## 14-12-2026 — Temizlik CL7 (kalan): global kayıtlar ve kullanılmayan export'lar

- **Global kayıtlar:** `renderer/` altındaki kalan klasörlerde (tags, portability, sync, data, core, search, tasks, navigation,
  calendar) 87 ve `main/functions` altında 74 kayıt globalden çıktı. Bu adları başka hiçbir üretim dosyası, test, betik ya da E2E
  kullanmıyordu. Fonksiyonlar modül içinde kaldı; kayıt nesnesinden ve manifestten çıktılar. CL7'nin global kayıt bölümü böylece
  bitti: 1.149 kaydın 361'i.
- **Export'lar:** `main/`, `renderer/` ve `shared/` içinde başka hiçbir dosyanın (test ve mobil dahil) adını anmadığı 292 `export`'ta
  yalnız `export` sözcüğü kalktı. Tanımların hepsi kendi dosyasında kullanılmaya devam ediyor.
- Davranış değişmez.

## 14-12-2026 — Temizlik CL7 (shell ve Gezgin): yalnız kendi dosyasında kullanılan global kayıtlar

- **Değişen:** `renderer/shell` (9 modül, 38 kayıt) ve `renderer/tree` (3 modül, 19 kayıt) altındaki kayıtlar globalden çıktı. Bu
  adları başka hiçbir üretim dosyası, test, betik ya da E2E kullanmıyordu. Fonksiyonlar modül içinde kaldı; kayıt nesnesinden,
  manifestten ve yalnız kayıt için konmuş `export` listelerinden çıktılar. Davranış değişmez.

## 14-12-2026 — Temizlik CL7 (harita): yalnız kendi dosyasında kullanılan global kayıtlar

- **Değişen:** `renderer/map` altındaki 11 modülün 42 kaydı globalden çıktı. Bu adları başka hiçbir üretim dosyası, test, betik ya
  da E2E kullanmıyordu. Fonksiyonlar modül içinde kaldı; kayıt nesnesinden, manifestten ve yalnız kayıt için konmuş `export`
  listelerinden çıktılar. Davranış değişmez.

## 14-12-2026 — Temizlik CL7 (editör): yalnız kendi dosyasında kullanılan global kayıtlar

- **Değişen:** `renderer/editor` altındaki 26 modülün 101 kaydı globalden çıktı. Bu adları başka hiçbir üretim dosyası, test, betik
  ya da E2E kullanmıyordu. Fonksiyonlar modül içinde kaldı; kayıt nesnesinden, manifestten ve yalnız kayıt için konmuş `export`
  listelerinden çıktılar. Davranış değişmez: modül içinde ad her zaman yerel tanıma gider.
- **Kalan:** öteki klasörler (map, shell+tree, tags+tasks, data+portability+sync, main) ayrı PR'larla gelecek
  (`docs/cleanup-plan.md` CL7).

## 14-12-2026 — Electron E2E: Windows'ta kapanışta 8 sn bekleme kalktı

- **Düzeltme:** E2E betikleri Electron'u `SIGTERM` ile kapatıp `child.exitCode`'un dolmasını en çok 8 sn bekliyordu. Windows'ta
  `SIGTERM` süreci doğrudan sonlandırır ve Node çıkışı sinyal olarak kaydeder: `exitCode` `null` kalır, `signalCode` dolar. Bekleme
  bu yüzden her betikte süresini dolduruyordu: Windows işinde 35 betik × 8 sn ≈ 287 sn, işin yaklaşık üçte biri. Linux'ta Electron
  `SIGTERM`'ü yakalayıp kod 0 ile çıktığından görünmüyordu.
- **Kod:** Electron süreci yöneten betikler (`scripts/electron-*.mjs`, `e2e-tasks-app.mjs`, `sync-e2e/desktop.mjs`) süreci
  `exitCode` ya da `signalCode` dolunca bitmiş sayar. Bu, bekleyen bir adımda sinyalle çöken Electron'u da hemen bildirir.
  Normal kapanışın kod 0 ile bitmesi denetimi (`electron-critical-regressions-e2e.mjs`) aynı kaldı.

## 14-12-2026 — Sürüm 0.82.0 hazırlığı

- Sürüm 0.82.0: `package.json`, `mobile/package.json` ve iki `package-lock.json`; sürüm notları `docs/releases/v0.82.0.md`.
  0.76.8'den sonra 52 değişiklik var (TK3'ün bundle adımları ve CL1–CL6 ayrı ayrı, birleşik girişlerin içindeki düzeltmeler ayrı
  sayıldı; yalnız belge olan TK0, belge temizliği ve eski sürüm notlarının silinmesi sayılmadı); liste sürüm notlarında.
- `npm run audit` temiz; `npm --prefix mobile run audit` orta ve üstü bulgu vermiyor (yalnız düşük dereceli bir `minimatch` bildirimi
  var, eşiğin altında). `npm run validate` geçti.

## 14-12-2026 — Temizlik CL6: tema geçişinin tek seferlik aracı

- **Silindi:** `scripts/css-theme-cleanup.mjs` (`dead`/`fold`/`regate`, `PISI_REGATE_FACTS`); düz temaların kaldırılması (TK0–TK4)
  bitti. `scripts/css-cascade-core.mjs` içinde yalnız onun kullandığı çözümleme (ölü bildirim, katlama, yeniden kapılama, ton
  değişkeni adı) kalktı; dosya 1.132 satırdan 572'ye indi.
- **Kalan:** CSS taşıma denetimi `scripts/css-move-check.mjs`. Araçtan aldığı stil, öğe ve parmak izi okuyucuları değişmeden
  `scripts/css-project-model.mjs`'e taşındı. `css-theme-states.mjs` ve `compare-appearance-fingerprint.mjs` değişmedi.
- **Testler:** `tests/css-cascade-core.test.mjs` silinen işlevlerin testlerini bıraktı, kalan beş test sürer. `css-move-check.mjs`
  eski ve yeni hâliyle aynı girdilerde aynı çıktıyı verdi (`main`'e karşı; `--dom` ile yapay bir sıra değişikliği).

## 14-12-2026 — Zihin haritası: süzgeç menüsünün etiketleri değişmez

- **Düzeltme (`pisi-error.md` eski §5t):** süzgeç menüsünün etiketlerini iki modül yazıyordu. Bir eylemden sonra (örn.
  "Filtrelenenleri soldur") `pisi-map-scopes.mjs` eski adları geri yazıyordu: "Sonuçları Dondur" → "Görünümü dondur",
  "Kaydedilmiş Filtreler" → "Kaydedilmiş scope", "Filtre Ekle" → "Filtre ekle", "Kaydet" → "Scope kaydet".
- **Kod:** etiketleri artık yalnız `pisi-map-scopes.mjs` yazar, menünün kullandığı adlarla (TR ve ENG). Dondurulmuş sonuçta
  düğme "Canlıya Dön"dür, çünkü menüdeki düğme canlıya döndürür; başlığı ve erişilebilir adı da aynı metindir.
  `pisi-map-filter-simplification.mjs` denetimleri dizer ve yeniden çizmeyi kapsam modülünden ister (`syncPisiScopeControls`).
- **Testler:** `electron-tezhip-panels-e2e.mjs` dört etiketi bir eylemden önce ve sonra okur; "Sonuçları Dondur" ↔ "Canlıya Dön"
  geçişini de sınar. Düzeltme olmadan düştüğü görüldü. Etiket metnini regex ile arayan iki satır (`mindmap-filter-simplification`)
  kalktı.

## 14-12-2026 — Zihin haritası: "Filtrelenenleri soldur" süzgeç menüsünde

- **Düzeltme (`pisi-error.md` eski §5s):** Zihin haritası panelinin eylem satırı yedi 30 px yuvadır, sekizinci eylem
  ("Filtrelenenleri soldur", `#pisi-map-dim-filtered`) ikinci satıra düşüyordu. Eylem süzgeç menüsüne taşındı: menünün son
  satırında, "Sonuçları Dondur"un altında yazılı bir düğmedir; basılıyken çerçeveli ve seçili zeminlidir. Eylem satırı yediye indi
  ve tek satıra sığar.
- **Kod:** `pisi-map-right-panel.mjs` düğmeyi eylem satırına taşımaz (düğme kapsam denetimlerinin içinde kalır);
  `pisi-map-filter-simplification.mjs` onu yazılı düğme yapar ve sona dizer. Satırın sağ ucuna iğneleyen kural
  (`styles/30-shell-panels.css`) kalktı.
- **Testler:** `electron-tezhip-panels-e2e.mjs` yedi eylemin tek satırda olduğunu, düğmenin kapalı menüde görünmediğini, menü
  açılınca göründüğünü ve oradan açılıp kapandığını sınar. Düğmenin eski yerini regex ile okuyan iki test bölümü
  (`mindmap-tools-compact`, `mindmap-overlay-defaults-layout`) kalktı.
- **Bulunan açık:** menüdeki bir eylemden sonra etiketler eski adlarına dönüyor; `main`'de de böyle, `pisi-error.md` §5t.

## 14-12-2026 — Temizlik CL5: kullanılmayan CSS kuralları ve harita yama dosyası

- **Silinen (`docs/cleanup-plan.md` CL5):** kodun artık hiç üretmediği 55 sınıfa bağlı 87 CSS kuralı (~640 satır): eski görev
  planlama/Kanban/zaman çizelgesi görünümü (`pisi-third-*`), eski Word ve Excel araç çubuğu denetimleri (`pisi-word-*`,
  `pisi-excel-toolbar-controls`, `pisi-sheet-toolbar-status`, `pisi-sheet-fill-color`), tablo boyutu ızgarası (`pisi-office-table-*`),
  harita bağlantı silme düğmesinin parçaları, eski Etiketler paneli parçaları ve birkaç tek sınıf. Paylaşılan iki kuraldan yalnız ölü
  seçici çıktı; tamamen ezilen bir `.pisi-ribbon-btn-canvas` kuralı da kalktı.
- **Kalan:** eski günlüklerin dosyaya yazılmış yönetilen bölümünün sınıfları (`pisi-diary-task-*`, `pisi-diary-managed-meta`,
  `has-parent`). Bu günlükler açılınca bölüm eskisi gibi görünür.
- **Harita yama dosyası:** ayrı yüklenen `renderer/map/pisi-map-toolbar-layout-fix.{mjs,css}` kalktı; kuralları sahibi olan
  `pisi-map-right-panel.css`'in sonuna taşındı. Kaynağı regex ile okuyan `tests/mindmap-toolbar-layout-source.test.js` yerine
  `electron-tezhip-panels-e2e.mjs` araç çubuğunu ölçer: yedi eylem 30 px ve tek satırda, panelin iki ucuna yayılmış; Sıfırla kendi
  satırında en sağda.
- **Davranış ve görünüm değişmez:** Tezhip E2E'lerinin görünüm parmak izi (TV10) değişiklikten önce ve sonra aynı.
- **Bulunan açık:** ölçüm, araç çubuğunun sekizinci eyleminin (`#pisi-map-dim-filtered`) ikinci satıra düştüğünü gösterdi; `main`'de
  de böyle. Bu PR görünümü değiştirmediği için `pisi-error.md` §5s'e yazıldı.

## 14-12-2026 — Temizlik CL4: kullanılmayan çeviri metinleri silindi

- **Silinen (`docs/cleanup-plan.md` CL4):** kodda hiçbir yerde kurulmayan 176 çeviri metni, TR ve ENG birlikte:
  `locales/lang-tr.json` / `lang-eng.json`'dan 147, `locales/ui-translations.json`'dan 29. Çoğu kalkan özelliklerin iletileri:
  eski "Mission" ve "Diary sync", `parent`/`stream` bağlantı kuralı, görev indeksi, sürüm 1 görev paneli (ertele, sıralama, alt görev),
  To-do çalışma alanı, eski Excel/Paint araç çubuğu.
- **Nasıl seçildi:** her aday kaynakta düz metin olarak ve kaynak ağacından kurulan kalıplarla (şablon metinleri, koşullu
  seçenekler, `+` zincirleri) arandı. Yalnız böyle kurulan 15 metin kullanılıyor çıktı ve kaldı (Project Integrity iletileri,
  "HTML/PDF/DOCX dışa aktar" düğmeleri).
- **Davranış değişmez:** arayüzde görünen hiçbir metnin çevirisi kalkmadı.
- **Testler:** `todo-panel-sync` testi artık kodda olmayan "Görevler eşitlenemedi." metnini aramaz.

## 14-12-2026 — Temizlik CL3: görev sürüm 1 dilbilgisinin kalan parçaları silindi

- **Silinen (`docs/cleanup-plan.md` CL3, `docs/cleanup-functions.md` §1):** üretimde çağrılmayan, yalnız testlerin ve ölçüm
  üretecinin kullandığı sürüm 1 görev işlevleri:
    - `shared/task-model.mjs`: `todo.<öncelik>.<tarih>` etiketinin yazıcısı ve okuyucuları (`formatPisiTodoTag`, `parsePisiTodoIsoDate`,
      `parsePisiTaskPriority`, `parsePisiTaskDueDateFromTag`, `getPisiTodoStatusOption`), sürüm 1 kayıt normalleştiricisi
      `normalizePisiTaskRecord` ve onun yardımcıları (`normalizePisiTaskSource`, dört `normalizePisiFirstClass*`).
    - `shared/task-views.mjs`: etiketten görünüm bilgisi ve tarih filtresi (`parsePisiTodoTagValue`, `matchesPisiTodoFilter`,
      `getPisiTodoDateBucket`, `getPisiTodoFilterOption`).
    - Zincirleme açığa çıkan `getPisiTodoPriorityOption`, `normalizePisiTodoTagValue` ve `normalizePisiTaskId` (`shared/ids.mjs`).
- **Ölçüm üreteci:** `scripts/generate-project-fixture.mjs` her zaman sürüm 2 `tasks.json` ve günlük görev bölümleri yazar;
  `taskModel` seçeneği kalktı. Senkron aktarım ölçümü gibi seçeneği vermeyen çağıranlar artık sürüm 2 görev alır.
- **Davranış değişmez.** `.pisi/tasks.json` sürüm 1 dosyaları `readPisiTaskStore` ve `readPisiTask` ile okunmaya devam eder.
- **Testler:** `tests/todo-tag.test.js` ve `tests/pisi-todo-blocks.test.mjs` kalktı; `shared-task-model`, `shared-task-views` ve
  `shared-ids` testlerinin sürüm 1 bölümleri silindi; `project-fixture-generator` testi sürüm 2 kayıtları ve günlükleri sınar.

## 14-12-2026 — Temizlik CL2: üretimde çalışmayan kod silindi

- **Silinen (`docs/cleanup-plan.md` CL2, `docs/cleanup-functions.md` §1):** üretimde hiçbir yerden çağrılmayan 59 bildirim
  (~1.200 satır), kayıtları ve manifest satırlarıyla. Başlıcaları:
    - Eski sekmeli Word/Paint/Excel araç çubuğu kurucuları (`pisi-editor-paint.mjs`).
    - Eski `map.edges` tek ebeveyn kuralı (`filesystem-core.js`, `pisi-map-interactions.mjs`).
    - `savePisiNodePropertiesStable` zinciri (`property-schema-store.js`).
    - Kullanılmayan Sheet yardımcıları ve NaN döndüren eski formül sarmalayıcıları (`pisi-editor-sheet*.mjs`).
    - Sürüm 1'in `task_source_…` kimlik üreticisi (`shared/ids.mjs`).
    - `stripPisiTaskBlocks`: çakışma kopyasını `makePisiSyncConflictContent` zaten eski biçimle birlikte hazırlıyor.
    - Zincirleme açığa çıkan `renamePisiSheetField` ve `getPisiPostponePreset`.
- **Tekrar kalktı:**
    - Not editöründeki `[ ]` kısayolu `isPisiTaskShortcutMarker`'ı kullanır.
    - Senkron HTTP başlığı `PISI_SYNC_PROTOCOL_VERSION`'ı, motorun blob sınırı `PISI_SYNC_DEFAULT_MAX_BLOB_BYTES`'ı kullanır.
- **Davranış değişmez.** Görev sürüm 1 dilbilgisi ayrı faz (CL3) olarak kalır; `.pisi/tasks.json` sürüm 1 dosyaları okunmaya devam eder.
- **Testler:**
    - Yalnız silinen işlevleri sınayan bölümler kalktı.
    - Formül testleri sonuç döndüren üretim işlevlerini (`evaluatePisiSheetFormulaResult`, `evaluatePisiFormulaExpression`) sınar.
    - Mobil `data-blocks` testi düğümlerin metnini kendi yardımcısıyla okur.

## 14-12-2026 — Temizlik CL1: ölü dosyalar ve boş sarmalayıcılar silindi

- **Silinen (`docs/cleanup-plan.md` CL1):** hiçbir yerden başvurulmayan 8 görsel (`assets/editor-paint.svg`, `editor-table.svg`,
  `editor-text.svg`, `assets/todo/completed.svg`, `filter.svg`, `status-filter.svg`, `workspace.svg`, `assets/pisi-source.png`),
  `pinegrow.json`, S5'ten beri import edilmeyen `main/functions/sync-client-actions.js` ve yalnız bir testin okuduğu
  `renderer/productivity/pisi-date-parser.mjs`.
- **Sarmalayıcılar:** `shared/`'dan aldığını aynen dışa veren `main/functions/wiki-link-core.js`,
  `renderer/editor/pisi-wiki-link-core.mjs` ve `renderer/map/pisi-map-collapse-core.mjs` kalktı; kullanıcıları
  `shared/wiki-link-core.mjs` ve `shared/map-view.mjs`'i doğrudan import eder. Hiçbiri global kayıt değildi; davranış değişmez.
- **Kural:** `check:architecture`'daki var olmayan `renderer/tags/pisi-todo-third-*` dosyalarının satır sınırı kalktı.
- **Testler:** `tests/shared-desktop-wrappers.test.mjs`'in yalnız sarmalayıcıları karşılaştıran testi ve `shared-map-view`'daki
  sarmalayıcı karşılaştırması kalktı; `wiki-link-store` ve `pisi-map-collapse-core` testleri shared modülü doğrudan sınar.

## 14-12-2026 — Test: gün cetveli E2E'si Pazartesi günleri düşmüyor

- **Düzeltme (yalnız test):** `scripts/electron-day-ruler-e2e.mjs` dünün görev işaretini görmek için önceki haftaya geçince "Bugün"ün hep
  sunulmasını bekliyordu. Cetvel bu haftanın Pazartesisinden başlayan iki haftayı gösterdiği için Pazartesi günü önceki hafta bugünü de
  içerir ve uygulama "Bugün"ü doğru olarak gizler; test 14-12-2026'da CI'da (`main` ve PR) iki işletim sisteminde düştü. Test artık
  "Bugün"ün tam olarak bugün görünmediğinde sunulduğunu denetler. Uygulama kodu değişmedi.
- **Test:** `xvfb-run -a node scripts/electron-day-ruler-e2e.mjs` bir Pazartesi (14-12-2026) önce düştü, düzeltmeden sonra geçti.

## 13-12-2026 — Masaüstü: büyük CSS bundle'ları bölündü, 2000 satır sınırı

- **Değişiklik (görüntü değişmez, TV10):** `10-shell-map-panels.css` (2.811 satır), `58-workspaces-platform.css` (4.158) ve
  `65-shared-ui.css` (3.268) kendi kaynak bölümlerinin sınırlarından, aynı sırayla ardışık dosyalara bölündü: `10-shell-map` +
  `30-shell-panels`; `55-workspaces` + `56-windows` + `59-platform` + `61-system`; `65-toolbar` + `70-components` + `75-shared-ui`.
  Hiçbir kural değişmedi ya da yer değiştirmedi; `style.css` 13 bundle'ı yükler. Her yeni dosya ne tuttuğunu yazan bir başlık
  yorumuyla başlar.
- **Kural:** `check:architecture` 2000 satırı geçen global bundle'ı reddeder; büyüyen bundle önce bölümlerinden bölünür
  (`styles/README.md`).
- **Testler:** eski dosya adlarını okuyan 24 test `readGlobalCss()` ile bütün stili okur; `css-consolidation` yeni içe aktarma
  listesini sınar.
- **Doğrulama:** `css-move-check` `main`'e karşı 2.023 kuralın hepsini eşledi, sırası dönen çift ve ayrı çift yok.

## 13-12-2026 — Masaüstü: arayüzde girişi olmayan blok çoğaltma, silme ve blok bağlantısı kopyalama kaldırıldı

- **Değişiklik:** `pisi-block-editor.mjs`'teki `duplicatePisiBlock`, `deletePisiBlock` ve `copyPisiBlockReference` kaldırıldı
  (`docs/cleanup-functions.md` §1, kullanıcı kararı). Üçünün de arayüzde girişi yoktu (blok menüsü ya da kısayol yok); yalnız testler
  ve iki E2E çağırıyordu. Yalnız çoğaltmanın koyduğu `data-pisi-task-copy-of` işaretini işleyen dal da `pisi-task-clipboard.mjs`'ten
  çıktı. Kopyala, kes ve yapıştırın görev kuralları değişmedi.
- **Test:** `tests/block-duplication-integrity.test.js` (yalnız çoğaltmayı sınıyordu) ve `editor-word-behavior.test.js`'in bu
  fonksiyonları kaynaktan okuyan satırları kalktı. `electron-tasks-editor-e2e.mjs`'ten çoğaltma adımı,
  `electron-editor-history-e2e.mjs`'ten `deletePisiBlock` adımı çıktı; geçmiş E2E'si öteki adımlarla geri al / yinele'yi sınamaya devam
  eder.

## 13-12-2026 — Masaüstü: `90-themes.css` yalnız gündüz/gece değişkenlerini tutar

- **Değişiklik (görüntü değişmez, TV10):** `90-themes.css`'teki 236 yüzey kuralı (Tercihler sayfası, pencere çerçevesi, onay ve
  not pencereleri, araç çubuğu, Sheet, Rollup, menüler ve alanlar) yüzeyinin sahibi olan bundle'a, onun sonundaki `90-tezhip-*`
  bölümüne aynen taşındı; dosya 2.126 satırdan 892'ye indi ve yalnız Tezhip'in kendi değerlerini ve `--pisi-tone-*` değişkenlerini
  tutar. "Light Theme:" başlıklı eski yorumlar "Tezhip:" oldu.
- **Test:** sıra denetimi (`css-move-check.mjs`) `main`'e karşı 2.023 kuralı eşledi, sırası dönen çift yok; kaydedilen ekranlarda
  buluşmayan 239 yeni çift elle incelendi, hepsi ayrı bileşenler. Görünüm parmak izi ve durum denetimi `main` ile aynı. `90-themes`'i
  okuyan dört test yüklenen bütün stili okur.

## 13-12-2026 — Masaüstü: `92-compatibility.css` ve `105-feature-polish.css` sahiplerine dağıtıldı

- **Değişiklik (görüntü değişmez, TV10):** iki geç "yama" bundle'ı kaldırıldı; her bölüm, yüzeyinin sahibi olan bundle'ın sonuna
  aynen taşındı (ağaç, harita, sağ panel ve orta sekmeler `10-shell-map-panels.css`'e; editör ve komut menüsü `40-editor.css`'e; sağ
  panel araması ve takvim `50-productivity.css`'e; pencere katmanları, araç çubuğu ve eğitim `65-shared-ui.css`'e; yazı tipleri
  `00-foundation.css`'e). İçi boş üç bölüm ve kuralı kalmamış eski yorumlar silindi. `style.css` artık yedi bundle yükler.
- **Araç:** `scripts/css-move-check.mjs` iki checkout'un kurallarını metinle eşler ve sırası dönen, aynı öğede ayrı değer verebilen
  eşit özgüllükteki kural çiftlerini listeler (`--dom` ile kaydedilen ekranlarda hiç buluşmayan çiftler ayrıca gösterilir).
  `css-theme-states.mjs` başka dosyaya taşınan kuralları da yeniden sınar.
- **Test:** sıra denetimi 2.023 kuralı eşledi, sırası dönen çift yok (sağ panelin `overflow` kuralı bu yüzden `50`'ye gitti);
  kaydedilen ekranlarda buluşmayan 479 çift elle incelendi, hiçbiri aynı öğede buluşamıyor. Görünüm parmak izi ve durum denetimi
  `main` ile aynı. Yüzey testleri kuralın bugün hangi bundle'da durduğunu değil, yüklenen bütün stili okur (`readGlobalCss`,
  `readGlobalCssSection`); taşıma denetimi için yeni bir çözümleme testi (`css-cascade-core`).

## 13-12-2026 — Belgeler: tema kaldırma planı tamamlandı (TK4)

- **Değişiklik:** `docs/design-plan.md` (§1.4, §3.6, TD kayıtlarına not), `CLAUDE.md`'nin Tasarım bölümü ve `styles/README.md`
  (tema bölümü) düz Koyu ve Açık görünümlerin kalktığı son duruma getirildi. Hiçbir stilin okumadığı `html[data-theme]` ve
  `body.pisi-light-theme` işaretleri artık konmuyor.
- **Test:** görünüm parmak izi `main` ile birebir aynı; `theme-preferences` testleri geçiyor. `electron-tasks-surfaces-e2e`, proje
  açıldıktan hemen sonra henüz hazır olmayan (`null`) arama dizinini bir kez okuyup düşebiliyordu; artık dizin hazır olana dek bekliyor.

## 13-12-2026 — Masaüstü: tembel CSS'lerde eski tema kuralları temizlendi, TK3 bitti

- **Değişiklik (görüntü değişmez, TV10):** `renderer/` altındaki tembel stil dosyalarında Tezhip'in her zaman geçtiği 171 eski
  bildirim silindi; kalan 56 Açık bildirimi yerinde Tezhip kapısına ve `--pisi-tone-*` değişkenlerine geçti; harita işlem çubuğundaki
  7 bildirim, çubuk hep Zihin haritası sekmesinde durduğu ve orada Tezhip kuralı kazandığı için silindi. `styles/` ve tembel CSS'te
  eski tema kuralı kalmadı.
- **Araç:** `css-theme-cleanup.mjs regate` tembel dosyaları da çevirir (başka tembel dosyadaki rakip, sırası belirsiz olduğundan,
  bildirimi yerinde bırakır), `css-theme-states.mjs` değişen tembel kuralları da sınar.
- **Test:** görünüm parmak izi görsel araç çubuğunu, bağlantı ipucunu ve düzenleyicisini, `[[bağlantı]]` seçicisini, harita
  etiketlerini ve rozetlerini, rozet tercihlerini ve Zihin haritası süzgeç çipini de ölçüyor; parmak izi `main` ile birebir aynı (5
  dosya, 166 yüzey), durum denetimi aynı. Tembel kurallar için iki yeni çözümleme testi (`css-cascade-core`).

## 13-12-2026 — Masaüstü: `92-compatibility.css` ve `105-feature-polish.css`'te eski tema kuralları temizlendi (TK3)

- **Değişiklik (görüntü değişmez, TV10):** Tezhip'te hiçbir öğede kazanamayan 86 eski tema bildirimi silindi (`92`'de 34, `105`'te
  52; ayrıca `00-foundation.css`'te 2, `50-productivity.css`'te 6); kalan 94 Açık bildirimi (harita bağlantı menüsü, zihin haritası
  menüleri, eğitim, takvim, sağ panel) yerinde Tezhip kapısına geçti ve gündüz/gece farkı `--pisi-tone-*` değişkenlerine taşındı.
  Çalışma alanı zemini (`#workspace`) tek kurala indi.
- **Test:** görünüm parmak izi bağlantı menüsünü, seçili bağlantıyı, zihin haritasının odak ve ilişki menülerini, eğitim sayfasını
  ve adımını da ölçüyor (`electron-appearance-rare-e2e.mjs`); parmak izi `main` ile birebir aynı (5 dosya, 144 yüzey), durum
  denetimi aynı. Silinen Açık kurallarını regex ile arayan altı eski iddia kaldırıldı ya da gevşetildi.

## 13-12-2026 — Masaüstü: `65-shared-ui.css`'te Tezhip'in her zaman geçtiği eski bildirimler silindi (TK3)

- **Değişiklik (görüntü değişmez, TV10):** Tezhip'te hiçbir öğede kazanamayan 142 eski tema bildirimi silindi
  (`css-theme-cleanup.mjs dead`); 28 kural bütün olarak gitti (Office araç çubuğu, Sheet seçimi, arama, sütun menüsü, görünüm
  kuralları). Bundle'da Açık kuralı kalmadı.
- **Test:** parmak izi `main` ile aynı (5 dosya, 128 yüzey); durum denetimi aynı.

## 13-12-2026 — Masaüstü: `58-workspaces-platform.css`'te eski tema kuralları temizlendi (TK3)

- **Değişiklik (görüntü değişmez, TV10):** Tezhip'te hiçbir öğede kazanamayan 346 eski tema bildirimi silindi; kalan 50 Açık
  bildirimi (Quick Add, görev onay kutusu, Çöp kutusu, Integrity raporu) yerinde Tezhip kapısına geçti ve gündüz/gece farkı
  `--pisi-tone-*` değişkenlerine taşındı. `90-themes.css`'te artık hep ezilen 59 bildirim, `50-productivity.css`'te 4 bildirim ve
  okunmayan 54 ton tanımı da silindi.
- **Test:** görünüm parmak izi Quick Add hatasını, bulgulu ve temiz Integrity raporunu, boş ve dolu Çöp kutusunu da ölçüyor
  (`electron-appearance-rare-e2e.mjs`); parmak izi `main` ile birebir aynı (5 dosya, 128 yüzey), durum denetimi aynı. Silinen Açık
  kapısını regex ile arayan iki eski iddia (`project-integrity-contract`, `trash-reversible`) kaldırıldı.

## 13-12-2026 — Masaüstü: `50-productivity.css`'te Tezhip'in her zaman geçtiği eski bildirimler silindi (TK3)

- **Değişiklik (görüntü değişmez, TV10):** Tezhip'te hiçbir öğede kazanamayan 150 eski tema bildirimi silindi
  (`css-theme-cleanup.mjs dead`); 27 kural bütün olarak gitti (takvim, arama kutuları ve sonuçları, arama süzgeçleri, bağlantılar
  bölümü). Kalan tek Açık kuralı, eski günlüklerin yönetilen görev bölümündeki onay kutusu, yerinde Tezhip kapısına geçti.
- **Test:** eski günlük bölümü görünüm parmak izinin ölçtüğü yüzeylere eklendi (`electron-appearance-rare-e2e.mjs`); parmak izi
  `main` ile birebir aynı (5 dosya, 118 yüzey), durum denetimi aynı. Silinen Açık kapısını regex ile arayan eski iddia
  (`right-panel-search`) kaldırıldı.

## 13-12-2026 — Masaüstü: `40-editor.css`'te Tezhip'in her zaman geçtiği eski bildirimler silindi (TK3)

- **Değişiklik (görüntü değişmez, TV10):** Tezhip'te hiçbir öğede kazanamayan 34 eski koyu tema bildirimi silindi
  (`css-theme-cleanup.mjs dead`); 2 kural bütün olarak gitti. `:root`'taki eski harita renkleri ve not başlığı rengi de bunlardandır:
  Tezhip onları her zaman yeniden tanımlar, kullanıcının seçtiği renk yine kazanır. Yazı rengi okunaklılığının gündüz/gece kuralları
  Tezhip'in kendi anahtarıdır ve kaldı. Eski TV7 yorumu güncellendi.
- **Test:** parmak izi `main` ile birebir aynı (5 dosya); durum denetimi aynı.

## 13-12-2026 — Masaüstü: `10-shell-map-panels.css`'te Tezhip'in her zaman geçtiği eski bildirimler silindi (TK3)

- **Değişiklik (görüntü değişmez, TV10):** Tezhip'te hiçbir öğede kazanamayan 134 eski koyu tema bildirimi silindi
  (`css-theme-cleanup.mjs dead`); 17 kural bütün olarak gitti (sekmeler, harita kartları ve düğmeleri, etiket seçici ve sonuçları).
  Kullanıcının seçtiği harita kartı başlık rengi ve bağlantı kalınlığı aynı değişkenlerden okunmaya devam eder. Eski TV7 yorumları
  güncellendi.
- **Test:** silinen bildirimleri arayan iki eski regex iddiası uygulanan kurallara yöneltildi (`map-personalization`,
  `pisi-roadmap-integration`). Parmak izi `main` ile birebir aynı (5 dosya); durum denetimi aynı.

## 13-12-2026 — Masaüstü: `00-foundation.css`'te Tezhip'in her zaman geçtiği eski bildirimler silindi (TK3)

- **Değişiklik (görüntü değişmez, TV10):** Tezhip'te hiçbir öğede kazanamayan 60 eski koyu tema bildirimi silindi
  (`css-theme-cleanup.mjs dead`). Bunlar pencere çerçevesinin, Gezgin'in, proje eylem düğmelerinin ve gün cetvelinin bildirimleriydi;
  11 kural bütün olarak gitti. Bundle'da Açık kapılı kural yoktu. Eski TV7 yorumları güncellendi.
- **Test:** silinen bildirimleri regex ile arayan iki eski test iddiası kaldırıldı (`calendar-links-layout`, `project-action-icons`);
  yüzeyler parmak izi E2E'lerinde ölçülüyor. Parmak izi `main` ile birebir aynı (5 dosya); durum denetimi aynı.

## 13-12-2026 — Masaüstü: `90-themes.css`'te Açık kapılı kural kalmadı (TK3, 2. adım tamam)

- **Değişiklik (görüntü değişmez, TV10):** kalan 203 gündüz bildiriminden 163'ü yerinde Tezhip kuralı oldu, 34'ü hiçbir kodun
  üretmediği sınıflarda (`pisi-word-*`, `panel-placeholder`, `pisi-excel-toolbar-controls`, `pisi-third-kanban-card`) olduğu için,
  6'sı daha özgül Tezhip kuralları her zaman geçtiği için silindi.
- **Araç:** `scripts/css-theme-cleanup.mjs regate` geceyi yalnız bazen değiştiren rakibi (hover, odak, `.active`, öğelerin bir
  kısmına değen kural) `X:where(R)` bölme kuralıyla taşır (69 kural); öğede çözülen gece değerini `var(--tone, <gece>)` geri dönüşüyle
  yazar; gecenin yalnız bazı yanlarını yazdığı kısaltmayı uzun adlarına böler; seçicisi zaten var olan kurala katar. Gece değeri
  olmayan tonlar değerleriyle adlandırılır (`--pisi-tone-day-*`).
- **Test:** yeni parmak izi E2E'si `scripts/electron-appearance-rare-e2e.mjs` (öteki E2E'lerin açmadığı 21 yüzey, gündüz ve gece;
  `npm run test:e2e`'de). `tests/css-cascade-core.test.mjs`: bölme (durum rakibi, varyant, öğelerin bir kısmı), başka koşuldaki rakip,
  geri dönüş değeri, uzun ad bölmesi ve bölme seçicisi. Parmak izi `main` ile birebir aynı (5 dosya), durum denetimi aynı.

## 13-12-2026 — Masaüstü: `90-themes.css`'in 211 gündüz bildirimi yerinde Tezhip kuralı oldu (TK3, 2. adım, yüzey yüzey)

- **Değişiklik (görüntü değişmez, TV10):** `html[data-pisi-theme='light'] X` kuralları aynı yerde `html[data-pisi-skin='tezhip'] X`
  oldu (aynı özgüllük, aynı sıra: gündüz yapı gereği aynı). Kural artık gece de uygulandığı için her bildirim `--pisi-tone-*` okur;
  gece değeri gecenin önceden gösterdiği değerdir (hiçbir kural yazmıyorsa `initial`). 414 Açık bildiriminden 211'i (74 kural)
  çevrildi; kalan 203'ü nedenleriyle `docs/theme-removal-plan.md` TK3'tedir (128'i E2E'lerin açmadığı yüzeylerde).
- **Araç:** `scripts/css-theme-cleanup.mjs regate`: gece değerini gerçek işaretlemeden okur. Parmak izi artık her yüzeyin
  işaretlemesini, atalarını ve stil dosyalarını da yazar (`scripts/e2e-appearance-fingerprint.mjs`). Yeni
  `scripts/css-theme-states.mjs`: değişen kuralların öğelerini hover, odak ve basma durumlarında önce/sonra karşılaştırır.
- **Test:** `tests/css-cascade-core.test.mjs`'e durumların ayrılması, kısaltmadan uzun ad okuma, kapı çevirme ve yerinde kapı
  planı (yok gecesi, değerli gece, durum rakibi, görülmeyen varyant, görülmeyen yüzey, seçici başına bölme, öğeler arası fark)
  eklendi. Parmak izi `main` ile birebir aynı (4 dosya, 74 yüzey); durum denetimi 250 seçicide 5.472 öğe durumunu aynı buldu ve
  bilerek bozulan iki kuralı yakaladı.

## 13-12-2026 — Masaüstü: `90-themes.css`'in gündüz ayarı değişkene katlandı (TK3, 2. adım) ve çözümleme aracı repoda

- **Araç:** TK3'ün çözümlemesi repoya girdi: `scripts/css-cascade-core.mjs` (saf basamak çözümlemesi: ezilen bildirimler ve gündüz
  katlaması) ve `scripts/css-theme-cleanup.mjs` (`dead|fold <bundle> [--dom <parmak-izi>] [--apply]`). Geliştirme bağımlılığı olarak
  `postcss` ve `postcss-selector-parser` eklendi.
- **Değişiklik (görüntü değişmez, TV10):** `styles/90-themes.css`'teki Açık bildirimlerinden gündüzü değişmeden temel kurala
  katlanabildiği kanıtlanan 19'u katlandı: 17'si temel kuralda `--pisi-tone-*` değişkeni oldu (gündüz ve gece değerleri Tezhip
  takımlarında), 2'si temel kural zaten aynı değeri yazdığı için silindi. Dokunulan temel kurallar `00`, `10`, `40`, `50`, `58` ve `65`
  bundle'larındadır.
- **Sınır:** kalan 414 bildirim kanıtlanamadı (ayrıntı `docs/theme-removal-plan.md` TK3): ~235'inde arada aynı öğeye değebilecek
  gündüz kuralları var, ~160'ının temel kuralı yok, 18'i katlanamayan seçici listesinde.
- **Test:** `tests/css-cascade-core.test.mjs` (ezilen bildirim, kısaltmalar, `@media`, tembel CSS, katlama biçimleri, arada kalan
  rakip ve öğe bilgisi, seçici listesi, değişken adı). `main` ile bu dal aynı makinede ölçüldü, parmak izi birebir aynı (4 dosya, 74
  yüzey). `npm run validate` ve E2E'lerin hepsi geçti.

## 13-12-2026 — Masaüstü: `90-themes.css`'te Tezhip'in ezdiği eski tema bildirimleri silindi (TK3, 1. adım)

- **Değişiklik (görüntü değişmez, TV10):** `docs/theme-removal-plan.md` TK3'ün ilk bundle'ı. `styles/90-themes.css`'teki 708
  bildirimden, Tezhip'te hiçbir öğede kazanamadığı yapısal olarak gösterilen 314'ü silindi (769 satır): eski Koyu/Açık değişken
  takımları, Açık ayarının Tezhip kurallarının geçtiği renkleri ve kimsenin taşımadığı `.pisi-theme-preview.light` kartı. Kalan 389
  bildirim (155 kural) Tezhip gündüzün hâlâ kullandığı Açık ayarıdır; 2. adımda değişkene çevrilecek.
- **Parmak izi:** varlık adresleri artık uygulama klasörüne göre yazılır (`app:assets/…`), böylece iki ayrı checkout aynı kodla aynı
  ölçümü verir.
- **Test:** `main` ile bu dal aynı makinede ölçüldü, parmak izi birebir aynı (4 dosya, 74 yüzey: gündüz ve gece). Düz Açık temanın
  kurallarının varlığını regex ile arayan yedi test parçası silindi (`bases-lite-dialog`, `map-export`, `node-properties-surfaces`,
  `portability-distribution`, `property-templates-workspace`, `right-panel-search`, `theme-preferences`). `npm run validate` ve
  E2E'lerin hepsi geçti.

## 12-12-2026 — Masaüstü: düz temaların kalan kodu silindi (TK2)

- **Değişiklik (görüntü değişmez, TV10):** `docs/theme-removal-plan.md` TK2. Süsün seçenek mantığı (`PISI_SKINS`,
  `normalizePisiSkin`), Koyu ve Açık'ın varsayılan renk takımı (`pisi-theme-colors-core.mjs`: `PISI_THEME_DEFAULT_COLORS`,
  `resolvePisiThemeColor`; R6), `isPisiTezhipThemeColor`'ın süs dalı, kimsenin okumadığı `body.light-theme` sınıfı, yalnız düz Açık'ta
  çalışan 28 korumalı CSS kuralı (`styles/90-themes.css`, `renderer/tasks/pisi-task-panel.css`) ve düz temaların önizleme kartları
  kalktı. Eski temaların kayıtlı varsayılan renkleri hâlâ "kullanıcı seçimi değil" sayılır, kullanıcının seçtiği renk kalır.
- **Geçiş (cihaz ayarı):** eski `pisi.skin.v1` kaydı açılışta silinir; okunmuyordu.
- **Görünüm parmak izi (yeni araç):** `PISI_APPEARANCE_FINGERPRINT=<klasör>` verilince görünüm, Tezhip pencere, panel ve Sheet E2E'leri
  her yüzeyin bütün öğelerinin hesaplanmış stillerini ve kutularını yazar (`scripts/e2e-appearance-fingerprint.mjs`);
  `scripts/compare-appearance-fingerprint.mjs` iki ölçümü karşılaştırır (§3.3).
- **Test:** TK1'de iki kez ölçülen parmak izi kendi içinde aynıydı; TK2'nin ölçümü onunla birebir aynıdır (4 dosya, 74 yüzey: gündüz ve
  gece). `skin-core` ve `theme-colors-core` testleri kalan kurala göre yeniden yazıldı. `npm run validate` ve E2E'lerin hepsi geçti.

## 12-12-2026 — Masaüstü: Koyu ve Açık görünüm kaldırıldı, yalnız Tezhip (TK1)

- **Değişiklik:** Tercihler → Görünüm'de yalnız **Tezhip** ve **Tezhip gece** kalır (`docs/theme-removal-plan.md` TK1). Tezhip süsü her
  zaman açıktır ve `index.html` kökünde baştan yazılıdır; düz tema ilk boyamada da görünmez.
- **Geçiş (cihaz ayarı, projeye bir şey yazılmaz):** kayıtlı `light` (Açık ya da Tezhip) Tezhip'te, `dark` (Koyu ya da Tezhip gece)
  Tezhip gece'de açılır. Kayıt yoksa ya da bilinmiyorsa Tezhip açılır (yeni kurulumun varsayılanı). Eski `pisi.skin.v1` okunmaz.
- **Gün cetveli ve Pisi'nin köşesi** kullanıcı kapatmadıkça görünür; önceden "kapalı" seçen kullanıcının kararı korunur.
- Kullanıcının seçtiği tema renkleri kalır. Düz temaların CSS'i TK2 ve TK3'e kadar kullanılmayan kod olarak durur.
- **Test:** `skin-core`, `theme-preferences` ve `day-ruler-core` yeni kurala geçti. `electron-appearance-e2e.mjs` iki kartı, yeni cihazın
  Tezhip açılışını, eski her ayarın kendi Tezhip tarafında açıldığını ve süsün sayfada betiklerden önce durduğunu sınar. Gün cetveli
  ve köşe E2E'leri varsayılanı ve korunan "kapalı" kararını sınar. Tezhip pencere, panel ve Sheet E2E'lerinden Koyu ve Açık adımları
  kalktı. Smoke E2E'sinde Sheet seçimi Tezhip'te parıltısız (yalnız çerçeve) olduğu için yalnız çerçeve denetlenir. Editör renk E2E'si
  (`electron-editor-theme-colors-e2e.mjs`) Tezhip gece ve Tezhip'te çalışır.
- **Hata (Tezhip'te önceden vardı, artık herkesi etkileyecekti):** Sheet hücresine verilen yazı rengi Tezhip'te görünmüyordu, hücre
  mürekkep rengine dönüyordu; dolgulu hücrede yazı da dolguya göre okunur renge geçmiyordu. Tezhip'in hücre kuralı
  (`styles/65-shared-ui.css`) editörün okunur renk kurallarını (`40-editor.css`) aynı özgüllükle eziyordu. Kural artık yalnız rengi
  ve dolgusu olmayan hücreye uygulanır. Test: editör renk E2E'sinin Sheet adımı (önce düşüyordu).

## 12-12-2026 — Plan: Koyu ve Açık temanın kaldırılması (TK0)

Yalnız belge eklendi; kod değişmedi. `docs/theme-removal-plan.md`: masaüstünde düz Koyu ve Açık görünümler kalkar, Tezhip ve Tezhip
gece kalır. Fazlar: TK1 seçimin kalkması ve kayıtlı ayarın geçişi, TK2 ölü kod, TK3 CSS'in görünüm parmak iziyle katlanması, TK4 belgeler.

## 12-12-2026 — Masaüstü: Haritadaki not penceresi senkron turunda kapanmıyor

- **Hata:** Haritada bir notun önizlemesine çift tıklayınca açılan küçük düzenleme penceresi birkaç saniye sonra kendiliğinden
  kapanıyordu (senkron eşleşmiş projede). Tıklama harita düzenini kaydediyor, senkron her yazmadan 3 sn sonra tur başlatıyor ve
  turdan önce renderer'dan bekleyen kayıtları istiyordu (SV4). Bu istek `flushPisiPendingSaves()` ile pencereyi kaydedip kapatıyordu.
- **Düzeltme:** `flushPisiPendingSaves({ keepModal })`; senkronun isteği (`renderer/sync/pisi-sync-live.mjs`
  `handlePisiSyncFlushRequest`) pencereye dokunmaz. Penceredeki kaydedilmemiş düzenleme kirli dosya olarak bildirilir (tur o dosyayı
  yazmaz), pencere kapanınca kaydedilir ve sonraki turla gider. Öteki çağıranlar (yeniden adlandırma, taşıma, yedek, proje ekleme)
  pencereyi eskisi gibi kaydedip kapatır.
- **Test:** yeni `scripts/electron-map-node-modal-sync-e2e.mjs` (`test:e2e` zincirinde): gerçek çift tıklamayla açılan pencereye
  turun gönderdiği istek gönderilir; dokunulmamış ve yazılmış pencere açık kalır, yazılan not kirli bildirilir ve diske yazılmaz,
  pencere kapanınca kaydedilir. Düzeltme olmadan ilk istekte düşüyor.

## 12-12-2026 — Masaüstü: İlk açılış tanıtımı açık pencereyi kapatmıyor

- **Hata:** Tanıtım henüz görülmemişse proje açıldıktan sonra kendiliğinden başlıyordu (yarım saniyelik bir sayaçla). Başlarken
  Ayarlar/Tercihler penceresini kapatıyordu (`startPisiTutorial` → `closePisiCommandCenter`). Proje açılırken Ayarlar'ı açan
  kullanıcı, pencerenin birkaç saniye sonra kendiliğinden kapandığını görüyordu. Quick Add gibi öteki pencereler de açık kalıyor,
  tanıtım onların üstüne açılıyordu.
- **Düzeltme:** `renderer/shell/pisi-tutorial.mjs` ilk açılış başlangıcını, görünür bir pencere (`aria-modal="true"`; tanıtımın kendi
  kartı sayılmaz) varken erteler; pencere kapanınca başlar. Tanıtımı Tercihler'den elle başlatmak değişmedi.
- **Test:** yeni `scripts/electron-tutorial-e2e.mjs` (`test:e2e` zincirinde): proje açılırken açılan Ayarlar ve Quick Add açık kalır,
  tanıtım onlar kapanınca başlar, görülen tanıtım yeniden açılışta gelmez. Düzeltme olmadan Ayarlar adımında düşüyor.

## 12-12-2026 — Belgeler: eskimiş dosya ve bölümler temizlendi

Yalnız `docs/` değişti; uygulama, test ve dosya biçimi değişmedi.

- **Silindi:** `docs/mobile-screens/m3-before/` (eski `mobile5` dalının M3 öncesi 12 ekran görüntüsü; M3 ve Tezhip ile görünüm
  baştan değişti, karşılaştırma işi bitti) ve `docs/formatting.md` (Prettier komutları; `CLAUDE.md` ve `package.json` ile aynıydı,
  hiçbir yer ona bağlanmıyordu).
- **Bitmiş planlardan çıkarıldı:** mobil, görev, senkron ve Tezhip planlarındaki "Oturum başlatma metinleri" (her faz bittiği için
  kullanılmıyordu). Mobil planın "Sonraki plan: aktarım" bölümü §8'den §7'ye geçti; ona bağlanan yerler güncellendi.
- **`docs/test-strategy.md`:** 13-11-2026 tarihli test envanteri (artık olmayan dosyaları da sayan tablolar ve o PR'ın geçmişi)
  kaldırıldı; kurallar kaldı, güncel sayı (271 test dosyasının 116'sı kaynak okuyor) yazıldı, liste `scripts/list-source-tests.mjs`'ten
  alınır.
- **`docs/global-search-navigation.md`:** görev sonuçları sürüm 2 kurala göre anlatılıyor (kayıt `tasks.json`'dan, görevin yeri
  `noteId`/`diaryDate`, açma `openPisiTaskLocation`); G5'te kalkan "eski kaynağı onarma" anlatımı çıktı.
- **Eski sürüm notları silindi:** `docs/releases/` altında yalnız GitHub'da yayın sayfası olan `v0.73.0` ve `v0.76.8` kaldı;
  `v0.10.0`, `v0.11.0`–`v0.11.3`, `v0.70.0` ve `v0.71.7` notları çıktı (yayınları GitHub'da yok; `v0.71.7` etiketi duruyor).
  `release.yml` yalnız etiketlenen sürümün notunu okur.
- Planların bitmiş fazlarındaki "Oku" listeleri ve görev planının inceleme bulguları, o günkü kodu anlatan kayıt oldukları için
  bırakıldı.

## 12-12-2026 — Mobil not editörü: satır içi kod, yapıştırılan biçim, yeni alıntı/kod blokları; bağımlılık düzeltmesi

- Mobil (`pisi-error.md` eski §5f'nin kalanı): masaüstünün bir notta tuttuğu satır içi `code`, `sub`, `sup` ve yapıştırılmış
  metnin span ve font'u (yalnız biçim, başlık, dil ya da Pisi'nin olmayan bir sınıf taşıyorsa) artık bloğu korumalı yapmaz:
  telefonda düzenlenir, etiketleri dosyada karakter karakter kalır, font'un rengi ekranda görünür (`shared/note-blocks.mjs`
  `isPisiKeptInlineTag`, `data/note-inline.mjs` `makeKeptNode`). `pisi-` sınıfı ya da yönetilen özniteliği olan span (ör. eski
  görev etiketi) salt okunur kalır.
- Mobil: araç çubuğunda **Alıntı** ve **Kod** düğmeleri vardır; blok alıntı ya da kod olur, yeniden basınca paragrafa döner
  (masaüstünün `blockquote`/`pre` biçimi, `note-patch.mjs` `retypeOpenTag`). Lucide `text-quote` ve `code` ikonları eklendi.
- Bağımlılık (`pisi-error.md` §5j): `tar` 8 zorlaması node-gyp 12'nin Node/Electron başlıklarını indirmesini bozuyordu
  ("extract needs input or file"). `package.json` `overrides` ile `node-gyp` 13.2'ye (tar 8 için yazılmış sürüm) zorlandı; başlık
  indirme ve `@electron/rebuild` ile küçük bir yerel modülün derlenmesi yerelde sınandı. Mobilde `@capacitor/cli`, `core` ve `android`
  8.7.1'e geçti; `@capacitor/cli` 8.7.1 kendisi tar 8 istediği için mobil `tar` zorlaması kalktı (`cap sync` Android projesinde
  bir şey değiştirmedi). Kilit dosyaları CI'nin npm 11'iyle yazıldı (npm 10 kapsamlı `overrides`'ı yanlış çözüp `@electron/asar`'ı
  3.4.1'e indiriyordu).
- `pisi-error.md` §5m yeniden doğrulandı (yukarı akışta değişiklik yok, açık kalır); §6 doğrulama görüntüsü yenilendi.
- Test: `mobile/tests/note-formats.test.mjs` (satır içi kod/sub/sup/font/yapıştırılan span, Alıntı ve Kod düğmeleri), mobil E2E
  `e2e/notes.spec.mjs` "satır içi kod, yapıştırılan span ve Alıntı/Kod düğmeleri" (ekran görüntüsü 99), kökte
  `tests/shared-html-tokens.test.mjs` (tutulan etiket kuralı), `tests/mobile-desktop-compat.test.mjs` "Notlar (pisi-error §5f
  kalanı)" (masaüstü Integrity yeni bulgu vermez, korumalı blok bayt bayt kalır) ve `tests/dependency-audit-policy.test.js`
  (node-gyp ≥ 13.2, iki pakette güvenlik bildirimli tar yok).

## 12-12-2026 — Kararsız E2E: "Promise was collected" (yeniden, test altyapısı)

Windows'ta Electron E2E'nin `electron-tasks-scale-e2e.mjs` adımı bir kez
`Error: Promise was collected` ile düştü (PR #259). Uygulama kodu değişmedi.

- **Neden:** 16-11-2026'daki düzeltme (`keepPagePromise`) sözü sayfada
  tutuyor, ama söz kendi `then`'inde bırakılıyordu. Bu tepki CDP'nin
  tepkisinden önce çalışır; Electron 43'ün V8'i (15.0) toplanan sözü GC
  sırasında hemen "toplandı" diye bildirir. İki tepki arasına giren bir GC
  çözülmüş sözü bile düşürüyordu (büyük ölçek projesinde bellek baskısı
  yüksek).
- **Düzeltme:** `scripts/e2e-cdp.mjs` sözü çözüldükten bir görev sonra
  (`setTimeout(…, 0)`) bırakır; CDP'nin tepkisi o zamana kadar çalışmış olur.
- **Test:** `tests/e2e-cdp-keep-promise.test.mjs` yeni durumu sınar
  (sonradan eklenen tepki çalışırken söz hâlâ tutulur); eski yardımcıyla
  düşüyor. `electron-tasks-scale-e2e.mjs` yerelde art arda 6 kez geçti.

## 12-12-2026 — Mobil: görev etiketleri ve başlıktaki not bağlantıları telefonda

- Mobil (`pisi-error.md` §5h, son madde): telefon görevin etiketlerini gösterir ve düzenler. Görev satırının sonunda ilk üç etiket
  `#etiket` olarak (fazlası `+n`) görünür; ayrıntıdaki **Etiketler** satırı etiket sheet'ini açar (`screens/tasks/task-tags.mjs`):
  yazılan etiket masaüstünün etiket kuralıyla eklenir (`#` atılır, en çok 20; geçersiz etiket söylenir), öbür görevlerin
  etiketlerinden seçilir ya da çarpıyla kaldırılır. Aynı etiket başka yazımla yeniden yazılmaz (V4); her değişiklik yalnız
  `tasks.json`'ı yazar (`task-edit.mjs` `getTaskTagAddition`, `getTaskTagRemoval`, `getTaskTagSuggestions`).
- Mobil: başlıktaki `[[Not]]` bağlantısı satırda notun adıyla, altı çizili okunur (`ui/task-row.mjs` `renderTaskTitle`); ayrıntıda
  her bağlantılı not bir **Bağlantılı not** satırıdır ve notu masaüstünün başlık kimliğiyle bulup açar (`task-links.mjs`; aynı
  başlıkta birden fazla not varsa en son değişen). Not bulunamazsa "Bağlantının gösterdiği not bulunamadı." görünür. Başlık alanı
  yazılan metni (`[[…]]` dahil) olduğu gibi gösterir.
- Test: `mobile/tests/task-tags-links.test.mjs` (satır, ayrıntı, etiket sheet'i, yeniden çizimde yazılan metin, kurallar), mobil E2E
  `e2e/tasks.spec.mjs` "görev etiketleri ve başlıktaki [[Not]] bağlantısı" (ekran görüntüleri 97, 98), kökte
  `tests/mobile-desktop-compat.test.mjs` "Görev etiketleri ve başlık bağlantıları (pisi-error §5h)": telefonun yazdığı etiket
  masaüstü görev servisinin kaydıdır, Etiketler panelinde sayılır ve Integrity yeni bulgu vermez; bağlantı iki tarafta aynı nota
  çözülür. Elle kabul: `docs/task-qa.md` §12'ye iki madde eklendi.

## 12-12-2026 — Masaüstü ve mobil: Etiket dizini hızlandı, Integrity bulguları İngilizce, gün devri iki cihazda doğru, mobil not editörü masaüstü biçimlerini düzenler

- Düzeltme (`pisi-error.md` §5r): Linux'ta not yeniden adlandırılınca yan klasörün (`inv_…`) kendi içinden gelen izleyici olayı
  dış değişiklik sayılıyor, arama dizini gereksiz yere baştan kuruluyordu. Olayın yolu ya da üst klasörü az önce iç değişiklik olarak
  işaretlendiyse olay da iç sayılır (`main/functions/project-watcher-core.js` `isPisiInternalWatchEvent`).
- Performans (`pisi-error.md` §5h'nin etiket dizini maddesi): etiket paneli her düzenlemeden sonra etkin haritanın notlarını ve bütün
  günlükleri ana süreçten tek tek okuyordu (2.000 notlu projede ~12 sn). Artık okunan dosyanın etiket blokları saklanır
  (`renderer/tags/pisi-tag-document-cache.mjs`), eksikler 100'lük partilerle `document.read-batch.v1` ile okunur ve yalnız değişen
  dosya (Pisi'nin kendi yazması, dış değişiklik, proje ekleme) yeniden okunur; editörde açık belge her zaman canlı içerikten okunur.
  Ana süreç iç yazma olayında günlük yollarını da gönderir (`diaryPaths`, `selectPisiWrittenDiaryPaths`). Ölçümde
  `tagIndexReadUntilQuietMs` 12.743 ms'den 2.672 ms'ye indi (`docs/task-scale-timing.json`).
- Düzeltme (`pisi-error.md` §5q): Project Integrity bulgularının iletileri ve onarım açıklamaları İngilizce arayüzde İngilizce görünür
  (Ayarlar'daki rapor, proje ekleme penceresi, dışa aktarma paneli). Metinler locale dosyalarına `{value}` kalıplarıyla eklendi; ana
  süreçteki Türkçe metin ve bulgu kimlikleri değişmedi.
- Düzeltme (`pisi-error.md` §5k): iki cihazdan biri bir günü yazmadan görmüş, öbürü görevi ertesi gün ilerletmişse o gün günlükte açık
  kalmıyordu. Cihaz son açık gününün kaydına o gün bitiş günü gelen takvimli tekrarları da yazar; gün devri bunlardan öbür cihazın o
  günden ileri taşıdığını da o günün `missed`'ine ekler (o gün tamamlanan ya da yazılan görev eklenmez; `shared/task-model.mjs`
  `rollPisiTaskForward` `seenDue`, `listPisiTasksDueOn`, `recordPisiTaskDaySeen`). Kayıt cihaz ayarıdır (masaüstünde ayar dosyası,
  telefonda `pisi.mobile.taskActiveDay`); proje biçimi ve senkron protokolü değişmez, eski kayıt "hiçbir şey görülmedi" sayılır.
- Mobil (`pisi-error.md` §5f): not editörü masaüstünün biçimli span'lerini (`pisi-inline-command-style`, yazarken biçim, yapıştırılan
  stil) kalın, italik ve renkleriyle gösterir ve düzenler; span'in açılış etiketi dosyada karakter karakter kalır. Başlık 4–5, alıntı,
  kod (Enter aynı blokta satır açar, boş son satırda Enter bloktan çıkar; yapıştırılan kod satırları ve girintileri korunur), HTML 4
  varlıkları (`&eacute;` gibi; `shared/html-entities.mjs`) ve kapalı/gizli alt maddeler artık düzenlenir (`shared/note-blocks.mjs`).
  Araç çubuğunda madde listesindeyken "Maddeyi dışarı al / içeri al" düğmeleri vardır; düzey masaüstünün yazdığı gibi
  (`data-pisi-bullet-indent`, en çok 6) yazılır (`note-patch.mjs` `reindentOpenTag`). Web bağlantıları (http, https, mailto)
  telefonun tarayıcısında açılır (`PisiFilesPlugin.openUrl`, `platform/file-opener.mjs`). Sheet bloğunun hücreleri salt okunur
  tablo olarak görünür (`screens/notes/sheet-view.mjs`). İmleç yardımcıları `note-caret.mjs`'e ayrıldı.
- Test: `tests/project-watcher-core.test.mjs` (yeniden adlandırma olayı), `tests/tag-document-cache.test.mjs` ve yeni Electron E2E
  `scripts/electron-tags-cache-e2e.mjs` (`test:e2e`'de; ikinci yenilemede hiçbir dosya okunmaz, dış değişiklik yalnız o dosyayı
  okutur), `scripts/electron-tasks-integrity-e2e.mjs` (dil İngilizceye geçince her bulgu ve onarım İngilizce, Türkçeye dönünce yine
  Türkçe), `tests/shared-task-missed.test.mjs`, `tests/task-service.test.mjs`, `mobile/tests/task-rollover.test.mjs`,
  `mobile/tests/data-tasks.test.mjs` ve S7 matrisinin yeni 25. senaryosu (bir cihazın gördüğü günü öbürü ilerletmişken o gün iki
  tarafta da açık kalır). Mobil: `mobile/tests/note-formats.test.mjs`, `mobile/tests/data-blocks.test.mjs`, `mobile/e2e/notes.spec.mjs`
  (gerçek Chromium'da span, kod, madde düzeyi ve web bağlantısı) ve kökte `tests/mobile-desktop-compat.test.mjs` (mobilin bu
  biçimlerdeki yamaları masaüstü denetiminden yeni bulgu almaz, dokunulmayan blok bayt bayt kalır).

## 11-12-2026 — Masaüstü: Arama yeni notu buluyor; import sırasında çöken test dosyası artık geçmiş sayılmıyor

- Düzeltme (`pisi-error.md` §5h'nin arama maddesi): "Yeni not" düğmesiyle oluşan not, arama dizini yeniden kurulana kadar
  aranamıyordu. Sebep daha genişti: dosya izleyicisi Pisi'nin kendi yazmalarını bilerek bırakır, bu yüzden Pisi'nin oluşturduğu,
  kaydettiği, yeniden adlandırdığı ya da sildiği hiçbir not arama dizinine ulaşmıyordu (kapanmış notun yeni içeriği de
  bulunmuyordu). Artık ana süreç kendi yazdığı notları ve haritaları ayrı bir kanalla bildirir (`project:internal-files-changed`;
  `path-security.js` `onPisiInternalFileChange`, süzgeç `project-watcher-core.js` `selectPisiWrittenDocumentPaths`: proje
  dışı, gizli klasörler, Çöp Kutusu, geçici dosyalar ve aramanın zaten taramadığı günlük klasörü gitmez);
  arama dizini bu yolları not eder ve yalnız o belgeleri, dizin bir sonraki
  istendiğinde yeniden okur (baştan kurmaz; kayıt sırasında arka planda okuma olmaz, görev başlığı yazmak yine hiçbir notu okumaz).
  Dizin henüz kurulmamışsa hiçbir şey yapılmaz.
- Düzeltme: arama dizini baştan kurulurken `.pisi` klasörüne de iniyordu; silinen notlar Çöp Kutusu'ndaki kopyalarıyla aramada
  çıkıyordu. Tarama artık Explorer gibi `.pisi` ve `.pisi-history` klasörlerini atlar.
- Düzeltme (`pisi-error.md` §5g): `main/functions/logger.js` süreç düzeyindeki `uncaughtException`/`unhandledRejection`
  yakalayıcılarını yalnız gerçek Electron ana sürecinde kurar. Testlerde (düz Node) kurulmaz; masaüstü modüllerini yükleyen bir
  test dosyası import sırasında çökerse `node --test` artık onu geçti saymaz, başarısız sayar.
- Test: `tests/test-runner-import-crash.test.mjs` logger'ı yükleyip import sırasında çöken bir test dosyasını `node --test` ile
  çalıştırır ve sürecin başarısız bittiğini denetler (düzeltme olmadan düşer); `tests/logger-process.test.mjs` yakalayıcıların düz
  Node'da kurulmadığını sınar. `tests/search-internal-writes.test.mjs` bildirilecek yolların kuralını ve iç yazma dinleyicisini sınar.
  Yeni Electron E2E `scripts/electron-search-new-note-e2e.mjs` (`test:e2e`'de): "Yeni not" ile oluşan not dizine delta ile girer,
  Explorer'dan adı verilip içeriği yazılıp kapatılınca başlığı ve içeriği arama penceresinden bulunur, silinince sonuçlardan çıkar
  (düzeltme olmadan düşer).
- Test düzeltmesi: `scripts/electron-tasks-scale-e2e.mjs`'in `waitForQuiet`'i artık etiket dizininin yenilenmesinin bitmesini de bekler
  (`isPisiTagsPanelRefreshIdle`, `renderer/tags/pisi-tag-index.mjs`). Yenileme bir editör değişikliğinden 1 sn sonra başlar ve önce
  `.node` okumaz; yavaş Windows makinesinde test bu boşluğu sessizlik sayıyor, etiket dizininin günlük okumaları görev tamamlamanın
  ölçümüne giriyordu (CI'da `completeClosedNote: only the diaries of its days are read`).
- Yeni bulgu: `pisi-error.md` §5r (Linux'ta not yeniden adlandırılınca izleyici yan klasörü dış değişiklik sanıyor, dizin gereksiz
  yere baştan kuruluyor).

## 11-12-2026 — Masaüstü: Proje bütünlüğü raporu sade Türkçe; belgeler güncel duruma getirildi

- Düzeltme (`pisi-error.md` §5a'nın kalanı): Ayarlar → Proje bütünlüğü raporundaki ilişki, belge, harita, özellik, Çöp Kutusu
  ve yarım kalan yazma bulgularının iletileri ve onarım açıklamaları artık sade Türkçe ("not", "harita", "özellik", "Çöp Kutusu";
  önce "Canonical relationship store", "Map node referansı", "Trash manifest", "atomic mutation" gibi karışık metinlerdi). Bulgu kodları,
  önem dereceleri ve onarımlar değişmedi. Türkçe `[PISI]` geliştirici günlüklerindeki "node"/"map" de "not"/"harita" oldu.
- Test: kaynak metni regex'le arayan bir sınama (`tests/project-integrity-contract.test.js`) davranış testine çevrildi
  (`tests/project-integrity-recovery.test.mjs`: yarım kalan ve tamamlanmış mutation günlüğü "İncele" sınıfında kalır, güvenli onarıma girmez,
  denetim günlüğe dokunmaz).
- Belgeler: `pisi-error.md` §1 ve §2 son yayının (v0.76.8) iş günlüklerine göre yeniden yazıldı (yayın hattı çalışıyor; paketler imzasız,
  güncelleme adresi yok, Store paketi atlanıyor); §6 snapshot'ı bugünün sayılarıyla yenilendi; çözülmüş §4, §5, §5a, §5i, §5n, §5o, §5p
  §7'ye "eski" olarak taşındı; yeni bulgu §5q (İngilizce arayüzde bulgular Türkçe). `docs/sync-qa.md` ve `docs/mobile-qa.md` sonuç
  satırları gerçek işaret durumunu söylüyor; `docs/mobile-plan.md` M10'a MVP'den sonra eklenen işaretsiz maddeler, `docs/sync-plan.md`'ye
  §5d'nin kapandığı yazıldı.

## 11-12-2026 — Masaüstü: Haritada uzaklaştırınca notlar arası bağlantı yeniden kurulabiliyor

- Düzeltme: Harita %60'ın altına uzaklaştırılınca ya da "Yalnız başlıklar" görünümü açıkken bir notun bağlantı portundan sürüklenen
  bağlantı öteki notta port göstermiyor, bağlantı kurulamıyordu: bu kartlarda portlar yalnız kart odaktayken görünüyordu. Artık fare
  üstüne gelen kartın portları her yakınlaştırmada görünür; bağlantı kartın gövdesine bırakılınca da kurulur ve bırakılan noktaya en yakın
  port seçilir (uzaklaştırınca port birkaç piksel kalıyordu).
- Test: `scripts/electron-map-editing-e2e.mjs` başlık kartlarında fareyle porttan porta ve kart gövdesine sürüklenen iki bağlantıyı
  sınar (düzeltme olmadan düşer).

## 10-12-2026 — Sürüm 0.76.8 hazırlığı

- Sürüm 0.76.8: `package.json`, `mobile/package.json` ve iki `package-lock.json`; sürüm notları `docs/releases/v0.76.8.md`.
  0.73.0'dan sonra 38 değişiklik var (Tezhip fazları ayrı ayrı, fazların içindeki düzeltmeler ve yazı renginin üç kısmı ayrı sayıldı;
  yalnız belge olan Tezhip planı TZ0 sayılmadı); liste sürüm notlarında.
- `npm run audit` temiz; `npm --prefix mobile run audit` orta ve üstü bulgu vermiyor (yalnız düşük dereceli bir `minimatch` bildirimi
  var, eşiğin altında).

## 10-12-2026 — Masaüstü: Türkçe arayüzde "node" ve "map" yerine "not" ve "harita"

- Türkçe arayüzdeki düğmeler, menüler, araç ipuçları, boş durum metinleri ve iletiler artık "not" ve "harita" diyor (ör. "Notu sil",
  "Haritayı sil", "Harita referansını kaldır", "Haritada göster", "Not özellikleri"). İngilizce arayüz zaten "note" ve "map" diyordu,
  değişmedi.
- Yeni dosyaların varsayılan adı Türkçe arayüzde "Yeni Not" ve "Yeni Harita". Mevcut dosyaların adı değişmez.
- Ana süreçten gelen hata iletileri de (ör. "Harita dosyası bulunamadı.", "Yalnız notlar ve haritalar silinebilir.") yeni terimleri
  kullanıyor. Proje bütünlüğü raporunun teknik açıklamaları ve geliştirici günlükleri olduğu gibi kaldı.

## 10-12-2026 — Masaüstü: Editörde bloklar fareyle sürüklenerek taşınıyor

- Düzeltme: Editörde bloklar fareyle taşınamıyordu (sürükleme kodu vardı ama hiç başlamıyordu). Artık bir bloğun üstüne gelince sağ
  kenarda bir tutamak (⠿) belirir; tutamağı sürükleyince bloğun ineceği yer ince bir çizgiyle gösterilir. Başlık kendi bölümüyle, madde
  alt maddeleriyle birlikte taşınır (Alt+Shift+↑/↓ ile aynı kural); taşıma kaydedilir ve tek Ctrl+Z ile geri alınır. Günlüğün görev
  bölümü tutamak göstermez ve hep son blok kalır.

## 10-12-2026 — Masaüstü: Görev satırının üstüne gelince başlık artık kaymıyor

- Düzeltme: Not bloğundaki ve günlük satırındaki bir görevin üstüne gelince boş çipler (Tarih, Öncelik, Tekrar, Hatırlatma, Etiket)
  beliriyor ve başlığı daraltıyordu; dar pencerede başlık yeniden kırılıyor, fare altındaki `[[Not]]` bağlantısı alt satıra iniyor ve tıklama
  çipe düşüyordu. Artık satırın üstüne gelince yalnız satırın sonunda soluk bir "+" belirir; yeri her zaman ayrılmıştır, başlık oynamaz. "+"ya
  tıklayınca boş çipler açılır, fare satırdan çıkınca kapanır. Dolu çipler eskisi gibi hep görünür.

## 10-12-2026 — Masaüstü: Açık temada kalan kontrast sorunları

- Düzeltme: Açık temada Sheet'in sütun menüsündeki tür kutusu ve "İkon" alanı koyu zeminde kalıyordu; artık beyaz. Menünün soluk etiketleri
  ("Açıklama", "Tip", "Genişlik"…) ve "Seçenekler" başlığı okunuyor; alanların ve görünüm kuralları penceresindeki seçicilerin kenarı
  belirgin. Sütun adı alanının turuncu odak kenarı biraz koyulaştı.
- Düzeltme: Açık temada görev panelinin süzgeç ve durum seçicileri, Bases-lite'ın sorgu alanı ve kayıtlı görünüm seçicisi ile özellik
  satırlarının alanları kenarsız gibi görünüyordu; artık kenarları belirgin.
- Düzeltme: Açık temada Arama sekmesindeki sözdizimi satırı, sonuç türü rozetleri ve Bağlantılar'daki sayılar ve rozetler biraz soluktu;
  artık okunuyor. Arama kutusunun ve sonuçların simgeleri ile Rollup penceresinin başlık simgesi açık turuncu yerine koyu turuncu.
- Koyu, Tezhip ve Tezhip gece görünümleri değişmedi.

## 10-12-2026 — Masaüstü: Tezhip Bases, sağ panel ve görev çalışma alanı (TD9)

- Tezhip ve Tezhip gece'de Bases-lite'ın tablo ve kart görünümü, sağ panelin Özellikler, Zihin haritası, Etiketler, Bağlantılar ve Arama
  sekmeleri, not araç çubuğunun altındaki özellik düzenleyicisi ve görev çalışma alanının bütün görünümleri (Liste, Kanban, Takvim, Zaman
  çizelgesi, İlerleme) Tezhip'te: dolu kutular yerine ince çizgiler, Garamond başlıklar, lacivert seçim; turuncu ve mavi vurgular kalktı.
- Masaüstü Tezhip tamamlandı: Tercihler'deki Tezhip kartlarında "Geliştiriliyor: bazı yüzeyler henüz…" notu artık yok.
- Düzeltme: Açık temada Bases-lite'taki not bağlantıları, senkron eşleştirme penceresindeki açıklamalar, özellik silme düğmesi, Etiketler
  sekmesindeki not adları ve "Görevler" başlığı, boş Bağlantılar bölümündeki "Kayıt yok", görev panelinin "Görev ekle" düğmesi ve kart
  etiketleri beyaz zeminde okunmuyordu; artık okunuyor.
- Düzeltme: Açık temada özellik satırının tür seçicisinde ok simgesi alan boyunca tekrarlanıyordu; artık tek.
- Koyu görünüm değişmedi; Açık görünümde yalnız bu düzeltmeler var.

## 10-12-2026 — Masaüstü: Tezhip Sheet ve Paint (TD8)

- Tezhip ve Tezhip gece'de Sheet kâğıt üstünde cetvelli bir defter gibi: ince çizgiler, Garamond sütun harfleri ve satır numaraları;
  seçili hücre ve başlık turuncu yerine lacivert.
- Sütun menüsü ve görünüm kuralları penceresi öteki pencerelerle aynı çerçevede (altın çift çizgi, Garamond başlık); soluk kalan etiketler
  ve menü eylemleri artık okunuyor. Hücre menüsü, değer seçiciler ve araç çubuğunun renk, şekil ve kalem boyu menüleri kâğıt renginde.
- Rollup bloğu ve düzenleme penceresi Tezhip'te; tuvalin beyaz sayfası kalıyor, çevresinde ince bir çerçeve var.
- Düzeltme: Tezhip'te not kaydırılınca Sheet'in başlığı ve arama kutusu araç çubuğunun üstüne biniyordu; artık altından geçiyor.
- Düzeltme: Açık temada koşullu renkler hiç görünmüyordu; Sheet ve Canvas başlığı ile sütun menüsündeki eylemler beyaz üstünde beyazdı.
  Artık görünüyor.
- Koyu görünüm değişmedi; Açık görünümde yalnız bu düzeltmeler var.

## 10-12-2026 — Masaüstü: Tezhip pencereler (TD7)

- Tezhip ve Tezhip gece'de açılan bütün pencereler aynı görünümde: Görev ekle, görev ayrıntısı, komut paleti, global arama, çalışma merkezi
  (Ayarlar, Tercihler…), Bases-lite, sürüm geçmişi, dışa aktarma, proje ekleme ve cihaz eşleştirme. Kâğıt zemin, üst kenarda altın çift çizgi,
  Garamond başlık; içeride kutular yerine ince çizgiler.
- Ana düğme (Kaydet, Görevi ekle, Projeyi denetle…) koyu mürekkep renkli yuvarlak düğme, gece görünümünde lacivert. Seçili sekme, seçili sonuç
  ve odak halkası lacivert; turuncu ve mavi vurgular kalktı. Silme ve geri yükleme gibi düğmeler zencefre kırmızısı.
- Bases-lite'taki not bağlantıları ve geçmişteki "Bu sürümü geri yükle" düğmesi Tezhip'te artık okunuyor.
- Düzeltme: görev ayrıntısı penceresi, "Yer" listesinde uzun bir not adı olunca yana kayıyordu; artık bütün görünümlerde kaymıyor.
- Düzeltme: Tercihler'de "Editor commands", "LaTeX support", ".. commands", açıklamaları, "On/Off" ve "Add badge" Türkçe arayüzde İngilizceydi;
  artık "Editör komutları", "LaTeX desteği", ".. komutları", "Etkin/Kapalı" ve "Rozet ekle".
- Koyu ve Açık görünüm, bu iki düzeltme dışında değişmedi.

## 10-12-2026 — Masaüstü: Pisi'nin köşesi (TD6)

- Tezhip'te pencerenin sağ alt köşesinde, gün cetvelinin ucunda Pisi duruyor. Ara sıra göz kırpıp kuyruk sallıyor, beş dakika
  dokunulmazsa uyuyor; tıklayınca ya da bir görevi tamamlayınca seviniyor. Hiçbir yere götürmüyor.
- Köşe hiçbir şeyi örtmüyor: açıkken sağ panel ve gün cetveli ona yer bırakıyor. Pencere küçükse (1280 × 700'den az) köşe gizleniyor.
- Pencere arka plandayken Pisi duruyor; sistemde hareket azaltma açıksa tek karede kalıyor.
- Ayarlar → Tercihler → Görünüm'deki "Pisi'yi göster" ile kapatılabiliyor. Gün cetveli kapalıyken (Koyu ve Açık'ta varsayılan) köşe de yok.

## 09-12-2026 — Masaüstü: alt gün cetveli (TD5)

- Pencerenin altında iki haftalık gün cetveli var: bir güne tıklayınca o günün günlüğü açılır. Açık görevi olan gün çizgiyle, geçmişte
  açık görevi kalan gün kırmızı çizgiyle, bugün dolu daireyle işaretli. Oklarla önceki ve sonraki haftaya geçilir; "Bugün" bu haftaya
  döner, "Takvimi aç" görev çalışma alanını takvim görünümünde açar.
- Cetvel Tezhip ve Tezhip gece'de kendiliğinden görünür. Koyu ve Açık'ta kapalıdır; Ayarlar → Tercihler → Görünüm'deki "Gün cetveli" ile
  her görünümde açılıp kapatılabilir. Kapalıyken yer kaplamaz.
- Düzeltme: Tezhip görünümünde pencerenin en altındaki 8 piksellik şerit kesiliyordu.

## 09-12-2026 — Masaüstü: Tezhip harita (TD4)

- Tezhip ve Tezhip gece görünümünde harita kâğıt zeminde: düğümler ince kenarlı sade kartlar, başlıkları Garamond. Alt düğümleri olan
  merkez düğüm lacivert kenarlı ve altın halkalı, seçili düğümün üstünde lacivert badem.
- Bağlantılar lacivert (hiyerarşi, düz), yeşil (akış, kesik) ve altın (eş düzey, noktalı). Sol altta bağlantı türlerinin açıklaması,
  sağ altta tek kutuda yakınlaştırma yüzdesi, yakınlaştırma ve geri al/yinele düğmeleri.
- PNG/PDF dışa aktarma Tezhip'te de kâğıt zeminli ve kesik/noktalı çizgili. Ayarlar'dan harita rengi seçtiysen Tezhip'te de o renk kullanılır.
- Düzeltme: haritanın PNG/PDF çıktısında ızgara noktaları hiç çizilmiyordu; artık bütün görünümlerde çizilir.
- Koyu ve Açık görünüm değişmedi.

## 09-12-2026 — Masaüstü: Tezhip editör (TD3)

- Tezhip ve Tezhip gece görünümünde notun üstünde başlığı Garamond yazıyla, altında altın çift cetvel ve lacivert bademle görünür; üstünde
  "Not · oluşturma günü" (günlükte günün adı) yazar. Başlık metinle birlikte kayar, araç çubuğu üstte kalır, metin ortalanmış bir sütundadır.
- Metindeki başlıklar Garamond, bağlantılar lacivert ve altı altın çizgili, görevlerin onay kutusu yuvarlak; araç çubuğu kutusuz.
- Ayarlar'dan başlık rengi seçtiysen Tezhip'te de o renk kullanılır. Koyu ve Açık görünüm değişmedi.

## 09-12-2026 — Masaüstü: Tezhip pencere çerçevesi (TD2)

- Tezhip ve Tezhip gece görünümünde başlık çubuğu, sekmeler, Gezgin, sağ panel ve görev listesi yeni görünümde: kâğıt zemin, altın çift
  çizgiler, seçili olanlar lacivert. Başlık çubuğunda proje adı ve ortada bir arama kutusu var; tıklayınca genel arama açılır.
- Görev panelinin üstünde "Görevler" başlığı ve açık görev sayısı, onay kutuları yuvarlak. Sağdaki takvimde bugün lacivert ve altın halkalı.
- Koyu ve Açık görünüm değişmedi.

## 09-12-2026 — Masaüstü: Tezhip görünümü seçilebilir (TD1)

- Ayarlar → Tercihler → Görünüm'de dört seçenek var: Koyu, Açık, Tezhip ve Tezhip gece. Tezhip kâğıt zemin, lacivert ve altın süsle
  açık temanın üzerine gelir; Tezhip gece koyu temanın üzerine. İkisi de "geliştiriliyor": bazı yüzeyler henüz açık ya da koyu temada.
- Seçim bu cihazda saklanır ve uygulama yeniden açılınca geri gelir; projeye bir şey yazılmaz. Koyu ve Açık görünüm değişmedi.
- Başlıklar için EB Garamond yazı tipi masaüstüne de eklendi (lisansı `assets/fonts/eb-garamond-OFL.txt`).

## 09-12-2026 — Mobil: öteki ekranlar Tezhip görünümünde (TM5)

- Notlar, Görevler, Takvim ve Haritalar sekmelerinin başlığı büyük EB Garamond. Arama ve "Görev ekle" kutusuz, altı koyu çizgili;
  filtreler ve görünüm seçimi küçük büyük harfli yazılar, seçili olan lacivert ve altı altın çift çizgili.
- Notlar: filtrede her seçeneğin sayısı yazar ("Tümü 6"). Satırlar kartsız; günlük satırı italik gün adıyla ("Perşembe, 12 Kasım"),
  gün "14 Kasım" biçiminde.
- Takvim: büyük ay başlığı ve italik yıl, yuvarlak oklar, altın çift cetvel ve badem. Bugün lacivert dolu ve altın halkalı, seçili gün
  lacivert kenarlı (tarih seçicide de).
- Görev detayı, sheet'ler, diyaloglar, eşleştirme ekranı ve harita da aynı dile geçti. Davranış değişmedi.

## 09-12-2026 — Mobil: Pisi'nin köşesi (Tezhip TM4)

- Pisi sekmesinin sağ altındaki köşede artık Pisi oturuyor: arada göz kırpar, kuyruğunu sallar; 5 dakika dokunulmazsa uyur. Ekrana ya
  da köşeye dokunmak, görev tamamlamak ve uygulamaya dönmek onu uyandırır. Köşeye dokununca ya da bir görev tamamlanınca sevinir.
- Pisi yalnız Pisi sekmesi ekrandayken ve uygulama öndeyken oynar; başka sekmede ya da arka planda durur. "Animasyonları kaldır"
  açıkken tek karede durur.
- Ayarlar → "Pisi'yi göster" (varsayılan açık). Kapalıyken köşe kalkar, gün cetveli tam genişlik olur.
- Görseller şimdilik yer tutucudur (`docs/design/tezhip/pet/`).

## 09-12-2026 — Test: senkron matrisi gün cetvelini kullanır

- İki cihazlı senkron matrisinin (`scripts/sync-e2e-matrix.mjs`) telefon tarafı, 4. ve 24. senaryolarda günü kaldırılan tarih
  çarkı yerine gün cetvelinden (TM3, `[data-ruler="track"]`) seçer. Uygulama davranışı değişmedi.

## 09-12-2026 — Mobil: Pisi sekmesinde gün cetveli (Tezhip TM3)

- Sağ alttaki çapraz tarih çarkının yerini ekranın altındaki yatay gün cetveli aldı. Gün dokunarak seçilir; cetveli kaydırmak
  yalnız günler arasında gezdirir, seçili günü değiştirmez. Seçilen gün cetvelin ortasına kayar.
- Bugün lacivert dolu ve altın halkalı, seçili gün lacivert kenarlı görünür; görev ve günlük noktaları aynı kalır. Açık görevi kalmış
  geçmiş günün altında kırmızı çizgi vardır (ekran okuyucu "gecikmiş görev var" der).
- Cetvelin solundaki ay adı tarih seçiciyi açar; başka bir gün seçiliyken yanında "Bugün" düğmesi görünür. Üstteki tarih düğmesi,
  "Bugün" etiketi ve "Bugüne dön" düğmesi kalktı; menü düğmesi "Günlük" etiketiyle aynı satırda.
- Cetvelin üstünde ince altın çift cetvel, sağ altta Pisi'nin köşesi (şimdilik boş çeyrek daire; Pisi TM4'te gelecek). Klavye açıkken
  cetvel ve köşe gizlenir; yatay ekranda ve %130 yazıda kontroller üst üste binmez.

## 09-12-2026 — Mobil: Pisi ekranının yeni düzeni (Tezhip TM2)

- Pisi sekmesinin menü düğmesi sol alttan sağ üste taşındı: koyu daire içinde kedi logosu, ince altın halka. Klavye açıkken de görünür
  kalır.
- Üstteki büyük tarih başlığı kalktı. Gün, solda küçük başlık etiketi olarak durur ve dokununca tarih seçici açılır; "Bugün" ve
  "Bugüne dön" yanında. Ekran okuyucu seçili günün tam adını ekranın başlığı olarak okumaya devam eder.
- Günlük kutusuz, kâğıda yazılır gibi; "Görevler" büyük başlık ve koyu çizginin altında, sonunda açık görev sayısı ("4 açık"). Grup
  başlıkları "BU GÜN · 4" biçiminde; "Görev ekle" satırının üstünde kesikli çizgi.
- Davranış değişmedi; tarih çarkı TM3'te gün cetveline dönüşecek.

## 09-12-2026 — Mobil: Tezhip renkleri, EB Garamond başlıklar ve ortak bileşenler (TM1)

- Pisi Mobil'in açık teması kâğıt, koyu teması "gece mürekkebi" paletine geçti (`docs/design-plan.md` §3.2): vurgu turuncu yerine
  lacivert, gecikmiş ve tehlikeli işlemler zencefre kırmızısı, altın yalnız süs. Bütün renk çiftleri kontrast testinden geçer. Harita
  bağlantıları hiyerarşide lacivert, akışta yeşil, eş düzeyde altın-kahve (K7). Açılış ekranı ve sistem çubuğu yeni zemin rengini alır.
- Başlıklar, sheet ve diyalog başlıkları ile küçük başlık etiketleri uygulamayla gelen EB Garamond yazısıyla çizilir (OFL; Türkçe harfler
  dahil, 178 KB); gövde ve editör sistem yazısında kalır.
- Alt menünün üstünde ince altın çift cetvel, etkin sekmede badem; görev satırının onay kutusu yuvarlak (gecikmişte kırmızı kenarlı);
  birincil düğme ve "Yeni not" düğmesi hap biçiminde, kartlar yerine ince çizgiler.
- Davranış değişmedi; Pisi sekmesinin düzeni ve tarih çarkı TM2–TM3'te değişecek.

## 09-12-2026 — Tasarım: Tezhip planı (TZ0)

Yalnız belge; uygulama davranışı değişmedi.

- Mobil ve masaüstü arayüzün "sade tezhip" görünümüne geçiş planı `docs/design-plan.md` olarak eklendi: onaylanan
  kararlar (K1–K8), değişmez kurallar (TV1–TV9), açık ve "gece mürekkebi" koyu tema renkleri kontrast değerleriyle,
  EB Garamond başlık yazısı, pet kare dizisi sözleşmesi ve fazlar (mobil TM1–TM5, masaüstü TD1–TD6).
- Tasarım tuvalinde seçilen ekranların görüntüleri `docs/design/tezhip/` altına, yer tutucu pet kare dizisi (56×58,
  beş animasyon) ve JSON'u `docs/design/tezhip/pet/` altına kondu.
- `docs/mobile-plan.md` tasarım ilkeleri güncellendi: köşedeki çapraz tarih çarkı yerini alttaki gün cetveline ve sağ
  alt köşedeki Pisi'ye bırakır; Pisi sekmesinin menü düğmesi sağ üstte, tek elle kullanım ilkesinin bilinen istisnası.
- `CLAUDE.md`'ye "Tasarım (Tezhip)" bölümü eklendi.

## 07-12-2026 — CI: `main`'de aynı kod yeniden test edilmez; masaüstü E2E yalnız masaüstü değişikliklerinde

Yalnız CI; uygulama davranışı değişmedi.

- CI validate, Coverage ve Electron E2E her değişiklikte iki kez çalışıyordu: PR'da ve birleşince `main`'de. Son 15
  birleştirmenin 15'inde `main`'deki kod PR'da test edilen kodun birebir aynısıydı (ağaçlar aynı); 20-11-2026'dan beri
  E2E kırmızılarının yarısı (14'te 7) bu ikinci çalıştırmadaydı. Üç iş akışında da `main`'e push'ta önce bir `gate`
  işi çalışır (`scripts/ci-verified-gate.mjs`): commit'i yapan birleşmiş PR'ı bulur, `main`'in ağacını PR başının
  ağacıyla karşılaştırır ve aynı iş akışının PR çalıştırmasında atlanacak her işin geçtiğini denetler. Hepsi
  sağlanırsa işler atlanır. Dal `main`'in gerisindeyken birleştirme, PR'da kırmızı ya da bitmemiş iş, doğrudan push ya
  da herhangi bir hata işleri çalıştırır; `gate` işi düşerse de işler çalışır. Audit her zaman çalışır.
- Electron E2E yalnız masaüstüne ulaşabilen yollarda çalışır: `*.md`, `docs/`, `server/`, `.github/` (kendi iş akışı
  hariç) ve `mobile/` (`mobile/src/data/` hariç; proje ekleme E2E'si projeyi onunla kurar) tek başına değiştiyse
  çalışmaz. Son 25 PR'ın 5'i böyleydi.
- `main`'de atlanan E2E, harita performans raporunu da üretmez; rapor PR çalıştırmasında durur.
- Test: `tests/ci-verified-gate.test.mjs` karar kuralını doğrudan sınar (her şüphede çalıştır) ve iş akışlarını YAML
  olarak okur: `gate` yalnız `main`'e push'ta çalışır, atlanabilen işler ona bağlıdır ve `gate`'e verilen iş adları
  gerçek iş adlarıyla (matris dahil) birebir aynıdır; Windows işinin adı bozulunca test düştü. Kapı gerçek depoda
  #232'nin birleşmesine karşı çalıştırıldı: validate ve coverage için "atla", Windows E2E PR'da henüz bitmediği için
  "çalıştır" dedi.

## 07-12-2026 — E2E: genel arama testindeki yarış ve Windows'ta süre eşikleri

Yalnız testler; uygulama davranışı değişmedi.

- `scripts/electron-shell-e2e.mjs`: Mod+P ile açılan genel arama penceresi hemen görünür, kutu ise odağı bir sonraki
  animasyon karesinde alır (`openPisiGlobalSearch`). Test pencereyi görür görmez Escape basıyordu; odak gelmeden
  basılan Escape editöre gidiyor, pencere kapanmıyordu (`main`'de 04-12-2026'da, bir PR dalında 05-12-2026'da, Linux).
  Test artık Escape'ten önce kutunun odağı almasını bekler. Doğrulama: uygulamada odak 300 ms geciktirilince eski test
  CI'daki hatayla ("Timed out waiting for global search closed") düştü, yenisi geçti.
- `scripts/electron-tasks-scale-e2e.mjs`: süre sınırları Windows'ta denetlenmez; süreler yine ölçülür ve yazılır,
  okuma/yazma denetimleri iki sistemde de geçerlidir. Son 28 Windows çalıştırmasında tamamlama 129–706 ms (ortanca
  175 ms) sürdü; 04-12-2026'da runner dakikalarca yavaşladı, tamamlama 4,4 sn sürdü ve aynı işteki sonraki betikler 5–10
  kat yavaş çalıştı (yedekleme 11 sn yerine 50 sn, harita geçmişi 16 sn yerine 153 sn). Linux'ta sınırlar aynen durur.
- `scripts/electron-project-merge-e2e.mjs`: birleştirmenin bitmesini bekleme süresi 30 sn'den 120 sn'ye çıktı. Bu bir
  süre sınırı değil, bekleme; aynı yavaşlamada aşılmıştı (Windows'ta bütün betik ortanca 95 sn sürüyor).

## 07-12-2026 — CI: bağımlılık denetimi ayrı iş, yeni uyarı testleri durdurmaz

CI'da (`ci.yml`) ve Mobil iş akışında (`mobile.yml`) `npm run audit`, doğrulama işinin ikinci adımıydı. Yeni bir
güvenlik uyarısı yayımlandığı gün audit düşüyor, aynı işteki biçim denetimi, lint ve testler o commit için hiç
çalışmıyordu. Son üç haftada başarısız CI işlerinin üçte biri (72'de 24) buydu; 05-12-2026'da `main`'e giren iki
birleştirmede testler bu yüzden hiç çalışmadı.

- Audit iki iş akışında da kendi `audit` işidir ve doğrulamayla paralel çalışır. Yeni bir uyarı yalnız `audit`
  satırını kırmızı yapar; `validate` kodun durumunu ayrıca gösterir. Kural değişmedi: orta düzey ve üstü her
  bulguda iş kırmızıdır, istisna yoktur. Sürüm ve Store iş akışlarında audit yayından önce çalışmaya devam eder.
- Test: `tests/dependency-audit-policy.test.js` iki iş akışını YAML olarak okur. `npm run audit` yalnız `audit`
  işinde çalışmalı; ne iş ne adım düşmesine izin vermeli (`continue-on-error`); hiçbir iş onu beklememeli.
  Eski regex denetimi bu yapı denetimine çevrildi; yeni test eski iş akışlarıyla düştü.

## 07-12-2026 — Windows E2E: duman testi soğuk açılışta 15 sn'yi aşıyordu

`main`'deki "Electron E2E" (windows-latest) çalıştırması `scripts/electron-smoke-e2e.mjs`'te "Renderer startup did not
reach interactive state." ile düştü; öteki 29 betik geçti. Betik çalıştırmanın ilki olduğu için soğuk açılışı öder:
Electron ikilisi yeni indirilmişti ve arayüz 18 sn'de yüklendi (`Temiz arayüz yüklendi`), betik ise 15 sn bekleyip arayüz
hazır olduktan 0,8 sn sonra vazgeçti. Önceki başarılı çalıştırmada aynı betik toplam 11,6 sn sürmüştü. Uygulamada
hata yok.

- Yalnız açılış beklemeleri (DevTools sayfası ve etkileşimli renderer) 60 sn'ye çıktı
  (`PISI_E2E_STARTUP_TIMEOUT_MS`); sonraki adımların süreleri değişmedi.

## 06-12-2026 — Yazı renkleri Word'ün koyu modu gibi temaya uyar; vurgu ve Sheet hücreleri de

Kullanıcı bildirimi: yazı rengi tema değişince sabit kalıyordu; Word'de koyu temaya geçince siyah yazı beyaz, koyu
renkler açık görünüyor. Kullanıcının kararı: üç kısım birden (renkleri Word gibi ters çevirmek, eski notlar ve Sheet
hücreleri, vurgulu metin).

- Word'ün yöntemi belgelenmemiş; Microsoft'un tarifi "renkler yeni kontrasta uyacak biçimde kaydırılır", rengin kendisi
  belgede değişmez. Görünen davranış: ton (kırmızılık, mavilik) kalır, açıklık ters çevrilir.
- Yazı rengi (`<font color>`): 04-12-2026'dan beri koyu temada koyu renkler bir alt sınıra kadar açılıyordu; siyah,
  koyu gri ve gri aynı soluk griye (yaklaşık `#989898`) toplanıyor, renk "sabit" görünüyordu. Artık açıklık ayna gibi
  çevrilir ve ton korunur: koyu temada siyah neredeyse beyaz, koyu gri açık gri, lacivert açık mavi; açık
  temada beyaz neredeyse siyah, açık gri koyu gri, sarı koyu sarı. Hareket eden renkler arasında koyu olan koyu, açık
  olan açık kalır; zaten okunan renkler seçildiği gibi görünür. Araç çubuğu paletinin 24 rengi iki temada da editörle
  en az 4,5:1 kontrastlıdır. Kural `styles/40-editor.css` (OKLCH açıklığı: koyu `max(L, 0,96 − 0,28 L)`, açık
  `min(L, 0,69 − 0,47 L)`).
- Eski notlar: 04-12-2026'dan önce yapıştırılmış metindeki satır içi `color` (ör. `style="color: rgb(64, 64, 64)"`)
  temaya hiç uymuyordu. Not okunurken `<font color>`'a çevrilir (yapıştırmanın bugünkü biçimi); düz siyah atılır ve
  temayı izler. Not dosyası yalnız not kaydedilince bu biçimle yazılır; eski sürümler `<font color>`'ı zaten gösterir,
  telefon not rengini göstermez. Kural `renderer/editor/pisi-editor-ink.mjs` (`liftPisiInlineTextColors`,
  `sanitizePisiEditorHtml` çağırır). Sheet tabloları ve düzenlenemeyen parçalar dönüştürülmez.
- Sheet hücresinin yazı rengi ekranda `--pisi-sheet-text-color` ile çizilir ve not yazısıyla aynı kuralla çevrilir;
  Sheet modeli rengi seçildiği gibi tutar (`pisi-editor-sheet-database-dom.mjs`).
- Vurgu: vurgunun (satır içi zemin, dolgulu Sheet hücresi) rengi iki temada da aynı kalır; üstündeki yazı açık vurguda
  koyu, koyu vurguda açık çizilir, yazı renginin tonu korunur (sarı vurgudaki kırmızı yazı kırmızı kalır). Vurgunun açık
  mı koyu mu olduğunu `pisi-editor-ink.mjs` editördeki bir MutationObserver ile işaretler (`data-pisi-hl-tone`; yükleme,
  yazma, araç çubuğu, yapıştırma, geri alma ve Sheet çizimi); işaret kayıtta süzülür, dosyaya yazılmaz. Saf kural
  `renderer/editor/pisi-editor-ink-core.mjs` (`getPisiHighlightTone`: koyu ve açık yazıdan hangisi daha okunuyorsa;
  saydam ya da okunamayan zemin temanın yazı rengini alır).
- `pisi-error.md` §5l çözüldü. `docs/editor-paste-rules.md` güncellendi.
- Testler: `tests/editor-ink-core.test.mjs` (yeni); `scripts/electron-editor-theme-colors-e2e.mjs` (kullanıcı akışı
  E2E'sinden çalışır): araç çubuğuyla verilen renklerin iki temada ters çevrilmesi ve sırası, paletin tamamında 4,5:1,
  saklanan rengin değişmemesi, eski satır içi rengin `<font color>`'a dönmesi ve kaydı, adlı vurgu rengi, araç
  çubuğuyla verilen sarı ve lacivert vurgu ile sarı vurgudaki kırmızı yazı, işaretin kaydedilmemesi ve vurgu
  kalkınca silinmesi, Sheet hücresinin lacivert yazısı ve sarı dolgusu. Yeni test eski kodla düştü (siyah koyu temada
  `[152, 152, 152]`).

## 06-12-2026 — Windows E2E: ilk açılış rehberi yapıştırma testinin tıklamasını alıyordu

- `main`'de (0.73.0 birleşmesi) Electron E2E'nin Windows işi `scripts/electron-user-workflow-e2e.mjs`'te düştü: üç
  tıklamayla kopyalanan satır yerine `Adım 1 / 8` yapıştırıldı. Neden: bu betik ilk açılış rehberini kapatmıyordu.
  Editörden odak çıkınca rehber 500 ms'lik zamanlayıcıyla başlar (`renderer/shell/pisi-tutorial.mjs`); yapıştırma
  testinin gerçek fare tıklamaları zamanlamaya göre rehber kartına düşüyordu. Uygulama hatası değil, yalnız test.
- Betik, öteki E2E betikleri gibi rehberi açılışta tamamlanmış sayar (`pisi.tutorial.v1.completed`).
- Doğrulama: yerelde editörden odak alınıp 1,5 sn beklenince düzeltmeden önce rehber açıldı ve test aynı hatayla
  (`'Adım 1 / 8'`) düştü; düzeltmeyle rehber açılmadı ve test geçti. Betik `xvfb-run -a` ile baştan sona geçti.

## 06-12-2026 — Sürüm 0.73.0 hazırlığı; bağımlılık güvenlik güncellemesi: `glob`

- `main`'deki CI'ın `validate` işi `npm run audit`'te düşüyordu: `glob` 14.0.5 ve öncesi için yeni bir orta dereceli
  güvenlik bildirimi yayımlandı (GHSA-c6wh-w8c3-cv3g, `root`/`cwd` yolunda süslü parantez varsa mutlak `ignore` deseni
  atlanır). `glob` 7'yi `electron-builder`'ın getirdiği `@electron/asar` 3.4.1 ve `temp` → `rimraf` 2.6.3 kullanıyordu;
  `glob` 7'nin düzeltilmiş sürümü yok. Uygulamanın çalışma zamanı bağımlılıkları etkilenmiyordu.
- Kökte aralıkla sınırlı override'lar: `"@electron/asar@<4.3.2": "^4.3.4"` (electron-builder 27 de asar 4 kullanıyor;
  API aynı) ve `"temp": { "rimraf": "^6.1.4" }`; lock'ta `glob` yalnız 14.0.7. Sınandı: `npm ci` (npm 11),
  `electron-builder --linux dir` asar 4 ile `app.asar` üretti, `@electron/universal`'ın asar yardımcıları
  (`mergeASARs`, `generateAsarIntegrity`, `detectAsarMode`) asar 4 ile çalıştı, `temp.track()` + `cleanupSync` çalıştı.
  rimraf 6'nın bıraktığı geri çağırmalı API yalnız Squirrel hedefinde etkili olabilir (`pisi-error.md` §5m).
- `npm run audit` ve `npm --prefix mobile run audit` temiz; `npm run validate` geçti.
- Sürüm 0.73.0: `package.json`, `mobile/package.json` ve iki `package-lock.json`; sürüm notları `docs/releases/v0.73.0.md`.
  0.71.7'den sonra 13 değişiklik var (kopyala-yapıştır düzeltmesi beş, başlık ve yazı rengi iki değişiklik sayıldı);
  liste sürüm notlarında.

## 05-12-2026 — Sağ paneldeki Arama boş açılır

Kullanıcı bildirimi: sağ paneldeki Arama sekmesi açılınca hiçbir şey yazılmadan sonuç listesi doluyordu (son açılanlar
ve proje öğeleri). Artık liste boş açılır ve durum satırında "Aramak için yazmaya başlayın." yazar; sonuçlar yazdıkça
gelir, arama kutusu silinince liste yeniden boşalır. Genel arama penceresi (Mod+P) değişmedi.

- Kural `renderer/search/pisi-search-panel.mjs` (`renderPisiRightSearchIdle`); yeni metin TR ve ENG locale'lerinde.
- Test: `scripts/electron-shell-e2e.mjs` (sekme açılınca liste boş, yazınca sonuç ve sayısı gelir, Ctrl+A + Backspace
  ile silinince boşalır).

## 04-12-2026 — Kopyala-yapıştırda biçim, boşluk ve vurgu hataları

Kullanıcı bildirimi: not yazarken kopyala-yapıştırda biçim bazen korunmuyor, fazladan boşluk ekleniyor ya da metin
vurgulu (highlight) geliyordu. Hatalar gerçek uygulamada Ctrl+C/Ctrl+V ile ve Word, Google Docs, web sayfası ve
VS Code pano örnekleriyle doğrulandı. Kullanıcının kararları: dışarıdan gelen yazı tipi ve boyutu atılır (not kendi
yazı tipiyle görünür); yazı rengi korunur ama temaya uyarlanır.

- Pisi'nin kendi kopyalaması: tarayıcı kopyalanan metnin ekrandaki stilini panoya yazıyordu (koyu temanın zemini
  `rgb(30, 30, 30)`, yazı rengi, `Verdana`, `15px`). Yapıştırılan kelimenin arkasında koyu kutu çıkıyor, kopyalanan
  satırlar temaya sabitleniyordu (açık temada açık gri yazı). Artık kopyala ve kes notun kendi HTML'ini yazar
  (`renderer/editor/pisi-editor-clipboard.mjs`). Bir bloğun içinden seçilen parça satır içi yapıştırılır: başlıktan
  bir kelime paragrafa yapıştırılınca yeni başlık bloğu oluşmaz. Üç tıklamayla seçilen satır fazladan boş satır
  getirmez. Görev, görsel, dosya, Sheet, Canvas ve rollup içeren seçimler kendi işleyicilerinde kalır.
- Tarayıcının hesaplanmış stili (Pisi'den ya da başka bir sayfadan) tanınır ve atılır; kalın, italik, altı çizili,
  üstü çizili ve hizalama kalır. Sayfa ve blok zemini (beyaz, gri, siyah) vurgu olarak gelmez; gerçek vurgu (Docs,
  Word sarısı) kalır. Yazı rengi `<font color>` olur, iki temada da okunur; düz siyah atılır. Yazı tipi ve boyut
  atılır, başlıklar Pisi'nin başlık görünümünü alır. Stil artık hem bloğa hem iç `span`'a iki kez yazılmaz.
- Boşluklar: editör boşlukları olduğu gibi gösterdiği için dış HTML'deki girinti ve satır sonları metne boşluk olarak
  giriyordu. Artık tarayıcıdaki gibi tek boşluğa iner, satır başı ve sonundaki boşluk gider; `pre`/`pre-wrap` metin ve
  `&nbsp;` korunur.
- Google Docs içeriği tek bloğa giriyordu (`<b id="docs-internal-guid…">` sarmalayıcısı); paragraflar artık ayrı
  bloklardır. Word madde listeleri `·        Birinci madde` metni yerine düzeyine göre madde ya da numaralı bloktur.
- Tek satırlık yapıştırma boş bir satırda da o satırın türünü korur (boş başlık satırına yapıştırılan metin başlık
  kalır).
- Dosya biçimi değişmedi. Bu tarihten önce yapıştırılmış, rengi sabitlenmiş metin kendiliğinden düzelmez; "Biçimi
  temizle" kaldırır.
- Kurallar: `renderer/tags/pisi-paste-style-core.mjs` (saf), `pisi-paste-sanitize.mjs`, `pisi-paste-blocks.mjs`,
  `pisi-editor-blocks.mjs`; `docs/editor-paste-rules.md` güncellendi. `pisi-error.md` §5l'nin yapıştırma kısmı çözüldü.
- Testler: `tests/editor-paste-style-core.test.mjs` (yeni); `scripts/electron-editor-paste-e2e.mjs` gerçek
  Ctrl+C/Ctrl+X/Ctrl+V (blok içi parça, başlıktan kelime, madde blokları, üç tıklama, kes + geri al) ve Google Docs,
  Word, web, girintili HTML örnekleri. Yapıştırma kaynağını regex ile okuyan iki eski test kaldırıldı (davranışları
  bu E2E'de).

## 04-12-2026 — Seçili paragrafın soldaki turuncu çizgisi kalktı

Kullanıcı bildirimi: editörde imlecin bulunduğu paragrafın solunda kalın, belirgin turuncu bir çizgi görünüyordu.

- Etkin blokun (`.pisi-editor-block.pisi-block-active`) soldaki 2 px vurgu çizgisi kaldırıldı; yalnız çok hafif zemin
  tonu kalır. Kural `styles/58-workspaces-platform.css`. Rollup, dosya ve görsel bloklarının etkin görünümü değişmedi.

## 04-12-2026 — Başlıklar ve yazı renkleri temaya uyar

Kullanıcı bildirimi: not başlıkları her iki temada da aynı turuncuydu; açık temada seçilen bir yazı rengi (ör. gri)
koyu temada siyah zeminde görünmüyordu. Kullanıcının kararı: başlıklar koyu temada açık turuncu, açık temada koyu
turuncu olsun.

- Başlık rengi temayı izler: koyu temada `#f5b041` (zeminle 8,9:1), açık temada `#a85a00` (5,1:1). Ayarlar → Node →
  "Headerlar"dan elle seçilen renk iki temada da korunur; "Varsayılanlara dön" yeniden temayı izletir. Eski varsayılan
  turuncu (`#f39c12`) kayıtlıysa kullanıcı seçimi sayılmaz, temayı izler. Kural tek yerde:
  `renderer/shell/pisi-theme-colors-core.mjs` (harita kartı rengi de aynı kuralla temayı izlemeye devam eder).
- Yazı rengi (araç çubuğu, `<font color>`) notta değişmeden saklanır; yalnız ekranda okunur tutulur: koyu temada fazla
  koyu renk aynı tonda açılır (siyah, gri, lacivert), açık temada fazla açık renk koyulaşır (beyaz, sarı). Zaten okunan
  renkler neredeyse değişmez; her sRGB rengi zeminle en az 4,5:1 olur. Vurgulu metnin rengine dokunulmaz. Kural
  `styles/40-editor.css` (CSS `attr()` + göreli renk; dosya biçimi ve telefon değişmedi).
- Testler: `tests/theme-colors-core.test.mjs` (yeni), `tests/theme-preferences.test.js` (harita kartı ve başlık rengi
  tema değişiminde davranış testi; regex testi davranış testine çevrildi); E2E
  `scripts/electron-editor-theme-colors-e2e.mjs` (yeni, kullanıcı akışı E2E'sinden çalışır: Tercihler'den tema seçimi,
  araç çubuğu renk komutu, iki temada başlık rengi ve kontrast ölçümü, saklanan rengin değişmemesi).

## 04-12-2026 — Geciken görev kendi gününde kalır

Kullanıcı bildirimi: masaüstünde ve telefonda dün tamamlanmayan görev bugüne geliyor, tekrar eden görev bugünde bir
daha görünüyordu. Kullanıcının kararları: yapılmayan görev o günde kalır; tekrar eden görevin dünü açık kalır, bugün
yeni tekrar görünür; Pisi'nin açılmadığı günler için tekrar oluşmaz; geçmiş bir günde işaretlenen görev o güne sayılır.

- Bugünün günlüğündeki "Gecikenler" grubu (telefonda "Gecikmiş") kalktı. Geciken görev kendi gününün günlüğünde açık
  kalır; görev panelinin "Geciken" süzgeci ve öncelik sırası değişmedi.
- Gün devri: takvimli tekrar eden (`daily`, `weekdays`, `weekly`, `biweekly`, `monthly`) ve bitiş günü geçmiş görev, Pisi
  açılınca, açıkken gün değişince, pencere/uygulama öne gelince (gün değiştiyse) ve senkronla görev gelince bugüne ya da
  kuralın sonraki ilk tarihine gelir. Cihazın Pisi'yi en son açık tuttuğu gün (bilinmiyorsa görevin yazıldığı bitiş günü)
  o günün günlüğünde açık satır olarak kalır; açılmayan günler için satır oluşmaz. Masaüstünde `task.rollover.v1`,
  telefonda `TaskRepo.rollover` (`mobile/src/app/task-rollover.mjs`); kural `shared/task-model.mjs`
  (`rollPisiTaskForward`, `listPisiTaskRollovers`, `stepPisiTaskActiveDay`). Son açık gün cihaz ayarıdır
  (`pisi-settings.json` `taskActiveDays`, telefonda `pisi.mobile.taskActiveDay`) ve masaüstünde atomik mutation
  commit edildikten sonra yazılır.
- Tamamlama günü: `task.complete.v1` (ve telefonda `complete(id, { day })`) işaretlenen satırın gününü alır; geçmiş bir
  günün satırı o güne, öteki her işaret bugüne sayılır. Yapılmayan günün işareti yalnız o günün tamamlamasını yazar,
  görevi ilerletmez ve kilitlenmez; geri alınınca gün yeniden açılır.
- Dosya biçimi: görev kaydına isteğe bağlı `missed` (`YYYY-MM-DD` listesi) eklendi; boşsa yazılmaz, eski kayıtlar
  değişmeden okunur, eski sürüm alanı korur (GV12). Günlük bölümü yapılmayan günleri de listeler. Senkronda `missed`
  iki tarafın birleşimidir, çakışma sayılmaz (`shared/sync-merge-tasks.mjs`, vektör `missed-days-of-both-devices`).
- Testler: `tests/shared-task-missed.test.mjs` (yeni), `shared-task-diary`, `shared-task-random`, `shared-sync-merge`,
  `task-edit-core`, `task-service` (gün devri, açık günlük GV9, son açık günün commit'ten sonra yazılması), GV15
  uyumluluk testi (gün devri ve geçmiş günde tamamlama masaüstü ve telefonda aynı baytlar); mobilde `task-rollover`,
  `data-tasks`, `pisi-model`, `pisi-screen`; E2E `scripts/electron-tasks-missed-e2e.mjs` (yeni: açılışta gün devri,
  yapılmayan günün satırı, satırın gününde tamamlama), `electron-tasks-editor-e2e.mjs`, Playwright `pisi`, `calendar`,
  `large-project`; senkron matrisine 24. senaryo (iki cihaz ayrı ayrı devreder, yapılmayan günler birleşir, telefon dünü
  kendi gününde işaretler). Matrisin 4. senaryosu artık günlüğü olmayan ileri bir günde çalışır (fixture'ın geciken
  günlük görevi açılışta bugüne geldiği için bugünün günlüğü baştan vardır).
- Bilinen sınır: bir cihaz bir günü yazmadan gördüyse ve ertesi gün öbür cihaz önce devrettiyse o gün açık kalmayabilir
  (`pisi-error.md` §5k).

## 04-12-2026 — Bağımlılık güvenlik güncellemesi: `tar` ve `minimatch`

- CI'ın `validate` işi (masaüstü ve Mobile) `npm run audit`'te düşüyordu: geliştirme bağımlılıkları `tar` (bütün 7.x,
  ilk temiz sürüm 8.0.2) ve `minimatch` (7.4.0–11.0.7) için yeni yüksek dereceli bildirimler yayımlandı. Uygulamanın
  çalışma zamanı bağımlılıkları etkilenmiyordu.
- `minimatch`: mevcut override hedefi `^11.0.8`'e çekildi; lock 11.0.10.
- `tar`: `electron-builder` (`app-builder-lib`), `node-gyp` ve mobilde `@capacitor/cli` en yeni sürümlerinde bile `tar ^7`
  istiyor; kökte ve `mobile/package.json`'da aralıkla sınırlı override `"tar@<8.0.2": "^8.0.2"` eklendi (lock 8.1.2).
  tar 8 baştan yazılmış bir sürüm olduğu için çağıranlar sınandı: `cap sync android` Capacitor şablonunu tar 8 ile açtı,
  `npm run dist:linux` AppImage ve deb üretti, electron-builder ve node-gyp'in dosyadan `create`/`extract` çağrıları aynı
  seçeneklerle çalıştı. node-gyp'in dosyasız akış kullanımı tar 8'de çalışmıyor; Pisi'de yerel bağımlılık olmadığı için
  bugün etkisiz (`pisi-error.md` §5j). Upstream tar 8'e geçince iki override kaldırılır.
- `npm run audit` ve `npm --prefix mobile run audit` temiz.

## 04-12-2026 — Sürüm sayfası sadeleşti: platform başına bir indirme

Paketleme ve yayın işi; uygulama davranışı ve dosya biçimi değişmedi. Sürüm sayfasında 22 dosya vardı (6'sı macOS
paketi); kullanıcı hangisini indireceğini bulamıyordu.

- Sürüm sayfasında yalnız şunlar görünür: Windows Setup x64, Windows Portable x64, macOS universal DMG, Linux x64
  AppImage ve Android APK. Bu beş dosyanın SHA-256 değerleri sürüm notunun altında katlanmış "SHA-256" bölümündedir.
  GitHub'ın kendi eklediği iki "Source code" arşivi kaldırılamaz.
- Öteki dosyalar yine üretilir ve doğrulanır ama sürüm sayfasına konmaz: Windows ARM64 Setup ve Portable, Linux deb,
  güncelleme manifesti `latest.json` (+ `.sig`), `SHA256SUMS*.txt` listeleri ve isteğe bağlı GPG imzası. Bunlar yayın
  workflow çalışmasının `pisi-extra-files` artifact'ında 90 gün durur. Seçim `scripts/release-assets.mjs`'tedir
  (eksik indirme yayını durdurur); test `tests/release-assets.test.mjs`.
- macOS: yalnız universal DMG üretilir (Intel ve Apple silicon'da yerel çalışır). Ayrı x64/ARM64 DMG'ler ve üç ZIP
  kalktı; ZIP yalnız macOS uygulama içi güncellemesi için gerekir, Pisi'nin güncelleyicisi yalnız Windows'tadır.
- Linux: ARM64 AppImage ve deb kalktı; x64 AppImage ve deb üretilir.
- `release.yml` ve `packaging-smoke.yml` paket sayısı denetimleri yeni hedeflere göre (tam bir DMG, tam bir x64
  AppImage ve deb); belgeler `docs/macos-linux-release.md`, `docs/auto-update.md`, `README.md`.

## 01-12-2026 — Sürüm 0.71.7 hazırlığı; bağımlılık güvenlik güncellemesi

- `main`'deki CI'ın `validate` işi `npm run audit`'te düşüyordu: geliştirme bağımlılığı `cross-spawn` 7.0.6 için 28-11-2026'da
  kritik bir güvenlik bildirimi yayımlandı (GHSA-ghv9-86vm-4v8m, Windows'ta toplu dosya çalıştırırken komut enjeksiyonu).
  `cross-spawn`'ı `eslint`, `electron-builder` ve mobilde `@capacitor/cli` getiriyor; düzeltilmiş 7.1.2 hepsinin `^7`
  aralığında olduğundan `overrides` gerekmedi, yalnız `package-lock.json` ve `mobile/package-lock.json` güncellendi.
  Uygulamanın çalışma zamanı bağımlılıkları etkilenmiyordu. `npm run audit` ve `npm --prefix mobile run audit` temiz.
- Sürüm 0.71.7: `package.json` ve `mobile/package.json` (Android uygulamasının "Hakkında" satırı da bunu gösterir),
  sürüm notları `docs/releases/v0.71.7.md`. Önce 0.71.0 olarak hazırlanmıştı (#217); yayımlanmadan yeni kurala göre
  çevrildi. Sürüm kuralı: her düzeltme ya da küçük geliştirme son haneyi bir artırır (PR değil, değişiklik sayılır);
  9'dan sonra ortadaki hane artar (0.70.9 → 0.71.0). 0.70.0'dan sonra 17 değişiklik var; liste sürüm notlarında.
  Kapsam: proje birleştirme (PB0–PB4), telefon hatırlatma bildirimleri ve 0.70.0 sonrasındaki mobil ve senkron
  düzeltmeleri.

## 01-12-2026 — Proje birleştirme: senkron ve telefon (PB4)

Test ve belge işi; uygulama davranışı ve dosya biçimi değişmedi. Proje ekleme artık senkronlu masaüstü ve telefonla
birlikte uçtan uca sınanıyor (`docs/project-merge-plan.md` PB4).

- İki cihazlı senaryo matrisine 23. senaryo (`scripts/sync-e2e-matrix.mjs`; matris 22 senaryo çalıştırır):
    - eşleşmiş masaüstünde bugünün günlüğü açıkken Ayarlar → "Başka bir Pisi projesini bu projeye ekle" arayüzden
      çalışır (`scripts/sync-e2e/desktop.mjs` `mergeProject()`); kaynak `scripts/sync-e2e/merge-source.mjs`: iki
      harita, ilişkiler, görseller, sürüm 2 görevler, günlükler ve yarın 10:00'a hatırlatmalı bir görev;
    - önizleme sayıları, temiz Integrity, projenin baştan yüklenmemesi, açık günlüğün yenilenmesi denetlenir; ekleme
      yalnız eklenen klasöre, `diary/`'ye ve `.pisi/` otoritelerine yazar;
    - eklenen ve birleşen her dosya sunucuya bir kez gider, başka dosya gitmez; alan ve cihaz kaydı aynı kalır;
    - telefon bütün görevleri ve günlükleri alır; bugünün günlüğü aynı kimlikle tektir ve Pisi sekmesinde iki
      projenin metnini gösterir; eklenen görev Görevler sekmesinde görünür, hatırlatması telefonda planlanır; eklenen
      harita notları ve çizgileriyle çizilir, haritadan açılan notun görseli iner; kaynak klasör değişmez.
- `scripts/electron-project-merge-e2e.mjs`: kaynağa bir iki dakika sonrasına hatırlatmalı görev eklendi; eklemeden
  sonra masaüstü onu planlar ve bildirimi gösterir (plan §3.3).
- Düzeltmeler:
    - `scripts/generate-project-fixture.mjs` günlüklerin yan klasörünü oluşturmuyordu; üretilen projede Project
      Integrity her günlük için `document-sidecar-missing` veriyordu. Artık oluşturur; `directories` sayısı da bunları
      sayar. `tests/project-fixture-generator-v2.test.mjs` bütün raporun boş olduğunu, iki üreteç testi yan
      klasörlerin varlığını denetler.
    - Matrisin telefon denetimi, alt klasördeki notların henüz inmemiş eklerini eksik ek bulgusu sayıyordu; artık
      eki notun klasörü ve `image/<sha>.png` referansıyla eşler.
    - `.github/workflows/sync-server.yml` proje birleştirme dosyaları değişince de çalışır.
    - `scripts/electron-tasks-integrity-e2e.mjs` CI'da Linux ve Windows'ta ara sıra düşüyordu: açık nottaki onarımdan
      sonra Ayarlar projeyi yeniden denetlerken rapor düğmesiz "Denetleniyor…" gösteriyor, test bu ara durumu
      "onarıldı" sanıp bir sonraki onarımın düğmesini bulamıyordu. Test artık raporun çizilmesini bekler.
- Cihazda kabul: `docs/sync-qa.md` §7.1 (başka bir projeyi ekleme) ve `docs/mobile-qa.md` §4 "Senkron ve
  eşleştirme"ye madde eklendi.

## 30-11-2026 — Proje birleştirme: Ayarlar arayüzü (PB3)

Masaüstü işi; dosya biçimi değişmedi. Birleştirme artık Ayarlar'dan yapılabilir.

- Ayarlar → "Başka bir projeyi ekle" → **"Başka bir Pisi projesini bu projeye ekle"**
  (`renderer/portability/pisi-project-merge.mjs`, lazy CSS `pisi-project-merge.css`):
    - Önce açık belgelerin bekleyen kayıtları yazılır, sonra klasör seçilir.
    - Önizleme penceresi Ayarlar'ın üstünde açılır. Kaynak projeyi, notların nereye gideceğini (yeni klasör, adı
      düzenlenebilir; ya da proje kökü), eklenecekleri (not, harita, yeni ve birleşen günlük günü, görev, ilişki,
      özellik, kopyalanan dosya, boyut) gösterir. Durduran nedenler kırmızı, uyarılar sarıdır; durduran neden varsa
      "Ekle" basılamaz. Klasör adı ya da yer değişince önizleme yenilenir.
    - "Ekle": yedek klasörü tanımlıysa önce yedek alınır. İlerleme şeridi "Proje ekleme: n / m" olarak görünür.
      Önizlemeden sonra projelerden biri değiştiyse önizleme yenilenir ve kullanıcı yeniden onaylar (BV3).
    - Sonra Explorer, görev deposu, takvim, arama dizini ve birleştirmenin yeniden yazdığı açık belge (birleşen
      günlük) yenilenir. Etkin haritanın ilişkileri değiştiyse harita da yenilenir.
    - Sonuç penceresi neyin nereye eklendiğini ve Project Integrity sonucunu gösterir. Eklemeden önce bu projede olan
      bulgular ve kaynak projede zaten olan bulgular ("Kaynaktan geldi") yeni bulgulardan ayrılır (BV8).
- `project.merge.apply.v1` başarılı yanıtı artık `sourceFindings` taşır: kaynak projenin kendi Project Integrity
  bulguları (`code`, `entityId`, `path`). Denetim kaynağa yazmaz (BV1); denetlenemezse `null`.
- Saf kurallar `renderer/portability/pisi-project-merge-core.mjs`'te: durduran neden ve uyarı iletileri, özet
  satırları, istek alanları, uygulama hatalarının iletisi ve bulguların ayrılması.
- TR ve ENG locale'e pencerenin metinleri eklendi.
- Test:
    - `tests/project-merge-window-core.test.mjs` (7 test): her durduran neden ve uyarının iletisi ve iki locale'de
      olması, özet satırları, boyut, istek, uygulama yanıtları, bulguların ayrılması.
    - `tests/project-merge-service.test.mjs` +1 test: kaynakta notu silinmiş bir görev bulgusu birleştirmeden sonra
      "kaynaktan geldi" sayılır, yeni bulgu yoktur, kaynağın baytları aynıdır.
    - Electron E2E `scripts/electron-project-merge-e2e.mjs` (`test:e2e` zincirinde). Masaüstünün yaptığı proje,
      veri katmanıyla kurulan açık projeye eklenir:
        - bozuk `tasks.json` ve projenin kopyası (kimlik çakışması) nedenleriyle reddedilir, hiçbir şey yazılmaz;
        - önizleme sayıları, klasör adı değişikliği, ilerleme şeridi ve sonuçta temiz Integrity sınanır;
        - sonra Explorer'daki klasör, görev panelindeki ve takvimdeki görevler, haritanın ilişki çizgisi denetlenir;
        - 14 Kasım'ın tek günlüğü iki içerikle ve ayraçla durur; editörde açık olan günlük de yenilenir;
        - kopyalanan notun görseli yüklenir, PDF'i yeni yerinden açılır, özellik gelir, kaynak değişmez.
    - `scripts/electron-dialog-layering-e2e.mjs`: proje ekleme penceresi Ayarlar'ın üstünde; onay penceresi ve
      ilerleme şeridi onun üstündedir.

## 30-11-2026 — Proje birleştirme: main servisi ve sözleşmeler (PB2); PB1 düzeltmeleri

Masaüstü işi; arayüz ve dosya biçimi değişmedi. Ayarlar'daki düğme PB3'te gelecek; bu sürümde birleştirme yalnız
sözleşmelerden çağrılabilir.

- `main/functions/project-merge.js` (PB2): kaynak klasörü yalnız okur, açık projeye tek atomik mutation'da yazar
  (`project.merge.apply.v1`).
    - Okuma: her girdi boyutu ve zamanıyla, notların, haritaların ve otoritelerin metni, bitmemiş mutation günlüğü ve
      canlı `.pisi.lock` denetimi. `.git` ve `node_modules` gezilmez. Kaynağa kilit, günlük, geçmiş ya da senkron
      durumu yazılmaz (BV1).
    - Yeni durduran durumlar: kaynakta sembolik bağlantı ya da junction, okunamayan klasör, 200.000'den çok girdi,
      diskte yetmeyen yer, masaüstünün ilişki deposunun yazarken düşüreceği ilişki (BV4).
    - Önizleme bir parmak izi taşır: kaynağın her girdisi (boyut ve zaman), açık projenin adları ve metinleri,
      yerleşim ve klasör adı. Önizlemeden sonra biri değişirse uygulama durur ve yeni önizlemeyi döndürür (BV3).
    - Uygulama önce planın oluşturacağı yolların boş, yeniden yazacağı dosyaların önizlemedeki gibi olduğunu denetler.
      Değişecek günlükler not geçmişine `before-project-merge` olarak yazılır (§3.4). Sonra klasörler, kopyalar
      (geçici dosya + yeniden adlandırma) ve belgeler, en son otoriteler kendi yazıcılarıyla yazılır. Yazmalar
      Pisi'nin kendi yazması olarak işaretlenir. Görevler commit'ten sonra `pisi:tasks-changed` (`source: 'merge'`)
      ile duyurulur, ilerleme `pisi:progress` (`merge`) ile gider.
- `main/functions/project-merge-domain.js`: `project.merge.source.choose.v1` (klasör penceresi; testte
  `PISI_TEST_MERGE_SOURCE_DIR`), `project.merge.inspect.v1` (önizleme; yedek klasörü yoksa `no-backup-folder` uyarısı),
  `project.merge.apply.v1`.
    - Bilinmeyen alan `INVALID_FIELD` ile reddedilir.
    - Yalnız pencereden seçilen klasör okunur (`MERGE_SOURCE_NOT_CHOSEN`).
    - Yedek klasörü tanımlıysa önce yedek alınır; alınamazsa birleştirme başlamaz (`MERGE_BACKUP_FAILED`).
    - Ayraç başlığı uygulamanın dilindedir ("‹Kaynak› projesinden" / "From the ‹Kaynak› project").
- PB1 planlayıcısında düzeltilen hatalar (`project-merge-core.js`):
    - Birleşen günlüğün kimlik eşlemesi `relation` özellik değerlerine uygulanmıyordu (plan §3.4). Değer kaynak
      günlüğün kimliğini taşıyorsa artık hedef günlüğün kimliğine döner.
    - `.git`, `node_modules`, yarım kalmış `.tmp` dosyaları ve Office kilit dosyaları (`~$…`) da kopyalanıyordu.
      Project Integrity ve senkron bunları zaten atlıyordu; artık birleştirme de atlar.
- Test: `tests/project-merge-service.test.mjs` (8 test). Gerçek klasörlerde seç → önizle → ekle; Integrity temiz,
  kaynağın baytları ve klasörleri aynı.
    - Fault injection dört yerde keser: ilk yazmadan sonra, yarıda, otoritelerden önce ve commit'ten hemen önce. Proje
      her seferinde baytı baytına önceki hâlindedir. Kopya atomik günlüğe yazılmayınca test kırılır.
    - Önizlemeden sonra kaynağın ya da açık projenin değişmesi, sözleşme alanları, sembolik bağlantı, bitmemiş
      mutation, canlı kilit, düşecek ilişki, yedek ve dil ayrıca sınanır.
    - Testler, uygulamanın son yüklediği depolama köprüsüyle (`storage-project-fs-bridge.js`) çalışır. Köprü yokken
      görünmeyen bir hata böyle bulundu ve düzeltildi: köprü olmayan dosyayı `STORAGE_NOT_FOUND` ile bildirir.
- `tests/project-merge-core.test.mjs` +1 test (iki düzeltme); iki testin ortak kurulumu
  `tests/project-merge-harness.mjs`'te.

## 30-11-2026 — Proje birleştirme: plan ve saf planlayıcı (PB0, PB1)

Masaüstü işi; arayüz ve dosya biçimi değişmedi, henüz hiçbir şey yazılmıyor.

- `docs/project-merge-plan.md`: Ayarlar → "Başka bir Pisi projesini bu projeye ekle" planı (PB0–PB4) onaylanan
  kararlarla birlikte:
    - kaynak varsayılan olarak `<kaynak adı>/` alt klasörüne gider, köke ekleme seçenektir;
    - aynı günün günlükleri ayraçla birleşir;
    - kimlik çakışması reddedilir;
    - yedek klasörü varsa önceden yedek alınması zorunludur;
    - kaynak proje dokunulmadan kalır.
- `main/functions/project-merge-core.js` (PB1): iki projenin anlık görüntüsünden birleştirme planını üreten saf
  modül. Diske dokunmaz; planı PB2'deki servis tek atomik mutation'da uygulayacak.
    - Notlar, haritalar, yan klasörler, ekler ve not geçmişi kopyalanır.
    - Köke eklemede ad çakışması uygulamanın `Başlık__kimlik` kuralıyla çözülür; `map.references` ve `relation`
      yolları yeniden yazılır.
    - Görevler, ilişkiler (masaüstü graf kurallarıyla), özellikler (aynı adlı başka türdeki tanım kaynak adıyla
      ayrılır), görünümler ve şablonlar birleşir.
    - Aynı günün günlüğü ayraç başlığıyla birleşir; ekleri hedef günlüğün yan klasörüne gider; kaynak günlüğe giden
      bağlantı, ilişki ve harita kaydı hedef günlüğe döner. Dokunulan her günlüğün görev bölümü kuraldan yeniden
      üretilir.
    - Durduran durumlar: aynı ya da iç içe proje, Pisi projesi olmayan klasör, bitmemiş mutation, okunamayan otorite,
      kimlik çakışması, ilişki kuralı ihlali.
    - Uyarılar: belirsizleşen başlıklar, yol taşıyan eski işaretler, okunamayan belge, eski görev biçimi.
- Test: `tests/project-merge-core.test.mjs` (7 test). Masaüstünün ürettiği fixture, mobil veri katmanıyla kurulan
  başka bir projeye alt klasöre ve köke eklenir; masaüstü Project Integrity'si bulgu bulmaz ve kaynağın baytları
  değişmez. Günlük bölümünü yeniden üretme adımı kapatılınca testlerin dördü kırılır.

## 30-11-2026 — Masaüstü: başka proje klasörü seçince proje değişir

Masaüstü işi; dosya biçimi değişmedi, kullanıcı verisi kaybolmadı.

- Hata: bir not ya da harita açıkken "Proje klasörü seç" ile başka bir klasör seçilince proje değişmiyordu. Ekranda "İstenen
  yol aktif proje klasörünün dışında." (×3) ve "Bekleyen değişiklikler kaydedilemedi; proje yeniden yüklenmedi."
  şeritleri çıkıyor, eski proje ekranda kalıyordu. Bu arada main süreci yeni klasörü kilitlemiş ve son proje olarak
  kaydetmişti, bu yüzden eski projenin sonraki kayıtları da reddediliyordu.
- Neden: `chooseAndLoadProject` bekleyen kayıtları klasör seçiminden önce yazıyor, main seçilen klasörü hemen etkin
  proje yapıyor (`project:choose-folder` → `tryLockProjectFolder`). Ardından `loadProject` aynı kayıtları ikinci kez
  yazmaya çalışıyordu; eski projenin yolları artık etkin projenin dışında kaldığı için yazma reddediliyor ve yükleme
  yarıda kesiliyordu.
- Düzeltme: `loadProject` bekleyen kayıtları yalnız aynı proje yeniden yüklenirken yazar. Başka projeye geçişte bu
  kayıtları çağıranlar geçişten önce yazar (`chooseAndLoadProject`, `restorePisiProjectFromBackup`). Yazılan metin
  geçişten önce eski projeye kaydedilir.
- Test: `scripts/electron-project-switch-e2e.mjs` (`npm run test:e2e` içinde): açık ve düzenlenmiş not varken başka
  klasör seçilir. Yeni proje görünür, hiçbir şerit ya da sayfa hatası çıkmaz, yazılan metin eski projenin notunda durur
  ve yeni klasör son proje olarak kaydedilir. Eski kodda yukarıdaki şeritlerle kırılır. Klasör penceresi testte
  `PISI_TEST_PROJECT_DIR` ile yanıtlanır (yalnız paketlenmemiş derlemede).

## 30-11-2026 — Masaüstü: eşleştirme ve onay pencereleri Ayarlar'ın üstünde

Masaüstü arayüz işi; dosya biçimi değişmedi.

- Hata: Ayarlar → Senkron → **Cihaz eşleştir** penceresi Ayarlar penceresinin altında açılıyordu; QR kodu ve kısa kod
  görünmüyor, pencere kapatılamıyordu. Ayarlar `.pisi-command-center-overlay` (z-index 14000), eşleştirme penceresi
  `.pisi-sync-dialog-overlay` (12500) katmanındaydı. Aynı nedenle Ayarlar'dan sorulan onay penceresi
  (`#pisi-confirm-overlay`, 12000: "Bağlantıyı kaldır", cihaz iptali, Project Integrity "Onar") Ayarlar'ın, not
  penceresinin (30000) ve öteki pencerelerin altında; bildirim şeritleri (13000) de Ayarlar'ın altında kalıyordu.
- Düzeltme: başka bir pencerenin üstünde açılan pencereler en üstteki pencereden (not penceresi ve açılır menüleri, 32000) yükseğe alındı: eşleştirme penceresi 33000, onay penceresi 34000, bildirim şeritleri 35000. Onay eşleştirme
  penceresinin, bildirim onayın üstündedir.
- Test: `scripts/electron-dialog-layering-e2e.mjs` (`npm run test:e2e` içinde): gerçek uygulamada her pencerenin
  ortasında `document.elementFromPoint` ile o pencerenin bulunduğunu denetler: Ayarlar üstünde eşleştirme penceresi ve
  kapatma düğmesi, eşleştirme penceresi üstünde onay, Ayarlar üstünde onay ve bildirim, not penceresi üstünde onay. Eski
  CSS'te "covered by section.pisi-sync-client-settings" ile kırılır. `docs/sync-qa.md` eşleştirme maddesi güncellendi.

## 30-11-2026 — Mobil: yeniden açılınca notlar ve senkron eşleşmesi yerinde

Mobil işi; dosya biçimi değişmedi, kullanıcı verisi silinmemişti.

- Hata: hatırlatma bildirimlerinden (27-11-2026) beri telefonda uygulama kapatılıp açılınca Notlar sekmesi boş
  kalıyor, Ayarlar → Senkron "Eşleştir" gösteriyordu; görevler ve günlük görünüyordu. Proje açılışı Android'in bildirim
  iznini okumayı (`reminders.ready()`) bekliyordu ve bu okuma hiç bitmiyordu: dosyaların taranması (notlar listesi,
  sayılar) ve senkron eşleşmesinin okunması (`sync.init()`) o bekleyişin arkasındaydı. Görevler ve günlük ondan önce
  okunduğu için görünüyordu. Eşleşme durumu, anahtarlar ve indirilen notlar diskte duruyordu; yeniden eşleşmek
  gerekmez.
- Neden: `platform/notifications.mjs` Capacitor eklentisini bir `async` fonksiyondan döndürüyordu. Capacitor eklentisi
  her özelliğe (`then` dahil) bir yöntemle cevap veren bir Proxy'dir; Promise onu thenable sayıp `then()`'i çağırır,
  Android'de böyle bir yöntem olmadığından Promise sonsuza dek bekler. Testler tarayıcıda bellek içi notifier
  kullandığı için yakalamadı. İlk açılışta da aynı bekleyiş vardı; eşleştirme ekranı ondan bağımsız çalıştığı için
  eşleştirme ve ilk indirme oluyordu, hatırlatmalar ise telefonda hiç kurulmuyordu.
- Düzeltme: köprü modülü bekler ve eklenti yöntemini aynı adımda çağırır; eklenti hiçbir Promise'in sonucu olmaz.
  Ayrıca hatırlatmalar artık proje açılışını en çok 1,5 sn bekletir (`PISI_REMINDER_READY_WAIT_MS`): Android cevap
  vermezse notlar ve senkron yine açılır, bekleyiş hata günlüğüne yazılır.
- Test: `mobile/tests/reminders-android.test.mjs`: köprü Capacitor'ın kendi `registerPlugin` Proxy'si üzerinde
  sınanır (her çağrı yanıt verir, değerler ve dokunma); eşleşmiş telefon kapatılıp açılınca notlar listelenir,
  eşleşme durur ve hatırlatma kurulur; Android hiç cevap vermese de proje açılır. Altı test eski kodda kırılır.
  `docs/mobile-qa.md` hatırlatma bölümüne yeniden açılış maddesi eklendi.

## 27-11-2026 — Mobil: Ayarlar hatırlatma izni yüzünden ikinci kez çizilmez

Mobil işi; davranış ve dosya biçimi değişmedi.

- Hatırlatma zamanlayıcısı Android'in bildirim iznini ilk planlamada (görevler okunduktan 300 ms sonra) öğreniyordu.
  Ayarlar proje sayılarıyla çizildikten hemen sonra bir kez daha baştan çiziliyordu; yavaş CI makinesinde
  `e2e/project.spec.mjs` "%130 yazıda" testi o arada ölçtüğü öğeyi DOM'da bulamadı. Zamanlayıcı izni artık açılışta,
  planlamadan önce okur (`reminders.ready()`) ve proje açılışı sayıları çizmeden önce bunu bekler; Ayarlar sayılarla ve
  izinle bir kez çizilir.
- Test: `mobile/tests/reminders.test.mjs` (izin planlamadan önce okunur; hatırlatmasız plan durumu değiştirmez).
  Sayfa CDP ile 8 kat yavaşlatılınca önce iki çizim, düzeltmeden sonra tek çizim görüldü.

## 27-11-2026 — Mobil: logo turkuaz zeminsiz

Mobil işi; dosya biçimi değişmedi.

- Logo her yerde masaüstündeki gibi zeminsizdir: yalnız kâğıt üstündeki kedi (`assets/pisi.png`).
- Uygulama ikonu: uyarlanabilir ikonun arka planı turkuaz yerine saydamdır (`@android:color/transparent`); başlatıcının
  şeklinde duvar kâğıdının üstünde yalnız kedi görünür. Kedinin altına hafif bir gölge eklendi, krem kâğıdın kenarı açık
  duvar kâğıdında ve açık açılış ekranında da seçilir. Eski Android ikonları (`mipmap-*/ic_launcher*.png`) da zeminsiz.
- Açılış ekranı: kedinin arkasındaki turkuaz daire (`windowSplashScreenIconBackgroundColor`) kalktı; kedi doğrudan
  uygulamanın arka planında durur. Kullanılmayan `ic_launcher_background` rengi silindi.
- Bildirim: vurgu rengi turkuaz yerine uygulamanın vurgu rengi (`#D9801F`).
- Tarayıcı favicon'u (`mobile/public/favicon.svg`) turkuaz karesiz kedidir.
- Test: `mobile/tests/android-config.test.mjs` arka planın saydam olduğunu, açılış temasında ikon zemin rengi olmadığını,
  bildirim rengini ve `ic_launcher_background` renginin hiçbir kaynak dosyada kalmadığını denetler.
  `./gradlew assembleDebug testDebugUnitTest` geçer. `docs/mobile-qa.md` ikon maddesi güncellendi.

## 27-11-2026 — Mobil: hatırlatma bildirimleri

Mobil ve ortak çekirdek işi; dosya biçimi değişmedi, projeye yeni dosya yazılmaz.

- Telefonda görevin hatırlatması (`reminderAt` ya da `reminderMode`) artık Android bildirimi olarak gelir; uygulama
  kapalıyken, telefon kilitliyken ve yeniden başladıktan sonra da. Bildirim "Pisi görev hatırlatması" başlığını ve
  görevin adını taşır; dokununca Pisi açılır ve görevin ayrıntısı gelir.
- Hatırlatma anının kuralı masaüstünden `shared/reminder-schedule.mjs`'e taşındı (`getPisiTaskReminderTime` ve
  yardımcıları; yeni `listPisiUpcomingReminders`). `main/functions/reminder-schedule-core.js` aynı adları oradan verir;
  masaüstünün davranışı değişmedi. Böylece bir görev iki cihazda aynı dakikada hatırlatır.
- `mobile/src/app/reminders.mjs`: görevler değişince (telefonda ya da senkronla), uygulama öne gelince ve ayar
  değişince en yakın 50 hatırlatma Android'e verilir. Görev başına tek bildirim kimliği vardır; yeni an eskisinin
  yerine geçer, biten ya da hatırlatması kalkan görevin gelecek bildirimi iptal olur, gösterilmiş bildirim çekmecede
  kalır. Telefon kendi durumunu tutmaz; masaüstünün `.pisi/reminder-state.json`'u cihaza özel kalır ve okunmaz.
- Ayarlar → **Hatırlatmalar**: aç/kapat, bitiş gününe göre kurulan hatırlatmaların saati (varsayılan 09:00), bildirim
  izni (Android 13+; ilk hatırlatmada bir kez sorulur, sonra buradan istenir), Android 12+ "tam zamanında" izni (yoksa
  bildirim birkaç dakika gecikebilir; satıra dokununca Android'in ayar ekranı açılır) ve planlanan hatırlatma sayısı
  ile sıradakinin zamanı. Görev ayrıntısındaki "mobilde bildirim henüz yok" notu güncellendi.
- Zamanlayıcı durumunu yalnız gerçekten değişince bildirir. Ayarlar her bildirimde baştan çizildiği için önce her
  planlama (ör. ilk senkron indirmesinde gelen `tasks.json`) ekranı yeniden çiziyor, açık Ayarlar'daki senkron ilerleme
  öğesi DOM'dan düşüyordu (CI'da `sync-initial.spec.mjs` "ilk indirmede…" testi kırıldı).
- Android: `@capacitor/local-notifications` 8.3.1 (izinler `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`,
  `RECEIVE_BOOT_COMPLETED` eklentiden gelir), "Görev hatırlatmaları" bildirim kanalı, durum çubuğu ikonu
  `ic_stat_pisi` (tek renkli kedi).
- Test: `tests/shared-reminder-schedule.test.mjs` (masaüstü shared kuralını kullanır; yaklaşan hatırlatmalar),
  `mobile/tests/reminders.test.mjs` (planlama, yeniden kurma, iptal, saat, kapatma, izin, tam zamanlı alarm, dokunma;
  uygulamada kurulum, dokununca görev ayrıntısı, Ayarlar bölümü), `mobile/e2e/reminders.spec.mjs` (görev ayrıntısında
  kurulan hatırlatmanın planlanması, Ayarlar, kapat/aç, dokunma). Telefonda kabul listesi `docs/mobile-qa.md`
  "Hatırlatma bildirimleri". `docs/mobile-plan.md`, `docs/task-qa.md` §11 ve `docs/single-source-of-truth.md`
  güncellendi.

## 27-11-2026 — Mobil: uygulama ikonu çerçevesiz, açılış ekranı yenilendi

Mobil işi; dosya biçimi değişmedi.

- İkon çerçeveliydi: manifest uyarlanabilir ikonu değil, turkuaz kareyi ve siyah köşeleri resmin içinde taşıyan
  `drawable-nodpi/pisi_launcher.png`'yi gösteriyordu; başlatıcı bu kareyi kendi şeklinin içine koyuyordu. Manifest artık
  `@mipmap/ic_launcher` ve `@mipmap/ic_launcher_round`'u kullanır. Ön plan katmanı masaüstü ikonundan (`assets/pisi.png`)
  saydam zeminle yeniden üretildi; kedi her maskenin tuttuğu 66 dp'lik dairenin içinde durur, bu yüzden `inset` kalktı.
  Android 13 temalı ikonları için tek renkli katman (`ic_launcher_monochrome`) eklendi.
- Açılış ekranı eski "KEDI" resmini (`splash.png`, 26 dosya) gösteriyordu. Açılış teması (`AppTheme.NoActionBarLaunch`)
  artık Android 12 API'siyle çizer: uygulamanın arka planı (açık `#FBF7F1`, koyu `#171310`, sistem temasıyla) ortasında
  turkuaz daire üstünde aynı kedi. WebView sayfa çizilene kadar aynı rengi gösterir (`MainActivity`); Capacitor'ın
  sabit koyu `backgroundColor`'ı kalktı, açık temada açılışta koyu parlama olmaz.
- Kullanılmayan eski dosyalar silindi: `pisi_launcher.png`, `splash.png`'ler, `mipmap-ldpi` (eski çerçeveli ikon),
  şablondaki Android robotu vektörleri ve kullanılmayan `ic_launcher_background.png`'ler.
- Test: `mobile/tests/android-config.test.mjs` manifest'in, uyarlanabilir ikonun (inset yok, monochrome var, katmanlar
  saydam) ve açılış temasının ayarlarını XML olarak okuyup denetler; açılış renkleri `app/theme.mjs`'teki tema
  renkleriyle aynıdır; eski açılış resimleri yoktur. `./gradlew assembleDebug testDebugUnitTest` geçer, `aapt2` APK
  ikonunun `mipmap-anydpi-v26/ic_launcher.xml` olduğunu gösterir. Cihazda kabul maddesi `docs/mobile-qa.md`'de.

## 27-11-2026 — Mobil: alttaki gezinme düğmeleri gizlenir

Mobil işi; dosya biçimi değişmedi.

- Android 15'ten beri uygulama ekranın altına kadar çizilir ve alttaki gezinme düğmeleri alt menünün, biçim çubuğunun
  ve sheet'lerin üstüne biniyordu. Kullanıcının kararıyla düğmeler artık tamamen gizlidir: `MainActivity` gezinme
  çubuğunu `WindowInsetsControllerCompat` ile gizler, davranışı `BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE`'tır (alt kenardan
  kaydırınca düğmeler bir süre içeriği oynatmadan üstte görünür, sonra kendiliğinden gizlenir). Android çubuğu odağın
  döndüğü her an (klavye, pencere, QR okuyucu, başka uygulama) geri getirdiği için açılışta, `onResume`'da ve
  `onWindowFocusChanged`'da yeniden gizlenir. Durum çubuğu kalır. Gizli çubuğun boşluğu (inset) olmadığından SystemBars
  eklentisinin verdiği `--safe-area-inset-bottom` 0'dır; CSS değişmedi.
- Capacitor'ın `SystemBars.hide` çağrısı kullanılmadı: davranışı ayarlamaz, kaydırınca açılan düğmeler kalıcı olarak
  geri gelir ve içeriği yukarı iter.
- Test: `./gradlew assembleDebug testDebugUnitTest` geçer. Davranış Activity'de olduğu için birim testi yok; cihazda
  kabul maddesi `docs/mobile-qa.md` "Genel tarama"ya eklendi.

## 27-11-2026 — Mobil: Türkçe harfler, kaydırarak yazma ve uzun basma menüsü

Mobil işi; dosya biçimi değişmedi.

- Telefonda ğ, ü, ş, ı, ö, İ yazılamıyor, kaydırarak yazma ve harfe uzun basınca açılan menü çalışmıyordu. Neden
  `mobile/capacitor.config.json`'daki `android.captureInput: true` idi: Capacitor bu ayarla WebView'e klavyenin tam
  giriş bağlantısı yerine yalın bir `BaseInputConnection` verir. Klavyenin gönderdiği metin tuş olaylarına çevrilir,
  sanal tuş haritasında olmayan harfler düşer, birleştirme (composition) çalışmaz. Ayar kaldırıldı; geri tuşu
  Capacitor'ın `backButton` olayından geldiği için ona bağlı bir şey yoktu.
- Test: `mobile/tests/android-config.test.mjs` ayarın geri gelmediğini denetler. `mobile/e2e/ime.spec.mjs` Chrome'un IME
  girişiyle (CDP `Input.imeSetComposition`/`insertText`) kaydırarak yazılan kelimeyi ve tek tek seçilen Türkçe harfleri
  günlüğe, "Görev ekle" alanına ve nota yazar; metnin ekranda ve dosyada olduğunu sınar. Cihazda kabul maddesi
  `docs/mobile-qa.md` "Genel tarama"ya eklendi.

## 23-11-2026 — Editör toolbar'ı daraltıldı

Arayüz işi; dosya biçimi ve komutlar değişmedi.

- Table, Roll, Image ve File düğmeleri yeniden 2x2 dizilir. 05-11 ve 06-11'de Image ile File aynı gruba eklenince
  grubun CSS'i tek sütun/iki satır kaldığı için dört düğme alt alta dizilmiş, toolbar 98 px'ten 171 px'e uzamıştı.
- F1–F4 küçüldü (36×26) ve yan yana tek satırda; fx formül kutusu onların altında, satır boyunca uzar.
- Canvas düğmesi küçüldü (52×36); x ve y kutuları onun altında alt alta durur.
- Toolbar sabit `min-width: 1232px` ve sabit sütun genişlikleri yerine bölümlerin içerik genişliğini kullanır; bölüm
  iç boşlukları ve bölümler arası boşluk kısaldı. İçerik genişliği yaklaşık 1232 px'ten 796 px'e indi: 1366 px ve
  1536 px genişliğindeki pencerelerde (15.6 inç dizüstü) orta paneldeki toolbar'da yatay kaydırma çubuğu çıkmaz.
  Daha dar panelde kaydırma çubuğu yine çıkar.
- Styles seçicisi 86 px'e sabitlendi.
- Test: `scripts/electron-smoke-e2e.mjs` gerçek Electron'da düğmelerin yerini ölçer (2x2 veri düğmeleri, tek satır
  F1–F4 ve altındaki formül kutusu, Canvas altında alt alta x/y, 1400 px pencerede kaydırma çubuğu yok). Eski sabit
  genişlikleri regex ile denetleyen satırlar `tests/toolbar-refinement.test.js` ve `tests/source-invariants.test.js`
  dosyalarından çıkarıldı ya da güncellendi.

## 23-11-2026 — Sürüm: yayın taslak olarak kalmıyor

CI işi; uygulama kodu değişmedi.

- `release.yml` `publish-release` sürümü `--draft` ile açıyor, dosyaları yüklüyor ama taslağı hiç yayına almıyordu:
  0.70.0 koşusu başarılı bittiği hâlde sürüm görünmedi (yalnız `untagged-…` adresli taslak kaldı). Son `gh release edit`
  artık `--draft=false` verir ve sürüm hâlâ taslaksa iş düşer.
- Test: `tests/macos-linux-release.test.js` iş akışını YAML olarak okuyup yayın adımının taslağı kapattığını denetler.

## 23-11-2026 — Sürüm: Android APK'sı da sürümde

CI işi; uygulama kodu ve dosya biçimi değişmedi.

- `.github/workflows/release.yml`'e `android-release` işi eklendi: mobil paketi doğrular (`npm run audit`, `npm run
validate`), Android birim testlerini çalıştırır, APK'yı sabit test anahtarıyla derler, imzasını ve sürümünü denetler,
  `Pisi-<sürüm>-Android.apk` ile `SHA256SUMS-Android.txt`'yi üretir. `publish-release` bu işi de bekler ve iki dosyayı
  sürümün zorunlu dosyaları arasında sayar.
- Sürüm APK'sının sürüm kodu son Mobile çalıştırmasının numarasıdır; böylece test APK'larının üzerine kurulur ve sonraki
  test APK'sı onun üzerine kurulur. Sürüm APK'sında geliştirici bölümü yoktur (`VITE_PISI_DEVELOPER` verilmez).
- `docs/releases/v0.70.0.md` ve `docs/mobile-qa.md` §2 buna göre güncellendi.
- Test: `tests/macos-linux-release.test.js` iş akışını YAML olarak okuyup işi, sürüm kodu kuralını, dosya adlarını ve
  yayın işinin bağımlılığını denetler.

## 22-11-2026 — Görevler: cihazda kabul listesi (G10)

Görev işi (`docs/task-plan.md` G10). Yalnız belge değişikliği; kod ve dosya biçimi değişmedi.

- `docs/task-qa.md` eklendi: gerçek masaüstü, gerçek telefon ve kullanıcının senkron sunucusuyla elle uygulanan kabul
  listesi. Kapsam: oluşturma yolları (slash komutu, `[ ]`, blok türü, araç çubuğu, Enter, günlükte yazma), Quick Add
  hedefi (son açık not, açık not yoksa bugünün günlüğü, Inbox oluşmaz), görev paneli ve ayrıntı penceresi, tamamlama,
  tekrar ve geçmiş günlükler (geri alma, kilitli eski tamamlama, "Tamamlanan günler", geciken tekrar), silme ve geri
  alma, kes/kopyala/yapıştır ve haritada not kopyası, günlük ve takvim, arama, etiket ve harita rozetleri, masaüstü
  hatırlatmaları, telefonda açılış (S20) ve düzenleme, iki cihazlı senaryolar ve kapanış bütünlük denetimi. Tekrar ve
  gecikme maddeleri saat değiştirmeden üç güne yayılır.
- `CLAUDE.md` Görevler bölümüne listenin yeri ve "arayüz metni değişirse listedeki metin de güncellenir" kuralı yazıldı.
- Kabul: kullanıcı listeyi uygular; bulunan hata `pisi-error.md`'ye yazılır.

## 22-11-2026 — Senkron: görev modeliyle birleştirme (G9)

Görev işi ve senkron işi (`docs/task-plan.md` G9, `docs/sync-plan.md` §3.4). Birleştirme kuralı istemcidedir; protokol
sürümü değişmez.

- `tasks.json` birleşiminde görev kuralları (`shared/sync-merge-tasks.mjs`, `sync-merge-authority.mjs` çağırır):
  `completions` tamamlanan tekrarın bitiş gününe (`dueDate`) göre girdi girdi birleşir; aynı tekrar iki tarafta
  tamamlanmışsa önce tamamlanan (`at` küçük olan) kalır, öbürü çakışma günlüğüne yazılır (`kind: 'completion'`).
  Bir tarafta geri alınıp öbüründe değişen girdide kaydın `updatedAt` kuralı geçer. İki tarafta da `done` olan
  tekrarsız görevde önce tamamlanan tarafın `completedAt`/`completedOn` değerleri kalır. İlerleme geri gitmez:
  tekrar eden görevin birleşik bitiş günü birleşik tamamlamaların bitiş gününü geçmiyorsa bitiş günü ve
  `reminderAt` daha ileri olan taraftan alınır (`kind: 'progress'`). Bitiş günü tekrar eden liste (aynı gün iki kez
  tamamlanan "tamamlandıktan sonra" görevi) eskisi gibi bütün alan olarak birleşir.
- Günlük görev bölümü birleştirilmez ve çakışma sayılmaz (GV15): iki tarafta farklıysa uzak bölüm yer tutucu
  olarak alınır ve son blok kalır. İki cihazda oluşan aynı günün günlüğünde tek bölüm kalır; yeni günlüğün boş ilk
  satırı (`<div><br></div>`) çakışma sayılmaz. Masaüstü, turun yazdığı her günlüğün bölümünü aynı atomik mutation'da
  birleşik `tasks.json`'dan yeniden üretir (`sync-client-desktop.js`; `rewritePisiDiarySectionsForTaskChange`
  `days` seçeneği; o günler için günlük oluşturulmaz, doğru bölüm yeniden yazılmaz). Telefon bölümü senkrondan
  sonra yazmaz; ekranları bölümü zaten kuraldan çizer.
- Çakışma kopyası görev bloklarını ve günlük görev bölümünü almaz (`makePisiSyncConflictContent`,
  `stripPisiTaskBlocks` ile aynı kural); görevler asıl notta kalır, aynı görev kimliği iki notta bulunmaz.
- Test vektörleri: `tests/fixtures/sync-vectors.json`'a `merges` bölümü (tamamlama ve günlük bölümü örnekleri)
  eklendi; Node (`tests/shared-sync-vectors.test.mjs`) ve mobil vitest (`mobile/tests/sync-vectors.test.mjs`) aynı
  girdiden aynı sonucu doğrular.
- Testler: `tests/shared-sync-merge.test.mjs` (örnekli kurallar), `tests/shared-sync-merge-random.test.mjs`
  (gerçek görev kurallarıyla tohumlu 1.000 düzenleme: tamamlama kaybolmaz, bir tekrar bir kez, ilerleme geri
  gitmez), `tests/sync-merge-integrity.test.mjs` (birleşik `tasks.json`, günlük bölümü ve görev bloklu notun
  kopyası masaüstü Integrity'de yeni bulgu vermez). Matris (`scripts/sync-e2e-matrix.mjs`) 18–22: telefon tekrar
  eden görevi tamamlar ve masaüstü başlığını değiştirir; iki cihaz aynı tekrarı tamamlar; masaüstü görev bloğunu
  siler, telefon aynı görevi düzenler; iki cihaz aynı yeni güne çevrimdışı görev ekler; telefonda ileri tarihli
  görev o günün günlüğünü iki cihazda aynı baytlarla oluşturur.

## 22-11-2026 — Mobil: sürüm 2 görevler ve açılışta gün (G8)

Görev işi ve mobil iş (`docs/task-plan.md` G8, `docs/mobile-plan.md` §3.6). Kapanan bulgular: GB5 (mobil tarafı),
`pisi-error.md` §5d.

- `TaskRepo` sürüm 2 (`mobile/src/data/task-repo.mjs`): kayıt kuralları, tamamlama ve geri alma
  `shared/task-model.mjs`'ten gelir (`normalizePisiTask`, `completePisiTask`, `reopenPisiTask`); dosya
  `version: 2` yazılır, tanınmayan ve sürüm 1'den kalan alanlar korunur (GV12). Tekrar eden görev tamamlanınca
  yeni kayıt açılmaz: tamamlama `completions`'a yazılır, görev bitiş gününden ve bugünden sonraki ilk tekrara
  ilerler; geri alma aynı tamamlama bilgisiyle yapılır, geçmişteki eski tamamlama kilitlidir (§3.2.3). Telefon
  görev silmez ve taşımaz (V9).
- Her görevin yeri var: Pisi sekmesinin ekleme satırı seçili günün, Görevler sekmesi bugünün günlüğüne yazar
  (`diaryDate`); notta "Göreve çevir" görevi o nota (`noteId`) koyar. Görevin günleri değişince aynı yazma işinde
  o günlerin görev bölümü yazılır, görevin girdiği günün günlüğü yoksa masaüstü biçiminde oluşturulur
  (`mobile/src/data/task-days.mjs`, `diary-file.mjs`). Başlık, durum, öncelik, saat ve hatırlatma değişikliği
  hiçbir not ya da günlük yazmaz (GV5). Telefonda ilk kez yazılan günlük de o günün bölümüyle oluşur. Ortak test:
  aynı işlemler masaüstü görev servisi ve telefonun `TaskRepo`'suyla iki kopyada yapılır, `tasks.json` kayıtları
  ve günlüklerin içeriği bayt bayt aynıdır (GV15, `tests/mobile-desktop-compat.test.mjs`).
- Açılış ekranı (Pisi sekmesi): günün görevleri günlük bölümünün kuralıyla (`shared/task-diary.mjs`) çizilir;
  bugünde gecikenler üstte, ek dokunuş olmadan görünür (S20). O güne ait tamamlama ☑ görünür, kilitli tamamlamanın
  onay kutusu devre dışıdır ve nedenini söyler. Tarih çarkındaki görev noktaları takvimin kuralıyla gelir.
- Görevler sekmesi masaüstü panelinin kovalarını kullanır; "Gelen kutusu" görünümü "Tarihsiz" oldu. Görev
  ayrıntısında nottaki görev de bütün alanlarıyla düzenlenir ("Masaüstünde nottan düzenlenir" kısıtı kalktı);
  "Son tarih" satırı kalktı, "Yer" satırı görevin notunu ya da günlüğünün gününü açar.
- Not ekranı sürüm 2 görev bloğunu kimlikle kayıttan çizer ("Görev bulunamadı", "Görevler okunamadı" durumlarıyla;
  blok korunur), günlük notunda görev bölümünü o günün kuralından satırlarla gösterir. Araç çubuğuna "Göreve çevir"
  geldi (normal notlarda): önce `tasks.json`'a görev yazılır, sonra blok bulunulan bloğun yerine geçer ve not
  kendi yamasıyla kaydedilir. Eski `todo.*` bloğu ve eski yönetilen bölüm sıradan kart olarak kalır.
- Masaüstü Project Integrity: yeri olmayan eski kayıt artık bulgudur (`task-place-missing`, onarımı görevi
  bugünün günlüğüne bağlar); günlük bölümü gün kuralının verdiği kimliklerle tam denetlenir (telefon da bölüm
  yazdığı için). Görev E2E'leri bilerek kurdukları eski kaydın bulgusunu `setKnownIntegrityFindings` ile yeni
  saymaz; Integrity E2E'si yersiz kaydın onarımını arayüzden çalıştırır.
- Geliştirici menüsündeki örnek projede her görev kendi gününün günlüğündedir. Büyük proje ölçümü sürüm 2
  görevlerle (`generate-project-fixture.mjs` `taskModel: 2`) çalışır: bu makinede Pisi ekranı 0,9 sn, ilk görev
  satırı 1,4 sn (gün 511, geciken 1.776 satır), not listesi kaydırma medyanı 16 ms, arama en çok 35 ms.
- Temizlik: yalnız eski mobilin kullandığı `getNextPisiTodoDate`, `getPisiTodoRepeatOption`,
  `getPisiTaskTodoTag`, `getPisiTaskCalendarIsoDate` ve `formatPisiRecurrenceTaskId` kalktı.
- Testler: `mobile/tests/data-tasks.test.mjs` (sürüm 2 depo, günlük bölümleri, §3.2.3 adımları), ekran testleri,
  Playwright `pisi.spec` (S20, geçmiş gün kilidi), `tasks.spec`, `notes.spec`, `calendar.spec`; kökte
  `project-integrity-tasks`, `task-repair` ve `mobile-desktop-compat` (GV15).

## 22-11-2026 — CI: senkron matrisi ve Windows Electron E2E düzeltmeleri

Yalnız test betikleri değişti; uygulama davranışı aynı.

- Sync server iş akışı G3'ten beri matrisin 4. senaryosunda ("aynı gün iki cihaz günlük yazar") düşüyordu:
  `scripts/sync-e2e/desktop.mjs` `typeAtEditorEnd` imleci editörün son öğesine koyuyordu; günlüğün son bloğu
  görev bölümü (`contenteditable="false"`) olduğundan masaüstü metni hiç kaydedilmiyordu. İmleç artık son
  düzenlenebilir bloğa konur; 16 senaryonun hepsi yerelde geçti.
- Electron E2E Windows'ta G5'ten beri düşüyordu:
  `electron-tasks-surfaces-e2e.mjs` harita kutusunu Windows yolunu CSS seçicisine koyarak arıyordu (ters bölüler
  kaçış sayılır); kutu artık yol değeriyle bulunur. `electron-tasks-scale-e2e.mjs` geçici klasörü `realpath` ile
  çözmüyordu (Windows'ta kısa 8.3 yolu, uygulama uzun yolu açar). `electron-tasks-links-e2e.mjs` Ctrl+tıklama
  adımında Windows penceresi 1024 px olduğundan satırın üstüne gelince görünen boş çipler başlığı daraltıyor,
  `[[Hedef]]` alt satıra inip tıklama çipe düşüyordu; fare önce satıra getirilir, bağlantı yerleşim durulunca
  ölçülür (1024 × 720 öykünmesiyle yerelde üretildi ve doğrulandı). Hover'daki kayma `pisi-error.md` §5i.

## 22-11-2026 — Görev bütünlüğü onarımları, büyük proje ölçümü ve temizlik (G7)

Görev işi (`docs/task-plan.md` G7). Kapanan bulgular: GK1, GK13, GK15.

- Ayarlar → Proje bütünlüğü raporunda görev bulgularının her biri bir "Onar" düğmesi ve kendi onayıyla onarılır
  (`main/functions/task-repair.js`, "İncele" sınıfı; "Güvenli onarımları uygula" bunları çalıştırmaz):
  kaydı olmayan blok (görev çöp kutusundaysa o nota geri gelir, değilse blok kalkar), notunda bloğu olmayan görev
  (blok notun sonuna eklenir), bloğu başka bir notta duran görev (yeri o not olur), notu olmayan görev (bugünün
  günlüğüne bağlanır), iki notta bloğu olan görev (görevin notu bloğu tutar, öbür bloklar yeni kopya görev olur),
  bağımlılık döngüsü ve olmayan göreve bağımlılık (bağımlılık kalkar; yalnız `tasks.json`), kurala uymayan günlük
  bölümü (`tasks.json`'dan yeniden üretilir). Onarım `integrity.repair.v1` ile tek atomik mutation'dır ve görev
  servisinin yolundan yazar; editörde açık not ya da günlük yazılmaz, değişikliği editör yapıp kaydeder (GV9), rapor
  sonra yeniden denetlenir.
- Görev olayı (`pisi:tasks-changed`) artık mutation commit edildikten sonra gönderilir; geri alınan bir mutation
  (ör. görev başlıkları yazıldıktan sonra başarısız olan yeniden adlandırma) olay göndermez
  (`onPisiAtomicMutationCommit`, `main/functions/atomic-mutation.js`).
- Büyük proje ölçümü: `scripts/generate-project-fixture.mjs` `taskModel: 2` (sürüm 2 görevler, notlarda görev
  blokları, her görev gününün günlüğü ve bölümü) ve `heavyNoteTasks` seçeneklerini aldı; varsayılan sürüm 1 kalır
  (telefon G8'e kadar ona dayanır). `scripts/electron-tasks-scale-e2e.mjs` 2.000 not ve 5.200 görevle ölçer; sonuç
  `docs/task-scale-timing.json`'dadır (bu makinede: açılış 1,3 sn, panelin ilk çizimi 74 ms, 200 görev bloklu notun
  açılışı 0,5 sn, tamamlama 74–188 ms, ana süreç komutu 20 ms, `tasks.json` 3,8 MB, 669 günlük). Bir tamamlama
  hiçbir notu okumaz ya da yazmaz; yalnız günleri değişen günlükler yazılır.
- Ölçümde 200 görev bloklu notun açılışı 2,1 sn çıktı; nedeni çeviri gözlemcisinin (`preload.js`
  `pisiApplyToRoot`) DOM'a eklenen her düğüm için belge genelinde logo görsellerini aramasıydı. Arama artık eklenen
  alt ağaçla sınırlı; açılış 0,5 sn.
- Arayüz İngilizceyken arayüz metniyle aynı başlıklı görev (ör. "Görev ekle") panel kartında çevriliyordu ("Add
  task"): çeviri dışı listesi eski `.pisi-mission-*` sınıflarını gösteriyordu. Panel kartlarının başlığı, etiketi ve
  not adı ile çalışma alanı görünümlerindeki görev düğmeleri kullanıcı içeriği olarak işaretlendi.
- Temizlik: `renderer/tags/pisi-todo-utils.mjs` kalktı (testler `shared/` modüllerini kullanır); eski görev
  paneline, To-do çalışma alanına, üçüncü sürüm takvimine ve vurgu stillerine ait yaklaşık 1.700 satır kullanılmayan
  CSS ve kullanılmayan `isPisiTaskWorkspaceOpen` bağlaması silindi; Inbox metinleri locale'lerden çıktı; bu dosyaları
  regex ile okuyan testler silindi ya da daraltıldı (`todo-dedicated-workspace`, `calendar-task-indicators`,
  `map-node-task-count-badge`, `todo-quick-add-modal`, `project-integrity-contract`, `theme-preferences`,
  `right-panel-top-polish`). Eski günlüklerdeki yönetilen bölüm bloğunu koruyan kod ve stiller kalır.
- Testler: `tests/task-repair.test.mjs`, `tests/task-service-events.test.mjs`,
  `tests/project-fixture-generator-v2.test.mjs`; Electron E2E `scripts/electron-tasks-integrity-e2e.mjs` ve
  `scripts/electron-tasks-scale-e2e.mjs` (ikisi de `test:e2e` listesinde), panel E2E'sinde İngilizce başlık adımı.

## 22-11-2026 — Görevlerde etiket ve not bağlantısı (G6)

Görev işi (`docs/task-plan.md` G6). Başlık G2'de düz metne geçince kaybolan iki yetenek kayıt üzerinden geri geldi.

- `tasks.json` kaydına `tags` alanı eklendi (`shared/task-model.mjs`): `#` olmadan, not etiketlerinin karakter
  kuralıyla, büyük küçük harf farkıyla tekrar etmeden, en çok 20 etiket × 64 karakter. Alanı olmayan eski kayıt
  boş liste okunur; geçersiz istek reddedilir (`TASK_INVALID`, sınır aşılınca `too-many`). Görev kopyası
  etiketleri alır. Project Integrity alanın geçerliliğini denetler. Geçiş adımı yok; telefon alanı korur.
- Etiketler not bloğunda ve günlük satırında çip olarak, görev ayrıntısında "Etiketler" alanında düzenlenir
  (`renderer/tasks/pisi-task-tags.mjs`). Her değişiklik `task.update.v1`'dir; hiçbir `.node` okunmaz ya da yazılmaz.
- Etiketler paneli etiketli görevleri `tasks.json`'dan (projenin bütün görevleri, tarama yok) ayrı bir "Görevler"
  grubunda listeler ve görevin yerini açar; görev deposu değişince yenilenir. Panel kartları etiketleri gösterir;
  arama görevi etiketiyle (`#` ile ya da onsuz) bulur.
- Görev başlığında `[[Not]]` (ya da `[[Not#blk_…]]`) bağlantıdır. Düz metin olarak yazılır ve başlıkla çözülür.
  Editörde başlıkta `[[` yazınca bağlantı menüsü açılır; seçilen not `[[Başlık]]` metni olarak girer ("Yeni not
  oluştur" da çalışır). Menü açıkken Enter yeni görev açmaz. Başlıktaki bağlantı vurgulanır ve Ctrl/Cmd+tıklamayla
  açılır. Panel ve çalışma alanı kartları bağlantıyı notun başlığıyla çizer ve her not için bir "↗" düğmesi verir.
- Bağlantılar panelinde "Bu node'a bağlantı verenler" (geri bağlantılar), başlığı bu nota bağlanan görevleri
  "Görev" çipiyle sayar. Bir notun kendi görevlerinin bağlandığı notlar "bağlantı verdikleri" listesindedir.
- Not yeniden adlandırılınca başlığında `[[Eski]]` olan görevler `[[Yeni]]` olur. Bu, notlardaki bağlantılarla
  aynı `project.item.rename.v1` atomik mutation'ındadır ve tek `tasks.json` yazmasıdır; bir hata notları, dosyayı
  ve `tasks.json`'u birlikte geri alır. Onay penceresi etkilenecek görev sayısını da yazar. Eski başlığı taşıyan
  başka bir not varsa (notlardaki eski bağlantı kuralı) metin değişmez.
- Testler: `tests/shared-task-tags.test.mjs`, `tests/shared-wiki-link-text.test.mjs`, `tests/task-links-service.test.mjs`
  (gerçek dağıtıcıyla yeniden adlandırma, kesilen mutation'ın geri alınması), `tests/task-links-panels.test.mjs`,
  `tests/search-task-records.test.mjs`; Electron E2E `scripts/electron-tasks-links-e2e.mjs` (`test:e2e` listesinde).
- Masaüstü fixture'ı `scripts/electron-mobile-fixture-e2e.mjs --write` ile yeniden üretildi; kayıtlar `tags: []` taşır.

## 22-11-2026 — Görevleri gösteren öteki yüzeyler (G5)

Görev işi (`docs/task-plan.md` G5). Kapanan bulgular: GB11, GK3, GK9, GK10.

- Takvim günleri günlük bölümünün gün kuralıyla işaretler (`getPisiTaskCalendarSummary`,
  `shared/task-diary.mjs`): yeri o günün günlüğü olan, o gün biten ve o gün tamamlanan görevler, her biri o
  gündeki durumuyla. Görev değişince ızgara yeniden kurulmaz, yalnız işaretler yerinde güncellenir. Telefonun
  takvimi (`mobile/src/screens/calendar/calendar-model.mjs`) aynı fonksiyonu çalıştırır; eski `scheduledAt` ve
  `deadline` alanları takvimde okunmaz.
- Harita rozetleri ve bağımlılık katmanı görevi notuna `noteId` ile bağlar (önce sahte bir not yolu
  üretiliyordu); gecikme yalnız `dueDate` ve yerel güne göredir. Rozet ve erişilebilirlik metinleri TR ve ENG.
- Arama: her görev için tek kayıt üreticisi (`renderer/search/pisi-search-task-records.mjs`); günlükteki ve
  telefonda yazılan yersiz görevler de bulunur. Temel dizin artık notlardaki eski `todo.` işaretinden görev
  çıkarmaz; eski işaret sıradan etikettir. Sonuç görevin yerini açar; yeri olmayan ya da notu bulunmayan görevde
  görev ayrıntısı açılır, Shift+Enter (Shift+tıklama) her görevde ayrıntıyı açar. Dizinden sonra oluşan notun
  görevi notunu Explorer ağacından bulur. Bağlantılar panelindeki "Bu node'dan üretilen görevler" görev
  deposundan gelir.
- Gezinme: `renderer/tags/pisi-todo-navigation.mjs` ve `renderer/navigation/pisi-navigation-core.mjs`
  (metin ve etiket benzerliğiyle blok seçimi) kalktı. `renderer/navigation/pisi-block-navigation.mjs` notu
  yoluyla, bloğu yalnız kimliğiyle açar; bulamazsa tahmin etmez (`BLOCK_NOT_FOUND`). `openPisiTaskLocation`
  açılamayan yerde görev ayrıntısını açar; hatırlatma panelinin "Aç" düğmesi de bunu kullanır.
- Dışa aktarma (Markdown, HTML, PDF, DOCX, yazdırma) görev bloğunu ve günlüğün görev bölümünü `tasks.json`'dan
  yazar (`main/functions/portability-tasks-core.js`): Markdown'da `- [ ] Başlık` / `- [x] Başlık`, günlükte
  "Görevler" başlığı uygulamanın dilinde. Eski `todo.`/`done` etiketleri artık süzülmez, metin olarak çıkar.
- Markdown içe aktarma `- [ ]` satırlarını içe aktarılan notun görevi yapar; notlar, bloklar ve kayıtlar tek
  atomik mutation'dır (`task-service.js` `addPisiNoteTasks`, `tasks.json` tek yazma). `- [x]` satırı
  "☑ Başlık" metni olarak kalır (tamamlanma günü bilinmez). Testte klasör `PISI_TEST_IMPORT_DIR` ile verilir.
- Haritada not kopyalama (`map.nodes.duplicate.v1`) her görevi yeni kimlikle ve yeri kopya not olarak kopyalar
  (`copyPisiNoteTasks`; kopya kuralı `makePisiTaskCopyFields` `shared/task-model.mjs`'e taşındı, editörün
  panosu da onu kullanır). Kaydı olmayan blok ve günlüğün görev bölümü kopyaya girmez; tarihli kopya gününün
  günlüğüne girer.
- Not sürüm geçmişinden geri yükleme görevleri geri gelen bloklara uydurur (`writePisiRestoredNote`): bu notta
  yaşayan görevin bloğu kalır, çöp kutusundaki görev geri gelir, başka notta yaşayan görevin bloğu geri gelmez,
  restore'un nottan çıkardığı görev çöp kutusuna gider; günlük bölümü kuraldan üretilir. Not kaydı ve geri
  yükleme aynı yardımcıyı kullanır (`writePisiNoteWithTasks`).
- Testler: `tests/calendar-task-marks.test.mjs`, `tests/map-operational-tasks.test.mjs`,
  `tests/search-task-records.test.mjs`, `tests/portability-tasks-core.test.mjs`,
  `tests/map-node-copy-core.test.mjs`, `tests/task-service-surfaces.test.mjs`, mobil
  `calendar-screen.test.mjs` ve `scripts/electron-tasks-surfaces-e2e.mjs` (S10, S16, takvim işaretleri ve
  günlük bölümleri, kesin etiket gezinmesi, harita rozetleri, dışa ve içe aktarma, not geçmişi; okurken yazma
  yok, her senaryodan sonra Integrity temiz). Kaynak okuyan `node-task-block-navigation.test.js` ve
  `task-source-visibility.test.js` silindi; takvim ve harita rozeti regex denetimleri davranış testlerine
  taşındı.

## 21-11-2026 — Görev paneli, çalışma alanı ve Quick Add (G4)

Görev işi (`docs/task-plan.md` G4). Kapanan bulgular: GK6, GK7, GK8 ve `pisi-error.md` §5e.

- Sağ paneldeki Görevler sekmesi ve görev çalışma alanı aynı bileşendir (`renderer/tasks/pisi-task-panel.mjs`).
  Varsayılan görünüm "Öncelikli": açık görevler iş sırasıyla, gecikenler önce. Süzgeçler: tarih (Tümü, Bugün, Yaklaşan,
  Geciken, Tarihsiz; her birinde görev sayısı), durum, sıralama (Öncelikli, öncelik, tarih, durum, elle sıra) ve
  "Tamamlananları göster". Kartta onay kutusu, başlık (ayrıntıyı açar), gün ve saat, öncelik, tekrar, bağımlılık
  rozeti, görevin yeri, durum seçimi ve "Aç" vardır. Her işlem tek `task.*.v1` komutudur. Görev deposu değişince
  yalnız çizilen değeri değişen kartlar yeniden çizilir; `MutationObserver` ile sonradan süsleme yoktur. Kartlar
  200'lük sayfalarla çizilir ("Daha fazla göster").
- Görev çalışma alanı (sağ paneldeki "Çalışma alanı", `pisi-task-workspace.mjs`) ortada kendi sekmesiyle açılır:
  liste, kanban (sürükle-bırak ya da Alt+←/→ durumu değiştirir), takvim (bitiş gününe göre ay; gün numarası günlüğü
  açar), zaman çizelgesi (önümüzdeki 30 gün) ve ilerleme (tamamlanan tekrarlar dahil). Bir not, harita ya da başka bir
  sekme açılınca kapanır.
- Görev ayrıntısı penceresi (`pisi-task-detail.mjs`): bütün alanlar, bağımlılıklar (döngü kaydetmeden önce
  engellenir), yer (`task.move.v1`), tekrar eden görevde "Tamamlanan günler" listesi ve görevi silme. "Kaydet" tek
  `task.update.v1` yazar. Günlük satırının "…" menüsünde "Ayrıntılar…" vardır.
- Elle sırada sürükle-bırak ya da tutamakta Alt+↑/↓ tek `task.batch.v1` yazmasıdır; çoğu zaman yalnız taşınan görev
  yeni değer alır (`getPisiTaskManualOrderUpdates`, `shared/task-views.mjs`).
- Quick Add `renderer/tasks/pisi-task-quick-add.mjs`'e taşındı (`renderer/productivity/pisi-quick-capture.mjs`
  kalktı): başlık, Türkçe tarih ve önizlemesi, öncelik, hedef, tekrar (ifadeden dolar, elle seçilince ifade ezmez) ve
  hatırlatma. Tahmini ve gerçek süre ayrıntı penceresine taşındı.
- Türkçe tarih ayrıştırıcısı (`shared/date-parser.mjs`, mobil de kullanır): yılsız sayısal tarih yalnız nokta ya da
  eğik çizgiyle ve iki haneli ayla okunur (`12.11`, `5.03`); `3-4 sayfa`, `1.5 kg`, `2/3` tarih değildir; tire yalnız
  yılla tarihtir. Yeni tekrar ifadeleri: `her hafta`, `her ay`, `hafta içi`, `her <gün adı>`.
- Görevin notunun yolu ve başlığı açık belgelerden, Explorer ağacından ve arama dizininden bulunur; arama dizini
  sonradan oluşan notu görmese de görev taşınabilir.
- Başarım: sıralama karşılaştırıcısı görevin gününü ve iş sırasını bir kez hesaplar. 5.000 görevde panelin ilk çizimi
  58 ms, bir tamamlamanın ekrana yansıması olaydan sonra 56 ms (E2E ölçümü).
- Testler: `tests/task-panel-core.test.mjs`, `tests/shared-task-views-v2.test.mjs` (elle sıra),
  `tests/shared-date-parser.test.mjs` (§5e), `scripts/electron-tasks-panel-e2e.mjs` (S1–S4 ve S19 arayüzden, kanban,
  döngü engeli, elle sıra, 5.000 görev ölçümü). `tests/todo-quick-add-modal.test.js`'teki kaynak okuyan Quick Add
  denetimleri kaldırıldı.

## 21-11-2026 — Editörde görev bloğu ve günlük bölümü (G3)

Görev işi (`docs/task-plan.md` G3). Kapanan bulgular: GB14, GK2.

- Görev editörden oluşturulur: `/todo` (`/görev`), satır başında `[ ]` ya da `[]` ve boşluk, "görev" blok türü,
  araç çubuğundaki görev düğmesi (Quick Add yerine satırı göreve çevirir) ve görev başlığında Enter. Önce
  `task.create.v1` çalışır, sonra blok nota girer; blok komut dönene kadar "bekleyen" olarak çizilir, yazılan metin
  kaybolmaz. Günlükte oluşturulan görev günlüğün görev bölümüne girer ve bitiş günü o gündür.
- Görev bloğu ve günlük satırı kayıttan çizilir: onay kutusu, tek satırlık başlık alanı ve çipler (tarih/saat, öncelik,
  tekrar, hatırlatma; çipe tıklayınca seçici açılır). Başlık yalnız `tasks.json`'a yazılır (yazdıktan kısa süre sonra
  ya da odak çıkınca; IME bileşimi sırasında yazılmaz); not dosyası başlık için değişmez. Görev deposu değişince yalnız
  değişen bloklar ve satırlar yerinde çizilir, imleç yerinde kalır.
- Günlük bölümü: "Görevler" başlığı, satırın o güne göre durumu, bugünün günlüğünde "Gecikenler" grubu, sonda
  "Görev ekle" alanı; geçmiş tamamlamalar kilitli, en son tamamlama geri alınır. Başka nottan gelen satır klavyeyle
  silinmez; "…" menüsü notu açar, tarihi değiştirir ya da görevi o günden kaldırır.
- Klavye: başlıkta Enter alta yeni görev açar (imlecin sağındaki metin onun başlığıdır), boş görevde Enter ya da
  Backspace görevi kaldırıp satırı paragraf yapar; paragraf görev bloğunu yutmaz; oklar bloktan bloğa geçer
  (`docs/editor-keyboard-rules.md`).
- Geri al ve yinele: not geçmişi nottaki görevlerin alanlarını da saklar; tamamlama, başlık, çip değişikliği ve silme
  geri alınır (`task.batch.v1`, `task.reopen/complete.v1`, çöp kutusundan geri yükleme). Başka yüzeyde yapılan görev
  değişikliği geri alınmaz.
- Kopyala, kes, yapıştır ve çoğalt: pano görev kayıtlarını taşır (`application/x-pisi-tasks`). Kesilip yapıştırılan
  görev kimliğini korur (taşıma), kopya yeni kimlik alır, kaydı hiçbir yerde olmayan blok yapıştırılmaz; günlüğe
  yapıştırılan görev o günlüğün görevi olur (`docs/editor-paste-rules.md`). `- [ ]` satırları görev olur.
- Bul ve değiştir görev başlıklarında çalışır; değiştirme tek `task.batch.v1` ve tek geri alma adımıdır.
- Not açılınca, yeri bu not olup notta bloğu olmayan görevler için "Bu nota ait N görev notta görünmüyor" uyarısı ve
  "Sona ekle" çıkar. Senkronla gelen not değişikliği günlüğün görev bölümünü birleştirmez, kuraldan çizer.
- Not kaydının döndürdüğü günlük değişiklikleri (`deferred`) artık açık günlüğe uygulanır.
- Kalkan eski kod: editördeki eski görev işareti (`pisi-block-task-marker`, `todo.*` etiketi, `pisi-todo-source`) ve
  `renderer/editor/pisi-task-block-keyboard.mjs`.
- Testler: `tests/task-edit-core.test.mjs`, `scripts/electron-tasks-editor-e2e.mjs` (S12–S15, S18); klavye, yapıştırma,
  çoğaltma ve Markdown testleri yeni kurallara çevrildi.

## 21-11-2026 — Görev servisi ve `tasks.json` sürüm 2 (G2)

Görev işi (`docs/task-plan.md` G2). Kapanan bulgular: GB1–GB9, GB12, GK4, GK5, GK11, GK12, GK14 ve
`pisi-error.md` §4a, §4b, §5c.

- `.pisi/tasks.json` sürüm 2: görevin bütün bilgisi kayıttadır (`shared/task-model.mjs`). Masaüstü sürüm 1 ve 2'yi
  okur, 2 yazar; bilinmeyen alanlar ve sürüm 1 alanları korunur. Okunamayan dosya ezilmez, görevler salt okunurdur.
- Görev servisi (`main/functions/task-service.js`, sözleşmeler `task-domain.js`): `task.list`, `create`, `update`,
  `complete`, `reopen`, `move`, `delete`, `batch` (hepsi `.v1`). Her komut tek atomik mutation'dır. Alan değişikliği
  hiçbir `.node` okumaz ya da yazmaz; görevin günleri değişince yalnız o günlerin günlük bölümü yazılır, görevin girdiği
  günün günlüğü yoksa oluşturulur. Tekrar eden görev tamamlanınca yeni kayıt açılmaz, `completions`'a yazılıp ilerler.
  Açık not ve günlük yazılmaz; değişiklik editöre döner ve editör kaydeder. Her yazmadan sonra `pisi:tasks-changed`.
- Not artık yalnız görev kimliğini taşıyan boş bir blok tutar; günlüğün son bloğu, yalnız kimlik taşıyan görev
  bölümüdür. Not kaydı görev bloklarını karşılaştırır: nottan çıkan görev çöp kutusuna gider, geri gelen kimlik döner.
- Çöp kutusu: tek başına silinen görev için `task` öğesi (bloğun yerini saklar); not ve günlük silinince görevler yere
  göre (`noteId`, `diaryDate`) arşivlenir.
- Project Integrity görev denetimi baştan yazıldı: yetim blok, evsiz görev, olmayan not, çift referans, bağımlılık
  döngüsü, geçersiz alan ve kurala uymayan günlük bölümü (G8'e kadar yalnız yapı ve bilinmeyen kimlik).
- Hatırlatma servisi görevin gününü yalnız `dueDate`'ten alır; bildirimden "Tamamlandı" `task.complete.v1`'dir.
- `tasks.json` sürüm geçmişinden geri yükleme notlara blok yazmaz; değişen günlerin bölümünü kuraldan üretir.
- Senkron: SV13 görev durumu koruması kalktı (yansıtma yoktur); bir tur `tasks.json`'u değiştirince değişen günlerin
  bölümü aynı mutation'da üretilir.
- Kalkanlar: Inbox ve `task-capture.js`, `source-of-truth.js`, `task-reference-*`, `task.capture/upsert/sync-projection.v1`,
  `project:quick-add-task`, `project:sync-diary-missions`, `window.pisiProject.quickAddTask`, eski günlük yönetilen
  bölümü; renderer'da `tags/pisi-todo-*` modüllerinin çoğu, `tags/pisi-task-store.mjs`, `tags/pisi-source-of-truth.mjs`,
  `productivity/pisi-quick-add-repeat-policy.mjs`. Editörün `/todo`, `/done` ve `[ ]` komutları G3'e kadar kapalı.
- Renderer: `renderer/tasks/` (görev deposu, açık/kapalı belge işlemleri, not bloğunun ve günlük bölümünün geçici
  çizimi, sağ panelde öncelik sırasıyla sade liste). Quick Add `task.create.v1`'e bağlandı: hedef son açık not, yoksa
  bugünün günlüğü; Türkçe tarih alanı gün ve saati verir. Takvim, harita rozetleri ve arama görev deposundan okur.
- Masaüstü fixture'ı yeniden üretildi (görevler görev servisiyle). `mobile-desktop-compat` ve üç senkron testi
  silinen modülleri yüklediği için sessizce çalışmıyordu (`pisi-error.md` §5g); düzeltildi.
- Mobil: sürüm 2 görev bloğu notta salt okunur "Görev" kartıdır (G8'e kadar); mobil testleri yeni fixture'a göre
  güncellendi. Senaryo matrisinde telefon yardımcısı not listesinde ekran dışındaki notu kaydırarak bulur.
- Testler: `tests/task-service.test.mjs`, `tests/project-integrity-tasks.test.mjs`, Electron E2E
  `scripts/electron-tasks-service-e2e.mjs` (Ek B S1–S9, S11, S17, S19, S21; ana süreçte `.node` okuma/yazma sayımı;
  her senaryodan sonra Integrity). Eski görev modelinin regex testleri kaldırıldı.

## 21-11-2026 — Saf görev çekirdeği: `shared/task-*.mjs` (G1)

Görev işi (`docs/task-plan.md` G1). Uygulamanın davranışı değişmedi; yeni kuralları henüz hiçbir yüzey kullanmıyor.

- `shared/task-model.mjs`: `tasks.json` sürüm 2 kayıt kuralları (`normalizePisiTask`; istenen geçersiz değer hata verir,
  diskteki değer hoşgörüyle okunur, bilinmeyen ve sürüm 1 alanları korunur), görevin yeri (`noteId` ya da `diaryDate`),
  sürüm 1 ve 2 dosya okuma, tamamlama ve geri açma (`completePisiTask`, `reopenPisiTask`; tekrar eden görev yerinde
  ilerler, `completions`'a yazılır, yalnız en son tamamlama geri alınır), sonraki bitiş günü ve bağımlılık döngüsü.
  Gün hesabı takvim günüyle yapılır; yaz saati günü kaydırmaz.
- Yeni alan `completedOn`: tekrarsız görevin tamamlandığı yerel gün. Günlük bölümü saat diliminden bağımsız olarak
  aynı baytlarla üretilsin diye eklendi (`docs/task-plan.md` §3.1).
- `shared/task-views.mjs`: görevin günü yalnız `dueDate`'tir; kovalar, öncelik sırası (bugünkü iş sırası), sıralama
  ve süzgeçler, bağımlılık durumu, ilerleme sayıları ve takvim özeti.
- `shared/task-blocks.mjs` (yeni): görev bloğu HTML'i, nottaki görev kimlikleri, üyelik farkı, blok ekleme, kaldırma ve
  çakışma kopyası için temizleme. Okunamayan not `null` verir; görev silinmiş sayılmaz.
- `shared/task-diary.mjs` (yeni): günün görevleri, bir görevin o gündeki durumu ve kilidi, bugünün gecikenleri, günlük
  görev bölümünün HTML'i, okunması ve yazılması, bir görev değişikliğinin etkilediği günler.
- `shared/note-blocks.mjs`: yeni görev bloğu `task` parçası olarak görev kimliğini, günlük görev bölümü `diary-tasks`
  parçası olarak kimlik listesini taşır; bölüm not metnine girmez.
- Testler: `tests/shared-task-model-v2`, `-views-v2`, `-blocks`, `-diary`, `-random` (tohumlu 1.000 durum) ve
  `shared-note-blocks-tasks`; mobilde `data-blocks.test.mjs`'e bir durum.

## 21-11-2026 — Görev sistemi incelemesi ve yeniden tasarım planı (G0)

Görev işi (`docs/task-plan.md` G0).

- Görev sistemi iki kez incelendi. Masaüstü uygulaması Electron ve CDP ile sürüldü: Quick Add, panelden
  tamamlama ve durum değişikliği, tekrar eden görev, notu olmayan görev, hatırlatmadan tamamlama, görev bloğu
  silme, açık nota Quick Add, 1.000 notluk projede tarama süresi, günlük eşitlemesi, arama ve editörde görev
  bloğu oluşturma denendi.
- Uygulamada 14 davranış doğrulandı, kodda 15 sorun daha görüldü. Doğrulananlardan 12'si hatadır ve
  `pisi-error.md` §5h'ye yazıldı; hepsi `docs/task-plan.md` Ek A'dadır. Öne çıkanlar: panelden yapılan değişikliğin
  `tasks.json`'a ulaşmaması ya da geri alınması, açık nota Quick Add'de not içeriği kaybı, her görev işleminde
  bütün projenin taranması, notu olmayan görevlerin masaüstünde tamamlanamaması ve aranamaması. Görevin bitiş
  gününde günlüğün oluşması ve günlükteki görevlerin notun altındaki bölümde toplanması istenen davranıştır.
- `docs/task-plan.md`: görev sisteminin yeniden kurulma planı (G0–G10). Verilen kararlar: görevin bütün bilgisi
  `.pisi/tasks.json`'da durur, not ve günlük yalnız görev kimliğini taşır, görev her yerde bu kayıttan
  gösterilir; geçiş adımı yoktur. Inbox yoktur; Quick Add'in hedefi son açık not, yoksa bugünün günlüğüdür.
  Görevin bitiş günündeki günlük yoksa oluşturulur ve görev günlüğün altındaki görev bölümünde görünür. Panelin
  birinci amacı öncelikli görevleri göstermektir; telefon açılınca o günle ilgili her şeyi gösterir. Tekrar eden
  görev yerinde ilerler ve tamamlanan günleri tutar; tamamlandığı günün günlüğünde tamamlanmış görünür.
- Belgede değişmez kurallar GV1–GV15, hedef dosya biçimi (`tasks.json` sürüm 2), görev bloğu, günlük görev
  bölümü, tamamlama ve günlük kuralı, görevin yeri, komutlar ve fazların kabul kriterleri vardır.
- `CLAUDE.md`: "Görevler" bölümü. `pisi-error.md` §4a, §4b, §5d ve §5e plandaki fazlara bağlandı.
- Kod değişmedi.

## 20-11-2026 — Senkronun cihazda kabul listesi (S8)

Senkron işi (`docs/sync-plan.md` S8, adım 1 ve 2).

- `docs/sync-qa.md`: Pisi Sync'in gerçek telefon, gerçek masaüstü ve kullanıcının cPanel sunucusuyla elle kabul listesi.
  Sunucu (`/v1/info`, `check.php`), masaüstünde alan açma ve ilk yükleme (Durdur/Sürdür), QR ile eşleşme ve "kenara koy",
  telefonda ilk indirme, iki yönde not, görev ve günlük değişikliği, açık not ve imlecin korunması, çakışma kopyası (aynı
  paragraf, farklı paragraflar, aynı görev, aynı günün yeni günlüğü, tekrar eden görev), masaüstünde silme ve yeniden
  adlandırma (telefon çevrimdışıyken de), görsel ve dosya ekinin açılınca inmesi ve uçak modunda yer tutucu, arka plana alma ve
  dönme, cihaz iptali ve kodla yeniden eşleşme (doğrulama numarası, "Farklı", "ekle"), kapanış bütünlük denetimi ve bir günlük
  pil ve veri gözlemi. Maddeler arayüzdeki gerçek metinlerle yazıldı; başta terimler, telefonun ne zaman eşitlediği ve
  paylaşılmaması gerekenler (sunucu adresi, kurulum anahtarı, kod) anlatılır.
- `docs/mobile-qa.md` §4: senkronlu test APK'sı notu (hangi APK, debug derlemesi, Keystore'daki eşleşmenin güncellemede
  korunması, CORS).
- `docs/sync-plan.md` S8 ve `CLAUDE.md`: listenin yeri. Kod değişmedi. Kabul, kullanıcı listeyi uygulayınca tamamlanır.

## 20-11-2026 — Gerçek sunucu duman testi geçti (S7 kabulü)

Senkron işi (`docs/sync-plan.md` S7 kabulünün son maddesi).

- `scripts/sync-smoke.mjs` kullanıcının cPanel sunucusuna karşı kendi bilgisayarından (Windows x64, Node v26.13.1)
  çalıştırıldı: `/v1/info`, geçici alan açma ve ilk yükleme, telefonun kodla eşleşmesi (iki tarafta aynı doğrulama
  numarası) ve ilk indirme, senaryo 1 (farklı bloklar), 2 (aynı blok, tek çakışma kopyası), 5 (silme) ve 8 (görselin
  açılınca inmesi) geçti; iki kopyada Integrity yeni bulgu vermedi, geçici alan silindi, çıkış kodu 0. S7'nin kabul
  listesi böylece tamamlandı.
- `docs/sync-server-cpanel.md` §11.2: betiğin `npm run` olmadan `node scripts/sync-smoke.mjs` ile çalıştırılması,
  `--json` ve sunucunun en az 18-11-2026 sürümünde olması gerektiği (alan silme ucu) eklendi.
- Kod değişmedi.

## 18-11-2026 — Geri sarmanın ilk turda kesin yakalanması; mobil E2E'nin depo yardımcısı; picomatch

Senkron işi (`docs/sync-plan.md` S7 kapanışının devamı; SV3, SV9).

- **İmlecin gösteremediği geri sarma artık ilk turda yakalanıyor** (önceki `pisi-error.md` §4c kapandı).
  Yedekten sonra eşitleyip kapalı kalan bir cihazın imlecini, öbür cihazların o arada gönderdikleri yeniden
  geçebiliyordu. Cihaz bunu ancak günlük başlık denetiminde görüyordu; o güne kadar bazı değişiklikleri
  çekmeyebiliyor, sunucuda kaybolan kendi değişikliğini göndermiyordu.
    - Cihaz artık çektiği son değişikliğin `seq`, `fid` ve `commit` kimliğini saklıyor (`state.cursorMark`)
      ve bir satır geriden çekiyor. `seq` bir kez verildiği için geri sarmada imleçteki satır başka bir commit
      olur ve cihaz hiçbir şey uygulamadan ve göndermeden `SERVER_ROLLBACK` ile duruyor. Yalnız gönderen tur
      da göndermeden önce aynı satırı denetliyor.
    - Tel biçimi değişmedi (protokol §7.4). Günlük başlık denetimi, işareti olmayan eski durumlar ve
      budanmış satırlar için kaldı.
    - Testler: `tests/shared-sync-recovery.test.mjs`, `mobile/tests/sync-recovery.test.mjs` (ilk turda durma,
      yalnız gönderen tur, işaretsiz durumda günlük denetim) ve gerçek PHP sunucusuna karşı
      `tests/sync-server-contract-desktop.test.mjs`.
- **Mobil E2E (`mobile/e2e/helpers.mjs`):** #180'de `external.spec.mjs` bir kez, proje dosyalarını
  tarayıcı deposuna yazarken 30 sn'de zaman aşımına uğradı (`main`'de yeniden çalışınca geçti; yerelde
  80 tekrarda görülmedi). Yardımcı, depo (`Disc`) henüz yoksa onu mağazasız oluşturabiliyor ve
  `onsuccess` içindeki hatayı yutup sonsuza dek bekleyebiliyordu. Artık veritabanını hiç oluşturmuyor,
  uygulamanın deposunu kısa süre bekliyor, hatayı test hatası olarak veriyor ve bağlantıyı kapatıyor.
- **picomatch (önceki `pisi-error.md` §5h kapandı):** `npm audit` kökte ve mobilde yeniden temiz;
  `main`'de `CI` ve `Mobile` audit adımları geçiyor. Bağımlılık değişmedi.

## 18-11-2026 — Senkronun kurtarılması: geri sarılan sunucu, son masaüstü, uygulanmayan değişiklikler (S7 kapanışı)

Senkron işi (`docs/sync-plan.md` S7; SV1, SV3, SV9, SV12). S8 öncesi incelemede bulunan eksikler.

- **"Sunucuyla yeniden eşleş":** sunucu bir yedeğe dönünce cihazlar `SERVER_ROLLBACK` ile duruyor ama devam
  etmenin yolu yoktu; masaüstüne tek çıkış bağlantıyı kaldırıp kurulum anahtarıyla yeni alan açmaktı. Artık
  masaüstünde Ayarlar → Senkron'da ve telefonda Ayarlar → Senkron'da "Sunucuyla yeniden eşleş" var
  (`sync.rejoin.v1`, `engine.rejoin()`). Eşleşme ve dosyalar kalır; sonraki tur bütün başlıkları alır ve
  cihazın eski indeksine göre her dosyaya karar verir (`shared/sync-recovery.mjs`, protokol §7.4): aynı
  içerik eşit sayılır, cihazın daha önce gördüğü eski sürüme karşı cihazın sürümü yeniden gönderilir,
  sürümü yazan cihazdan gelen yeni sürüm üç yollu birleşir, gerisi boş temelle birleşir (metin kaybı yok).
  Bunun için indeks girdisi sürümü yazan cihazı (`dev`) tutuyor. Silmeler tahmin edilmiyor: yedekten sonra
  silinen dosyalar geri gelebilir.
- **İmlecin gösteremediği geri sarma:** yedekten sonra eşitleyip kapalı kalan cihazın imlecini öbür cihazların
  gönderdikleri yeniden geçebiliyor. Başlıklar hiç geri gitmediği için cihaz artık her tam karşılaştırmada
  eşitlediği dosyaların başlıklarını indeksiyle karşılaştırıyor ve en geç günde bir tam karşılaştırma yapıyor;
  geri giden başlık `SERVER_ROLLBACK`. Kalan sınır `pisi-error.md` §4c'de.
- **Son masaüstü alandan ayrılınca:** sunucu `LAST_ADMIN` döndüğü hâlde masaüstü bağı sessizce
  bırakıyordu; alan ve ona bağlı telefon sahipsiz kalıyor, telefon kimsenin okumadığı alana yazmaya devam
  ediyordu. Artık masaüstü "Senkron alanı silinsin mi?" diye soruyor ve onaylanırsa alanı siliyor; sunucuya
  ulaşılamazsa bağ yalnız onayla "yalnız burada" kaldırılıyor. Telefon `TOKEN_INVALID` alınca alanın
  silinmiş olabileceğini söylüyor (önceden "masaüstünden kaldırıldı" diyordu).
- **Sunucuda alan bakımı:** `server/app/bin/spaces.php list | delete` sahipsiz kalan alanları gösteriyor ve
  siliyor (`PisiSync\SpaceAdmin`; `DELETE /v1/spaces` aynı silme yolunu kullanıyor).
  `docs/sync-server-cpanel.md` §12.1 (yedeğe döndükten sonra), §16 (alanların bakımı).
- **Uygulanmayan uzak değişiklikler (SV9):** doğrulanamayan bir değişiklik yazılmıyor ama imleç ilerliyor,
  sorun bir sonraki turda listeden düşüyordu ve iki Ayarlar ekranı da bu kodları göstermiyordu; dosya
  karşı cihazda sessizce eksik kalıyordu. Artık değişiklik cihaz durumunda tutuluyor (`state.unapplied`),
  masaüstünde "Senkron edilmeyen dosyalar" listesinde, telefonda Ayarlar → Senkron'da görünüyor ve bütün
  başlıklarla yeniden deneniyor ("Şimdi eşitle"de hemen, yoksa 15 dakikada bir). Yeniden oynatma
  (`SERVER_REPLAY`) tam karşılaştırmada da reddediliyor.
- **Hız sınırı:** sunucunun `Retry-After`'ı istemcinin istek içinde beklediği 30 sn'yi aşınca masaüstü
  turu `RATE_LIMITED` ile bitiyor ve bir sonraki aralıklı turu bekliyordu (telefon zaten yeniden
  deniyordu). Masaüstü artık `Retry-After` kadar sonra kendisi yeniden deniyor.
- **Duman testi:** Windows PowerShell ve cmd örnekleri (`scripts/sync-smoke.mjs`, rehber §11.2).
- **Testler:** `tests/shared-sync-recovery.test.mjs`; `mobile/tests/sync-recovery.test.mjs` (iki cihazın yeniden
  eşleşmesi, aynı blok, uygulanmayan değişiklik, silinen alan), `mobile/tests/settings-screen.test.mjs`;
  gerçek PHP sunucusuna karşı `tests/sync-server-contract-desktop.test.mjs` (iki masaüstü yeniden eşleşir,
  onarılan blob) ve `tests/sync-server-contract-ops.test.mjs` (`spaces.php`); matriste 12. senaryo yeniden
  eşleşmeyle bitiyor, yeni 16. (hız sınırı) ve 17. (son masaüstü ayrılır) senaryolar. Sahte sunucu
  (`mobile/tests/helpers/fake-sync-server.mjs`) protokoldeki `LAST_ADMIN` ve alan silmeyi uyguluyor.
- Protokolün tel biçimi değişmedi (sürüm 1); §7.4, §9.2 notu ve §9.3 istemci davranışıyla güncellendi.

## 18-11-2026 — Mobil harita performans testinin süresi

- `mobile/e2e/maps.spec.mjs` 500 notluk harita testi `test.slow()` ile çalışıyor (büyük proje testi gibi). Adımları zaten
  30'ar sn bekliyordu, ama testin toplam süresi de 30 sn'ydi; yoğun CI makinesinde 500 notu tarayıcı deposuna yazmak bu
  süreyi doldurup testi düşürdü. Uygulama davranışı değişmedi.

## 18-11-2026 — İki cihaz ve gerçek sunucuyla uçtan uca test; eski senkronun kaldırılması (S7)

Senkron işi (`docs/sync-plan.md` S7; SV3, SV5, SV6, SV7, SV9, SV11, SV12).

- **Senaryo matrisi** (`scripts/sync-e2e-matrix.mjs`, yardımcıları `scripts/sync-e2e/`): gerçek PHP test
  sunucusu (önünde hata enjeksiyonlu bir ileten), Electron'da gerçek masaüstü ve Playwright'ta Pixel 7
  olarak mobil derleme. İki cihaz kendi ekranlarından kodla ve doğrulama numarasıyla eşleşiyor, sonra
  matrisin 14 senaryosu sırayla çalışıyor ve her birinden sonra iki tarafta Project Integrity yeni bulgu
  vermiyor (15. senaryo). Sunucunun geri sarılması gerçek bir veritabanı yedeğine dönüşle, günlerce
  çevrimdışılık değişikliklerin yaşlandırılıp gerçek `gc.php` ile budanmasıyla, bağlantı kopması iletende
  istek ya da yanıt düşürülerek sınanıyor. `PISI_SYNC_MATRIX_E2E=1 npm run test:sync-server`; CI'da
  `sync-server.yml` (rapor: `sync-e2e-matrix` artifact'ı).
- **Gerçek sunucu duman testi:** `PISI_SYNC_SETUP_KEY=… npm run sync:smoke -- --server https://…`
  geçici bir alan açıyor, masaüstü ve telefon motorlarıyla senaryo 1, 2, 5 ve 8'i çalıştırıyor, iki
  kopyayı Integrity ile denetliyor ve alanı siliyor. Çıktıda sunucu adresi, anahtar ya da token yok
  (`tests/sync-server-contract-smoke.test.mjs` bunu da sınıyor).
- **Matrisin bulduğu ve düzeltilen hatalar:**
    - Sunucu, bir cihazın kendi gönderdiği değişikliğin öncesindeki bir yedeğe dönerse cihaz bunu fark
      etmiyor ve senkrona devam ediyordu; gönderilen değişiklik sunucuda sessizce kayboluyordu. İmleç
      yalnız çekmeyle ilerlediği için cihaz artık kendi commit'lerine verilen en büyük `seq`'i de
      saklıyor (`knownSeq`) ve `head` bunun altındaysa `SERVER_ROLLBACK` ile duruyor. Masaüstü ve telefon
      aynı motoru kullanıyor (`shared/sync-engine.mjs`); protokol §7.4 açıklandı, tel biçimi değişmedi.
    - Masaüstünün görev yansıtması, hiçbir görev değişmese de `tasks.json`'u yeni `updatedAt`'le yeniden
      yazıyordu; her not kaydında senkron yeni bir sürüm gönderiyordu. Artık değişmeyen kayıt ve dosya
      yazılmıyor.
    - Masaüstü açılışta görev deposunu okumadan günlükleri eşitliyor, görev bölümlerini silip hemen geri
      yazıyordu; bölüm ayraçları da her seferinde yeni blok kimliği alıyordu. Artık depo okunmadan
      günlük eşitlenmiyor ve ayraçlar kimliklerini koruyor.
- **Eski senkron kaldırıldı:** `main/functions/sync-core.js`, `sync-domain.js`, `sync-project-adapter.js`,
  `renderer/sync/pisi-sync-settings.mjs`, `window.pisiSync` ve `pisi-sync:*` IPC kanalları, manifest
  kayıtları, eski Ayarlar bölümünün CSS'i ve yalnız onun kullandığı TR/ENG metinleri,
  `docs/pisi-sync-guide-tr.md` ve eski testler. Elle yeniden yüklemenin bekleyen kaydı yazıp sekmeleri ve
  imleci koruduğunu sınayan E2E `scripts/electron-project-reload-e2e.mjs` adıyla kaldı. Kullanıcı
  projelerindeki `.pisi-sync/` ve `.pisi/sync-state.json` silinmiyor ve senkron edilmiyor.

## 18-11-2026 — İlk aktarım ve ekler (S6)

Mobil ve senkron işi (`docs/sync-plan.md` S6; SV1, SV4, SV5, SV9, SV10, SV11, SV12). Gerçek bir
proje masaüstünden sunucuya, oradan telefona ilk kez taşınabiliyor. Görseller ve dosya ekleri
telefona ancak açılınca iniyor.

- **Masaüstünde ilk yükleme:** dosyalar artık tek tek şifrelenip yükleniyor; bellekte aynı anda
  tek dosya tutuluyor. Ayarlar → Senkron büyük bir turda "Yükleniyor: n / m dosya · x / y MB"
  satırını ve ilerleme çubuğunu gösteriyor. **Durdur** turu bir sonraki dosyada durduruyor ve
  otomatik senkronu "Sürdür"e (ya da "Şimdi eşitle"ye, uygulamanın yeniden açılmasına) kadar
  duraklatıyor. Kesilen yükleme kaldığı yerden sürüyor: gönderilmiş dosyalar indekste, yüklenmiş
  blob'lar `blobs/check` ile atlanıyor; hiçbir dosya iki kez commit'lenmiyor.
- **Telefonda ilk indirme:** hiç dosya uygulamamış cihaz bütün başlıkları tek listede (`GET heads`)
  alıyor. Telefon dosyaları 50'lik partilerle yazıyor; ilk parti görevler, ilişkiler, özellikler,
  günlük işareti ve bugünün günlüğü. Pisi ekranı notlar inmeden doluyor. Ayarlar → Senkron'da
  "İniyor: n / m dosya". Kesilen indirme yazdıklarını yeniden indirmiyor; imleç tur bitmeden
  ilerlemiyor.
- **Telefonda proje varken ilk eşleşme:** yalnız iskelet olan proje soru sormuyor ve sunucudaki
  proje bayt bayt iniyor. Görev, günlük ya da not varsa eşleştirme ekranı önce soruyor:
  "Telefondakileri projeye ekle" (görevler kimliğe göre eklenir, aynı günün günlüğü birleşir) ya
  da "Telefondakileri kenara koy" (proje silinmeden `projects/default-oncesi-<tarih>/`
  klasörüne kopyalanıp doğrulanıyor, sonra projeden kaldırılıyor ve sunucudaki proje iniyor;
  kenara konan proje Ayarlar → Proje'de adıyla görünüyor). Uygulama yeniden yüklenmiyor.
- **Ekler:** sunucuda olup telefonda olmayan görsel "Görsel bağlantı gelince iner." yer
  tutucusuyla görünüyor, ekrana gelince iniyor. Çevrimdışıysa "Yeniden dene" çıkıyor ve bir
  sonraki başarılı senkron turunda yeniden deneniyor. Dosya bloğu adı ve boyutuyla görünüyor;
  "Aç" dosyayı gerekiyorsa indirip telefonun varsayılan uygulamasında açıyor (repo içi
  `PisiFilesPlugin`, dosya özgün adıyla önbelleğe kopyalanıp FileProvider ile veriliyor).
  Çalıştırılabilir türler (masaüstündeki listeyle aynı) açılmıyor. İnen ek, blob kimliği ve
  adındaki SHA-256 doğrulandıktan sonra proje dosyası olarak yazılıyor ve kalıyor; masaüstünde
  silinen ek telefondan da kalkıyor.
- **Masaüstüne etkisi:** `sync.cancel.v1`, `sync.resume.v1` sözleşmeleri ve preload'da
  `pisiSyncClient.cancel/resume`; Ayarlar → Senkron'da ilerleme satırı ve Durdur/Sürdür.
- Büyük proje ölçümü (2.000 not, 5.000 görev, 60 günlük, ~200 MB 300 görsel) CI'da
  `sync-initial-transfer` artifact'ı olarak raporlanıyor.
- Testler: `mobile/tests/sync-initial.test.mjs`, `note-attachments.test.mjs`, `mobile/e2e/sync-initial.spec.mjs`,
  `tests/sync-initial-transfer.test.mjs`, `tests/shared-sync-initial.test.mjs`, `tests/mobile-attachment-policy.test.mjs`,
  `tests/sync-server-contract-transfer.test.mjs`, `scripts/electron-sync-client-e2e.mjs` (Durdur/Sürdür) ve Android JUnit `OpenFileTest`.

## 17-11-2026 — Telefon masaüstüyle eşleşiyor ve senkron ediyor (S5)

Mobil ve senkron işi (`docs/sync-plan.md` S5; SV2, SV4, SV8, SV9, SV11, SV12). Pisi Mobil artık
masaüstüyle eşleşip Pisi'nin kendi sunucusu üzerinden iki yönlü, uçtan uca şifreli senkron
yapıyor.

- **Eşleştirme:** Ayarlar → Senkron → "Masaüstüyle eşleştir". QR kodu kamerayla okutulur
  (resmî `@capacitor/barcode-scanner`) ya da sunucu adresi ve kısa kodla bağlanılır; kod
  yolunda iki ekranda aynı 6 haneli doğrulama numarası görünür. Yanlış kod, süre dolması, ret
  ve vazgeçme kullanıcıya söylenir.
- **Senkron:** masaüstüyle aynı motor (`shared/sync-engine.mjs`). Turlar açılışta, uygulamaya
  dönünce, son yazmadan 3 sn sonra ve "Şimdi eşitle" ile çalışır. Kaydedilmemiş düzenlemesi
  olan açık not ve günlük ertelenir. Telefon hiçbir zaman silme göndermez. Ekler ve diğer
  dosyalar henüz telefona inmez (S6).
- **Ayarlar → Senkron:** bağlı proje, durum (eşit, eşitleniyor, çevrimdışı, hata), son senkron,
  çakışma günlüğü ve "Bu cihazın bağlantısını kaldır". Masaüstünden iptal edilen telefon
  durur, gizli bilgileri silinir, proje dosyaları kalır. "Cihazlar arası aktarım: Yakında"
  satırı kalktı.
- **Gizli bilgiler:** cihaz token'ı ve proje anahtarı repo içindeki Keystore eklentisiyle
  (`PisiSecretsPlugin`) sarılı olarak `Directory.Data/sync/secrets/` altında durur; cihaz
  durumu `Directory.Data/sync/` altında, proje klasörünün dışındadır.
- **Android:** en düşük sürüm Android 8.0 (`minSdkVersion` 26; QR okuyucu bunu istiyor).
  Kamera izni yalnız QR okutulurken istenir; kamerasız cihaz kodla eşleşir.
- **Masaüstüne etkisi:** motor, HTTP istemcisi ve eşleştirmenin katılan tarafı `shared/`'a
  taşındı; masaüstü dosyaları sarmalayıcı olarak kaldı, davranış değişmedi.
- Testler: `mobile/tests/sync-*.test.mjs` (protokol uyumlu bellek içi sunucu), `mobile/e2e/sync.spec.mjs`,
  `tests/sync-server-contract-mobile.test.mjs` (gerçek PHP test sunucusu) ve Android JUnit `SecretBoxTest`.

## 17-11-2026 — Mobil veri katmanı dış değişikliği alıyor (S4)

Mobil ve senkron işi (`docs/sync-plan.md` S4; SV3, SV4, SV5, SV6, SV10, V4, V7, V9). Sunucu henüz
bağlı değil; telefondaki veri katmanı ve ekranlar, başka bir cihazdan gelecek dosya değişikliğini
yerinde, yazma döngüsü yaratmadan ve metin kaybettirmeden alabiliyor. Bunu S5'in senkron motoru
kullanacak.

- `ProjectWriter.applyExternal(key, text, { expected })` ve `removeExternal(key, { expected })`:
  aynı kuyruk, atomik yazma, değişmeyen içerik yazılmaz. Ekranın kaydedilmemiş düzenlemesini
  tuttuğu dosyaya, bozuk (salt okunur) yerel dosyaya ve `expected` artık tutmuyorsa uygulanmaz.
  JSON olmayan içerik `.node/.map/.json` dosyasına yazılmaz. `fileChanged` olayı artık
  `{ source: 'local' | 'sync', removed }` bilgisini de taşıyor.
- Gelen not ve harita boş yönetilen yan klasörüyle oluşur. Dışarıdan silinen dosyadan sonra,
  hiçbir belgenin sahiplenmediği boş yan klasörler kalkar. Mobil kendisi yine silmez.
- Açık belge kiralaması (`project.documents`): not editörü ve günlük alanı açık oldukları
  dosyayı "kirli/temiz" bildirir; ertelenen değişiklik notta ve günlükte bir uyarıyla görünür.
- Ekranlar yerinde güncellenir: Pisi sekmesi (günlük ve görevler), Görevler, Takvim
  (noktalar), Notlar listesi ve arama (artımlı), açık not (yalnız değişen bloklar; imleç ve
  yazılan metin yerinde), harita görüntüleyici (kullanıcının oynattığı kamera korunur) ve
  Ayarlar'daki sayılar. Masaüstünde silinen açık not için "Bu not masaüstünde silindi" denir
  ve not ekranı kapanır.
- Metin kaybı düzeltmesi: not diskte başka yerden değiştiyse henüz kaydedilmemiş yazı artık
  atılmıyor. Not disktekiyle birleşiyor, aynı blok iki tarafta değiştiyse yazılan metin ayrı
  bir blok olarak kalıyor. Günlükte de aynı durumda iki metin korunuyor.
- Testler: `mobile/tests/data-external.test.mjs`, `note-rebase.test.mjs`,
  `external-screens.test.mjs`; Playwright `mobile/e2e/external.spec.mjs` (debug derlemesinde
  `window.pisiDeveloper.external` köprüsüyle).

## 17-11-2026 — Masaüstü senkron istemcisi (S3)

Senkron işi (`docs/sync-plan.md` S3; SV2, SV4, SV5, SV6, SV9, SV10, SV11, SV13). Masaüstü artık
Pisi'nin kendi sunucusuyla alan açar, cihaz eşleştirir ve senkron turlarını proje yeniden
yüklenmeden çalıştırır.

- `main/functions/sync-client-*.js`: HTTP istemcisi (yalnız HTTPS, zaman aşımı, 5xx/429'da geri
  çekilme, `Retry-After`), proje dışında cihaz durumu (`safeStorage` ile mühürlü token ve
  anahtar, imleç, indeks, temel kopyalar), tur motoru (çek → tara → karar → uygula → gönder,
  `STALE_BASE`'te en çok 3 tur, `commitId` ile idempotent gönderim, geri sarma ve yeniden
  oynatma denetimleri), dosya uygulayıcısı (bir turun yazmaları tek atomic mutation) ve
  eşleştirme akışları. Domain sözleşmeleri `sync.*.v1`; preload'da `window.pisiSyncClient`.
- Ayarlar → Senkron: alan açma, boş bir projeyle başka masaüstünün projesine katılma (kod ve
  doğrulama numarası), durum, "Şimdi eşitle", cihazlar ve iptal, çakışma günlüğü, senkron
  edilmeyen dosyalar. Eşleştirme penceresi: QR (repo içi kodlayıcı), kısa kod, geri sayım,
  bağlanan cihazın adı, "Aynı / Farklı". Pencere kapanınca eşleştirme iptal edilir.
- Açık not uzaktan gelen değişiklikte yeniden açılmaz: yalnız değişen bloklar yerinde
  değişir, imleç, kaydırma ve sekmeler korunur. Tur başlamadan bekleyen kayıtlar yazılır;
  kaydedilmemiş değişikliği olan belge o turda ertelenir.
- Sunucudan inen not ve harita için boş yönetilen yan klasör oluşturulur; uzaktan silinen
  notun boş yan klasörü kalkar (Integrity yeni bulgu vermez).
- `shared/sync-paths.mjs`: `.pisi/backups/` (atomik yazma ve bozuk dosya yedekleri) ve eski
  senkronun `.pisi/sync-trash/` klasörü de senkron dışıdır.
- §5d / SV13: Quick Add'in görev kimliği taşımayan bloğu editörde düzenlenince görev artık yeni
  rastgele kimlik almıyor; canonical görev kaynağından (not, blok, etiket) bulunuyor. Bir turun
  getirdiği görev durumu, nottaki eski işaretten yapılan yansıtma yazmasıyla geri dönmüyor.
- Masaüstünde tamamlanan tekrar eden görevin sonraki tekrarı, mobil ile aynı kuralla
  (`formatPisiRecurrenceTaskId`) belirlenimci kimlik alıyor.
- Testler: `tests/sync-client-http.test.mjs`, `tests/sync-client-apply.test.mjs`,
  `tests/sync-qr.test.mjs` (`jsqr` yalnız geliştirme bağımlılığı), PHP sunucusuna karşı
  `tests/sync-server-contract-desktop.test.mjs` ve gerçek Electron ile
  `scripts/electron-sync-client-e2e.mjs` (`npm run test:sync-server`, CI'da `sync-server.yml`).

## 17-11-2026 — Senkron sunucusu cPanel'de kabul edildi (S2)

Senkron işi (`docs/sync-plan.md` S2). Kurulum rehberi kullanıcının paylaşımlı cPanel hesabında
uygulandı: PHP 8.4, MariaDB 10.11, Let's Encrypt; `/v1/info`, kimlik doğrulama denemeleri ve
`bin/check.php` beklendiği gibi. Kabul `docs/sync-plan.md` S2'ye yazıldı (sunucu adresi olmadan).

- `docs/sync-server-cpanel.md`: komutlarda CloudLinux PHP yolu (`/opt/alt/php84/usr/bin/php`;
  `ea-php84` tabloda kalır) ve Windows `cmd`'de de çalışan çift tırnaklı `curl` örnekleri.

## 17-11-2026 — Senkron sunucusu: sertifika doğrulaması için `.htaccess` istisnası (S2)

Senkron işi (`docs/sync-plan.md` S2). İlk gerçek cPanel kurulumunda Let's Encrypt sertifikası
alınamadı; barındırma firması kurulu kopyadaki `.htaccess`'e elle istisna ekledi.

- `server/public/.htaccess`: `/.well-known/acme-challenge/` ve `/.well-known/pki-validation/`
  ön denetleyiciye gitmez; doğrulama dosyaları olduğu gibi sunulur. İstisna artık repoda olduğu
  için dağıtım onu silmez ve sertifika yenilemesi kesilmez.
- Davranış gerçek Apache 2.4 ile sınanır (`tests/sync-server-contract-htaccess.test.mjs`):
  belge kökünde ve alt klasör kurulumunda doğrulama dosyaları sunulur, geri kalan her yol
  `index.php`'ye gider, `.htaccess` 403 döner, Apache yapılandırma hatası yazmaz. CI'da
  `sync-server.yml` Apache'yi kurar.
- `docs/sync-server-cpanel.md` §9: AutoSSL, Let's Encrypt™ SSL aracı ya da barındırma
  desteğiyle ücretsiz sertifika; ücretli sertifika gerekmez.

## 17-11-2026 — cPanel dağıtımı: PHP yolu, `error_log` ve rehber düzeltmeleri (S2)

Senkron işi (`docs/sync-plan.md` S2). İlk gerçek cPanel kurulumunda görülen sorunlar.

- `server/deploy/cpanel-deploy.sh`: PHP yolu `ea-php84`, CloudLinux `alt-php84` ve `php`
  sırasıyla aranır; göç gerekiyor ama PHP bulunamıyorsa hiçbir dosya kopyalanmadan anlaşılır
  bir hata verilir. Göç depo klasöründe değil `app/` klasöründe çalışır; barındırmanın PHP
  günlüğü (`error_log`) depoyu kirletip sonraki Git dağıtımını kilitlemez.
- Kökteki `.gitignore`: `error_log` yok sayılır.
- `docs/sync-server-cpanel.md`: `.pisi-sync-deploy` ve cron komutları `$HOME` ile yazılır
  (ev klasörü `/home2/…` gibi olabilir); PHP 8.4 komut yolunun bulunması (§3.1); depo
  klasöründe dosya düzenlenmemesi; PHP 8.4'ün `session.sid_length` uyarısının zararsız
  olduğu; dağıtım günlüğüne göre sorun giderme.

## 17-11-2026 — Senkron sunucusu ve cPanel kurulum rehberi (S2)

Senkron işi (`docs/sync-plan.md` S2). Masaüstü ve mobil uygulama değişmedi; istemciler
S3 ve S5'te bağlanır.

- `server/`: PHP 8.4, framework ve Composer olmadan protokolün bütün uç noktaları
  (`docs/sync-protocol.md` §6): alan açma (kurulum anahtarı), değişiklik günlüğü,
  karşılaştır-ve-değiştir commit (`STALE_BASE` hiçbir kaydı yazmaz), `commitId` ile
  idempotens, parçalı blob yükleme, `Range` ile indirme, cihazlar ve iptal, QR ve kod
  yoluyla eşleştirme, hız sınırları, kota ve bakım. Sunucu yalnız şifreli zarfları ve
  token özetlerini saklar; yol, ad ya da içerik görmez.
- Web köküne yalnız `server/public/index.php` ve `.htaccess` gider (`Authorization`
  geçirmeyen barındırmalar için `CGIPassAuth` ve `X-Pisi-Token` yedeği). Kod, ayar ve veri
  `server/app/` altında, `public_html` dışında durur.
- Şema `server/app/schema/001-initial.sql`; göç yalnız `php app/bin/migrate.php` ile
  çalışır, beklenirken sunucu `503 MAINTENANCE` döner. Temizlik `bin/gc.php` (cron yoksa
  istekler arasında kısa fırsatçı temizlik), kurulum anahtarı `bin/setup-key.php`,
  kurulum denetimi `bin/check.php`.
- `docs/sync-server-cpanel.md`: Türkçe cPanel kurulum rehberi (alt alan adı, MultiPHP,
  veritabanı, Git ile ya da File Manager ile dağıtım, kurulum anahtarı, göç, AutoSSL,
  Cron Jobs, `curl` ile deneme ve `Authorization` teşhisi, yedekleme, güncelleme ve geri
  alma). Kökteki `.cpanel.yml` → `server/deploy/cpanel-deploy.sh`.
- `npm run test:sync-server` ve `.github/workflows/sync-server.yml` (PHP 8.4 + MariaDB
  10.11): `php -l`, göç ve 51 sözleşme testi; protokoldeki 26 uç noktanın ve 42 hata
  kodunun her biri en az bir testte görülmezse komut düşer. Test sunucusu
  `scripts/start-sync-test-server.mjs` (S3–S7 de kullanır).
- `docs/sync-protocol.md`: sunucuyu yazarken netleşen ayrıntılar eklendi (eksik protokol
  başlığı, büyük JSON gövdesi, parça hataları ve `received`, commit denetim sırası,
  eşleştirme durum geçişleri, §12 veri modeli). Protokol sürümü 1 kaldı.

## 16-11-2026 — Saf senkron çekirdeği: `shared/sync-*.mjs` (S1)

Senkron işi (`docs/sync-plan.md` S1). Arayüz değişmedi; sunucu ve istemci
bağlantısı sonraki fazlardadır.

- Yeni saf modüller (`scripts/shared-purity.js` kuralıyla; Web Crypto `subtle`,
  saat, rastgelelik ve gzip çağırandan gelir):
    - `shared/sync-paths.mjs`: yol güvenliği, NFC ve büyük-küçük harf katlaması
      (fid girdisi), senkron dışı yolların tek listesi (SV7), dosya sınıfları.
    - `shared/sync-crypto.mjs`: HKDF alt anahtarları, zarf (AES-256-GCM, AAD
      bağı, gzip ve Padmé dolgusu), fid ve blob kimliği, eşleştirme (ECDH, KEK,
      proof, doğrulama numarası).
    - `shared/sync-meta.mjs`: değişiklik metadata şeması ve doğrulaması (SV9),
      etiket ve anahtar paketi, kimlik biçimleri, kısa kod, eşleştirme QR adresi.
    - `shared/sync-merge-json.mjs` (`.map` ve genel JSON),
      `shared/sync-merge-authority.mjs` (`tasks`/`relationships`/`properties`;
      ilişki kuralları masaüstüyle aynı), `shared/sync-merge-node.mjs` (blok
      kimliğine göre üç yollu birleştirme), `shared/sync-conflict.mjs`
      (çakışma kopyası), `shared/sync-reconcile.mjs` (karar motoru).
- `mobile/src/data/note-blocks.mjs` ve `html-tokens.mjs` değiştirilmeden
  `shared/` klasörüne taşındı; mobil oradan import eder.
- `stableStringify` `shared/sync-merge-json.mjs`'e taşındı; kapalı eski
  `main/functions/sync-core.js` aynı adla dışa vermeye devam eder.
- Tekrar eden görev: mobil, sonraki tekrarın kimliğini önceki görev kimliği ve
  tarihten türetir (`task_r_…`, `formatPisiRecurrenceTaskId`). Masaüstü bağlantısı
  S3'tedir (`pisi-error.md` §5d).
- Test vektörleri: `tests/fixtures/sync-vectors.json`
  (`node scripts/generate-sync-vectors.mjs --write`). Node testi değerleri
  `node:crypto` ile ayrıca doğrular; mobil vitest aynı dosyayı okur.
- Testler: `tests/shared-sync-vectors.test.mjs`,
  `tests/shared-sync-paths-meta.test.mjs`, `tests/shared-sync-merge.test.mjs`,
  `tests/shared-sync-merge-random.test.mjs` (1.000 rastgele `.node` ve 1.000
  `tasks.json` düzenleme çifti), `tests/shared-sync-reconcile.test.mjs`,
  `tests/sync-merge-integrity.test.mjs` (birleşik dosyalar ve çakışma
  kopyaları fixture'da masaüstü Integrity'den sıfır yeni bulgu alır),
  `mobile/tests/sync-vectors.test.mjs`.
- Kullanıcı verisi: proje dosya biçimi değişmedi; geçiş adımı gerekmez.

## 16-11-2026 — Senkron planı ve protokolü (S0); Pisi Mobil M10 kabul edildi

Senkron işi (yalnız belge; kod değişmedi):

- `docs/sync-plan.md`: Pisi'nin kendi eşleştirme ve senkron sistemi için iş
  tanımı. İçinde çalışma biçimi, verilmiş kararlar, değişmez veri kuralları
  (SV1–SV13), hedef mimari, S0–S8 fazları, kapsam dışı ve oturum başlatma
  metinleri var. Sunucu cPanel üzerinde PHP 8.4 + MariaDB 10.11 ile çalışır,
  model değişiklik günlüğü + şifreli blob'dur, şifreleme uçtan uca yapılır.
- `docs/sync-protocol.md`: tel biçimi. Uç noktalar, istek/yanıt JSON'ları,
  zarf ve anahtar türetme, eşleştirme (QR ya da kısa kod + doğrulama
  numarası), hata kodları, budama, sürümleme ve tehdit modeli.
- `CLAUDE.md`'ye "Sync" bölümü eklendi. `docs/mobile-plan.md` §8 artık bu
  plana bağlanıyor.

Mobil işi:

- Kullanıcı `docs/mobile-qa.md` §4 cihaz kabul listesini 16-11-2026'da
  telefonunda uyguladı ve bütün maddeler geçti. Liste işaretlendi; M10 ve
  MVP (M0–M10) kabul edildi (`docs/mobile-plan.md` M10 "Durum").
- Test: `npm run validate`.

## 16-11-2026 — Quick Add Inbox'ı açarken property şemasını da yazar (P4, pisi-error.md §5c)

- Boş bir projede ilk Quick Add, `systemRole` özelliği taşıyan `Inbox.node`
  dosyasını oluşturuyor ama `.pisi/properties.json` yazılmıyordu; Project
  Integrity bu projede `property-schema-authority-missing` (critical) bulgusu
  veriyordu.
- Quick Add artık Inbox'ı oluşturmadan önce `systemRole` tanımını
  (`Sistem rolü`, `text`, `system: true`) proje şemasına ekler. Şema yoksa
  oluşturulur; varsa mevcut tanımlar korunur ve yalnız eksik tanım eklenir.
  Yeni dışa açık işlev: `registerPisiSystemPropertyDefinitions`
  (`main/module-manifest.json`).
- Geriye uyumluluk: Inbox'ı şemasız kalmış eski projeler bir sonraki Quick Add
  ile onarılır; ayrı bir geçiş adımı gerekmez. Okunamayan bir şema dosyası
  ezilmez; Quick Add bu durumda Inbox oluşturmadan hata döner.
- `tests/fixtures/desktop-project/` masaüstü betiğiyle yeniden üretildi
  (`.pisi/properties.json` eklendi); uyumluluk testinin bütünlük taban çizgisi
  boş listeye çekildi ve `scripts/electron-mobile-fixture-e2e.mjs` artık hiçbir
  bulgu kalmamasını sınar.
- Test: `tests/quick-add-inbox-schema.test.js` (boş proje, şemasız eski proje,
  bozuk şema; gerçek main store'ları ve Project Integrity ile),
  `xvfb-run -a node scripts/electron-mobile-fixture-e2e.mjs`, `npm test`.

## 16-11-2026 — Kararsız E2E: "Promise was collected" (P2, eksik 2)

`main` üzerinde Electron E2E ara ara `Error: Promise was collected` ile
düşüyordu; son örnek `electron-mobile-fixture-e2e.mjs`. Uygulama kodu
değişmedi.

- **Neden:** Betikler CDP `Runtime.evaluate` çağrısını `awaitPromise: true`
  ile yapıyor. V8 denetçisi dönen sözü yalnız zayıf referansla tutar. Renderer
  fonksiyonu IPC (contextBridge sözü) beklerken araya bir GC girerse söz
  toplanıyor, CDP de fonksiyon sonradan başarıyla bitse bile hata veriyordu.
  Yerelde yeniden üretildi: ikinci günlük gününü açan `openCenterNodeEditor`
  çağrısı `true` döndürdüğü hâlde 10 çalışmanın 2–3'ünde düştü.
- **Düzeltme:** `scripts/e2e-cdp.mjs` içindeki `keepPagePromise`, ifadenin
  döndürdüğü sözü çözülene kadar sayfada bir kümede tutuyor. `awaitPromise`
  kullanan 21 E2E/performans betiğinin CDP istemcisi bunu kullanıyor. Deyim
  listesi (`a; b`) gönderen çağrılar değişmeden gider.
- **Test:** `tests/e2e-cdp-keep-promise.test.mjs` yardımcıyı doğrudan sınıyor.
  `electron-mobile-fixture-e2e.mjs` düzeltmeyle art arda 40 kez geçti
  (öncesinde 10'da 2–3 düşüş). `xvfb-run -a npm run test:e2e` ve
  `electron-map-performance-e2e.mjs` geçti.

## 16-11-2026 — Mobile CI: sabit test anahtarı doğrulaması düzeltildi (mobil iş)

- Bu bir mobil CI işidir; uygulama ve dosya biçimi değişmedi.
- Sabit test anahtarı secret'ları tanımlanınca `.github/workflows/mobile.yml`
  içindeki imza doğrulaması doğru imzalı APK'yı da reddediyordu: betik
  apksigner çıktısında yalnız `Signer #1` satırını arıyordu, oysa v1 (JAR)
  imzası kapalıyken apksigner `V2 Signer:` yazar. Doğrulama artık iki biçimi de
  okur ve hata mesajında beklenen ile bulunan parmak izini gösterir.
- Test: düzeltilmiş komutlar, CI günlüğündeki apksigner çıktısı ve gerçek test
  anahtarıyla yerelde çalıştırıldı (eşleşti); asıl doğrulama bu PR'ın Mobile
  çalıştırmasındaki android işidir.

## 16-11-2026 — Pisi Mobil: Ayarlar, cila ve cihaz kabulü (M10, mobil iş)

- Bu bir mobil iştir (`docs/mobile-plan.md` M10; G13). Dosya biçimi değişmedi;
  mobil yeni bir dosya yazmaz.
- **Ayarlar** tamamlandı (`mobile/src/screens/settings/`): tema ve dil; proje
  bölümünde proje adı, görev, not, **günlük** (artık notlardan ayrı sayılır) ve
  harita sayıları ile **Bütünlük** satırı ("Sorun yok" ya da "n dosya salt
  okunur"; okunamayan dosyalar uyarı ve listeyle); **Hakkında** bölümünde
  uygulama sürümü (`mobile/package.json` sürümü, CI'da APK sürüm koduyla:
  `0.1.0 (57)`) ve "Cihazlar arası aktarım: Yakında" notu; debug derlemelerinde
  geliştirici bölümü. DriveSync/Two-way metni yoktur ve bir test bunu sabitler
  (G13).
- **Klavye:** yazılan alan klavyenin altında kalmaz (`mobile/src/ui/keyboard.mjs`).
  Pencere kısalınca ya da bir alan odak alınca, alanın kaydırma kabı yalnız
  gerektiği kadar kaydırılır (notta imleç esas alınır); klavye açıkken Pisi
  sekmesinin menü düğmesi ve tarih çarkı ile alt menü gizlenir (önceden "Görev
  ekle" alanı klavye açıkken bu düğmelerin altında kalıyordu).
- **Hareket azaltma:** hareket token'ları (`--pisi-motion*`) azaltılmış
  harekette 0 ms olur; düğme ve onay kutusu geçişleri sınıf kuralıyla
  tanımlandığı için sayfa çapındaki kurala takılmıyordu.
- **Genel tarama** E2E'si (`mobile/e2e/sweep.spec.mjs`): her ekranda (Pisi,
  Görevler, Notlar, not, Takvim, Haritalar, harita, Ayarlar) geri tuşu zinciri,
  klavye, yatay ekran, %130 yazı ve 48 px hedefler, Chrome'un erişilebilirlik
  ağacından (TalkBack'e giden ağaç) adsız kontrol olmaması, tek ana bölge ve
  başlık, hareket azaltmada animasyon/geçiş kalmaması.
- **Büyük proje testi** (`mobile/e2e/large-project.spec.mjs`): 2.000 not, 5.000
  görev, 60 günlük; Pisi ekranının ilk görünmesi, not listesi kaydırılırken kare
  süreleri ve arama yanıt süresi ölçülür, `large-project-timing.json` olarak
  artifact'a yazılır. M5'teki elle tohumlanan açılış ölçümü buraya taşındı.
- **Masaüstüne etkisi (davranış değişmedi):** `scripts/generate-project-fixture.mjs`
  isteğe bağlı `tasks`, `diaryDays` ve `today` seçenekleri aldı (varsayılan
  kapalı; kayıtlar `shared/task-model.mjs` ve `shared/diary-rules.mjs` ile
  üretilir). Yeni kök test: `tests/project-fixture-generator.test.mjs`.
- `docs/mobile-qa.md` cihaz kabul listesi MVP'nin tamamına göre yeniden düzenlendi
  (eksik Notlar bölümü, Ayarlar, genel tarama, büyük proje; her madde işaretlenir).
- Testler: `mobile/tests/settings-screen.test.mjs`, `keyboard.test.mjs`,
  `app-project.test.mjs`; `mobile/e2e/sweep.spec.mjs`, `large-project.spec.mjs`;
  kökte `tests/project-fixture-generator.test.mjs`.

## 16-11-2026 — Pisi Mobil: Haritalar, yalnız görüntüleme (M9, mobil iş)

- Bu bir mobil iştir (`docs/mobile-plan.md` M9). Dosya biçimi değişmedi;
  mobil haritaları yalnız okur, hiçbir harita ya da ilişki dosyası yazmaz
  (geliştirici menüsündeki örnek harita dışında).
- **Masaüstüne etkisi (davranış değişmedi):** haritanın çizim kuralları
  `shared/map-view.mjs`'e taşındı: daraltılmış hub kuralları
  (`renderer/map/pisi-map-collapse-core.mjs` artık oradan dışa aktarır), port
  yönü/ofset/uzaklık (`pisi-map-interaction-helpers.mjs`) ve port noktası ile
  bağlantı eğrisi (`pisi-map-connection-interactions.mjs`
  `getPortPoint`/`makeConnectionPathFromBoxes`, aynı ölçülerle). Global adlar ve
  manifest kayıtları aynı. `scripts/generate-project-fixture.mjs`'e isteğe bağlı
  `relationships` seçeneği eklendi (varsayılan kapalı; her haritanın notları
  bir hiyerarşi kurar, her ilişkinin haritada görünümü olur).
- **Haritalar sekmesi** yer tutucu olmaktan çıktı (`mobile/src/screens/maps/`).
    - Liste başlığa göre sıralanır; her harita masaüstünün saydığı not sayısını
      gösterir.
    - Görüntüleyici haritayı ekrana sığmış açar (dosyadaki kamera masaüstü
      penceresine aittir, kullanılmaz). Tek parmakla kaydırma, iki parmakla
      yakınlaştırma, +/−/sığdır düğmeleri (48 dp), klavyede ok, +, −, 0.
      Yakınlık masaüstünün aralığındadır (0,1–3).
    - Notlar `map.nodes` yerleşiminde kart olarak (başlık ve iki satır metin)
      çizilir; harita kart rengi verdiyse kartın solunda şerit olur.
      Bağlantılar masaüstünün eğrisi ve okuyla, türüne göre renkli çizilir
      (yeni renk token'ları kontrast testinde); bağlantıya özel renk korunur.
    - Daraltılmış hub'ın altındaki notlar ve bağlantıları çizilmez; hub kartı
      gizlediği not sayısını gösterir ve okur.
    - Bir nota dokununca not açılır; geri tuşu haritaya döner, harita kaldığı
      yerde durur. Sürükleme notu açmaz.
- **Okuma kuralı masaüstüyledir** (`mobile/src/data/map-model.mjs`,
  `map-repo.mjs`): üyeler haritanın `nd_…` klasöründeki notlar (dosya adına
  göre) + geçerli `map.references`; yerleşimi olmayan not masaüstünün varsayılan
  ızgara yerini bellekte alır; ilişki deposu masaüstünün koleksiyon kurallarıyla
  okunur (ikinci üst ve döngü stream sayılır); yalnız haritada görünümü olan ve
  iki ucu da haritada olan ilişkiler çizilir. `map.edges` okunmaz. Bozuk harita
  ve bozuk `relationships.json` salt okunur sayılır.
- **Geliştirici menüsü:** "Örnek harita yükle" altı notlu bir haritayı masaüstü
  biçiminde yazar; ilişkileri `relationships.json`'a, dosya yazmadan hemen önce
  okunarak eklenir (V5), bozuk depoya yazılmaz.
- Testler: `tests/shared-map-view.test.mjs`, kökte
  `tests/mobile-desktop-compat.test.mjs` (fixture haritası masaüstünün kendi
  işlemleriyle zenginleştirilir: yeni notlar, referans, üç bağlantı türü, renk,
  ikinci üst, görünümsüz ilişki, harita dışı uç, daraltılmış hub, yerleşimsiz
  notlar; mobilin notları, yerleşimleri, bağlantıları ve gizlenenleri masaüstü
  projeksiyonuyla birebir aynı, hiçbir dosya değişmez), `mobile/tests/
data-repos.test.mjs`, `maps-screen.test.mjs`, `router.test.mjs` ve
  `e2e/maps.spec.mjs` (masaüstü fixture'ı, örnek harita, iki parmak ve
  kaydırma, 500 notluk harita ile kare süresi ölçümü, açık/koyu ekran
  görüntüleri).

## 16-11-2026 — Pisi Mobil: Takvim (M8, mobil iş)

- Bu bir mobil iştir (`docs/mobile-plan.md` M8; G12). Masaüstü koduna ve
  `shared/` klasörüne dokunulmadı; kökte yalnız
  `tests/mobile-desktop-compat.test.mjs` genişledi. Dosya biçimi değişmedi,
  Takvim hiçbir dosya yazmaz.
- **Takvim sekmesi** yer tutucu olmaktan çıktı (`mobile/src/screens/calendar/`).
  Bir kez kurulur ve yerinde güncellenir; gösterilen ay sekmeler arasında
  korunur.
    - Ay ızgarası pazartesiyle başlar; gün ve ay adları uygulamanın dilinde
      `Intl` ile yazılır. Bugün çerçeveyle, Pisi sekmesinde seçili olan gün
      dolgu ile işaretlenir.
    - Noktalar masaüstü takviminin kuralıyla bulunur
      (`getCalendarTaskSummaryByDate`): `scheduledAt`, yoksa `dueDate`, yoksa
      `deadline` günü olan **her** görev o günü işaretler. Açık görevi olan
      gün dolu turuncu nokta, görevlerinin hepsi bitmiş gün yeşil nokta
      alır; günlük dosyası olan gün halka alır. Izgaranın altındaki açıklama
      satırı üçünü de yazar; günün erişilebilir adı da söyler.
    - Önceki/sonraki ay düğmeleri, ızgarada yatay kaydırma (kısa titreşimle)
      ve bugünün ayında değilken "Bu aya dön" düğmesi vardır.
    - Bir güne dokununca Pisi sekmesi o günle açılır (`router.openDay`); gün
      görünümü tek yerde, Pisi sekmesindedir. Günlük günleri sekme her
      açıldığında yeniden listelenir, görev değişiklikleri hemen yansır.
    - Miladi/Hicri/Çin takvim seçicisi yoktur (G12).
- **Ortak bileşen:** ay ızgarası, gün noktaları, günün erişilebilir adı ve
  açıklama satırı `ui/date-picker.mjs`'ten `ui/month-grid.mjs`'e ayrıldı.
  Tarih seçici ve tarih çarkı onu kullanır; görünümleri değişmedi. Bileşen
  galerisine "Ay ızgarası (Takvim)" bölümü eklendi. Yeni renk çifti
  (`--pisi-success-text` arayüz öğesi olarak) kontrast testindedir.
- Testler: `mobile/tests/calendar-screen.test.mjs` (nokta kuralı, ekran, ay
  değişimi, Pisi sekmesine geçiş, İngilizce), `tests/router.test.mjs`
  (`openDay`), `e2e/calendar.spec.mjs` (noktalar proje dosyalarından
  hesaplananla birebir; takvimden Pisi sekmesine geçiş; orada tamamlanan görev
  ve yazılan günlüğün takvime yansıması; ay kaydırma; %130 yazı; açık/koyu
  ekran görüntüleri), `e2e/gallery.spec.mjs` ve kökte
  `tests/mobile-desktop-compat.test.mjs` (mobil takvimin noktaları,
  masaüstünün kendi takvim özeti ve günlük listesiyle fixture projede ve
  mobil yazdıktan sonra birebir aynı).

## 16-11-2026 — Pisi Mobil: Notlar (M7, mobil iş)

- Bu bir mobil iştir (`docs/mobile-plan.md` M7; G7, G8, G9, G10). Masaüstü
  koduna ve `shared/` klasörüne dokunulmadı; kökte yalnız
  `tests/mobile-desktop-compat.test.mjs` genişledi. Dosya biçimi değişmedi.
- **Notlar sekmesi** yer tutucu olmaktan çıktı (`mobile/src/screens/notes/`).
  Bir kez kurulur ve yerinde güncellenir.
    - Arama başlıkta ve düz metinde, masaüstünün katlama kuralıyla
      (`shared/search-text.mjs`) yapılır; başlık eşleşmeleri önce gelir.
    - Filtre: Tümü, Notlar, Günlükler. Sıralama son değişikliğe göredir.
    - Liste yalnız ekrana yakın satırları çizer (`ui/virtual-list.mjs`); 2.000
      notta da birkaç düzine kart vardır. Satır yüksekliği rem ile verildiği
      için yazı boyutu %130 olduğunda da hizalı kalır.
    - Kart sadedir: başlık, iki satır önizleme, değiştiği gün ve günlükse
      "Günlük" etiketi. Önizlemede bloklar boşlukla ayrılır (G7); sabitleme ve
      süs yoktur (G8).
    - "Yeni not" düğmesi başlık sorar; boş başlıkla not oluşmaz. Not masaüstü
      kurallarıyla (`shared/document-naming`, `ids`) oluşur ve açılır.
- **Not ekranı** (`note.mjs`, `note-editor.mjs`): paragraf, başlık 1–3, madde
  ve numaralı madde blokları yerinde düzenlenir. Her blok ayrı bir düzenleme
  alanıdır; Enter bloğu böler, boş maddede Enter listeyi bitirir, satır
  başında silme başlığı/maddeyi paragrafa çevirir ya da paragrafı üstteki
  düzenlenebilir blokla birleştirir. Korunan bir blok asla silinmez veya
  birleştirilmez. Yapıştırılan metin düz metin olarak girer.
    - Diğer bütün bloklar (Sheet, Paint, görsel, dosya, alıntı, kod, rollup,
      bilinmeyen) "Masaüstünde düzenlenir" kartıdır; HTML'leri bayt bayt kalır
      (V8). Görsel ve Paint çizimi notun sidecar klasöründen okunup `data:`
      adresiyle gösterilir; bu adres hiçbir yere yazılmaz.
    - Görev blokları görev satırıdır: durum `tasks.json`'dan gelir, kutu ve
      detay `TaskRepo` üzerinden değiştirir; not dosyası değişmez.
    - Wiki-link'e dokununca hedef not açılır. Link HTML'i düzenlenen
      paragrafta da karakter karakter korunur.
    - Günlük notunda masaüstünün görev bölümü ve "Görevler" başlığı
      düzenlenmez. Not olarak düzenlenen günlük, Pisi sekmesindeki günlükle
      aynı dosyadır ve o sekme yeniden okunur.
    - Kayıt yazma durduktan 600 ms sonra; duraklatmada, geri tuşunda ve ekran
      değişiminde hemen yapılır. Kayıt blok düzeyinde bir yamadır: yalnız
      değişen, eklenen ve silinen bloklar yazılır, hiçbir şey değişmediyse
      dosya yazılmaz (V4). Ekranın kendi sınıf ve öznitelikleri dosyaya
      geçmez (V2). Yeni bloklar masaüstü editörünün `makePisiBlockHtml`
      biçimindedir. Dosya editör açıkken başka yerden değiştiyse yama
      uygulanmaz, not yeniden yüklenir.
    - Mevcut notun başlığı salt okunurdur (V9).
- **Araç çubuğu** (G10): kalın, italik, başlık (H1→H2→H3→paragraf), madde ve
  numaralı liste. SVG ikonlar (Lucide `bold`, `italic`, `heading`, `list`,
  `list-ordered`; kartlarda `monitor`), 48 dp dokunma alanı. Ekranın altında,
  klavyenin hemen üstünde durur ve yalnız bir blok odaktayken görünür.
- **Yazı ailesi** (G9): editör arayüzle aynı `--pisi-font` ailesini kullanır.
- **Veri katmanı:** `note-blocks.mjs` başlık 1–3, madde, numaralı madde ve
  link içeren paragrafları düzenlenebilir sayar; görsel, dosya, ayırıcı ve
  günlük görev bölümünü kendi türüyle tanır. HTML okuma `html-tokens.mjs`'e,
  yama `note-patch.mjs`'e (konumla hedefleme, tür değiştirme), satır içi
  içerik `note-inline.mjs`'e ayrıldı. `NoteRepo.updateContent` artık
  `expectedContent` alır ve diskteki içeriği döndürür; `readAsset` sidecar
  görselini okur; `create` başlık/liste blokları alabilir. Sürücülere
  `readBase64` eklendi.
- Testler: `mobile/tests/data-blocks.test.mjs`, `note-screen.test.mjs`,
  `notes-list.test.mjs`, `e2e/notes.spec.mjs` (not aç, düzenle, yeniden
  başlat; masaüstünün fixture notu ve görseliyle korunan bloklar; açık ve koyu
  tema ekran görüntüleri) ve kökte `tests/mobile-desktop-compat.test.mjs`
  (değişmeyen not bayt bayt aynı, yalnız düzenlenen bloklar değişir,
  bilinmeyen blok ve link korunur, Project Integrity yeni bulgu üretmez).
- Yeni bilinen sınır: `pisi-error.md` §5f (masaüstünün span'li biçimleri olan
  bloklar mobilde salt okunur; girinti değişmez; web linkleri açılmaz).

## 15-11-2026 — Pisi Mobil: Görevler sekmesi ve hızlı ekle (M6, mobil iş)

- Bu bir mobil iştir (`docs/mobile-plan.md` M6; G6, G14). Masaüstünde yalnız
  `shared/date-parser.mjs` değişti (aşağıda "Masaüstüne etkisi").
- **Görevler sekmesi** yer tutucu olmaktan çıktı (`mobile/src/screens/tasks/`).
  Pisi sekmesi gibi bir kez kurulur ve yerinde güncellenir; hızlı ekle
  satırına yazılan metin çevredeki yeniden çizimlerden etkilenmez.
    - **Görünümler:** Bugün (varsayılan, G6), Yaklaşan, Gecikmiş, Gelen kutusu
      (tarihsiz) ve Tamamlanan. Sayılar çiplerde yazar. Çipler ekrana
      sığmayınca yatay kayar ve daha çip olan kenar solar (G14). Kovalar
      masaüstünün `getPisiTodoDateBucket` kuralıyla bulunur
      (`shared/task-views.mjs`); görevin günü Pisi sekmesiyle aynıdır
      (`getPisiTaskCalendarIsoDate`).
    - **Yaklaşan** iki grup gösterir: "7 gün içinde" masaüstünün "Yaklaşan"
      listesiyle aynıdır; "Daha sonra" masaüstünde yalnız "Tümü" altında
      görünen görevlerdir. Mobilde "Tümü" olmadığı için bu görevler burada
      listelenir.
    - Uzun listeler 100'er satır çizilir; "Daha fazla göster" kalanını getirir.
    - **Hızlı ekle:** üstteki tek satır masaüstünün Türkçe tarih
      ayrıştırıcısıyla okunur. Okunan gün, saat ve tekrar kaydetmeden önce çip
      olarak görünür; öncelik yazılmaz, "Öncelik 3" çipine dokunup seçilir.
      Tarih yazılmazsa görev Gelen kutusu'na düşer; yalnız saat yazılırsa
      bugüne. Görev bakılan görünümden başka bir görünüme gittiyse snackbar
      nereye eklendiğini söyler.
- **Görev detayı** artık düzenlenebilir ve iki sekmede aynı sheet'tir
  (`task-detail.mjs`, `task-sheets.mjs`): başlık, durum (5), öncelik (1–5),
  tarih, saat, tekrar, hatırlatma (`reminderMode`) ve hatırlatma zamanı
  (`reminderAt`). "Kaydet" düğmesi yoktur: alan değişince yazılır, değişmeyen
  alan yazılmaz (V4). Hatırlatma değerleri yalnız saklanır; mobilde bildirim
  yoktur. Durum "Tamamlandı" seçilince tekrar eden görevin sonraki tekrarı
  masaüstü kuralıyla eklenir. Kaynak nota dokununca not ekranı açılır; bu ekran
  M7'ye kadar yalnız notun adını gösteren bir yer tutucudur.
- **Kaynağı not bloğu olan görevlerde yalnız durum değişir**; öteki alanlar
  salt okunurdur. Bu görevlerin başlığı, önceliği ve tarihi nottaki todo
  işaretinden gelir ve mobil o bloğu düzenleyemez (V8, `pisi-error.md` §5d).
- Görev listesi ve tamamlama/geri alma akışı Pisi ekranından ortak bir
  denetleyiciye taşındı (`task-controller.mjs`); iki sekme aynı listeyi
  kullanır. `TaskRepo.update(id, patch)` eklendi: dosyayı yeniden okur, yalnız
  o kaydı değiştirir, olmayan kimlik için kayıt oluşturmaz. Dosya biçimi
  değişmedi.
- Görev sheet'i açıkken katman yeniden çizilse de sheet yerinde kalır
  (`ui/shell.mjs`), böylece yazılan başlık ve açık saat seçici kaybolmaz.
- **Masaüstüne etkisi (`shared/date-parser.mjs`, `pisi-error.md` eski §5b):**
  Quick Add'in tarih ifadesi alanı da bu ayrıştırıcıyı kullanır.
    - `12.11` artık yalnız tarihtir; eskiden ayrıca 12:11 saati de okunuyordu.
      Saat ayrı yazılırsa okunur (`12.11 14.30`). `saat 10.30` ve tarih
      olamayan `14.30` saat olarak kalır.
    - `bugün` ve tek başına `bu akşam` bugünü verir.
    - `gelecek cuma` artık gelecek haftanın cumasıdır (hafta pazartesi
      başlar); eskiden en yakın cumayı veriyordu. `gelecek pazartesi` ve
      `gelecek hafta` değişmedi.
- Testler: `mobile/tests/tasks-model.test.mjs` (masaüstü projesinde ve sınır
  günlerinde masaüstü filtreleriyle aynı listeler, düzenleme kuralları),
  `tasks-screen.test.mjs`, `e2e/tasks.spec.mjs` (açık ve koyu tema ekran
  görüntüleri), kökte `tests/mobile-desktop-compat.test.mjs` (hızlı eklenen ve
  düzenlenen görevler Project Integrity'de yeni bulgu üretmez, masaüstü
  `task-store` aynı kaydı okur) ve `tests/shared-date-parser.test.mjs`.
- Yeni bilinen sınır: `pisi-error.md` §5e (başlıktaki sayı çiftleri tarih
  sayılabiliyor; tekrar ifadeleri sınırlı).

## 15-11-2026 — Pisi Mobil: Pisi sekmesi başlangıç ekranı (M5, mobil iş)

- Bu bir mobil iştir (`docs/mobile-plan.md` M5; G2, G3, G4, G5, G15, G16).
  Masaüstü koduna ve `shared/` klasörüne dokunulmadı.
- Pisi sekmesi yer tutucu olmaktan çıktı (`mobile/src/screens/pisi/`). Ekran
  bir kez kurulur ve yerinde güncellenir; böylece günlük yazarken imleç,
  çarkta kaydırma konumu korunur. Bu sekmede genel başlık ve alt menü
  görünmez.
    - **Başlık:** seçili gün "Cumartesi, 14 Kasım" biçiminde, bugünse "Bugün"
      etiketiyle. Dokununca tarih seçici açılır; başka gündeyken "Bugüne dön"
      görünür.
    - **Günlük:** yerinde düzenlenen düz metin alanı, boşken en az üç satır ve
      "Bugün neler oldu?" ipucu. Yazma durduktan 600 ms sonra kaydedilir;
      duraklatmada, gün ve ekran değişiminde, geri tuşunda hemen yazılır.
      Dosya ilk karakterle oluşur; boş metin dosya oluşturmaz. Masaüstüne ait
      bloklar değişmez ve sayıları alanın altında yazar.
    - **Görevler:** "Gecikmiş" (yalnız bugünde), "Bu gün" ve kapalı gelen
      "Tamamlanan (n)". Görevin günü `getPisiTaskCalendarIsoDate`, gecikme
      `getPisiTodoDateBucket` ile bulunur (`shared/task-views.mjs`). Satır tam
      genişliktedir, başlık iki satıra sarılır; meta satırında saat, öncelik
      (renk + ad), tekrar ve kaynak not yazar. Onay kutusu görevi tamamlar,
      kısa titreşim verir ve 5 saniyelik "Geri al" gösterir. Satıra dokununca
      salt okunur görev detayı açılır.
    - **Görev ekle:** masaüstünün Türkçe tarih ayrıştırıcısını kullanır
      (`shared/date-parser.mjs`). Ayrıştırılan gün, saat ve tekrar kaydetmeden
      önce çip olarak görünür. Tarih yazılmazsa seçili gün kullanılır. Yazılan
      metin, masaüstünde olduğu gibi, başlık olarak aynen kalır.
    - **Tarih çarkı:** sağ alt köşede çapraz şerit; dokunma ya da kaydırmayla
      gün seçilir. Günler 48 dp, bugün çerçeveli, seçili gün dolu; görev için
      dolu, günlük için halka nokta. Ay etiketi yerelleştirilir ("Kas"/"Nov").
      İçerikte sağa/sola kaydırma da günü değiştirir.
    - **Menü:** sol alttaki düğme Görevler, Notlar, Takvim, Haritalar ve
      Ayarlar'ı ikon ve adlarıyla listeler; her ekran iki dokunuşta açılır.
    - **Açılış:** ekran `tasks.json` ve günün günlük dosyasını doğrudan okur;
      proje indeksi beklenmez.
- `TaskRepo.undoComplete`: "Geri al" için. Görev eski durumuna döner;
  tekrar eden görevde tamamlamanın eklediği sonraki tekrar, kayıt hâlâ aynen
  duruyorsa `tasks.json`'dan çıkarılır. Arada değişmiş bir kayıt bırakılır.
  Bu, kullanıcıya açık bir görev silme değildir (V9 sürüyor).
- Yeni ortak bileşenler: `ui/task-row.mjs`, `ui/date-picker.mjs`,
  `ui/dates.mjs`; galeriye eklendi. Öncelik işaretleri için beş renk token'ı
  kontrast testine alındı. Platform köprüsüne `haptic()` eklendi.
- Düzeltme: `prefers-reduced-motion` açıkken sheet ve perde animasyonu
  kapanmıyordu (sınıf kuralı sayfa geneli kuralı eziyordu); artık kapanıyor.
  `hidden` özniteliği `display` veren bileşen sınıflarında da gizliyor.
- Testler: `mobile/tests/pisi-*.test.mjs` (gün modeli, bileşenler, ekran
  akışları), `data-tasks` (geri alma), `mobile/e2e/pisi.spec.mjs` (açılış,
  görev ekleme/tamamlama ve dosya içeriği, günlük kalıcılığı, üç yolla gün
  değiştirme, %130 yazı, hareket azaltma, 2.000 not + 5.000 görevle açılış
  süresi). Açılış süresi `pisi-mobile-screens` artifact'ındaki
  `startup-timing.json` dosyasına yazılır.

## 15-11-2026 — Pisi Mobil veri katmanı ve masaüstü uyumluluğu (M4, mobil iş)

- Bu bir mobil iştir (`docs/mobile-plan.md` M4). Masaüstünde tek değişiklik
  aramadaki metin katlama kuralının `shared/`'a taşınması ve büyük `I`
  düzeltmesidir (aşağıda).
- `mobile/src/data/`: mobilin veri katmanı. Gerçek veri proje dosyalarıdır;
  bellekteki indeks silinip yeniden kurulabilen önbellektir (V1).
    - Sürücüler: `MemoryDriver` (birim testleri), `NodeFsDriver` (uyumluluk
      testi) ve `platform/capacitor-fs-driver.mjs` (`Directory.Data/projects/default/`).
      Sürücü sözleşmesi: `readText`, `writeText`, `rename`, `list`, `stat`,
      `mkdir`, `exists` ve yalnız mobilin kendi geçici dosyaları için `remove`.
    - `ProjectWriter`: bütün yazmalar tek kuyruktan geçer. İçeriği değişmeyen
      dosya yazılmaz (V4). Yazma geçici dosya → yeniden adlandırma → geri okuyup
      doğrulama sırasıyla yapılır; açılışta yarım kalmış geçici dosyalar
      toparlanır (V6). Her yazmadan sonra `fileChanged(yol)` olayı yayınlanır.
      Diske senkron metadata'sı yazılmaz.
    - `TaskRepo`: `list`, `upsert`, `setStatus`, `complete`. Her değişiklikte
      `tasks.json` yeniden okunur ve yalnız ilgili kayıt değişir (V5). Kayıttaki
      ve dosyanın üst düzeyindeki bilinmeyen alanlar korunur (V3). Kurallar
      `shared/task-model.mjs`'ten gelir.
    - Tekrar eden görev tamamlanınca eski kayıt `done` olur; sonraki tarih
      masaüstüyle aynı kuralla (`getNextPisiTodoDate`) hesaplanır ve kaynak not
      bloğu olmayan yeni bir görev eklenir.
    - `NoteRepo`: hafif indeks (kimlik, başlık, yol, `updatedAt`, bloklar arası
      satır sonlu önizleme), `read`, `create` ve blok düzeyinde yama yapan
      `updateContent`. Not HTML'i DOM kurulmadan konumla bloklara ayrılır;
      yamanın dokunmadığı her blok diske aynı karakterlerle döner (V8). Sheet,
      Paint, görsel, dosya, rollup, günlük görev bölümü, görev ve bilinmeyen
      bloklar korumalıdır; M4'te yalnız düz paragraflar düzenlenir.
    - `DiaryRepo`: `diary/YYYY-MM-DD.node` okur ve yazar. Dosya ilk karakter
      yazıldığında oluşur; boş günlük dosyası yaratılmaz. Masaüstünün yönettiği
      görev bölümü aynen kalır.
    - `MapRepo` (salt okunur): `.map`, `.pisi/relationships.json` ve
      `relationshipViews`. `map.edges` okunmaz.
    - Arama indeksi: bellekte, `fileChanged` olaylarıyla artımlı güncellenir.
    - Bozuk JSON dosyası ezilmez: salt okunur işaretlenir, yazma reddedilir ve
      kullanıcıya bildirilir (V7).
- Yeni proje iskeleti: boş klasörde `.pisi/properties.json` (boş şema) ile
  `diary/.pisi-diary` yazılır. `tasks.json` ve `relationships.json` masaüstündeki
  gibi ilk kayıtla oluşur. Masaüstünde "yeni proje" adımı olmadığı için iskelet
  masaüstü kodunun yazdıklarına göre belirlendi.
- Uyumluluk testi (`tests/mobile-desktop-compat.test.mjs`, kök `npm test` ile
  çalışır): mobil depolar, masaüstünün oluşturduğu bir projenin kopyası üzerinde
  çalıştırılır; ardından masaüstünün kendi Project Integrity denetimi ve
  `task-store`'u sonucu denetler. Yeni bulgu çıkmaz, dokunulmayan dosyalar bayt
  bayt aynı kalır, düzenlenen notta yalnız ilgili blok değişir, bozuk
  `tasks.json` ezilmez.
- Örnek proje (`tests/fixtures/desktop-project/`): gerçek masaüstü uygulaması
  CDP ile sürülerek üretildi (`scripts/electron-mobile-fixture-e2e.mjs`). Sheet,
  Paint, görsel ve dosya bloklu not, Quick Add görevleri, harita, ilişki ve
  günlükler içerir. Betik `npm run test:e2e` zincirine eklendi; nasıl
  yenileneceği `tests/fixtures/README.md` dosyasında.
- Ayarlar: proje özeti (ad, görev, not ve harita sayısı, okunamayan dosyalar).
  Debug derlemelerinde (geliştirme sunucusu ve `VITE_PISI_DEVELOPER=1` ile
  derlenen test APK'sı) "Geliştirici → Örnek proje yükle" seçeneği vardır.
  Yeni metinler `mobile/locales/tr.json` ve `eng.json` dosyalarına eklendi.
- Masaüstü: aramanın metin katlama kuralı `shared/search-text.mjs` dosyasına
  taşındı; `renderer/search/pisi-search-core.mjs` aynı adlarla oradan dışa
  verir. Büyük `I` artık `i` ile eşleşiyor. Önceden Türkçe küçük harfe çevirme
  `I`'yı `ı` yapıyor, sonraki adım da bunu harf saymayıp siliyordu: "INBOX"
  "nbox", "IŞIK" "s k" olarak indeksleniyor ve "inbox" araması "INBOX"
  başlığını bulamıyordu.

## 14-11-2026 — Pisi Mobil tasarım temeli ve bileşen galerisi (M3, mobil iş)

- Bu bir mobil iştir (`docs/mobile-plan.md` M3; G1, G9, G11). Masaüstü
  uygulamasına dokunulmadı.
- `mobile/src/ui/tokens.css`: açık ve koyu tema renkleri, 4/8 tabanlı boşluk
  ölçeği, köşe, gölge, hareket süreleri ve 12/14/16/20/24/32 yazı ölçeği.
    - Turuncu vurgu dolgu olarak kaldı (`--pisi-accent`); metin, ikon ve durum
      işaretleri için daha koyu `--pisi-accent-text` eklendi (G11).
    - Arayüz ve editör için tek yazı ailesi: sistem sans (`--pisi-font`, G9).
    - Renkler ve yazı ailesi yalnız bu dosyada tanımlanır; `check:structure`
      başka CSS dosyasındaki sabit rengi ve yazı ailesini reddeder.
- Kontrast testi (`mobile/tests/contrast.test.mjs`): `token-pairs.mjs`
  listesindeki her çift iki temada sınanır; metin ≥ 4.5:1, arayüz öğesi ≥ 3:1.
- İkonlar: Lucide'den yalnız kullanılan 14 ikon satır içi SVG olarak eklendi
  (`mobile/src/ui/icons.mjs`); lisans notu `mobile/THIRD-PARTY-LICENSES.md`.
- Bileşenler (`mobile/src/ui/`): düğme (birincil, ikincil, metin, tehlike),
  ikon düğme, FAB, çip, segment, liste satırı, kart, boş durum, metin alanı,
  onay kutusu (24 px kutu, 48 dp dokunma alanı), bottom sheet, seçim sheet'i,
  diyalog, geri al düğmeli snackbar, üst başlık ve etiketli alt menü.
- Kabuk (G1): alt menüde beş sekmenin her biri SVG ikon ve etiketle gelir,
  etkin sekme belirgindir. Başlıkta Ayarlar dişli ikonuyla, Geri ok ikonuyla
  açılır. Yer tutucu ekranlar boş durum bileşenini kullanır.
- Bileşen galerisi: geliştirme sunucusunda `?gallery` ile açılır
  (`npm --prefix mobile run dev`), üretim derlemesine girmez. E2E galerinin
  açık ve koyu görüntülerini `pisi-mobile-screens` artifact'ına ekler.
- `docs/mobile-screens/m3-before/`: `mobile5` dalının altı sekmesinin açık ve
  koyu "önce" görüntüleri.
- Yeni kullanıcı metni eklenmedi; locale dosyaları değişmedi.

## 14-11-2026 — Pisi Mobil iskeleti, CI ve test APK'sı (M2, mobil iş)

- Bu bir mobil iştir (`docs/mobile-plan.md` M2). Masaüstü uygulamasının
  davranışı değişmedi.
- `mobile/`: kendi `package.json`'ı olan Vite + Capacitor 8 paketi.
    - Yönlendirici ve altı yer tutucu ekran: Pisi, Görevler, Notlar, Takvim,
      Haritalar, Ayarlar.
    - Soğuk açılışta Pisi ekranı bugünün tarihiyle gelir.
    - Android geri tuşu sırasıyla açık pencereyi, alt ekranı kapatır, Pisi
      sekmesine döner ve Pisi sekmesinde uygulamayı arka plana alır.
    - Tema (sistem/açık/koyu) ve dil (TR/ENG) Ayarlar'dan seçilir.
    - Metinler `mobile/locales/tr.json` ve `eng.json` dosyalarındadır; anahtar
      eşitliğini `check:i18n` denetler.
- `mobile/android/`: `npx cap add android` ile temiz oluşturuldu.
  `applicationId` `com.mumin.pisi`. İkonlar, splash ekranları ve klavye ayarı
  `mobile5` dalından alındı; DriveSync ve klasör senkronu eklentisi alınmadı.
- `.github/workflows/mobile.yml`: validate, E2E (ekran görüntüleri
  `pisi-mobile-screens`) ve test APK'sı (`Pisi-mobile-apk`, 14 gün). Sürüm kodu
  çalıştırma numarasıdır; sabit test anahtarı secret'ları tanımlıysa APK
  öncekinin üzerine kurulur, değilse özet uyarı verir.
- Kök araçlar:
    - `npm test` artık yalnız `tests/` klasörünü çalıştırıyor. Önceden bütün
      depoyu tarıyordu: mobil testleri de bulacaktı, ayrıca adı kalıba uyduğu
      için `scripts/test-coverage.mjs` dosyasını bir test gibi çalıştırıp
      bütün testleri ikinci kez koşuyordu.
    - Prettier, ESLint ve `check:syntax` mobil derleme çıktılarını ve native
      projeyi atlıyor.
- `docs/mobile-qa.md`: test APK'sının kurulumu, sabit test anahtarı ve cihaz
  kabul listesi. `CLAUDE.md` "Mobile" bölümüne komutlar ve klasör yapısı eklendi.

## 13-11-2026 — Ortak çekirdek: `shared/` (M1, mobil iş)

- Bu bir mobil iştir (`docs/mobile-plan.md` M1). Masaüstünde görünür bir
  değişiklik yok; saf iş kuralları masaüstü ile mobilin birlikte kullanacağı
  `shared/` klasörüne taşındı.
- `shared/` modülleri: `date-parser`, `wiki-link-core`, `task-model`,
  `task-views`, `diary-rules`, `document-naming`, `document-model`, `ids`.
  Kod masaüstünden olduğu gibi taşındı. Masaüstü dosyaları aynı adları, global
  adları ve manifest kayıtlarını koruyarak `shared/`'dan import ediyor.
- Wiki-link çekirdeğinin main ve renderer kopyaları tek dosyada birleşti. Ortak
  yedi fonksiyonun altısı harfi harfine aynıydı; `parsePisiWikiTarget` farklı
  yazılmıştı ama aynı sonucu veriyordu.
- `shared/` saat okumaz, rastgele kimlik üretmez, diske ve yola dokunmaz;
  bunları çağıran verir. `document-model` plandaki yedi modüle ek olarak
  eklendi (yeni `.node`/`.map` belgesinin JSON iskeleti).
- `check:architecture` her `shared/` modülünü denetliyor
  (`scripts/shared-purity.js`):
    - yalnız `shared/` içinden import;
    - yalnız dilin yerleşikleri (DOM, Node, Electron, Capacitor ve registry yok);
    - import anında çalışan kod yok.
- ESLint, `check:types` ve `check:branding` `shared/`'ı kapsıyor;
  `build.files` listesine `shared/**/*` eklendi.
- Testler:
    - her modül için `tests/shared-*.test.mjs`;
    - masaüstünün `shared/` fonksiyonlarının kendisini kullandığını doğrulayan
      `tests/shared-desktop-wrappers.test.mjs`;
    - taşınan fonksiyonları kaynak metninden çeken testler gerçek modülleri
      çağıracak şekilde çevrildi: `security.test.js`,
      `data-integrity.test.js` içinde dört test ve
      `property-types-simplification.test.js` içinde bir doğrulama.
- Taşıma öncesi ve sonrası kod aynı 42.007 girdide çalıştırıldı (yazılan
  `tasks.json`, günlük notu ve hızlı ekleme dosyaları dahil); çıktılar bayt
  bayt aynı.
- Tarih ayrıştırıcısında doğrulanan üç sınır `pisi-error.md` §5b'ye yazıldı;
  davranış bu işte değiştirilmedi.

## 12-11-2026 — Pisi Mobil planı repoya eklendi (M0, mobil iş)

- Bu bir mobil iştir. Yalnız belge eklendi; uygulama kodu ve masaüstü davranışı
  değişmedi.
- `docs/mobile-plan.md`: Android için Pisi Mobil MVP'sinin iş tanımı. Çalışma
  biçimi, değişmez veri kuralları, hedef mimari (`shared/` ve `mobile/`),
  M0–M10 fazları ve görsel iyileştirme listesi bu belgededir.
- `CLAUDE.md`'ye "Mobile" bölümü eklendi: mobil işlerde önce bu belge okunur.

## 08-11-2026 — 0.11.3 Beta yayını

- Sürüm `0.11.3` oldu; sürüm notu `docs/releases/v0.11.3.md`.
- `0.11.2` paketleri not değiştirirken metnin yanlış nota gitmesi düzeltmesinden
  önce derlendiği için yayımlanmadı. `0.11.3` bu düzeltmeyi içerir.

## 08-11-2026 — Not değiştirirken dış değişiklik yeniden yüklemesi eski notu geri getiriyordu

- **Belirti:** A notu açıkken B'ye geçilirken, B'nin içeriği yüklenmeden A için
  "diskte değişti" bildirimi gelirse sekme çubuğu B'yi gösterirken editör A'ya
  dönüyordu. Yazılan metin A'ya gidiyordu. Windows'ta dosya izleyici olayları geç
  geldiği için E2E'de görüldü; Linux'ta bilinçli tetiklemeyle yeniden üretildi.
- **Neden:** Sekme etkinleştirilince `activeTabPath` hemen değişiyor, ama
  `activeCenterNode` yeni belge okunana kadar eski notta kalıyor. Dış değişiklik
  yeniden yüklemesi eski notu açan daha yeni bir gezinme başlatıyor ve
  kullanıcının gezinmesini iptal ediyordu.
- **Düzeltme:** Sekme geçişi sürerken dış değişiklik yeniden yüklemesi gösterilen
  (çıkılan) notu ya da haritayı yeniden açmıyor; gelen belge zaten diskten
  okunuyor. Onay penceresi açıkken kullanıcı başka nota geçmişse de yeniden
  yükleme yapılmıyor.
- **Test:** `electron-sync-reload-e2e.mjs`, B'ye geçiş yüklenirken A için yeniden
  yüklemeyi tetikleyip sekmenin ve editörün B'de kaldığını doğruluyor. Bu adım
  düzeltme olmadan düşüyor.

## 08-11-2026 — Kararsız harita E2E testleri

`main` üzerinde map-editing ve map-viewport E2E testleri ara ara düşüyordu.
Bulunan nedenler (uygulama kodu değişmedi):

- **İlk açılış rehberi:** Betikler rehberi kapatan anahtarı uygulama yüklendikten
  sonra yazıyordu. Yavaş runner'da rehber o arada açılıp odağı ("İleri" düğmesi)
  ve sağ ok tuşunu alıyordu. Betikler artık açılmış rehberi de kapatıyor.
- **Arka plan yavaşlatması:** Arka planda veya örtülü kalan test penceresinde
  Chromium zamanlayıcıları ve kareleri yavaşlatıyordu. E2E betikleri Electron'u
  bunu kapatan Chromium bayraklarıyla açıyor.
- **Uzun basma:** Test parmağı sabit 800 ms tutuyordu. Artık menü görünene kadar
  basılı tutuyor.
- **Harita açma:** Başka bir gezinmenin geçersiz kıldığı açılış sözü hiç
  çözülmüyor, CDP de "Promise was collected" veriyordu. Test artık haritanın
  açılmasını bekliyor.
- **İz kaydı:** sync-reload testi, Windows'ta bir kez görülen not değişimini
  açıklamak için etkin sekme değişimlerini kaydediyor.

## 07-11-2026 — 0.11.2 Beta yayını

- Sürüm `0.11.2` oldu; sürüm notu `docs/releases/v0.11.2.md`.
- `v0.11.1` etiketinde paketler derlenmiş ama yayın adımı, o etiket için
  önceden elle açılmış release nedeniyle düşmüştü (sonradan düzeltildi).
  `0.11.2`, `v0.11.0`'dan bu yana gelen değişiklikleri son kullanıcı denemesi
  için paketli olarak yayınlar.

## 07-11-2026 — Windows E2E, kapsam raporu ve kaynak okuyan testlerin ayıklanması

- Electron E2E artık bir matris olarak koşuyor:
    - `ubuntu-latest` (xvfb) ve `windows-latest` (xvfb olmadan).
    - macOS, Actions'ta "Run workflow" ile `macos` girdisi açılınca ekleniyor.
- Windows ayağı `scripts/run-electron-e2e.mjs` ile koşuyor. Bu çalıştırıcı
  ilk hatada durmuyor ve her betiğin sonucunu job summary'ye yazıyor.
  "Proje yeniden yüklenirken bekleyen kayıt korunur" senaryosu
  (`electron-sync-reload-e2e.mjs`) Windows'ta da koşuyor.
- Windows düzeltmeleri:
    - `.gitattributes` her checkout'ta LF satır sonu tutuyor.
    - E2E geçici klasörleri `realpath` ile çözülüyor, çünkü Windows'ta
      `os.tmpdir()` 8.3 kısa ad (`RUNNER~1`) döndürüyordu.
- `npm run test:coverage`:
    - birim testlerini Node'un yerleşik kapsam ölçümüyle koşuyor;
    - `coverage/lcov.info` ve `coverage/summary.md` üretiyor;
    - Coverage iş akışı özeti PR'a tek bir yorum olarak yazıyor ve her push'ta güncelliyor;
    - eşik yok.
- `docs/test-strategy.md`, kaynak okuyan 129 test dosyasını üç gruba ayırıyor:
  (a) korunacak mimari kurallar, (b) davranış testine çevrilecekler,
  (c) silinebilecek tekrarlar. Liste `scripts/list-source-tests.mjs` ile
  yeniden üretilebiliyor.
- (c) grubu silindi:
    - `check:architecture`, `check:i18n` ve `check:types` ile birebir aynı 4 test;
    - `css-consolidation` import listesini tekrarlayan 24 doğrulama satırı.
- (b) grubundan kayıt, görev ve silme/geri yükleme ile ilgili 5 test,
  `tests/critical-store-behavior.test.js`'te gerçek store'larla geçici bir
  projede çalışan davranış testlerine çevrildi (`tests/main-store-harness.cjs`).

## 07-11-2026 — İmzalı güncelleme manifesti

- Doğrudan dağıtılan NSIS sürümünün güncelleyicisi artık `latest.json`'u
  yalnız Ed25519 imzası (`latest.json.sig`) uygulamaya gömülü bir açık anahtarla
  doğrulanırsa kabul ediyor. İmza yoksa, bozuksa, bilinmeyen bir anahtarla
  atılmışsa ya da manifest değiştirilmişse güncelleme reddediliyor ve
  loglanıyor. Anahtar döndürme için birden fazla açık anahtar kabul ediliyor.
  Feed'i olup açık anahtarı olmayan bir derleme hiç güncellenmiyor.
- Windows imza kimliği ve beklenen yayıncı adı (`PISI_WINDOWS_PUBLISHER_NAME`)
  yapılandırılmışsa, yükleyici çalıştırılmadan önce Authenticode imzasının
  geçerli olduğu ve yayıncının bu ad olduğu `Get-AuthenticodeSignature` ile
  doğrulanıyor; kimlik yoksa bu adım atlanıp loglanıyor.
- `release.yml` manifesti `PISI_UPDATE_SIGNING_KEY` secret'ıyla imzalıyor ve
  imzayı gömülecek açık anahtarlarla (`PISI_UPDATE_PUBLIC_KEYS`) doğruluyor.
  Anahtar üretme, secret ekleme ve döndürme: `docs/auto-update.md`.
- HTTPS, yönlendirme, boyut ve SHA-256 kontrolleri değişmedi.
- Testler: `tests/update-signature-core.test.mjs`, `tests/auto-update-signed-feed.test.mjs`
  (sahte HTTPS feed: imzasız, yanlış anahtarlı ve değiştirilmiş manifestler
  reddedildi, geçerli manifest kabul edildi).

## 07-11-2026 — Görev, bağlantı ve harita geçmişi; proje dışına otomatik yedek

- Sürüm geçmişi artık yalnız notlar için değil: `.pisi/tasks.json`,
  `.pisi/relationships.json`, `.pisi/properties.json`, `.pisi-views.json`,
  `.pisi-templates.json` ve her `.map` için gzip anlık görüntüler
  (`.pisi-history/stores/`). Bir depo yazılmadan hemen önce, son 5 dakikada
  anlık görüntüsü yoksa önceki hâli saklanır; proje kapanırken ve uygulamadan
  çıkarken son hâller de saklanır. Bütçeler `docs/version-history-cost.md`.
- Sürüm geçmişi ekranında "Not", "Görevler", "Bağlantılar" ve "Haritalar"
  sekmeleri: her sürüm için karşılaştırma ("1 görev geri gelir, 2 görev
  kaldırılır") ve geri yükleme. Geri yükleme atomik mutation ile yapılır, önce
  mevcut durumun "geri yüklemeden önce" anlık görüntüsü alınır; görevlerde
  silinmiş görev blokları notlara geri yazılır; ardından Project Integrity
  çalışır ve sonucu gösterilir.
- Ayarlar → Yedekleme: proje dışındaki bir klasöre günde bir kez ve kapanışta
  tek ZIP (`Pisi-<proje>-YYYY-MM-DD-HHmm.zip`; geçmiş ve geçici dosyalar hariç).
  Son 14 gün + son 8 haftanın haftalık yedekleri saklanır. Klasör projenin
  içinde ya da projeyi içeren bir klasör olamaz. Son başarılı yedek zamanı
  görünür; 3 günden uzun süredir yedek yoksa uyarı çıkar. "Yedekten geri
  yükle" ZIP'i yeni bir klasöre açıp proje olarak açar; mevcut proje ezilmez.
- Testler: `tests/store-history-core.test.mjs`, `tests/store-history-diff-core.test.mjs`,
  `tests/external-backup-core.test.mjs` (ZIP içeriği ve bire bir geri yükleme
  dahil), `scripts/electron-store-history-e2e.mjs`, `scripts/electron-backup-e2e.mjs`.

## 07-11-2026 — Büyük projelerde ana süreç donmaları

- Ölçüm: `scripts/generate-project-fixture.mjs` (yan klasörlü sentetik proje) ve
  `scripts/electron-project-performance.mjs` (proje açma, arama indeksi,
  Project Integrity, Markdown dışa aktarma, 50 not yeniden adlandırma; ana
  süreç blokajı ve izleyici sayısı). Önce/sonra sonuçları PR'da.
- İzleyici: macOS ve Windows'ta proje köküne tek bir recursive `fs.watch`.
  Linux'ta Node'un recursive izleyicisi açılışta tüm ağacı senkron taradığı için
  (10.000 notta 1,27 sn) klasör başına izleyiciler async ve parça parça kuruluyor.
  `.git`, `.pisi-history`, `.pisi/trash`, `.pisi/mutations`, `.pisi-sync` ve
  geçici dosyalar olay üretmiyor; rename'de tüm ağaç yerine yalnız etkilenen
  klasör taranıyor.
- Uzun okumalar ana süreçten çıktı: Project Integrity belgeleri ve dışa
  aktarma dosya listesi `worker_threads` işçisinde okunuyor; yeniden
  adlandırmada bağlantı adayları mutation'dan önce işçide bulunuyor ve mutation
  içinde yalnız onlar okunuyor; arama indeksi 100'lük toplu okuma kullanıyor.
  Neyin neden senkron kaldığı `docs/storage-abstraction.md` içinde.
- Uzun işlemlerde ilerleme şeridi: "Bütünlük taraması: 2.300 / 10.000".
- Testler: `tests/project-watcher-core.test.mjs`, `tests/project-read-core.test.mjs`,
  `tests/project-read-equivalence.test.js` (async bütünlük raporu ve hazırlıklı
  yeniden adlandırma eski senkron sonuçla aynı), bildirim E2E'sine ilerleme
  şeridi kontrolü.

## 07-11-2026 — Yerel hata kaydı ve çökme yönetimi

- Yerel log: `userData/logs/pisi-YYYY-MM-DD.log`, satır başına bir JSON
  (zaman, seviye, modül, mesaj, hata yığını). Dosya 2 MB'ı geçince
  `pisi-DATE.1.log` … açılır (günde en çok 5 parça); 14 günden eski dosyalar
  silinir (`main/functions/logger-core.js`, `main/functions/logger.js`).
- Gizlilik: proje içi yollar göreli yazılır, uygulama klasörü `app:`, ev
  dizinindeki yollar `<home>/…/dosya`, diğer mutlak yollar `<path>/dosya` olur.
  `content`, `html`, `text` gibi içerik taşıyabilecek alanlar loglanmaz.
  Hiçbir veri dışarı gönderilmez (telemetri yok).
- Main'deki `console.warn` / `console.error` çağrıları da loga gider. Renderer
  `error` ve `unhandledrejection` olayları `window.pisiDiagnostics.report`
  üzerinden main'e iletilir (dakikada en çok 20 kayıt; fazlası özetlenir).
- Çökme ve donma (`main/functions/crash-handling.js`): renderer süreci
  kapanınca olay loglanır ve "Pencere beklenmedik şekilde kapandı" penceresi
  "Yeniden yükle" / "Kapat" sunar. Pencere yanıt vermeyince "Bekle" /
  "Yeniden yükle" sorulur; yeniden yanıt verirse soru kendiliğinden kapanır.
  `uncaughtException` eşzamanlı loglanır ve "Yeniden başlat" / "Devam et"
  sunulur; logger yalnız kendi klasörüne yazdığı için yarım kalan bir kayıt
  mevcut atomik mutation kurtarmasıyla proje açılışında tamamlanır ya da geri
  alınır. `unhandledRejection` ve GPU gibi yardımcı süreç çökmeleri loglanır.
- Ayarlar → Tanılama: "Log klasörünü aç" ve "Tanılama paketi oluştur" (son 3
  günün logları + uygulama, Electron, Chrome, Node ve işletim sistemi
  sürümleri; not içeriği yok) ZIP olarak kaydedilir.
- Testler: `tests/logger-core.test.mjs` (döndürme, saklama, gizlilik filtresi,
  hız sınırı), `tests/logger-process.test.mjs`, `tests/crash-handling.test.mjs`
  (Electron stub'lı; `render-process-gone` işleyicisi kuruluyor ve loglanıyor),
  `scripts/electron-diagnostics-e2e.mjs` (gerçek renderer çökmesi ve tanılama
  paketi).

## 07-11-2026 — Tarayıcı uyarıları yerine uygulama içi bildirimler

- Renderer'daki 107 `alert()` ve 12 `confirm()` çağrısı kaldırıldı.
- Yeni bildirim şeritleri (`renderer/shell/pisi-notifications.mjs`): sağ altta,
  temaya uyan bilgi, başarı, uyarı ve hata şeritleri. Bilgi ve başarı 4 sn,
  uyarı 6 sn sonra kapanır; hata kapanmaz ve "Ayrıntıyı göster" / "Kopyala"
  sunar. Aynı mesaj üst üste gelirse tek şeritte birleşir (×2, ×3). Hata ve
  uyarılar `role="alert"`, diğerleri `role="status"` ile duyurulur.
- Kayıt hatasında (not kaydedilemedi, not penceresi kapatılamadı) şerit
  "Sürüm geçmişini aç" bağlantısı verir; ilgili notun sürüm geçmişi ve yedek
  ekranı açılır. Not penceresinde Mod+S ile kayıt başarısız olduğunda artık
  sessizce geçilmiyor.
- Onaylar `pisiConfirm` ile: yıkıcı işlemlerde (kalıcı silme, Çöp Kutusu'nu
  boşaltma, ekrandaki değişikliklerden vazgeçme, yedekten geri yükleme) odak ve
  Enter "İptal"de başlar; diğerlerinde onay düğmesinde. Pencere temaya uyar.
- `renderer/core/i18n.mjs` içindeki `window.alert` / `window.confirm`
  sarmalayıcıları kaldırıldı. ESLint (`no-restricted-globals`,
  `no-restricted-properties`) renderer'da yeni `alert`/`confirm` kullanımını
  engelliyor.
- Terimler: bildirim ve onay metinlerinde Türkçe arayüzde "node" yerine "not",
  "map" yerine "harita" (ör. "Node açılamadı." → "Not açılamadı."). Düğme
  etiketleri ayrı bir işe bırakıldı (`pisi-error.md` 5a).
- Testler: `tests/notify-core.test.mjs`, `scripts/electron-notifications-e2e.mjs`
  (gerçek bir kayıt hatası: hata şeridi göründü, engelleyici pencere açılmadı,
  hiç yerel `alert`/`confirm` çağrılmadı).

## 07-11-2026 — Sağ tık menüsü, arayüz yakınlaştırma ve yazdırma

- Uygulama menüsü kaldırıldığı için eksik kalanlar main süreçten geliyor
  (`main/functions/window-shell.js`).
- Sağ tık menüsü: düzenlenebilir alanlarda Kes, Kopyala, Yapıştır, Biçimsiz
  yapıştır, Tümünü seç; bağlantı üzerinde "Bağlantıyı aç" ve "Bağlantıyı
  kopyala" (yalnız dış URL politikasının izin verdiği adreslerde); yazım hatalı
  kelimede en çok 5 öneri ve "Sözlüğe ekle". Harita, Sheet ve görev önceliği
  menüleri kendi menülerini gösterir; orada yerel menü çıkmaz.
- Yazım denetimi Türkçe ve İngilizce (arayüz dili önce); Ayarlar → Görünüm'den
  kapatılabilir. macOS sistem denetleyicisini kullanır.
- Arayüz yakınlaştırma: Mod+= / Mod+- / Mod+0, %80–%200, %10 adım. Seviye
  kalıcıdır ve Ayarlar → Görünüm'den seçilebilir. Kural: bu tuşlar haritada da
  arayüzü yakınlaştırır; harita zoom'u tekerlek, pinch ve harita düğmeleriyle
  yapılır. Komutlar kısayol çakışma denetimine dahildir.
- Yazdır: komut paletinde, notun Dışa aktar panelinde ve Mod+Alt+P ile. PDF
  dışa aktarma şablonu sistem yazdırma penceresine gönderilir. Mod+P proje
  araması olarak kaldı.
- Testler: `tests/window-shell-core.test.mjs`, `scripts/electron-shell-e2e.mjs`
  (menü ve yazdırma test modunda yakalanır; zoom yeniden başlatmada korunur).

## 07-11-2026 — Notta bul ve değiştir

- Orta editörde ve modal editörde Mod+F bul çubuğunu açar. Eşleşmeler yazarken
  vurgulanır ve "3/12" sayacı gösterilir. Enter sonrakine, Shift+Enter
  öncekine gider (F3 / Shift+F3 da çalışır). Esc çubuğu kapatır; imleç son
  eşleşmede seçili kalır.
- Seçenekler: büyük/küçük harf duyarlı ve tam kelime. Büyük/küçük harf
  eşleştirmesi Türkçe kurallarla yapılır: İ↔i, I↔ı, "i" "I" ile eşleşmez.
  Tam kelimede harf, rakam ve alt çizgi kelime karakteri sayılır.
- Mod+H (macOS'ta Cmd+Alt+F) değiştir satırını açar: "Değiştir" ve "Tümünü
  değiştir". Tümünü değiştirme tek bir geri alma adımıdır.
- Yalnız metin düğümleri değişir. Görev işaretleri, blok kimlikleri,
  Paint/Sheet blokları, [[bağlantı]] ve etiketler aranmaz ve dokunulmaz.
  Biçimlendirmeyle bölünmüş metin (ör. `<b>Ra</b>por`) tek eşleşme sayılır.
- Vurgular CSS Custom Highlight API ile çizilir; kaydedilen HTML'e işaret
  girmez.
- Sheet hücresinde Mod+F Sheet aramasına gider
  (`docs/editor-keyboard-rules.md`).
- Testler: `tests/find-core.test.mjs`, `scripts/electron-editor-find-e2e.mjs`.

## 07-11-2026 — Büyük haritalarda performans

- Harita açılışı O(N²) idi: her düğüm için harita klasörü baştan listeleniyordu
  (`ensurePisiSidecar` → `findExistingSidecarById`). Yan klasör zaten doğru
  adıyla varsa artık klasör taranmıyor; 1.000 düğümde main tarafı 16 sn'den
  0,25 sn'ye, 5.000 düğümde 373 sn'den 1,2 sn'ye indi.
- Bağlantılar dünya koordinatında, kamerayla birlikte dönüşen
  `#map-edge-layer` içinde çiziliyor; pan ve zoom bağlantıları yeniden
  hesaplamıyor. Yol geometrisi DOM ölçümünden (`getBoundingClientRect`, her
  bağlantıda zorunlu yeniden düzen) değil yerleşim değerlerinden geliyor.
  Sürüklemede yalnız taşınan düğümlerin bağlantıları güncelleniyor.
- Görünür alan ayıklama: yalnız kameranın gördüğü alan (+%25 pay) içindeki
  düğümler DOM'da; pan/zoom sırasında requestAnimationFrame ile güncelleniyor.
  Seçili, odaktaki, sürüklenen ve yeniden adlandırılan düğümler DOM'da kalıyor.
  Aramadan odaklama, klavye gezintisi, hizalama, otomatik yerleşim ve dışa
  aktarma tüm düğümleri görüyor.
- Zoom kademeleri: 0,6 ve üstü tam kart; 0,3–0,6 (veya "yalnız başlık") başlık
  kartı; 0,3 altında harita tek bir canvas üzerinde çiziliyor, tıklama o noktaya
  yakınlaşıyor.
- Ölçüm: `scripts/generate-map-fixture.mjs`, `npm run test:perf`
  (`scripts/electron-map-performance-e2e.mjs`); CI'da yalnız rapor üretir.
- Testler: `tests/map-viewport-core.test.mjs`, `scripts/electron-map-viewport-e2e.mjs`.

## 06-11-2026 — Harita düzenleme araçları

- Kopyala / yapıştır / çoğalt: Mod+C seçili düğümleri ve aralarındaki
  bağlantıları kopyalar. Mod+V not kopyalamaz; notları hedef haritaya referans
  olarak ekler ve bağlantıları aynı kimlikle gösterir (haritada zaten bulunan
  notlar atlanır). Mod+Alt+V ve Mod+D kopya not oluşturur (yeni kimlik,
  "(kopya)" başlığı, içerik, özellikler ve yan klasör varlıkları kopyalanır,
  görev kimlikleri kaldırılır) ve seçimdeki bağlantıları kopyalar arasında
  yeniden kurar. Yeni domain komutu `map.nodes.duplicate.v1` (atomik).
- Hizalama ve dağıtma: çoklu seçimde sola/ortaya/sağa, üste/ortaya/alta hizala;
  yatay/dikey eşit dağıt (düğüm bağlam menüsü ve komut paleti). Sürüklerken
  diğer düğümlere hizalama kılavuzları; isteğe bağlı "Izgaraya yapış" (20 px).
  Alt sürükleme sırasında yapışmayı kapatır.
- Otomatik yerleşim: seçili hub veya tüm harita için hiyerarşi bağlantılarına
  göre ağaç yerleşimi; 50'den fazla düğüm etkilenecekse onay sorulur.
- Klavye: ok tuşları en yakın komşu düğüme geçer, Shift+ok bir ızgara adımı
  kaydırır, Tab/Shift+Tab bağlı düğümler arasında gezer, Mod+Enter klavyeyle
  bağlantı kurar, Esc seçimi temizler. Odak halkası görünür; ekran okuyucu
  başlığı ve bağlantı sayısını duyurur. Bağlantı portları Tab sırasından çıktı.
- Dokunmatik: iki parmakla yakınlaştırma ve kaydırma; uzun basma bağlam
  menüsünü açar.
- Her işlem harita geçmişinde tek adımdır (yeni "toplu" adım türü).
- Testler: `tests/map-align-core.test.mjs`, `tests/map-auto-layout-core.test.mjs`,
  `tests/map-node-copy-core.test.mjs`, `tests/map-history-core.test.mjs`,
  `scripts/electron-map-editing-e2e.mjs`.

## 06-11-2026 — Haritada geri al / yinele

- Harita için komut geçmişi eklendi: düğüm oluşturma, silme (Trash), haritadan
  referans kaldırma, taşıma (bir sürükleme ve çoklu seçim taşıma tek adım),
  boyutlandırma, bağlantı ekleme/silme/tür değiştirme, hub daraltma/açma ve
  başlık düzenleme. Kamera hareketi (zoom/pan) geçmişe girmez.
- Her adım, işlemin kullandığı domain komutlarıyla geri alınır ve yinelenir
  (`map.relationship.upsert.v1`, `map.layout.save.v1`, `project.item.rename.v1`
  vb.); `relationships.json` ve `.map` aynı yoldan yazılır. Bağlantılar ve
  düğümler kimliklerini korur.
- Silmeyi geri alma Trash'ten geri yüklemedir (görev ve ilişki referansları
  dahil). Oluşturmayı geri alma düğümü Trash'e gönderir; yinele aynı düğümü
  geri yükler.
- Yeni domain komutu `map.reference.attach.v1`: haritadan kaldırılan bir
  referansı eski yerleşimiyle geri ekler (`map.reference.detach.v1`'in tersi).
- Kısayollar: harita odaktayken Mod+Z geri al, Mod+Shift+Z ve Mod+Y yinele.
  Not editörü, modal, Sheet veya bir giriş alanı odaktayken onların kendi
  geçmişi çalışır (`docs/editor-keyboard-rules.md`). Kısayollar komut kayıt
  sistemindedir ve Ayarlar'dan değiştirilebilir, çakışma denetimine tabidir.
- Harita zoom denetimlerinde geri al / yinele düğmeleri; yapılacak adım yoksa
  pasif, üzerinde sıradaki adımın adı ve kısayolu görünür.
- Geçmiş en çok 200 adım tutar; başka harita açılınca, proje kapanınca veya
  harita dosyası Pisi dışında değişince temizlenir.
- Testler: `tests/map-history-core.test.mjs`, `scripts/electron-map-history-e2e.mjs`.

## 06-11-2026 — Hatırlatmalar main süreçte, yerel bildirimlerle

- Tek model: canonical görevde `reminderAt` kesin andır. "Bitiş günü / 1 gün /
  3 gün önce" seçenekleri bitiş tarihinden Ayarlar → Hatırlatmalar'daki
  varsayılan saatle (ön tanım 09:00) hesaplanır; an dosyaya yazılmaz, bitiş
  tarihi ya da saat değişince hatırlatma kendiliğinden kayar. Quick Add ile
  yazılan saatli hatırlatmalar (ör. "yarın 14:00") artık tetikleniyor.
  Mevcut `tasks.json` kayıtları değişmeden okunur.
- Zamanlayıcı renderer'dan main sürece taşındı: `tasks.json`'dan sıradaki
  hatırlatmayı hesaplayan tek bir `setTimeout` (en çok 15 dk bekler). Görev
  yazımı, proje açma/kapama, ayar değişikliği, uykudan uyanma ve ekran kilidi
  açılınca yeniden planlanır.
- Bildirim Electron'un main süreç `Notification` API'siyle gösterilir. Tıklanınca
  pencere öne gelir ve görevin kaynak notu açılır. Renderer izin politikası
  değişmedi; diğer izinler reddedilmeye devam ediyor.
- macOS'ta bildirimde "10 dk ertele" ve "Tamamlandı" eylemleri var. Tüm
  platformlarda sağ alttaki hatırlatma listesinde Aç, 10 dk ertele, Tamamlandı
  ve Kapat düğmeleri bulunur.
- Kaçırılanlar sessizce atlanmıyor: uygulama kapalıyken zamanı geçen
  hatırlatmalar açılışta tek bir özet bildirim ve listede "kaçırıldı" olarak
  gösterilir. Eski localStorage kayıtları taşınmadığı için geçmişteki
  tamamlanmamış hatırlatmalar ilk açılışta bir kez listede görünür.
- "Gösterildi" kaydı localStorage yerine `.pisi/reminder-state.json` içinde
  atomik yazımla tutulur.
- İsteğe bağlı ayar: "Pencereyi kapatınca sistem tepsisinde çalışmaya devam et"
  (ön tanım kapalı). Açıkken pencere gizlenir; tepsi menüsünde "Pisi'yi aç" ve
  "Çık" vardır, "Çık" bekleyen kayıtları doğrulayan normal kapanışı çalıştırır.
- `renderer/tags/pisi-todo-third-*` içindeki eski `setInterval` zamanlayıcısı,
  localStorage kaydı ve renderer `Notification` kullanımı kaldırıldı; bunları
  regex ile okuyan test davranış testleriyle değiştirildi.
- Testler: `tests/reminder-schedule-core.test.mjs` (saat dilimi ve yaz saati
  dahil), `tests/reminder-service.test.mjs` (Electron stub'lı),
  `scripts/electron-reminders-e2e.mjs`.

## 06-11-2026 — Notlara dosya ekleri

- Görsel olmayan dosyalar "ek" bloğu olarak eklenir: dosya sürükle-bırak,
  panodan dosya yapıştırma, araç çubuğundaki "Dosya ekle" ve `/file` (`/dosya`)
  slash komutu. Görsellerle birlikte bırakılan dosyalarda görseller görsel
  bloğu, diğerleri ek bloğu olur.
- Saklama: not yan klasöründe `file/<sha256>.<uzantı>`; aynı içerik tek dosya.
  20 MB sınırı aşılınca anlaşılır mesaj gösterilir, dosya yazılmaz.
- Blok dosya adını, boyutunu ve türüne göre bir simge gösterir. Tık veya Enter
  dosyayı varsayılan uygulamada açar (`shell.openPath`); yol main'de not ve
  referanstan çözülür, proje dışı yol ve symlink reddedilir, hash doğrulanır.
  Çalıştırılabilir dosyalar (exe, msi, bat, sh, app, dmg, jar …) açılmaz,
  "Klasörde göster" yapılır. Alt+tık her ek için klasörde gösterir.
- Blok seçme, Delete/Backspace ile silme, geri al/yinele, blok taşıma ve
  kopyala-yapıştır çalışır; başka nota yapıştırılan ek o notun yan klasörüne
  kopyalanır.
- Project Integrity, sürüm geçmişi, yedek koruması, Trash ve 24 saat
  ertelemeli orphan temizliği `file/` varlıklarını tanır.
- Dışa aktarma: Markdown ve HTML eki `<ad>.assets/` klasörüne kopyalayıp
  bağlantı verir; PDF ve DOCX ad ve boyutu yazar.
- Testler: `tests/editor-file-assets.test.mjs`, `tests/editor-file-policy.test.mjs`,
  `tests/portability-canvas-export.test.js` (ek dışa aktarımı),
  `scripts/electron-file-attachments-e2e.mjs`.

## 06-11-2026 — Kimlikli not bağlantıları ve yeniden adlandırmada bağlantı güncelleme

- Editörde `[[` yazınca arama indeksiyle bulanık eşleşen not önerileri açılır;
  ok tuşları, Enter/Tab ve Esc paylaşılan menünün klavye sahipliğiyle çalışır,
  IME bileşimi sırasında açılmaz. `[[Not#` o notun bloklarını listeler; tam
  eşleşme yoksa "Yeni not oluştur" seçeneği notu kaynak notun klasörüne açar.
- Seçilen bağlantı hedef notun kalıcı kimliğini taşır
  (`data-pisi-node-id`, `data-pisi-link-block`); görünen metin başlıktır.
  Hedef silinmişse "kırık bağlantı" stili gösterilir.
- Ctrl/Cmd+tık notu (ve `#blok` varsa bloğu) açar; salt okunur yüzeylerde düz
  tık açar. Kimliksiz eski `[[Başlık]]` metinleri vurgulanır ve başlığa göre
  çözülür; birden fazla not eşleşirse seçim listesi açılır.
- Komut paletinde "Bağlantıları onar": tek bir notla eşleşen eski bağlantılara
  kimlik ekler, önce etki özetini gösterir, atomik çalışır.
- Not yeniden adlandırılınca (`project.item.rename.v1`, aynı atomik işlem)
  kimlikli bağlantıların başlığı ve eski `[[Eski Ad]]` metinleri tüm projede
  güncellenir; eski ad başka bir notta da varsa eski metinlere dokunulmaz.
  Etkilenecek not varsa işlemden önce sayısı sorulur (ağaç, sekme, harita ve
  modal yeniden adlandırma yolları). Açık editörler de güncellenir.
- Arama indeksi ve backlink paneli kimlikli bağlantıları kimlik üzerinden okur.
- Düzeltme: Harita odak menüsü, ilişki menüsü, çalışma merkezi ve Bases
  penceresindeki Esc işleyicileri, öğeleri hiç oluşturulmamışken de her Esc'i
  iptal ediyordu; bu yüzden editör menüleri Esc ile kapanmıyordu.
- Düzeltme: İlk açılış rehberi proje yüklendikten ~1 sn sonra kendiliğinden
  açılıp kendi düğmesine odak veriyordu; kullanıcı o sırada yazıyorsa tuşlar
  (ör. Enter) rehbere gidiyordu. CI'daki aralıklı "Enter kaybı"nın
  (`pisi-error.md` eski madde 4) kök nedeni buydu. Rehber artık odak bir
  yazma alanındayken başlamaz ve açık olsa da yazma alanından odak çalmaz.
- Testler: `tests/wiki-link-core.test.mjs`, `tests/wiki-link-store.test.mjs`
  (yarıda kesilen yeniden adlandırmanın atomik geri dönüşü dahil),
  `scripts/electron-wiki-links-e2e.mjs`.

## 05-11-2026 — Dış bağlantılar güvenle açılıyor; bağlantı ekleme/düzenleme

- Main süreçte tek "dış bağlantıyı aç" yolu (`main/functions/external-links.js`):
  URL `new URL()` ile ayrıştırılır; yalnız `http:`, `https:`, `mailto:` kabul
  edilir; kullanıcı adı/parola, boşluk veya kontrol karakteri içeren URL'ler
  reddedilir; `shell.openExternal` ile açılır.
- `setWindowOpenHandler` ve `will-navigate` bu yolu kullanır; uygulama penceresi
  hiçbir zaman dış sayfaya gitmez. Önceden bağlantılar hiç açılmıyordu.
- Preload: `window.pisiShell.openExternal(url)`.
- Editörde Ctrl+tık (macOS'ta Cmd+tık) açar, düz tık imleci koyar; üzerine
  gelince hedef URL ve ipucu görünür. Salt okunur yüzeylerde düz tık açar.
- Bağlantı ekleme/düzenleme/kaldırma: `Mod+Shift+K`, araç çubuğu düğmesi ve
  `/link`. Şemasız girdiye `https://`, e-posta adresine `mailto:` eklenir.
- Testler: `tests/external-url-policy.test.mjs` (main ve renderer aynı
  vektörlerle), `scripts/electron-external-links-e2e.mjs`
  (`PISI_TEST_CAPTURE_EXTERNAL=1` ile `shell.openExternal` yakalanır).

## 05-11-2026 — Notlara görsel ekleme

- Yeni varlık türü `image/<sha256>.<png|jpg|gif|webp>` node sidecar içinde,
  içerik adresli ve tekilleştirilmiş olarak saklanır. Tür, dosya imzasından ve
  gerçek boyutlardan doğrulanır; sınır 20 MB, SVG PNG'ye çevrilir.
- Kayıtlı HTML yalnız referansı taşır; görsel oturum boyunca `blob:` URL ile
  gösterilir. Geri al/yinele geçmişi ve autosave görsel verisi taşımaz.
- Ekleme: panodan yapıştırma (ekran görüntüsü dahil), dosya sürükle-bırak,
  araç çubuğu `Image` düğmesi ve `/image` slash komutu.
- Görsel bloğu: sol/orta/sağ hizalama, alt metin, tutamaçla genişlik,
  tıklayınca büyük önizleme, Delete/Backspace ile silme, kopyala/kes/yapıştır
  ve Markdown kaynak görünümü (`{{pisi-image:…}}`).
- Notlar arası kopyalanan görsel hedef notun sidecar'ına yeniden yazılır.
- Referanssız görseller sürüm geçmişi korumasına ek olarak 24 saat bekleme
  süresinden sonra temizlenir.
- Project Integrity eksik görselleri raporlar; Trash ve geri yükleme
  görselleri notla birlikte taşır.
- Dışa aktarma: HTML/PDF gömülü, Markdown `<not>.assets/` klasörüne göreli
  yolla, DOCX gömülü medya.
- Metni olmayan düzenlenemez bloklarda imleç yerleştirme artık bloğu boş
  satıra çevirmez.
- Seçili görsel `Alt+Shift+↑/↓` ile taşınır; görsel seçiliyken yazmaya
  başlamak görseli silmez, metin görselin altındaki bloğa yazılır.
- Pisi'den Pisi'ye yapıştırma görsel bloğunu bütün blok olarak aktarır.
- Testler: `tests/editor-image-assets.test.mjs`,
  `tests/editor-image-policy.test.mjs`, dışa aktarma testi ve
  `scripts/electron-image-blocks-e2e.mjs`.

## 05-11-2026 — Klasör tabanlı sync kapatıldı; yeniden yüklemede kayıtlar önce yazılıyor

- `PISI_LEGACY_SYNC_ENABLED = false`: Pisi Sync ayarlar bölümü, otomatik
  tetikleyiciler ve main sync IPC yazımları devre dışı. Kod ve mevcut
  `.pisi-sync` / `.pisi/sync-state.json` dosyaları korunuyor.
- `loadProject` bekleyen editör, modal ve harita kayıtlarını zamanlayıcıları
  iptal etmeden önce yazar; kayıt başarısızsa yükleme durur.
- Aynı proje yeniden yüklenirken açık sekmeler, aktif not ve imleç korunur.
- Yeni testler: `tests/sync-domain-disabled.test.js`,
  `scripts/electron-sync-reload-e2e.mjs` (`test:e2e` içinde).

## 05-11-2026 — Diary görev düzenleyicisinde kullanılmayan tarih parametresi kaldırıldı

- `organizeDiaryManualTasks` imzası `(content, options)` oldu. `fileDate`
  yalnız eski `Görevler · <tarih>` başlığı için kullanılıyordu; başlık 1beb0df
  ile tarihsiz hale geldiğinden parametrenin işlevi kalmamıştı.
- Mevcut başlıktaki tarihin silinmesi korunur ve diary entegrasyon testinde
  açıkça doğrulanır.

## 05-11-2026 — Audit istisnası kaldırıldı ve CI yeniden yeşile döndü

- Kilitli bağımlılıklar semver aralıkları içinde güncellendi; `electron` 43.8.x
  ve `undici`/`fast-uri` high/moderate advisory’leri kapandı.
- `GHSA-g3hv-75wg-m249` için yalnız etkilenen `minimatch` 7.x–11.0.0 sürümleri
  `package.json` `overrides` ile `^11.0.4`’e yükseltildi; eski API kullanan
  minimatch 3.x/5.x bağımlılıkları değiştirilmedi.
- `sprintf-js` (`GHSA-hp3w-g68c-fv3c`) bulgusu artık audit’te görünmediği için
  geçici dev-tooling istisnası kaldırıldı; `npm run audit` runtime ve full
  ağaçta moderate+ sıfır bulgu ister.
- `document-store-diary.js` içindeki kullanılmayan parametre lint hatası
  giderildi.

## 11-10-2026 — P2.4 map ağacında eski yanıt koruması

- Map dalı yüklemeleri container başına istek kimliği taşır. Daha yeni yükleme
  başladıysa eski başarı/hata yanıtları DOM’u değiştiremez.
- Kontrol IPC yanıtından ve asenkron child oluşturma adımlarından sonra,
  ayrıca hata yakalama yolunda uygulanır; proje değişmişse yanıt atılır.
- Farklı dallar birbirini engellemez; henüz DOM’a eklenmemiş dalların ilk
  oluşturulması çalışmaya devam eder.
- Geciken başarı/hata, child oluşturma yarışı, bağımsız dallar ve proje
  değişimi regresyon testleriyle doğrulandı.

## 11-10-2026 — P2.3 Canvas/Sheet integrity taraması

- Attachment taraması canonical asset referans toplayıcısını kullanarak
  `data-pisi-asset` ve `data-pisi-sheet-asset` hedeflerini de denetler.
- Canvas/Sheet dosyaları yalnız sahibi olan node sidecarında aranır; node
  yanındaki aynı adlı dosya veya hedefteki bir klasör eksik asset’i gizlemez.
- Eksik hedefler mevcut manuel attachment kurtarma uyarısıyla raporlanır;
  tekrarlanan referanslar tekilleştirilir, belge içeriği değiştirilmez.
- Regresyon testleri eksik/mevcut asset, eksik sidecar, yanlış konumdaki dosya
  ve normal src/href eklerinin taranmasını doğrular.

## 11-10-2026 — P1.4 history restore konum bütünlüğü

- History restore geçmişteki belge içeriğini geri getirirken güncel `pisi`
  metadata’sını korur; yalnız `updatedAt` yenilenir.
- Taşıma/yeniden adlandırma sonrası parentMap, başlık ve sidecar bilgileri
  eski snapshot değerlerine dönmez; kaldırılmış sistem rolleri yeniden oluşmaz.
- Haritaya ve harita dışına taşınan, yeniden adlandırılan notlar için testler
  içerik/property geri yüklemesini, güncel metadata’yı ve restore öncesi güvenlik
  snapshot’ını doğrular.

## 11-10-2026 — P1.3 tek canonical history üreticisi

- Portability içindeki sıkıştırılmamış `.json` history üretici/okuyucu/restore
  uygulamaları kaldırıldı. Mevcut public binding’ler doğrudan bounded gzip
  history servisine bağlandı; property, template ve task çağrıları da aynı
  saklama, indeks ve retention politikasını kullanır.
- Merkezi backup restore canonical snapshot servisini kullanır; geri
  getirilecek asset referansları snapshot/GC boyunca korunur.
- Gerçek property/template/backup servislerini çalıştıran entegrasyon testleri
  geçmiş görünürlüğünü, gzip formatını ve sonraki GC’de asset korunmasını doğrular.
- Eski `.json` verileri için migration/compatibility okuyucusu eklenmedi.

## 10-10-2026 — P2.2 release hazırlığı (uçtan uca doğrulama bekliyor)

- Mevcut `v0.11.0` beta yayını doğrulandı; eski tag ve asset’ler korunur.
- Yeni yayın çakışmasını önlemek için package/lockfile sürümü `0.11.1` oldu
  ve bu sürümün yayın notları eklendi.
- Açıklar kaydındaki hiç release olmadığı ifadesi düzeltildi.
- P2.2 ancak gerçek yeni tag yayını ve Partner Center submission sonucu
  doğrulandığında kapatılacaktır; hazırlık commit’i tamamlanma kanıtı değildir.

## 10-10-2026 — P2.1 Store zorunlu doğrulama kapısı

- Store workflow’una tag ve manuel tetiklemelerde koşulsuz çalışan audit,
  format ve kaynak doğrulama job’ı eklendi.
- Paketleme ve aynı job içindeki yayın adımları `needs: validate` ve başarılı
  validation sonucu şartına bağlandı; iki checkout aynı `github.sha` kullanır.
- Store kimlikleri yokken de validation çalışır; paketleme yine atlanır.
- Workflow regresyon testi tetiklemeleri, aynı commit doğrulamasını, zorunlu
  adımları ve paketleme/yayın bağımlılığını YAML üzerinden kontrol eder.

## 10-10-2026 — P1.2 Sheet entity round-trip düzeltmesi

- Sidecar JSON doğrulaması HTML attribute çözümlemesinden ayrıldı; ham JSON
  ve object girdilerindeki literal entity metinleri değiştirilmez.
- HTML attribute sınırında named/numeric entity çözümlemesi tek geçişte yapılır;
  çözülmüş ampersand üzerinden ikinci kez entity çözümlemesi uygulanmaz.
- Hydration sırasında `<` ve `>` attribute içinde escape edilir; tekrar
  kaydetmede tablo etiketi ayrıştırılması bozulmaz.
- Dört regresyon testi ham JSON/object girdilerini, iki tırnak türünü, üç
  ampersand kodlamasını ve üç save/reopen döngüsünde model/hash bütünlüğünü kapsar.

## 10-10-2026 — P1.1 History restore asset koruması

- `before-restore` snapshot’ı alınırken retention hedef history kaydını budasa
  bile geri getirilecek Canvas/Sheet sidecar referansları GC’den korunur.
- Koruma yalnız restore işlemine aittir; ilgisiz orphan asset temizliği devam
  eder ve geri yazımdan sonra dosyaları canlı node içeriği korur.
- Varsayılan 50 sürüm sınırı ve byte bütçesi için iki regresyon testi eklendi;
  hedef snapshot gerçekten silinirken PNG/JSON byte bütünlüğü ve yeniden
  hydrate edilen içerik doğrulanır.

## 10-10-2026 — P3.2 compatibility kalıntılarının temizlenmesi

- Kaldırılmış alt görev sisteminin etkisiz `getPisiSubtaskParentIdSecondRelease`
  ve `addPisiSubtaskSecondRelease` fonksiyonları, module API/export ve manifest
  kayıtlarıyla birlikte kaldırıldı.
- Yalnız bu etkisiz yolun kullandığı TR/EN hata çevirileri temizlendi.
- Font modülündeki kullanılmayan `ensurePisiEditorSystemFontOptions` ve
  `PISI_SYSTEM_FONT_OPTIONS` alias’ları kaldırıldı; mevcut extra-font API korundu.
- Mevcut regresyon kontrolleri kaldırılan compatibility yüzeylerini artık
  zorunlu tutmayacak biçimde güncellendi.

## 10-10-2026 — sprintf-js / electron-builder audit policy

- `GHSA-hp3w-g68c-fv3c` için upstream patched npm sürümü olmadığı doğrulandı.
- Risk yalnız `electron-builder@26.15.7` altındaki dev-tooling zincirinde;
  production/runtime dependency ağacında değildir.
- Genel `audit || true` veya `npm audit fix --force` downgrade yerine
  `scripts/audit-dependencies.js` ile fail-closed iki katmanlı audit eklendi.
- Runtime audit moderate+ seviyede sıfır bulgu ister.
- Full audit yalnız exact advisory + exact sekiz package + pinned lockfile node
  ve sürümler + `dev: true` koşulları aynı anda sağlanırsa geçici exception’ı
  kabul eder.
- Advisory/severity/package/node/version drift veya runtime’a sızma CI ve Release
  audit gate’ini tekrar kırar.
- Regresyon testleri exception’ın dar kapsamını ve CI/Release audit gate’lerinin
  bastırılmadığını doğrular.

## 06-10-2026 — P2.3 Windows packaging smoke

- `Cross-platform Packaging Smoke` workflow’una gerçek `windows-latest` job’ı
  eklendi.
- Signing auto-discovery kapalı smoke build’de NSIS x64/ARM64 ve Portable
  x64/ARM64 paketleri ayrı ayrı üretiliyor.
- Dört Windows EXE’nin varlığı, sıfırdan büyük boyutu ve PE `MZ` imzası
  doğrulanıyor.
- Smoke ilk koşuda Windows PowerShell/npm üzerinden kısa
  `-c.extraMetadata...` override biçiminin electron-builder tarafından config
  dosya yolu gibi yorumlandığını yakaladı. Windows smoke ve gerçek release
  workflow’u `--config.*` uzun biçimine geçirildi.
- Regresyon testi Windows/macOS/Linux job’larının tek parse edilebilir packaging
  workflow’unda kalmasını ve Windows x64/ARM64 NSIS + Portable sözleşmesini
  koruyor.
- GitHub Actions run `37459640076`: Windows, macOS ve Linux packaging smoke
  job’larının tamamı başarılı.

> Bu dosya tarihsel değişiklik günlüğüdür; eski tarihlerde yazılmış “ertelendi”,
> geçiş, uyumluluk veya eski veri biçimi notları aktif mimari sözleşme değildir.
> Güncel mimari için `pisi-definition.md`, `docs/single-source-of-truth.md`,
> `docs/domain-command-query.md`, `docs/storage-abstraction.md` ve ilgili
> domain belgeleri esas alınır.

## 04-10-2026 — P2.4 canonical mimari doküman temizliği

- Domain command/query belgesi tek `pisi:domain-query` / `pisi:domain-command`
  transportuna göre yeniden yazıldı; kaldırılmış compatibility IPC geçiş anlatımı
  çıkarıldı.
- Property schema belgesinden legacy alias/migration akışları kaldırıldı; eksik
  veya desteklenmeyen property state’inin otomatik dönüştürülmediği canonical-only
  kuralı netleştirildi.
- Storage belgesinden kaldırılmış task migration marker’ı ve “transitional
  compatibility architecture” anlatımı çıkarıldı; aktif ProjectStorage +
  project-fs bridge sınırı tanımlandı.
- Project Integrity ve Trash restore belgeleri current-contract audit/rebuild
  davranışına hizalandı; `map.edges` / persisted `connectionTypes` eski mimari
  beklentileri aktif dokümantasyondan çıkarıldı.
- README’de runtime state köprüsü canonical state’ten ayrıldı; stale Sheet,
  paketleme ve sabit test-sayısı bilgileri güncellendi.

## 03-10-2026 — P3.10 E2E kullanıcı senaryoları

- Electron E2E artık smoke/startup kontrollerine ek olarak gerçek kullanıcı
  akışını çalıştırıyor: node oluşturma, editörde yazma, kaydetme, sekmeyi
  kapatıp yeniden açınca içeriğin diskten geri gelmesi.
- Map oluşturma, standalone node'u tree drag/drop ile map altına taşıma, map
  node'unu sürükleyerek yerleşimi değiştirme ve map kapatılıp yeniden
  açıldığında hem üyeliğin hem koordinatların korunması doğrulanıyor.
- Senaryo ayrı `electron-user-workflow-e2e.mjs` dosyasında tutuluyor;
  mevcut ayrıntılı smoke E2E ile ardışık çalışıyor.

## 03-10-2026 — P3.7 CSS konsolidasyonu / CI düzeltmesi

- Önceki konsolidasyondaki 51 global CSS dosyasının içeriği ve yükleme sırası
  9 bundle içinde eksiksiz korunuyor; önceki commit ile karşılaştırıldı.
- CI'ın okuduğu kaldırılmış CSS dosya yolları güncel bundle yollarına taşındı.
- Modal kapatma stili sıralama testi artık aynı importu kendisiyle değil,
  bundle içindeki ilgili kaynak bölümlerinin sırasını karşılaştırıyor.
- To-do ve map seçimi negatif stil kontrolleri ilgili kaynak bölümüyle
  sınırlandı; diğer bileşenlerin geçerli kuralları yanlış hata üretmiyor.
- CSS giriş noktası, masaüstü paketleme kapsamı, yerel asset URL'leri ve iç içe
  import yasağı regresyon denetimine alındı.
- `npm run validate`: format, syntax, architecture, branding, i18n, checkJs,
  lint ve **643/643 test başarılı**.

## 29-07-2026-1

- `w1`, `w2` ve `w3` silindi.
- `pisi-error.md` ile hata takibi başlatıldı.

## 29-07-2026-2

- **[Kritik · kesin] Paint çizimleri yeniden açıldığında yüklenmiyor ve
  sonradan tamamen silinebiliyor** hatası düzeltildi.

## 29-07-2026-3

- **[Kritik · kesin] Map silme sırası toplu veri kaybına açık** hatası
  düzeltildi.
- **[Kritik · kesin] Node silme de yanlış sırada ve geri alınamıyor** hatası
  düzeltildi.
- Map ve node silmeleri transaction düzenine alındı; dosya, sidecar ve bağlantı
  metadata’sı birlikte hazırlanıyor, başarısızlıkta geri alınıyor ve başarıda
  sistem Çöp Kutusu’na taşınıyor.

## 29-07-2026-4

`pisi-error.md` içindeki kalan bulgular veri kaybı, güvenlik, eşzamanlı kayıt,
map bağlantıları, diary/calendar, tags/missions, performans, erişilebilirlik,
paketleme ve dokümantasyon başlıklarında yeniden denetlendi.

### Veri ve dosya güvenliği

- **4:** Renderer IPC dosya yolları aktif projenin gerçek köküyle
  sınırlandırıldı. Dosya türü, varlık türü ve symlink/junction kaçışı her
  işlemde doğrulanıyor.
- **5, 35, 36:** Map/node kimlikleri katı desenle doğrulanıyor,
  `crypto.randomUUID()` ile üretiliyor ve aynı map içindeki duplicate node
  kimliği açılışı durduran açık bir hataya dönüşüyor.
- **6, 7, 19, 20:** Kapanış, proje değişimi, sekme değişimi ve sekme kapatma
  öncesinde modal, center editor, map layout ve kamera kayıt kuyrukları
  boşaltılıyor. Başarısız kayıt sekmeyi/pencereyi kapatmıyor. Center ve modal
  kayıtları seri kuyruk ve revision kontrolü kullanıyor.
- **8, 9:** Bozuk veya boş `.node/.map` dosyası yeni boş içerikle ezilmiyor.
  Dosya listesi sağlam öğeleri göstermeye devam ediyor; bozuk dosya için
  kurtarma yedeği oluşturulabiliyor.
- **17:** JSON yazımları hedefle aynı klasörde geçici dosya, `fsync`, önceki
  sürüm yedeği ve atomik rename kullanıyor.
- **18, 26, 27:** Rename, move, tree reparent ve map/node bağlantı metadata
  güncellemeleri geri alma veya çoklu-belge transaction akışına alındı.
- **21–24:** Map/klasör rename ve move sonrasında bütün descendant sekme,
  aktif map node, center editor ve modal yolları güncelleniyor. Silinen
  map/node ile ilişkili ölü sekmeler ve editörler kapatılıyor.
- **25:** Map silme onayı, map ile birlikte Çöp Kutusu’na taşınacak child node
  sayısını açıkça gösteriyor.
- **37–39:** Dış dosya değişiklikleri map açıkken de işleniyor. Global süreli
  bastırma yerine yalnızca PISI’nin gerçekten yazdığı yollar kısa süreli
  filtreleniyor. Alt klasörler Windows, Linux ve macOS’ta ayrı watcher’larla
  izleniyor.
- **71–73:** Yol karşılaştırması yalnızca Windows’ta küçük harfe çevriliyor;
  Windows reserved dosya adları temizleniyor; yalnızca gerçek PISI sidecar ve
  marker/metadata taşıyan diary klasörleri gizleniyor. Aynı adlı normal
  kullanıcı klasörüne marker eklemek yerine işlem güvenli biçimde duruyor.
- **77, 78:** Explorer listelemesi metadata’yı salt-okunur inceliyor; yalnızca
  okuma sırasında sidecar veya dosya oluşturmuyor ve bellekte sahte
  `updatedAt` üretmiyor.
- **79, 80:** `process.chdir()` kaldırıldı. Tek uygulama örneği kilidine ek
  olarak PID, instance kimliği ve eski kilit kurtarması olan proje kilidi
  eklendi; kapanışta kilit temizleniyor.

### Formül, Paint ve editör

- **10:** `Function`/`eval` kullanımı kaldırıldı; CSP gevşetilmeden çalışan
  güvenli aritmetik ayrıştırıcı eklendi.
- **11, 16:** Formül aralıkları gerçek tablo ve 2.080 hücre sınırıyla
  sınırlandı. Tablo büyütme 80 satır ve 26 sütunda duruyor.
- **12, 13:** Excel’in geçici event-binding niteliği kayda girmiyor; yeniden
  açılan tablolar tekrar bağlanıyor. Düz metin girilen hücrede eski formül
  metadata’sı siliniyor.
- **14, 15:** `COUNT` ve `AVG` boş/sayısal olmayan hücreleri doğru ele alıyor;
  aralık içindeki döngü ve hesap hataları sessizce yutulmuyor.
- **75:** Paint PNG’si artık kalıcı HTML’de iki kez tutulmuyor;
  `data-image-loaded` ve diğer geçici bağlama nitelikleri kayıttan temizleniyor.
- **76:** Büyük `ImageData` snapshot yalnızca çizgi, dikdörtgen ve elips önizleme
  araçlarında alınıyor; kalem ve silgi her pointer-down’da tüm tuvali
  kopyalamıyor.
- **83:** Editör HTML temizleyicisi etiket, nitelik, CSS özelliği ve URL
  protokolü allowlist’i kullanıyor. Diary’ye giden görev HTML’i ana süreçte
  ikinci kez güvenlik temizliğinden geçiyor.
- **85:** CSP ile çelişen inline başlangıç stili kaldırıldı ve `hidden`
  niteliğine taşındı.
- **93, 94, 97:** Modal kapatma, center/modal başlık ve center save kontrolleri
  HTML’e geri getirildi; iki editörde spellcheck açıldı.

### Map ve bağlantılar

- **28–31:** Self-loop, bozuk ID, type/role çelişkisi, eksik node referansı,
  semantic duplicate, ikinci parent ve hiyerarşi döngüsü normalize ediliyor.
  Aynı iki node arasında farklı ilişki türleri birlikte korunuyor. İkinci
  parent ancak kullanıcı onayıyla stream’e çevriliyor.
- **29:** Eski dosyada döngü bulunsa bile tree root fallback’i node’ları görünür
  tutuyor.
- **32–34:** Kamera, zoom, node konumu ve boyutu sonlu/güvenli aralıklara
  sıkıştırılıyor; silinmiş node layout kayıtları temizleniyor ve ilk yerleşim
  sıralı/deterministik üretiliyor.
- **62, 64:** Node drag/resize sırasında geçici global listener kullanılıyor ve
  işlem bitince kaldırılıyor; resize farkı map zoom oranına bölünüyor.
- **63:** Edge SVG öğeleri mümkün olduğunda yeniden kullanılıyor ve yoğun
  çizimler `requestAnimationFrame` ile birleştiriliyor.
- **65:** Map node metin önizlemesi 600 karakterle sınırlı.
- **66:** Map verisi ve zorunlu DOM öğeleri başarıyla yüklenmeden aktif sekme,
  aktif map veya board değiştirilmiyor.
- **67, 68:** Kamera autosave map yolu ve snapshot’ını zamanlanırken yakalıyor;
  collapse edilen hub portları map JSON’una kaydedilip yeniden açılışta
  uygulanıyor.
- **69, 70:** Proje ağacı yenilemesi gerçek render tamamlanana kadar await
  edilebilen seri/debounce kuyruğu kullanıyor; basename hem `/` hem `\\`
  ayırıcısını destekliyor.

### Diary, Calendar, Tags ve Missions

- **40–43:** Calendar tarih istekleri proje anahtarı ve request kimliği
  taşıyor; eski proje yanıtları yok sayılıyor. Diary imzası proje bazlı
  tutuluyor, yalnızca başarılı eşitlemeden sonra kaydediliyor ve eşitleme
  sırasında gelen son istek kuyruğa alınıyor.
- **44:** Eksik/başarısız proje taraması diary ile eşitlenmiyor. Ana süreç
  yalnızca `complete: true` zarfını ve bütünü geçerli görev listesini kabul
  ediyor; tek bir geçersiz girdi bile herhangi bir diary yazımından önce
  işlemi durduruyor. Çoklu diary yazımı transaction içinde.
- **45–48:** Managed alan çıkarılırken manuel içerik ve boşluklar korunuyor.
  Diary başlığı `DD-MM-YYYY`, dosya adı `YYYY-MM-DD` kalıyor; `parentMap` her
  onarımda `diary` yapılıyor. Boş görev listesi yeni `diary/` klasörü
  oluşturmuyor.
- **49–51:** Takvim state’i proje bazlı localStorage anahtarında tutuluyor;
  float görünüm gerçek boyutuyla ekran içine sıkıştırılıyor ve resize’da
  yeniden konumlanıyor. Dock alanı küçük pencerelerde esneyebiliyor.
- **52:** Tags/Missions tam proje taraması yazma başına 250 ms yerine 1 saniyelik
  birleştirilmiş yenileme kullanıyor.
- **53–56:** Standalone center node etiket indeksine katılıyor; diary managed
  kopyaları tekrar sayılmıyor; eski bloklara verilen kimlikler node’a
  kaydediliyor; sonuç vurgusu gerçekten CSS sınıfını ekleyip kaldırıyor.
- **57–60:** Tamamlanma durumu todo etiketi başına `data-pisi-done-for` ile
  tutuluyor. Başarısız kayıtta editor DOM’u geri alınıyor. Tamamlanan görevler
  gösterilip yeniden açılabiliyor. Todo tarihi iki veya dört basamaklı yıl
  kabul ediyor.
- **61:** Proje değişiminde kullanıcı etiket öneri önbelleği temizleniyor.

### Electron, arayüz ve bakım

- **81, 82, 84:** Renderer sandbox açıldı; production DevTools otomatik açılışı
  kaldırıldı; popup, navigation ve permission istekleri varsayılan olarak
  engelleniyor.
- **86–88:** `project:delete-path` main handler’ı eklendi; duplicate preload API
  anahtarı kaldırıldı; event abonelikleri unsubscribe fonksiyonu döndürüyor.
- **89–91:** Aynı scope’taki yinelenen fonksiyon bildirimleri kaldırıldı ve daha
  kapsamlı tree yenileme davranışı korundu. ESLint parsing/doğruluk kontrolü
  artık CI’da çalışıyor.
- **95, 96:** Tree satırları, map node’ları ve portlar klavye semantiği aldı;
  port bağlantısı klavyeyle kurulabiliyor. Custom confirm gerçek dialog,
  focus trap, doğru Enter/Escape davranışı ve önceki odağa dönüş kullanıyor.
- **99:** Sağ panel tablarının yatay scroll’unu iptal eden çelişkili
  `overflow:hidden` override’ı kaldırıldı.
- **102, 103, 106:** Electron `43.2.0`, electron-builder `26.15.7` ve ESLint
  `10.8.0` sürümlerine taşındı. Kullanılmayan dört production paketi
  kaldırıldı; runtime/build app ID `com.mumin.pisi` olarak birleştirildi.
- **104:** `check:syntax`, ESLint, Node test runner ve birleşik `validate`
  komutları eklendi. GitHub Actions her `main` push ve pull request’te
  `npm ci --ignore-scripts` ardından doğrulama çalıştırıyor. Formül, edge,
  layout/kamera, diary sanitizer, Paint kalıcılığı, Electron sınırları, PISI
  kimliği, normal diary klasörü koruması ve proje yolu için 16 otomatik test
  vardı; watcher/CSP/Paint/tree regresyonlarıyla toplam sayı 18’e çıktı.
- **105:** Windows NSIS ve portable hedefleri x64 yanında ARM64 üretiyor;
  artifact adı ürün, sürüm, işletim sistemi ve mimariyi içeriyor.
- **111–115:** README ve `pisi-definition.md` gerçek uygulama/dosya yapısına
  göre yenilendi; ISC `LICENSE` eklendi; `.gitignore` test, log, işletim
  sistemi, editör ve build cache çıktılarını kapsayacak biçimde genişletildi.

### Bilinçli olarak ertelenenler

- **16:** Satır/sütun silme, hücre biçimlendirme, formül referanslarını yapısal
  değişimde yeniden yazma ve çoklu hücre seçimi yeni özellik kapsamındadır;
  mevcut tablo özelliği değiştirilmeden bırakıldı.
- **74:** Paint/Excel kaynaklarını node JSON’undan sidecar dosyalarına taşıma,
  mevcut belgeler için migration ve geri uyumluluk tasarımı gerektiriyor.
  Mevcut Paint ve Excel özelliği korunarak ertelendi.
- **92:** Listelenen kullanılmayan yardımcı fonksiyonlar, özellik kaybı riski
  oluşturmamak için bu toplu düzeltmede silinmedi.
- **101:** Ana domain dosyalarını daha küçük modüllere bölme ayrı, geniş
  kapsamlı refactor olarak bırakıldı.

### Sonradan tamamlanan kalite / release maddeleri

- **92 / P3.9:** Temmuz auditinde listelenen eski sekiz kullanılmayan helper
  (`getConnectionRoleFromPort`, `getEdgeVisualTypeFromRoles`,
  `getNodeDocByIdInMap`, `getDirectTreeRow`,
  `updateTreeAfterSavedConnection`, `updateMapBoxAfterRename`,
  `getEditableBaseName`, `getBaseName`) sonraki modülerleştirmelerde zaten
  ortadan kalkmıştı. Güncel repo `no-unused-vars` ile yeniden tarandı; kalan
  ölü helper, import, local değişken ve kullanılmayan parametre artıkları
  temizlendi. `no-unused-vars` artık main ve renderer production kaynaklarında
  kalıcı ESLint kuralı olduğundan aynı bakım borcunun yeniden birikmesi CI
  tarafından engelleniyor.

- **98 / P3.7:** Global CSS konsolidasyonu tamamlandı. `style.css` 51 ayrı
  global import yerine 9 semantik bundle yüklüyor; eski tek-fix numbered CSS
  parçaları bundle'lara kaynak sırası korunarak taşındı. Renderer altındaki
  modül-sahipli lazy CSS dosyaları bilinçli olarak ayrı bırakıldı ve yeni
  `css-consolidation` testi global stil mimarisinin yeniden parçalanmasını
  engelliyor.
- **100 / P3.6:** Renderer ve Electron ana süreç domainleri ES module’a geçirildi.
  Uygulama `main.mjs` ile başlıyor; `main/package.json` `type: module` sınırını
  tanımlıyor ve mimari kontrolü ana süreçte `require` / `module.exports`
  kalmasını engelliyor. `sandbox: true` kullanılan `preload.js` ise Electron’ın
  sandbox preload modeli gereği bilinçli CommonJS uyumluluk sınırı olarak
  bırakıldı.
- **102:** Güncel CI’da `npm audit` **0 vulnerability** raporluyor; önceki
  paketleme zinciri güvenlik bulgusu notu artık güncel değildir.
- **104:** `checkJs: true` tabanlı TypeScript denetimi ve repository-wide
  Prettier dönüşümü tamamlandı. `npm run validate` format kontrolünü de içeriyor
  ve CI `npm run format:check` adımını zorunlu çalıştırıyor.
- **105:** macOS/Linux çok mimarili paket hedefleri, Microsoft Store için
  çok mimarili MSIX hattı ve Store-aware/direct auto-update altyapısı eklendi.
  Gerçek Windows/Apple signing kimlikleri, notarization ve production update
  feed/Store publishing ayarları dağıtım ortamında sağlanacak operasyonel
  girdiler olarak kalıyor.

**Özellik kaldırma durumu:** Uygulama özelliği kaldırılmadı. Kaldırılan
`@panzoom/panzoom`, `lunar-javascript`, `moment` ve `moment-hijri` paketleri
kaynak kodun hiçbir yerinde kullanılmıyordu; map, takvim, Paint, Excel, Tags,
Missions, diary ve sağ panel özellikleri korunuyor.

## 29-07-2026-5

- CSP’de yalnızca dinamik stil nitelikleri için `style-src-attr
'unsafe-inline'` açıldı. Harici stiller hâlâ yalnızca uygulama kaynağından
  yükleniyor; script tarafında `unsafe-inline` ve `unsafe-eval` açılmadı.
  Böylece özelleştirme renkleri, tree girintileri, map konumları ve güvenlik
  temizleyicisinden geçen zengin metin stilleri konsol ihlali üretmeden
  çalışıyor.
- Sol Explorer ağacı yenilenirken eski DOM artık baştan boşaltılıp düğümler
  tek tek ekranda gösterilmiyor. Yeni ağaç, genişletilmiş dallarıyla birlikte
  bağlantısız bir DOM parçasında hazırlanıp tek işlemde değiştiriliyor; mevcut
  scroll konumu korunuyor.
- PISI’nin kendi atomik dosya kayıtları watcher tarafında dosya
  boyutu/zaman imzasıyla takip ediliyor. Gecikmiş veya yinelenen Windows
  filesystem olayları altı saniyelik güvenli pencere içinde ayırt ediliyor;
  aynı dosya gerçekten başka bir program tarafından değiştirilirse imza
  farklı olduğu için dış değişiklik uyarısı yine gösteriliyor.
- Paint tuvalinin beyaz zemini yalnızca CSS görünümü olmaktan çıkarılıp gerçek
  canvas/PNG verisine işlendi. Yeni, temizlenen ve eski şeffaf Paint
  tuvallerinin zemini center editor ile modalda aynı biçimde beyaz kalıyor;
  silgi beyaza çizerek şeffaf/gri alan üretmiyor.
- Watcher imzası, CSP sınırı, Paint zemini ve atomik tree render davranışı için
  regresyon kontrolleri eklendi.

**Özellik kaldırma durumu:** Bu düzeltmede hiçbir uygulama özelliği veya
biçimlendirme seçeneği kaldırılmadı.

## 30-09-2026 — Sheet Phase 2

- Sheet güvenlik sınırı 80 × 26'dan **300 × 80** hücre ızgarasına çıkarıldı;
  çok harfli sütun adları (AA, AB, ...) destekleniyor.
- Satır ve sütun silme seçili dikdörtgen aralığa göre çalışıyor; tabloda en az
  bir satır ve sütun korunuyor.
- Hücreler fareyle sürükleme, Shift+tıklama, Shift+ok, satır/sütun başlıkları
  ve sol üst köşe üzerinden gerçek dikdörtgen aralık olarak seçilebiliyor.
- Seçili aralığa toplu bold/italic/underline/strike, font, boyut, yatay/dikey
  hizalama, wrap, yazı/dolgu rengi ve kenarlık işlemleri uygulanabiliyor.
- Table popover aktif Sheet için satır/sütun ve format araçlarını gösteriyor;
  ayrıca 300 × 80 sınırına kadar özel boyutlu yeni tablo oluşturabiliyor.
- Yapısal satır/sütun ekleme ve silmede formül referansları yeniden yazılıyor.
  Aralıklar kısmi silmede daralıyor, yalnız tamamen silinen aralıklar
  `#REF!` oluyor; quoted stringler ve `LOG10` gibi fonksiyon adları
  referans sanılmıyor.
- `$A$1`, `A$1`, `$A1` biçimindeki absolute referanslar formül
  ayrıştırıcısında destekleniyor.
- Sheet Phase 2 regresyonları dahil 2 Ekim 2026 tarihli güncel doğrulama
  **638/638 test**, aktif `checkJs` typecheck, repository-wide format-check ve
  Electron E2E ile yeşildir. Güncel `npm audit` sonucu **0 vulnerability**’dir.
