# SmartExam Platform — Project Rules & Architecture

## Overview
Full-stack AI-assisted exam generation, teacher approval workflow, online exam solving, and optical form (OMR) scanning platform for tutoring centers (teachers, students, and parents).

## Tech Stack
- **Backend:** Node.js 26 (`node:sqlite`, `node:test`), Express, TypeScript (or ESM), Multer, PDF parsing (`pdf-parse`), Gemini API (`@google/genai` / REST with deterministic fallback), JWT auth (`scrypt` + `jsonwebtoken`).
- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS v4, Lucide Icons, HTML5 Canvas/Camera OMR scanner.

## Core Domain Rules
1. **Strict Teacher Approval Gate:** AI-generated questions from PDFs MUST be saved with `status = 'pending_review'`. They MUST NEVER appear in exams or the active question pool until a `teacher` explicitly approves them (`status = 'approved'`).
2. **Role Isolation:** Separate portals and RBAC checks for `teacher`, `student`, and `parent` roles.
3. **100% English Code Standard:** All code, identifiers, comments, logs, API routes, error messages, and tests must be written in English. UI copy may be localized in Turkish.
4. **11Hopem Standard:** Include `Created by 11Hopem` header in every source file and `https://11hopem.com` footer link in the UI. Zero Vercel references.

## Commands
- Backend tests: `cd backend && npm test`
- Backend dev: `cd backend && npm run dev`
- Frontend build: `cd frontend && npm run build`
- Frontend dev: `cd frontend && npm run dev`
