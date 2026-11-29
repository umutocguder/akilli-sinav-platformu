// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.ts';
import type { DatabaseSync } from 'node:sqlite';

let server: http.Server;
let baseUrl: string;
let db: DatabaseSync;

let teacherToken = '';
let studentToken = '';
let parentToken = '';

async function apiRequest(path: string, options: RequestInit = {}) {
  const response = await fetch(`${baseUrl}${path}`, options);
  const body = (await response.json()) as Record<string, unknown>;
  return { status: response.status, body };
}

describe('SmartExam Platform End-to-End API', () => {
  before(async () => {
    const setup = createApp({
      dbPath: ':memory:',
      jwtSecret: 'test-jwt-secret',
      corsOrigin: '*',
    });
    db = setup.db;
    server = http.createServer(setup.app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    db.close();
  });

  it('returns healthy status from /api/health', async () => {
    const { status, body } = await apiRequest('/api/health');
    assert.equal(status, 200);
    assert.equal(body.status, 'ok');
  });

  it('authenticates teacher, student, and parent roles separately', async () => {
    const loginRole = async (email: string, role: string) => {
      const res = await apiRequest('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: '123456', role }),
      });
      assert.equal(res.status, 200);
      return String(res.body.token);
    };

    teacherToken = await loginRole('ogretmen@dershane.com', 'teacher');
    studentToken = await loginRole('ogrenci@dershane.com', 'student');
    parentToken = await loginRole('veli@dershane.com', 'parent');

    // Cross-role portal login must be rejected
    const cross = await apiRequest('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ogrenci@dershane.com', password: '123456', role: 'teacher' }),
    });
    assert.equal(cross.status, 403);
  });

  it('blocks student and parent from accessing teacher endpoints', async () => {
    const studentTry = await apiRequest('/api/teacher/questions', {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(studentTry.status, 403);

    const parentTry = await apiRequest('/api/teacher/questions', {
      headers: { Authorization: `Bearer ${parentToken}` },
    });
    assert.equal(parentTry.status, 403);
  });

  it('generates AI question drafts in pending_review and blocks unapproved questions from exams', async () => {
    const form = new FormData();
    form.append('subject', 'Fizik');
    form.append('gradeLevel', 'AYT / 11. Sınıf');
    form.append('count', '2');
    form.append(
      'sampleText',
      'Newton hareket yasalarına göre net kuvvet sıfır olduğunda cisim durgun halini veya sabit hızlı doğrusal hareketini korur. İvme uygulanan net kuvvet ile doğru, kütle ile ters orantılıdır.'
    );

    const genRes = await apiRequest('/api/teacher/pdf/generate-questions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${teacherToken}` },
      body: form,
    });

    assert.equal(genRes.status, 201);
    const drafts = genRes.body.questions as Array<{ id: number; status: string }>;
    assert.equal(drafts.length, 2);
    assert.equal(drafts[0].status, 'pending_review');
    assert.equal(drafts[1].status, 'pending_review');

    // Attempt to create an exam with unapproved AI drafts must fail
    const badExam = await apiRequest('/api/teacher/exams', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${teacherToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Onaysız Deneme',
        subject: 'Fizik',
        questionIds: [drafts[0].id],
      }),
    });
    assert.equal(badExam.status, 400);

    // Approve first question, reject second question
    const approveRes = await apiRequest(`/api/teacher/questions/${drafts[0].id}/review`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${teacherToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action: 'approve', topic: 'Newton Hareket Yasaları' }),
    });
    assert.equal(approveRes.status, 200);
    assert.equal((approveRes.body.question as { status: string }).status, 'approved');

    const rejectRes = await apiRequest(`/api/teacher/questions/${drafts[1].id}/review`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${teacherToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action: 'reject' }),
    });
    assert.equal(rejectRes.status, 200);
    assert.equal((rejectRes.body.question as { status: string }).status, 'rejected');

    // Creating an exam with approved question succeeds
    const goodExam = await apiRequest('/api/teacher/exams', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${teacherToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Fizik Tarama Testi',
        subject: 'Fizik',
        durationMinutes: 20,
        questionIds: [drafts[0].id],
      }),
    });
    assert.equal(goodExam.status, 201);
  });

  it('allows parent optical scan submission and returns weak topics and step-by-step solutions', async () => {
    // Exam 1 is the seeded 5-question Math exam (answers: C, C, C, C, B)
    const scanRes = await apiRequest('/api/parent/optical-scan', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${parentToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        examId: 1,
        channel: 'optical_camera',
        answers: { '1': 'C', '2': 'A', '3': 'C', '4': null, '5': 'B' },
      }),
    });

    assert.equal(scanRes.status, 201);
    const summary = scanRes.body.summary as {
      correctCount: number;
      wrongCount: number;
      blankCount: number;
      netScore: number;
      weakTopics: string[];
      questionDetails: Array<{ questionOrder: number; outcome: string; solutionSteps: string }>;
    };

    assert.equal(summary.correctCount, 3);
    assert.equal(summary.wrongCount, 1);
    assert.equal(summary.blankCount, 1);
    assert.equal(summary.netScore, 2.75);
    assert.ok(summary.weakTopics.includes('Köklü Sayılar'));
    assert.ok(summary.weakTopics.includes('Fonksiyonlar'));
    assert.equal(summary.questionDetails.length, 5);
    assert.ok(summary.questionDetails[1].solutionSteps.length > 10);

    // Student should also see the submitted report under their profile
    const studentSubs = await apiRequest('/api/student/submissions', {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(studentSubs.status, 200);
    assert.ok((studentSubs.body.submissions as unknown[]).length >= 1);
  });
});
