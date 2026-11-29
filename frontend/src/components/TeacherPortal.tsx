// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import { useEffect, useState } from 'react';
import {
  BookCheck,
  Check,
  ClipboardList,
  Edit3,
  FileUp,
  PlusCircle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import type { ExamSummary, OptionKey, QuestionItem } from '../types';

interface TeacherPortalProps {
  token: string;
}

export function TeacherPortal({ token }: TeacherPortalProps) {
  const [activeTab, setActiveTab] = useState<'generate' | 'review' | 'pool'>('generate');
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // PDF AI generation state
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [subject, setSubject] = useState('Matematik');
  const [gradeLevel, setGradeLevel] = useState('TYT / Lise');
  const [questionCount, setQuestionCount] = useState(3);
  const [sampleText, setSampleText] = useState('');

  // Question editing during review
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editStem, setEditStem] = useState('');
  const [editTopic, setEditTopic] = useState('');
  const [editSolution, setEditSolution] = useState('');
  const [editCorrect, setEditCorrect] = useState<OptionKey>('A');

  // Exam creation state
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<number[]>([]);
  const [examTitle, setExamTitle] = useState('');
  const [examSubject, setExamSubject] = useState('Matematik');
  const [examDuration, setExamDuration] = useState(30);

  async function loadTeacherData() {
    try {
      const [qRes, eRes] = await Promise.all([
        apiFetch<{ questions: QuestionItem[] }>('/teacher/questions', {}, token),
        apiFetch<{ exams: ExamSummary[] }>('/teacher/exams', {}, token),
      ]);
      setQuestions(qRes.questions);
      setExams(eRes.exams);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Veriler yüklenemedi.');
    }
  }

  useEffect(() => {
    loadTeacherData();
  }, [token]);

  const pendingQuestions = questions.filter((q) => q.status === 'pending_review');
  const approvedQuestions = questions.filter((q) => q.status === 'approved');

  async function handleGenerateFromPdf(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      const formData = new FormData();
      formData.append('subject', subject);
      formData.append('gradeLevel', gradeLevel);
      formData.append('count', String(questionCount));
      if (pdfFile) {
        formData.append('pdf', pdfFile);
      }
      if (sampleText.trim()) {
        formData.append('sampleText', sampleText.trim());
      }

      const res = await apiFetch<{ generatedCount: number; provider: string }>(
        '/teacher/pdf/generate-questions',
        { method: 'POST', body: formData },
        token
      );

      setNotice(
        `${res.generatedCount} adet yapay zeka taslak sorusu üretildi (${res.provider === 'gemini' ? 'Gemini AI' : 'Akıllı Metin Motoru'}). Öğretmen onay kuyruğuna eklendi — onaylanmadan öğrencilere sunulmaz.`
      );
      setPdfFile(null);
      await loadTeacherData();
      setActiveTab('review');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Soru üretimi başarısız oldu.');
    } finally {
      setLoading(false);
    }
  }

  function startEditing(q: QuestionItem) {
    setEditingId(q.id);
    setEditStem(q.stem);
    setEditTopic(q.topic);
    setEditSolution(q.solutionSteps);
    setEditCorrect(q.correctOption);
  }

  async function handleReview(questionId: number, action: 'approve' | 'reject') {
    setError(null);
    setNotice(null);
    try {
      const payload =
        editingId === questionId
          ? {
              action,
              stem: editStem,
              topic: editTopic,
              solutionSteps: editSolution,
              correctOption: editCorrect,
            }
          : { action };

      await apiFetch(
        `/teacher/questions/${questionId}/review`,
        { method: 'PATCH', body: JSON.stringify(payload) },
        token
      );
      setEditingId(null);
      setNotice(
        action === 'approve'
          ? 'Soru onaylandı ve aktif soru havuzuna alındı.'
          : 'Taslak soru reddedildi ve havuza alınmadı.'
      );
      await loadTeacherData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Onay işlemi başarısız.');
    }
  }

  function toggleQuestionForExam(id: number) {
    setSelectedQuestionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleCreateExam(e: React.FormEvent) {
    e.preventDefault();
    if (selectedQuestionIds.length === 0) {
      setError('Lütfen onaylı havuzdan en az 1 soru seçin.');
      return;
    }
    setError(null);
    setNotice(null);
    try {
      await apiFetch(
        '/teacher/exams',
        {
          method: 'POST',
          body: JSON.stringify({
            title: examTitle,
            subject: examSubject,
            durationMinutes: examDuration,
            questionIds: selectedQuestionIds,
          }),
        },
        token
      );
      setExamTitle('');
      setSelectedQuestionIds([]);
      setNotice('Yeni sınav başarıyla oluşturuldu ve öğrenci/veli portallarına yayınlandı.');
      await loadTeacherData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sınav oluşturulamadı.');
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Tabs */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <button
          type="button"
          onClick={() => setActiveTab('generate')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
            activeTab === 'generate' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <FileUp className="h-4 w-4" />
          PDF Yükle & AI Soru Üret
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('review')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
            activeTab === 'review' ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <BookCheck className="h-4 w-4" />
          Öğretmen Onay Kuyruğu
          <span className="rounded-full bg-white/25 px-2 py-0.5 text-xs">{pendingQuestions.length}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('pool')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
            activeTab === 'pool' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ClipboardList className="h-4 w-4" />
          Onaylı Havuz ({approvedQuestions.length}) & Sınav Oluştur
        </button>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      {/* Tab 1: PDF Upload & AI Generation */}
      {activeTab === 'generate' && (
        <form
          onSubmit={handleGenerateFromPdf}
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5"
        >
          <div>
            <h2 className="text-xl font-bold text-slate-900">Örnek PDF'ten Yapay Zeka ile Soru Üret</h2>
            <p className="mt-1 text-sm text-slate-500">
              Yüklenen PDF dokümanından AI taslak sorular ve adım adım çözümler üretilir. Üretilen hiçbir soru öğretmen onayı olmadan havuza düşmez.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Ders</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Seviye / Grup</label>
              <input
                type="text"
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Üretilecek Soru Sayısı</label>
              <input
                type="number"
                min={1}
                max={15}
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Örnek PDF Dosyası</label>
            <input
              type="file"
              accept=".pdf,application/pdf,text/plain"
              onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
              className="block w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-600 file:px-4 file:py-2 file:text-xs file:font-bold file:text-white hover:file:bg-blue-700"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Veya Hızlı Test İçin Örnek Metin / Kazanım Yapıştır (Opsiyonel)
            </label>
            <textarea
              rows={3}
              value={sampleText}
              onChange={(e) => setSampleText(e.target.value)}
              placeholder="Örn: İkinci dereceden denklemlerde diskriminant b^2 - 4ac > 0 ise iki farklı gerçek kök vardır..."
              className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {loading ? 'Yapay Zeka Soruları Hazırlıyor...' : 'Yapay Zeka ile Taslak Sorular Üret'}
          </button>
        </form>
      )}

      {/* Tab 2: Teacher Approval Queue */}
      {activeTab === 'review' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <strong>Öğretmen Onay Kapısı:</strong> Aşağıdaki sorular yapay zeka tarafından taslak olarak üretilmiştir. Onayladığınız sorular doğrudan havuza aktarılır; reddettikleriniz öğrencilere asla gösterilmez.
          </div>

          {pendingQuestions.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Onay bekleyen taslak soru bulunmuyor. PDF yükleyerek yeni sorular üretebilirsiniz.
            </div>
          ) : (
            pendingQuestions.map((q) => {
              const isEditing = editingId === q.id;
              return (
                <div key={q.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">
                        Onay Bekliyor #{q.id}
                      </span>
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                        {q.subject} • {q.topic}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => (isEditing ? setEditingId(null) : startEditing(q))}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      {isEditing ? 'Düzenlemeyi İptal Et' : 'Düzenle'}
                    </button>
                  </div>

                  {isEditing ? (
                    <div className="space-y-3 rounded-xl bg-slate-50 p-4">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">Konu</label>
                        <input
                          type="text"
                          value={editTopic}
                          onChange={(e) => setEditTopic(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">Soru Metni</label>
                        <textarea
                          rows={3}
                          value={editStem}
                          onChange={(e) => setEditStem(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">Doğru Şık</label>
                        <select
                          value={editCorrect}
                          onChange={(e) => setEditCorrect(e.target.value as OptionKey)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          {(['A', 'B', 'C', 'D', 'E'] as const).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">Adım Adım Çözüm</label>
                        <textarea
                          rows={3}
                          value={editSolution}
                          onChange={(e) => setEditSolution(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm"
                        />
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm font-semibold text-slate-900">{q.stem}</p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {(['A', 'B', 'C', 'D', 'E'] as const).map((opt) => (
                          <div
                            key={opt}
                            className={`rounded-xl border px-3 py-2 text-xs ${
                              opt === q.correctOption
                                ? 'border-emerald-300 bg-emerald-50 font-bold text-emerald-900'
                                : 'border-slate-200 bg-slate-50 text-slate-700'
                            }`}
                          >
                            {opt}) {q.options[opt]}
                          </div>
                        ))}
                      </div>
                      <div className="whitespace-pre-line rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-xs text-slate-700">
                        <strong>Çözüm Taslağı:</strong>
                        {'\n'}
                        {q.solutionSteps}
                      </div>
                    </>
                  )}

                  <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => handleReview(q.id, 'reject')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-4 w-4" />
                      Reddet
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReview(q.id, 'approve')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <Check className="h-4 w-4" />
                      Onayla ve Havuza Al
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab 3: Approved Pool & Exam Builder */}
      {activeTab === 'pool' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            <h3 className="text-lg font-bold text-slate-900">Onaylı Soru Havuzu (Sınava Eklemek İçin Seçin)</h3>
            {approvedQuestions.map((q) => {
              const checked = selectedQuestionIds.includes(q.id);
              return (
                <label
                  key={q.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
                    checked ? 'border-emerald-500 bg-emerald-50/60' : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleQuestionForExam(q.id)}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600"
                  />
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-slate-900">#{q.id}</span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">{q.subject}</span>
                      <span className="rounded bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">{q.topic}</span>
                      <span className="rounded bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">
                        Doğru: {q.correctOption}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-800">{q.stem}</p>
                  </div>
                </label>
              );
            })}
          </div>

          <div className="space-y-5">
            <form onSubmit={handleCreateExam} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <h3 className="text-lg font-bold text-slate-900">Yeni Sınav Oluştur</h3>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Sınav Başlığı</label>
                <input
                  type="text"
                  value={examTitle}
                  onChange={(e) => setExamTitle(e.target.value)}
                  placeholder="Örn: Haftalık Tarama Sınavı - 2"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Ders</label>
                  <input
                    type="text"
                    value={examSubject}
                    onChange={(e) => setExamSubject(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Süre (dk)</label>
                  <input
                    type="number"
                    min={5}
                    max={180}
                    value={examDuration}
                    onChange={(e) => setExamDuration(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
                Seçilen Onaylı Soru: <strong className="text-slate-900">{selectedQuestionIds.length}</strong>
              </div>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
              >
                <PlusCircle className="h-4 w-4" />
                Sınavı Yayınla
              </button>
            </form>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h4 className="mb-3 text-sm font-bold text-slate-900">Yayındaki Sınavlar ({exams.length})</h4>
              <div className="space-y-2">
                {exams.map((exam) => (
                  <div key={exam.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                    <p className="font-bold text-slate-900">{exam.title}</p>
                    <p className="mt-0.5 text-slate-500">
                      {exam.subject} • {exam.question_count} Soru • {exam.duration_minutes} dk
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
