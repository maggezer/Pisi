# PISI – Güncel Açıklar ve Bilinen Sınırlar

Bu dosya yalnızca güncel `main` dalında doğrulanabilen açıkları, bilinçli
dağıtım sınırlarını ve repository dışı production bağımlılıklarını listeler.
Kapatılmış tarihsel bulgular `pisi-update.md` içinde tutulur.

Bu kayıt “uygulamada başka bug olamaz” anlamına gelmez; amacı eski migration,
tamamlanmış roadmap maddeleri veya stale test sayıları yerine **mevcut kaynak
durumunu** göstermektir.

## 1. Production dağıtım kimlikleri ve dış servisler

**[Orta · release/environment]** Paketleme ve update kodu kaynakta hazırdır,
ancak production dağıtımın bazı parçaları repository dışı kimlik ve servis
gerektirir.

Kaynakta mevcut olanlar:

- Windows x64/ARM64 NSIS Setup + Portable release hattı,
- optional Authenticode signing ve final EXE signature verification,
- direct NSIS için SHA-256 doğrulamalı `latest.json` updater altyapısı,
- macOS universal DMG paketleme,
- optional Developer ID signing + App Store Connect notarization,
- Linux x64 AppImage + DEB paketleme,
- optional OpenPGP checksum signature,
- x64 + ARM64 Microsoft Store MSIX bundle / `.msixupload` üretimi,
- optional Partner Center publish ve Store-managed update modu.

Production için dışarıdan sağlanması gerekenler ihtiyaca göre şunlardır:

- GitHub/direct Windows dağıtımı için Authenticode signing identity,
- NSIS auto-update kullanılacaksa public HTTPS `PISI_UPDATE_FEED_URL`,
- macOS direct production dağıtımı için Developer ID certificate ve
  notarization credentials,
- Microsoft Store için Partner Center product identity değerleri ve publish
  credentials,
- Linux checksum signature kullanıcıya güven zinciri olarak sunulacaksa public
  OpenPGP verification key.

Bunlar “kod eksik” değil, **production environment bağımlılığı**dır. Son
yayının (`v0.76.8`, 10-12-2026) iş günlükleri hiçbirinin tanımlı olmadığını
gösteriyor: Windows EXE'leri imzasız ("No Windows code-signing identity
configured"), macOS DMG imzasız ve notarize edilmemiş (`mac.identity=null`),
güncelleme adresi yok ("No update feed configured"; doğrudan güncelleyici
`direct-unconfigured` kalır), Store paketi (`store-package`) atlanıyor.

## 2. Tagged release / Store hattının end-to-end kanıtı

**[Orta · release validation · kısmen kanıtlandı (11-12-2026)]** Etiketli yayın
hattı uçtan uca çalışıyor: `v0.71.7`, `v0.73.0` ve `v0.76.8` etiketleri
`release.yml`'i başarıyla çalıştırdı; GitHub'da bugün `v0.73.0` ve `v0.76.8`
**ön sürüm** (prerelease) olarak durur (eski `v0.11.0` yayını artık yok). Yayın sayfasında Setup x64, Portable x64, universal DMG,
x64 AppImage ve Android APK vardır (`scripts/release-assets.mjs`); öteki
dosyalar ve `latest.json` çalışmanın `pisi-extra-files` artifact'ındadır.

Açık kalanlar:

1. Paketler imzasızdır ve güncelleme adresi yoktur (§1). Kimlikler
   tanımlanınca ilk imzalı yayın ve imzalı `latest.json` ayrıca gözlenmelidir.
2. Microsoft Store: `store-msix.yml` her etikette çalışır ama Partner Center
   kimliği olmadığı için `store-package` işi atlanır; atlanmış iş başarı kanıtı
   sayılmaz. Gerçek kimlikle MSIX bundle/upload ve Store submission
   gözlenene kadar bu madde açık kalır.

Yayımlanmış etiketler taşınmamalı ve yayımlanmış dosyalar değiştirilmemelidir.

## 3. Bilinçli update davranışları

Bunlar bug değil, dağıtım kanalına göre kasıtlı sınırlardır:

- Microsoft Store/MSIX kurulumlarında update’i Pisi direct updater değil,
  Microsoft Store yönetir.
- NSIS direct updater yalnız packaged NSIS build + public HTTPS feed varken
  etkinleşir; feed yoksa build çalışır fakat updater `direct-unconfigured`
  durumunda pasiftir.
- Portable build self-update yapmaz.
- Development ve diğer distribution modlarında direct updater devre dışıdır.

## 5f. Mobilde bazı masaüstü paragrafları salt okunur kart olarak görünüyor

**[Düşük · mobil · doğrulandı, çözülmedi]**
Mobil not editörü (M7) bir metin bloğunu ancak içindeki her şeyi aynen geri
yazabildiğinde düzenler: düz metin, satır sonu, `b/strong/i/em/u/s` etiketleri
(özniteliksiz) ve linkler. Masaüstü editörü kalın, italik, renk gibi biçimleri
bazen `<span class="pisi-inline-command-style" style="…">` olarak yazar
(`renderer/editor/pisi-editor-command-authority.mjs`). Böyle bir span içeren
paragraf, başlık ya da madde mobilde "Masaüstünde düzenlenir" kartı olarak
gösterilir; metni okunur ama değiştirilemez. Veri kaybı yoktur: blok bayt bayt
korunur (V8). Aynı durum başlık 4–5, alıntı, kod, girintili alt maddeleri
kapalı (`pisi-bullet-collapsed`) maddeler ve tanınmayan HTML varlıkları
(`&eacute;` gibi) için de geçerlidir.

Mobilde ayrıca madde girintisi değiştirilemez (Tab yok; mevcut girinti
korunur), web bağlantıları açılmaz (wiki-link'ler açılır) ve Sheet bloğunun
hücreleri gösterilmez. Çözüm için önce bu biçimlerin güvenli okunup yazılması
`shared/note-blocks.mjs` ve `mobile/src/data/note-inline.mjs` içinde genişletilmeli,
uyumluluk testi (`tests/mobile-desktop-compat.test.mjs`) buna göre büyütülmelidir.

## 5g. Masaüstü modüllerini yükleyen bir test dosyası import sırasında çökerse `node --test` onu geçti sayıyor

**[Orta · test altyapısı · doğrulandı, çözülmedi]**
`main/functions/logger.js` yüklenince süreç düzeyinde `uncaughtException` ve
`unhandledRejection` yakalayıcıları kurar. Masaüstü main modüllerini gerçekten
yükleyen bir test dosyası (ör. `tests/mobile-desktop-compat.test.mjs`) daha
testleri tanımlamadan import sırasında hata verirse hata bu yakalayıcıda
kalır, süreç 0 ile çıkar ve `node --test` dosyayı tek bir geçen test olarak
raporlar; içindeki testler hiç çalışmamış olur. M9 sırasında, eksik bir
bağımlılıkla yüklenen `map-semantic-operation-hooks.js` bunu gösterdi (hata
düzeltildi; davranış duruyor). G2'de silinen görev modüllerini (`task-capture.js`,
`source-of-truth.js`, `task-reference-integrity.js`) yükleyen `mobile-desktop-compat`,
`sync-client-apply`, `sync-merge-integrity` ve `sync-initial-transfer` testleri de böyle
sessizce geçti; modül listeleri düzeltildi ve testlerin gerçekten çalıştığı test sayısıyla
denetlendi. Çözüm önerisi: testlerde logger'ın süreç
yakalayıcılarını kurmaması (ör. bir ortam bayrağı) ya da bu dosyaların test
sayısını denetleyen bir koruma.

## 5h. Görev sistemi: kalan bulgular

**[Orta · tasks · kısmen çözüldü (G2–G8)]** 21-11-2026 incelemesinin bulguları
[`docs/task-plan.md`](docs/task-plan.md) Ek A'dadır. G2'de (`tasks.json` sürüm 2, görev servisi)
GB1–GB9, GB12, GK4, GK5, GK11, GK12 ve GK14, G3'te (editörde görev bloğu) GB14 ve GK2, G4'te (görev paneli, çalışma
alanı, Quick Add) GK6, GK7 ve GK8, G5'te (takvim, harita, arama, gezinme, dışa/içe aktarma, not kopyası, not
geçmişi) GB11, GK3, GK9 ve GK10 kapandı; G6'da etiketler (`tags`) ve başlıktaki not bağlantıları kayıt üzerinden geri geldi;
G7'de (bütünlük, onarım, ölçüm, temizlik) GK1, GK13 ve GK15, G8'de (mobil sürüm 2) GB5'in mobil tarafı ve §5d kapandı; not ve günlük
artık yalnız görev kimliğini taşır, bütün görev yazmaları masaüstünde ana süreçteki görev servisinden, telefonda `TaskRepo`'dan geçer,
hiçbir görev işlemi projeyi taramaz ve bütün yüzeyler görevi kayıttan çizer.
Kalanlar (parantez içi kapatacak faz):

- Arama dizini, kurulduktan sonra "Yeni not" düğmesiyle oluşan notu görmüyor (dosya sistemi
  yenilemesi bastırıldığı için dizine delta gelmiyor; G4 E2E'sinde doğrulandı). Görev tarafı G5'te
  kapandı: görev kaydı notunu Explorer ağacından da bulur. Notun kendisi (başlığı, içeriği) dizin
  yeniden kurulana kadar aranamıyor. (arama, faz dışı)
- Telefon görev etiketlerini göstermiyor ve düzenleyemiyor; başlıktaki `[[Not]]` bağlantısı telefonda düz
  metin olarak görünür. Telefon kaydı yazarken `tags` alanını korur. G8'in maddelerinde yoktu; ayrı bir
  mobil işidir. (mobil, faz dışı)
- Bir not açılınca etiket dizini (`renderer/tags/pisi-tag-index.mjs`) bütün notları ve günlükleri ana süreçten
  tek tek okur; 2.000 notlu projede bu ~12 sn sürer ve arka planda çalışır (G7 ölçümünde görüldü,
  `scripts/electron-tasks-scale-e2e.mjs` `tagIndexReadUntilQuietMs`). Görevlerle ilgisi yok: görevler `tasks.json`'dan
  okunur. Çözüm önerisi: etiket dizinini arama dizini gibi proje okuma işçisinden ve değişiklik deltasıyla kurmak.
  (etiketler, faz dışı)

## 5j. `tar` 8 zorlaması node-gyp'in başlık indirmesini bozar (yerel bağımlılık eklenirse)

**[Düşük · bağımlılık / paketleme · doğrulandı, şimdilik etkisiz]**
04-12-2026'da `tar` 7.x'in tamamını kapsayan güvenlik bildirimleri yayımlandı; ilk temiz sürüm 8.0.2. `electron-builder`
(`app-builder-lib` 26.18), `node-gyp` 13.1 ve `@capacitor/cli` 9.0 hâlâ `tar ^7` istediği için `package.json` ve
`mobile/package.json` `overrides` ile `tar`'ı 8'e zorlar. tar 8 baştan yazılmış bir sürümdür: dosyadan `extract`/`create`
(electron-builder, Capacitor şablonları, node-gyp'in yerel arşivden açması) çalışır, ama dosyasız `tar.extract({...})`
artık akış değil Promise döndürür ve "extract needs input or file" hatası verir. node-gyp Node/Electron başlıklarını
indirirken bu akışı kullanır (`node-gyp/lib/install.js`). Bu yol yalnız `electron-builder` yerel (native) bir çalışma
zamanı bağımlılığını yeniden derlerken çalışır; Pisi'nin çalışma zamanı bağımlılığı yoktur, bu yüzden bugün
etkisizdir. Yerel modüllü bir bağımlılık eklenirse paketleme bu noktada düşer. Çözüm: `electron-builder`/`node-gyp`
ve `@capacitor/cli` tar 8'e geçince iki `overrides` girdisi kaldırılır.

## 5k. Gün devri: iki cihazdan biri bir günü yazmadan gördüyse o gün açık kalmayabilir

**[Düşük · tasks / senkron · kural gereği, çözülmedi]**
04-12-2026'dan beri geciken takvimli tekrar uygulama açılınca bugüne gelir ve cihazın Pisi'yi en son açık tuttuğu gün
o günün günlüğünde açık kalır (`missed`, `docs/task-plan.md` §3.2.3). Son açık gün cihaz ayarıdır, senkronla gitmez.
Bir cihaz X gününde açıktı ama görevi yazmadı; ertesi gün önce öbür cihaz (X'te açık değildi) görevi bugüne getirir ve
senkronlarsa, ilk cihaz açıldığında görev zaten bugündedir ve X açık gün olarak yazılmaz. Görev X'in günlüğünde
görünmez; bugünkü tekrar doğru durur, veri kaybı yoktur. Görev X'te yazıldıysa (`updatedAt` o gün) X yine yazılır.
Ayrıca bu sürümden eski bir Pisi (aynı projede, senkronla) `missed`'i korur (GV12) ama günlük bölümü kuralında
bilmez: görevin günleri değişince yapılmayan günün satırını bölümden çıkarabilir ve eski sürümün Project Integrity'si
o satırı fazla sayabilir. İki cihaz da güncellenince kural yeniden aynıdır. Çözüm önerisi (gerekirse): cihazların son
açık günlerini senkron durumuyla paylaşmak.

## 5m. `rimraf` 6 zorlaması `temp`'in eşzamansız temizliğini bozar (Squirrel hedefi kullanılırsa)

**[Düşük · bağımlılık / paketleme · doğrulandı, şimdilik etkisiz]**
06-12-2026'da `glob` 14.0.5 ve öncesini kapsayan bir güvenlik bildirimi yayımlandı (GHSA-c6wh-w8c3-cv3g); `glob` 7'nin
düzeltilmiş sürümü yoktur. `electron-builder` 26.18 `@electron/asar` 3.4.1'i ve `electron-winstaller` → `temp` 0.9.4 →
`rimraf` 2.6.3'ü getirdiği için `package.json` `overrides` ile `@electron/asar`'ı 4.3.4'e ve `temp`'in `rimraf`'ını 6.1.4'e
zorlar. asar 4 sınandı (Linux paketi, `@electron/universal`'ın asar birleştirmesi). rimraf 6 geri çağırmalı API'yi
bırakmıştır: `temp.track()` ve `cleanupSync` çalışır, ama `temp.cleanup(callback)` "rimraf is not a function" verir.
`electron-winstaller` yalnız Windows Squirrel hedefinde yüklenir ve `cleanup(callback)` çağırmaz; Pisi NSIS ve Portable
ürettiği için bugün etkisizdir. Çözüm: `electron-builder` asar 4'e ve `temp`'siz ya da `glob` 7'siz bir
`electron-winstaller`'a geçince iki `overrides` girdisi kaldırılır (`electron-builder` 27 asar 4 kullanıyor).

## 5q. İngilizce arayüzde Project Integrity bulguları Türkçe görünüyor

**[Düşük · i18n · doğrulandı, çözülmedi]**
Project Integrity bulgularının iletileri ve onarım açıklamaları ana süreçte Türkçe yazılır
(`main/functions/project-integrity-*.js`, `task-repair.js`) ve Ayarlar → Proje bütünlüğü raporunda,
proje ekleme penceresinde ve dışa aktarma panelinde olduğu gibi gösterilir (`renderer/portability/pisi-project-integrity.mjs`
`issue.message`, `pisi-project-merge.mjs`, `pisi-portability-panel.mjs`). İngilizce arayüzde de bu metinler Türkçe
çıkar; bölüm başlıkları ve düğmeler çevrilir. 11-12-2026'da metinler sade Türkçeye ("not", "harita", "özellik",
"Çöp Kutusu") geçirildi. Çözüm önerisi: bulgunun `code`'una göre renderer'da TR/ENG metin seçmek (ana süreç
yalnız kodu ve değişkenleri verir); senkron matrisi ek bulgusunun iletinin dosya adıyla bitmesine dayanır
(`scripts/sync-e2e-matrix.mjs` `phoneAudit`).

## 6. Güncel doğrulama snapshot’ı

11 Aralık 2026, `main` (`e6c0c85`) üstünde yerel kontrol:

- package version: **0.76.8** (masaüstü ve mobil),
- CI runtime: **Node.js 24**,
- `npm run validate`: **başarılı**: Prettier, sözdizimi (**878 JavaScript/ES module dosyası**), mimari
  (**166 modül / 1460 binding**, 32 saf `shared/` modülü), marka, i18n (**1614 anahtar / 229 renderer modülü**),
  checkJs (**1258 runtime-owned identifier**, 0 hata), ESLint ve Node testleri (**1333/1333**),
- Electron E2E (`xvfb-run -a npm run test:e2e`): **başarılı**,
- son etiketli yayın: **v0.76.8** (10-12-2026), `release.yml`'in bütün işleri başarılı (§2).

Bu sayılar CI her çalıştığında yeniden üretilir; buradaki snapshot yalnız tarihli bir referanstır. Audit politikası
yeni veya kapsamı genişleyen bulguları fail-closed biçimde engeller (runtime ve tam ağaç, istisnasız).

## 7. Tamamlanmış olup açık sayılmaması gereken maddeler

Aşağıdakiler artık `pisi-error.md` için açık değildir:

- migration/legacy compatibility temizliği,
- canonical relationship / property authority ayrımı (görevler için bkz. §5h),
- generated Android/Capacitor ağacının desktop `main` içinden kaldırılması,
- repository-wide Prettier ve zorunlu CI format gate,
- CI/release dependency audit gate’in zorunlu hale getirilmesi,
- Electron main/renderer ESM geçişi,
- reversible project-local Trash,
- Project Integrity + atomic mutation/recovery,
- Paint/Sheet content-addressed sidecar ve orphan asset GC,
- Sheet Phase 2: 10.000 × 80 sınırı, gerçek range selection, bulk formatting,
  row/column mutation ve structural formula reference rewrite,
- Windows Store-aware auto-update mimarisi,
- macOS/Linux paket hedefleri,
- gerçek kullanıcı akışını kapsayan Electron E2E,
- eski §5l: Sheet hücresinin yazı rengi, vurgulu metnin yazısı ve eski notlardaki satır içi renk temaya uyar
  (06-12-2026, `pisi-update.md`).
- eski §4: senkron sonrası proje yeniden yüklemesinin açık notu kapatması (eski senkron S7'de kaldırıldı, 18-11-2026),
- eski §5: editörde fareyle blok sürükle-bırak (10-12-2026),
- eski §5a: Türkçe arayüzde "node"/"map" terimleri; kalan Project Integrity metinleri ve `[PISI]` günlükleri 11-12-2026'da
  geçti (İngilizce arayüzde bulguların Türkçe kalması ayrı madde: §5q),
- eski §5i: görev satırının üstüne gelince başlığın kayması (10-12-2026),
- eski §5n, §5o, §5p: Açık temada Bases-lite bağlantıları, Sheet sütun menüsü ve panel kontrastı (TD9, 10-12-2026).

Yeni bir kaynak-kod açığı doğrulandığında bu dosyaya ayrı başlık olarak
eklenmelidir; tarihsel tamamlanmış maddeler yeniden “current issue” gibi
taşınmamalıdır.
