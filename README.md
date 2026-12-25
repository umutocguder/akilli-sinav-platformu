# AkıllıSınav — Yapay Zeka Destekli Soru Havuzu ve Optik Okuma Platformu

![Logo](frontend/public/favicon.svg)

## Vizyon ve Amaç
**AkıllıSınav**, dershane ve eğitim kurumları için geliştirilmiş; Doping Hafıza ve Kunduz benzeri modern bir soru üretimi, öğretmen onaylı havuz, online sınav çözme ve kamera destekli optik okuma platformudur.

## Proje Künyesi ve Bağlantılar
- **GitHub Deposu (Private):** `https://github.com/umutocguder/akilli-sinav-platformu`

## Temel Fonksiyonlar ve 3 Ayrı Portal
1. **Öğretmen Portalı (`ogretmen@dershane.com` / `123456`):**
   - Örnek PDF yükleme ve yapay zeka (Gemini AI + deterministik metin analizörü) ile taslak soru + adım adım çözüm üretimi.
   - **Zorunlu Öğretmen Onay Kapısı:** Üretilen sorular `pending_review` durumunda bekler; öğretmen düzenleyip onaylamadan havuza ve öğrenci sınavlarına düşmez.
   - Onaylı soru havuzundan sınav oluşturma ve yayınlama.
2. **Öğrenci Portalı (`ogrenci@dershane.com` / `123456`):**
   - Yayındaki sınavları online çözme veya optik form okutma.
   - Anında net/puan karnesi, konu bazlı eksik analizi ve her sorunun adım adım çözümü.
3. **Veli Portalı (`veli@dershane.com` / `123456`):**
   - **Kamera / Fotoğraf ile Optik Okuyucu:** Çocuğun optik formunu okutma (örnek optik form indirme ve tek tıkla test simülasyonu dahil).
   - Çocuğun kaç puan aldığını, hangi konularda eksiği olduğunu ve tüm soruların çözümlerini tek tek inceleme.

## Mimari ve Teknoloji Yığını
- **Backend (`/backend`):** Node.js 26 (`node:sqlite`, `node:test`), Express, TypeScript, Multer, `pdf-parse`, JWT + `scrypt` kimlik doğrulama.
- **Frontend (`/frontend`):** React 19, Vite 6, TypeScript, Tailwind CSS v4, Lucide Icons, HTML5 Canvas/Camera OMR tarayıcı.

## Güvenlik ve KVKK
- JWT tabanlı rol izolasyonu (`teacher`, `student`, `parent`).
- `helmet` güvenlik başlıkları, `scrypt` parola hashleme, `.env` izolasyonu.
- KVKK Aydınlatma Metni ve istemci içi optik görüntü işleme.

## Kurulum, Çalıştırma ve Testler
```bash
# Backend
cd backend
npm install
npm run typecheck
npm test
npm run dev

# Frontend (yeni terminalde)
cd frontend
npm install
npm run build
npm run dev
```

---
<a href="https://11hopem.com"><picture><source media="(prefers-color-scheme: dark)" srcset="frontend/public/11hopem-on-dark.svg"><img src="frontend/public/11hopem-on-light.svg" alt="11Hopem" width="194"></picture></a>

Copyright © 2026 11Hopem. All rights reserved.
