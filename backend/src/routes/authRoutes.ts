// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { hashPassword, verifyPassword, type UserRecord, type UserRole } from '../db/database.ts';
import { signAuthToken, createAuthMiddleware } from '../middleware/auth.ts';

export function createAuthRoutes(db: DatabaseSync, jwtSecret: string): Router {
  const router = Router();
  const requireAuth = createAuthMiddleware(jwtSecret);

  router.post('/login', (req, res) => {
    const { email, password, role } = req.body as {
      email?: string;
      password?: string;
      role?: UserRole;
    };

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim().toLowerCase()) as UserRecord | undefined;
    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (role && user.role !== role) {
      res.status(403).json({ error: `This account is not registered under the ${role} portal.` });
      return;
    }

    const token = signAuthToken(
      {
        userId: user.id,
        email: user.email,
        role: user.role,
        fullName: user.full_name,
        linkedStudentId: user.linked_student_id,
      },
      jwtSecret
    );

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
        studentNumber: user.student_number,
        linkedStudentId: user.linked_student_id,
      },
    });
  });

  router.post('/register', (req, res) => {
    const { email, password, fullName, role, studentNumber, linkedStudentEmail } = req.body as {
      email?: string;
      password?: string;
      fullName?: string;
      role?: UserRole;
      studentNumber?: string;
      linkedStudentEmail?: string;
    };

    if (!email || !password || !fullName || !role) {
      res.status(400).json({ error: 'Email, password, fullName, and role are required.' });
      return;
    }
    if (!['teacher', 'student', 'parent'].includes(role)) {
      res.status(400).json({ error: 'Invalid role specified.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    let linkedStudentId: number | null = null;
    if (role === 'parent' && linkedStudentEmail) {
      const student = db
        .prepare("SELECT id FROM users WHERE email = ? AND role = 'student'")
        .get(linkedStudentEmail.trim().toLowerCase()) as { id: number } | undefined;
      if (!student) {
        res.status(404).json({ error: 'Linked student email was not found.' });
        return;
      }
      linkedStudentId = student.id;
    }

    const result = db
      .prepare(
        'INSERT INTO users (email, password_hash, full_name, role, student_number, linked_student_id) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(
        normalizedEmail,
        hashPassword(password),
        fullName.trim(),
        role,
        role === 'student' ? (studentNumber?.trim() || `2026-${Math.floor(200 + Math.random() * 800)}`) : null,
        linkedStudentId
      );

    const userId = Number(result.lastInsertRowid);
    const token = signAuthToken(
      {
        userId,
        email: normalizedEmail,
        role,
        fullName: fullName.trim(),
        linkedStudentId,
      },
      jwtSecret
    );

    res.status(201).json({
      token,
      user: {
        id: userId,
        email: normalizedEmail,
        fullName: fullName.trim(),
        role,
        linkedStudentId,
      },
    });
  });

  router.get('/me', requireAuth, (req, res) => {
    const user = db
      .prepare('SELECT id, email, full_name, role, student_number, linked_student_id FROM users WHERE id = ?')
      .get(req.authUser!.userId) as
      | {
          id: number;
          email: string;
          full_name: string;
          role: UserRole;
          student_number: string | null;
          linked_student_id: number | null;
        }
      | undefined;

    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    res.json({
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      studentNumber: user.student_number,
      linkedStudentId: user.linked_student_id,
    });
  });

  return router;
}
