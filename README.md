# Kıvılcım

Kendi yapay zeka anahtarınla çalışan, Türkçe konuşan telefon asistanı (Android).
Sunucusu yoktur: anahtarlar ve veriler yalnızca telefonda saklanır.

## Özellikler
- Sohbet ve sesli konuşma (Gemini, OpenRouter, OpenAI, Groq, Claude)
- Rutin, hatırlatma, görev ve günlük brifing (bildirimli)
- Belge okuma (PDF, fotoğraf), ders programı çıkarma
- Bilgi tabanı (notların ve belgelerin sohbette aranır)
- Görsel üretimi, simülasyonlar, havada çizim
- PIN kilidi

## APK'yı GitHub'da derleme (kod bilmeden)
1. github.com'da hesap aç, **New repository** de, adı `kivilcim`, **Public** seç, oluştur.
2. Depoda **Add file > Upload files** de. Bu klasörün **içindekileri** (www, test, scripts, assets, .github, package.json, capacitor.config.json ...) sürükle bırak. Gizli `.github` klasörü de dahil olmalı. **Commit changes** de.
3. **Actions** sekmesine gir. İlk seferde "I understand my workflows, go ahead and enable them" çıkarsa onayla.
4. Soldan **Android APK** seç, sağdaki **Run workflow** düğmesine bas.
5. 8-15 dakika bekle. Yeşil tik çıkınca işleme gir, en altta **Artifacts** bölümündeki `kivilcim-apk` dosyasını indir.
6. Zip'i aç, içindeki `app-debug.apk` dosyasını telefona gönder, aç, "bilinmeyen kaynaklardan yüklemeye izin ver" de.

Kırmızı çarpı çıkarsa işleme gir, hata veren adımın yazısını kopyalayıp geliştirene gönder.

## İsim
Uygulama adını değiştirmek için `www/core.js` içindeki `APP` değerini, `capacitor.config.json` içindeki `appName` ve `appId` değerlerini değiştir.

## Yayın
Bu derleme "debug" imzalıdır; arkadaşlarla paylaşmak için yeterlidir. Google Play için ayrıca release imzası, 18 yaşından büyük bir geliştirici hesabı ve gizlilik politikası adresi gerekir (`PRIVACY.md` hazır).
