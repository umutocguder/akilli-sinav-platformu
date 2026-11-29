// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import type { OptionKey } from './aiQuestionGenerator.ts';

export interface ExamQuestionRow {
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

export interface GradingSummary {
  correctCount: number;
  wrongCount: number;
  blankCount: number;
  netScore: number;
  percentageScore: number;
  topicBreakdown: TopicBreakdownItem[];
  weakTopics: string[];
  questionDetails: GradedQuestionDetail[];
}

const VALID_OPTIONS = new Set<string>(['A', 'B', 'C', 'D', 'E']);

export function normalizeAnswerMap(rawAnswers: Record<string, string | null | undefined>): Record<string, OptionKey | null> {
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

export function gradeExamSubmission(
  questions: ExamQuestionRow[],
  rawAnswers: Record<string, string | null | undefined>,
  wrongPenaltyRatio = 0.25
): GradingSummary {
  const normalizedAnswers = normalizeAnswerMap(rawAnswers);
  let correctCount = 0;
  let wrongCount = 0;
  let blankCount = 0;

  const topicMap = new Map<string, { total: number; correct: number; wrong: number; blank: number }>();
  const questionDetails: GradedQuestionDetail[] = [];

  for (const q of questions) {
    const orderKey = String(q.question_order);
    const idKey = String(q.question_id);
    const selected = normalizedAnswers[orderKey] ?? normalizedAnswers[idKey] ?? null;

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

  const topicBreakdown: TopicBreakdownItem[] = [];
  const weakTopics: string[] = [];

  for (const [topic, stats] of topicMap.entries()) {
    const masteryPercent = Number(((stats.correct / stats.total) * 100).toFixed(1));
    const needsReview = stats.wrong > 0 || stats.blank > 0;
    if (needsReview) {
      weakTopics.push(topic);
    }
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
