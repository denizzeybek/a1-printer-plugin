# A1 Printer Plugin

Bambu Lab A1 için Claude Code plugin'i. Ne basacağını yaz, uygun ayarları seçip modeli dilimlesin.

```
/printer:print petg banyo için duvar rafı
```

> **Durum: v0.2, erken sürüm.** Ayar seçimi resmi A1 profilleriyle test edildi. Gerçek Bambu Studio ile dilimleme ve gerçek yazıcıda baskı henüz denenmedi. Basmadan önce dosyayı Bambu Studio'da mutlaka kontrol et.

## Mac'e kurulum

**1. Gerekenleri kur** ([Homebrew](https://brew.sh) ile)

```bash
brew install node
brew install --cask bambu-studio
```

Node 20 veya üstü yeterli. [Claude Code](https://code.claude.com/docs) da kurulu olmalı.

**2. Bambu Studio'yu bir kez aç**, ilk kurulum ekranında yazıcı olarak **Bambu Lab A1, 0.4 nozzle** seç.

**3. Plugin'i kur.** Terminalde `claude` yaz, açılınca sırayla:

```
/plugin marketplace add denizzeybek/a1-printer-plugin
/plugin install printer@a1-printer
```

Komut görünmezse Claude Code'u kapatıp yeniden aç.

**4. Kurulumu kontrol et** (terminalde):

```bash
git clone https://github.com/denizzeybek/a1-printer-plugin.git
node a1-printer-plugin/scripts/printer.mjs doctor
```

`studio` bir yol göstermeli, `problems` boş (`[]`) olmalı.

## Kullanım

```
/printer:print [filament] <ne basacağın>
```

| Örnek | Ne olur |
|---|---|
| `/printer:print masaüstü kalemlik` | Filament yazılmadı, PLA kullanılır |
| `/printer:print petg banyo için duvar rafı` | PETG, sağlam parça ayarı |
| `/printer:print pla 10 cm ejderha figürü` | İnce katman, otomatik destek |
| `/printer:print arabada kullanacağım telefon tutucu` | PLA'nın sıcakta yumuşayacağını söyler, ASA önerir, onay bekler |

Model dosyasını (STL, 3MF, OBJ) mesaja yolunu yazarak ver, yazmazsan Claude sorar. Sonuç, modelin yanına `model_tür_filament.3mf` olarak kaydedilir.

Sonra dosyayı Bambu Studio'da aç, parçanın duruşunu ve desteği kontrol et, baskıyı başlat. **Plugin yazıcıya bağlanmaz ve baskı başlatmaz.**

**PETG'li destek önerisi:** PLA ile ev eşyası basarken destek gerekiyorsa ve alt yüzey düzse, Claude desteğin modele değen katmanlarını PETG yapmak isteyip istemediğini sorar. Kendiliğinden uygulamaz. Evet dersen Bambu Studio'da yapacağın adımları verir, çünkü plugin tek filamentle dilimler. Figürlerde ve sağlam parçalarda sormaz: figürde süre çok uzayabilir, sağlam parçada katmanlar zayıflayabilir.

Baskı bitince sonucu Claude'a söyle ("köşesi kalktı" gibi). Günlüğe yazar, sonraki benzer baskıda dikkate alır.

## Filamentler

| Ad | Ne için | Dikkat |
|---|---|---|
| `pla` (varsayılan) | Figür, süs, ev içi | Arabada yumuşar |
| `petg` | Banyo, mutfak, daha sağlam parça | Kuru tut |
| `tpu` | Kılıf, conta, kaydırmaz ayak | AMS lite yerine dış makaradan besle |
| `asa` | Güneş ve sıcak gören parça | A1'de zor basılır, iyi havalandır |

## Baskı türleri

| Tür | Temel alınan resmi profil | Değişen |
|---|---|---|
| Figür | 0.16mm Optimal | Otomatik ağaç destek |
| Ev eşyası | 0.20mm Standard | 3 duvar |
| Sağlam parça | 0.20mm Strength | Yok |
| Araba parçası | 0.20mm Strength | Yok, ısı kontrolü eklenir |
| Ölçü provası | 0.24mm Draft | Yok |

Kendi ayarların için [`rules.json`](rules.json) dosyasını düzenle. Repoyu klonladıysan değişikliği kurmadan denersin:

```bash
claude --plugin-dir ./a1-printer-plugin
```

## Güncelleme ve kaldırma

```
/plugin marketplace update a1-printer
/plugin uninstall printer@a1-printer
```

## Sorun giderme

| Sorun | Çözüm |
|---|---|
| "Bambu Studio bulunamadı" | Uygulama `/Applications` içinde olmalı. Başka yerdeyse `BAMBU_STUDIO_CLI` ve `BAMBU_STUDIO_PROFILES` değişkenlerini ayarla |
| "profili yok" veya "Bilinmeyen ayar" | Bambu Studio güncellemesi isimleri değiştirmiş olabilir. `doctor` çalıştır, çıktıyı issue olarak aç |
| "Onay gerekli" | Filament bu iş için riskli. Önerileni seç veya Claude'a kabul ettiğini söyle |

## Sınırlar

- Sadece A1, 0.4 nozzle, tek renk.
- Ayarları ve renkleri hazır MakerWorld dosyalarını doğrudan Bambu Studio'da aç, plugin o ayarları ezer.
- macOS için hazırlandı. Diğer sistemlerde yukarıdaki iki değişken gerekir.

## Geliştirme

```bash
npm test
```

Bambu Studio kuruluysa profil testleri de çalışır, yoksa atlanır. Bambu Studio her güncellendiğinde tekrar çalıştır. Baskı günlüğü `~/.a1-printer/log.jsonl` dosyasındadır.

## Lisans

MIT. Bağımsız bir topluluk projesidir, Bambu Lab ile bağlantısı yoktur.
