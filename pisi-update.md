# PISI Güncelleme Takip Dosyası

Bu dosya içinde bulunulan ayın girişlerini tutar. Ay değişince geçen ayın girişleri `docs/changelog/YYYY-MM.md` dosyasına taşınır.
Önceki aylar: [Aralık 2026](docs/changelog/2026-12.md), [Kasım 2026](docs/changelog/2026-11.md), [Ekim 2026](docs/changelog/2026-10.md), [Eylül 2026](docs/changelog/2026-09.md), [Temmuz 2026](docs/changelog/2026-07.md).

## 02-01-2027 — Mobil: altı yazısız sekme, Günlük kendi sekmesinde, Takvim cetvelde

- **Karar (kullanıcı):** Alt menünün sırası Pisi, Görevler, Notlar, Günlük, Haritalar, Ayarlar; ikonların altında yazı olmasın. Takvim
  düğmesi kalksın, ay adının hizasında sağa yaslı yazı olsun.
- **Yeni davranış:** "Takvim" yazısı Takvim'i alt ekran olarak açar; Geri, Pisi ekranına döner. Ayarlar artık bir sekmedir; başlıklardaki
  dişli düğme kalktı. Menü yazısız olduğu için daha alçaktır; adları ekran okuyucu okur.
- **Yeni davranış:** Notlar sekmesinde yalnız notlar vardır, seçenek çubuğu kalktı. Günlükler "Günlük" sekmesindedir ve kendi aramasını
  korur.
- **Veri:** Proje dosyalarına ve tercihlere dokunulmaz.
- **Test:** `mobile/tests/app.test.mjs`, `router.test.mjs`, `notes-list.test.mjs`; `mobile/e2e/pisi.spec.mjs` "Takvim"in yerini ve dokunma
  alanını ölçer, `sweep.spec.mjs` bütün ekranları yeni sırayla gezer.

## 01-01-2027 — Mobil: alt menü Pisi ekranında da, gün cetvelinin altında

- **Karar (kullanıcı):** Menü Pisi ekranında da altta dursun, yerden kazanmak için cetvelin ay satırı incelsin.
- **Yeni davranış:** Alt menü gün cetvelinin altındadır; öteki sekmelere iki yerine tek dokunuşla geçilir. Sağ üstteki logolu menü düğmesi ve
  açtığı liste kalktı, yerinde öteki sekmelerdeki Ayarlar düğmesi var. Klavye açılınca menü de cetvelle birlikte çekilir.
- **Değişiklik:** Ay satırı 48 px'ten 28 px'e indi. Ay adının ve "Bugün"ün dokunma alanı 48 px kaldı: fazlası gün adlarının üstüne taşar,
  günlerin rakamına değmez.
- **Değişiklik:** Yalnız o listeden açılan ayrı Günlükler sayfası kalktı; aynı sayfa Notlar sekmesindeki "Günlükler"dir.
- **Erişilebilirlik:** Cetveldeki kedi ekran okuyucuda "Kedi Pisi" diye okunur; "Pisi" artık aynı ekrandaki sekmenin adıdır.
- **Veri:** Proje dosyalarına ve tercihlere dokunulmaz.
- **Test:** `mobile/e2e/pisi.spec.mjs` menünün yerini, ay satırının boyunu ve dokunma alanlarını ölçer; `sweep.spec.mjs` klavyeyi, yatay ekranı,
  %130 yazıyı ve gezinme çubuğunun payını sınar; `mobile/tests/app.test.mjs` beş sekmeyi her sekmeden açar.

## 01-01-2027 — Mobil: Notlar sekmesinde masaüstünün ağacı ve tek sayfada günlükler

- **Karar (kullanıcı):** "Tümü" kalktı; Notlar sekmesinde yalnız "Notlar" ve "Günlükler" vardır. Satırın altındaki tarih ve "Günlük · gün
  ay" kısmı gereksizdi, kalktı.
- **Yeni davranış:** "Notlar" masaüstü Gezgini'nin ağacıdır ve aynı sıradadır: önce klasörler, sonra harita ve notlar Türkçe alfabeye göre.
  Haritanın notları altındadır, hiyerarşiyle bağlı not üst notunun altında açılır. Açık dalları telefon hatırlar. Arama sonuçları düz
  listedir. Ağaç yalnız gösterir; taşıma masaüstündedir.
- **Yeni davranış:** "Günlükler" Pisi menüsündeki günlük sayfasının aynısıdır: her gün başlığıyla ve bütün yazısıyla, yeniden eskiye, arada
  çizgiyle. Başlık o günü Pisi sekmesinde açar. Arama yalnız eşleşen günleri bırakır. Yalnız görev taşıyan gün sayılmaz.
- **Mimari:** Haritadaki iç içe geçme kuralı `shared/map-view.mjs` `buildPisiMapNoteTree`'ye taşındı; masaüstü ağacı da onu kullanır,
  davranışı değişmedi. Günlük akışı `screens/diaries/diary-feed.mjs`'te iki ekranın ortak parçasıdır. Sanal liste iki satır boyu bilir.
- **Veri:** Proje dosyalarına yazılmaz; açık dallar cihaz ayarıdır.
- **Test:** `mobile/tests/notes-list.test.mjs` (ağaç, sıra, açık dallar, senkronla değişen ilişki, günlük araması),
  `tests/shared-map-view.test.mjs` (iç içe geçme kuralı), `mobile/e2e/notes.spec.mjs` masaüstünün projesiyle, `sweep.spec.mjs` iki görünümle.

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
