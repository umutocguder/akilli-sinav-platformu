// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type UserRole = 'teacher' | 'student' | 'parent';
export type QuestionStatus = 'pending_review' | 'approved' | 'rejected';

export interface UserRecord {
  id: number;
  email: string;
  password_hash: string;
  full_name: string;
  role: UserRole;
  student_number: string | null;
  linked_student_id: number | null;
  created_at: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function createDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('teacher', 'student', 'parent')),
      student_number TEXT,
      linked_student_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS source_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      file_name TEXT NOT NULL,
      subject TEXT NOT NULL,
      grade_level TEXT NOT NULL,
      extracted_text TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_document_id INTEGER REFERENCES source_documents(id) ON DELETE SET NULL,
      created_by_teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      approved_by_teacher_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      subject TEXT NOT NULL,
      topic TEXT NOT NULL,
      difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
      stem TEXT NOT NULL,
      options_json TEXT NOT NULL,
      correct_option TEXT NOT NULL CHECK (correct_option IN ('A', 'B', 'C', 'D', 'E')),
      solution_steps TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'approved', 'rejected')),
      ai_generated INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      reviewed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS exams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      subject TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL DEFAULT 40,
      wrong_penalty_ratio REAL NOT NULL DEFAULT 0.25,
      is_published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS exam_questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
      question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      question_order INTEGER NOT NULL,
      UNIQUE (exam_id, question_id),
      UNIQUE (exam_id, question_order)
    );

    CREATE TABLE IF NOT EXISTS exam_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
      student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      submitted_by_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      submission_channel TEXT NOT NULL CHECK (submission_channel IN ('online_student', 'optical_camera', 'optical_upload')),
      answers_json TEXT NOT NULL,
      correct_count INTEGER NOT NULL,
      wrong_count INTEGER NOT NULL,
      blank_count INTEGER NOT NULL,
      net_score REAL NOT NULL,
      percentage_score REAL NOT NULL,
      topic_breakdown_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedDemoData(db);
  return db;
}

function seedDemoData(db: DatabaseSync): void {
  const existing = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (existing.count > 0) return;

  const insertUser = db.prepare(
    'INSERT INTO users (email, password_hash, full_name, role, student_number, linked_student_id) VALUES (?, ?, ?, ?, ?, ?)'
  );

  const teacherRes = insertUser.run(
    'ogretmen@dershane.com',
    hashPassword('123456'),
    'Ahmet Yılmaz (Öğretmen)',
    'teacher',
    null,
    null
  );
  const teacherId = Number(teacherRes.lastInsertRowid);

  const studentRes = insertUser.run(
    'ogrenci@dershane.com',
    hashPassword('123456'),
    'Zeynep Kaya (Öğrenci)',
    'student',
    '2026-101',
    null
  );
  const studentId = Number(studentRes.lastInsertRowid);

  insertUser.run(
    'veli@dershane.com',
    hashPassword('123456'),
    'Murat Kaya (Veli)',
    'parent',
    null,
    studentId
  );

  const insertQuestion = db.prepare(`
    INSERT INTO questions (
      created_by_teacher_id, approved_by_teacher_id, subject, topic, difficulty,
      stem, options_json, correct_option, solution_steps, status, ai_generated, reviewed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', 1, datetime('now'))
  `);

  const sampleQuestions = [
    {
      subject: 'Matematik',
      topic: 'Üslü İfadeler',
      difficulty: 'medium',
      stem: '2^x = 12 ve 3^y = 18 olduğuna göre 2^(x-2) + 3^(y-1) toplamı kaçtır?',
      options: { A: '7', B: '8', C: '9', D: '10', E: '12' },
      correct: 'C',
      solution: '1. Adım: 2^(x-2) = 2^x / 2^2 = 12 / 4 = 3 bulunur.\n2. Adım: 3^(y-1) = 3^y / 3 = 18 / 3 = 6 bulunur.\n3. Adım: İki değerin toplamı 3 + 6 = 9 olur.'
    },
    {
      subject: 'Matematik',
      topic: 'Köklü Sayılar',
      difficulty: 'easy',
      stem: '√48 + √27 - √12 işleminin sonucu aşağıdakilerden hangisidir?',
      options: { A: '3√3', B: '4√3', C: '5√3', D: '6√3', E: '7√3' },
      correct: 'C',
      solution: '1. Adım: √48 = 4√3, √27 = 3√3, √12 = 2√3 şeklinde kök dışına çıkarılır.\n2. Adım: 4√3 + 3√3 - 2√3 = (4 + 3 - 2)√3 = 5√3 elde edilir.'
    },
    {
      subject: 'Matematik',
      topic: 'Problemler',
      difficulty: 'medium',
      stem: 'Bir deneme sınavındaki 40 sorunun tamamını işaretleyen bir öğrencinin her 4 yanlışı 1 doğrusunu götürmektedir. Öğrenci 25 net yaptığına göre kaç soruyu doğru yanıtlamıştır?',
      options: { A: '26', B: '27', C: '28', D: '29', E: '30' },
      correct: 'C',
      solution: '1. Adım: Doğru sayısına D dersek yanlış sayısı 40 - D olur.\n2. Adım: Net = D - (40 - D)/4 = 25.\n3. Adım: 4D - 40 + D = 100 => 5D = 140 => D = 28 bulunur.'
    },
    {
      subject: 'Matematik',
      topic: 'Fonksiyonlar',
      difficulty: 'hard',
      stem: 'f(2x - 1) = 4x + 5 olduğuna göre f(5) değeri kaçtır?',
      options: { A: '13', B: '15', C: '17', D: '19', E: '21' },
      correct: 'C',
      solution: '1. Adım: Parantez içini 5 yapmak için 2x - 1 = 5 eşitliği çözülür.\n2. Adım: 2x = 6 => x = 3 bulunur.\n3. Adım: Sağ tarafta x = 3 yazılır: 4(3) + 5 = 12 + 5 = 17.'
    },
    {
      subject: 'Matematik',
      topic: 'Oran Orantı',
      difficulty: 'easy',
      stem: 'Bir sınıftaki kız öğrencilerin sayısının erkek öğrencilerin sayısına oranı 3/5 tir. Sınıf mevcudu 32 olduğuna göre sınıfta kaç kız öğrenci vardır?',
      options: { A: '10', B: '12', C: '14', D: '16', E: '18' },
      correct: 'B',
      solution: '1. Adım: Kızlar = 3k, Erkekler = 5k kabul edilir.\n2. Adım: Toplam = 8k = 32 => k = 4 bulunur.\n3. Adım: Kız öğrenci sayısı 3k = 3 × 4 = 12 olur.'
    }
  ];

  const questionIds: number[] = [];
  for (const q of sampleQuestions) {
    const res = insertQuestion.run(
      teacherId,
      teacherId,
      q.subject,
      q.topic,
      q.difficulty,
      q.stem,
      JSON.stringify(q.options),
      q.correct,
      q.solution
    );
    questionIds.push(Number(res.lastInsertRowid));
  }

  const examRes = db
    .prepare('INSERT INTO exams (teacher_id, title, subject, duration_minutes, wrong_penalty_ratio) VALUES (?, ?, ?, ?, ?)')
    .run(teacherId, 'TYT Matematik Deneme - 1', 'Matematik', 30, 0.25);
  const examId = Number(examRes.lastInsertRowid);

  const insertExamQ = db.prepare('INSERT INTO exam_questions (exam_id, question_id, question_order) VALUES (?, ?, ?)');
  questionIds.forEach((qId, index) => {
    insertExamQ.run(examId, qId, index + 1);
  });
}
