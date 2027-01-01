# PISI Güncelleme Takip Dosyası

Bu dosya içinde bulunulan ayın girişlerini tutar. Ay değişince geçen ayın girişleri `docs/changelog/YYYY-MM.md` dosyasına taşınır.
Önceki aylar: [Aralık 2026](docs/changelog/2026-12.md), [Kasım 2026](docs/changelog/2026-11.md), [Ekim 2026](docs/changelog/2026-10.md), [Eylül 2026](docs/changelog/2026-09.md), [Temmuz 2026](docs/changelog/2026-07.md).

## 01-01-2027 — Bağımlılıklar: yeni güvenlik uyarıları kapandı

- **Hata:** Yeni yayımlanan uyarılar yüzünden `npm run audit` iki pakette de düşüyordu (`glob`, `minimatch`, `rimraf`, `tar`; kökte
  `js-yaml`, mobilde `ws`). Hepsi geliştirme ve derleme araçlarındadır; kökün çalışma zamanı bağımlılıkları temizdi.
- **Değişiklik:** Kökte aralıklı `overrides` yamalı sürümlere yükseltildi (`glob` 15.0.21, `minimatch` 11.0.33, `tar` 8.2.4,
  `js-yaml` 4.3.3, `rimraf` 6.1.7). Mobilde yalnız kilit dosyası yenilendi.
- **Veri:** Uygulamanın davranışı ve proje dosyaları değişmedi.
- **Test:** `tests/dependency-audit-policy.test.js` iki kilit dosyasında da yamasız sürüm kalmadığını sınar. `glob` büyük sürüm atladığı
  için Linux paketi (`electron-builder --linux dir`) de denendi.

## 01-01-2027 — Mobil: gezinme düğmeleri hep görünür, Pisi klavyenin üstünde durur

- **Karar (kullanıcı):** Telefonun alttaki geri, ana ekran ve son uygulamalar düğmeleri (ya da hareket çubuğu) sabit kalır; görmek için
  kaydırmak gerekmez. 27-11-2026'daki gizleme kararının yerine geçer.
- **Değişiklik:** `MainActivity` gezinme çubuğunu artık gizlemez. Cetvel, alt menü, biçim çubuğu ve sheet'ler çubuğun payını
  (`--pisi-safe-bottom`) zaten bıraktığından onun üstünde biter. Android 15'ten önce çubuğun zemini uygulamanın arka plan rengidir.
- **Değişiklik:** Pisi sekmesinde bir alana yazarken Pisi cetvelle birlikte kaybolmuyor: cetvelin günleri ve ay satırı çekilir, altın çizgi
  Pisi'yle klavyenin hemen üstünde kalır. Yazılan alan Pisi'nin arkasında kalmaz (`scroll-padding-bottom`, `ui/keyboard.mjs`). Telefon
  yatayken klavyenin üstünde yer kalmadığı için Pisi yine gizlenir.
- **Veri:** Proje dosyalarına ve tercihlere dokunulmaz.
- **Test:** `mobile/e2e/sweep.spec.mjs` klavye açıkken Pisi'nin klavyenin üstünde, "Görev ekle" alanının da onun üstünde durduğunu, yatayda
  gizlendiğini ve gezinme çubuğunun payı verilince cetvel ile alt menünün çubuğun üstünde bittiğini ölçer. Çubuğun kendisi Activity'de
  olduğundan cihazda denenir (`docs/mobile-qa.md` "Genel tarama").
