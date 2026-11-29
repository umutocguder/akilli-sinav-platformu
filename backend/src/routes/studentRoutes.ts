// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { createAuthMiddleware, requireRole } from '../middleware/auth.ts';
import {
  getExamQuestions,
  getSubmissionDetailedReport,
  listPublishedExams,
  listStudentSubmissions,
  recordExamSubmission,
} from '../services/submissionService.ts';

export function createStudentRoutes(db: DatabaseSync, jwtSecret: string): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(jwtSecret);

  router.use(requireAuth, requireRole('student'));

  router.get('/exams', (_req, res) => {
    const exams = listPublishedExams(db);
    res.json({ exams });
  });

  router.get('/exams/:examId', (req, res) => {
    const examId = Number(req.params.examId);
    const exam = db.prepare('SELECT * FROM exams WHERE id = ? AND is_published = 1').get(examId);
    if (!exam) {
      res.status(404).json({ error: 'Exam not found.' });
      return;
    }

    // Never expose correct_option or solution_steps before submission
    const questions = getExamQuestions(db, examId).map((q) => ({
      questionId: q.question_id,
      questionOrder: q.question_order,
      subject: q.subject,
      topic: q.topic,
      difficulty: q.difficulty,
      stem: q.stem,
      options: JSON.parse(q.options_json),
    }));

    res.json({ exam, questions });
  });

  router.post('/exams/:examId/submit', (req, res) => {
    const examId = Number(req.params.examId);
    const { answers, channel } = req.body as {
      answers?: Record<string, string | null>;
      channel?: 'online_student' | 'optical_camera' | 'optical_upload';
    };

    if (!answers || typeof answers !== 'object') {
      res.status(400).json({ error: 'Answers object is required.' });
      return;
    }

    const safeChannel = channel && ['online_student', 'optical_camera', 'optical_upload'].includes(channel)
      ? channel
      : 'online_student';

    const result = recordExamSubmission(db, {
      examId,
      studentId: req.authUser!.userId,
      submittedByUserId: req.authUser!.userId,
      channel: safeChannel,
      answers,
    });

    if (!result) {
      res.status(404).json({ error: 'Exam not found or has no approved questions.' });
      return;
    }

    res.status(201).json(result);
  });

  router.get('/submissions', (req, res) => {
    const submissions = listStudentSubmissions(db, req.authUser!.userId);
    res.json({ submissions });
  });

  router.get('/submissions/:submissionId', (req, res) => {
    const submissionId = Number(req.params.submissionId);
    const report = getSubmissionDetailedReport(db, submissionId, req.authUser!.userId);
    if (!report) {
      res.status(404).json({ error: 'Submission report not found.' });
      return;
    }
    res.json({ report });
  });

  return router;
}
