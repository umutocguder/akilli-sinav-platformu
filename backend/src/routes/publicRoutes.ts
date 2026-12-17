// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';

export function createPublicRoutes(db: DatabaseSync): Router {
  const router = Router();

  router.get('/exams', (_req, res) => {
    const exams = db
      .prepare(
        `SELECT e.id, e.title, e.subject, e.grade_level, e.description, e.price_try, e.duration_minutes,
                e.wrong_penalty_ratio, e.created_at, COUNT(eq.id) AS question_count
         FROM exams e
         LEFT JOIN exam_questions eq ON eq.exam_id = e.id
         WHERE e.is_published = 1
         GROUP BY e.id
         ORDER BY e.id DESC`
      )
      .all();
    res.json({ exams });
  });

  router.post('/orders', (req, res) => {
    const { examId, buyerName, buyerEmail, buyerPhone, paymentChannel } = req.body as {
      examId?: number;
      buyerName?: string;
      buyerEmail?: string;
      buyerPhone?: string;
      paymentChannel?: 'web_card' | 'whatsapp';
    };

    if (!examId || !buyerName || !buyerEmail || !buyerPhone || !paymentChannel) {
      res.status(400).json({ error: 'examId, buyerName, buyerEmail, buyerPhone, and paymentChannel are required.' });
      return;
    }

    if (!['web_card', 'whatsapp'].includes(paymentChannel)) {
      res.status(400).json({ error: 'Invalid payment channel.' });
      return;
    }

    const exam = db
      .prepare('SELECT id, title, price_try FROM exams WHERE id = ? AND is_published = 1')
      .get(Number(examId)) as { id: number; title: string; price_try: number } | undefined;

    if (!exam) {
      res.status(404).json({ error: 'Exam package not found.' });
      return;
    }

    const orderCode = `AS-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const status = paymentChannel === 'web_card' ? 'paid' : 'pending_whatsapp';

    const result = db
      .prepare(
        `INSERT INTO exam_orders (order_code, exam_id, buyer_name, buyer_email, buyer_phone, payment_channel, amount_try, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        orderCode,
        exam.id,
        buyerName.trim(),
        buyerEmail.trim().toLowerCase(),
        buyerPhone.trim(),
        paymentChannel,
        exam.price_try,
        status
      );

    res.status(201).json({
      order: {
        id: Number(result.lastInsertRowid),
        orderCode,
        examId: exam.id,
        examTitle: exam.title,
        amountTry: exam.price_try,
        paymentChannel,
        status,
      },
    });
  });

  router.post('/contact', (req, res) => {
    const { fullName, email, phone, subject, message } = req.body as {
      fullName?: string;
      email?: string;
      phone?: string;
      subject?: string;
      message?: string;
    };

    if (!fullName || !email || !subject || !message) {
      res.status(400).json({ error: 'fullName, email, subject, and message are required.' });
      return;
    }

    const result = db
      .prepare('INSERT INTO contact_messages (full_name, email, phone, subject, message) VALUES (?, ?, ?, ?, ?)')
      .run(fullName.trim(), email.trim().toLowerCase(), phone?.trim() || null, subject.trim(), message.trim());

    res.status(201).json({
      id: Number(result.lastInsertRowid),
      received: true,
    });
  });

  return router;
}
