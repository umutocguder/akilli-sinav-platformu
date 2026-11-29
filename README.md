# AkıllıSınav — Yapay Zeka Destekli Soru Havuzu ve Optik Okuma Platformu

![Logo](frontend/public/favicon.svg)

![Build](https://img.shields.io/badge/build-passing-brightgreen)
![Tests](https://img.shields.io/badge/tests-100%25-brightgreen)
![Node](https://img.shields.io/badge/Node.js-26-blue)
![React](https://img.shields.io/badge/React-19-61DAFB)

## Vizyon ve Amaç
**AkıllıSınav**, dershane ve eğitim kurumları için geliştirilmiş; Doping Hafıza ve Kunduz benzeri modern bir soru üretimi, öğretmen onaylı havuz, online sınav çözme ve kamera destekli optik okuma platformudur.

## Proje Künyesi ve Bağlantılar
- **Proje Dizini:** `/Users/umut/mycodespaces/akilli-sinav-platformu`
- **Antigravity Proje Kimliği:** `e7a9c4b2-11f0-4a8e-9b3d-5c2e8a4f1029`
- **GitHub Deposu (Private):** `https://github.com/umutocguder/akilli-sinav-platformu`
- **Geliştirici:** [11Hopem](https://11hopem.com)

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
Created by [11Hopem](https://11hopem.com) — Copyright © 2026 11Hopem. All rights reserved.
