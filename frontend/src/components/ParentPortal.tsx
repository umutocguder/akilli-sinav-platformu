// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import { useEffect, useState } from 'react';
import { Award, Camera, FileCheck2, GraduationCap, ScanLine } from 'lucide-react';
import { apiFetch } from '../api/client';
import type { ExamSummary, OptionKey, SubmissionDetailedReport, SubmissionSummaryItem } from '../types';
import { OpticalScannerModal } from './OpticalScannerModal';
import { ReportDetailView } from './ReportDetailView';

interface ParentPortalProps {
  token: string;
}

interface ParentOverviewResponse {
  student: { id: number; full_name: string; email: string; student_number: string | null };
  exams: ExamSummary[];
  submissions: SubmissionSummaryItem[];
}

export function ParentPortal({ token }: ParentPortalProps) {
  const [overview, setOverview] = useState<ParentOverviewResponse | null>(null);
  const [opticalExam, setOpticalExam] = useState<ExamSummary | null>(null);
  const [activeReport, setActiveReport] = useState<SubmissionDetailedReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadOverview() {
    try {
      const res = await apiFetch<ParentOverviewResponse>('/parent/overview', {}, token);
      setOverview(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Veli bilgileri yüklenemedi.');
    }
  }

  useEffect(() => {
    loadOverview();
  }, [token]);

  async function openReport(submissionId: number) {
    setError(null);
    try {
      const res = await apiFetch<{ report: SubmissionDetailedReport }>(
        `/parent/submissions/${submissionId}`,
        {},
        token
      );
      setActiveReport(res.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Karne detayları açılamadı.');
    }
  }

  async function handleParentOpticalSubmit(
    examId: number,
    answers: Record<string, OptionKey | null>,
    channel: 'optical_camera' | 'optical_upload'
  ) {
    const res = await apiFetch<{ submissionId: number }>(
      '/parent/optical-scan',
      {
        method: 'POST',
        body: JSON.stringify({ examId, answers, channel }),
      },
      token
    );
    await loadOverview();
    await openReport(res.submissionId);
  }

  if (activeReport) {
    return <ReportDetailView report={activeReport} onBack={() => setActiveReport(null)} />;
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      {overview && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-gradient-to-r from-slate-900 to-blue-900 p-6 text-white shadow-md">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
              <GraduationCap className="h-6 w-6 text-sky-300" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-300">Takip Edilen Öğrenci</p>
              <h2 className="text-xl font-bold">{overview.student.full_name}</h2>
              <p className="text-xs text-slate-300">
                Öğrenci No: {overview.student.student_number || '—'} • {overview.student.email}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-white/10 px-4 py-2 text-right">
            <p className="text-xs text-slate-300">Tamamlanan Sınav</p>
            <p className="text-2xl font-extrabold">{overview.submissions.length}</p>
          </div>
        </div>
      )}

      {/* Parent Optical Scanner Section */}
      <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
            <Camera className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">Veli Optik Okuyucu Alanı</h3>
            <p className="text-xs text-slate-600">
              Öğrencinizin optik cevap kağıdını telefon/bilgisayar kamerasıyla okutun veya fotoğrafını yükleyin; puanını, eksik konularını ve her sorunun çözümünü anında görün.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {overview?.exams.map((exam) => (
            <div
              key={exam.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-white p-4 shadow-sm"
            >
              <div>
                <p className="text-sm font-bold text-slate-900">{exam.title}</p>
                <p className="text-xs text-slate-500">
                  {exam.subject} • {exam.question_count} Soru
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpticalExam(exam)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700"
              >
                <ScanLine className="h-4 w-4" />
                Kamerayla Okut
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Past Reports */}
      <div>
        <h3 className="mb-3 text-lg font-bold text-slate-900">Öğrenci Sınav Karneleri ve Eksik Konu Raporları</h3>
        {!overview || overview.submissions.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Henüz okutulmuş bir sınav sonucu bulunmuyor. Yukarıdaki alandan kamerayla optik form okutabilirsiniz.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {overview.submissions.map((sub) => {
              const weakCount = sub.topicBreakdown.filter((t) => t.needsReview).length;
              return (
                <div key={sub.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-bold text-slate-900">{sub.examTitle}</h4>
                      <p className="mt-1 text-xs text-slate-500">
                        {sub.correctCount} Doğru • {sub.wrongCount} Yanlış • {sub.blankCount} Boş
                      </p>
                      <p className="mt-1 text-xs font-semibold text-amber-700">
                        {weakCount > 0 ? `${weakCount} konuda eksik tespit edildi` : 'Tüm konularda tam başarı'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 rounded-xl bg-blue-50 px-3 py-1.5 text-sm font-extrabold text-blue-700">
                      <Award className="h-4 w-4" />
                      %{sub.percentageScore}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openReport(sub.id)}
                    className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-800"
                  >
                    <FileCheck2 className="h-4 w-4" />
                    Tek Tek Soruları, Eksikleri ve Çözümleri İncele →
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {opticalExam && (
        <OpticalScannerModal
          exam={opticalExam}
          onClose={() => setOpticalExam(null)}
          onSubmitOptical={handleParentOpticalSubmit}
        />
      )}
    </div>
  );
}
