// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import { Router } from 'express';
import multer from 'multer';
import { PDFParse } from 'pdf-parse';
import type { DatabaseSync } from 'node:sqlite';
import { createAuthMiddleware, requireRole } from '../middleware/auth.ts';
import { generateQuestionDrafts, type OptionKey } from '../services/aiQuestionGenerator.ts';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

interface QuestionRow {
  id: number;
  source_document_id: number | null;
  subject: string;
  topic: string;
  difficulty: string;
  stem: string;
  options_json: string;
  correct_option: OptionKey;
  solution_steps: string;
  status: string;
  ai_generated: number;
  created_at: string;
  reviewed_at: string | null;
}

function formatQuestion(row: QuestionRow) {
  return {
    id: row.id,
    sourceDocumentId: row.source_document_id,
    subject: row.subject,
    topic: row.topic,
    difficulty: row.difficulty,
    stem: row.stem,
    options: JSON.parse(row.options_json) as Record<OptionKey, string>,
    correctOption: row.correct_option,
    solutionSteps: row.solution_steps,
    status: row.status,
    aiGenerated: Boolean(row.ai_generated),
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at,
  };
}

export function createTeacherRoutes(db: DatabaseSync, jwtSecret: string, geminiApiKey?: string): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(jwtSecret);

  router.use(requireAuth, requireRole('teacher'));

  router.post('/pdf/generate-questions', upload.single('pdf'), async (req, res) => {
    try {
      const subject = String(req.body.subject || 'Matematik').trim();
      const gradeLevel = String(req.body.gradeLevel || 'TYT / Lise').trim();
      const count = Number(req.body.count || 3);
      const manualText = typeof req.body.sampleText === 'string' ? req.body.sampleText.trim() : '';

      let extractedText = manualText;
      let fileName = 'manual-sample.txt';

      if (req.file) {
        fileName = req.file.originalname || 'uploaded.pdf';
        if (req.file.mimetype === 'application/pdf' || fileName.toLowerCase().endsWith('.pdf')) {
          const parser = new PDFParse({ data: req.file.buffer });
          const parsed = await parser.getText();
          extractedText = (parsed.text || '').trim();
        } else {
          extractedText = req.file.buffer.toString('utf8').trim();
        }
      }

      if (!extractedText) {
        res.status(400).json({ error: 'Uploaded PDF or sample text did not contain readable text.' });
        return;
      }

      const docInsert = db
        .prepare('INSERT INTO source_documents (teacher_id, file_name, subject, grade_level, extracted_text) VALUES (?, ?, ?, ?, ?)')
        .run(req.authUser!.userId, fileName, subject, gradeLevel, extractedText.slice(0, 20000));
      const sourceDocumentId = Number(docInsert.lastInsertRowid);

      const { provider, drafts } = await generateQuestionDrafts({
        extractedText,
        subject,
        gradeLevel,
        count,
        geminiApiKey,
      });

      const insertQ = db.prepare(`
        INSERT INTO questions (
          source_document_id, created_by_teacher_id, subject, topic, difficulty,
          stem, options_json, correct_option, solution_steps, status, ai_generated
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_review', 1)
      `);

      const createdIds: number[] = [];
      for (const draft of drafts) {
        const resQ = insertQ.run(
          sourceDocumentId,
          req.authUser!.userId,
          draft.subject,
          draft.topic,
          draft.difficulty,
          draft.stem,
          JSON.stringify(draft.options),
          draft.correctOption,
          draft.solutionSteps
        );
        createdIds.push(Number(resQ.lastInsertRowid));
      }

      const placeholders = createdIds.map(() => '?').join(',');
      const createdRows = db
        .prepare(`SELECT * FROM questions WHERE id IN (${placeholders}) ORDER BY id ASC`)
        .all(...createdIds) as unknown as QuestionRow[];

      res.status(201).json({
        provider,
        sourceDocumentId,
        fileName,
        generatedCount: createdRows.length,
        questions: createdRows.map(formatQuestion),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to process PDF and generate questions.';
      res.status(500).json({ error: message });
    }
  });

  router.get('/questions', (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const rows = status
      ? (db.prepare('SELECT * FROM questions WHERE status = ? ORDER BY id DESC').all(status) as unknown as QuestionRow[])
      : (db.prepare('SELECT * FROM questions ORDER BY id DESC').all() as unknown as QuestionRow[]);

    res.json({ questions: rows.map(formatQuestion) });
  });

  router.patch('/questions/:id/review', (req, res) => {
    const questionId = Number(req.params.id);
    const { action, stem, topic, difficulty, options, correctOption, solutionSteps } = req.body as {
      action?: 'approve' | 'reject';
      stem?: string;
      topic?: string;
      difficulty?: 'easy' | 'medium' | 'hard';
      options?: Record<OptionKey, string>;
      correctOption?: OptionKey;
      solutionSteps?: string;
    };

    if (!action || !['approve', 'reject'].includes(action)) {
      res.status(400).json({ error: 'Review action must be approve or reject.' });
      return;
    }

    const existing = db.prepare('SELECT * FROM questions WHERE id = ?').get(questionId) as QuestionRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }

    const nextStatus = action === 'approve' ? 'approved' : 'rejected';
    db.prepare(`
      UPDATE questions
      SET status = ?,
          approved_by_teacher_id = ?,
          reviewed_at = datetime('now'),
          stem = COALESCE(?, stem),
          topic = COALESCE(?, topic),
          difficulty = COALESCE(?, difficulty),
          options_json = COALESCE(?, options_json),
          correct_option = COALESCE(?, correct_option),
          solution_steps = COALESCE(?, solution_steps)
      WHERE id = ?
    `).run(
      nextStatus,
      req.authUser!.userId,
      stem?.trim() ?? null,
      topic?.trim() ?? null,
      difficulty ?? null,
      options ? JSON.stringify(options) : null,
      correctOption ?? null,
      solutionSteps?.trim() ?? null,
      questionId
    );

    const updated = db.prepare('SELECT * FROM questions WHERE id = ?').get(questionId) as unknown as QuestionRow;
    res.json({ question: formatQuestion(updated) });
  });

  router.post('/exams', (req, res) => {
    const { title, subject, durationMinutes, wrongPenaltyRatio, questionIds } = req.body as {
      title?: string;
      subject?: string;
      durationMinutes?: number;
      wrongPenaltyRatio?: number;
      questionIds?: number[];
    };

    if (!title || !subject || !Array.isArray(questionIds) || questionIds.length === 0) {
      res.status(400).json({ error: 'Title, subject, and at least one approved questionId are required.' });
      return;
    }

    const uniqueIds = [...new Set(questionIds.map(Number))];
    const placeholders = uniqueIds.map(() => '?').join(',');
    const approvedRows = db
      .prepare(`SELECT id FROM questions WHERE id IN (${placeholders}) AND status = 'approved'`)
      .all(...uniqueIds) as Array<{ id: number }>;

    if (approvedRows.length !== uniqueIds.length) {
      res.status(400).json({
        error: 'All exam questions must be approved by a teacher before publishing an exam.',
      });
      return;
    }

    const examResult = db
      .prepare('INSERT INTO exams (teacher_id, title, subject, duration_minutes, wrong_penalty_ratio) VALUES (?, ?, ?, ?, ?)')
      .run(
        req.authUser!.userId,
        title.trim(),
        subject.trim(),
        Number(durationMinutes || 40),
        Number(wrongPenaltyRatio ?? 0.25)
      );
    const examId = Number(examResult.lastInsertRowid);

    const insertExamQ = db.prepare('INSERT INTO exam_questions (exam_id, question_id, question_order) VALUES (?, ?, ?)');
    uniqueIds.forEach((qId, index) => {
      insertExamQ.run(examId, qId, index + 1);
    });

    res.status(201).json({
      exam: {
        id: examId,
        title: title.trim(),
        subject: subject.trim(),
        durationMinutes: Number(durationMinutes || 40),
        questionCount: uniqueIds.length,
      },
    });
  });

  router.get('/exams', (_req, res) => {
    const exams = db
      .prepare(`
        SELECT e.*, COUNT(eq.id) AS question_count
        FROM exams e
        LEFT JOIN exam_questions eq ON eq.exam_id = e.id
        GROUP BY e.id
        ORDER BY e.id DESC
      `)
      .all();

    const submissions = db
      .prepare(`
        SELECT s.*, u.full_name AS student_name, e.title AS exam_title
        FROM exam_submissions s
        JOIN users u ON u.id = s.student_id
        JOIN exams e ON e.id = s.exam_id
        ORDER BY s.id DESC
        LIMIT 20
      `)
      .all();

    res.json({ exams, submissions });
  });

  return router;
}
