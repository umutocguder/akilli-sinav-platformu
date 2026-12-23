# SmartExam Platform — Project Rules & Architecture

## Overview
Full-stack approved question pool, exam publishing, online exam solving, and optical form (OMR) scanning platform for tutoring centers (single admin, students, and parents).

## Tech Stack
- **Backend:** Node.js 26 (`node:sqlite`, `node:test`), Express, TypeScript (or ESM), JWT auth (`scrypt` + `jsonwebtoken`).
- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS v4, Lucide Icons, HTML5 Canvas/Camera OMR scanner.
- **Edge Production:** Cloudflare Pages + Pages Functions + Cloudflare D1 (`akilli-sinav-db`).

## Core Domain Rules
1. **Single Admin & Approved-Only Question Pool:** There is no AI question generation and no teacher review queue. A single `admin` portal directly creates, edits, and manages approved questions (`status = 'approved'`) and publishes exams.
2. **Role Isolation:** Separate portals and RBAC checks for `admin`, `student`, and `parent` roles.
3. **11Hopem Standard:** Include `Created by 11Hopem` header in every source file and `https://11hopem.com` footer link in the UI. Zero Vercel references.

## Commands
- Backend tests: `cd backend && npm test`
- Backend dev: `cd backend && npm run dev`
- Frontend build: `cd frontend && npm run build`
- Frontend dev: `cd frontend && npm run dev`

## Shared rules
Language, tests, signature, branches, commits, publishing and security follow the shared rules: read `/Users/umut/AGENTS.md` first.
Work on `dev`; `master` is only for shipped versions: `/Users/umut/ai-context/kurallar/git-ve-yayin.md`.
