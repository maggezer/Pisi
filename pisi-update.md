# PISI Güncelleme Takip Dosyası

Bu dosya içinde bulunulan ayın girişlerini tutar. Ay değişince geçen ayın girişleri `docs/changelog/YYYY-MM.md` dosyasına taşınır.
Önceki aylar: [Kasım 2026](docs/changelog/2026-11.md), [Ekim 2026](docs/changelog/2026-10.md), [Eylül 2026](docs/changelog/2026-09.md), [Temmuz 2026](docs/changelog/2026-07.md).

## 26-12-2026 — Electron E2E: sütun menüsü testi kaydırmayı bekler

- **Düzeltme (yalnız test):** `scripts/electron-appearance-rare-e2e.mjs` Sheet bloğunu görünür yere kaydırıp sütun başlığına aynı anda tıklıyordu.
  Kaydırma açık sütun menüsünü kapatır (uygulamanın kuralı), bu yüzden kediler küçülüp alttaki boşluk azalınca test iki platformda da
  düştü. Test artık kaydırma bitince tıklar. Uygulama kodu değişmedi.

## 26-12-2026 — Misket ve Van yarı boyda (masaüstü ve telefon)

- **Değişiklik (kullanıcı isteği):** Kediler büyük duruyordu, artık yarı boydadır. Görseller aynıdır (84×76 kare); yalnız 2 kat büyütme kalktı,
  bu yüzden hiçbir ayrıntı kaybolmaz. Hızları ve depar mesafeleri de boylarıyla orantılı küçüldü.
- **Yer:** Kaydırılan yüzeylerin altındaki boşluk da yarıya indi. Telefon yatayken boyları değişmedi (orada zaten bu boydaydılar).

## 26-12-2026 — Pisi köşeden çıktı: Misket ve Van gün cetvelinin üstünde geziyor (masaüstü ve telefon)

- **Yeni (kullanıcı isteği):** Sağ alttaki çeyrek daire ve içindeki yer tutucu kedi kalktı. Yerine iki piksel kedi geldi, Misket ve Van. Seçilen
  kedi gün cetvelinin üst çizgisinde yaşıyor: oturur, göz kırpar, bakınır, yürür, yalanır, gerinir, esner, yumakla oynar, seyrek olarak koşar,
  zıplar ya da depar atıp kayarak durur. 5 dakika işlem yoksa esneyip uyur. Dokununca ve görev tamamlanınca sevinir.
- **Sürükleme:** Fareyle ya da parmakla tutulup havada taşınabilir. Ensesinden tutulmuş gibi sarkar, hızlı çekilince savrulur, bırakılınca
  çizgiye düşer. Çizginin altında bırakılırsa zıplayıp çıkar.
- **Rahatsız etmez:** Yazarken yerinden kalkmaz ve üstüne tıklamak editörün imlecini kaybettirmez. Yalnız kendi gövdesi tıklama alır, harita
  kontrolleri onun üstünde kalır. Kaydırılan yüzeylerin altına onu aşacak boşluk eklendi. Pencere arkadayken durur, hareket azaltmada tek
  karede oturur.
- **Yer:** Köşeye ayrılan boşluk cetvele ve sağ panele döndü; günler 1440 px'te de tam ortada. Pisi'nin en küçük pencere sınırı kalktı.
  Telefonda altın çizgi cetvelin en üstüne geçti, böylece Pisi ay adını ve günleri örtmüyor.
- **Tercih:** "Pisi'yi göster" yerine "Pisi": Misket, Van ya da Kapalı. Varsayılan Misket. Daha önce kapatanda kapalı kalır.
- **Veri:** Proje dosyalarına dokunulmaz; seçim cihaz ayarıdır (`pisi.pet.v1`, `pisi.mobile.pet`).
- **Kod:** Hareket, sürükleme ve çalıştırma kuralları iki platformda ortak: `shared/pet-model.mjs`, `pet-drag.mjs`, `pet-runner.mjs`. Görselleri
  `docs/design/tezhip/pet/draw-pisi-pet.py` üretir.
- **Test:**
    - `tests/shared-pet-model.test.mjs`: sözleşme ve kopyaların aynılığı, hareketlerin sıklığı ve çizgide kalması, deparın yavaşlaması, uyku,
      yazarken oturma, sürükleme ve düşme, görünmezken hiçbir şeyin çalışmaması. `tests/pet-core.test.mjs` masaüstünün kuralları.
    - `scripts/electron-pet-e2e.mjs` gerçek uygulamada fareyle sürükler, bırakır, yazar, kedi değiştirir ve kapatır.
      `scripts/electron-day-ruler-e2e.mjs` günlerin 1440 px'te de tam ortada olduğunu denetler.
    - `mobile/tests/pet.test.mjs`, `mobile/e2e/pisi.spec.mjs` (parmakla sürükleme dahil) ve `mobile/e2e/sweep.spec.mjs`.

## 25-12-2026 — Masaüstü: gün cetveli ortada, açılıştaki orta alan Tezhip kâğıdında

- **Gün cetveli ortada (kullanıcı isteği):** İki hafta cetvelin solunda başlıyordu; sağda boş bir alan kalıyor, cetvel sola yatık
  görünüyordu. Cetvel artık üç sütun: solda ay, ortada önceki hafta, 14 gün ve sonraki hafta, sağda "Bugün", "Takvimi aç" ve
  "Günlükler". Yan sütunlar eşit genişlikte, böylece günler pencerenin ortasında duruyor. Pisi'nin köşesinin payı sağ sütunda; günler
  yalnız bağlantılarla köşe daha çok yer istediğinde, gerektiği kadar sola kayıyor (1440 px'te 26 px). Dar pencerede eskisi gibi yalnız
  günler kırpılır; ay ve bağlantılar kesilmez, hiçbir şey köşenin altına girmez.
- **Hata:** Açılışta, dosya açık değilken (ve bir harita çizilmeden önce) orta alanın zemini gündüz düz beyaz, gece Tezhip'ten önceki
  nötr koyu griydi (`#1e1e1e`). Haritanın kendisi Tezhip kâğıdındaydı, arkasındaki `#workspace` değildi.
- **Düzeltme:** `#workspace` haritanın Tezhip kâğıdını ve nokta ızgarasını kullanır (`--pisi-theme-bg`, `--pisi-theme-grid`; gündüz
  `#f6f2e9`, gece `#16130f`). Yalnız bunu taşıyan `--pisi-tone-workspace-background` değişkenleri kalktı.
- **Veri:** Proje dosyalarına ve tercihlere dokunulmaz.
- **Test:**
    - `scripts/electron-day-ruler-e2e.mjs` cetveli 1760, 1440 ve 1100 px'te ölçer: 1760'ta günler tam ortada, 1440'ta ortada ya da en çok
      40 px solda; ay, oklar ve bağlantılar üst üste binmez ve köşenin solunda biter. Eski düzende 1760 px'te günler ortadan 303 px soldaydı
      ve test düşüyordu.
    - `scripts/e2e-appearance-map.mjs` (görünüm E2E'si) iki temada `#workspace` zemininin haritanınkiyle aynı kâğıt ve ızgara olduğunu
      denetler. Eski kodda gündüz `rgb(255, 255, 255)` ile düşüyordu.
    - `scripts/electron-pet-corner-e2e.mjs` cetvelin denetimlerini sütun kapları yerine düğmelerden ve ay adından ölçer.

## 21-12-2026 — Eşleştirme penceresinde Onayla/Reddet telefon bağlanınca görünür

- **Hata:** Ayarlar → Senkron → **Cihaz eşleştir** penceresinde "Onayla" ve "Reddet" düğmeleri, hiçbir cihaz bağlanmadan,
  QR ve kodun hemen altında görünüyordu. Cihaz adını, doğrulama numarasını ve bu düğmeleri tutan bölüm `hidden` ile
  gizleniyordu, ama `.pisi-sync-claim { display: flex }` bu özniteliği eziyordu (0.82.0'da da var).
- **Düzeltme:** `renderer/sync/pisi-sync.css`'e `.pisi-sync-claim[hidden] { display: none; }` eklendi. Bölüm yalnız bir cihaz
  eşleştirmeyi istediğinde görünür. Davranış ve veri değişmedi.
- **Test:** `scripts/electron-sync-client-e2e.mjs` pencere açıldıktan sonra, telefon bağlanmadan önce iki düğmenin ekranda
  olmadığını denetler. Düzeltme olmadan bu denetim düşüyordu.

## 17-12-2026 — Masaüstündeki panel takvimi kalktı; "Bugünün günlüğü" komutu

- **Karar (kullanıcı):** Sol ya da sağ panele yerleşen küçük ay takvimi kaldırıldı. İşini alttaki gün cetveli, Günlükler
  sayfası ve görev alanının takvim görünümü (cetvelde "Takvimi aç") yapıyor. Telefondaki Takvim sekmesi ve görev alanının
  takvimi kalır.
- **Kalan parça:** Takvim yalnız bir görünüm değildi. Günlüğü açan `openPisiDiaryForDate` ve projenin günlük günleri listesi
  de ondaydı. Gün cetveli "günlük var" işaretini takvimin durumundan okuyor, takvimin çizimini izleyerek yeniliyordu. Bu
  ikisi yeni `renderer/calendar/pisi-diary-days.mjs`'e geçti. Liste değişince `pisi:diary-dates-changed` olayı gider ve
  cetvel işaretlerini yerinde günceller.
- **Yeni komut:** Tercihler'de gün cetveli kapatılınca bugünün günlüğüne tek tıkla giden yol kalmıyordu. Komut paletinde
  "Bugünün günlüğü" (`diary.today`) bugünün günlüğünü açar, yoksa oluşturur.
- **Kalkanlar:**
    - `renderer/calendar/pisi-calendar-{ui,state,diary,runtime}.mjs` ve panellerdeki yerleştirme alanları.
    - `styles/50-productivity.css`, `59-platform.css` ve `90-themes.css`'teki takvim kuralları ve değişkenleri.
    - Yalnız takvimin kullandığı metinler.
    - Sağ panelin içeriği artık panelin altına kadar uzanır.
- **Veri:** Proje dosyalarına dokunulmaz. Cihazda kalan eski takvim ayarları (`pisiCalendarState:*`, ay ve yerleşim)
  açılışta silinir.
- **Test:**
    - Takvimin regex ve sınıf testleri silindi. Gün özetinin kural testi `tests/shared-task-diary.test.mjs`'e taşındı.
    - `tests/mobile-desktop-compat.test.mjs` telefonun noktalarını doğrudan ortak gün özetiyle karşılaştırır.
    - E2E'ler takvim yerine gün cetvelinin işaretlerini denetler: `tasks-surfaces`, `tasks-service`, `project-merge`.
      `appearance` ve `pet-corner` güncellendi.
    - `scripts/electron-diary-feed-e2e.mjs` şunları da denetler: panel takvimi ve yerleştirme alanı yok, sağ panelin içeriği
      alta kadar uzanıyor, "Bugünün günlüğü" günlüğü açıyor ve cetvel işaretini yerinde koyuyor, eski ayarlar yeniden
      açılışta silinmiş.
- **Belgeler:** `docs/task-qa.md` §9 ve `docs/sync-qa.md` adımları gün cetveline çevrildi. `CLAUDE.md`,
  `pisi-definition.md`, `docs/design-plan.md` ve `docs/single-source-of-truth.md` güncellendi.

## 17-12-2026 — Günlükler: bütün günlükler tek uzun sayfada (masaüstü ve telefon)

- **İstek:** Günlükler, görev bölümü olmadan, sırayla tek bir uzun not gibi okunabilsin.
- **Karar (kullanıcı):** Sayfa salt okunurdur. Yazmak için günün tarihine tıklanır, gün normal editörde açılır. Sıra
  yeniden eskiyedir. İş hem masaüstünde hem telefonda yapıldı. Telefon tarafı mobil iştir (`docs/mobile-plan.md`).
- **Ortak kural:** `shared/diary-feed.mjs`.
    - `getPisiDiaryFeedHtml` günlükten görev bölümünü, v2 görev bloklarını ve eski yönetilen bölümü çıkarır. Geri kalan
      baytlar aynen kalır.
    - `isPisiDiaryFeedHtmlEmpty` yalnız görev taşıyan günü boş sayar. Yazı, görsel, tablo ya da çizim olan gün boş değildir.
    - `getPisiDiaryFeedPage` günleri yeniden eskiye 20'lik sayfalara böler (`before`, `next`).
    - Hiçbir dosya yazılmaz. Okunamayan günlük "Bu günlük okunamadı." olarak gösterilir.
- **Masaüstü:**
    - Yeni sorgu `diary.feed.v1` (`main/functions/diary-feed-domain.js`).
    - Görünüm ortadaki çalışma alanında açılır: `renderer/calendar/pisi-diary-feed.mjs`, tembel CSS `pisi-diary-feed.css`.
      Kendi sekmesi vardır ("Günlükler") ve görev çalışma alanı gibi başka bir belgeye geçince kapanır.
    - Açmanın yolları: gün cetvelindeki ve takvimin altındaki "Günlükler" düğmesi, komut paletinde "Günlükleri aç"
      (`diary.feed`).
    - Sheet, Canvas, dosya ve Rollup blokları burada çizilmez. Yerlerinde "günü açınca görünür" kartı durur, karta tıklayınca
      gün açılır. Görseller ve bağlantılar görünür. Aşağı kaydırınca eski günler yüklenir.
- **Telefon:** menüde yeni "Günlükler" (alt ekran `diaries`, `mobile/src/screens/diaries/`, ikon Lucide `book-open`).
    - Günler salt okunur not editörüyle çizilir. Tarihe dokununca Pisi sekmesi o günle açılır.
    - Veri `DiaryRepo.readFeed` ile okunur. Senkronla gelen günlük değişikliği sayfayı yeniler.
    - Bilinen sınır: telefona henüz inmemiş görsel burada "eksik" görünür. Günü açınca iner.
- **Test:**
    - `tests/shared-diary-feed.test.mjs` ve `tests/diary-feed-service.test.mjs`: hiçbir dosya yazılmaz, okunamayan gün,
      sayfalama.
    - Yeni E2E `scripts/electron-diary-feed-e2e.mjs` (E2E paketinde): 24 günlük, görev bölümü yok, Sheet kartı, kaydırınca
      yükleme, tarihle açma, üç açma yolu, görev alanının kapatması, Integrity temiz.
    - `scripts/electron-tezhip-panels-e2e.mjs` yüzeylerine "diary feed" eklendi.
    - Mobil: `mobile/tests/diaries-screen.test.mjs`, `mobile/e2e/diaries.spec.mjs` (ekran görüntüsü `56-diaries`), genel
      tarama (`sweep.spec.mjs`).

## 16-12-2026 — CI: semver güvenlik uyarısı (audit)

- **Sorun:** `main`'de `audit` işi düştü: `semver` 7.0.0–7.8.5 için yeni bir orta düzey uyarı çıktı (GHSA-rfgr-cjwv-66j6,
  aralık ayrıştırmasında ReDoS). Yalnız geliştirme ağacındaki `electron-builder` → `app-builder-lib` zinciri etkileniyordu
  (`app-builder-lib` `semver` `~7.7.3` ister, en yeni sürümü de öyle); uygulamanın çalışma bağımlılıkları temizdi.
- **Düzeltme:** `package.json` `overrides`'a aralıkla sınırlı `"semver@>=7.0.0 <7.8.6": "^7.8.6"` eklendi. Yalnız açıklı
  `semver@7.7.4` kalkar, `app-builder-lib` ortak 7.8.6'yı kullanır; `semver` 5 ve 6 kullanan paketlere dokunulmaz.
- **Test:** `npm ci --ignore-scripts` (npm 11) sonrası `npm run audit` iki denetimde de temiz, `npm run validate` geçti.

## 15-12-2026 — Seçili paragrafın satırları arasında çizgi kalmaz

- **Sorun:** Editörde çok satırlı bir paragraf (ya da bütün bir blok) seçilince bazı satırların arasında ince bir çizgi
  kalıyordu. Örneğin "Ancak …" ile başlayan satır ile üstündeki satır arasında.
- **Neden:** Seçim her satırı satır kutusunun yüksekliğinde boyar. Paragrafın satır yüksekliği yazı boyunun 1,55 katıdır,
  15px yazıda 23,25px. Bir satır sınırı iki ekran pikselinin arasına düşünce o piksel sırası ya boyanmadan kalıyor (açık çizgi)
  ya da iki kez boyanıyordu (koyu çizgi). Ekran ölçeği (%125, %150) ve yakınlaştırma da bunu etkiler: 23px × 1,25 = 28,75
  ekran pikseli yine kesirlidir.
- **Düzeltme:** Paragraf, madde, numaralı madde ve alıntı bloklarının satır yüksekliği ekranın gerçek pikseline yuvarlanır.
  Örneğin %100'de 23px, %125'te 23,2px (29 ekran pikseli). Satır aralığı gözle görülmeyecek kadar değişir. Ekran ölçeğini yeni
  `renderer/editor/pisi-editor-pixel-ratio.mjs` `--pisi-dpr` olarak verir; yakınlaştırma ya da pencere başka ekrana geçince
  güncellenir. Araç çubuğundan ya da yapıştırmayla kendi yazı boyu verilmiş metin kendi 1,55 satırını korur. Kural
  `styles/40-editor.css`'tedir.
- **Test:** yeni `scripts/electron-editor-selection-lines-e2e.mjs` (E2E paketinde).
    - Uygulamayı gerçek %100, %125 ve %150 ekran ölçeğiyle açar (`--force-device-scale-factor`) ve çok satırlı bir paragrafı
      seçer. DevTools'un ölçek taklidi farklı çizdiği için gerçek ölçek kullanılır.
    - Satır sınırlarındaki piksel sıralarında seçim renginden farklı bir sıra kalmadığını denetler. Yalnız sınırlar ölçülür:
      Windows'ta seçili beyaz yazı satırın içindeki bir piksel sırasında maviden çok yer kaplar ve çizgi sanılıyordu.
    - Eski kodda %100'de açık bir çizgi, satırı yalnız tam CSS pikseline yuvarlayan ara çözümde %125'te iki koyu çizgi
      yakalıyor; düzeltmeyle geçiyor.
    - E2E düzeneğinin `launch()`'ı ek Chromium bayrağı alır (`args`).

## 15-12-2026 — `..todo` ve `/todo` görevin öncelik, tarih ve etiket pencerelerini sırayla açar

- **İstek:** `..todo` yazıp Tab'a basınca görev oluşuyor ama yalnız boş çipler görünüyordu (önceki girişteki 1. seçenek).
  Kullanıcı, Tab'ın çip pencerelerini açmasını daha mantıklı buldu ve pencerelerin sırayla açılmasını (2. seçenek) seçti.
- **Değişen:** Komut menüsünden (`..todo` ya da `/todo`, Enter veya Tab ile) oluşan görevde sırayla **Öncelik**, **Tarih** ve
  **Etiketler** pencereleri açılır. Günlük satırında Tarih penceresi açılmaz, çünkü görev o günündür. Bir seçeneğe ya da tarih
  alanında Enter'a basınca sonraki pencere gelir. Etiket penceresinde Enter yazılan etiketi ekler; boş alanda Enter pencereyi
  kapatır (bu her etiket penceresinde geçerlidir). Son pencereden sonra ya da herhangi birinde Esc'e basınca imleç başlığa döner.
  `[ ]`, blok türü, araç çubuğu ve başlıkta Enter pencere açmaz; başlık hemen yazılabilir, boş çipler önceki gibi görünür.
- **Test:** `scripts/electron-tasks-editor-e2e.mjs`.
    - S13: `/todo` ile üç pencere yalnız klavyeyle geçilir; öncelik, gün ve etiket `tasks.json`'a yazılır, imleç başlığa döner.
    - S13: `..todo`+Tab'da Esc dizinin kalanını kapatır.
    - S12: günlükte `..todo`+Tab'da Öncelik ve Etiketler pencereleri açılır.
    - Değişiklik olmadan düşüyor. Belgeler: `docs/editor-keyboard-rules.md`, `docs/task-qa.md`.

## 15-12-2026 — Görev çipi pencereleri Tezhip renklerinde

- **Sorun:** Editörde bir görevin Tarih, Öncelik, Tekrar, Hatırlatma ve Etiket çipine tıklayınca sağda açılan pencereler ve
  günlük satırının menüsü Tezhip'e geçirilmemişti: Tezhip'te koyu zeminde soluk yazı (okunurluk 1,09:1) ve turuncu seçim
  kenarıyla açılıyordu.
- **Değişen:** Bu pencereler araç çubuğu pencereleri gibi kâğıt zeminli, ince kenarlıdır; seçili seçenek lacivert kenarlı,
  "Tamam" mürekkep haptır (TD7), alanlar 3:1 kenarlı, "Görevi sil" Tezhip'in kırmızısıdır. Etiket penceresindeki etiketler ve
  görev ayrıntısındaki aynı etiket düzenleyicisi de Tezhip renklerindedir. Kurallar `renderer/tasks/pisi-tasks.css`'tedir.
- **Test:** `scripts/electron-tezhip-sheet-e2e.mjs` beş çip penceresini ve satır menüsünü Tezhip ve Tezhip gece'de ölçer
  (yalnız tema renkleri, 4,5:1 yazı, 3:1 alan kenarı, kâğıt zemin ve mürekkep "Tamam"); düzeltmeden önce düşüyordu.

## 15-12-2026 — Yeni görevde tarih ve öncelik hemen görünür

- **Sorun:** Editörde `..todo`, `/todo`, `[ ]` ya da araç çubuğuyla görev oluşturunca satırda yalnız onay kutusu ve başlık
  görünüyordu. Yeni görevin Tarih, Öncelik, Tekrar, Hatırlatma ve Etiket çipleri boş olduğu için satır sonundaki soluk "+"
  düğmesinin arkasında gizli kalıyordu; tarih ve öncelik seçilecek yer yokmuş gibi görünüyordu.
- **Değişen:** Editörde yeni oluşturulan görev (notta ya da günlükte) boş çipleriyle birlikte gelir; imleç başlıkta kalır, yazmaya
  devam edilebilir. Bir çipe tıklayınca seçicisi açılır; seçince imleç başlığa döner ve öteki çipler görünmeye devam eder. İmleç
  görevden çıkınca boş çipler yine gizlenir (`pisi-error.md` eski §5i'deki kural korunur). "+" bu çipleri hemen gizler.
- **Test:** `scripts/electron-tasks-editor-e2e.mjs` (S12, S13).

## 15-12-2026 — Araç çubuğundaki Görev düğmesi kod bloğunda da görev açar

- **Sorun:** Masaüstünde imleç bir kod bloğundayken araç çubuğundaki Görev (☐) düğmesine basınca hiçbir şey olmuyordu. Kod bloğu
  göreve çevrilemediği için çevirme sessizce vazgeçiyordu; ne görev oluşuyor ne de bir ileti çıkıyordu.
- **Düzeltme:** Kod bloğu olduğu gibi kalır ve hemen altında boş bir görev açılır; imleç görevin başlığına geçer (günlükte görev,
  günün görev bölümüne girer). Paragraf, başlık, alıntı ve madde blokları eskisi gibi göreve çevrilir.
- **Denetim:** Masaüstündeki bütün görev oluşturma yolları (`[ ]`, `/todo`, araç çubuğu, Enter, günlükte "Görev ekle", Quick Add) ve
  mobildeki ekleme satırları ile "Göreve çevir" gerçek girişle denendi. Başka bir hata bulunmadı. E2E:
  `scripts/electron-tasks-editor-e2e.mjs`.

## 14-12-2026 — Mobil E2E: menü testinin animasyon beklemesi

- **Sorun:** `main`'deki Mobil iş akışında `e2e/pisi.spec.mjs` "menü her ekranı iki dokunuşla açar" testi bir kez `AbortError` ile
  düştü. Test, ekran görüntüsünden önce sayfadaki bütün animasyonların `finished` sözünü bekliyordu. Beklerken iptal edilen bir
  animasyonun (Pisi'nin köşesinin durum değiştirmesi gibi) sözü reddedilir ve bu, testi düşürüyordu.
- **Düzeltme:** İptal edilen animasyon da artık çalışmadığından ret beklenmiş sayılır. Yalnız test değişti, uygulama değişmedi.

## 14-12-2026 — Temizlik CL8: belgeler

- **Güncelleme dosyası:** `pisi-update.md` aya göre bölündü. Bu dosya artık yalnız içinde bulunulan ayı tutar; Temmuz–Kasım 2026
  girişleri metni değişmeden `docs/changelog/2026-07.md`, `2026-09.md`, `2026-10.md` ve `2026-11.md` dosyalarına taşındı. Ay
  değişince geçen ayın girişleri aynı yere taşınır (CLAUDE.md kural 6).
- **Biten planlar:** `docs/theme-removal-plan.md` ve `docs/project-merge-plan.md` kısaldı. Kararlar, değişmez kurallar ve görünüm
  parmak izi yöntemi kaldı; faz faz yapılacaklar kısa özetlere indi.
- **Silinen belgeler:** hiçbir yerden başvurulmayan `docs/bases-lite-hardening.md`, `docs/global-search-navigation.md`,
  `docs/operational-map.md` ve `docs/rebuildable-index-architecture.md`.
- Kod değişmedi.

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
