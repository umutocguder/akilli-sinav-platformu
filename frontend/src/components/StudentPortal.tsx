// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import { useEffect, useState } from 'react';
import { Award, Clock, FileCheck2, PlayCircle, ScanLine } from 'lucide-react';
import { apiFetch } from '../api/client';
import type {
  ExamSummary,
  OptionKey,
  StudentExamQuestion,
  SubmissionDetailedReport,
  SubmissionSummaryItem,
} from '../types';
import { OpticalScannerModal } from './OpticalScannerModal';
import { ReportDetailView } from './ReportDetailView';

interface StudentPortalProps {
  token: string;
}

export function StudentPortal({ token }: StudentPortalProps) {
  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionSummaryItem[]>([]);
  const [activeExam, setActiveExam] = useState<{ exam: ExamSummary; questions: StudentExamQuestion[] } | null>(null);
  const [onlineAnswers, setOnlineAnswers] = useState<Record<string, OptionKey | null>>({});
  const [opticalExam, setOpticalExam] = useState<ExamSummary | null>(null);
  const [activeReport, setActiveReport] = useState<SubmissionDetailedReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadStudentData() {
    try {
      const [eRes, sRes] = await Promise.all([
        apiFetch<{ exams: ExamSummary[] }>('/student/exams', {}, token),
        apiFetch<{ submissions: SubmissionSummaryItem[] }>('/student/submissions', {}, token),
      ]);
      setExams(eRes.exams);
      setSubmissions(sRes.submissions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Öğrenci verileri yüklenemedi.');
    }
  }

  useEffect(() => {
    loadStudentData();
  }, [token]);

  async function startOnlineExam(examId: number) {
    setError(null);
    try {
      const res = await apiFetch<{ exam: ExamSummary; questions: StudentExamQuestion[] }>(
        `/student/exams/${examId}`,
        {},
        token
      );
      setActiveExam(res);
      setOnlineAnswers({});
      setActiveReport(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sınav başlatılamadı.');
    }
  }

  async function openReport(submissionId: number) {
    setError(null);
    try {
      const res = await apiFetch<{ report: SubmissionDetailedReport }>(
        `/student/submissions/${submissionId}`,
        {},
        token
      );
      setActiveReport(res.report);
      setActiveExam(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Karne detayları açılamadı.');
    }
  }

  async function submitExamAnswers(
    examId: number,
    answers: Record<string, OptionKey | null>,
    channel: 'online_student' | 'optical_camera' | 'optical_upload'
  ) {
    const res = await apiFetch<{ submissionId: number }>(
      `/student/exams/${examId}/submit`,
      {
        method: 'POST',
        body: JSON.stringify({ answers, channel }),
      },
      token
    );
    await loadStudentData();
    await openReport(res.submissionId);
  }

  if (activeReport) {
    return <ReportDetailView report={activeReport} onBack={() => setActiveReport(null)} />;
  }

  if (activeExam) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{activeExam.exam.title}</h2>
            <p className="text-xs text-slate-500">
              {activeExam.exam.subject} • {activeExam.questions.length} Soru • Süre: {activeExam.exam.duration_minutes} dk
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveExam(null)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Çık
            </button>
            <button
              type="button"
              onClick={() => submitExamAnswers(activeExam.exam.id, onlineAnswers, 'online_student')}
              className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-700"
            >
              Sınavı Bitir & Çözümleri Gör
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {activeExam.questions.map((q) => {
            const key = String(q.questionOrder);
            const selected = onlineAnswers[key] ?? null;
            return (
              <div key={q.questionId} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-2 flex items-center gap-2">
                  <span className="rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-bold text-white">
                    Soru {q.questionOrder}
                  </span>
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                    {q.topic}
                  </span>
                </div>
                <p className="mb-4 text-sm font-medium text-slate-900">{q.stem}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {(['A', 'B', 'C', 'D', 'E'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setOnlineAnswers((prev) => ({
                          ...prev,
                          [key]: prev[key] === opt ? null : opt,
                        }))
                      }
                      className={`rounded-xl border px-4 py-2.5 text-left text-xs transition ${
                        selected === opt
                          ? 'border-blue-600 bg-blue-50 font-bold text-blue-900'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span className="mr-2 font-bold">{opt})</span>
                      {q.options[opt]}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      <div>
        <h2 className="mb-3 text-lg font-bold text-slate-900">Aktif Deneme Sınavları</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {exams.map((exam) => (
            <div key={exam.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                    {exam.subject}
                  </span>
                  <h3 className="mt-2 text-base font-bold text-slate-900">{exam.title}</h3>
                  <p className="mt-1 flex items-center gap-3 text-xs text-slate-500">
                    <span>{exam.question_count} Soru</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" /> {exam.duration_minutes} dk
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => startOnlineExam(exam.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
                >
                  <PlayCircle className="h-4 w-4" />
                  Online Çöz
                </button>
                <button
                  type="button"
                  onClick={() => setOpticalExam(exam)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <ScanLine className="h-4 w-4" />
                  Optik Kağıdı Okut
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-bold text-slate-900">Sınav Karnelerim ve Eksik Analizlerim</h2>
        {submissions.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Henüz tamamladığınız bir sınav bulunmuyor. Yukarıdan bir sınava başlayabilir veya optik okutabilirsiniz.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {submissions.map((sub) => (
              <div key={sub.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900">{sub.examTitle}</h3>
                    <p className="text-xs text-slate-500">
                      {sub.correctCount} Doğru • {sub.wrongCount} Yanlış • {sub.blankCount} Boş
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-sm font-extrabold text-emerald-700">
                    <Award className="h-4 w-4" />
                    {sub.netScore} Net
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openReport(sub.id)}
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-800"
                >
                  <FileCheck2 className="h-4 w-4" />
                  Soru Soru Çözümleri ve Eksik Konuları Gör →
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {opticalExam && (
        <OpticalScannerModal
          exam={opticalExam}
          onClose={() => setOpticalExam(null)}
          onSubmitOptical={submitExamAnswers}
        />
      )}
    </div>
  );
}
