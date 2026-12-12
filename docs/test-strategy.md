# Test stratejisi

Bu belge testlerin nasıl yazılacağını ve kaynak kodu okuyan eski testlerin ne olacağını anlatır. Kural CLAUDE.md'deki "Definition of Done" ile aynıdır: yeni davranış için davranış testi yazılır, kaynak kodu regex ile okuyan yeni test yazılmaz.

## Katmanlar

| Katman               | Nerede                                             | Ne zaman                                                                                     |
| -------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Birim / saf modül    | `tests/*.test.mjs`, modülü doğrudan import eder    | `shared/*.mjs`, `*-core.js`, `renderer/**/pisi-*-core.mjs` gibi Electron'suz modüller        |
| Main store davranışı | `tests/*.test.js` + `tests/main-store-harness.cjs` | Kayıt, görev, ilişki, map ve Trash store'ları gerçek dosyalarla, geçici bir proje klasöründe |
| Electron E2E         | `scripts/electron-*-e2e.mjs` (CDP)                 | Kullanıcı akışları; Linux (xvfb) ve Windows'ta CI'da, macOS isteğe bağlı                     |
| Mimari kurallar      | `npm run check:*` ve aşağıdaki (a) grubu           | Kodun şekli gerçekten kural olduğunda                                                        |

`tests/main-store-harness.cjs`:

- main.mjs ile aynı sırayla depolama zincirini yükler: path security → dosya sistemi → document/task/relationship/map/Trash store'ları.
- Electron'u taklit eder.
- runtime.js'in sağladığı birkaç sabiti global olarak tanımlar.
- Yeni main davranış testleri bu yardımcıyı kullanmalıdır; `extractFunction` + `vm` ile fonksiyon kopyalamak yerine gerçek modül çağrılır.

## Kapsam

`npm run test:coverage`:

- Node'un yerleşik kapsam ölçümüyle birim testlerini koşar.
- `coverage/lcov.info` ve `coverage/summary.md` dosyalarını üretir.
- Coverage iş akışı özeti job summary'ye ve PR'daki tek bir yoruma yazar; yorum her push'ta güncellenir.
- Eşik yoktur.
- Yalnız testlerin yüklediği dosyalar ölçülür. E2E kapsamı dahil değildir.

## Kaynak okuyan testler

Envanter `node scripts/list-source-tests.mjs` ile alınır; `--json` ile makine okunur çıktı verir.

Bir test dosyası şu durumlarda kaynak okuyan sayılır:

- `readMainSource`, `readRendererSource`, `readCssSection` veya `extractFunction` kullanıyorsa;
- ya da depodaki bir kaynak dosyasını (`main/`, `renderer/`, `styles/`, `preload.js`, `index.html`, …) doğrudan okuyorsa.

12-12-2026 itibarıyla 271 test dosyasının 116'sı kaynak okuyor (13-11-2026'da 216 dosyanın 128'i). Güncel liste ve sayılar envanter komutuyla alınır; belge dosya dosya liste tutmaz.

Kaynak okuyan testler iki gruptur:

- **Korunacak mimari kurallar:** kodun şeklinin sözleşmenin kendisi olduğu yerler: güvenlik sınırları, sürüm ve paketleme yapılandırması, sözleşme kayıtları, yükleme sırası, npm audit politikası, paketlenen yazı tipleri ve lisanslar. Bu testler regex ile kalabilir. Yeni bir kural uygunsa `check:architecture`'a taşınır.
- **Davranış testine çevrilecekler:** arayüzü ya da iş mantığını kodun yazılış biçimi üzerinden doğrulayanlar. Yeniden düzenlemede bozulurlar ama gerçek hatayı kaçırırlar. Bir dosyaya dokunan PR, o dosyanın testini mümkünse davranış testine çevirir. Öncelik sırası: (1) veri kaybı riski: kayıt, görev, silme/geri yükleme; (2) yarış durumları ve projeksiyonlar; (3) görünüm ve stil.

Çevrilen bir testin gerçekten hata yakaladığı kasıtlı bozmayla doğrulanır: davranış bozulunca yeni test düşmelidir. Başka bir CI kapısının (`check:*`, Prettier, ESLint) birebir denetlediğini tekrarlayan kaynak testi yazılmaz, bulunursa silinir.

`shared/` modüllerinin testleri `tests/shared-*.test.mjs` dosyalarındadır ve modülü doğrudan import eder. `tests/shared-desktop-wrappers.test.mjs` masaüstünün aynı fonksiyonları kullandığını doğrular.

## Platformlar

Electron E2E matrisi:

- **ubuntu-latest:** `xvfb-run -a npm run test:e2e`.
- **windows-latest:** `node scripts/run-electron-e2e.mjs`. Aynı betikleri koşar, ilk hatada durmaz ve sonuç tablosunu job summary'ye yazar.
- **macOS:** Actions'ta "Run workflow" ile `macos` girdisi açılınca eklenir.

Windows'a özgü kurallar:

- **Satır sonları:** `.gitattributes` her checkout'ta LF tutar.
- **Geçici klasörler:** `fs.realpath` ile çözülür, çünkü `os.tmpdir()` 8.3 kısa ad döndürebilir (`RUNNER~1`).
- **Dosya kilitleri (EBUSY/EPERM):** silmeler `maxRetries` ile yapılır.
- **Yerleşim:** yerleşime bağlı E2E betikleri görünüm alanını CDP ile 1400×900'e sabitler (`Emulation.setDeviceMetricsOverride`) ve odak öykünmesini açar, çünkü Windows runner'ı pencereyi küçük ekrana sığdırır ve arka planda tutar.
- **Arka plan yavaşlatması:** E2E betikleri Electron'u `--disable-background-timer-throttling`, `--disable-renderer-backgrounding`, `--disable-backgrounding-occluded-windows` ve `--disable-features=CalculateNativeWinOcclusion` ile açar. Arka planda ya da örtülü kalan test penceresinde zamanlayıcılar, kareler ve görünür alana göre yerleştirme durmaz; aksi hâlde uzun basma, ok tuşuyla gezinme ve kamera beklemeleri rastgele düşer.
- **Yollar:** `path.join` ile kurulur. Karşılaştırmadan önce `/` biçimine çevrilir.
