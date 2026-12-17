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

let adminToken = '';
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

  it('returns healthy status and public exam packages', async () => {
    const health = await apiRequest('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.status, 'ok');

    const pub = await apiRequest('/api/public/exams');
    assert.equal(pub.status, 200);
    const exams = pub.body.exams as Array<{ id: number; title: string; price_try: number }>;
    assert.ok(exams.length >= 3);
  });

  it('creates web and whatsapp purchase orders for exams', async () => {
    const webOrder = await apiRequest('/api/public/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        examId: 2,
        buyerName: 'Ayşe Demir',
        buyerEmail: 'ayse@example.com',
        buyerPhone: '05321112233',
        paymentChannel: 'web_card',
      }),
    });
    assert.equal(webOrder.status, 201);
    assert.equal((webOrder.body.order as { status: string }).status, 'paid');

    const waOrder = await apiRequest('/api/public/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        examId: 2,
        buyerName: 'Mehmet Yılmaz',
        buyerEmail: 'mehmet@example.com',
        buyerPhone: '05334445566',
        paymentChannel: 'whatsapp',
      }),
    });
    assert.equal(waOrder.status, 201);
    assert.equal((waOrder.body.order as { status: string }).status, 'pending_whatsapp');

    const contactRes = await apiRequest('/api/public/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Ali Veli',
        email: 'ali@example.com',
        phone: '05320001122',
        subject: 'Toplu Deneme',
        message: 'Dershanemiz için 50 kişilik paket bilgisi alabilir miyiz?',
      }),
    });
    assert.equal(contactRes.status, 201);
    assert.equal(contactRes.body.received, true);
  });

  it('authenticates admin, student, and parent roles separately', async () => {
    const loginRole = async (email: string, role: string) => {
      const res = await apiRequest('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: '123456', role }),
      });
      assert.equal(res.status, 200);
      return String(res.body.token);
    };

    adminToken = await loginRole('admin@dershane.com', 'admin');
    studentToken = await loginRole('ogrenci@dershane.com', 'student');
    parentToken = await loginRole('veli@dershane.com', 'parent');

    const cross = await apiRequest('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ogrenci@dershane.com', password: '123456', role: 'admin' }),
    });
    assert.equal(cross.status, 403);
  });

  it('allows admin to upload a complete exam with questions in one step', async () => {
    const examRes = await apiRequest('/api/admin/exams', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Türkiye Geneli Fen Denemesi - 1',
        subject: 'Fen Bilimleri',
        gradeLevel: '6. Sınıf',
        description: 'Öğretmen onaylı tam deneme paketi.',
        priceTry: 129,
        durationMinutes: 35,
        questions: [
          {
            topic: 'Güneş Sistemi',
            difficulty: 'easy',
            stem: 'Güneş sistemindeki en büyük gezegen hangisidir?',
            options: { A: 'Mars', B: 'Venüs', C: 'Jüpiter', D: 'Satürn', E: 'Neptün' },
            correctOption: 'C',
            solutionSteps: '1. Adım: Güneş sisteminin en büyük gezegeni Jüpiter dir.',
          },
        ],
      }),
    });
    assert.equal(examRes.status, 201);
    assert.equal((examRes.body.exam as { questionCount: number }).questionCount, 1);

    const ordersRes = await apiRequest('/api/admin/orders', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(ordersRes.status, 200);
    assert.ok((ordersRes.body.orders as unknown[]).length >= 2);
  });

  it('allows parent optical scan submission and returns weak topics and step-by-step solutions', async () => {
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
    assert.equal(summary.questionDetails.length, 5);
    assert.ok(summary.questionDetails[1].solutionSteps.length > 10);

    const studentSubs = await apiRequest('/api/student/submissions', {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(studentSubs.status, 200);
    assert.ok((studentSubs.body.submissions as unknown[]).length >= 1);
  });
});
