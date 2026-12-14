# Pisi — Koyu ve Açık temanın kaldırılması (yalnız Tezhip)

Durum: plan onaylandı (12-12-2026; R3: varsayılan Tezhip, R8: Sistem seçeneği kapsam dışı). TK0–TK4 tamam (13-12-2026). TK3'te bütün bundle'lar (`90-themes`, `00-foundation`, `10-shell-map-panels`, `40-editor`, `50-productivity`, `58-workspaces-platform`, `65-shared-ui`, `92-compatibility`, `105-feature-polish`) ve tembel CSS'ler temizlendi.

Kullanıcı kararı (12-12-2026): masaüstündeki düz **Koyu** ve **Açık** görünümler kaldırılır, yalnız Tezhip görünümleri kalır. Bu plan
`docs/design-plan.md`'nin (Tezhip) devamıdır; oradaki kurallar (TV1–TV6, TV8, TV9) geçerlidir, TV7 bu planla kalkar (§2).

---

## 0. Çalışma biçimi

- Her faz ayrı bir PR'dır; PR başlığı Conventional Commits, açıklamada faz kimliği (ör. `TK1`) ve neyin nasıl sınandığı yazılır.
- `npm run validate` ve `xvfb-run -a npm run test:e2e` geçer. TK3 fazlarında §3.3'teki görünüm parmak izi de değişmez.
- Her faz `pisi-update.md`'ye tarihli girişle yazılır. Bulunan ama çözülmeyen hata `pisi-error.md`'ye girer.
- Yeni ya da değişen kullanıcı metinleri TR ve ENG locale'lerine eklenir.

## 1. Bağlam

### 1.1 Bugünkü yapı

- **Masaüstü:** görünüm = tema + süs (`renderer/shell/pisi-skin-core.mjs`, tercih `pisi-customizations.mjs`).
    - Tema: `data-pisi-theme` (`dark` | `light`), cihaz ayarı `pisi.theme.v1`.
    - Süs: `data-pisi-skin='tezhip'`, cihaz ayarı `pisi.skin.v1`.
    - Tercihler'de dört seçenek vardır:

        | Seçenek     | Tema    | Süs      |
        | ----------- | ------- | -------- |
        | Koyu        | `dark`  | —        |
        | Açık        | `light` | —        |
        | Tezhip      | `light` | `tezhip` |
        | Tezhip gece | `dark`  | `tezhip` |

    - Yeni kurulumun varsayılanı Koyu'dur.
- **Tezhip düz temaların üstüne kuruludur:**
    - Tezhip, Açık temanın kurallarını (`styles/` ve tembel CSS'te ~555 `data-pisi-theme='light'` seçicisi, 415'i
      `styles/90-themes.css`'te) değişkenleri ezerek kullanır.
    - Tezhip gece, koyu temanın temel kurallarını (seçicisiz kökler) kullanır.
    - Tezhip'in kendi kuralları ~700 `data-pisi-skin='tezhip'` seçicisidir.
    - Yalnız düz Açık'ta çalışan, `:not([data-pisi-skin='tezhip'])` korumalı 28 kural vardır (`90-themes.css` 24,
      `renderer/tasks/pisi-task-panel.css` 4).
- **Temaya bağlı başka kurallar:**
    - Gün cetveli ve Pisi'nin köşesi, kullanıcı seçmedikçe yalnız Tezhip'te görünür (`isPisiDayRulerShown(preference, skin)`, TV7).
    - Tezhip'in kendi tema rengi varsayılanları `PISI_TEZHIP_THEME_COLOR_KEYS`'tedir. Koyu ve Açık'ın varsayılanları
      `PISI_THEME_DEFAULT_COLORS`'tadır.
    - Temaya göre dallanan JS `isPisiLightTheme()` kullanır (ikon seti, harita dışa aktarma).
- **Mobil:** zaten yalnız Tezhip'tir (TM1). Tema seçeneği Sistem / Açık / Koyu'dur ve üçü de Tezhip'in gündüz ve gece renkleridir. Bu
  planda mobilde bir şey değişmez.

### 1.2 Önemli sonuç

Seçenekleri kaldırmak kolaydır, ama düz temaların CSS'ini silmek kolay değildir: Tezhip o kurallara dayanır. Bu yüzden iş ikiye ayrılır:

1. Önce kullanıcıya görünen seçim kalkar. Kod olduğu gibi çalışır, yalnız iki görünüm seçilebilir.
2. Sonra kod sadeleşir: önce ölü kod silinir, sonra Tezhip'in dayandığı kurallar Tezhip'in kendi kurallarına katlanır. Bu, görünümün
   değişmediğini ölçen bir testle yapılır (§3.3).

## 2. Kararlar (öneri; PR incelemesinde değiştirilebilir)

| No  | Karar                                                                                                                                                                                                                                                                                                     |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | İki görünüm kalır: **Tezhip** (gündüz) ve **Tezhip gece**. Adları değişmez.                                                                                                                                                                                                                               |
| R2  | Geçiş cihaz ayarıdır, projeye hiçbir şey yazılmaz (TV1). Kayıtlı ayar şöyle eşlenir: `light` → Tezhip, `dark` → Tezhip gece, Tezhip seçenekleri aynen kalır. Böylece herkes kendi gündüz ya da gece tercihine en yakın görünümde açılır.                                                                  |
| R3  | Yeni kurulumun varsayılanı **Tezhip**'tir (gündüz, kâğıt zemin).                                                                                                                                                                                                                                          |
| R4  | `data-pisi-theme` adı ve değerleri (`light` / `dark`) kalır ve artık Tezhip'in gündüz/gece anahtarı olur. Adını değiştirmek ~560 seçiciye dokunur ve hiçbir şey kazandırmaz. `data-pisi-skin='tezhip'` her zaman konur. İlk boyamada düz temanın görünmemesi için `index.html` kökünde de baştan yazılır. |
| R5  | Gün cetveli ve köşe artık her zaman Tezhip'tedir. Varsayılanları açıktır. "Gün cetveli" ve "Pisi'yi göster" tercihleri kalır ve kullanıcının önceden verdiği "kapalı" kararı korunur.                                                                                                                     |
| R6  | Kullanıcının seçtiği tema renkleri (customizations) korunur. Koyu ve Açık'ın varsayılan renk takımları, Tezhip'in varsayılanlarına katlanır.                                                                                                                                                              |
| R7  | TV7 ("Koyu ve Açık değişmez") kalkar. Yerine **TV10** gelir: TK2 ve TK3, Tezhip ve Tezhip gecenin görüntüsünü değiştirmez. Bu, §3.3'teki parmak iziyle gösterilir.                                                                                                                                        |
| R8  | Masaüstüne "Sistem" seçeneği (işletim sisteminin gündüz/gece ayarını izlemek) bu planın kapsamında değildir. İstenirse TK1'e küçük bir ek olarak alınabilir: mobildeki gibi Sistem / Tezhip / Tezhip gece.                                                                                                |

## 3. Fazlar

### TK0 · Planı repoya ekle

Bu belge. Kod değişmez.

### TK1 · Seçim kalkar (davranış)

- **Tercihler:** Görünüm satırında yalnız Tezhip ve Tezhip gece kalır (`PISI_APPEARANCES`). "Koyu" ve "Açık" etiketleri locale'lerden
  çıkar.
- **Açılış:** Kayıtlı ayar R2'ye göre okunur ve yeni biçimde yazılır. Bilinmeyen değer ve ilk açılış R3'e göre Tezhip olur.
  `data-pisi-skin='tezhip'` `index.html`'de baştan durur (R4).
- **Gün cetveli ve köşe:** `isPisiDayRulerShown` süsü artık sormaz, varsayılanı açıktır (R5).
- **Testler:**
    - `scripts/electron-appearance-e2e.mjs` yeniden yazılır. Eski her ayarın (`dark`, `light`, `tezhip`+`light`, `tezhip`+`dark`, yok,
      bozuk) doğru görünümde açıldığını ve yeniden açılışta korunduğunu sınar. İlk boyamada `data-pisi-skin`'in yerinde olduğunu da sınar.
    - `tests/skin-core.test.mjs` ve `tests/theme-preferences.test.js` yeni kurala geçer. Regex okuyan kısımları dokunulduğu için davranış
      testine çevrilir (`CLAUDE.md` kural 3).
    - Gün cetveli E2E'si (`electron-day-ruler-e2e.mjs`) varsayılanın açık olduğunu sınar.
- **Sonuç:** Kullanıcı yalnız Tezhip görür. Düz temaların kuralları ölü kod olarak durur, zararsızdır.

### TK2 · Ölü kod (JS ve korumalı CSS)

- **Silinecekler:**
    - Süsün ayrı tercihi (`pisi.skin.v1` okuma ve yazma; bir sürüm boyunca yalnız TK1'in geçişi için okunur), `normalizePisiSkin`'in
      seçenek mantığı ve `isPisiTezhipThemeColor`'ın `skin` dalı.
    - Yalnız düz Açık'ta çalışan, `:not([data-pisi-skin='tezhip'])` korumalı 28 kural.
    - `body.light-theme` / `pisi-light-theme` sınıfları, onları okuyan bir kural kalmadıysa.
    - Koyu ve Açık'ın varsayılan renk takımı (R6).
- Yeni bir dışa aktarılan ad çıkar ya da adı değişirse `renderer/module-manifest.json` güncellenir.
- **Sınama:** §3.3'teki parmak izi TK1 sonundaki parmak iziyle aynıdır (TV10).

### TK3 · CSS katlama (bundle bundle)

Amaç, Tezhip'in kurallarını tek katmana indirmektir. Bugün bir yüzeyin rengi üç kuralın yarışıyla belirlenir: koyu temel → Açık kuralı
→ Tezhip kuralı. Hedefte tek kural kalır:

- Gündüz ve gecenin ortak kuralı `data-pisi-theme` olmadan yazılır.
- Gündüz ve gece arasında yalnız değişken farkı kalır (`styles/90-themes.css`'te iki değişken takımı).
- Ezilen her eski kural silinir.

Kurallar:

- Her bundle ayrı bir PR'dır (sırayla `90-themes`, `00-foundation`, `10-shell-map-panels`, `40-editor`, `50-productivity`,
  `58-workspaces-platform`, `65-shared-ui`, `92-compatibility`, `105-feature-polish`, sonra tembel CSS'ler).
- Özgüllük değişeceği için her PR §3.3'teki parmak iziyle sınanır: görüntü değişmez (TV10).
- `styles/README.md`'nin kuralları (`!important` yok, bundle'lar arası yinelenen kök seçici yok) geçerlidir.
- CSS'i okuyan eski regex testleri dokunulan bölüm için davranış testine çevrilir ya da düz temaya ait olanlar silinir. Etkilenmesi
  beklenen testler: `calendar-light-dock-visibility`, `light-map-node-selection`, `map-edge-menu`, `map-personalization`,
  `mindmap-focus-menu`, `node-properties-surfaces`, `project-action-icons`, `property-templates-workspace`, `rollup-controls`,
  `bases-lite-dialog`, `tutorial`.

Her bundle iki adımda katlanır:

1. **Ezilen bildirimler silinir.** Bir bildirim, yalnız Tezhip'te (süs her zaman açık, tema gündüz ya da gece) hiçbir öğede
   kazanamadığı gösterildiğinde silinir. Bunu yapısal bir çözümleme gösterir: bildirimin seçicisinin eşleştiği her öğeye eşleşen
   (seçicisi aynı ya da daha geniş olan), aynı özelliği yazan ve basamakta onu geçen (katmanı, özgüllüğü ya da sırası üstün) bir
   Tezhip ya da tema kuralı vardır. Kısaltmalar uzun adlarına açılır; `@media` koşulu farklı olan kural sayılmaz; tembel CSS yalnız
   kendi dosyasındaki bildirimi geçer (yüklenmeden önce de doğru kalsın diye). Kanıtlanamayan bildirim kalır. Sonra §3.3'teki parmak
   izi `main` ile karşılaştırılır.
2. **Kalan gündüz kuralları değişkene çevrilir.** Tezhip gündüzün hâlâ kullandığı Açık kuralları (`html[data-pisi-theme='light'] …`)
   gündüz ve gece için iki değişken takımına taşınır ve kural tema koşulsuz yazılır.

> TK3'ten sonra `scripts/css-theme-cleanup.mjs` ve `css-cascade-core.mjs`'in yalnız ona ait parçaları (`dead`, `fold`, `regate`,
> `PISI_REGATE_FACTS`) temizlikte kalktı (`docs/cleanup-plan.md` CL6); aşağıdaki komutlar git geçmişindeki araç içindir.

Çözümleme `scripts/css-cascade-core.mjs`'tedir (saf; `tests/css-cascade-core.test.mjs`), komut satırı `scripts/css-theme-cleanup.mjs`:

```bash
node scripts/css-theme-cleanup.mjs dead styles/90-themes.css           # 1. adım: ezilen bildirimleri listeler
node scripts/css-theme-cleanup.mjs fold styles/90-themes.css --dom <parmak-izi-klasörü>   # 2. adım: katlanabilenleri listeler
```

`--apply` ikisini de uygular (ardından `npx prettier --write styles`). `--dom` §3.3'ün parmak izi klasörüdür; gerçek öğelerin
etiketlerini ve sınıflarını oradan, sınıfların nerede birlikte yazıldığını ve hangi etiketlerde durduğunu `index.html` ile
`renderer/` kaynağından okur.

İkinci adımda bir Açık bildirimi (L) **temeline** (B) katlanır: aynı öğeyi seçen (aynı özne), aynı özelliği yazan, tema koşulsuz ve
basamakta L'nin altında duran katmanlı kural. B yerinde kaldığı için gece değişmez. Gündüz yalnız B ile L arasında aynı öğeye
değebilecek başka bir gündüz kuralı yoksa değişmez; araç bunu seçicilerin birlikte bir öğede bulunup bulunamayacağından karar verir
(kimliğin etiketi, sınıfın etiketi, birlikte yazılan sınıflar; sonradan `classList` ile eklenen sınıf her şeye değebilir). Katlama üç
biçimdedir: B zaten gündüz değerini yazıyorsa L yalnız silinir; B gece hiç kazanamıyorsa gündüz değerini alır; yoksa B
`var(--pisi-tone-<özne>-<özellik>)` okur ve iki değer `90-themes.css`'in Tezhip gündüz ve gece takımlarına yazılır. Kökün altında
değişen bir değişkeni okuyan değer köke taşınmaz. Bir seçici listesi ya bütün olarak katlanır ya da hiç (bundle'lar arası yinelenen kök
seçici yasağı).

`90-themes.css` ilk sonucu (13-12-2026): seçici başına sayılan 433 Açık bildiriminden 19'u katlandı (17 ton değişkeni, 2 silme);
414'ü bu yöntemle kanıtlanamadı (çoğunda B ile L arasında aynı öğeye değebilecek gündüz kuralları vardı ya da B yoktu).

**Yerinde Tezhip kapısı (yüzey yüzey, 13-12-2026).** Kalanlar temele taşınmaz, kendi yerinde Tezhip kuralı olur: kural
`html[data-pisi-theme='light'] X` iken `html[data-pisi-skin='tezhip'] X` yazılır. İki kapının özgüllüğü aynıdır ve kural yerinde
kalır, süs her zaman açık olduğu için gündüz yapı gereği değişmez. Kural artık gece de uygulanır; bu yüzden her bildirim
`var(--pisi-tone-…)` okur: gündüz değeri Açık değeridir, gece değeri gecenin önceden gösterdiğidir. Gece o özelliği hiçbir kural
yazmıyorsa gece değeri `initial`'dır (geçersiz değişken: bildirim yokmuş gibi `unset` olur; özel özelliklerde kullanılmaz).

Gece değeri gerçek öğelerden okunur, tahmin edilmez:

- Parmak izi (§3.3) her yüzeyin işaretlemesini (`dom`), atalarının açılış etiketlerini (`chain`) ve yüklü stil dosyalarını (`sheets`)
  da yazar. Araç gece yüzeylerini başsız Chromium'da yeniden kurar ve seçicileri orada eşleştirir.
- L'nin eşleştiği her öğe için L'nin altındaki, öğeye eşleşen gece kuralları okunur (durum sözde sınıfları ayrılarak). L her
  uygulandığında uygulanan (durumları ve `@media`'sı L'ninkinin içinde) en üstteki kural ve ondan üstteki her aday aynı değeri
  yazmalıdır; kısaltmalar uzun ad başına okunur. Bütün öğeler aynı değerde birleşmelidir.
- Bir seçici listesi seçici seçici planlanır ve aynı yerde birkaç kurala bölünebilir. Aynı uzun adı yazan bildirimler birlikte
  taşınır. Yeni Tezhip seçicisi `styles/`'ta zaten varsa taşınmaz (yinelenen kök seçici yasağı).
- Elle incelenip L'den ayrıldığı gösterilen rakipler `PISI_REGATE_FACTS`'tedir (`scripts/css-theme-cleanup.mjs`).

**Rakip bölmesi.** Geceyi yalnız bazen değiştiren rakipler (L'nin altında kalan hover, odak, `.active` gibi kurallar ya da öğelerin bir
kısmına değen gece kuralları; L ile hiç görülmeyen ama L'nin öznesinin ilk adını taşıyan varyantlar da, örneğin `.x.active`) L'yi
durdurmaz. L'nin her uygulandığında uygulanan en üstteki rakip dinlenme gecesini verir; ondan üstteki her rakip R için L'nin hemen
ardına, R'nin basamaktaki sırasıyla `L:where(R)` kuralı yazılır: gündüz L'nin değerini, gece R'nin değerini taşır. `:where()`
özgüllük eklemediği için bu kurallar öbür kurallara karşı L'nin yerinde durur, kendi aralarında da R'ler gibi sıralanır. Başka
`@media` altındaki, eşleştirilemeyen ya da sözde öğesi yerleştirilemeyen rakip bildirimi yerinde bırakır.

**Geri dönüş değeri.** Gece değeri ancak öğede çözülebiliyorsa (`inherit` gibi CSS-wide anahtar sözcük ya da kökün altında değişen
bir değişken) bildirim `var(--pisi-tone-…, <gece>)` yazılır ve gece tonu `initial`'dır; geçersiz ton geri dönüşü öğede çözer.

**Uzun ad bölmesi.** Gece bir kısaltmanın yalnız bazı yanlarını yazıyorsa (örneğin yalnız `border-left`) bildirim uzun adlarına
bölünür ve her uzun ad ayrı planlanır.

**Yinelenen kök seçici.** Yazılacak seçici `styles/`'ta zaten varsa bildirim, arada aynı uzun adı yazan kural yoksa (ya da o kural
ayrı öğelerdeyse ya da aynı gündüz değerini yazıyorsa) o kurala katılır. Gece değeri olmayan (`initial`) tonlar değerleriyle
adlandırılır ve paylaşılır (`--pisi-tone-day-text`, `--pisi-tone-day-ffffff`).

Durumlar ayrıca sınanır: `scripts/css-theme-states.mjs` her yüzeyi (gündüz ve gece) önceki ve sonraki CSS ile kurar, değişen
kuralların eşleştiği öğeleri CDP ile dinlenme, hover, odak (`focus` + `focus-visible`, atalarda `focus-within`) ve basma
durumlarına sokar (geçişler ve animasyonlar kapalı) ve öğenin, `::before`'unun ve `::after`'ının parmak izi özelliklerini
karşılaştırır. Bilerek bozulan bir gece tonunu (1 birim) ve yalnız hover'da görünen bir kuralı yakaladığı denetlendi.

```bash
node scripts/css-theme-cleanup.mjs regate styles/90-themes.css --dom <parmak-izi> [--apply]   # sonra npx prettier --write styles
node scripts/css-theme-states.mjs --dom <parmak-izi> --before <main checkout'u>
```

**Tembel CSS.** Tembel dosyalar (`renderer/**/*.css`) katmansızdır ve yüklendiklerinde her katmanlı kuralı geçer; birbirlerine
karşı sıraları yükleniş sırasıdır, yani belirsizdir. Bu yüzden ilk adımda tembel bir bildirimi yalnız kendi dosyasındaki bir kural
geçebilir. İkinci adımda tembel bir Açık kuralının gece adayları katmanlı kurallar (hep altında) ve kendi dosyasındaki kurallardır;
başka bir tembel dosyadaki gece kuralı ondan daha özgül değilse ve öğelerine değebiliyorsa bildirim yerinde kalır. `:root[…]`
kapısı `:root[data-pisi-skin='tezhip']` olur (özgüllük aynı). Durum denetimi de değişen tembel kuralların öğelerini sınar.

İlk sonuç (13-12-2026): 414 bildirimden 211'i (74 kural) Tezhip kapısına geçti. Parmak izi `main` ile birebir aynı (4 dosya, 74 yüzey),
durum denetimi 250 değişen seçicide 5.472 öğe durumunu aynı buldu. Kalan 203'ün o günkü nedenleri:

| Neden                                                                                                                                     | Sayı | Sonraki adım                                                            |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ---- | ----------------------------------------------------------------------- |
| Görülmeyen yüzey (E2E'lerin açmadığı: kısayol satırları, sekme yeniden adlandırma alanı, harita bağlam menüsü, Sheet tür düzenleyicisi …) | 128  | Parmak izi E2E'leri bu yüzeyleri de açacak, sonra araç yeniden çalışır. |
| Geceyi durumla değiştiren rakip (hover, odak; örneğin `.project-action-btn:hover`)                                                        | 35   | Durum kuralı elle yazılır.                                              |
| Görülmeyen varyant                                                                                                                        | 12   | Elle incelenir; ayrıysa `PISI_REGATE_FACTS`'e yazılır.                  |
| Yerel değişken okur                                                                                                                       | 8    | Elle.                                                                   |
| Öğeler farklı gece değeri görür                                                                                                           | 7    | Seçici bölünür.                                                         |
| CSS-wide anahtar sözcük, gece yalnız bazen ya da kısmen yazılır, okunamayan değer                                                         | 13   | Elle.                                                                   |

İkinci sonuç (13-12-2026): kalan 203 bildirimin hepsi kalktı, `90-themes.css`'te Açık kapılı kural yok:

- 163'ü Tezhip kapısına geçti (159'u araçla, 4'ü elle: `.pisi-ribbon-split-arrow` kenar renkleri, seçicisi zaten var olan bölme
  kuralına katıldı); 69 bölme kuralı yazıldı.
- 34'ü hiçbir kodun üretmediği sınıflardaydı ve silindi (`panel-placeholder`, `pisi-excel-toolbar-controls`, `pisi-third-kanban-card`
  ve yalnız çağrılmayan `buildPisiRich/Paint/ExcelToolbarControls`'ün ürettiği `pisi-word-*`).
- 6'sı hiç etki etmiyordu ve silindi: `58-workspaces-platform.css` ve `65-shared-ui.css`'teki daha özgül Tezhip kuralları her zaman
  geçiyordu, geçmedikleri uzun adlar da temel kuralın yazdığı ilk değerdi (yükleniyor yazıları, Sheet görünüm kuralı düğmesi,
  özellik satırı seçimi, not seçici özeti).

Görülmeyen yüzeyler için yeni parmak izi E2E'si `scripts/electron-appearance-rare-e2e.mjs` (21 yüzey: onay penceresi, Markdown
kaynağı, kısayollar, geçmiş, şablonlar, sekme ve Gezgin'de yeniden adlandırma, eğik çizgi menüsü, Sheet hücre düzenleyicileri ve
seçenekleri, Rollup, özellikler, harita ve kart bağlam menüleri, kart adı, seçim özelleştirme). Parmak izi `main` ile birebir aynı (5
dosya), durum denetimi de aynı buldu.

**`00-foundation.css` (13-12-2026).** Bundle'da Açık kapılı kural yoktu; yalnız 1. adım uygulandı. Tezhip'te hiçbir öğede
kazanamayan 60 bildirim silindi (11 kural bütün olarak gitti: pencere düğmelerinin, Gezgin satırının ve proje eylem düğmesinin hover'ı, seçili
Gezgin satırı, gün cetvelinin gün işaretleri, seçili günü ve hover'ı, dar pencerenin `#main-layout` sütunları). Çoğunu Tezhip pencere çerçevesinin kuralları geçiyordu;
`#right-panel`'in `display: grid`'ini ise temadan bağımsız olarak `50-productivity.css`'teki `display: flex` geçiyordu. Bu ölü
bildirimleri regex ile arayan iki eski test iddiası (`calendar-links-layout`, `project-action-icons`) kaldırıldı. Parmak izi `main` ile
birebir aynı (5 dosya), durum denetimi de aynı buldu.

**`10-shell-map-panels.css` (13-12-2026).** Bu bundle'da da Açık kapılı kural yoktu; Tezhip'te hiçbir öğede kazanamayan 134 bildirim
silindi (17 kural bütün olarak: sekmelerin, harita yakınlaştırma düğmelerinin, etiket seçicinin ve etiket sonuçlarının hover'ı, seçili
sekme, seçili ve hub harita kartının başlığı, harita açıklamasının gizlendiği temel kural, dışa aktarma düğmesi). Kullanıcının seçtiği
renkler etkilenmez: harita kartı başlığının rengi `40-editor.css`'teki `.map-node-title` kuralından (aynı özgüllük, sonraki bundle) ve
bağlantı kalınlığı Tezhip'in `.map-edge` kuralından yine aynı değişkenlerle (`--pisi-map-node-title-color`,
`--pisi-map-edge-stroke-width`) gelir; iki eski regex testi bu kurallara yöneltildi. Parmak izi `main` ile birebir aynı (5 dosya),
durum denetimi de aynı buldu.

**`40-editor.css` (13-12-2026).** Tezhip'te hiçbir öğede kazanamayan 34 bildirim silindi (2 kural bütün olarak: renk kutusunun ve
"Varsayılanlara dön" düğmesinin hover'ı). Aralarında `:root`'taki eski harita renkleri ve `--pisi-node-header-color` var:
Tezhip'in `:root[data-pisi-skin='tezhip']` takımı onları her zaman yeniden tanımlıyor; kullanıcının seçtiği renk satır içi yazıldığı
için yine kazanır. Bundle'daki dört `html[data-pisi-theme='dark'|'light']` kuralı eski temaya ait değildir, Tezhip'in gündüz/gece
anahtarıdır ve kalır: yazı rengi ve Sheet hücre rengi okunaklılık formülü gece ve gündüzde farklıdır (bir değişkene taşınamaz).
Parmak izi `main` ile birebir aynı (5 dosya), durum denetimi de aynı buldu.

**`50-productivity.css` (13-12-2026).** Tezhip'te hiçbir öğede kazanamayan 150 bildirim silindi (27 kural bütün olarak: takvimin
hover, bugün ve seçili gün kuralları, arama kutularının odak, yer tutucu, durum ve seçili sonuç kuralları, bağlantılar bölümü). Bundle'ın
Açık kuralları `:is(html[data-pisi-theme='light'], html[data-theme='light'])` ile yazılmıştı; iki öznitelik hep birlikte konduğu ve
özgüllük aynı olduğu için önce `html[data-pisi-theme='light']`'e indirildi. Arama süzgeçleri, sözdizimi ve bulanık eşleşme kurallarını
Tezhip'in daha özgül kuralları her zaman geçiyordu, silindi. Kalan tek Açık kuralı eski günlüğün yönetilen görev bölümünün onay
kutusudur (G2'den önceki projelerin günlüklerinde HTML'i durur, dönüştürülmez); yerinde Tezhip kapısına geçti (5 bölme kuralı). Bu
yüzey `electron-appearance-rare-e2e.mjs`'e eklendi (yalnız editörde gösterilir, kaydedilmez). Parmak izi `main` ile birebir aynı (5
dosya, 118 yüzey), durum denetimi değişen 79 seçicide 3.920 öğe durumunu aynı buldu.

**`58-workspaces-platform.css` (13-12-2026).** `:is(…)` kapıları `html[data-pisi-theme='light']`'e indirildi; 309 ezilen bildirim
silindi. Kalan 50 Açık bildirimi yerinde Tezhip kapısına geçti (48'i araçla, 14 bölme kuralı; 2'si elle: Çöp kutusu kartının ve
düğmesinin zemini, seçicileri zaten var olan kapı kurallarına katıldı, birincil ve tehlikeli düğmenin gece zemini bölme kuralında).
Kapının ezdiği 37 temel bildirim de silindi. Görülmeyen yüzeyler `electron-appearance-rare-e2e.mjs`'e eklendi: Quick Add hatası, bulgulu
ve temiz Integrity raporu (sabit bir rapordan çizilir), boş ve dolu Çöp kutusu (önce boşaltılır, kart satırları sabitlenir). Bir kuralın
bütün öğe çeşitleri ölçülmeden regate çalıştırılmamalıdır: yalnız bulgulu rapor ölçülürken araç `.pisi-integrity-status`'un gece
değerini sağlıksız rapordan aldı; temiz rapor da ölçülünce `[data-healthy='0']` bölme kuralı oldu.

Bu adımda önceki bundle'lar yeniden denetlendi: `90-themes.css`'teki 59 kapı bildirimini ve `50-productivity.css`'teki 4 temel bildirimi
artık daha sonraki bir Tezhip kuralı her zaman geçiyordu, silindiler; hiçbir yerde okunmayan 54 `--pisi-tone-*` tanımı kaldırıldı.
Parmak izi `main` ile birebir aynı (5 dosya, 128 yüzey), durum denetimi değişen 333 seçicide 10.492 öğe durumunu aynı buldu.

**`65-shared-ui.css` (13-12-2026).** Tezhip'te hiçbir öğede kazanamayan 142 bildirim silindi (28 kural bütün olarak: Office araç
çubuğunun ve Sheet'in seçim, odak, hover ve sabit sütun kuralları, Sheet arama, sütun menüsü, görünüm kuralları ve süzgeç grubu). Tek
Açık kuralı (Sheet ve Canvas bloğunun `--pisi-composite-divider-color`'ı) da bunlardandı: TD8'in Tezhip kuralı onu her zaman yeniden
tanımlıyordu. Parmak izi `main` ile aynı (5 dosya, 128 yüzey; geçmiş penceresindeki saat metninin 1 px'lik farkı ölçüm saatine
bağlıydı, `main` hemen yeniden ölçülünce birebir aynı çıktı), durum denetimi değişen 421 seçicide 15.556 öğe durumunu aynı buldu.

**`92-compatibility.css` ve `105-feature-polish.css` (13-12-2026).** İki bundle birlikte yapıldı, çünkü `105`'in Açık kuralları
`92`'nin kurallarını geçiyordu. Önce `body.pisi-light-theme X` biçimindeki kurallar, aynı listede `html[data-pisi-theme='light'] X`
ikizi olanlar silinerek, `html[data-pisi-theme='light'] X`'e çevrildi (uygulama iki işareti hep birlikte koyar, özgüllük aynıdır).
`92`'de 34, `105`'te 52 bildirim Tezhip'te hiçbir öğede kazanamadığı için silindi; kalan Açık bildirimleri (`92`'de 24, `105`'te 70:
harita bağlantı menüsü, seçili bağlantı, zihin haritası odak ve ilişki menüleri, eğitim sayfası ve adımı, takvim, sağ panel) yerinde
Tezhip kapısına geçti ve gündüz/gece farkı `--pisi-tone-*` değişkenlerindedir. `#workspace` zemini elle tek kurala indi (gündüz beyaz
kâğıt ve ızgara, gece eski koyu ızgara; `#map-canvas`'ın kendi Tezhip kâğıdı olduğundan onun eski bildirimi silindi). Bu adımda
`00-foundation.css`'te 2, `50-productivity.css`'te 6 bildirimi de artık her zaman geçiliyordu ve silindiler. Görünüm parmak izine
bağlantı menüsü, seçili bağlantı, zihin haritasının odak ve ilişki menüleri, ilişki düğmesi, eğitim sayfası ve eğitim adımı eklendi
(`electron-appearance-rare-e2e.mjs`, 70 ölçüm; iki ölçüm birebir aynı). Parmak izi `main` ile birebir aynı (5 dosya, 144 yüzey),
durum denetimi değişen 570 seçicide 17.712 öğe durumunu aynı buldu. `styles/`'ta artık Açık kuralı olarak yalnız gündüz/gece anahtarları kalır (Quick Add'in `color-scheme`'i ve editörde kullanıcı
renklerinin kontrast kuralı).

**Tembel CSS'ler (13-12-2026).** Beş dosyadaki `body.pisi-light-theme X` kuralları önce `html[data-pisi-theme='light'] X`'e
çevrildi (ikizi olanlar silindi). İlk adımda 171 bildirim silindi (Tezhip'in aynı dosyadaki kuralının her zaman geçtiği eski koyu ve
Açık bildirimleri; en çok `pisi-task-panel.css`'te, 56); ikinci adımda 15 kuraldaki 56 bildirim yerinde Tezhip kapısına geçti (6
bölme kuralı). Kalan 7 bildirim haritanın işlem çubuğundaydı (düğme, süzgeç çipi, basılı "süzülenleri soldur" ve sağ paneldeki
çubuğun zemini): çubuk her zaman Zihin haritası sekmesine taşınır (`pisi-map-right-panel.mjs`, eklenince de gözlemciyle) ve orada
Tezhip'in `#right-tab-mindmap` kuralları kimlik özgüllüğüyle hep kazanır; yapısal çözümleme bunu göremediği için elle silindiler.
Görünüm parmak izine görsel bloğunun araç çubuğu, web bağlantısının ipucu ve düzenleyicisi, `[[bağlantı]]` seçicisi, haritanın işlem
etiketleri ve özellik rozetleri, rozet tercihleri ve seçicisi (gövdeye taşınan seçici ikinci kök olarak) ve Zihin haritasının süzgeç
çipi eklendi (92 ölçüm; `main`'de üç ölçüm birebir aynı). Parmak izi `main` ile birebir aynı (5 dosya, 166 yüzey), durum denetimi
aynı. `styles/` ve tembel CSS'te artık eski tema kuralı kalmadı.

Bu faz uzundur ve isteğe bağlıdır. TK1 ve TK2'den sonra uygulama zaten yalnız Tezhip'tir. TK3 yalnız bakım yükünü azaltır, durdurulursa
kullanıcıya görünen bir şey eksik kalmaz.

### 3.3 Görünüm parmak izi (TK2 ve TK3'ün güvencesi)

TK2'de kuruldu. Ayrı bir E2E yerine Tezhip'in var olan E2E'leri ölçer, çünkü yüzeyleri onlar açar:

- `PISI_APPEARANCE_FINGERPRINT=<klasör>` verilince `electron-appearance-e2e.mjs` (pencere ve harita, gündüz ve gece),
  `electron-tezhip-windows-e2e.mjs` (`WINDOWS`, her pencere ve altındaki pencere), `electron-tezhip-panels-e2e.mjs` (`SURFACES`) ve
  `electron-tezhip-sheet-e2e.mjs` (`SURFACES`) ve `electron-appearance-rare-e2e.mjs` (`SURFACES`, öteki E2E'lerin açmadığı yüzeyler) her yüzeyin kökü altındaki bütün öğelerin (ve `::before`/`::after`'ın) hesaplanmış
  stillerini ve kutularını o klasöre birer JSON olarak yazar (`scripts/e2e-appearance-fingerprint.mjs`; özellik listesi
  `FINGERPRINT_PROPERTIES`). Ölçümden önce sonlu CSS animasyonları ve geçişleri bitirilir.
- İki ölçüm `node scripts/compare-appearance-fingerprint.mjs <önce> <sonra>` ile karşılaştırılır; fark varsa listelenir ve komut düşer.
- Temel çıktı repoya yazılmaz: kutular yazı tiplerine ve günün tarihine bağlıdır. Her TK PR'ı aynı makinede, aynı gün, önce `main`'de
  sonra kendi dalında ölçülür ve iki ölçüm birebir aynı olmalıdır. Aynı kodla iki ölçümün aynı çıktığı da önce denetlenir.
- Bilerek yapılan bir görüntü değişikliği (örneğin artık gereksiz bir geçiş) PR açıklamasında farkıyla ve gerekçesiyle yazılır.

### TK4 · Belgeler

- `docs/design-plan.md`: §1.4'ün görünüm maddesi ve TV7 güncellenir. TD fazlarındaki "Koyu ve Açık değişmez" notlarının yerine bu
  plana bağlantı konur.
- `CLAUDE.md`'nin "Tasarım (Tezhip)" bölümü: dört seçenek, "kullanıcı seçmedikçe yalnız Tezhip'te", Açık temaya özel kural koruması
  (`:not([data-pisi-skin='tezhip'])`) gibi artık geçersiz cümleler düzeltilir.
- `styles/README.md` ve kabul listelerindeki tema adımları güncellenir.
- Bu iş her fazın kendi PR'ında, dokunduğu yer için yapılır. TK4 kalanları toplar.

**Yapıldı (13-12-2026).** `docs/design-plan.md` §1.4 ve §3.6 güncellendi, TD fazlarının TV7 kayıtlarının başına bu plana bağlantı
veren bir not kondu (kayıtlar yazıldıkları günün kuralı olarak kalır). `CLAUDE.md`'nin Tasarım bölümü son duruma indirildi,
`styles/README.md`'ye tema bölümü eklendi. Masaüstü kabul listelerinde Koyu ya da Açık adımı yoktu; mobil kabul listesi bu planın
dışındadır (§5). Hiçbir stilin okumadığı son iki işaret (`html[data-theme]` ve `body.pisi-light-theme`) `applyPisiTheme`'den kalktı.

## 4. Riskler

- **Gece görünümünün ince farkları:** Tezhip gece, koyu temanın sabit renkli kurallarına Tezhip'ten daha çok dayanır. TK3'te en çok değişiklik
  orada çıkar; parmak izi gece için ayrı tutulur.
- **Tembel CSS katmansızdır** ve `pisi` katmanındaki kuralı her zaman geçer. Katlama sırasında bir kural bundle'a taşınırsa kazanan
  değişebilir. Parmak izi bunu yakalar; kural yine sahibi olan dosyada kalır.
- **Kullanıcının alışkanlığı:** Koyu'yu kullanan biri Tezhip gece'de açılır. Renkler değişir ama düzen aynıdır. Sürüm notunda yazılır.

## 5. Kapsam dışı

- Mobil (zaten yalnız Tezhip).
- Takvim sekmesinin kaldırılması. Ayrı bir plan olacak; bu plandan sonra ele alınması önerilir.
- Yeni renk, yazı ya da yüzey tasarımı.
