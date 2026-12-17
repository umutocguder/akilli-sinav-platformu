// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { last_row_id?: number; changes?: number } }>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

interface Env {
  DB: D1Database;
  JWT_SECRET?: string;
}

type UserRole = 'admin' | 'student' | 'parent';
type OptionKey = 'A' | 'B' | 'C' | 'D' | 'E';

interface AuthUser {
  userId: number;
  email: string;
  role: UserRole;
  fullName: string;
  linkedStudentId: number | null;
}

interface UserRecord {
  id: number;
  email: string;
  password_hash: string;
  full_name: string;
  role: UserRole;
  student_number: string | null;
  linked_student_id: number | null;
  created_at: string;
}

interface QuestionRow {
  id: number;
  subject: string;
  grade_level?: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  stem: string;
  options_json: string;
  correct_option: OptionKey;
  solution_steps: string;
  status: string;
  created_at: string;
  updated_at?: string | null;
}

interface ExamQuestionRow {
  question_id: number;
  question_order: number;
  subject: string;
  topic: string;
  difficulty: string;
  stem: string;
  options_json: string;
  correct_option: OptionKey;
  solution_steps: string;
}

const VALID_OPTIONS = new Set<string>(['A', 'B', 'C', 'D', 'E']);
const DEFAULT_JWT_SECRET = 'smart-exam-edge-secret-11hopem-2026';

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

async function hashPassword(password: string): Promise<string> {
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derivedBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 50000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return `pbkdf2:${toHex(saltBytes)}:${toHex(new Uint8Array(derivedBits))}`;
}

async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2') return false;
  const saltBytes = fromHex(parts[1]);
  const expectedHex = parts[2];
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derivedBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 50000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  const actualHex = toHex(new Uint8Array(derivedBits));
  if (actualHex.length !== expectedHex.length) return false;
  let diff = 0;
  for (let i = 0; i < actualHex.length; i += 1) {
    diff |= actualHex.charCodeAt(i) ^ expectedHex.charCodeAt(i);
  }
  return diff === 0;
}

async function signJwt(payload: AuthUser, secret: string): Promise<string> {
  const header = toBase64Url(new TextEncoder().encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7;
  const body = toBase64Url(new TextEncoder().encode(JSON.stringify({ ...payload, exp })));
  const signingInput = `${header}.${body}`;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signingInput));
  return `${signingInput}.${toBase64Url(new Uint8Array(sig))}`;
}

async function verifyJwt(token: string, secret: string): Promise<AuthUser | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      fromBase64Url(sig),
      new TextEncoder().encode(`${header}.${body}`)
    );
    if (!valid) return null;
    const decoded = JSON.parse(new TextDecoder().decode(fromBase64Url(body))) as AuthUser & { exp?: number };
    if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
      fullName: decoded.fullName,
      linkedStudentId: decoded.linkedStudentId ?? null,
    };
  } catch {
    return null;
  }
}

async function authenticateRequest(request: Request, secret: string): Promise<AuthUser | null> {
  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  return verifyJwt(authHeader.slice(7).trim(), secret);
}

async function ensureCatalogAndMigrations(db: D1Database): Promise<void> {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS subjects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`
    )
    .run();

  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS grade_levels (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`
    )
    .run();

  try {
    await db.prepare("ALTER TABLE questions ADD COLUMN grade_level TEXT NOT NULL DEFAULT '12. Sınıf / TYT-AYT'").run();
  } catch {
    // Column already exists
  }
  try {
    await db.prepare('ALTER TABLE questions ADD COLUMN updated_at TEXT').run();
  } catch {
    // Column already exists
  }
  try {
    await db.prepare("ALTER TABLE exams ADD COLUMN grade_level TEXT NOT NULL DEFAULT '12. Sınıf / TYT-AYT'").run();
  } catch {
    // Column already exists
  }
  try {
    await db.prepare('ALTER TABLE exams ADD COLUMN description TEXT').run();
  } catch {
    // Column already exists
  }
  try {
    await db.prepare('ALTER TABLE exams ADD COLUMN price_try INTEGER NOT NULL DEFAULT 0').run();
  } catch {
    // Column already exists
  }

  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS exam_orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_code TEXT NOT NULL UNIQUE,
        exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
        buyer_name TEXT NOT NULL,
        buyer_email TEXT NOT NULL,
        buyer_phone TEXT NOT NULL,
        payment_channel TEXT NOT NULL CHECK (payment_channel IN ('web_card', 'whatsapp')),
        amount_try INTEGER NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('paid', 'pending_whatsapp')),
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`
    )
    .run();

  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS contact_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT,
        subject TEXT NOT NULL,
        message TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`
    )
    .run();

  // Migrate legacy teacher role to single admin role if needed
  const usersTable = await db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'")
    .first<{ sql: string }>();

  if (usersTable?.sql && usersTable.sql.includes("'teacher'")) {
    await db.prepare('PRAGMA foreign_keys = OFF').run();
    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS users_migrated (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          full_name TEXT NOT NULL,
          role TEXT NOT NULL CHECK (role IN ('admin', 'student', 'parent')),
          student_number TEXT,
          linked_student_id INTEGER,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`
      )
      .run();

    await db
      .prepare(
        `INSERT INTO users_migrated (id, email, password_hash, full_name, role, student_number, linked_student_id, created_at)
         SELECT id,
                CASE WHEN role = 'teacher' AND email = 'ogretmen@dershane.com' THEN 'admin@dershane.com' ELSE email END,
                password_hash,
                CASE WHEN role = 'teacher' THEN 'Sistem Yöneticisi (Admin)' ELSE full_name END,
                CASE WHEN role = 'teacher' THEN 'admin' ELSE role END,
                student_number,
                linked_student_id,
                created_at
         FROM users`
      )
      .run();

    await db.prepare('DROP TABLE users').run();
    await db.prepare('ALTER TABLE users_migrated RENAME TO users').run();
    await db.prepare('PRAGMA foreign_keys = ON').run();

    // Remove legacy unapproved AI drafts so only approved questions remain
    await db.prepare("DELETE FROM questions WHERE status != 'approved'").run();
  }

  const subjectCount = await db.prepare('SELECT COUNT(*) AS count FROM subjects').first<{ count: number }>();
  if (!subjectCount || subjectCount.count === 0) {
    const defaultSubjects = ['Matematik', 'Türkçe', 'Fen Bilimleri', 'Sosyal Bilgiler', 'Fizik', 'Kimya', 'Biyoloji', 'İngilizce'];
    for (const s of defaultSubjects) {
      await db.prepare('INSERT OR IGNORE INTO subjects (name) VALUES (?)').bind(s).run();
    }
  }

  const gradeCount = await db.prepare('SELECT COUNT(*) AS count FROM grade_levels').first<{ count: number }>();
  if (!gradeCount || gradeCount.count === 0) {
    const defaultGrades = [
      '3. Sınıf',
      '4. Sınıf',
      '5. Sınıf',
      '6. Sınıf',
      '7. Sınıf',
      '8. Sınıf (LGS)',
      '9. Sınıf',
      '10. Sınıf',
      '11. Sınıf',
      '12. Sınıf / TYT-AYT',
    ];
    for (let i = 0; i < defaultGrades.length; i += 1) {
      await db.prepare('INSERT OR IGNORE INTO grade_levels (name, sort_order) VALUES (?, ?)').bind(defaultGrades[i], i + 1).run();
    }
  }
}

async function ensureSeeded(db: D1Database): Promise<void> {
  await ensureCatalogAndMigrations(db);
  const countRow = await db.prepare('SELECT COUNT(*) AS count FROM users').first<{ count: number }>();
  if (countRow && countRow.count > 0) return;

  const adminHash = await hashPassword('123456');
  const studentHash = await hashPassword('123456');
  const parentHash = await hashPassword('123456');

  const adminRes = await db
    .prepare('INSERT INTO users (email, password_hash, full_name, role, student_number, linked_student_id) VALUES (?, ?, ?, ?, ?, ?)')
    .bind('admin@dershane.com', adminHash, 'Sistem Yöneticisi (Admin)', 'admin', null, null)
    .run();
  const adminId = Number(adminRes.meta.last_row_id);

  const studentRes = await db
    .prepare('INSERT INTO users (email, password_hash, full_name, role, student_number, linked_student_id) VALUES (?, ?, ?, ?, ?, ?)')
    .bind('ogrenci@dershane.com', studentHash, 'Zeynep Kaya (Öğrenci)', 'student', '2026-101', null)
    .run();
  const studentId = Number(studentRes.meta.last_row_id);

  await db
    .prepare('INSERT INTO users (email, password_hash, full_name, role, student_number, linked_student_id) VALUES (?, ?, ?, ?, ?, ?)')
    .bind('veli@dershane.com', parentHash, 'Murat Kaya (Veli)', 'parent', null, studentId)
    .run();

  const sampleQuestions = [
    {
      subject: 'Matematik',
      gradeLevel: '12. Sınıf / TYT-AYT',
      topic: 'Üslü İfadeler',
      difficulty: 'medium',
      stem: '2^x = 12 ve 3^y = 18 olduğuna göre 2^(x-2) + 3^(y-1) toplamı kaçtır?',
      options: { A: '7', B: '8', C: '9', D: '10', E: '12' },
      correct: 'C',
      solution: '1. Adım: 2^(x-2) = 2^x / 2^2 = 12 / 4 = 3 bulunur.\n2. Adım: 3^(y-1) = 3^y / 3 = 18 / 3 = 6 bulunur.\n3. Adım: İki değerin toplamı 3 + 6 = 9 olur.',
    },
    {
      subject: 'Matematik',
      gradeLevel: '12. Sınıf / TYT-AYT',
      topic: 'Köklü Sayılar',
      difficulty: 'easy',
      stem: '√48 + √27 - √12 işleminin sonucu aşağıdakilerden hangisidir?',
      options: { A: '3√3', B: '4√3', C: '5√3', D: '6√3', E: '7√3' },
      correct: 'C',
      solution: '1. Adım: √48 = 4√3, √27 = 3√3, √12 = 2√3 şeklinde kök dışına çıkarılır.\n2. Adım: 4√3 + 3√3 - 2√3 = (4 + 3 - 2)√3 = 5√3 elde edilir.',
    },
    {
      subject: 'Matematik',
      gradeLevel: '12. Sınıf / TYT-AYT',
      topic: 'Problemler',
      difficulty: 'medium',
      stem: 'Bir deneme sınavındaki 40 sorunun tamamını işaretleyen bir öğrencinin her 4 yanlışı 1 doğrusunu götürmektedir. Öğrenci 25 net yaptığına göre kaç soruyu doğru yanıtlamıştır?',
      options: { A: '26', B: '27', C: '28', D: '29', E: '30' },
      correct: 'C',
      solution: '1. Adım: Doğru sayısına D dersek yanlış sayısı 40 - D olur.\n2. Adım: Net = D - (40 - D)/4 = 25.\n3. Adım: 4D - 40 + D = 100 => 5D = 140 => D = 28 bulunur.',
    },
    {
      subject: 'Matematik',
      gradeLevel: '12. Sınıf / TYT-AYT',
      topic: 'Fonksiyonlar',
      difficulty: 'hard',
      stem: 'f(2x - 1) = 4x + 5 olduğuna göre f(5) değeri kaçtır?',
      options: { A: '13', B: '15', C: '17', D: '19', E: '21' },
      correct: 'C',
      solution: '1. Adım: Parantez içini 5 yapmak için 2x - 1 = 5 eşitliği çözülür.\n2. Adım: 2x = 6 => x = 3 bulunur.\n3. Adım: Sağ tarafta x = 3 yazılır: 4(3) + 5 = 12 + 5 = 17.',
    },
    {
      subject: 'Matematik',
      gradeLevel: '12. Sınıf / TYT-AYT',
      topic: 'Oran Orantı',
      difficulty: 'easy',
      stem: 'Bir sınıftaki kız öğrencilerin sayısının erkek öğrencilerin sayısına oranı 3/5 tir. Sınıf mevcudu 32 olduğuna göre sınıfta kaç kız öğrenci vardır?',
      options: { A: '10', B: '12', C: '14', D: '16', E: '18' },
      correct: 'B',
      solution: '1. Adım: Kızlar = 3k, Erkekler = 5k kabul edilir.\n2. Adım: Toplam = 8k = 32 => k = 4 bulunur.\n3. Adım: Kız öğrenci sayısı 3k = 3 × 4 = 12 olur.',
    },
  ];

  const questionIds: number[] = [];
  for (const q of sampleQuestions) {
    const res = await db
      .prepare(
        `INSERT INTO questions (
          created_by_admin_id, subject, grade_level, topic, difficulty,
          stem, options_json, correct_option, solution_steps, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved')`
      )
      .bind(adminId, q.subject, q.gradeLevel, q.topic, q.difficulty, q.stem, JSON.stringify(q.options), q.correct, q.solution)
      .run();
    questionIds.push(Number(res.meta.last_row_id));
  }

  const examRes = await db
    .prepare('INSERT INTO exams (admin_id, title, subject, grade_level, duration_minutes, wrong_penalty_ratio) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(adminId, 'TYT Matematik Deneme - 1', 'Matematik', '12. Sınıf / TYT-AYT', 30, 0.25)
    .run();
  const examId = Number(examRes.meta.last_row_id);

  for (let i = 0; i < questionIds.length; i += 1) {
    await db
      .prepare('INSERT INTO exam_questions (exam_id, question_id, question_order) VALUES (?, ?, ?)')
      .bind(examId, questionIds[i], i + 1)
      .run();
  }
}

function formatQuestion(row: QuestionRow) {
  return {
    id: row.id,
    subject: row.subject,
    gradeLevel: row.grade_level || '12. Sınıf / TYT-AYT',
    topic: row.topic,
    difficulty: row.difficulty,
    stem: row.stem,
    options: JSON.parse(row.options_json) as Record<OptionKey, string>,
    correctOption: row.correct_option,
    solutionSteps: row.solution_steps,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at ?? null,
  };
}

function normalizeAnswerMap(rawAnswers: Record<string, string | null | undefined>): Record<string, OptionKey | null> {
  const normalized: Record<string, OptionKey | null> = {};
  for (const [key, val] of Object.entries(rawAnswers || {})) {
    if (!val) {
      normalized[key] = null;
      continue;
    }
    const upper = String(val).trim().toUpperCase();
    normalized[key] = VALID_OPTIONS.has(upper) ? (upper as OptionKey) : null;
  }
  return normalized;
}

function gradeExamSubmission(
  questions: ExamQuestionRow[],
  rawAnswers: Record<string, string | null | undefined>,
  wrongPenaltyRatio = 0.25
) {
  const normalizedAnswers = normalizeAnswerMap(rawAnswers);
  let correctCount = 0;
  let wrongCount = 0;
  let blankCount = 0;

  const topicMap = new Map<string, { total: number; correct: number; wrong: number; blank: number }>();
  const questionDetails = [];

  for (const q of questions) {
    const selected = normalizedAnswers[String(q.question_order)] ?? normalizedAnswers[String(q.question_id)] ?? null;
    let outcome: 'correct' | 'wrong' | 'blank' = 'blank';
    if (selected === null) {
      blankCount += 1;
    } else if (selected === q.correct_option) {
      correctCount += 1;
      outcome = 'correct';
    } else {
      wrongCount += 1;
      outcome = 'wrong';
    }

    const topicStat = topicMap.get(q.topic) ?? { total: 0, correct: 0, wrong: 0, blank: 0 };
    topicStat.total += 1;
    topicStat[outcome] += 1;
    topicMap.set(q.topic, topicStat);

    questionDetails.push({
      questionId: q.question_id,
      questionOrder: q.question_order,
      topic: q.topic,
      stem: q.stem,
      options: JSON.parse(q.options_json) as Record<OptionKey, string>,
      selectedOption: selected,
      correctOption: q.correct_option,
      outcome,
      solutionSteps: q.solution_steps,
    });
  }

  const rawNet = correctCount - wrongCount * wrongPenaltyRatio;
  const netScore = Number(Math.max(0, rawNet).toFixed(2));
  const totalQuestions = Math.max(1, questions.length);
  const percentageScore = Number(((netScore / totalQuestions) * 100).toFixed(1));

  const topicBreakdown = [];
  const weakTopics = [];

  for (const [topic, stats] of topicMap.entries()) {
    const masteryPercent = Number(((stats.correct / stats.total) * 100).toFixed(1));
    const needsReview = stats.wrong > 0 || stats.blank > 0;
    if (needsReview) weakTopics.push(topic);
    topicBreakdown.push({
      topic,
      total: stats.total,
      correct: stats.correct,
      wrong: stats.wrong,
      blank: stats.blank,
      masteryPercent,
      needsReview,
    });
  }

  return {
    correctCount,
    wrongCount,
    blankCount,
    netScore,
    percentageScore,
    topicBreakdown,
    weakTopics,
    questionDetails,
  };
}

async function listPublishedExams(db: D1Database) {
  const res = await db
    .prepare(
      `SELECT e.id, e.title, e.subject, e.grade_level, e.description, e.price_try, e.duration_minutes, e.wrong_penalty_ratio, e.created_at,
              COUNT(eq.id) AS question_count
       FROM exams e
       LEFT JOIN exam_questions eq ON eq.exam_id = e.id
       WHERE e.is_published = 1
       GROUP BY e.id
       ORDER BY e.id DESC`
    )
    .all();
  return res.results;
}

async function getExamQuestions(db: D1Database, examId: number): Promise<ExamQuestionRow[]> {
  const res = await db
    .prepare(
      `SELECT eq.question_id, eq.question_order, q.subject, q.topic, q.difficulty,
              q.stem, q.options_json, q.correct_option, q.solution_steps
       FROM exam_questions eq
       JOIN questions q ON q.id = eq.question_id
       WHERE eq.exam_id = ? AND q.status = 'approved'
       ORDER BY eq.question_order ASC`
    )
    .bind(examId)
    .all<ExamQuestionRow>();
  return res.results;
}

async function recordExamSubmission(
  db: D1Database,
  params: {
    examId: number;
    studentId: number;
    submittedByUserId: number;
    channel: 'online_student' | 'optical_camera' | 'optical_upload';
    answers: Record<string, string | null | undefined>;
  }
) {
  const exam = await db
    .prepare('SELECT id, wrong_penalty_ratio FROM exams WHERE id = ? AND is_published = 1')
    .bind(params.examId)
    .first<{ id: number; wrong_penalty_ratio: number }>();
  if (!exam) return null;

  const questions = await getExamQuestions(db, params.examId);
  if (questions.length === 0) return null;

  const normalizedAnswers = normalizeAnswerMap(params.answers);
  const summary = gradeExamSubmission(questions, normalizedAnswers, exam.wrong_penalty_ratio);

  const insertRes = await db
    .prepare(
      `INSERT INTO exam_submissions (
        exam_id, student_id, submitted_by_user_id, submission_channel,
        answers_json, correct_count, wrong_count, blank_count,
        net_score, percentage_score, topic_breakdown_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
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
    )
    .run();

  return {
    submissionId: Number(insertRes.meta.last_row_id),
    summary,
  };
}

async function listStudentSubmissions(db: D1Database, studentId: number) {
  const res = await db
    .prepare(
      `SELECT s.*, e.title AS exam_title, e.subject
       FROM exam_submissions s
       JOIN exams e ON e.id = s.exam_id
       WHERE s.student_id = ?
       ORDER BY s.id DESC`
    )
    .bind(studentId)
    .all<Record<string, unknown>>();

  return res.results.map((row) => ({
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
    topicBreakdown: JSON.parse(String(row.topic_breakdown_json)),
    createdAt: row.created_at,
  }));
}

async function getSubmissionDetailedReport(db: D1Database, submissionId: number, studentId: number) {
  const row = await db
    .prepare(
      `SELECT s.*, e.title AS exam_title, e.subject, e.wrong_penalty_ratio
       FROM exam_submissions s
       JOIN exams e ON e.id = s.exam_id
       WHERE s.id = ? AND s.student_id = ?`
    )
    .bind(submissionId, studentId)
    .first<Record<string, unknown>>();

  if (!row) return null;
  const questions = await getExamQuestions(db, Number(row.exam_id));
  const answers = JSON.parse(String(row.answers_json)) as Record<string, string | null>;
  const summary = gradeExamSubmission(questions, answers, Number(row.wrong_penalty_ratio));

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

export async function onRequest(context: { request: Request; env: Env }): Promise<Response> {
  const { request, env } = context;
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api/, '') || '/';
  const method = request.method.toUpperCase();
  const jwtSecret = env.JWT_SECRET || DEFAULT_JWT_SECRET;

  try {
    if (path === '/health' && method === 'GET') {
      return jsonResponse({ status: 'ok', service: 'smart-exam-edge-api', timestamp: new Date().toISOString() });
    }

    await ensureSeeded(env.DB);

    // Public catalog & purchase routes
    if (path === '/public/exams' && method === 'GET') {
      const exams = await listPublishedExams(env.DB);
      return jsonResponse({ exams });
    }

    if (path === '/public/orders' && method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as {
        examId?: number;
        buyerName?: string;
        buyerEmail?: string;
        buyerPhone?: string;
        paymentChannel?: 'web_card' | 'whatsapp';
      };

      if (!body.examId || !body.buyerName || !body.buyerEmail || !body.buyerPhone || !body.paymentChannel) {
        return jsonResponse({ error: 'examId, buyerName, buyerEmail, buyerPhone, and paymentChannel are required.' }, 400);
      }
      if (!['web_card', 'whatsapp'].includes(body.paymentChannel)) {
        return jsonResponse({ error: 'Invalid payment channel.' }, 400);
      }

      const exam = await env.DB.prepare('SELECT id, title, price_try FROM exams WHERE id = ? AND is_published = 1')
        .bind(Number(body.examId))
        .first<{ id: number; title: string; price_try: number }>();

      if (!exam) return jsonResponse({ error: 'Exam package not found.' }, 404);

      const orderCode = `AS-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const status = body.paymentChannel === 'web_card' ? 'paid' : 'pending_whatsapp';

      const result = await env.DB.prepare(
        `INSERT INTO exam_orders (order_code, exam_id, buyer_name, buyer_email, buyer_phone, payment_channel, amount_try, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          orderCode,
          exam.id,
          body.buyerName.trim(),
          body.buyerEmail.trim().toLowerCase(),
          body.buyerPhone.trim(),
          body.paymentChannel,
          exam.price_try ?? 0,
          status
        )
        .run();

      return jsonResponse(
        {
          order: {
            id: Number(result.meta.last_row_id),
            orderCode,
            examId: exam.id,
            examTitle: exam.title,
            amountTry: exam.price_try ?? 0,
            paymentChannel: body.paymentChannel,
            status,
          },
        },
        201
      );
    }

    if (path === '/public/contact' && method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as {
        fullName?: string;
        email?: string;
        phone?: string;
        subject?: string;
        message?: string;
      };
      if (!body.fullName || !body.email || !body.subject || !body.message) {
        return jsonResponse({ error: 'fullName, email, subject, and message are required.' }, 400);
      }
      const res = await env.DB.prepare(
        'INSERT INTO contact_messages (full_name, email, phone, subject, message) VALUES (?, ?, ?, ?, ?)'
      )
        .bind(body.fullName.trim(), body.email.trim().toLowerCase(), body.phone?.trim() || null, body.subject.trim(), body.message.trim())
        .run();
      return jsonResponse({ id: Number(res.meta.last_row_id), received: true }, 201);
    }

    // Auth routes
    if (path === '/auth/login' && method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as { email?: string; password?: string; role?: UserRole };
      if (!body.email || !body.password) {
        return jsonResponse({ error: 'Email and password are required.' }, 400);
      }
      const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?')
        .bind(body.email.trim().toLowerCase())
        .first<UserRecord>();
      if (!user || !(await verifyPassword(body.password, user.password_hash))) {
        return jsonResponse({ error: 'Invalid email or password.' }, 401);
      }
      if (body.role && user.role !== body.role) {
        return jsonResponse({ error: `This account is not registered under the ${body.role} portal.` }, 403);
      }

      const token = await signJwt(
        {
          userId: user.id,
          email: user.email,
          role: user.role,
          fullName: user.full_name,
          linkedStudentId: user.linked_student_id,
        },
        jwtSecret
      );

      return jsonResponse({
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
    }

    if (path === '/auth/register' && method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as {
        email?: string;
        password?: string;
        fullName?: string;
        role?: UserRole;
        studentNumber?: string;
        linkedStudentEmail?: string;
      };

      if (!body.email || !body.password || !body.fullName || !body.role) {
        return jsonResponse({ error: 'Email, password, fullName, and role are required.' }, 400);
      }
      if (!['admin', 'student', 'parent'].includes(body.role)) {
        return jsonResponse({ error: 'Invalid role specified.' }, 400);
      }
      if (body.password.length < 6) {
        return jsonResponse({ error: 'Password must be at least 6 characters.' }, 400);
      }

      const normalizedEmail = body.email.trim().toLowerCase();
      const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(normalizedEmail).first();
      if (existing) {
        return jsonResponse({ error: 'An account with this email already exists.' }, 409);
      }

      let linkedStudentId: number | null = null;
      if (body.role === 'parent' && body.linkedStudentEmail) {
        const student = await env.DB.prepare("SELECT id FROM users WHERE email = ? AND role = 'student'")
          .bind(body.linkedStudentEmail.trim().toLowerCase())
          .first<{ id: number }>();
        if (!student) {
          return jsonResponse({ error: 'Linked student email was not found.' }, 404);
        }
        linkedStudentId = student.id;
      }

      const passwordHash = await hashPassword(body.password);
      const studentNum = body.role === 'student' ? body.studentNumber?.trim() || `2026-${Math.floor(200 + Math.random() * 800)}` : null;
      const result = await env.DB.prepare(
        'INSERT INTO users (email, password_hash, full_name, role, student_number, linked_student_id) VALUES (?, ?, ?, ?, ?, ?)'
      )
        .bind(normalizedEmail, passwordHash, body.fullName.trim(), body.role, studentNum, linkedStudentId)
        .run();

      const userId = Number(result.meta.last_row_id);
      const token = await signJwt(
        {
          userId,
          email: normalizedEmail,
          role: body.role,
          fullName: body.fullName.trim(),
          linkedStudentId,
        },
        jwtSecret
      );

      return jsonResponse(
        {
          token,
          user: {
            id: userId,
            email: normalizedEmail,
            fullName: body.fullName.trim(),
            role: body.role,
            linkedStudentId,
          },
        },
        201
      );
    }

    const authUser = await authenticateRequest(request, jwtSecret);
    if (!authUser) {
      return jsonResponse({ error: 'Authentication required.' }, 401);
    }

    if (path === '/auth/me' && method === 'GET') {
      const user = await env.DB.prepare(
        'SELECT id, email, full_name, role, student_number, linked_student_id FROM users WHERE id = ?'
      )
        .bind(authUser.userId)
        .first<Omit<UserRecord, 'password_hash' | 'created_at'>>();
      if (!user) return jsonResponse({ error: 'User not found.' }, 404);
      return jsonResponse({
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: user.role,
        studentNumber: user.student_number,
        linkedStudentId: user.linked_student_id,
      });
    }

    // Admin routes (single admin role; directly manages approved questions and exams)
    if (path.startsWith('/admin')) {
      if (authUser.role !== 'admin') {
        return jsonResponse({ error: 'Admin role is required for this endpoint.' }, 403);
      }

      if (path === '/admin/catalog' && method === 'GET') {
        const subjectsRes = await env.DB.prepare('SELECT id, name FROM subjects ORDER BY name ASC').all();
        const gradesRes = await env.DB.prepare('SELECT id, name FROM grade_levels ORDER BY sort_order ASC, id ASC').all();
        return jsonResponse({ subjects: subjectsRes.results, gradeLevels: gradesRes.results });
      }

      if (path === '/admin/catalog/subjects' && method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as { name?: string };
        const name = body.name?.trim();
        if (!name) return jsonResponse({ error: 'Subject name is required.' }, 400);
        const existing = await env.DB.prepare('SELECT id FROM subjects WHERE LOWER(name) = LOWER(?)').bind(name).first();
        if (existing) return jsonResponse({ error: 'Subject already exists.' }, 409);
        const res = await env.DB.prepare('INSERT INTO subjects (name) VALUES (?)').bind(name).run();
        return jsonResponse({ subject: { id: Number(res.meta.last_row_id), name } }, 201);
      }

      const deleteSubjectMatch = path.match(/^\/admin\/catalog\/subjects\/(\d+)$/);
      if (deleteSubjectMatch && method === 'DELETE') {
        await env.DB.prepare('DELETE FROM subjects WHERE id = ?').bind(Number(deleteSubjectMatch[1])).run();
        return jsonResponse({ deleted: true });
      }

      if (path === '/admin/catalog/grade-levels' && method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as { name?: string };
        const name = body.name?.trim();
        if (!name) return jsonResponse({ error: 'Grade level name is required.' }, 400);
        const existing = await env.DB.prepare('SELECT id FROM grade_levels WHERE LOWER(name) = LOWER(?)').bind(name).first();
        if (existing) return jsonResponse({ error: 'Grade level already exists.' }, 409);
        const res = await env.DB.prepare('INSERT INTO grade_levels (name, sort_order) VALUES (?, 99)').bind(name).run();
        return jsonResponse({ gradeLevel: { id: Number(res.meta.last_row_id), name } }, 201);
      }

      const deleteGradeMatch = path.match(/^\/admin\/catalog\/grade-levels\/(\d+)$/);
      if (deleteGradeMatch && method === 'DELETE') {
        await env.DB.prepare('DELETE FROM grade_levels WHERE id = ?').bind(Number(deleteGradeMatch[1])).run();
        return jsonResponse({ deleted: true });
      }

      if (path === '/admin/questions' && method === 'GET') {
        const rows = await env.DB.prepare("SELECT * FROM questions WHERE status = 'approved' ORDER BY id DESC").all<QuestionRow>();
        return jsonResponse({ questions: rows.results.map(formatQuestion) });
      }

      if (path === '/admin/questions' && method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as {
          subject?: string;
          gradeLevel?: string;
          topic?: string;
          difficulty?: 'easy' | 'medium' | 'hard';
          stem?: string;
          options?: Record<OptionKey, string>;
          correctOption?: OptionKey;
          solutionSteps?: string;
        };

        if (!body.subject || !body.topic || !body.stem || !body.options || !body.correctOption || !VALID_OPTIONS.has(body.correctOption)) {
          return jsonResponse({ error: 'Subject, topic, stem, options (A-E), and valid correctOption are required.' }, 400);
        }

        const safeDifficulty = body.difficulty && ['easy', 'medium', 'hard'].includes(body.difficulty) ? body.difficulty : 'medium';
        const res = await env.DB.prepare(
          `INSERT INTO questions (
            created_by_teacher_id, subject, grade_level, topic, difficulty,
            stem, options_json, correct_option, solution_steps, status, ai_generated
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', 0)`
        )
          .bind(
            authUser.userId,
            body.subject.trim(),
            (body.gradeLevel || '12. Sınıf / TYT-AYT').trim(),
            body.topic.trim(),
            safeDifficulty,
            body.stem.trim(),
            JSON.stringify({
              A: String(body.options.A ?? '').trim(),
              B: String(body.options.B ?? '').trim(),
              C: String(body.options.C ?? '').trim(),
              D: String(body.options.D ?? '').trim(),
              E: String(body.options.E ?? '').trim(),
            }),
            body.correctOption,
            (body.solutionSteps || '').trim() || 'Adım adım çözüm belirtilmedi.'
          )
          .run()
          .catch(async () => {
            // Fallback for schemas with created_by_admin_id instead of created_by_teacher_id
            return env.DB.prepare(
              `INSERT INTO questions (
                created_by_admin_id, subject, grade_level, topic, difficulty,
                stem, options_json, correct_option, solution_steps, status
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved')`
            )
              .bind(
                authUser.userId,
                body.subject!.trim(),
                (body.gradeLevel || '12. Sınıf / TYT-AYT').trim(),
                body.topic!.trim(),
                safeDifficulty,
                body.stem!.trim(),
                JSON.stringify({
                  A: String(body.options!.A ?? '').trim(),
                  B: String(body.options!.B ?? '').trim(),
                  C: String(body.options!.C ?? '').trim(),
                  D: String(body.options!.D ?? '').trim(),
                  E: String(body.options!.E ?? '').trim(),
                }),
                body.correctOption!,
                (body.solutionSteps || '').trim() || 'Adım adım çözüm belirtilmedi.'
              )
              .run();
          });

        const created = await env.DB.prepare('SELECT * FROM questions WHERE id = ?')
          .bind(Number(res.meta.last_row_id))
          .first<QuestionRow>();
        return jsonResponse({ question: formatQuestion(created!) }, 201);
      }

      const questionMatch = path.match(/^\/admin\/questions\/(\d+)$/);
      if (questionMatch && method === 'PATCH') {
        const questionId = Number(questionMatch[1]);
        const existing = await env.DB.prepare('SELECT * FROM questions WHERE id = ?').bind(questionId).first<QuestionRow>();
        if (!existing) return jsonResponse({ error: 'Question not found.' }, 404);

        const body = (await request.json().catch(() => ({}))) as {
          subject?: string;
          gradeLevel?: string;
          topic?: string;
          difficulty?: 'easy' | 'medium' | 'hard';
          stem?: string;
          options?: Record<OptionKey, string>;
          correctOption?: OptionKey;
          solutionSteps?: string;
        };

        await env.DB.prepare(
          `UPDATE questions
           SET subject = COALESCE(?, subject),
               grade_level = COALESCE(?, grade_level),
               topic = COALESCE(?, topic),
               difficulty = COALESCE(?, difficulty),
               stem = COALESCE(?, stem),
               options_json = COALESCE(?, options_json),
               correct_option = COALESCE(?, correct_option),
               solution_steps = COALESCE(?, solution_steps),
               updated_at = datetime('now')
           WHERE id = ?`
        )
          .bind(
            body.subject?.trim() ?? null,
            body.gradeLevel?.trim() ?? null,
            body.topic?.trim() ?? null,
            body.difficulty && ['easy', 'medium', 'hard'].includes(body.difficulty) ? body.difficulty : null,
            body.stem?.trim() ?? null,
            body.options ? JSON.stringify(body.options) : null,
            body.correctOption && VALID_OPTIONS.has(body.correctOption) ? body.correctOption : null,
            body.solutionSteps?.trim() ?? null,
            questionId
          )
          .run();

        const updated = await env.DB.prepare('SELECT * FROM questions WHERE id = ?').bind(questionId).first<QuestionRow>();
        return jsonResponse({ question: formatQuestion(updated!) });
      }

      if (questionMatch && method === 'DELETE') {
        await env.DB.prepare('DELETE FROM questions WHERE id = ?').bind(Number(questionMatch[1])).run();
        return jsonResponse({ deleted: true });
      }

      if (path === '/admin/exams' && method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as {
          title?: string;
          subject?: string;
          gradeLevel?: string;
          description?: string;
          priceTry?: number;
          durationMinutes?: number;
          wrongPenaltyRatio?: number;
          questions?: Array<{
            topic?: string;
            difficulty?: 'easy' | 'medium' | 'hard';
            stem?: string;
            options?: Record<OptionKey, string>;
            correctOption?: OptionKey;
            solutionSteps?: string;
          }>;
        };

        if (!body.title || !body.subject || !Array.isArray(body.questions) || body.questions.length === 0) {
          return jsonResponse({ error: 'Title, subject, and at least one question are required.' }, 400);
        }

        for (let i = 0; i < body.questions.length; i += 1) {
          const q = body.questions[i];
          if (!q.stem || !q.topic || !q.options || !q.correctOption || !VALID_OPTIONS.has(q.correctOption)) {
            return jsonResponse({ error: `Question #${i + 1} is missing required fields (topic, stem, options A-E, correctOption).` }, 400);
          }
        }

        const safeGrade = (body.gradeLevel || '12. Sınıf / TYT-AYT').trim();
        const safePrice = Math.max(0, Number(body.priceTry ?? 0));

        const examResult = await env.DB.prepare(
          'INSERT INTO exams (teacher_id, title, subject, grade_level, description, price_try, duration_minutes, wrong_penalty_ratio) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )
          .bind(
            authUser.userId,
            body.title.trim(),
            body.subject.trim(),
            safeGrade,
            body.description?.trim() || null,
            safePrice,
            Number(body.durationMinutes || 40),
            Number(body.wrongPenaltyRatio ?? 0.25)
          )
          .run()
          .catch(async () => {
            return env.DB.prepare(
              'INSERT INTO exams (admin_id, title, subject, grade_level, description, price_try, duration_minutes, wrong_penalty_ratio) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
            )
              .bind(
                authUser.userId,
                body.title!.trim(),
                body.subject!.trim(),
                safeGrade,
                body.description?.trim() || null,
                safePrice,
                Number(body.durationMinutes || 40),
                Number(body.wrongPenaltyRatio ?? 0.25)
              )
              .run();
          });

        const examId = Number(examResult.meta.last_row_id);

        for (let i = 0; i < body.questions.length; i += 1) {
          const q = body.questions[i];
          const diff = q.difficulty && ['easy', 'medium', 'hard'].includes(q.difficulty) ? q.difficulty : 'medium';
          const optsJson = JSON.stringify({
            A: String(q.options!.A ?? '').trim(),
            B: String(q.options!.B ?? '').trim(),
            C: String(q.options!.C ?? '').trim(),
            D: String(q.options!.D ?? '').trim(),
            E: String(q.options!.E ?? '').trim(),
          });
          const sol = (q.solutionSteps || '').trim() || 'Adım adım çözüm belirtilmedi.';

          const qRes = await env.DB.prepare(
            `INSERT INTO questions (
              created_by_teacher_id, subject, grade_level, topic, difficulty,
              stem, options_json, correct_option, solution_steps, status, ai_generated
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved', 0)`
          )
            .bind(authUser.userId, body.subject.trim(), safeGrade, q.topic!.trim(), diff, q.stem!.trim(), optsJson, q.correctOption!, sol)
            .run()
            .catch(async () => {
              return env.DB.prepare(
                `INSERT INTO questions (
                  created_by_admin_id, subject, grade_level, topic, difficulty,
                  stem, options_json, correct_option, solution_steps, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved')`
              )
                .bind(authUser.userId, body.subject!.trim(), safeGrade, q.topic!.trim(), diff, q.stem!.trim(), optsJson, q.correctOption!, sol)
                .run();
            });

          await env.DB.prepare('INSERT INTO exam_questions (exam_id, question_id, question_order) VALUES (?, ?, ?)')
            .bind(examId, Number(qRes.meta.last_row_id), i + 1)
            .run();
        }

        return jsonResponse(
          {
            exam: {
              id: examId,
              title: body.title.trim(),
              subject: body.subject.trim(),
              gradeLevel: safeGrade,
              priceTry: safePrice,
              durationMinutes: Number(body.durationMinutes || 40),
              questionCount: body.questions.length,
            },
          },
          201
        );
      }

      const deleteExamMatch = path.match(/^\/admin\/exams\/(\d+)$/);
      if (deleteExamMatch && method === 'DELETE') {
        await env.DB.prepare('DELETE FROM exams WHERE id = ?').bind(Number(deleteExamMatch[1])).run();
        return jsonResponse({ deleted: true });
      }

      if (path === '/admin/orders' && method === 'GET') {
        const orders = await env.DB.prepare(
          `SELECT o.*, e.title AS exam_title
           FROM exam_orders o
           JOIN exams e ON e.id = o.exam_id
           ORDER BY o.id DESC
           LIMIT 50`
        ).all();
        return jsonResponse({ orders: orders.results });
      }

      const orderPatchMatch = path.match(/^\/admin\/orders\/(\d+)$/);
      if (orderPatchMatch && method === 'PATCH') {
        const body = (await request.json().catch(() => ({}))) as { status?: 'paid' | 'pending_whatsapp' };
        if (!body.status || !['paid', 'pending_whatsapp'].includes(body.status)) {
          return jsonResponse({ error: 'Valid order status is required.' }, 400);
        }
        await env.DB.prepare('UPDATE exam_orders SET status = ? WHERE id = ?')
          .bind(body.status, Number(orderPatchMatch[1]))
          .run();
        return jsonResponse({ updated: true, status: body.status });
      }

      if (path === '/admin/messages' && method === 'GET') {
        const messages = await env.DB.prepare('SELECT * FROM contact_messages ORDER BY id DESC LIMIT 50').all();
        return jsonResponse({ messages: messages.results });
      }

      if (path === '/admin/exams' && method === 'GET') {
        const exams = await env.DB.prepare(
          `SELECT e.*, COUNT(eq.id) AS question_count
           FROM exams e
           LEFT JOIN exam_questions eq ON eq.exam_id = e.id
           GROUP BY e.id
           ORDER BY e.id DESC`
        ).all();

        const submissions = await env.DB.prepare(
          `SELECT s.*, u.full_name AS student_name, e.title AS exam_title
           FROM exam_submissions s
           JOIN users u ON u.id = s.student_id
           JOIN exams e ON e.id = s.exam_id
           ORDER BY s.id DESC
           LIMIT 20`
        ).all();

        return jsonResponse({ exams: exams.results, submissions: submissions.results });
      }
    }

    // Student routes
    if (path.startsWith('/student')) {
      if (authUser.role !== 'student') {
        return jsonResponse({ error: 'Student role is required for this endpoint.' }, 403);
      }

      if (path === '/student/exams' && method === 'GET') {
        const exams = await listPublishedExams(env.DB);
        return jsonResponse({ exams });
      }

      const examDetailMatch = path.match(/^\/student\/exams\/(\d+)$/);
      if (examDetailMatch && method === 'GET') {
        const examId = Number(examDetailMatch[1]);
        const exam = await env.DB.prepare('SELECT * FROM exams WHERE id = ? AND is_published = 1').bind(examId).first();
        if (!exam) return jsonResponse({ error: 'Exam not found.' }, 404);

        const questions = (await getExamQuestions(env.DB, examId)).map((q) => ({
          questionId: q.question_id,
          questionOrder: q.question_order,
          subject: q.subject,
          topic: q.topic,
          difficulty: q.difficulty,
          stem: q.stem,
          options: JSON.parse(q.options_json),
        }));
        return jsonResponse({ exam, questions });
      }

      const submitMatch = path.match(/^\/student\/exams\/(\d+)\/submit$/);
      if (submitMatch && method === 'POST') {
        const examId = Number(submitMatch[1]);
        const body = (await request.json().catch(() => ({}))) as {
          answers?: Record<string, string | null>;
          channel?: 'online_student' | 'optical_camera' | 'optical_upload';
        };
        if (!body.answers || typeof body.answers !== 'object') {
          return jsonResponse({ error: 'Answers object is required.' }, 400);
        }
        const safeChannel =
          body.channel && ['online_student', 'optical_camera', 'optical_upload'].includes(body.channel)
            ? body.channel
            : 'online_student';

        const result = await recordExamSubmission(env.DB, {
          examId,
          studentId: authUser.userId,
          submittedByUserId: authUser.userId,
          channel: safeChannel,
          answers: body.answers,
        });
        if (!result) return jsonResponse({ error: 'Exam not found or has no approved questions.' }, 404);
        return jsonResponse(result, 201);
      }

      if (path === '/student/submissions' && method === 'GET') {
        const submissions = await listStudentSubmissions(env.DB, authUser.userId);
        return jsonResponse({ submissions });
      }

      const subDetailMatch = path.match(/^\/student\/submissions\/(\d+)$/);
      if (subDetailMatch && method === 'GET') {
        const report = await getSubmissionDetailedReport(env.DB, Number(subDetailMatch[1]), authUser.userId);
        if (!report) return jsonResponse({ error: 'Submission report not found.' }, 404);
        return jsonResponse({ report });
      }
    }

    // Parent routes
    if (path.startsWith('/parent')) {
      if (authUser.role !== 'parent') {
        return jsonResponse({ error: 'Parent role is required for this endpoint.' }, 403);
      }

      let studentId = authUser.linkedStudentId;
      if (!studentId) {
        const firstStudent = await env.DB.prepare("SELECT id FROM users WHERE role = 'student' ORDER BY id ASC LIMIT 1").first<{
          id: number;
        }>();
        studentId = firstStudent?.id ?? null;
      }
      if (!studentId) {
        return jsonResponse({ error: 'No linked student profile found for this parent account.' }, 404);
      }

      if (path === '/parent/overview' && method === 'GET') {
        const student = await env.DB.prepare('SELECT id, full_name, email, student_number FROM users WHERE id = ?')
          .bind(studentId)
          .first();
        const exams = await listPublishedExams(env.DB);
        const submissions = await listStudentSubmissions(env.DB, studentId);
        return jsonResponse({ student, exams, submissions });
      }

      if (path === '/parent/optical-scan' && method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as {
          examId?: number;
          answers?: Record<string, string | null>;
          channel?: 'optical_camera' | 'optical_upload';
        };
        if (!body.examId || !body.answers || typeof body.answers !== 'object') {
          return jsonResponse({ error: 'examId and optical answers are required.' }, 400);
        }
        const safeChannel = body.channel === 'optical_camera' ? 'optical_camera' : 'optical_upload';
        const result = await recordExamSubmission(env.DB, {
          examId: Number(body.examId),
          studentId,
          submittedByUserId: authUser.userId,
          channel: safeChannel,
          answers: body.answers,
        });
        if (!result) return jsonResponse({ error: 'Exam not found or has no approved questions.' }, 404);
        return jsonResponse(result, 201);
      }

      const parentSubMatch = path.match(/^\/parent\/submissions\/(\d+)$/);
      if (parentSubMatch && method === 'GET') {
        const report = await getSubmissionDetailedReport(env.DB, Number(parentSubMatch[1]), studentId);
        if (!report) return jsonResponse({ error: 'Submission report not found.' }, 404);
        return jsonResponse({ report });
      }
    }

    return jsonResponse({ error: 'API route not found.' }, 404);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal server error.';
    return jsonResponse({ error: message }, 500);
  }
}
