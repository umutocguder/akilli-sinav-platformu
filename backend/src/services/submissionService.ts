// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import type { DatabaseSync } from 'node:sqlite';
import {
  gradeExamSubmission,
  normalizeAnswerMap,
  type ExamQuestionRow,
  type GradingSummary,
  type TopicBreakdownItem,
} from './omrGrader.ts';

export interface ExamSummaryRow {
  id: number;
  title: string;
  subject: string;
  duration_minutes: number;
  wrong_penalty_ratio: number;
  created_at: string;
  question_count: number;
}

export interface SubmissionRow {
  id: number;
  exam_id: number;
  exam_title: string;
  subject: string;
  student_id: number;
  submitted_by_user_id: number;
  submission_channel: 'online_student' | 'optical_camera' | 'optical_upload';
  answers_json: string;
  correct_count: number;
  wrong_count: number;
  blank_count: number;
  net_score: number;
  percentage_score: number;
  topic_breakdown_json: string;
  created_at: string;
}

export function listPublishedExams(db: DatabaseSync): ExamSummaryRow[] {
  return db
    .prepare(`
      SELECT e.id, e.title, e.subject, e.duration_minutes, e.wrong_penalty_ratio, e.created_at,
             COUNT(eq.id) AS question_count
      FROM exams e
      LEFT JOIN exam_questions eq ON eq.exam_id = e.id
      WHERE e.is_published = 1
      GROUP BY e.id
      ORDER BY e.id DESC
    `)
    .all() as unknown as ExamSummaryRow[];
}

export function getExamQuestions(db: DatabaseSync, examId: number): ExamQuestionRow[] {
  return db
    .prepare(`
      SELECT eq.question_id, eq.question_order, q.subject, q.topic, q.difficulty,
             q.stem, q.options_json, q.correct_option, q.solution_steps
      FROM exam_questions eq
      JOIN questions q ON q.id = eq.question_id
      WHERE eq.exam_id = ? AND q.status = 'approved'
      ORDER BY eq.question_order ASC
    `)
    .all(examId) as unknown as ExamQuestionRow[];
}

export function recordExamSubmission(
  db: DatabaseSync,
  params: {
    examId: number;
    studentId: number;
    submittedByUserId: number;
    channel: 'online_student' | 'optical_camera' | 'optical_upload';
    answers: Record<string, string | null | undefined>;
  }
): { submissionId: number; summary: GradingSummary } | null {
  const exam = db
    .prepare('SELECT id, wrong_penalty_ratio FROM exams WHERE id = ? AND is_published = 1')
    .get(params.examId) as { id: number; wrong_penalty_ratio: number } | undefined;

  if (!exam) return null;

  const questions = getExamQuestions(db, params.examId);
  if (questions.length === 0) return null;

  const normalizedAnswers = normalizeAnswerMap(params.answers);
  const summary = gradeExamSubmission(questions, normalizedAnswers, exam.wrong_penalty_ratio);

  const insertRes = db
    .prepare(`
      INSERT INTO exam_submissions (
        exam_id, student_id, submitted_by_user_id, submission_channel,
        answers_json, correct_count, wrong_count, blank_count,
        net_score, percentage_score, topic_breakdown_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      params.examId,
      params.studentId,
      params.submittedByUserId,
      params.channel,
      JSON.stringify(normalizedAnswers),
      summary.correctCount,
      summary.wrongCount,
      summary.blankCount,
      summary.netScore,
      summary.percentageScore,
      JSON.stringify(summary.topicBreakdown)
    );

  return {
    submissionId: Number(insertRes.lastInsertRowid),
    summary,
  };
}

export function listStudentSubmissions(db: DatabaseSync, studentId: number) {
  const rows = db
    .prepare(`
      SELECT s.*, e.title AS exam_title, e.subject
      FROM exam_submissions s
      JOIN exams e ON e.id = s.exam_id
      WHERE s.student_id = ?
      ORDER BY s.id DESC
    `)
    .all(studentId) as unknown as SubmissionRow[];

  return rows.map((row) => ({
    id: row.id,
    examId: row.exam_id,
    examTitle: row.exam_title,
    subject: row.subject,
    submissionChannel: row.submission_channel,
    correctCount: row.correct_count,
    wrongCount: row.wrong_count,
    blankCount: row.blank_count,
    netScore: row.net_score,
    percentageScore: row.percentage_score,
    topicBreakdown: JSON.parse(row.topic_breakdown_json) as TopicBreakdownItem[],
    createdAt: row.created_at,
  }));
}

export function getSubmissionDetailedReport(db: DatabaseSync, submissionId: number, studentId: number) {
  const row = db
    .prepare(`
      SELECT s.*, e.title AS exam_title, e.subject, e.wrong_penalty_ratio
      FROM exam_submissions s
      JOIN exams e ON e.id = s.exam_id
      WHERE s.id = ? AND s.student_id = ?
    `)
    .get(submissionId, studentId) as (SubmissionRow & { wrong_penalty_ratio: number }) | undefined;

  if (!row) return null;

  const questions = getExamQuestions(db, row.exam_id);
  const answers = JSON.parse(row.answers_json) as Record<string, string | null>;
  const summary = gradeExamSubmission(questions, answers, row.wrong_penalty_ratio);

  return {
    id: row.id,
    examId: row.exam_id,
    examTitle: row.exam_title,
    subject: row.subject,
    submissionChannel: row.submission_channel,
    createdAt: row.created_at,
    ...summary,
  };
}
