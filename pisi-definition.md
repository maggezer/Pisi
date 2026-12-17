# PISI canonical veri ve davranış tanımı

## Amaç

PISI; not alma, notları bağlamlandırma, ilişkileri haritalarda görselleştirme,
görevleri planlama ve proje verisini yerel dosyalar üzerinde taşınabilir biçimde
saklama amacıyla geliştirilmiş masaüstü uygulamasıdır.

Bu dosya **canonical mimariyi** tanımlar. Buradaki en önemli kural şudur:

> Aynı semantik veri için birden fazla kalıcı otorite oluşturulmaz.

Renderer görünümü, arama indeksi, diary görünümü, Todo markup'ı,
`connectionTypes` ve map üzerinde çizilen edge nesneleri gerektiğinde canonical
kaynaklardan üretilen **projection** verileridir. Projection verisi canonical
kaynağın yerine geçmez.

## Canonical otorite matrisi

- Node içeriği ve node property değerleri: canonical otorite `.node`; Editor DOM ve arama kayıtları projection'dır.
- Görevler: canonical otorite `.pisi/tasks.json` (sürüm 2); notta ve günlükte yalnız görev kimliği durur (görev bloğu, günlüğün görev bölümü). Panel, gün cetveli, takvim görünümleri, harita, arama ve hatırlatma görevi bu kayıttan çizer.
- Semantik node ilişkileri: canonical otorite `.pisi/relationships.json`; map edge görünümü ve node `connectionTypes` projection'dır.
- Property tanımı, kimliği ve türü: canonical otorite `.pisi/properties.json`; node içindeki okunabilir `name` / `type` kopyaları otorite değildir.
- Map üyeliği, yerleşim, kamera ve presentation: canonical otorite `.map`; renderer map state'i projection'dır.
- Paint/Sheet ağır editor verisi: canonical otorite node sidecar içindeki content-addressed asset dosyalarıdır; renderer'daki `data-image` ve `data-pisi-sheet-model` transient hydration verisidir.
- Notlar arası bağlantılar: `<a class="pisi-wiki-link" data-pisi-node-id="node_…" data-pisi-node-title="Başlık" [data-pisi-link-block="blk_…"]>Başlık</a>`. Hedef, kalıcı not kimliğiyle bulunur; görünen başlık yeniden adlandırmada tüm projede atomik olarak güncellenir. Kimliksiz eski `[[Başlık]]` metni geçerli kalır ve başlığa göre çözülür; "Bağlantıları onar" komutu tek bir notla eşleşenlere kimlik ekler. Markdown kaynak görünümü: `[[Başlık#blk_…|node_…]]`.
- Not görselleri: canonical otorite node sidecar içindeki `image/<sha256>.<png|jpg|gif|webp>` dosyalarıdır. `.node` HTML'i yalnız `<img data-pisi-image-asset="image/…">` referansını, `alt` ve `data-pisi-image-width` değerlerini taşır; görüntülenen `blob:` URL'si oturuma özgü projection'dır ve kaydedilmez. Aynı görsel tek dosyadır, sınır 20 MB'tır, SVG PNG'ye çevrilerek saklanır. Referanssız görseller ancak 24 saat sonra temizlenir.
- Not dosya ekleri: canonical otorite node sidecar içindeki `file/<sha256>.<uzantı>` dosyalarıdır (uzantı özgün addan küçük harfle alınır, `[a-z0-9]{1,16}` dışında `bin`). `.node` HTML'i `<div class="pisi-editor-block pisi-file-block" data-pisi-block-type="file" data-pisi-file-block="1" data-pisi-file-asset="file/…" data-pisi-file-name="…" data-pisi-file-size="…" data-pisi-file-kind="…" contenteditable="false">` bloğunu taşır; içindeki ad/boyut `span`'ları özniteliklerden yeniden üretilir. Aynı içerik tek dosyadır, sınır 20 MB'tır. Tıklama dosyayı main üzerinden (`editor.file.open.v1`, proje içi yol doğrulaması) varsayılan uygulamada açar; çalıştırılabilir uzantılar yalnız klasörde gösterilir. Referanssız ekler görsellerle aynı 24 saatlik süreden sonra temizlenir. Bu blok biçimini tanımayan eski Pisi sürümleri bloğu sanitize ederken düşürebilir; dosyanın kendisi yan klasörde kalır.
- Arama indeksi: kalıcı canonical otoritesi yoktur; bellek içi trigram/search index yeniden üretilebilir projection'dır.
- Version History: `.pisi-history/` recovery verisidir; canonical canlı uygulama durumu değildir.
- Reversible Trash: `.pisi/trash/items/` recovery verisidir; canonical canlı uygulama durumu değildir.
- Crash recovery: `.pisi/mutations/` geçici journal'dır; canonical semantik store değildir.

`.node`, `.map` ve `.pisi/*` store'ları birbirinin yerine veri üretmez. Bir
canonical store eksik veya bozuksa projection'lardan sessizce yeniden
oluşturulmaz.

## Uygulama katmanları

Canonical veri akışının yönü:

```text
UI / view
  -> renderer domain client
  -> preload / IPC transport
  -> main domain command-query dispatcher
  -> domain service / authority store
  -> project storage
  -> filesystem
```

Kurallar:

- Query işlemleri canonical veriyi bilinçli olarak değiştirmez.
- Command işlemleri mutasyonu semantik niyet olarak ifade eder.
- Yeni feature kodu mümkün olduğunda versioned domain command/query
  sözleşmelerini kullanır.
- Çok dosyalı semantik değişiklikler atomic mutation sınırı altında yürütülür.
- Storage katmanı bir veri otoritesi değildir; yalnız proje-scope I/O sınırıdır.
- Renderer aktif projenin gerçek yolu dışına çıkamaz; symlink/junction kaçışı
  reddedilir.

## Proje içindeki temel dosyalar

Basitleştirilmiş yapı:

```text
project/
  Note.node
  inv_Note__node_<id>/
    paint/
      <sha256>.png
    sheet/
      <sha256>.json
  Map.map
  nd_Map__map_<id>/
    Child.node
    inv_Child__node_<id>/
  diary/
    .pisi-diary
    YYYY-MM-DD.node
  .pisi/
    tasks.json
    relationships.json
    properties.json
    mutations/
    trash/
      items/
  .pisi-history/
    <node-id>/
      index.json
      <history-id>.json.gz
```

Dosya ve klasör adları kullanıcı başlığına göre değişebilir; kalıcı kimlik
`node_...`, `map_...`, `task_...` ve `edge_...` kimlikleridir.

## `.node` belgesi

`.node`, UTF-8 JSON'dur. Node'un canonical sorumluluğu:

- node kimliği ve belge metadata'sı,
- zengin metin içeriği,
- node'a ait property **değerleri**,
- fiziksel map sahipliği için `parentMap`.

Basitleştirilmiş canonical örnek:

```json
{
    "pisi": {
        "version": 1,
        "type": "node",
        "id": "node_00000000-0000-4000-8000-000000000000",
        "title": "Örnek Node",
        "sidecar": "inv_Örnek Node__node_00000000-0000-4000-8000-000000000000",
        "createdAt": "2026-10-04T12:00:00.000Z",
        "updatedAt": "2026-10-04T12:00:00.000Z",
        "parentMap": "none"
    },
    "properties": {
        "status_a": {
            "id": "status_a",
            "name": "Durum",
            "type": "multiselect",
            "value": ["Devam ediyor"]
        }
    },
    "content": "<div class=\"pisi-editor-block\" data-pisi-block-id=\"block_...\">Not içeriği</div>"
}
```

### Node'da kalıcı olmayan ilişkisel alanlar

`pisi.connectionTypes` canonical state değildir ve diske yazılmaz. İhtiyaç
olduğunda `.pisi/relationships.json` üzerinden query-time projection olarak
üretilir.

Aynı nedenle node dosyası semantik edge listesinin otoritesi değildir.

### `parentMap`

- standalone node: `none`
- günlük node: `diary`
- map sidecar'ında fiziksel child olan node: parent map kimliği

Bir standalone node başka bir map'te `map.references` üzerinden
görselleştirilebilir; bu durumda kaynak `.node` dosyası taşınmaz ve
`parentMap` değiştirilmez.

## Property sistemi

Property mimarisinde iki farklı veri katmanı vardır:

1. `.pisi/properties.json`: property kimliği, adı ve türünün project-level
   canonical şeması.
2. `.node` içindeki `properties`: o node'a ait değerler.

Canonical editable property türleri:

- `text`
- `number`
- `multiselect`
- `relation`

`rollup` mevcut runtime için internal persisted türdür; normal editable property
menüsünün parçası değildir.

Canonical rollup aggregate değerleri:

- `count`
- `sum`
- `average`
- `min`
- `max`
- `unique`
- `join`

Property rename kimliği değiştirmez. Project-level type değişimi bütün
kullanımlarda kayıpsız uyumluluk doğrulandıktan sonra atomik olarak yapılır.

Eksik property schema, node'lardaki eski biçimleri tarayıp otomatik olarak
canonical şemaya dönüştürmez. Canonical şema ayrı otoritedir; belirsiz veya
desteklenmeyen veri Project Integrity tarafından raporlanır.

## `.map` belgesi

`.map`, UTF-8 JSON'dur. Canonical sorumluluğu semantic relationship değildir;
şunlardır:

- map üyeliği,
- node yerleşimi ve node'a özel görsel customization,
- standalone node reference'ları,
- relationship presentation (`relationshipViews`),
- kamera,
- collapsed/operational görünüm durumu.

Basitleştirilmiş canonical örnek:

```json
{
    "pisi": {
        "version": 1,
        "type": "map",
        "id": "map_00000000-0000-4000-8000-000000000000",
        "title": "Örnek Map",
        "sidecar": "nd_Örnek Map__map_00000000-0000-4000-8000-000000000000",
        "createdAt": "2026-10-04T12:00:00.000Z",
        "updatedAt": "2026-10-04T12:00:00.000Z"
    },
    "map": {
        "nodes": [
            {
                "id": "node_00000000-0000-4000-8000-000000000000",
                "x": 80,
                "y": 80,
                "width": 220,
                "height": 92
            }
        ],
        "references": [
            {
                "id": "node_11111111-1111-4111-8111-111111111111",
                "path": "Notes/Standalone.node"
            }
        ],
        "relationshipViews": [
            {
                "relationshipId": "edge_00000000-0000-4000-8000-000000000000",
                "sourcePort": "bottom",
                "targetPort": "top"
            }
        ],
        "relationshipViewVersion": 1,
        "camera": {
            "x": 0,
            "y": 0,
            "zoom": 1
        },
        "collapsedHubs": []
    }
}
```

`map.nodes[]` içindeki `x`, `y`, `width`, `height` o map için canonical layout
durumudur. Aynı node farklı map'lerde farklı konumda bulunabilir.

`relationshipViews` yalnız presentation verisi tutabilir:

- `relationshipId`
- `sourcePort`
- `targetPort`
- opsiyonel görsel `customization`

Endpoint, ilişki türü, yön/role, label veya relationship property'leri
`relationshipViews` içinde canonical olarak tekrar tanımlanmaz.

### `map.edges` yoktur

Semantic `map.edges` / `.map.data.map.edges` current persistence contract'ın
parçası değildir ve map açılırken otomatik migration yapılmaz. Canonical
semantic ilişki `.pisi/relationships.json` içinde bulunmalıdır.

Renderer'ın çizdiği edge, canonical relationship ile map presentation
verisinin runtime projection'ıdır.

## Canonical semantic relationships

Project-wide ilişki otoritesi:

```text
.pisi/relationships.json
```

Basitleştirilmiş kayıt:

```json
{
    "version": 1,
    "relationships": [
        {
            "id": "edge_00000000-0000-4000-8000-000000000000",
            "sourceId": "node_A",
            "targetId": "node_B",
            "type": "down-hub",
            "sourceRole": "down-hub",
            "targetRole": "up-hub",
            "direction": "directed",
            "createdAt": "2026-10-04T12:00:00.000Z",
            "updatedAt": "2026-10-04T12:00:00.000Z"
        }
    ]
}
```

Desteklenen temel semantik ilişki davranışları:

- `down-hub`: hiyerarşik parent-child
- `co-level`: denk/undirected ilişki
- `stream`: süreç veya akış; hiyerarşik parent oluşturmaz

Canonical graph kuralları self-loop, bozuk ID, semantic duplicate, ikinci
hiyerarşik parent ve hierarchy cycle gibi geçersiz durumları reddeder veya
explicit kullanıcı/domain operasyonu üzerinden güvenli semantiğe dönüştürür.

Bir node'un `connectionTypes` görünümü bu store'dan türetilir; ayrı persisted
semantic authority değildir.

## Görevler ve Calendar / Diary

Görev sistemi `docs/task-plan.md` belgesindeki fazlarla yeniden kurulur (G0–G10).
Bu bölüm G2'den sonraki biçimi anlatır.

Canonical görev otoritesi:

```text
.pisi/tasks.json
```

Görevin bütün bilgisi burada durur: kimlik (`task_<uuid>`), başlık (düz metin,
tek satır, en çok 500 karakter), etiketler (`tags`), durum, öncelik (**1-5**), bitiş günü
(`dueDate`, `YYYY-MM-DD`) ve saati (`dueTime`, `HH:MM`), tekrar
(`repeat`, `completionOffsetDays`), hatırlatma (`reminderMode`, `reminderAt`),
bağımlılıklar, elle sıra (`manualOrder`), yer (`noteId` ya da `diaryDate`),
süreler, tekrar eden görevin tamamlanan günleri (`completions`) ve yapılmayan
günleri (`missed`), zaman damgaları (`createdAt`, `updatedAt`, `completedAt`,
`completedOn`).

```json
{
    "version": 2,
    "updatedAt": "…",
    "tasks": [
        {
            "id": "task_…",
            "title": "Spor [[Antrenman Planı]]",
            "tags": ["sağlık"],
            "status": "todo",
            "priority": 3,
            "dueDate": "2026-11-22",
            "dueTime": null,
            "repeat": "daily",
            "completionOffsetDays": null,
            "reminderMode": "none",
            "reminderAt": null,
            "dependencies": [],
            "manualOrder": 1732179600000,
            "noteId": "node_…",
            "diaryDate": null,
            "durationMinutes": 0,
            "actualMinutes": 0,
            "completions": [{ "date": "2026-11-21", "dueDate": "2026-11-21", "at": "…" }],
            "createdAt": "…",
            "updatedAt": "…",
            "completedAt": null,
            "completedOn": null
        }
    ]
}
```

Alan kuralları `shared/task-model.mjs`'tedir (masaüstü ve mobil aynı kodu
çalıştırır). Masaüstü sürüm 1 ve 2'yi okur, 2 yazar; bilinmeyen alanlar ve üst
düzey anahtarlar korunur. Sürüm 1'den kalan alanlar (`source`, `todoTag`,
`scheduledAt`, `deadline`) okunmaz ve silinmez. Böyle bir kaydın yeri yoktur;
Project Integrity onu "yeri olmayan görev" (`task-place-missing`) olarak gösterir
ve bugünün günlüğüne bağlamayı önerir (G8). Pisi Mobil de G8'den beri sürüm 2
yazar ve görevin günleri değişince günlük bölümünü aynı kuralla yazar.
Okunamayan `tasks.json` ezilmez; görevler salt okunurdur.

Etiketler ve not bağlantıları (`docs/task-plan.md` G6) da yalnız bu kayıttadır:

- `tags`: `#` olmadan, not etiketlerinin karakter kuralıyla (harf, rakam, `_`,
  `-`; seviyeler `.` ile) en çok 20 etiket, her biri en çok 64 karakter. Büyük
  küçük harf farkıyla tekrar eden etiket tek sayılır; ilk yazılış ve sıra
  korunur. Alanı olmayan eski kayıt boş liste okunur. Etiket değişikliği bir alan
  değişikliğidir: hiçbir `.node` okunmaz ya da yazılmaz. Etiketler paneli etiketli
  görevleri `tasks.json`'dan listeler; arama görevi etiketiyle de bulur.
- Başlıktaki bağlantı düz metindir: `[[Not başlığı]]` ya da
  `[[Not başlığı#blk_…]]`. Kimlik yazılmaz; bağlantı notlardaki eski
  `[[Başlık]]` metni gibi başlıkla çözülür (aynı başlıkta birden çok not varsa
  seçici açılır). Editörde başlıkta `[[` yazınca bağlantı menüsü açılır ve seçilen
  not bu metinle girer; Ctrl/Cmd+tıklama notu açar. Panel kartı bağlantıyı notun
  başlığıyla çizer ve her bağlantıya bir düğme verir. Bağlantılar panelinde
  başlığı bu nota bağlanan görev geri bağlantı sayılır.
- Not yeniden adlandırılınca (`project.item.rename.v1`) başlığında `[[Eski]]`
  olan görevler `[[Yeni]]` olur; notlardaki bağlantılarla aynı atomik
  mutation'da ve tek `tasks.json` yazmasıyla. Eski başlığı taşıyan başka bir not
  varsa metin değişmez (notlardaki eski bağlantı kuralı). Yeni başlık köşeli
  parantez içeriyorsa ya da görev başlığını 500 karakterin üstüne çıkarıyorsa o
  başlık değişmez.

Canonical priority aralığı **1-5**'tir. Canonical durumlar: `todo`, `doing`, `waiting`, `blocked`, `done`. Tekrar
değerleri: `none`, `daily`, `weekdays`, `weekly`, `biweekly`, `monthly`,
`after-completion`. Tekrar eden görev tamamlanınca yeni kayıt açılmaz:
tamamlama `completions`'a yazılır ve görev, tamamlandığı günden sonraki ve
bugünden önce olmayan ilk tekrara ilerler (`docs/task-plan.md` §3.2.3).
Tamamlama işaretlenen satırın gününe sayılır: geçmiş bir günün günlüğünde
işaretlenen görev o gün, öteki her yerde bugün tamamlanır.

Geciken görev bugüne taşınmaz, kendi gününde kalır. Takvimli tekrarda
(`daily`, `weekdays`, `weekly`, `biweekly`, `monthly`) bitiş günü geçmiş görev
uygulama açılınca ve gün değişince bugüne ya da kuralın sonraki ilk tarihine
gelir (gün devri, `task.rollover.v1`). Cihazın Pisi'yi en son açık tuttuğu gün
(ya da görevin yazıldığı bitiş günü) yapılmayan gün olarak `missed`'e
(`YYYY-MM-DD`, sıralı; boşsa alan yazılmaz) girer ve o günün günlüğünde açık
kalır; Pisi'nin açılmadığı günler girmez. Yapılmayan günde işaretlenen tamamlama
`{ "date": gün, "dueDate": gün }` olur ve görevi ilerletmez. Son açık gün cihaz
ayarıdır, projeye yazılmaz. Senkronda `missed` iki tarafın birleşimidir.

### Görevin yeri ve notta görev bloğu

Her görevin bir yeri vardır: normal bir not (`noteId`) ya da bir günün günlüğü
(`diaryDate`). Notta görev tek bir boş bloktur:

```html
<div class="pisi-editor-block pisi-task-block" data-pisi-block-id="blk_…" data-pisi-block-type="task" data-pisi-task-id="task_…" contenteditable="false"></div>
```

Bloğun içi dosyaya yazılmaz; editör onu görev kaydından çizer ve kayıtta
yeniden boşaltır. Blok HTML'ini yalnız `shared/task-blocks.mjs` üretir. Eski
`todo.<öncelik>.<tarih>` etiketi ve `data-pisi-todo-*` öznitelikleri görev
değildir; eski notlarda sıradan etiket ve metin olarak kalır (geçiş adımı yoktur).

Görev değişikliklerini masaüstünde yalnız ana süreçteki görev servisi yazar
(`main/functions/task-service.js`, `task.*.v1` komutları). Görev alanı
değişikliği hiçbir `.node` dosyasını okumaz ya da yazmaz. Notun editörde
kaydı, kayıttan önceki ve sonraki içerikteki görev kimliklerini karşılaştırır:
yeri bu not olan ve bloğu nottan çıkan görev çöp kutusuna gider; çöp kutusundaki
bir kimlik nota gelirse görev geri döner. Senkron bu karşılaştırmayı çalıştırmaz.
Bir günlüğe gelen (yapıştırılan) ve çöp kutusundan dönen görevin yeri o günün
günlüğü olur (`diaryDate`); bloğu kayıttan çıkar ve görev günlüğün görev
bölümünde görünür.

Editörde (`docs/task-plan.md` G3) görev `/todo`, satır başında `[ ]` ya da `[]`
ve boşluk, "görev" blok türü ve araç çubuğundaki görev düğmesiyle oluşturulur;
önce `task.create.v1` çalışır, sonra blok nota girer. Başlık tek satır düz
metindir ve yalnız `tasks.json`'a yazılır. Kopyalanan görev bloğu yeni kimlikli
bir kopya görevdir; kesilip yapıştırılan blok kimliğini korur (taşıma). Klavye
ve yapıştırma kuralları `docs/editor-keyboard-rules.md` ve
`docs/editor-paste-rules.md`'dedir.

Hatırlatmalar: `reminderAt` (`YYYY-MM-DDTHH:MM`, yerel saat) kesin hatırlatma
anıdır ve önceliklidir. Yoksa `reminderMode` (`due-morning`, `day-before`,
`three-days-before`) `dueDate`'ten Ayarlar'daki varsayılan saatle (ön tanım
09:00) her planlamada türetilir; türetilen an `tasks.json`'a yazılmaz.
Zamanlama main süreçteki hatırlatma servisindedir
(`main/functions/reminder-service*.js`); bildirimden "Tamamlandı" görev
servisinin `task.complete.v1` komutudur. `.pisi/reminder-state.json` (`shown`,
`pending`, `snoozed`) yalnız sunum durumudur, görev otoritesi değildir; bozuksa
üzerine yazılmaz. Uygulama kapalıyken zamanı geçen hatırlatmalar açılışta tek
bir özet bildirim ve "kaçırılanlar" listesi olarak gösterilir.

### Diary

PISI diary klasörü proje kökündeki `diary/` klasörüdür ve `.pisi-diary`
marker'ı ile yönetilir. Tarihli node dosya adı `YYYY-MM-DD.node`, görünen
başlık `DD-MM-YYYY` biçimindedir.

Bir günün görevleri (`shared/task-diary.mjs`): yeri o günün günlüğü olan, bitiş
günü o gün olan, o gün tamamlanmış görevler ve o gün yapılmayan tekrarlar
(`missed`). Günlüğün son bloğu bu görevlerin
kimliklerini taşıyan görev bölümüdür:

```html
<div class="pisi-editor-block pisi-diary-tasks" data-pisi-block-id="blk_diary-tasks-2026-11-21" data-pisi-block-type="diary-tasks" contenteditable="false">
    <div data-pisi-task-ref="task_…"></div>
</div>
```

Bölüm `tasks.json`'dan belirlenimci olarak üretilir (aynı kayıtlardan her cihaz
aynı baytları üretir); okunup göreve çevrilmez. "Görevler" başlığı dosyaya
yazılmaz, editör çizer. Bölüm yalnız görevin günleri değişince yazılır; bir
görevin girdiği günün günlüğü yoksa oluşturulur, silinen bir günlük o güne yeni
bir görev girene kadar yeniden oluşturulmaz. Başlık, durum, öncelik, saat ya da
hatırlatma değişikliği bölümü değiştirmez. Günlük kaydedilince bölüm kuraldan
yeniden üretilir. Günlükte oluşturulan görevin yeri o günlüktür ve bitiş günü
varsayılan olarak o gündür. Editör bölümü başlık, satırlar (her satırın başlığı
düzenlenir) ve sonda bir "Görev ekle" alanıyla çizer; bunların hiçbiri dosyaya
yazılmaz. Geciken görev bugünün günlüğünde gösterilmez. Eski günlüklerdeki
`PISI_DIARY_MANAGED_START…END` bölümleri
dönüştürülmez; sıradan içerik olarak kalır.

Masaüstünde gün cetveli ve görev alanının takvim görünümü (`docs/task-plan.md`
G5; sağ paneldeki ay takvimi 17-12-2026'da kalktı) aynı gün kuralını kullanır:
bir gün, günlük bölümünün listelediği görevlerle işaretlenir ve her görev o
gündeki durumuyla sayılır (`getPisiTaskCalendarSummary`, `shared/task-diary.mjs`;
mobil takvim de aynı fonksiyonu çalıştırır). Açık görevi olan gün ile
görevlerinin hepsi biten gün ayrılır; güne tıklamak o günün günlüğünü açar (yoksa
oluşturur). Görev değişince cetvel yalnız işaretleri yerinde günceller ve hiçbir
dosyaya yazmaz.

### Görevleri gösteren öteki yüzeyler

`docs/task-plan.md` G5'ten beri bütün yüzeyler görevi `tasks.json`'dan okur ve
hiçbiri okurken ya da gezinirken dosya yazmaz:

- Harita rozetleri ve bağımlılık katmanı görevi notuna `noteId` ile bağlar;
  günlükteki ve yeri olmayan görev hiçbir karta düşmez. Gecikme yalnız
  `dueDate`'e ve yerel güne göredir.
- Arama her görev için tek bir kayıt üretir
  (`renderer/search/pisi-search-task-records.mjs`): nottaki, günlükteki ve yeri
  olmayan (eski sürüm 1 kaydı) görevler. Notlar görev için okunmaz; eski
  `todo.` işareti sıradan etikettir. Sonuç görevin yerini açar; yeri olmayan ya
  da notu bulunmayan görevde (ya da Shift+Enter ile) görev ayrıntısı açılır.
- Gezinme kesindir: etiket ve arama sonucu notu yoluyla, bloğu kimliğiyle açar
  (`renderer/navigation/pisi-block-navigation.mjs`); metin ya da etiket
  benzerliğiyle blok aranmaz, yazma yapılmaz. Görev, kimliği ve yeriyle açılır.
- Hatırlatma panelinde "Tamamlandı" `task.complete.v1`, "Aç" görevin yeridir.
- Dışa aktarma görev bloğunu ve günlük bölümünü kayıttan yazar: Markdown'da
  `- [ ] Başlık` / `- [x] Başlık`, HTML, PDF ve DOCX'te kutulu satır; günlük
  bölümü "Görevler" başlığıyla (uygulamanın dilinde) ve her görevin o gündeki
  durumuyla. Kaydı olmayan blok "Görev bulunamadı" yazar.
- Markdown içe aktarmada `- [ ] Başlık` satırı içe aktarılan notun görevi olur
  (blok ve kayıt aynı atomik mutation'da, `tasks.json` tek yazmada).
  Tamamlanma günü bilinmediği için `- [x]` satırı "☑ Başlık" metni olarak kalır.
- Haritada not kopyalama her görevi yeni kimlikle ve yeri kopya not olarak
  kopyalar (kopya kuralı `makePisiTaskCopyFields`, `shared/task-model.mjs`);
  kaydı olmayan blok ve günlüğün görev bölümü kopyaya girmez.
- Not sürüm geçmişinden geri yükleme görevleri geri gelen bloklara uydurur (aşağıda
  Version History).

## Paint ve Sheet sidecar asset modeli

Paint ve Sheet ağır verisi kalıcı node HTML'ine base64/JSON olarak gömülmez.

Node kaydı sırasında:

- Paint PNG bytes SHA-256 ile content-addressed dosyaya yazılır:
  `paint/<sha256>.png`
- Sheet database snapshot SHA-256 ile content-addressed dosyaya yazılır:
  `sheet/<sha256>.json`

Persisted HTML yalnız referansı taşır:

```html
<canvas data-pisi-canvas="1" data-pisi-asset="paint/<sha256>.png"></canvas>

<table data-pisi-sheet="1" data-pisi-sheet-asset="sheet/<sha256>.json"></table>
```

Node açılırken renderer için transient hydration yapılır:

- Paint: `data-image="data:image/png;base64,..."`
- Sheet: `data-pisi-sheet-model="..."`

Dosya ekleri dışa aktarımda: Markdown ve HTML dosyayı `<ad>.assets/` klasörüne
özgün adıyla (çakışmada `-2`, `-3`) kopyalar ve bağıl bağlantı yazar; PDF ve
DOCX yalnız "📎 ad (boyut)" metnini içerir. Eksik ek dışa aktarımı durdurmaz,
yalnız etiket olarak yazılır.

Node HTML veya PDF olarak dışa aktarılırken Paint sidecar'ı hash, PNG imzası
ve boyut sınırına göre doğrulanır; geçerli canvas'lar gömülü PNG `img`
öğelerine çevrilir. Markdown dışa aktarımı, yanında content-addressed PNG
dosyalarını ve bağıl image linklerini üretir. DOCX dışa aktarımı PNG dosyalarını
belgeye ekler ve DrawingML ilişkileri kurar. Proje Markdown dışa aktarımı da
aynı attachment düzenini her node için korur. Eksik veya geçersiz Paint verisi
boş canvas olarak sessizce dışa aktarılmaz.

Sheet dışa aktarımında doğrulanmış sidecar snapshot'ı statik tabloya dönüştürülür.
HTML/PDF görünür hücreleri, Markdown tabloyu, DOCX ise satır ve hücre metnini
içerir. Sidecar eksik veya geçersizse boş tablo üretmek yerine dışa aktarım hata
verir.

Bu hydrated alanlar canonical disk formatı değildir; save sırasında yeniden
sidecar referansına normalize edilir.

Aynı içerik aynı hash dosyasını tekrar kullanır. Değişen içerik yeni immutable
asset üretir. Canlı node veya korunan history snapshot'ları tarafından artık
referans verilmeyen canonical Paint/Sheet asset dosyaları garbage collection ile
silinir. Bilinmeyen/manual sidecar dosyaları bu GC tarafından keyfi olarak
silinmez.

### Sheet modeli

Sheet, project property sisteminden ayrı bir embedded database modelidir.
Canonical Sheet snapshot; stable database/field/item/view kimliklerini,
değer/formül/format kayıtlarını ve view-level filtre/sort/pagination gibi
ayarları taşır.

Current Sheet field türleri:

- `text`
- `number`
- `date`
- `select`
- `mSelect`
- `checkbox`
- `formula`

Sheet modeli eksik veya bozuksa renderer DOM'dan eski bir tablo modelini
otomatik reconstruct/migrate etmez.

## Sidecar klasörleri

Managed sidecar desenleri:

- node: `inv_<başlık>__<node-id>`
- map: `nd_<başlık>__<map-id>`

Map sidecar'ı fiziksel child `.node` dosyalarını taşır. Node sidecar'ı Paint,
Sheet ve node'a ait diğer managed asset'leri taşır.

Başlık rename edildiğinde document ve managed sidecar aynı mutation akışı
içinde hizalanır.

Explorer yalnız tam managed sidecar desenine uyan klasörleri gizler; sırf
`inv_` veya `nd_` ile başlayan normal kullanıcı klasörleri sidecar kabul
edilmez.

## Arama, link ve projection mimarisi

Search index kullanıcı verisinin otoritesi değildir.

Canonical kaynaklar:

- `.pisi/tasks.json`
- `.pisi/relationships.json`
- `.pisi/properties.json`
- `.node`
- `.map`

üzerinden rebuildable search projection üretilir.

Aktif driver `memory-trigram-v1` tabanlıdır. Index:

- silinebilir,
- yeniden kurulabilir,
- stale/failed olduğunda authority repair için kullanılmaz,
- canonical store'a geri yazılmaz.

Bounded `.node` / `.map` watcher değişiklikleri incremental projection delta
uygulayabilir; belirsiz veya büyük değişiklikler full rebuild'e döner.

Unsaved editor içeriği de yalnız transient search overlay'dir.

Metin linkleri (`[[...]]`, block references vb.) ve UI backlink görünümleri
canonical document/relationship verilerinden türetilir; ayrı semantic authority
oluşturmaz.

## Block identity ve kaynak referansları

Editor blokları stabil `data-pisi-block-id` ve `data-pisi-block-type`
kimlikleri taşır. Paragraf, başlık, alıntı, kod, liste ve görev blokları
WYSIWYG görünüm ile Markdown kaynak görünümü arasında dönüştürülebilir.

Block referansları node yolu + block kimliğiyle çözümlenir. Örnek:

```text
relative/path.node#block-id
[[Node#^block-id]]
((block-id))
```

Web/source node'ları `pisi.systemRole = "source"` ile işaretlenebilir. URL,
erişim tarihi, yazar, yayın tarihi, DOI ve citation metadata'sı node property
değerleri olarak tutulur; property kimliği/türü yine project schema'ya tabidir.

## Version History

Version History recovery katmanıdır; canonical live authority değildir.

Current format:

```text
.pisi-history/
  <node-id>/
    index.json
    <epoch>-<iso-zaman>-<hash>.json.gz
```

Kurallar:

- yeni snapshot'lar gzip full-document snapshot'tır;
- delta chain kullanılmaz;
- node başına en fazla 50 version;
- retained history byte bütçesi 24 MiB;
- en yeni snapshot tek başına bütçeyi aşsa bile korunur;
- content-identical save yeni version üretmez;
- restore öncesi `before-restore` snapshot alınır;
- history başka node kimliğine restore edilemez;
- history canonical task/relationship/property store'un yerine kullanılmaz;
- restore notun görevlerini geri gelen bloklara uydurur (`docs/task-plan.md`
  §3.3, G5): görevi bu notta yaşayan blok kalır, görevi çöp kutusunda olan blok
  görevi geri getirir, görevi hiçbir yerde olmayan blok kalır ("Görev
  bulunamadı"), başka bir notta yaşayan görevin bloğu geri gelmez (bir görevin
  tek bloğu olur); restore'un nottan çıkardığı görevler çöp kutusuna gider.
  Günlüğün görev bölümü geri yüklenmez, kuraldan üretilir. Hepsi tek atomik
  mutation'dır.

Atomic sibling `.pisi-backup` dosyası Version History'den ayrı recovery
mekanizmasıdır.

## Reversible Trash

Normal project delete işlemleri OS Recycle Bin yerine project-local reversible
Trash kullanır:

```text
.pisi/trash/items/trash_<id>/
  manifest.json
  payload/
```

Trash manifest; restore için gereken canonical task kayıtlarını, semantic
relationships'leri, dependency/reference bilgilerini ve map presentation
referanslarını arşivleyebilir. Görevler yere göre arşivlenir: silinen notun
(`noteId`) ve günlüğün (`diaryDate`) görevleri aynı öğeye girer. Tek başına
silinen görev (panelden ya da bloğu nottan çıkarılarak) dosya taşımayan `task`
türü bir öğedir; bloğun nottaki yerini de saklar ve geri yüklemede blok oraya
döner.

Delete/restore domain operasyonları atomic mutation altında yürütülür.
Restore full-project rollback değildir; archived payload/state current projeye
conflict kontrolleriyle delta olarak geri birleştirilir.

Permanent delete ve Empty Trash ayrı explicit komutlardır.

## Atomic mutation ve crash recovery

Çok dosyalı semantic değişikliklerde `.pisi/mutations/` altında crash-recovery
journal kullanılır.

Temel sıra:

```text
domain command
  -> validation
  -> atomic mutation journal
  -> authority/document writes
  -> commit
  -> cleanup
```

Başarısız veya yarım mutation canlı state'e sessizce karıştırılmaz. Startup /
recovery gate journal durumunu ele alır.

Tek dosya document yazımlarında geçici dosya + `fsync` + atomic rename
kullanılır. Uygulamanın kendi write event'leri watcher tarafında ayrı
işaretlenir.

## Project Integrity

Project Integrity canonical sınırları denetler. Örnek kontroller:

- geçersiz/duplicate node ve map ID,
- eksik managed sidecar,
- canonical task store sorunları: okunamayan dosya, geçersiz ya da çift kimlik,
  geçersiz alan, bağımlılık döngüsü, kaydı olmayan görev bloğu (yetim), notunda
  bloğu olmayan görev (evsiz), olmayan not, birden çok notta blok (çift
  referans) ve kurala uymayan günlük görev bölümü,
- canonical relationship endpoint/graph sorunları,
- property schema/value drift,
- bozuk map references/layout/relationshipViews,
- stale persisted `connectionTypes`,
- current contract dışı `map.edges`,
- eksik attachment/sidecar asset,
- Trash manifest/payload sorunları,
- unfinished/invalid atomic mutation journal'ları.

Integrity projection'dan authority reconstruct etmez. Belirsiz semantic durum
varsa bunu otomatik olarak "yeşile çevirmek" yerine review/manual issue olarak
raporlar.

## Canonical-only / migration politikası

PISI pre-release canonical-only mimaride çalışır. Aktif runtime'da eski veri
biçimlerini canonical authority'ye sessizce yükselten genel legacy migration
akışları tutulmaz.

Özellikle:

- `map.edges` semantic authority'ye otomatik migrate edilmez;
- persisted node `connectionTypes` semantic authority değildir;
- eski not görev işareti (`todo.*` etiketi, `data-pisi-todo-*`) göreve dönüştürülmez;
- Sheet modeli DOM'dan reconstruct edilmez;
- missing property schema node'lardan otomatik türetilmez;
- Trash restore current contract dışı legacy map edge'lerini canlandırmaz.

Eski veya desteklenmeyen bir state görülürse doğru davranış; canonical store'u
projection'dan uydurmak değil, Project Integrity üzerinden durumu görünür
kılmak ve gerekiyorsa explicit repair/import kararı almaktır.

## Veri güvenliği özeti

- PISI kimlikleri türlerine uygun stabil pattern kullanır.
- Proje dışı path traversal ve symlink/junction escape reddedilir.
- Canonical semantic veri yalnız kendi authority store'u üzerinden değiştirilir.
- Projection taramaları authority üzerinde serbestçe write yapamaz.
- Rename/move/delete gibi çoklu değişiklikler atomic domain akışlarına tabidir.
- Bozuk/boş `.node` veya `.map` sessizce boş document ile ezilmez.
- Kapanış/proje değişimi öncesi bekleyen editor save işlemleri tamamlanır.
- Search/cache/history/trash/recovery katmanları canlı canonical authority gibi
  davranmaz.
