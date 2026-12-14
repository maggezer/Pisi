# Pisi — Koyu ve Açık temanın kaldırılması (yalnız Tezhip)

Durum: tamamlandı. Plan 12-12-2026'da onaylandı; TK0–TK4 13-12-2026'da bitti. Belge temizlikte (CL8, 14-12-2026) kısaltıldı:
kararlar (§2) ve görünüm parmak izi (§3.3) aynen kaldı, fazlar kısa özetlere indi. Ayrıntılar git geçmişinde ve değişiklik günlüğünün
12-12 ve 13-12-2026 girişlerindedir (`pisi-update.md`; ay bitince `docs/changelog/2026-12.md`).

Kullanıcı kararı (12-12-2026): masaüstündeki düz **Koyu** ve **Açık** görünümler kaldırılır, yalnız Tezhip görünümleri kalır. Bu plan
`docs/design-plan.md`'nin (Tezhip) devamıdır; oradaki kurallar (TV1–TV6, TV8, TV9) geçerlidir, TV7 bu planla kalktı (§2).

---

## 1. Bağlam

Önceki yapıda Tercihler'de dört görünüm vardı (Koyu, Açık, Tezhip = Açık + süs, Tezhip gece = Koyu + süs) ve varsayılan Koyu'ydu.
Tezhip düz temaların üstüne kuruluydu: Açık temanın ~555 `data-pisi-theme='light'` seçicisini değişkenleri ezerek, Tezhip gece de
koyu temanın temel kurallarını kullanıyordu. Bu yüzden iş ikiye ayrıldı: önce seçim kalktı (TK1), sonra kod sadeleşti (TK2, TK3) ve
görünümün değişmediği her adımda ölçüldü (§3.3). Mobil zaten yalnız Tezhip'ti; bu planda değişmedi.

## 2. Kararlar

| No  | Karar                                                                                                                                                                                                                                                                                                     |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | İki görünüm kalır: **Tezhip** (gündüz) ve **Tezhip gece**. Adları değişmez.                                                                                                                                                                                                                               |
| R2  | Geçiş cihaz ayarıdır, projeye hiçbir şey yazılmaz (TV1). Kayıtlı ayar şöyle eşlenir: `light` → Tezhip, `dark` → Tezhip gece, Tezhip seçenekleri aynen kalır. Böylece herkes kendi gündüz ya da gece tercihine en yakın görünümde açılır.                                                                  |
| R3  | Yeni kurulumun varsayılanı **Tezhip**'tir (gündüz, kâğıt zemin).                                                                                                                                                                                                                                          |
| R4  | `data-pisi-theme` adı ve değerleri (`light` / `dark`) kalır ve artık Tezhip'in gündüz/gece anahtarı olur. Adını değiştirmek ~560 seçiciye dokunur ve hiçbir şey kazandırmaz. `data-pisi-skin='tezhip'` her zaman konur. İlk boyamada düz temanın görünmemesi için `index.html` kökünde de baştan yazılır. |
| R5  | Gün cetveli ve köşe artık her zaman Tezhip'tedir. Varsayılanları açıktır. "Gün cetveli" ve "Pisi'yi göster" tercihleri kalır ve kullanıcının önceden verdiği "kapalı" kararı korunur.                                                                                                                     |
| R6  | Kullanıcının seçtiği tema renkleri (customizations) korunur. Koyu ve Açık'ın varsayılan renk takımları, Tezhip'in varsayılanlarına katlanır.                                                                                                                                                              |
| R7  | TV7 ("Koyu ve Açık değişmez") kalkar. Yerine **TV10** gelir: TK2 ve TK3, Tezhip ve Tezhip gecenin görüntüsünü değiştirmez. Bu, §3.3'teki parmak iziyle gösterilir.                                                                                                                                        |
| R8  | Masaüstüne "Sistem" seçeneği (işletim sisteminin gündüz/gece ayarını izlemek) bu planın kapsamında değildir. İstenirse küçük bir ek olarak alınabilir: mobildeki gibi Sistem / Tezhip / Tezhip gece.                                                                                                      |

## 3. Fazlar (hepsi yapıldı)

### TK0 · Plan

Bu belge repoya eklendi.

### TK1 · Seçim kalktı (davranış)

Tercihler'de yalnız Tezhip ve Tezhip gece kaldı (`PISI_APPEARANCES`); kayıtlı ayar R2'ye, ilk açılış ve bilinmeyen değer R3'e göre
açılır; `data-pisi-skin='tezhip'` `index.html`'de baştan durur (R4); gün cetveli ve köşe varsayılan olarak açıktır (R5). Sınama:
`scripts/electron-appearance-e2e.mjs` (eski her ayarın doğru görünümde açılması ve korunması, ilk boyama), `tests/skin-core.test.mjs`,
`tests/theme-preferences.test.js`, `electron-day-ruler-e2e.mjs`.

### TK2 · Ölü kod (JS ve korumalı CSS)

Süsün ayrı tercihi (`pisi.skin.v1`, açılışta silinir), Koyu ve Açık'ın varsayılan renk takımı (R6), `body.light-theme` ve yalnız düz
Açık'ta çalışan `:not([data-pisi-skin='tezhip'])` korumalı 28 kural kalktı. Görünüm parmak izi (§3.3) bu fazda kuruldu.

### TK3 · CSS katlama

Amaç Tezhip'in kurallarını tek katmana indirmekti: gündüz ve gecenin ortak kuralı tema koşulsuz yazılır, aradaki fark yalnız
`--pisi-tone-*` değişkenlerindedir (`styles/90-themes.css`'te iki takım), ezilen her eski kural silinir. Her bundle sırayla ayrı bir
PR'dı (`90-themes`, `00-foundation`, `10-shell-map-panels`, `40-editor`, `50-productivity`, `58-workspaces-platform`, `65-shared-ui`,
`92-compatibility` + `105-feature-polish`, sonra tembel CSS'ler) ve iki adımda yapıldı:

1. **Ezilen bildirimler silindi.** Bir bildirim, yalnız Tezhip'te (gündüz ya da gece) hiçbir öğede kazanamadığı yapısal olarak
   gösterildiğinde silindi. Tembel CSS'te bildirimi yalnız kendi dosyasındaki kural geçebilir sayıldı (yüklenme sırası belirsizdir).
2. **Kalan Açık kuralları yerinde Tezhip kapısına geçti.** `html[data-pisi-theme='light'] X`, aynı özgüllükteki
   `html[data-pisi-skin='tezhip'] X` oldu ve her bildirim `var(--pisi-tone-…)` okur: gündüz değeri Açık değeri, gece değeri gecenin
   önceden gösterdiği değerdir (gerçek öğelerden okundu). Geceyi yalnız bazen değiştiren rakipler (hover, odak, varyant) için
   `L:where(R)` bölme kuralları yazıldı.

Her PR'da parmak izi (§3.3) `main` ile birebir aynı çıktı. Durumlar (dinlenme, hover, odak, basma) ayrıca
`scripts/css-theme-states.mjs` ile karşılaştırıldı. Öteki E2E'lerin açmadığı yüzeyler için `scripts/electron-appearance-rare-e2e.mjs`
yazıldı. Sonuç: `styles/` ve tembel CSS'te eski tema kuralı kalmadı; Açık kuralı olarak yalnız gündüz/gece anahtarları durur (Quick
Add'in `color-scheme`'i, editörde kullanıcı renklerinin kontrast kuralı, `40-editor.css`'teki yazı ve Sheet hücre rengi formülü).

| Bundle                                           | Sonuç                                                                                                                                                                                   |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `90-themes.css`                                  | 19 katlama (17 ton değişkeni, 2 silme); 211 + 163 bildirim Tezhip kapısına geçti (69 bölme kuralı); 40 bildirim silindi (34 ölü sınıf, 6 etkisiz); sonra 59 kapı bildirimi daha silindi |
| `00-foundation.css`                              | 60 bildirim silindi (sonra 2 daha)                                                                                                                                                      |
| `10-shell-map-panels.css`                        | 134 bildirim silindi                                                                                                                                                                    |
| `40-editor.css`                                  | 34 bildirim silindi                                                                                                                                                                     |
| `50-productivity.css`                            | 150 bildirim silindi (sonra 4 + 6 daha); eski günlük bölümünün onay kutusu kuralı Tezhip kapısına geçti (5 bölme kuralı)                                                                |
| `58-workspaces-platform.css`                     | 309 bildirim silindi; 50 bildirim Tezhip kapısına geçti; kapının ezdiği 37 temel bildirim silindi                                                                                       |
| `65-shared-ui.css`                               | 142 bildirim silindi                                                                                                                                                                    |
| `92-compatibility.css`, `105-feature-polish.css` | 34 + 52 bildirim silindi; 24 + 70 bildirim Tezhip kapısına geçti                                                                                                                        |
| Tembel CSS                                       | 171 bildirim silindi; 56 bildirim Tezhip kapısına geçti (6 bölme kuralı); haritanın işlem çubuğundaki 7 bildirim elle silindi                                                           |

TK3'ün tek seferlik aracı (`scripts/css-theme-cleanup.mjs`: `dead`, `fold`, `regate`, `PISI_REGATE_FACTS`) ve `css-cascade-core.mjs`'in
yalnız ona ait parçaları temizlikte kalktı (`docs/cleanup-plan.md` CL6). Kuralları bundle'lar arasında taşımanın denetimi olan
`scripts/css-move-check.mjs` ve durum denetimi `scripts/css-theme-states.mjs` kalır (`styles/README.md`).

### 3.3 Görünüm parmak izi (TV10'un güvencesi)

TK2'de kuruldu. Ayrı bir E2E yerine Tezhip'in var olan E2E'leri ölçer, çünkü yüzeyleri onlar açar:

- `PISI_APPEARANCE_FINGERPRINT=<klasör>` verilince `electron-appearance-e2e.mjs` (pencere ve harita, gündüz ve gece),
  `electron-tezhip-windows-e2e.mjs` (`WINDOWS`, her pencere ve altındaki pencere), `electron-tezhip-panels-e2e.mjs` (`SURFACES`),
  `electron-tezhip-sheet-e2e.mjs` (`SURFACES`) ve `electron-appearance-rare-e2e.mjs` (`SURFACES`, öteki E2E'lerin açmadığı yüzeyler)
  her yüzeyin kökü altındaki bütün öğelerin (ve `::before`/`::after`'ın) hesaplanmış stillerini ve kutularını o klasöre birer JSON
  olarak yazar (`scripts/e2e-appearance-fingerprint.mjs`; özellik listesi `FINGERPRINT_PROPERTIES`). Ölçümden önce sonlu CSS
  animasyonları ve geçişleri bitirilir.
- İki ölçüm `node scripts/compare-appearance-fingerprint.mjs <önce> <sonra>` ile karşılaştırılır; fark varsa listelenir ve komut düşer.
- Temel çıktı repoya yazılmaz: kutular yazı tiplerine ve günün tarihine bağlıdır. Görüntüyü değiştirmemesi gereken her CSS PR'ı aynı
  makinede, aynı gün, önce `main`'de sonra kendi dalında ölçülür ve iki ölçüm birebir aynı olmalıdır. Aynı kodla iki ölçümün aynı
  çıktığı da önce denetlenir.
- Bilerek yapılan bir görüntü değişikliği PR açıklamasında farkıyla ve gerekçesiyle yazılır.

### TK4 · Belgeler

`docs/design-plan.md` §1.4 ve §3.6 güncellendi, TD fazlarının TV7 kayıtlarına bu plana bağlantı veren not kondu. `CLAUDE.md`'nin
Tasarım bölümü son duruma indi, `styles/README.md`'ye tema bölümü eklendi. Hiçbir stilin okumadığı son iki işaret (`html[data-theme]`
ve `body.pisi-light-theme`) `applyPisiTheme`'den kalktı.

## 4. Kapsam dışı

- Mobil (zaten yalnız Tezhip).
- Takvim sekmesinin kaldırılması (ayrı bir plan).
- Yeni renk, yazı ya da yüzey tasarımı.
