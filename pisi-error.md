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

Bu değerlerin GitHub Secrets/Variables tarafında gerçekten tanımlı olup olmadığı
kaynak kodundan güvenilir biçimde çıkarılamaz; doküman bunları “kod eksik”
olarak değil, **production environment bağımlılığı** olarak sınıflandırır.

## 2. Tagged release / Store hattının end-to-end kanıtı

**[Orta · release validation]** Cross-platform Packaging Smoke son
package-related `main` çalışmasında Windows, macOS ve Linux paket setlerini
başarıyla doğrulamıştır. Windows smoke gerçek `windows-latest` runner’da
NSIS x64/ARM64 ve Portable x64/ARM64 olmak üzere dört EXE üretmiş; dosyaların
varlığı, boyutu ve PE `MZ` imzası doğrulanmıştır.

GitHub'da 20 Ağustos 2026 tarihli **v0.11.0 Beta** yayını vardır; dört Windows
EXE ve checksum dosyası içerir. Bu eski yayın, güncel cross-platform release ve
Store workflow'larının uçtan uca çalıştığını kanıtlamaz. “Hiç release yok”
şeklindeki önceki ifade yanlıştı.

Güncel kod için **0.11.1** sürümü ve `docs/releases/v0.11.1.md` hazırlanmıştır.
P2.2 şu iki sonuç gözlenene kadar açık kalır:

1. `v0.11.1` tag → güncel Windows/macOS/Linux paketleri ve `latest.json` →
   GitHub beta release; artifact/checksum sonucu doğrulanmış olmalı,
2. gerçek Partner Center identity → MSIX bundle/upload → Store submission;
   atlanmış Store job'ı başarı kanıtı sayılmaz.

Eski `v0.11.0` tag'i taşınmamalı ve yayımlanmış dosyalar değiştirilmemelidir.
Store kimlikleri ve yayın credentials'ının varlığı kaynak kodundan belirlenemez.

## 3. Bilinçli update davranışları

Bunlar bug değil, dağıtım kanalına göre kasıtlı sınırlardır:

- Microsoft Store/MSIX kurulumlarında update’i Pisi direct updater değil,
  Microsoft Store yönetir.
- NSIS direct updater yalnız packaged NSIS build + public HTTPS feed varken
  etkinleşir; feed yoksa build çalışır fakat updater `direct-unconfigured`
  durumunda pasiftir.
- Portable build self-update yapmaz.
- Development ve diğer distribution modlarında direct updater devre dışıdır.

## 4. Pisi Sync proje yeniden yüklemesiyle açık notu kapatıyor ve metin kaybettiriyordu

**[Yüksek · sync/editor · çözüldü; eski kod kaldırıldı (S7, 18-11-2026)]** Eski klasör
tabanlı senkron (`renderer/sync/pisi-sync-settings.mjs`) her senkrondan sonra
`window.loadProject()` çağırıyordu. `loadProject` bekleyen 800 ms'lik autosave
zamanlayıcısını iptal edip açık notu, sekmeleri, modalı ve haritayı kapatıyordu: not
yazımdan ~7 sn sonra kapanıyor, 60 sn'lik tetikleyici yazmanın ilk 800 ms'ine denk gelirse
metin kayboluyordu.

**Çözüm:**

- 05-11-2026: eski senkron `PISI_LEGACY_SYNC_ENABLED = false` ile kapatıldı. `loadProject`,
  yüzeyleri kapatmadan önce `flushPisiPendingSaves()` ile bekleyen kayıtları yazar; aynı proje
  yeniden yüklenirken sekmeler, aktif not ve imleç korunur (`renderer/tree/pisi-project-reload.mjs`).
  Bu davranışın E2E'si artık `scripts/electron-project-reload-e2e.mjs`'tir.
- 17-11-2026 (S3): yeni eşleştirme sistemi senkron turunda `loadProject` çağırmaz; açık notta
  yalnız değişen bloklar yerinde değişir, imleç, kaydırma ve sekmeler korunur, kaydedilmemiş
  değişikliği olan belge o turda ertelenir (`scripts/electron-sync-client-e2e.mjs`).
- 18-11-2026 (S7): eski kod (`sync-core.js`, `sync-domain.js`, `sync-project-adapter.js`,
  `pisi-sync-settings.mjs`, `window.pisiSync`, `pisi-sync:*` IPC) kaldırıldı. Aynı kural iki
  cihazla da sınanır: senaryo matrisinin 14. senaryosunda telefonun değişikliği gelirken
  masaüstünde yazılan metin, imleç, kaydırma ve sekmeler yerinde kalır, `loadProject` sayısı
  0'dır (`scripts/sync-e2e-matrix.mjs`). Eski projelerdeki `.pisi-sync/` ve
  `.pisi/sync-state.json` silinmez ve senkron edilmez (SV7).

## 5. Editörde fareyle blok sürükle-bırak çalışmıyor

**[Düşük · editor · çözüldü (10-12-2026)]** Bloğun üstüne gelince sağ kenarda bir tutamak belirir
(`renderer/editor/pisi-block-drag.mjs`; sol kenarda başlık katlama oku, madde işareti ve görev kutusu durduğu için sağda); sürükleme
`movePisiBlockSectionTo` ile Alt+Shift+↑/↓'nın bölüm kuralını kullanır, bırakılacak yeri çizgi gösterir, günlüğün görev bölümü son kalır.
E2E `scripts/electron-editor-block-drag-e2e.mjs`. Eski kayıt: `renderer/editor/pisi-block-editor.mjs`
içindeki `handlePisiBlockDrop`, sürüklenen bloğu
`pisiBlocksEditorState.draggedBlockId` üzerinden bulur. Ancak bu alan kaynakta
hiçbir yerde atanmıyor (yalnız `null` yapılıyor) ve bloklar için bir `dragstart`
işleyicisi yok. Bu yüzden hiçbir blok türü fareyle sürüklenerek taşınamıyor.
Bloklar `Alt+Shift+↑/↓` komutlarıyla taşınabiliyor; görsel blokları da bu
komutlarla taşınıyor (`scripts/electron-image-blocks-e2e.mjs`). Fareyle
sürükleme ayrı bir işte ele alınmalı.

## 5a. Türkçe arayüzde "node" ve "map" terimleri hâlâ karışık

**[Düşük · i18n · çözüldü (10-12-2026)]** TR değerleri (`locales/lang-tr.json`, `ui-translations.json` `tr`) ve yalnız TR
gösterilen kaynak metinler "not"/"harita"ya geçti; anahtarlar ve ENG değişmedi, yeni dosyalar "Yeni Not"/"Yeni Harita" adını alır.
Kalan: Project Integrity bulgularının teknik açıklamaları (`main/functions/project-integrity-*.js`, `renderer/.../pisi-project-integrity.mjs`)
ve `[PISI]` günlük iletileri "node"/"map" içerebilir; bunlar zaten İngilizce teknik terimlerle (payload, schema, relationshipViews)
yazılmıştır ve ayrı bir metin temizliğinde ele alınmalıdır. Eski kayıt: Bildirim ve onay metinleri
"not" ve "harita" terimlerine geçirildi (ENG arayüz zaten "note" ve "map"
kullanıyor). Düğme etiketleri, araç ipuçları ve menüler hâlâ "node"/"map"
diyor (ör. "Yeni Node", "Node sil", "Map referansını kaldır"); yeni dosyaların
varsayılan adı da "Yeni Node". Main süreçten gelen bazı hata metinleri de
"node" içeriyor. Bu etiketler ve varsayılan dosya adı ayrı bir terim
geçişinde ele alınmalı; dosya adı değişikliği mevcut projeleri etkilemez,
yalnız yeni dosyaların adını değiştirir.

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

## 5i. Görev satırının üstüne gelince boş çipler görünüp başlığı kaydırıyor

**[Düşük · tasks · çözüldü (10-12-2026)]** Boş çipler artık üstüne gelince görünmez; satırın sonundaki "+" (`[data-pisi-task-chips-more]`,
yeri her zaman ayrılmış, yalnız soluklaşır) satıra `pisi-task-chips-open` sınıfını verir ve boş çipleri açar; fare satırdan çıkınca kapanır
(`renderer/tasks/pisi-task-view.mjs`, `pisi-task-block.mjs`). `scripts/electron-tasks-editor-e2e.mjs` üstüne gelmenin başlığı
oynatmadığını ve "+"nın çipleri açıp kapadığını sınar. Eski kayıt:
Not bloğundaki ve günlük satırındaki boş çipler (Öncelik, Tekrar, Tarih, Etiket) yalnız `:hover` ya da
`:focus-within` iken `display: inline` olur (`renderer/tasks/pisi-tasks.css` `.pisi-task-chip-empty`). Görünür
olunca satırdaki başlık daralır; dar pencerede (ör. 1024 px ve açık sağ panel) başlık kaydırılır ve fare
altındaki metin yer değiştirir: kullanıcının üstüne geldiği `[[Not]]` bağlantısı alt satıra iner, tıklama
çipe düşer. `scripts/electron-tasks-links-e2e.mjs` Windows CI'da (pencere 1024 × 720) bu yüzden düşüyordu;
test artık önce fareyi satıra getirip yerleşim durulduktan sonra ölçüyor. Çözüm önerisi: boş çiplerin yerini
her zaman ayırmak (`visibility`/`opacity`) ya da çipleri başlığın akışından çıkarmak.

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

## 5n. Açık temada Bases-lite'taki not bağlantıları okunmuyor

**[Düşük · arayüz / erişilebilirlik · çözüldü (TD9, 10-12-2026)]** TD9 Açık temada not bağlantılarını `#155799`, `.pisi-sync-muted`'ı
`--pisi-theme-muted` ile çizer; `scripts/electron-tezhip-panels-e2e.mjs` ikisini 4.5:1'le sınar. Eski kayıt:
Bases-lite sonuç tablosundaki not bağlantıları (`.pisi-base-open`) bütün temalarda `#bfd0ff` renginde çizilir. Koyu temada okunur, Açık temada
beyaz zemin üstünde kontrastı yaklaşık 1.5:1'dir. Tezhip'te TD7 bağlantıları lacivert yapar; Açık tema TV7 gereği (Koyu ve Açık değişmez)
o PR'da değiştirilmedi. Çözüm: açık tema için `html[data-pisi-theme='light'] .pisi-base-open { color: var(--pisi-theme-accent) }` ya da
benzeri; Bases'in Tezhip işiyle (TD9) birlikte ele alınabilir. Aynı yerde, senkron bölümündeki açıklamalar (`.pisi-sync-muted`) var olmayan
`--pisi-theme-text-muted` değişkenini okuyup `#9a9a9a`'ya düşer (Açık'ta beyaz üstünde yaklaşık 2.8:1).

## 5o. Açık temada Sheet sütun menüsünde koyu ikon kutuları ve soluk etiketler

**[Düşük · arayüz / erişilebilirlik · çözüldü (10-12-2026)]** Açık temaya özel kurallar (`styles/90-themes.css`,
`html[data-pisi-theme='light']:not([data-pisi-skin='tezhip'])`) tür kutusunu ve "İkon" alanını beyaza alır, etiketleri `#5d6570`
(4.5:1 üstü), alan kenarlarını `#80878f` (3:1 üstü) ile çizer; ölü `td[data-formula]` kuralları silindi. `scripts/electron-tezhip-sheet-e2e.mjs`
Açık temada sütun menüsünü ve görünüm kurallarını 4.5:1 yazı ve 3:1 kenarla sınar. Rollup penceresinin etiketleri gerçekte 5:1'in üstündedir
(ölçüm yardımcısı gradyan zemini okuyamaz); başlık simgesi koyu turuncu oldu. Eski kayıt:
Açık temada Sheet'in sütun menüsünde tür ikonu kutusu (`.pisi-sheet-column-type-icon`) ve "İkon" alanı (`.pisi-sheet-column-icon-input`)
koyu temanın `#1f2023` zemininde kalır; alan etiketleri (`.pisi-sheet-column-property-label`, `#aeb0b5`) beyaz üstünde yaklaşık 2.2:1'dir;
görünüm kuralları penceresindeki seçim kutularının kenarı (`#cfcfcf`) 3:1'in altındadır. TD8 Açık temada yalnız görünmeyen öğeleri (koşullu
renkler, blok başlığı, menü eylemleri) düzeltti; bunlar TV7 gereği bırakıldı. Tezhip'te hepsi düzgündür. Ayrıca açık temanın
`.pisi-sheet-table td[data-formula]` kuralı ölüdür: Sheet artık hücreye `data-formula` yazmıyor.

## 5p. Açık temada panellerdeki alan kenarları ve birkaç küçük yazı zayıf

**[Düşük · arayüz / erişilebilirlik · çözüldü (10-12-2026)]** Alan kenarları Açık temada `#80878f` (görev seçicileri
`renderer/tasks/pisi-task-panel.css`'te), küçük yazılar `#5d6570`, simgeler `#8a5100`'dür; Koyu ve Tezhip değişmez.
`scripts/electron-tezhip-panels-e2e.mjs` Açık temada Bases, özellik düzenleyicisi ve görev listesinin alan kenarlarını 3:1, sözdizimi
satırını, sonuç türü rozetini ve Bağlantılar sayısını 4.5:1'le sınar. Eski kayıt:
TD9'un ölçümü Açık temada (Tezhip'te değil) şunları buldu: görev panelinin süzgeç ve durum seçicileri (`.pisi-task-filter`,
`.pisi-task-card-status`) kenarı yaklaşık 1.4:1, Bases-lite'ın sorgu alanı ve kayıtlı filtre seçicisi ile özellik satırlarının alanları
yaklaşık 1.6:1'dir (3:1 gerekir). Arama sekmesindeki sözdizimi satırı (`.pisi-right-search-syntax`, 3.4:1), sonuç türü rozetleri (4.4:1) ve
Bağlantılar'daki sayılar ve rozetler (4.3:1) 4.5:1'in biraz altındadır; arama kutusunun simgesi ve sonuç simgeleri turuncudur. TD9 Açık temada
yalnız okunmayan öğeleri düzeltti; bunlar TV7 gereği bırakıldı. Tezhip'te hepsi düzgündür.

## 6. Güncel doğrulama snapshot’ı

6 Ekim 2026 current `main` kontrolü:

- package version: **0.11.0**,
- CI runtime: **Node.js 24**,
- runtime ve full dependency audit: **moderate+ temiz** (5 Kasım 2026 itibarıyla istisna yok),
- Electron E2E: **başarılı**; startup/smoke, gerçek node+map persistence akışı
  ve kritik task/Sheet/Canvas restart regresyonları geçti,
- Cross-platform Packaging Smoke: Windows + macOS + Linux job’ları
  **başarılı**; Windows NSIS/Portable x64+ARM64 gerçek paket üretimi doğrulandı.

6 Ekim snapshot’ındaki eski audit blocker bilgisi artık tarihsel referanstır. Güncel audit guard runtime ve full ağacı istisnasız doğrular. Source-validation metrikleri yeni CI koşusuyla yeniden doğrulanmalıdır:

- repository Prettier check: **başarılı**,
- syntax check: **372 JavaScript/ES module dosyası**,
- architecture ownership: **121 module / 1275 binding**,
- i18n doğrulaması: **990 key / 149 renderer module**,
- checkJs global üretimi: **1033 runtime-owned identifier**,
- TypeScript `checkJs`: **başarılı / 0 hata**,
- Node regresyon testleri: **664/664 başarılı**.

Bu metriklerin güncel sayıları CI her çalıştığında yeniden üretilir; audit politikası artık yeni veya kapsamı genişleyen bulguları fail-closed biçimde engeller.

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

Yeni bir kaynak-kod açığı doğrulandığında bu dosyaya ayrı başlık olarak
eklenmelidir; tarihsel tamamlanmış maddeler yeniden “current issue” gibi
taşınmamalıdır.
