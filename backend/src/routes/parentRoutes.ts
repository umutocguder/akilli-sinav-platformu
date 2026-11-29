// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { createAuthMiddleware, requireRole } from '../middleware/auth.ts';
import {
  getSubmissionDetailedReport,
  listPublishedExams,
  listStudentSubmissions,
  recordExamSubmission,
} from '../services/submissionService.ts';

function resolveTargetStudentId(db: DatabaseSync, linkedStudentId: number | null): number | null {
  if (linkedStudentId) return linkedStudentId;
  const firstStudent = db.prepare("SELECT id FROM users WHERE role = 'student' ORDER BY id ASC LIMIT 1").get() as
    | { id: number }
    | undefined;
  return firstStudent?.id ?? null;
}

export function createParentRoutes(db: DatabaseSync, jwtSecret: string): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(jwtSecret);

  router.use(requireAuth, requireRole('parent'));

  router.get('/overview', (req, res) => {
    const studentId = resolveTargetStudentId(db, req.authUser!.linkedStudentId);
    if (!studentId) {
      res.status(404).json({ error: 'No linked student profile found for this parent account.' });
      return;
    }

    const student = db
      .prepare('SELECT id, full_name, email, student_number FROM users WHERE id = ?')
      .get(studentId);
    const exams = listPublishedExams(db);
    const submissions = listStudentSubmissions(db, studentId);

    res.json({ student, exams, submissions });
  });

  router.post('/optical-scan', (req, res) => {
    const studentId = resolveTargetStudentId(db, req.authUser!.linkedStudentId);
    if (!studentId) {
      res.status(404).json({ error: 'No linked student profile found.' });
      return;
    }

    const { examId, answers, channel } = req.body as {
      examId?: number;
      answers?: Record<string, string | null>;
      channel?: 'optical_camera' | 'optical_upload';
    };

    if (!examId || !answers || typeof answers !== 'object') {
      res.status(400).json({ error: 'examId and optical answers are required.' });
      return;
    }

    const safeChannel = channel === 'optical_camera' ? 'optical_camera' : 'optical_upload';
    const result = recordExamSubmission(db, {
      examId: Number(examId),
      studentId,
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

  router.get('/submissions/:submissionId', (req, res) => {
    const studentId = resolveTargetStudentId(db, req.authUser!.linkedStudentId);
    if (!studentId) {
      res.status(404).json({ error: 'No linked student profile found.' });
      return;
    }

    const submissionId = Number(req.params.submissionId);
    const report = getSubmissionDetailedReport(db, submissionId, studentId);
    if (!report) {
      res.status(404).json({ error: 'Submission report not found.' });
      return;
    }

    res.json({ report });
  });

  return router;
}
