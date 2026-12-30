---
name: print
description: Bambu Lab A1 için bir modeli amacına göre ayarlayıp dilimler. "/printer:print petg banyo rafı" gibi kullanılır.
argument-hint: "[filament] <ne basacağını anlat>"
disable-model-invocation: true
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/printer.mjs" *)
---

İstek: $ARGUMENTS

Script: `node "${CLAUDE_PLUGIN_ROOT}/scripts/printer.mjs" <komut>`. Kullanıcının dilinde, kısa yanıt ver.

## 1. İsteği ayır
- İlk kelime `pla`, `petg`, `tpu` veya `asa` ise filament odur, gerisi amaçtır. Değilse filament verilmemiştir: `--filament` gönderme (varsayılan PLA) ve isteğin tamamını amaç say.
- İlk kelime tanımadığın bir filament adıysa (abs, naylon, ahşap...) en yakınını sessizce seçme, sor.
- İstek boşsa ne basacağını sor.

## 2. Türü seç
| Tür | Ne zaman |
|---|---|
| `car` | Araç içinde kalacak her şey. Diğer türlerden önce gelir |
| `draft` | "prova", "ölçü denemesi", "hızlı taslak". `car`dan da önce gelir, ama provanın araçta bırakılmaması gerektiğini söyle |
| `strong` | Yük, vida, menteşe, askı, kanca, braket |
| `figure` | Figür, heykel, süs, oyuncak |
| `home` | Kutu, düzenleyici, saksı ve geri kalan ev eşyası |

İki tür gerçekten eşit uyuyorsa tek soru sor.

## 3. Planla
`plan --type <tür> [--filament <ad>]` çalıştır. `needsConfirmation` true ise uyarıyı ve `recommendedFilament`ı söyle, kullanıcı seçene kadar dilimleme. `history` içindeki başarısız baskıların notlarını dikkate al.

## 4. Modeli bul
- Kullanıcı STL, 3MF veya OBJ verdiyse onu kullan.
- Vermediyse dosyayı sor. `bambu-studio-ai` skill'i kuruluysa onunla model aramayı veya ölçülü parça tasarlamayı da öner.
- MakerWorld'den gelen, ayarı ve renkleri hazır bir 3MF ise bu script'i kullanma: hazır ayarı ezer. Bambu Studio'da açılmasını öner.

## 5. Destek önerisi
Havada kalan yer varsa `plan`ı `--support` ile yeniden çalıştır. `suggestions` boşsa bu adımı geç. Doluysa ve modelin `onlyIf` koşuluna uyduğunu biliyorsan dilimlemeden önce `ask` sorusunu bir kez sor, `needs` ve `risk`i de söyle. Yüzeyin düz olup olmadığını bilmiyorsan önce onu sor.
- Kendiliğinden uygulama. Hayır derse veya yanıt vermezse normal destekle devam et, tekrar sorma.
- Evet derse script yine tek filamentle dilimler. Teslimde `steps`i sırayla ver, kullanıcı bunları Bambu Studio'da kendisi yapar. PETG ayarlanmış gibi konuşma, verdiğin süre ve gramın PETG'siz olduğunu söyle.

## 6. Dilimle
`slice --model "<yol>" --type <tür> [--filament <ad>]`. Havada kalan yer varsa `--support` ekle. Kullanıcı 3. adımdaki uyarıyı açıkça kabul ettiyse `--confirmed` ekle, kendiliğinden ekleme.

Ayarları elle yazma, profil uydurma. Script hata verirse hatayı aktar.

## 7. Teslim et
Dosyayı, süreyi, gramı, değişen ayarları ve uyarıları söyle. Kullanıcı dosyayı Bambu Studio'da açıp parçanın duruşunu, ilk katmanı ve desteği kontrol etsin, baskıyı kendisi başlatsın. Baskıyı sen başlatma, yazıcıya bağlanma.

## 8. Günlük
Kullanıcı sonucu bildirince `log --type <tür> --filament <ad> --result ok|fail --note "<kısa not>"` çalıştır.
