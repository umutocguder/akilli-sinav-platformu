// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

export type UserRole = 'admin' | 'student' | 'parent';
export type OptionKey = 'A' | 'B' | 'C' | 'D' | 'E';

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  role: UserRole;
  studentNumber?: string | null;
  linkedStudentId?: number | null;
}

export interface ExamSummary {
  id: number;
  title: string;
  subject: string;
  grade_level?: string;
  description?: string | null;
  price_try: number;
  duration_minutes: number;
  wrong_penalty_ratio: number;
  question_count: number;
  created_at: string;
}

export interface ExamOrderItem {
  id: number;
  order_code: string;
  exam_id: number;
  exam_title: string;
  buyer_name: string;
  buyer_email: string;
  buyer_phone: string;
  payment_channel: 'web_card' | 'whatsapp';
  amount_try: number;
  status: 'paid' | 'pending_whatsapp';
  created_at: string;
}

export interface ContactMessageItem {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  created_at: string;
}

export interface StudentExamQuestion {
  questionId: number;
  questionOrder: number;
  subject: string;
  topic: string;
  difficulty: string;
  stem: string;
  options: Record<OptionKey, string>;
}

export interface TopicBreakdownItem {
  topic: string;
  total: number;
  correct: number;
  wrong: number;
  blank: number;
  masteryPercent: number;
  needsReview: boolean;
}

export interface GradedQuestionDetail {
  questionId: number;
  questionOrder: number;
  topic: string;
  stem: string;
  options: Record<OptionKey, string>;
  selectedOption: OptionKey | null;
  correctOption: OptionKey;
  outcome: 'correct' | 'wrong' | 'blank';
  solutionSteps: string;
}

export interface SubmissionSummaryItem {
  id: number;
  examId: number;
  examTitle: string;
  subject: string;
  submissionChannel: 'online_student' | 'optical_camera' | 'optical_upload';
  correctCount: number;
  wrongCount: number;
  blankCount: number;
  netScore: number;
  percentageScore: number;
  topicBreakdown: TopicBreakdownItem[];
  createdAt: string;
}

export interface SubmissionDetailedReport {
  id: number;
  examId: number;
  examTitle: string;
  subject: string;
  submissionChannel: 'online_student' | 'optical_camera' | 'optical_upload';
  createdAt: string;
  correctCount: number;
  wrongCount: number;
  blankCount: number;
  netScore: number;
  percentageScore: number;
  topicBreakdown: TopicBreakdownItem[];
  weakTopics: string[];
  questionDetails: GradedQuestionDetail[];
}
