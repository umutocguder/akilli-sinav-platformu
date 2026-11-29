// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, CircleMinus, Lightbulb, XCircle } from 'lucide-react';
import type { SubmissionDetailedReport } from '../types';

interface ReportDetailViewProps {
  report: SubmissionDetailedReport;
  onBack?: () => void;
}

export function ReportDetailView({ report, onBack }: ReportDetailViewProps) {
  const [openSolutions, setOpenSolutions] = useState<Record<number, boolean>>({});

  function toggleSolution(questionId: number) {
    setOpenSolutions((prev) => ({ ...prev, [questionId]: !prev[questionId] }));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            {report.subject} •{' '}
            {report.submissionChannel === 'online_student'
              ? 'Online Sınav'
              : report.submissionChannel === 'optical_camera'
              ? 'Kamera ile Optik Okuma'
              : 'Optik Form Yükleme'}
          </span>
          <h2 className="mt-2 text-2xl font-bold text-slate-900">{report.examTitle} — Detaylı Karne</h2>
        </div>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Listeye Dön
          </button>
        )}
      </div>

      {/* Score Summary Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Başarı Puanı</p>
          <p className="mt-1 text-2xl font-extrabold text-blue-600">%{report.percentageScore}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Toplam Net</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{report.netScore}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-xs font-medium text-emerald-700">Doğru</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700">{report.correctCount}</p>
        </div>
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
          <p className="text-xs font-medium text-red-700">Yanlış</p>
          <p className="mt-1 text-2xl font-extrabold text-red-700">{report.wrongCount}</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-xs font-medium text-amber-700">Boş</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-700">{report.blankCount}</p>
        </div>
      </div>

      {/* Weak Topics / Eksik Analizi */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-bold text-slate-900">Konu Bazlı Eksik Analizi</h3>
          {report.weakTopics.length > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
              <AlertTriangle className="h-3.5 w-3.5" />
              {report.weakTopics.length} Konuda Tekrar Gerekiyor
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Tüm Konular Tam!
            </span>
          )}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {report.topicBreakdown.map((item) => (
            <div key={item.topic} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800">{item.topic}</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    item.needsReview ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  %{item.masteryPercent} Başarı
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full ${item.needsReview ? 'bg-amber-500' : 'bg-emerald-500'}`}
                  style={{ width: `${item.masteryPercent}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {item.correct} Doğru • {item.wrong} Yanlış • {item.blank} Boş
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Question-by-question solutions */}
      <div className="space-y-4">
        <h3 className="text-lg font-bold text-slate-900">Soru Soru İnceleme ve Adım Adım Çözümler</h3>
        {report.questionDetails.map((q) => {
          const isOpen = openSolutions[q.questionId] ?? q.outcome !== 'correct';
          return (
            <div key={q.questionId} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white">
                      Soru {q.questionOrder}
                    </span>
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {q.topic}
                    </span>
                    {q.outcome === 'correct' && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Doğru
                      </span>
                    )}
                    {q.outcome === 'wrong' && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-red-100 px-2.5 py-1 text-xs font-bold text-red-700">
                        <XCircle className="h-3.5 w-3.5" /> Yanlış
                      </span>
                    )}
                    {q.outcome === 'blank' && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-700">
                        <CircleMinus className="h-3.5 w-3.5" /> Boş
                      </span>
                    )}
                  </div>
                  <p className="pt-1 text-sm font-medium text-slate-800">{q.stem}</p>
                </div>

                <div className="text-right text-xs">
                  <p className="text-slate-500">
                    İşaretlenen: <strong className="text-slate-900">{q.selectedOption ?? 'Boş'}</strong>
                  </p>
                  <p className="text-emerald-700">
                    Doğru Cevap: <strong>{q.correctOption}</strong>
                  </p>
                </div>
              </div>

              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {(['A', 'B', 'C', 'D', 'E'] as const).map((opt) => {
                  const isCorrect = opt === q.correctOption;
                  const isSelectedWrong = opt === q.selectedOption && !isCorrect;
                  return (
                    <div
                      key={opt}
                      className={`rounded-xl border px-3 py-2 text-xs ${
                        isCorrect
                          ? 'border-emerald-300 bg-emerald-50 font-semibold text-emerald-900'
                          : isSelectedWrong
                          ? 'border-red-300 bg-red-50 font-semibold text-red-900'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span className="mr-1.5 font-bold">{opt})</span>
                      {q.options[opt]}
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => toggleSolution(q.questionId)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-800"
                >
                  <Lightbulb className="h-4 w-4" />
                  {isOpen ? 'Adım Adım Çözümü Gizle' : 'Adım Adım Çözümü Göster'}
                  {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {isOpen && (
                  <div className="mt-2 whitespace-pre-line rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-xs leading-relaxed text-slate-800">
                    {q.solutionSteps}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
