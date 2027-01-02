# Pisi Tezhip — Claude Code iş tanımı

Sürüm: 1 · 09-12-2026 · Repo: `maggezer/Pisi` · Hedef: mobil ve masaüstü arayüzün "sade tezhip" görünümüne geçmesi; Pisi sekmesinde gün
cetvelinin alta inmesi ve sağ alt köşenin Pisi'nin (pet) yeri olması

Bu belge repoda `docs/design-plan.md` olarak durur. Görsel yeniden tasarımı faz faz tanımlar: TZ0 (bu belge), mobil TM1–TM5, masaüstü TD1–TD9.
Mobil fazlarda [`docs/mobile-plan.md`](mobile-plan.md) kuralları da geçerlidir. Tasarım, kullanıcıyla 27-11-2026 ile 09-12-2026 arasında bir tasarım
tuvalinde çizildi; seçilen ekranların görüntüleri [`docs/design/tezhip/`](design/tezhip/) klasöründedir. Kararlar kullanıcı tarafından 09-12-2026'da
onaylandı (§1.3).

---

## 0. Çalışma biçimi (her oturumda geçerli)

1. Oturumun başında şunları oku: `CLAUDE.md`, bu belge ve `docs/design/tezhip/` görüntüleri. Mobil fazında `docs/mobile-plan.md` §0, §3.4, §3.6 ve §5'i,
   masaüstü fazında `styles/README.md`'yi de oku. Fazın ayrıca okunacak dosyaları her fazda listelenmiştir.
2. **Her oturumda tek faz.** Fazlar sırayla yapılır. Önceki faz birleştirilmeden (merge) sonraki başlamaz.
3. Her faz **tek PR**dır (CLAUDE.md kural 1). Başlık Conventional Commits biçimindedir; kapsam `mobile`, `ui`, `editor`, `map`, `calendar` ya da `shared`
   olur. Örnek: `feat(mobile): Pisi ekranında gün cetveli`. Açıklamada madde kimlikleri yazılır (ör. `TM3, TV4`).
4. CLAUDE.md'deki "Definition of Done" bu işler için de geçerlidir. Ek koşullar §3.6'dadır.
5. Bütün fazlar birden fazla modüle dokunur: faza başlamadan önce kısa bir uygulama planı yaz ve onay bekle (CLAUDE.md kural 5).
6. **Karar belirsizse sor, varsayma.** Görünüm için `docs/design/tezhip/` görüntüleri, davranış için bu belge esastır. Belgede yazmayan bir davranışta
   bugünkü davranış korunur ve PR'da belirtilir.
7. Görüntüler bir yön gösterir, piksel piksel kopyalanmaz: token ölçeği, 48 dp dokunma alanı, %130 yazı ve yatay ekran görüntüden önce gelir.
8. **Yeni bağımlılık eklemeden önce sor.** Yazı tipi dosyaları bağımlılık değildir, varlıktır (§3.3).
9. Her PR açıklamasının sonuna aşağıdaki **oturum raporunu** ekle.

```text
### Oturum raporu
- Madde(ler): TM?/TD?, TV?
- Yapılanlar: (kısa maddeler)
- Testler: (çalıştırılan komutlar ve sonuçları)
- Ekran görüntüleri: (önce/sonra; açık ve koyu tema; CI artifact adı yeterli)
- Belgede olmayan, benim verdiğim kararlar:
- Bilinen eksikler / riskler:
- Öteki platforma etkisi: (yok / şu dosyalar, şu testler)
```

---

## 1. Bağlam

### 1.1 Bugünkü yapı (09-12-2026)

**Mobil (`mobile/`)**

- Renk, boşluk, yazı ve hareket token'ları yalnız `mobile/src/ui/tokens.css`'tedir (açık ve koyu tema). Birlikte kullanılan renk çiftleri
  `ui/token-pairs.mjs`'te, kontrast testi `tests/contrast.test.mjs`'tedir. Tek yazı ailesi sistem sans'tır (G9).
- Pisi sekmesi (`screens/pisi/`): üstte tarih başlığı, "Bugün" etiketi ve "Bugüne dön" düğmesi (G3); ortada günlük ve görevler; sol altta menü
  düğmesi (`.pisi-launcher`, menü `sheets.mjs`); sağ alt köşede 60° döndürülmüş, kaydırılarak gün seçilen tarih çarkı (`date-wheel.mjs`,
  gün listesi `day-model.mjs` `getWheelDays`, noktalar `ui/month-grid.mjs` `renderDayDots`). Klavye açıkken menü düğmesi ve çark gizlenir.
- Öteki sekmeler `ui/shell.mjs` başlığı ve 5 öğeli alt menüyle çizilir. İkonlar `ui/icons.mjs`'teki Lucide setidir.
- E2E (`mobile/e2e/`) her ekranın açık/koyu görüntüsünü alır; görüntüler karşılaştırılmaz, artifact olarak saklanır.

**Masaüstü**

- Tema `html[data-pisi-theme]` ile seçilir: `dark` (varsayılan) ve `light` (`renderer/shell/pisi-customizations.mjs` `PISI_THEME_VALUES`; seçenekler
  `pisi-command-center.mjs`'te). Açık tema koyu temanın üstüne yazılmıştır: `styles/` ve `renderer/**/*.css` içinde `data-pisi-theme` geçen yaklaşık
  515 kural vardır, 373'ü `90-themes.css`'tedir.
- CSS'te yaklaşık 1.400 sabit renk vardır; tema değişkenleri (`--pisi-theme-*`) yalnız bir kısmında kullanılır.
- Temaya göre dallanan JS: araç çubuğu ikon seti (`pisi-editor-unified-toolbar.mjs` `getPisiToolbarIconPath`), harita dışa aktarma
  (`pisi-map-export.mjs` `isLight`) ve birkaç küçük yer (`grep -rn "pisiTheme" renderer`).
- İçerik güvenlik politikası `font-src 'self'`: yazı tipleri paket içinden yüklenmelidir. Gün cetveli yoktur. Belirli günün günlüğünü
  `window.openPisiDiaryForDate(day)` açar; gün işaretleri `getPisiTaskCalendarSummary` (`shared/task-diary.mjs`) kuralıdır.

### 1.2 Tasarımın özü

"Sade tezhip": Mürekkep düzeninin sadeliği (kart yok, ince çizgiler, yuvarlak onay kutuları) ile nakkaş dokunuşları (EB Garamond başlıklar, lacivert
vurgu, ince altın çift cetvel, tek bir badem süsü, gecikmişte zencefre kırmızısı) bir arada. Görüntüler:

| Görüntü                                                    | İçerik                                                                                         |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| [`mobil-gun.png`](design/tezhip/mobil-gun.png)             | Pisi sekmesi: üst başlık yok, sağ üstte menü düğmesi, altta gün cetveli, sağ altta Pisi köşesi |
| [`mobil-notlar.png`](design/tezhip/mobil-notlar.png)       | Notlar listesi, sekmeler, "Yeni not" düğmesi, alt menü                                         |
| [`mobil-takvim.png`](design/tezhip/mobil-takvim.png)       | Ay ızgarası, gün noktaları, seçili günün listesi                                               |
| [`masaustu-not.png`](design/tezhip/masaustu-not.png)       | Başlık çubuğu, Gezgin, sekmeler, editör, sağ görev paneli, alt gün cetveli, Pisi köşesi        |
| [`masaustu-harita.png`](design/tezhip/masaustu-harita.png) | Harita düğümleri ve bağlantı renkleri, özellikler paneli, köşede uyuyan Pisi                   |
| [`pet.png`](design/tezhip/pet.png)                         | Misket ve Van'ın hareketleri, gündüz ve gece kâğıdında                                         |
| [`pet/`](design/tezhip/pet/)                               | Kare dizileri (84×76), `pisi-pet-sheet.json` ve onları üreten `draw-pisi-pet.py`               |

### 1.3 Verilmiş kararlar (09-12-2026)

| Kimlik | Karar                                                                                                                                                                                                                                                                                                    |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| K1     | Pisi sekmesindeki çapraz tarih çarkı kalkar. Yerine ekranın altında yatay **gün cetveli** gelir; sağ alt köşe **Pisi'nin köşesi**dir (26-12-2026'dan beri Pisi cetvelin üst çizgisindedir, §3.5). `mobile-plan.md` §5 tasarım ilkesi buna göre güncellendi.                                              |
| K2     | Pisi sekmesindeki üst başlık (tarih, "Bugün", "Bugüne dön"; G3) görünümden kalkar. Cetvelin solundaki ay adı tarih seçiciyi açar; seçili gün bugün değilse cetvelde "Bugün" düğmesi görünür. Seçili günün tam adı ekran okuyucu için görünmez bir başlık olarak kalır.                                   |
| K3     | Pisi sekmesinin menü düğmesi sağ üste çıkar (logo, koyu daire, altın halka). "Birincil eylemler alt yarıda" ilkesinin bilinen istisnasıdır. **01-01-2027'de kalktı:** alt menü Pisi sekmesinde de gün cetvelinin altındadır; Ayarlar 02-01-2027'den beri onun son öğesidir.                              |
| K4     | Yazı: başlıklar ve küçük başlık etiketleri **EB Garamond** (OFL); arayüz ve editör gövdesi sistem sans'ı kalır (Android'de Roboto). G9 "gövde tek aile, başlıklar serif" olarak okunur. Inter paketlenmez.                                                                                               |
| K5     | Koyu tema "gece mürekkebi"dir: koyu kahve zemin, krem metin, açık lacivert vurgu, aynı altın. Değerler §3.2'dedir, TM1'de kontrast testiyle kesinleşir.                                                                                                                                                  |
| K6     | Masaüstünde Tezhip ayrı bir seçenektir; bugünkü koyu ve açık tema bozulmaz. Uygulama biçimi §3.4'tedir.                                                                                                                                                                                                  |
| K7     | Harita bağlantı renkleri iki platformda birlikte değişir: hiyerarşi lacivert, akış yeşil, eş düzey altın-kahve.                                                                                                                                                                                          |
| K8     | Pisi (pet) Ayarlar'dan kapatılabilir, varsayılan açıktır. Dokununca yalnız kısa "mutlu" animasyonu oynar; hiçbir yere götürmez. 26-12-2026'dan beri Misket ve Van vardır (yer tutucunun yerine), Ayarlar'da biri ya da "Kapalı" seçilir; tutulup sürüklenebilir. Uygulama logosu pet olarak kullanılmaz. |

### 1.4 Bu planda verilen ek kararlar (PR incelemesinde değiştirilebilir)

- **Masaüstünde Tezhip bir "görünüm"dür, yeni bir `data-pisi-theme` değeri değildir.** `data-pisi-theme` açık/koyu kalır (515 kural olduğu gibi
  çalışır); Tezhip ayrıca `html[data-pisi-skin='tezhip']` koyar ve yalnız değişkenleri ve kendi yüzeylerini ezer. Ayarlar'daki seçenekler: Koyu, Açık,
  Tezhip (açık + tezhip), Tezhip gece (koyu + tezhip). **Güncelleme (13-12-2026):** düz Koyu ve Açık kaldırıldı
  ([`docs/theme-removal-plan.md`](theme-removal-plan.md)). İki seçenek kalır (Tezhip, Tezhip gece), süs her zaman açıktır ve
  `data-pisi-theme` Tezhip'in gündüz/gece anahtarıdır; eski tema kuralları TK3'te temizlendi, gündüz/gece farkı `--pisi-tone-*`
  değişkenlerindedir.
- **Gün cetvelinde gün dokunarak seçilir.** Kaydırma yalnız gezinmedir; çarktaki "ortada duran gün seçilir" davranışı yatay cetvelde taşınmaz.
- **Pet animasyonu GIF değil, CSS `steps()` ile kare dizisidir;** durum seçimi saf bir modüldedir ve iki platform aynı modülü kullanır (§3.5).

---

## 2. Değişmez kurallar

| Kimlik | Kural                                                                                                                                                                                                                                                                                |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| TV1    | Tasarım işi proje dosyalarına hiçbir şey yazmaz ve dosya biçimini değiştirmez. Pet'in durumu ve açık/kapalı tercihi cihaz ayarıdır (`preferences.mjs`, masaüstünde customizations), projeye girmez.                                                                                  |
| TV2    | Renk ve yazı ailesi yalnız token'dan gelir: mobilde `tokens.css` (`check:structure`), masaüstünde tema değişkenleri. Bu işte yeni sabit renk yazılmaz; dokunulan yüzeydeki sabit renk değişkene çekilir.                                                                             |
| TV3    | Kontrast: metin ≥ 4.5:1, arayüz öğesi ≥ 3:1, açık ve koyu temada. Altın yalnız süstür: tek başına bir durumu göstermez ve metin rengi olmaz. Her yeni çift `token-pairs.mjs`'e eklenir.                                                                                              |
| TV4    | Hiçbir davranış kaybolmaz: tarih seçici, bugüne dönüş, menü, görev ekleme ve gün değiştirme bugünkü kadar (en çok 3 dokunuş) ulaşılabilir kalır; her kontrolün erişilebilir adı vardır (sweep testi).                                                                                |
| TV5    | Hareket: `prefers-reduced-motion`'da pet tek karede durur, cetvel geçişsiz kayar. Pet sekme/pencere görünmezken ve uygulama arka plandayken oynamaz.                                                                                                                                 |
| TV6    | Pisi hiçbir içeriği kalıcı olarak örtmez: kaydırılan içeriğin altında onu aşacak boşluk vardır, düğmelerin üstüne binmez, klavye açıkken klavyenin hemen üstünde durur ve yazılan alanı örtmez (telefon yatayken gizlenir), %130 yazıda ve yatay ekranda kontroller üst üste binmez. |
| TV7    | ~~Masaüstünde bugünkü koyu ve açık tema aynı görünür.~~ Kalktı (12-12-2026): düz Koyu ve Açık görünümler kaldırıldı; yerini `docs/theme-removal-plan.md` TV10 aldı.                                                                                                                  |
| TV8    | Yazı tipleri ve pet görselleri paketin içindedir (çevrimdışı, `font-src 'self'`); lisansları `mobile/THIRD-PARTY-LICENSES.md` ve `assets/fonts/` altında durur.                                                                                                                      |
| TV9    | Pet görselleri kare dizisi sözleşmesine (§3.5) uyduğu sürece kod değişmeden değiştirilebilir.                                                                                                                                                                                        |

---

## 3. Hedef tasarım

### 3.1 Dil

- Kart ve gölge yok; bölümler ince çizgi (`line`) ve başlığın altındaki koyu çizgiyle ayrılır.
- Başlıklar EB Garamond (500), küçük başlık etiketleri EB Garamond küçük büyük harf (`font-variant: small-caps`, 600, harf aralığı .08em).
- Vurgu lacivert: seçili sekme, bugün, bağlantı, artı ikonu. Gecikmiş ve yüksek öncelik zencefre kırmızısı.
- Süs: ince altın **çift cetvel** (iki 1 px çizgi, arası 1 px) ve tek bir **badem** (lacivert badem, altın kenar). Badem etkin sekmenin ve seçili
  öğenin işaretidir; bir ekranda birden fazla süs öğesi olmaz.
- Onay kutusu yuvarlak, 22 px görünür, 48 dp dokunma alanı; gecikmişte kenarı kırmızı. Öncelik işareti 7 px nokta.
- Birincil düğme: koyu (mürekkep) hap, açık yazı, kağıt rengi boşluk ve altın halka.

### 3.2 Renkler (öneri; TM1'de testle kesinleşir)

| Token (mobil adı)    | Açık      | Gece mürekkebi | Not                                                               |
| -------------------- | --------- | -------------- | ----------------------------------------------------------------- |
| `--pisi-bg`          | `#f6f2e9` | `#16130f`      | Kâğıt                                                             |
| `--pisi-surface`     | `#fbf8f1` | `#1e1a15`      | Alan, düğüm, sheet                                                |
| `--pisi-surface-2`   | `#efe7d6` | `#2a241c`      | Seçili satır                                                      |
| `--pisi-text`        | `#1e1a16` | `#efe6d6`      | 15.5:1 / 15.0:1                                                   |
| `--pisi-muted`       | `#5f574d` | `#b3a795`      | 6.4:1 / 7.8:1                                                     |
| `--pisi-line`        | `#e6decf` | `#3a322a`      | Yalnız ayırır                                                     |
| `--pisi-border`      | `#8c8273` | `#8a7e6c`      | Kontrol kenarı, 3.4:1 / 4.7:1                                     |
| `--pisi-accent`      | `#1f3d7a` | `#2c4c8f`      | Lacivert dolgu; üstündeki metin 9.4:1 / 6.7:1                     |
| `--pisi-accent-text` | `#1f3d7a` | `#8fa9dc`      | 9.4:1 / 7.8:1                                                     |
| `--pisi-danger-text` | `#a8341f` | `#e2826d`      | Zencefre, 5.9:1 / 6.7:1                                           |
| `--pisi-ornament`    | `#b8902f` | `#c9a04a`      | Yeni: yalnız süs (cetvel, halka, badem kenarı); açıkta 2.7:1      |
| `--pisi-map-hub`     | `#1f3d7a` | `#8fa9dc`      | K7                                                                |
| `--pisi-map-stream`  | `#3d6e4a` | `#8cc09a`      | K7                                                                |
| `--pisi-map-peer`    | `#8a6416` | `#d4ac5e`      | K7; açıkta `surface-2` üstünde 4.4:1, metin olarak yalnız `bg`'de |

Yeni token'lar: `--pisi-ornament`, `--pisi-font-display` (EB Garamond yığını), `--pisi-rule-double` (çift cetvelin kalınlığı) ve TM1'de eklenen
birincil düğme üçlüsü `--pisi-primary` / `--pisi-on-primary` / `--pisi-primary-edge` (açıkta mürekkep `#1e1a16` üstüne `#f6f2e9`, kenar
`#1e1a16`; gecede lacivert `#2c4c8f` üstüne `#efe6d6`, kenar `#8fa9dc`). Öncelik işaretleri 1–5 açıkta `#8c8273`, `#4f6a8a`, `#8a6416`,
`#b0571c`, `#a8341f`; gecede `#8a7e6c`, `#93a9c4`, `#d4ac5e`, `#e09a5a`, `#e2826d`. Köşe yarıçapları küçülür (kart yok); 48 dp ve 4/8 boşluk
ölçeği değişmez.

### 3.3 Yazı tipleri

- EB Garamond 500 ve 600; `latin` + `latin-ext` alt kümeleri (Türkçe), `woff2`. 400 italik onu kullanan ilk yüzeyle eklenir. Mobilde
  `mobile/src/assets/fonts/` (TM1: dört dosya, 178 KB), masaüstünde `assets/fonts/`; `@font-face` mobilde `ui/tokens.css`'te (yazı ailesinin
  tanımlandığı tek dosya, `check:structure`), masaüstünde `styles/00-foundation.css`'te. `font-display: swap`.
- Lisans (OFL 1.1) metni dosyaların yanında; mobilde `THIRD-PARTY-LICENSES.md`'ye de eklenir. Toplam boyut PR'da yazılır (hedef < 250 KB).

### 3.4 Masaüstünde Tezhip

- `data-pisi-skin='tezhip'` (§1.4) değişkenleri ezer: `--pisi-theme-*` ve eski takma adlar (`--panel-bg`, `--text-color`, `--accent-color` …).
  Yüzeylerin kendi kuralları `styles/` içinde sahip olan bundle'a `html[data-pisi-skin='tezhip'] …` seçicisiyle yazılır (yeni yama dosyası yok).
- Temaya göre dallanan JS bir yardımcıdan okur (`isPisiLightTheme()`); Tezhip açık temanın ikon setini kullanır.
- macOS'ta pencere düğmeleri solda olduğu için başlık çubuğundaki Pisi menüsü onların sağına kayar.

### 3.5 Pisi (pet)

26-12-2026'dan beri Pisi köşede değil, **gün cetvelinin üst çizgisindedir** (TM6, TD10). İki kedi vardır, Misket ve Van; aynı anda yalnız
seçilen gezer.

- **Kare dizisi sözleşmesi:** kedi başına tek PNG (`pisi-pet-misket.png`, `pisi-pet-van.png`), ikisi için ortak `pisi-pet-sheet.json`:
  `frameWidth`, `frameHeight`, `columns`, `rows`, `displayScale`, aynalama ekseni `pivotX`, tutulduğu nokta `gripX`/`gripY`, tıklanan alan
  `body` ve her animasyon için `row`, `start` (satırdaki ilk kare), `frames` (en az 2), `frameDurationMs`, `loop`, `side` (sola giderken
  aynalanır). Kareler 84×76'dır, büyütülmeden gösterilir (`displayScale` 1), `image-rendering: pixelated`. Kaynak
  `docs/design/tezhip/pet/`'tedir; `draw-pisi-pet.py` PNG'leri ve JSON'u üretir, üç dosya `assets/pet/` ve `mobile/src/assets/pet/`'e kopyalanır
  (kopyaların aynı olduğunu `tests/shared-pet-model.test.mjs` denetler).
- **Ne yapacağı** saf modüldür, `shared/pet-model.mjs`: tamamlamadan ya da dokunmadan sonra `happy`; 5 dakika etkileşim yoksa bir esneme ve
  `sleep`; öteki zamanlarda çoğunlukla oturur ve göz kırpar, arada bakınır, kuyruk sallar, yürür, yalanır, gerinir, oynar, seyrek olarak koşar,
  zıplar ya da depar atıp kayarak durur. Yazarken ve son tuştan 4 saniye sonrasına kadar yerinden kalkmaz.
- **Sürükleme** `shared/pet-drag.mjs`'tedir: 5 px'ten çok kayan basış onu ensesinden kaldırır (`lift`, `held`, hıza göre `swing`/`fling`),
  bırakınca `fall` ile çizgiye iner ve `land` oynar; çizginin altında bırakılırsa zıplayıp çıkar. Bırakıldığı yer saklanmaz.
- **Çalıştıran** `shared/pet-runner.mjs`'tir: DOM bilmez; saat, zamanlayıcı, kare isteği ve çizim dışarıdan verilir. İki platformun modülü yalnız
  öğeyi, işaretçiyi ve tercihi bağlar. Oturan Pisi tek zamanlayıcı tutar; kare isteği yalnız yer değiştirirken vardır; görünmezken hiçbiri yoktur.
- Çizgi yer kaplamaz ve tıklama almaz, yalnız kedinin gövdesi alır (ekran okuyucuda "Pisi" adlı düğme; K8: dokununca `happy`).

---

### 3.6 Tasarım PR'ları için ek "bitti" koşulları

- Mobil fazda `npm --prefix mobile run validate` ve `npm --prefix mobile run e2e`; masaüstü fazında `npm run validate` ve `xvfb-run -a npm run test:e2e`
  geçer.
- PR'da gündüz ve gecede **önce/sonra** görüntüleri bulunur. Masaüstünde düz temalar kalktığı için TV7'nin yerini TV10 aldı: görünümü
  değiştirmemesi gereken bir değişiklik §3.3'ün parmak iziyle `main`'e karşı sınanır ([`docs/theme-removal-plan.md`](theme-removal-plan.md)).
- `mobile/e2e/sweep.spec.mjs` (geri tuşu, klavye, yatay ekran, %130 yazı, adsız kontrol, hareket azaltma) yeni ve değişen ekranları kapsar.
- `pisi-update.md`'ye tarihli giriş yazılır; bu belgedeki ilgili faz "Yapıldı" notu alır.

---

## 4. Fazlar

### TZ0 · Planı repoya ekle

Bu belge, `docs/design/tezhip/` görüntüleri ve yer tutucu kare dizisi; `mobile-plan.md` §5 tasarım ilkelerinin güncellenmesi; CLAUDE.md'de bu
belgeye bağlantı. Kod değişmez.

### TM1 · Mobil: token'lar, yazı tipi, ortak bileşenler

**Oku:** `ui/tokens.css`, `ui/token-pairs.mjs`, `ui/base.css`, `ui/components.css`, `gallery/`.

1. §3.2 renkleri iki temada; yeni token'lar; `token-pairs.mjs` ve kontrast testi.
2. EB Garamond (§3.3); başlık, sheet başlığı ve küçük başlık etiketi sınıfları.
3. Bileşenler: yuvarlak onay kutusu (gecikmiş kırmızı), çift cetvel, badem süsü (SVG, `ui/ornaments.mjs`), alt menü (üstte çift cetvel, etkin
   sekmede badem), birincil düğme ve FAB (koyu hap + altın halka), kartsız liste satırı.
4. Galeri güncellenir; her ekranın önce/sonra görüntüsü.

**Kabul:** kontrast testi geçer; galeri ve bütün sekmeler iki temada yeni dilde; davranış değişmez.

**Yapıldı (09-12-2026):** renkler ve yeni token'lar `tokens.css`'te; zemin rengi kopyaları (`app/theme.mjs`, `index.html`, Android
`colors.xml`) güncellendi. Başlıklar, sheet ve diyalog başlıkları, boş durum başlığı, Pisi sekmesinin tarih başlığı ve küçük başlık
etiketleri (`.pisi-section-title`, `.pisi-eyebrow`, Pisi sekmesinin grup başlıkları) EB Garamond; `.pisi-heading` koyu çizgili bölüm
başlığıdır. Süsler `ui/ornaments.mjs`; alt menünün üstünde çift cetvel, etkin sekmede badem. Görev satırının onay kutusu yuvarlak 22 px
(gecikmişte zencefre kenar); öteki onay kutuları köşeli kalır (seçenek düğmesiyle karışmasın). Birincil düğme ve FAB hap biçiminde,
FAB'da altın halka; liste ve görev listesi çerçevesiz. Harita bağlantı renkleri (K7) token'la birlikte bu fazda değişti.

### TM2 · Mobil: Pisi ekranının düzeni

**Oku:** `screens/pisi/index.mjs`, `pisi.css`, `sheets.mjs`, `ui/keyboard.mjs`.

1. Üst başlık görünümden kalkar; seçili günün tam adı görünmez başlık olarak kalır (K2).
2. Üstte "Günlük" etiketi ve sağ üstte menü düğmesi (K3); menü sheet'i değişmez.
3. Görevler bölümü yeni dilde (bölüm başlığı + koyu çizgi, gruplar küçük başlık etiketi).
4. "Bugün" ve tarih seçici geçici olarak bugünkü yerlerinde kalır; TM3'te cetvele taşınır.

**Kabul:** E2E'deki Pisi akışları (gün değiştirme, görev ekleme, menü) değişmeden geçer; sweep geçer.

**Yapıldı (09-12-2026):** üst satırda solda tarih düğmesi (küçük başlık etiketi, tarih seçiciyi açar) ile "Bugün"/"Bugüne dön", sağda
logolu menü düğmesi (koyu daire, altın halka; klavye açıkken de görünür). Seçili günün tam adı görünmez `h1`'de (`<time>` ile). Günlük
kutusuz yazılır (alt çizgi, odakta lacivert); gövde yazısı sistem yazısı kaldı (kullanıcı kararı, K4). "Görevler" Garamond başlık + koyu
çizgi ve "N açık" sayısı; grup başlıkları "BU GÜN · 4"; ekleme satırının üstünde kesikli çizgi. Tasarımdaki "Gecikmiş" grubu eklenmedi:
geciken görev bugüne gelmez (G8).

**Değişti (01-01-2027, kullanıcı kararı):** menü düğmesi ve sheet'i kalktı; yerini cetvelin altındaki alt menü ve sağ üstteki Ayarlar
düğmesi aldı. Cetvelin ay satırı 48 px'ten 28 px'e indi, dokunma alanı 48 px kaldı. 02-01-2027'de Ayarlar alt menüye
geçti, Takvim o satırın sağ ucunda yazı oldu, menünün altındaki yazılar kalktı.

### TM3 · Mobil: gün cetveli

**Oku:** `date-wheel.mjs`, `day-model.mjs`, `ui/month-grid.mjs`, `ui/date-picker.mjs`, ilgili testler.

1. `date-wheel.mjs` yerine `day-ruler.mjs`: yatay, kaydırılabilir şerit; gün 48 dp; bugün lacivert dolgu + altın halka, seçili gün lacivert kenar,
   gecikmiş günde kırmızı alt çizgi; görev/günlük noktaları `renderDayDots`. `getWheelDays` gün listesi olarak kalır (adı `getRulerDays` olabilir).
2. Gün dokunarak seçilir (§1.4). Cetvel seçili günü görünür tutar.
3. Solda ay adı (küçük başlık etiketi) tarih seçiciyi açar; seçili gün bugün değilse "Bugün" düğmesi (K2).
4. Cetvelin üstünde çift altın cetvel; sağda Pisi'nin köşesine kadar uzanır (köşe bu fazda boş çeyrek dairedir).
5. Klavye açıkken gizlenir; %130 yazı ve yatay ekranda taşmaz; kaydırma `scroll-snap`.

**Kabul:** `day-model` testleri; Pisi E2E'si cetvelle gün seçer, tarih seçiciyi açar, bugüne döner; sweep geçer.

**Yapıldı (09-12-2026):** `date-wheel.mjs` kalktı, yerine `day-ruler.mjs` geldi (gün listesi `getRulerDays`, gecikmiş gün
`isLateDay`: bugünden önce ve açık görevi olan gün, takvimin noktası). Cetvel seçili günün iki yanında 45'er gün gösterir; daha uzak
gün tarih seçiciyle seçilir ve cetvel onun çevresinde yeniden kurulur. Yeni seçilen gün ortaya kayar (hareket azaltmada geçişsiz),
cetvelin genişliği değişince (yatay ekran, yazı boyutu) yeniden ortalanır; kaydırmadaki titreşim kalktı. Menü düğmesi "Günlük"
etiketiyle aynı satırda yüzer; içerik kayarken altından geçer. Köşe bu fazda boş çeyrek dairedir (136 px, yatay ekranda 96 px).

### TM4 · Mobil: Pisi'nin köşesi

> 26-12-2026'da yerini TM6 aldı; aşağısı yapıldığı günün kuralıdır.

**Oku:** §3.5, `app/preferences.mjs`, `screens/settings/index.mjs`, `app/lifecycle.mjs`.

1. `shared/pet-model.mjs` ve kökte `tests/shared-pet-model.test.mjs` (saf kurallar, saat ve rastgelelik parametre).
2. `screens/pisi/pet-corner.mjs`: kare dizisinden CSS `steps()` animasyonu, köşe görseli, dokununca `happy`; görev tamamlanınca
   (`task-controller`) ve etkileşimde modele haber verilir; sekme görünmezken ve `pause`'da durur (TV5).
3. Kare dizisi `mobile/src/assets/pet/` (docs'taki yer tutucunun kopyası).
4. Ayarlar'da "Pisi'yi göster" (varsayılan açık); kapalıyken cetvel tam genişlik.

**Kabul:** model testleri; vitest'te köşe bileşeni (hareket azaltma, kapalı tercih); E2E görev tamamlayınca `happy` sınıfını görür; sweep geçer.

**Yapıldı (09-12-2026):** Pisi köşede bir düğmedir (`pet-corner.mjs`, ad "Pisi"); kare dizisi 2 kat (yatay ekranda 1 kat) büyütülür ve
piksel keskin çizilir, durum `data-pet-animation`'dadır. Model sevinci bir bayrakla bekletir (iki tamamlama aynı anda gelse de bir kez
sevinir; saat dursa da kaybolmaz). Pisi yalnız sekme ekrandayken ve uygulama öndeyken oynar; durduğu sürece zamanlayıcı kurulmaz,
arada gelen sevinç sekmeye dönünce oynar. Uyandıran: köşeye ya da ekrana dokunmak, görev tamamlamak ve uygulamanın öne gelmesi.
Hareket azaltmada ilk kare durur. "Pisi'yi göster" Ayarlar'da temanın ve dilin altındadır; kapalıyken köşe kalkar ve cetvel tam
genişlik olur. Sonsuz döngülü animasyon olduğu için E2E'nin "animasyonlar bitsin" beklemesi yalnız sonlu animasyonları bekler.

### TM5 · Mobil: öteki ekranlar

Notlar (liste ve not ekranı başlıkları), Takvim, Görevler, Haritalar (K7 renkleri), Ayarlar ve sheet'ler §3.1 diline geçer. Davranış değişmez.

**Kabul:** bütün sekmelerin iki temada önce/sonra görüntüsü; harita renkleri masaüstü TD4 ile aynı token değerleri.

**Yapıldı (09-12-2026):** sekmelerin kendi ekranında başlık büyük Garamond (`renderHeader({ large })`), alt ekranlarda eski boy;
Ayarlar dişlisi yerinde (tasarımdaki "…" menüsü yeni davranış olurdu). Çip, segment, yazı alanı ve arama `ui/controls.css`'e taşındı ve
kutusuz oldu: seçim küçük büyük harfli kelime, seçili lacivert ve altında altın çift çizgi (durum rengi ve kalınlıkla okunur, altın yalnız
süs); alan alt çizgili, arama ve "Görev ekle" koyu çizgili. Notlar filtresi her seçeneğin sayısını yazar (aramayla değişir); satırlar
kartsız, günlük satırı italik gün adıyla ("Perşembe, 12 Kasım"; EB Garamond 400 italik bu fazda eklendi, 70 KB), "GÜNLÜK" etiketi
lacivert (kırmızı yalnız gecikmiş ve yüksek öncelik). Takvim: büyük ay başlığı ve italik yıl, yuvarlak oklar, çift cetvel + badem;
bugün lacivert dolu ve altın halkalı, seçili gün lacivert kenarlı (TM3 cetveliyle aynı; tarih seçicide de). Tasarımdaki gün özeti ve
"Gecikmiş" noktası eklenmedi (kullanıcı kararı: davranış ve masaüstü takvim kuralı değişmez); güne dokunmak Pisi sekmesini açar.
Sheet ve diyalogların üst kenarında altın çift çizgi, köşeleri küçük. Harita notları gölgesiz, başlıkları Garamond; yakınlaştırma
düğmeleri yuvarlak. Harita bağlantı renkleri TM1'den beri §3.2 değerleridir (`--pisi-map-hub/stream/peer`); TD4 aynı değerleri kullanır.

Not (13-12-2026): TD fazlarının kayıtlarındaki "Koyu ve Açık değişmez (TV7)" notları ve Koyu ile Açık'a göre verilen kararlar (gün
cetveli ve köşenin o görünümlerde kapalı olması gibi) yazıldıkları günün kuralıdır. Düz Koyu ve Açık görünümler sonra kaldırıldı; güncel
kural ve geçiş [`docs/theme-removal-plan.md`](theme-removal-plan.md)'dedir (TV10).

### TM6 · Mobil: Pisi cetvelin çizgisinde

**Yapıldı (26-12-2026, kullanıcı isteği; TM4'ün köşesinin yerine):** çeyrek daire kalktı, cetvel tam genişliktir. Altın çift çizgi cetvelin en
üstüne geçti (önce ay adının altındaydı): Pisi onun üstünde durur ve ay adını, "Bugün"ü ya da günleri örtmez. `screens/pisi/pet.mjs`
cetvelin içindedir, klavye açılınca cetvelin günleri çekilir, çizgisi Pisi'yle klavyenin üstünde kalır (01-01-2027; telefon yatayken gizlenir). Kaydırılan içeriğin altında Pisi boyu kadar boşluk vardır (TV6). Parmakla
sürüklemek günü değiştirmez ve sayfayı kaydırmaz (`touch-action: none`). Ayarlar'daki satır "Pisi": Misket, Van, Kapalı
(`pisi.mobile.pet`; eski `on` Misket'tir, `off` kapalı kalır).

### TD1 · Masaüstü: Tezhip görünümü altyapısı

**Oku:** `renderer/shell/pisi-customizations.mjs`, `pisi-command-center.mjs`, `styles/90-themes.css`, `styles/00-foundation.css`,
`pisi-editor-unified-toolbar.mjs`, `pisi-map-export.mjs`.

1. Görünüm tercihi ve `data-pisi-skin` (§1.4, §3.4); Ayarlar'da dört seçenek ve önizlemeleri; TR/ENG metinleri.
2. Değişkenler (§3.2 değerleri masaüstü adlarıyla), `isPisiLightTheme()` yardımcısı ve temaya göre dallanan yerlerin ona geçmesi.
3. EB Garamond (§3.3).

**Kabul:** Tezhip seçilince değişkenler uygulanır ve tercih saklanır (E2E); koyu/açık temada görüntü değişmez (TV7; düz temalar
sonra kaldırıldı, bkz. [`docs/theme-removal-plan.md`](theme-removal-plan.md)).

**Yapıldı (09-12-2026):** saf kural `renderer/shell/pisi-skin-core.mjs` (`PISI_APPEARANCES`: dark, light, tezhip = açık + tezhip,
tezhip-night = koyu + tezhip). Süs cihaz tercihidir (`localStorage` `pisi.skin.v1`, tema `pisi.theme.v1` olarak kalır); açılışta temadan
önce uygulanır, `setPisiAppearancePreference` ikisini birlikte yazar ve `pisi:theme-changed` olayı `{ theme, skin }` taşır. Ayarlar →
Tercihler → Görünüm dört kart (önizlemede kâğıt, lacivert ve altın çift çizgi); Tezhip kartları "Geliştiriliyor" der (kullanıcı kararı:
seçenekler şimdiden görünür, yüzeyler TD2–TD6'da gelir). Değişkenler `styles/90-themes.css`'te `:root[data-pisi-skin='tezhip'][data-pisi-theme=…]`
bloklarındadır (açık temanın ince ayarından üstün); yeni adlar `--pisi-theme-accent-fill`, `--pisi-theme-danger-text`,
`--pisi-theme-ornament`, `--pisi-theme-map-hub/stream/peer`, `--pisi-font-display`. Açık temanın kuralları değişkenlerden okuduğu için
Tezhip bugünden kâğıt zeminde görünür; koyu temanın kuralları çoğunlukla sabit renkli olduğundan Tezhip gece şimdilik koyuya yakındır.
`isPisiLightTheme()` (shell.customizations) araç çubuğu ikonlarını ve harita SVG dışa aktarımını seçer. EB Garamond 500/600 latin ve
latin-ext (4 dosya, 178 KB) `assets/fonts/`'ta, `@font-face` `styles/00-foundation.css`'te. Testler `tests/skin-core.test.mjs`,
`tests/theme-preferences.test.js` (görünüm tercihi), E2E `scripts/electron-appearance-e2e.mjs` (dört kart, değişkenler, kontrast, yazı tipi,
ikon seti, yeniden açılış; `PISI_APPEARANCE_SCREENSHOTS` ile görüntü). TV7: koyu ve açık temanın `main` ile bu dal arasındaki ekran görüntüsü
açıkta birebir aynı, koyuda yalnız `main`–`main` arasında da çıkan 1/255'lik çizim gürültüsü.

### TD2 · Masaüstü: pencere çerçevesi

Başlık çubuğu (solda logolu Pisi menüsü, ortada arama, sağda pencere düğmeleri; macOS istisnası §3.4), sekmeler (seçilide altın çift alt çizgi),
Gezgin (seçilide badem), sağ panel görev listesi. Bu yüzeylerdeki sabit renkler değişkene çekilir. Gerekirse yüzey yüzey birden fazla PR'a bölünür.

**Yapıldı (09-12-2026, tek PR; kullanıcı kararı):** bütün kurallar `:root[data-pisi-skin='tezhip']` altındadır ve değişkenlerden okur
(Tezhip ve Tezhip gece aynı kuralı paylaşır); koyu ve açık temanın ekran görüntüsü `main` ile piksel piksel aynıdır (TV7). Başlık çubuğu
kâğıt, altında altın çift çizgi; logolu Pisi menüsü altın halkada, "Pisi" Garamond, ardından proje adı; ortada arama kutusu **genel aramayı**
açar ve kullanıcının kısayolunu gösterir (kullanıcı kararı; komut paleti Mod+K olarak kalır). Kutu ve proje adı her görünümde DOM'dadır,
yalnız Tezhip'te çizilir (`renderer/shell/pisi-title-bar.mjs`, CSS `styles/00-foundation.css`). macOS istisnası (§3.4) gerekmedi: pencere
her platformda çerçevesizdir ve düğmeler sağdadır. Sekmeler kutusuz, seçilinin altında altın çift çizgi; günlük gününün sekmesi italik
(`data-pisi-tab-kind`, `pisi-startup.mjs`). Gezgin başlığı küçük büyük harf, eylem düğmeleri çerçevesiz, satırlar kutusuz; seçili satır
lacivert ve solunda badem. Sağ panelin sekme çubuğu çerçevesiz, seçili ikon lacivert ve üstünde badem. Görev paneli: "Görevler" Garamond
başlık ve açık görev sayısı (`openCount`, `pisi-task-panel-core.mjs`; başlık yalnız Tezhip'te), alt çizgili seçimler, yazı düğmeler,
yuvarlak onay kutuları, gecikmiş tarih zencefre (`pisi-task-panel.css`). Sağ paneldeki takvimde bugün lacivert dolu ve altın halkalı
(`--pisi-theme-on-accent` eklendi). Görev paneli bugünkü gibi tek liste olarak kaldı: tasarımdaki "Gecikmiş · 1 / Bugün · 4" gruplaması
yeni bir davranış olacağı için eklenmedi. E2E `scripts/electron-appearance-e2e.mjs` (çerçeve, arama kutusu, sekme, Gezgin, sağ panel,
görev başlığı, takvim; Koyu ve Açık'ta hiçbiri çizilmez). Sağ paneldeki takvim 17-12-2026'da kalktı; yerini gün cetveli (TD5), Günlükler ve görev alanının takvim görünümü aldı.

### TD3 · Masaüstü: editör

Not başlığı ve başlıklar EB Garamond; başlık altında çift cetvel ve badem (yalnız not başlığında); görev bloğu yeni onay kutusu; bağlantı altı altın.

**Yapıldı (09-12-2026, tek PR; kullanıcı kararları: not başlığı yalnız gösterim, araç çubuğu da bu PR'da):** kurallar
`:root[data-pisi-skin='tezhip'] body …` altındadır; koyu ve açık temanın ekran görüntüsü `main` ile piksel piksel aynıdır (TV7). Editörde
metnin üstünde not başlığı: küçük büyük harf "Not · oluşturma günü" (günlükte "Günlük" ve günün uzun adı), Garamond başlık, altında altın
çift cetvel ve lacivert badem (`renderer/editor/pisi-note-heading.mjs`, saf kural `pisi-note-heading-core.mjs`). Başlık yalnız gösterir,
dosyaya yazılmaz (TV1); sekmeden ya da Gezgin'den yeniden adlandırınca güncellenir. Tezhip'te editör bütün olarak kayar (başlık metinle
gider, araç çubuğu üstte kalır) ve metin ortalanmış en çok 680 px'lik bir sütundadır; mürekkep katmanı aynı kaydırmayla hizalı kalır
(`styles/40-editor.css`). Metindeki başlıklar EB Garamond ve metin renginde: Tezhip `--pisi-node-header-color`'ı kendisi verir, kullanıcı
Ayarlar'dan bir renk seçtiyse o kalır (`isPisiTezhipThemeColor`, `pisi-theme-colors-core.mjs`). Not ve web bağlantıları kutusuz, lacivert,
altı altın (`pisi-wiki-links.css`, `pisi-editor-links.css`); kırık bağlantı kırmızı kalır. Görev bloğu ve günlük satırı paneldeki yuvarlak
onay kutusunu kullanır (`pisi-tasks.css`). Araç çubuğu kâğıt zeminde, düğmeler kutusuz, seçili olan lacivert; düzeni değişmedi. Not
bloğunda gecikmiş tarih işareti yoktur (yeni davranış olacağı için eklenmedi). E2E `scripts/electron-appearance-e2e.mjs`.

### TD4 · Masaüstü: harita

Düğüm (kâğıt yüzey, ince kenar), merkez düğüm (lacivert kenar + altın halka), seçili düğümde badem, K7 bağlantı renkleri, ızgara noktaları, açıklama ve
yakınlaştırma kutuları. Dışa aktarma görüntüsü de Tezhip'e uyar.

**Yapıldı (09-12-2026, tek PR; kullanıcı kararları: düğümde önizleme kalır, bağlantılar Tezhip'te düz/kesik/noktalı):** kurallar
`:root[data-pisi-skin='tezhip'] body …` altındadır (`styles/30-shell-panels.css`; 13-12-2026'dan önce `10-shell-map-panels.css`, durum noktaları `renderer/map/pisi-map-operational.css`);
koyu ve açık temanın ekran görüntüsü `main` ile aynıdır (TV7; yalnız ok uçlarında çalıştırmadan çalıştırmaya değişen 1 düzeylik kenar
yumuşatması). Tuval kâğıt zeminde, ızgara noktaları `--pisi-theme-grid`. Düğüm kâğıt yüzeyde, ince koyu kenarlı, 3 px köşeli, gölgesiz ve sol
şeritsiz; başlık EB Garamond ve metin renginde, bantsız; önizleme soluk metin. Merkez düğüm (hiyerarşi çocuğu olan) lacivert kenarlı ve altın
halkalı; seçili düğümün kenarı lacivert, üstünde badem. Görev sayısı rozeti lacivert. Bağlantılar K7 renklerinde: hiyerarşi düz, akış kesik,
eş düzey noktalı. Sağ altta tek kutuda "− yüzde + ↶ ↷", sol altta bağlantı türlerinin açıklaması (`renderer/map/pisi-map-key.mjs`; yalnız
Tezhip'te görünür; yüzde `pisi-map-zoom-core.mjs` `getPisiMapZoomPercent`). Düğüm ve bağlantı renk varsayılanlarını Tezhip kendisi verir,
kullanıcının seçtiği renk kalır (`PISI_TEZHIP_THEME_COLOR_KEYS`); Ayarlar'daki renk kutuları Tezhip'in rengini gösterir
(`getPisiCustomizationShownColor`). PNG/PDF dışa aktarma Tezhip'te kâğıt zemin, ince köşeli gölgesiz kartlar ve kesik/noktalı çizgilerle
çizilir (`pisi-map-export.mjs`); bu arada dışa aktarmada hiç çizilmeyen ızgara noktaları düzeltildi (bütün görünümlerde). E2E
`scripts/electron-appearance-e2e.mjs` (harita denetimleri `scripts/e2e-appearance-map.mjs`).

### TD5 · Masaüstü: alt gün cetveli

**Oku:** `renderer/calendar/*`, `shared/task-diary.mjs`.

1. `renderer/calendar/pisi-day-ruler.mjs`: pencerenin altında iki haftalık şerit, ay adı, önceki/sonraki hafta, "Takvimi aç"; işaretler
   `getPisiTaskCalendarSummary`'den; tıklama `openPisiDiaryForDate`; görevler değişince yalnız işaretler güncellenir.
2. Özellik her görünümde vardır, görünüşü temaya uyar; Ayarlar'dan kapatılabilir.

**Kabul:** E2E: güne tıklayınca o günün günlüğü açılır; görev eklenince nokta görünür; kapatılınca yer kaplamaz.

**Yapıldı (09-12-2026, tek PR; kullanıcı kararı: önerilenlerle doğrudan yap):** cetvel `renderer/calendar/pisi-day-ruler.mjs`'tir (saf
kurallar `pisi-day-ruler-core.mjs`: iki haftanın günleri, ay etiketi, işaretler, görünürlük). Pencerenin altında bütün panellerin altında
durur: solda ay ("Kasım 2026", iki ay ya da yıl değişiminde "Kasım – Aralık 2026"), önceki hafta, bu haftanın pazartesisinden başlayan
14 gün, sonraki hafta, bugün görünmezken "Bugün" ve "Takvimi aç" (görev çalışma alanının takvim görünümü). Güne tıklayınca
`openPisiDiaryForDate` o günün günlüğünü açar; açık günlüğün günü seçili görünür. İşaretler takvimin kuralıdır
(`getPisiTaskCalendarSummary` ve günlük günleri): açık görev çizgisi, bugünden önce açık görevi olan günde kırmızı çizgi (gecikmiş),
hepsi bitmişte soluk çizgi, yalnız günlük olan günde nokta; görev değişince günler yeniden çizilmez, yalnız işaretler güncellenir. Gece
yarısı bugün kendiliğinden ilerler. Tezhip'te kâğıt zeminde, üstünde altın çift cetvel, ay ve bağlantılar küçük büyük harf Garamond,
bugün lacivert dolu ve altın halkalı. **Karar:** plan "her görünümde vardır" der, TV7 ise koyu ve açığın değişmemesini ister; ikisini
birden sağlamak için cetvel kullanıcı seçmedikçe Tezhip ile gelir, Koyu ve Açık'ta kapalıdır; Tercihler → Görünüm'deki "Gün cetveli"
satırı onu her görünümde açar ya da kapatır (cihaz ayarı `pisi.dayRuler.v1`, projeye yazılmaz, TV1). Kapalı cetvel yer kaplamaz ve
koyu ile açığın ekran görüntüsü `main` ile piksel piksel aynıdır. Bu arada Tezhip'te 40 px'lik başlık çubuğu yüzünden pencerenin
altında kesilen 8 px düzeltildi. E2E `scripts/electron-day-ruler-e2e.mjs`.

**Değişti (25-12-2026, kullanıcı kararı: cetvel ortalansın):** cetvel üç sütundur: solda ay, ortada önceki hafta, 14 gün ve sonraki hafta
(`.pisi-day-ruler-track`), sağda "Bugün", "Takvimi aç" ve "Günlükler" (`.pisi-day-ruler-links`). Yan sütunlar eşit genişliktedir, böylece
iki hafta pencerenin ortasında durur ve günler ancak bağlantılar daha çok yer istediğinde, gerektiği kadar sola kayar. Dar pencerede eskisi gibi yalnız günler kırpılır.

### TD6 · Masaüstü: Pisi'nin köşesi

> 26-12-2026'da yerini TD10 aldı; aşağısı yapıldığı günün kuralıdır.

`shared/pet-model.mjs` ile masaüstü köşesi (168 px); sağ paneli, harita kontrollerini ve editör kaydırmasını örtmez; pencere dar ise gizlenir;
Ayarlar'dan kapatılabilir.

**Yapıldı (10-12-2026, tek PR):** köşe `renderer/shell/pisi-pet-corner.mjs`'tir (saf kurallar `pisi-pet-corner-core.mjs`). Pencerenin sağ
alt köşesinde, gün cetvelinin sağ ucunda 168 px'lik çeyrek dairedir: kenarı altın çift çizgi, içi `surface-2`, arkada kemerli niş;
ekran okuyucu için "Pisi" adlı bir düğmedir. Ne oynayacağına telefondaki gibi `shared/pet-model.mjs` karar verir; kare dizisi
`assets/pet/`'tedir (docs'taki yer tutucunun kopyası), JSON'u çalışma anında okunur ve kareler CSS `steps()` ile oynar, yani sözleşmeye
uyan yeni bir görsel kod istemez (TV9). Tıklayınca `happy` oynar, hiçbir yere götürmez (K8); bu pencerede tamamlanan görev de sevindirir
(senkronla gelen ve yeni ya da yeniden adlandırılan görev sevindirmez). Pencerede bir tıklama ya da tuş uyuyan Pisi'yi uyandırır. Pencere
görünmezken ya da başka uygulama öndeyken zamanlayıcı kurmaz ve kareler durur; hareket azaltmada tek kare durur (TV5). **Kararlar:**
köşe gün cetvelinin parçasıdır, cetvel yokken (Koyu ve Açık'ta kullanıcı açmadıkça) köşe de yoktur, böylece TV7 kendiliğinden korunur.
Örtmeme kuralı yer ayırarak sağlanır: köşe açıkken sağ panel altta köşe kadar boşluk bırakır (liste ve takvim köşenin üstünde biter),
cetvel sağda köşe kadar boşluk bırakır; harita ve editör sağ panelin solunda bittiği için köşeye hiç değmez. Pencere 1280 × 700'den
küçükse (iki hafta, "Bugün" ve "Takvimi aç" köşenin yanına sığmaz ya da sağ panelin listesine yer kalmaz) köşe gizlenir ve boşluk
kalkar. Tercihler → Görünüm'de "Gün cetveli"nin altında "Pisi'yi göster" (varsayılan açık; cihaz ayarı `pisi.pet.v1`, projeye
yazılmaz, TV1). E2E `scripts/electron-pet-corner-e2e.mjs`.

### TD7 · Masaüstü: pencereler

TD6'dan sonra eklendi (10-12-2026, kullanıcı onayı). Açılan bütün pencereler tek bir Tezhip kabuğunda: Quick Add, görev ayrıntısı, komut paleti,
global arama, çalışma merkezi (Ayarlar, Tercihler ve öteki sekmeler), Bases-lite, sürüm geçmişi, dışa aktarma, proje ekleme ve cihaz eşleştirme.
Kâğıt sayfa, küçük köşeler ve üst kenarda altın çift çizgi; Garamond başlık ve altında ince çizgi; yuvarlak kapatma düğmesi; içeride kart yok
(bölümler çizgiyle ayrılır); birincil düğme mürekkep hap (§3.1); odak halkası lacivert. Ayarlar'da İngilizce kalan metinler çevrilir.

**Yapıldı (10-12-2026, tek PR):** ortak kurallar `styles/56-windows.css`'teki (13-12-2026'ya dek `58-workspaces-platform.css`) "Tezhip windows" bölümündedir; global arama
`styles/50-productivity.css`'te, görev ayrıntısı, proje ekleme, senkron, tercih düğmeleri, editör komutları ve rozetler kendi tembel CSS'lerinde.
Birincil düğmenin renkleri §3.2'deki üçlüdür: `--pisi-theme-primary` / `-on-primary` / `-primary-edge` (açıkta mürekkep, gecede lacivert); kâğıt
renkli boşluk ve altın halka `box-shadow` ile çizilir. İkincil düğmeler metin renginde çerçeveli hap, tehlikeli olanlar zencefre; devre dışı
düğme okunur kalır (soluk metin, kesik kenar). Seçili sekme lacivert ve altı çizgili; Tercihler'in grup başlıkları Garamond küçük büyük harf;
aç/kapa düğmesi açıkken lacivert dolu. Quick Add ve görev ayrıntısı kendi `--pisi-quick-modal-*` değişkenlerini Tezhip'ten alır. Chromium'un
turuncu varsayılan odak halkası Tezhip'te lacivert olur (`:focus-visible` `outline-color`). **Düzeltmeler (her görünümde):** görev ayrıntısı
uzun bir "Yer" seçeneğinde yana kayıyordu (alan tek daralabilir sütun, `min-width: 0`); Tercihler'deki "Editor commands", "LaTeX support",
".. commands", açıklamaları ve On/Off ile "Add badge" Türkçe değildi (`Editör komutları`, `LaTeX desteği`, `Etkin`/`Kapalı`, `Rozet ekle`).
**Kararlar:** pencere arkasındaki bulanıklık Tezhip'te kalkar (yalnız `overlay` rengi); Quick Add başlığındaki turuncu ikon Tezhip'te
gizlenir; Koyu ve Açık önizleme kartlarındaki turuncu kasıtlıdır (o görünümlerin rengidir). E2E `scripts/electron-tezhip-windows-e2e.mjs`:
her pencere iki Tezhip görünümünde çift çizgi, Garamond başlık, yalnız palet renkleri, 4.5:1 metin ve 3:1 alan kenarı, mürekkep hap ve yana
kaymama; Koyu'da çerçeve değişmez.

### TD8 · Masaüstü: Sheet ve Paint

Sheet'in turuncu sütun/satır başlıkları, ızgarası, seçimi, formül çubuğu, sütun menüsü, görünüm kuralları ve koşullu renk pencereleri, Rollup
bloğu; Paint'in tuval çerçevesi ve araç çubuğu Tezhip'e geçer. Tuvalin beyaz zemini kalır (çizim rengi). Koyu ve Açık değişmez (TV7;
düz temalar sonra kaldırıldı, bkz. [`docs/theme-removal-plan.md`](theme-removal-plan.md)).

**Yapıldı (10-12-2026, tek PR):** Sheet ve Canvas kuralları `styles/70-components.css`'in sonundaki "Tezhip Sheet and Paint" bölümünde, araç
çubuğu açılır pencereleri (renk, şekil, kalem boyu, tablo, formül) `styles/65-toolbar.css`'in araç çubuğu bölümünde, Rollup `styles/59-platform.css`'te
(üçü 13-12-2026'ya dek `65-shared-ui.css` ve `58-workspaces-platform.css`'teydi)
Rollup kurallarının hemen altındadır. Sheet cetvelli bir defter gibidir: ince çizgiler, sıcak bantta Garamond sütun harfleri ve satır numaraları,
seçili başlık ve etkin hücre lacivert; formül çubuğundaki `fx` lacivert italik Garamond. Sütun menüsü, görünüm kuralları ve Rollup düzenleyicisi
TD7'nin pencere çerçevesini (altın çift çizgi) taşır; hücre menüsü ve değer seçicileri düz kâğıt menüdür; grup başlıkları Garamond küçük büyük harf.
Rollup bloğu parlayan kart yerine solunda altın çift çizgi olan kâğıt nottur. Tuval beyaz kalır, ince çerçeve ve seçiliyken lacivert halka alır.
**Kararlar:** koşullu renkler kullanıcının seçtiği tonlardır, Tezhip'te de aynı kalır; formül başvuru kipindeki seçim (Koyu'da mavi) Tezhip'te
yeşil `map-stream` tonudur. **Düzeltmeler:** Tezhip'te editör bütün olarak kaydığı için (TD3) Sheet'in yapışkan başlık ve arama satırı yapışkan
araç çubuğunun üstüne biniyordu; Sheet ve Canvas blokları Tezhip'te kendi katmanlarını tutar (`isolation: isolate`). Açık temada beyaz üstünde
beyaz kalan üç şey artık görünür: koşullu renkler (açık temanın hücre zemini onları eziyordu), Sheet/Canvas başlığı ve sütun menüsünün eylemleri.
E2E `scripts/electron-tezhip-sheet-e2e.mjs` (ölçüm `scripts/e2e-tezhip-measure.mjs`, TD7 E2E'si de onu kullanır): iki Tezhip görünümünde
dokuz yüzey yalnız palet renkleri, 4.5:1 metin ve 3:1 alan kenarı; Garamond başlıklar, lacivert etkin hücre, beyaz tuval, araç çubuğunun altından
geçen arama satırı; Koyu'da turuncu Sheet; Açık'ta koşullu renkler, başlık ve menü eylemleri.

### TD9 · Masaüstü: Bases ve yapılandırılmış görünümler

Bases ve yapılandırılmış görünümler (tablo, kart, pano) ile sağ panelin Özellikler, Zihin haritası, Etiketler, Bağlantılar ve Arama sekmeleri ve
görev çalışma alanının başlıkları Tezhip'e geçer. Bittiğinde Tercihler'deki Tezhip kartlarından "Geliştiriliyor: bazı yüzeyler henüz…" notu kalkar.

**Yapıldı (10-12-2026, tek PR):** Bases ve özellik kuralları `styles/56-windows.css`'te TD7'nin "Tezhip windows" bölümünün sonunda
("Tezhip Bases and node properties"), Etiketler sekmesi `styles/30-shell-panels.css`'te sağ panel kurallarının altında, Arama ve Bağlantılar
sekmeleri `styles/50-productivity.css`'te global aramanın Tezhip kurallarının altında; tembel CSS'teki yüzeyler kendi dosyalarındadır: görev
çalışma alanı `renderer/tasks/pisi-task-panel.css`, Zihin haritası sekmesi `renderer/map/pisi-map-right-panel.css`. Kayıtlar (Bases kartları,
özellik satırları, etiket sonuçları, bağlantılar, arama sonuçları, Kanban/zaman çizelgesi görevleri, ilerleme rakamları) dolu kart yerine
sayfada ince çizgiler arasındadır; adlar ve başlıklar Garamond, grup başlıkları (tablo başlıkları, bağlantı bölümleri, Kanban sütunları,
takvim gün adları) Garamond küçük büyük harf; alanlar kâğıt üstünde güçlü kenarlı, eylemler kutusuz lacivert, menüler düz kâğıt menü.
Çalışma alanının "Görevler" başlığı yan paneldeki gibi Garamond ve altı çizgili; takvim ince ızgara, bugün seçili tonda; zaman çizelgesi
işaretleri lacivert, gecikenler zencefre. Masaüstünde "pano" görünümü yoktur (Bases'te tablo ve kart). Tercihler'deki Tezhip kartlarından
"Geliştiriliyor…" notu kalktı. **Düzeltmeler (Açık):** beyaz üstünde okunmayan Bases not bağlantıları ve senkron açıklamaları
(`pisi-error.md` §5n), özellik silme düğmesi, şablon sayısı, Etiketler sonuçlarının not adı ve grup başlığı, boş Bağlantılar bölümü, görev
panelinin "Görev ekle" düğmesi ve kart etiketleri artık 4.5:1; özellik tür seçicisinde alan boyunca tekrarlanan ok (açık temanın `background`
kısaltması `background-repeat`'i sıfırlıyordu) Açık ve Tezhip'te tektir. E2E `scripts/electron-tezhip-panels-e2e.mjs`: iki Tezhip görünümünde
15 yüzey yalnız palet renkleri, 4.5:1 metin, 3:1 alan kenarı, yana kaymama, Garamond başlıklar ve sayfadaki kayıtlar; Koyu'da renkler aynı;
Açık'ta düzeltilen dokuz öğe 4.5:1. Masaüstü Tezhip fazları (TD1–TD9) bununla tamamlandı.

### TD10 · Masaüstü: Pisi cetvelin çizgisinde

**Yapıldı (26-12-2026, kullanıcı isteği; TD6'nın köşesinin yerine):** 168 px'lik köşe ve ona ayrılan yer kalktı; cetvel ve sağ panel tam
genişliktedir. `renderer/shell/pisi-pet.mjs` (`#pisi-pet`, saf kurallar `pisi-pet-core.mjs`) pencerenin eni boyunca cetvelin üst çizgisine
oturan, yer kaplamayan bir katmandır; yalnız kedinin gövdesi tıklama alır. **Kararlar:** Pisi harita ve editörün altındaki yaklaşık 50 px'in
üstünden geçer; harita kontrolleri onun üstündedir (`z-index` 19 ve 20), not, Gezgin, sağ panel sekmeleri, görev çalışma alanı ve Günlükler
altta 54 px boşlukla ondan kurtulacak kadar kayar (TV6). Tutulduğunda bütün panellerin üstündedir. Üstüne tıklamak editörün odağını almaz.
Pencere boyutu sınırı kalktı. Tercihler'deki satır "Pisi": Misket, Van, Kapalı (`pisi.pet.v1`; eski `on` Misket'tir, `off` kapalı kalır).
E2E `scripts/electron-pet-e2e.mjs`.

---

## 5. Kapsam dışı

- Pet'in büyümesi, seviyeleri, ödül ya da seri (streak) sistemi; pet'in projeye yazılan durumu.
- Masaüstünde TD2–TD9 dışında kalan yüzeyler değişkenleri aldıkları ölçüde uyar; kalan farklar `pisi-error.md`'ye yazılmaz, bu belgeye
  "sonraki iş" olarak eklenir. (Pencereler TD7, Sheet ve Paint TD8, Bases ve yapılandırılmış görünümler TD9 ile bu listeden çıktı.)
