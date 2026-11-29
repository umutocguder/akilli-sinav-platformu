# WORKLOG — AkıllıSınav Platformu

## 2026-11-29 23:40
- **Görev ve Amaç:** Dershane kullanımı için PDF'ten AI soru üretimi, zorunlu öğretmen onay havuzu, sınav oluşturma, online sınav ve veli/öğrenci kamera destekli optik okuma platformunun sıfırdan geliştirilmesi.
- **Teknik Kararlar ve Mimari:**
  - Backend'de sıfır dış derleme bağımlılığı için Node.js 26 built-in `node:sqlite` (`DatabaseSync`) ve `node:test` kullanıldı.
  - AI soru üretimi `GEMINI_API_KEY` varsa Gemini API'ye, yoksa deterministik metin analizörüne düşecek şekilde tasarlandı; tüm taslaklar `pending_review` olarak kaydedilip öğretmen onayı olmadan sınavlara eklenmesi API seviyesinde engellendi.
  - Frontend'de React 19 + Vite + Tailwind CSS v4 ile 3 ayrı portal ve HTML5 Canvas tabanlı gerçek OMR tarayıcı (`omrScanner.ts`) oluşturuldu.
- **Etkilenen Dosyalar:**
  - [database.ts](file:///Users/umut/mycodespaces/akilli-sinav-platformu/backend/src/db/database.ts)
  - [aiQuestionGenerator.ts](file:///Users/umut/mycodespaces/akilli-sinav-platformu/backend/src/services/aiQuestionGenerator.ts)
  - [omrGrader.ts](file:///Users/umut/mycodespaces/akilli-sinav-platformu/backend/src/services/omrGrader.ts)
  - [teacherRoutes.ts](file:///Users/umut/mycodespaces/akilli-sinav-platformu/backend/src/routes/teacherRoutes.ts)
  - [studentRoutes.ts](file:///Users/umut/mycodespaces/akilli-sinav-platformu/backend/src/routes/studentRoutes.ts)
  - [parentRoutes.ts](file:///Users/umut/mycodespaces/akilli-sinav-platformu/backend/src/routes/parentRoutes.ts)
  - [App.tsx](file:///Users/umut/mycodespaces/akilli-sinav-platformu/frontend/src/App.tsx)
  - [OpticalScannerModal.tsx](file:///Users/umut/mycodespaces/akilli-sinav-platformu/frontend/src/components/OpticalScannerModal.tsx)
- **Doğrulama:**
  - Backend `npm run typecheck` ve `npm test`: 5/5 test geçti.
  - Frontend `npm run build`: 705ms içinde hatasız derlendi.
- **Sıradaki Adımlar:**
  - Öğretmenlerin yükleyeceği gerçek örnek PDF'lerle Gemini API anahtarı bağlanarak soru kalitesinin test edilmesi.
