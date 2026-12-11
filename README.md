# AI Video Studio

Gerçek video üretimi yapan, koyu temalı, Türkçe bir AI video stüdyosu.

- **Frontend:** React + TypeScript + Vite (koyu/mor premium SaaS arayüzü)
- **Backend:** Node.js + Express + TypeScript
- **Veritabanı:** PostgreSQL (üretim) / PGlite (yerel, gerçek Postgres motoru)
- **Video sağlayıcı:** Replicate (asenkron tahmin + durum takibi)

## Neler gerçekten çalışıyor?

| Özellik | Durum |
|---|---|
| E-posta ile kayıt / giriş / çıkış | ✅ |
| Kredi sistemi, ücretsiz başlangıç kredisi, iade | ✅ |
| Metinden video | ✅ Replicate anahtarı varsa |
| Fotoğraftan video | ✅ Replicate anahtarı varsa |
| Konuşan portre (TTS + dudak senkronu) | ✅ Replicate anahtarı varsa |
| Sosyal medya şablonları / oranları | ✅ Replicate anahtarı varsa |
| Video listesi, oynatma, MP4 indirme, silme, favori | ✅ |
| Yönetici paneli (kullanıcı/kredi/üyelik/video/hata) | ✅ |
| Şifre sıfırlama | ✅ `RESEND_API_KEY` varsa |
| Otomatik altyazı / müzik | ❌ Model desteği yok; arayüzde kapalı ve açıkça belirtiliyor |
| Premium ödeme | ⚠️ Üyelik alanı hazır, ödeme sağlayıcısı bağlı değil |

> Kural: sağlayıcı anahtarı yoksa üretim uçları **503** döner, kredi harcanmaz ve arayüz bunu açıkça söyler. Sahte video üretilmez.

## Kurulum

Gereksinim: Node.js 20+

```bash
cd C:\ai-video-studio
copy .env.example server\.env     # Windows
# .env dosyasını doldurun (en az JWT_SECRET, REPLICATE_API_TOKEN)

npm run install:all
npm run dev                        # API :4000, arayüz :5173
```

`.env` dosyası **server** klasöründe olmalıdır; Vite istemcisi `/api` isteklerini 4000'e yönlendirir.

### Ortam değişkenleri

`server/.env`:

| Değişken | Açıklama |
|---|---|
| `PORT` | API portu (varsayılan 4000) |
| `JWT_SECRET` | Oturum imzası; üretimde mutlaka değiştirin |
| `DATABASE_URL` | PostgreSQL bağlantısı. Boşsa yerel PGlite kullanılır |
| `REPLICATE_API_TOKEN` | Video üretim anahtarı |
| `REPLICATE_TEXT_MODEL` / `REPLICATE_IMAGE_MODEL` | Varsayılan `bytedance/seedance-1-pro` |
| `REPLICATE_TTS_MODEL` / `REPLICATE_LIPSYNC_MODEL` | Konuşan portre zinciri |
| `TTS_VOICE_WOMAN` / `TTS_VOICE_MAN` | Seçilen modelin kabul ettiği ses kimlikleri |
| `ADMIN_EMAIL` | Bu e-posta ile kayıt olan kullanıcı yönetici olur |
| `RESEND_API_KEY` | Şifre sıfırlama e-postası |
| `APP_URL` | Üretimde site adresi (sıfırlama bağlantısı için) |
| `FREE_CREDITS` / `DAILY_VIDEO_LIMIT` | Başlangıç kredisi ve günlük limit |

**API anahtarları yalnızca sunucuda tutulur**; istemciye gönderilmez, yönetici panelinde gösterilmez.

## Test

```bash
npm test
```

Testler gerçek uygulamayı PGlite ile ayağa kaldırır; kayıt/oturum, sağlayıcı yokken 503 + kredi koruması ve yetkisiz erişim reddini doğrular.

## Üretim

```bash
npm run build
npm start          # http://localhost:4000 (client/dist sunulur)
```

### Render

`render.yaml` hazırdır:

1. Projeyi GitHub'a push edin.
2. Render > New > Blueprint, depoyu seçin.
3. `REPLICATE_API_TOKEN`, `ADMIN_EMAIL`, `APP_URL`, `RESEND_API_KEY` değerlerini girin.
4. İlk açılışta şema otomatik oluşturulur.

Veritabanı: Render PostgreSQL (`DATABASE_URL` otomatik bağlanır). Tek servis hem API hem arayüzü sunar.

## Mimari

```
server/src/
  app.ts        Express uygulaması, güvenlik başlıkları, statik sunum
  auth.ts       JWT (httpOnly cookie), bcrypt, rol kontrolü
  db.ts         pg / PGlite soyutlaması + şema
  provider.ts   Replicate istemcisi, model girdileri, konuşan portre zinciri
  worker.ts     10 sn'lik asenkron durum kontrolü, TTS→lipsync, iade
  routes/       auth, videos, admin, credits
client/src/
  pages/        Ana sayfa, üretim sayfaları, videolar, kredi, profil, ayarlar, admin
  components/   Yerleşim, video ızgarası, durum bileşenleri
```

### Güvenlik / kötüye kullanım

- Tüm video uçları oturum ister; sorgular `user_id` ile sınırlanır.
- Görsel yüklemede tür (JPG/PNG/WEBP) ve 8 MB boyut sınırı sunucuda doğrulanır.
- Konuşan portre için rıza onayı hem arayüzde hem sunucuda zorunludur.
- Günlük üretim limiti, giriş uçlarında hız sınırı (rate limit).
- Şifreler bcrypt ile saklanır; oturum httpOnly + SameSite çerezde tutulur.

### Bilinen sınırlar

- Model parametreleri (süre, oran, çözünürlük) seçilen Replicate modelinin kabul ettiği alanlardır; model reddederse hata gerçek mesajla gösterilir ve kredi iade edilir.
- Yüklenen görseller üretim tamamlanana kadar veritabanında tutulur (Render yeniden başlatmalarına dayanıklı olsun diye).
- Render ücretsiz planda servis uykuya geçebilir; worker o sırada durur, uyanınca devam eder.
