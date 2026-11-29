// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import type { DatabaseSync } from 'node:sqlite';
import { createDatabase } from './db/database.ts';
import { createAuthRoutes } from './routes/authRoutes.ts';
import { createTeacherRoutes } from './routes/teacherRoutes.ts';
import { createStudentRoutes } from './routes/studentRoutes.ts';
import { createParentRoutes } from './routes/parentRoutes.ts';

export interface AppConfig {
  dbPath?: string;
  jwtSecret?: string;
  geminiApiKey?: string;
  corsOrigin?: string;
}

export function createApp(config: AppConfig = {}): { app: express.Express; db: DatabaseSync } {
  const dbPath = config.dbPath ?? process.env.DB_PATH ?? './data/smart_exam.sqlite';
  const jwtSecret = config.jwtSecret ?? process.env.JWT_SECRET ?? 'smart-exam-dev-secret-key';
  const geminiApiKey = config.geminiApiKey ?? process.env.GEMINI_API_KEY;
  const corsOrigin = config.corsOrigin ?? process.env.CORS_ORIGIN ?? 'http://localhost:5173';

  const db = createDatabase(dbPath);
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: corsOrigin, credentials: true }));
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'smart-exam-api', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', createAuthRoutes(db, jwtSecret));
  app.use('/api/teacher', createTeacherRoutes(db, jwtSecret, geminiApiKey));
  app.use('/api/student', createStudentRoutes(db, jwtSecret));
  app.use('/api/parent', createParentRoutes(db, jwtSecret));

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(500).json({ error: err.message || 'Internal server error.' });
  });

  return { app, db };
}
