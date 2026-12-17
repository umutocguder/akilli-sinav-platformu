// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import type { OptionKey } from '../db/database.ts';
import { createAuthMiddleware, requireRole } from '../middleware/auth.ts';

interface ExamQuestionInput {
  topic: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  stem: string;
  options: Record<OptionKey, string>;
  correctOption: OptionKey;
  solutionSteps?: string;
}

const VALID_OPTIONS = new Set<OptionKey>(['A', 'B', 'C', 'D', 'E']);

export function createAdminRoutes(db: DatabaseSync, jwtSecret: string): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(jwtSecret);

  router.use(requireAuth, requireRole('admin'));

  router.get('/exams', (_req, res) => {
    const exams = db
      .prepare(
        `SELECT e.*, COUNT(eq.id) AS question_count
         FROM exams e
         LEFT JOIN exam_questions eq ON eq.exam_id = e.id
         GROUP BY e.id
         ORDER BY e.id DESC`
      )
      .all();

    const submissions = db
      .prepare(
        `SELECT s.*, u.full_name AS student_name, e.title AS exam_title
         FROM exam_submissions s
         JOIN users u ON u.id = s.student_id
         JOIN exams e ON e.id = s.exam_id
         ORDER BY s.id DESC
         LIMIT 20`
      )
      .all();

    res.json({ exams, submissions });
  });

  // Upload a complete exam with its approved questions in one step
  router.post('/exams', (req, res) => {
    const { title, subject, gradeLevel, description, priceTry, durationMinutes, wrongPenaltyRatio, questions } = req.body as {
      title?: string;
      subject?: string;
      gradeLevel?: string;
      description?: string;
      priceTry?: number;
      durationMinutes?: number;
      wrongPenaltyRatio?: number;
      questions?: ExamQuestionInput[];
    };

    if (!title || !subject || !Array.isArray(questions) || questions.length === 0) {
      res.status(400).json({ error: 'Title, subject, and at least one question are required.' });
      return;
    }

    for (let i = 0; i < questions.length; i += 1) {
      const q = questions[i];
      if (!q.stem || !q.topic || !q.options || !q.correctOption || !VALID_OPTIONS.has(q.correctOption)) {
        res.status(400).json({ error: `Question #${i + 1} is missing required fields (topic, stem, options A-E, correctOption).` });
        return;
      }
    }

    const safeGrade = (gradeLevel || '12. Sınıf / TYT-AYT').trim();
    const examResult = db
      .prepare(
        'INSERT INTO exams (admin_id, title, subject, grade_level, description, price_try, duration_minutes, wrong_penalty_ratio) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      )
      .run(
        req.authUser!.userId,
        title.trim(),
        subject.trim(),
        safeGrade,
        description?.trim() || null,
        Math.max(0, Number(priceTry ?? 0)),
        Number(durationMinutes || 40),
        Number(wrongPenaltyRatio ?? 0.25)
      );
    const examId = Number(examResult.lastInsertRowid);

    const insertQuestion = db.prepare(`
      INSERT INTO questions (
        created_by_admin_id, subject, grade_level, topic, difficulty,
        stem, options_json, correct_option, solution_steps, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved')
    `);
    const insertExamQ = db.prepare('INSERT INTO exam_questions (exam_id, question_id, question_order) VALUES (?, ?, ?)');

    questions.forEach((q, index) => {
      const diff = q.difficulty && ['easy', 'medium', 'hard'].includes(q.difficulty) ? q.difficulty : 'medium';
      const qRes = insertQuestion.run(
        req.authUser!.userId,
        subject.trim(),
        safeGrade,
        q.topic.trim(),
        diff,
        q.stem.trim(),
        JSON.stringify({
          A: String(q.options.A ?? '').trim(),
          B: String(q.options.B ?? '').trim(),
          C: String(q.options.C ?? '').trim(),
          D: String(q.options.D ?? '').trim(),
          E: String(q.options.E ?? '').trim(),
        }),
        q.correctOption,
        (q.solutionSteps || '').trim() || 'Adım adım çözüm belirtilmedi.'
      );
      insertExamQ.run(examId, Number(qRes.lastInsertRowid), index + 1);
    });

    res.status(201).json({
      exam: {
        id: examId,
        title: title.trim(),
        subject: subject.trim(),
        gradeLevel: safeGrade,
        priceTry: Math.max(0, Number(priceTry ?? 0)),
        durationMinutes: Number(durationMinutes || 40),
        questionCount: questions.length,
      },
    });
  });

  router.delete('/exams/:id', (req, res) => {
    db.prepare('DELETE FROM exams WHERE id = ?').run(Number(req.params.id));
    res.json({ deleted: true });
  });

  router.get('/orders', (_req, res) => {
    const orders = db
      .prepare(
        `SELECT o.*, e.title AS exam_title
         FROM exam_orders o
         JOIN exams e ON e.id = o.exam_id
         ORDER BY o.id DESC
         LIMIT 50`
      )
      .all();
    res.json({ orders });
  });

  router.patch('/orders/:id', (req, res) => {
    const { status } = req.body as { status?: 'paid' | 'pending_whatsapp' };
    if (!status || !['paid', 'pending_whatsapp'].includes(status)) {
      res.status(400).json({ error: 'Valid order status is required.' });
      return;
    }
    db.prepare('UPDATE exam_orders SET status = ? WHERE id = ?').run(status, Number(req.params.id));
    res.json({ updated: true, status });
  });

  router.get('/messages', (_req, res) => {
    const messages = db.prepare('SELECT * FROM contact_messages ORDER BY id DESC LIMIT 50').all();
    res.json({ messages });
  });

  return router;
}
