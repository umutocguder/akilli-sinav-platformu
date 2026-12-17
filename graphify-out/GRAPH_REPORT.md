# Graph Report - akilli-sinav-platformu  (2026-12-11)

## Corpus Check
- 36 files · ~24,756 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 3, .example 1, .xml 1)

## Summary
- 329 nodes · 609 edges · 14 communities (12 shown, 2 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 8 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `6891e3ab`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- app.ts
- backend/package.json
- types.ts
- [[path]].ts
- apiFetch
- frontend/package.json
- steps
- compilerOptions
- compilerOptions
- OpticalScannerModal
- AkıllıSınav — Yapay Zeka Destekli Soru Havuzu ve Optik Okuma Platformu
- SmartExam Platform — Project Rules & Architecture
- WORKLOG — AkıllıSınav Platformu

## God Nodes (most connected - your core abstractions)
1. `App()` - 15 edges
2. `apiFetch()` - 15 edges
3. `OpticalScannerModal()` - 15 edges
4. `onRequest()` - 13 edges
5. `compilerOptions` - 13 edges
6. `AdminPortal()` - 12 edges
7. `react` - 11 edges
8. `createParentRoutes()` - 10 edges
9. `createStudentRoutes()` - 10 edges
10. `compilerOptions` - 10 edges

## Surprising Connections (you probably didn't know these)
- `ExamQuestionInput` --references--> `OptionKey`  [EXTRACTED]
  backend/src/routes/adminRoutes.ts → backend/src/db/database.ts
- `GradedQuestionDetail` --references--> `OptionKey`  [EXTRACTED]
  backend/src/services/omrGrader.ts → backend/src/db/database.ts
- `App()` --calls--> `ParentPortal()`  [EXTRACTED]
  frontend/src/App.tsx → frontend/src/components/ParentPortal.tsx
- `App()` --calls--> `PurchaseModal()`  [EXTRACTED]
  frontend/src/App.tsx → frontend/src/components/PurchaseModal.tsx
- `App()` --calls--> `generateOpticalSheetDataUrl()`  [EXTRACTED]
  frontend/src/App.tsx → frontend/src/utils/omrScanner.ts

## Import Cycles
- None detected.

## Communities (14 total, 2 thin omitted)

### Community 0 - "app.ts"
Cohesion: 0.10
Nodes (38): AppConfig, createApp(), createDatabase(), hashPassword(), OptionKey, seedDemoData(), UserRecord, UserRole (+30 more)

### Community 1 - "backend/package.json"
Cohesion: 0.06
Nodes (43): author, dependencies, cors@^2.8.6, dotenv@^18.0.10, express@^5.3.0, helmet@^8.3.0, jsonwebtoken@^9.0.3, multer@^2.5.0 (+35 more)

### Community 2 - "types.ts"
Cohesion: 0.10
Nodes (35): dependencies, lucide-react@^0.511.0, react@^19.1.0, react-dom@^19.1.0, AppView, FACULTY_TEAMS, FAQ_ITEMS, ROLE_LABELS (+27 more)

### Community 3 - "[[path]].ts"
Cohesion: 0.10
Nodes (31): authenticateRequest(), AuthUser, D1Database, D1PreparedStatement, ensureCatalogAndMigrations(), ensureSeeded(), Env, ExamQuestionRow (+23 more)

### Community 4 - "apiFetch"
Cohesion: 0.13
Nodes (16): apiFetch(), App(), handleContactSubmit(), AdminPortal(), handleApproveOrder(), handleDeleteExam(), handleUploadExam(), loadAdminData() (+8 more)

### Community 5 - "frontend/package.json"
Cohesion: 0.10
Nodes (24): author, devDependencies, tailwindcss@^4.1.0, @tailwindcss/vite@^4.1.0, @types/react@^19.1.0, @types/react-dom@^19.1.0, typescript@^5.8.0, vite@^6.3.0 (+16 more)

### Community 6 - "steps"
Cohesion: 0.11
Nodes (21): defaults, runs-on, steps, run, defaults, runs-on, steps, jobs (+13 more)

### Community 8 - "compilerOptions"
Cohesion: 0.13
Nodes (14): compilerOptions, allowImportingTsExtensions, isolatedModules, jsx, lib, module, moduleDetection, moduleResolution (+6 more)

### Community 9 - "compilerOptions"
Cohesion: 0.17
Nodes (11): compilerOptions, allowImportingTsExtensions, esModuleInterop, forceConsistentCasingInFileNames, module, moduleResolution, noEmit, skipLibCheck (+3 more)

### Community 10 - "OpticalScannerModal"
Cohesion: 0.14
Nodes (20): handleDownloadSampleOptical(), OpticalScannerModal(), captureFromCamera(), handleDownloadBlankSheet(), handleFileChange(), handleSimulateFilledOptical(), processImage(), stopCamera() (+12 more)

### Community 11 - "AkıllıSınav — Yapay Zeka Destekli Soru Havuzu ve Optik Okuma Platformu"
Cohesion: 0.25
Nodes (7): AkıllıSınav — Yapay Zeka Destekli Soru Havuzu ve Optik Okuma Platformu, Güvenlik ve KVKK, Kurulum, Çalıştırma ve Testler, Mimari ve Teknoloji Yığını, Proje Künyesi ve Bağlantılar, Temel Fonksiyonlar ve 3 Ayrı Portal, Vizyon ve Amaç

### Community 12 - "SmartExam Platform — Project Rules & Architecture"
Cohesion: 0.33
Nodes (5): Commands, Core Domain Rules, Overview, SmartExam Platform — Project Rules & Architecture, Tech Stack

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `express` connect `app.ts` to `backend/package.json`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `app.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09523809523809523 - nodes in this community are weakly interconnected._
- **Why does `react` connect `types.ts` to `frontend/package.json`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **Should `backend/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.05757575757575758 - nodes in this community are weakly interconnected._
- **Why does `lucide-react` connect `types.ts` to `frontend/package.json`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Should `types.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09608843537414966 - nodes in this community are weakly interconnected._
- **Should `[[path]].ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1036036036036036 - nodes in this community are weakly interconnected._