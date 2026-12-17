// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import { useEffect, useState } from 'react';
import { CheckCircle2, ClipboardList, FileUp, Mail, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { apiFetch } from '../api/client';
import type { ContactMessageItem, ExamOrderItem, ExamSummary, OptionKey } from '../types';

interface AdminPortalProps {
  token: string;
}

interface QuestionDraft {
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  stem: string;
  options: Record<OptionKey, string>;
  correctOption: OptionKey;
  solutionSteps: string;
}

const EMPTY_QUESTION = (): QuestionDraft => ({
  topic: '',
  difficulty: 'medium',
  stem: '',
  options: { A: '', B: '', C: '', D: '', E: '' },
  correctOption: 'A',
  solutionSteps: '',
});

export function AdminPortal({ token }: AdminPortalProps) {
  const [activeTab, setActiveTab] = useState<'exams' | 'upload' | 'orders' | 'messages'>('exams');
  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [orders, setOrders] = useState<ExamOrderItem[]>([]);
  const [messages, setMessages] = useState<ContactMessageItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Complete exam upload state
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('Matematik');
  const [gradeLevel, setGradeLevel] = useState('8. Sınıf (LGS)');
  const [priceTry, setPriceTry] = useState(149);
  const [durationMinutes, setDurationMinutes] = useState(40);
  const [description, setDescription] = useState('');
  const [questions, setQuestions] = useState<QuestionDraft[]>([EMPTY_QUESTION()]);
  const [bulkJson, setBulkJson] = useState('');
  const [showBulkJson, setShowBulkJson] = useState(false);

  async function loadAdminData() {
    try {
      const [eRes, oRes, mRes] = await Promise.all([
        apiFetch<{ exams: ExamSummary[] }>('/admin/exams', {}, token),
        apiFetch<{ orders: ExamOrderItem[] }>('/admin/orders', {}, token),
        apiFetch<{ messages: ContactMessageItem[] }>('/admin/messages', {}, token),
      ]);
      setExams(eRes.exams);
      setOrders(oRes.orders);
      setMessages(mRes.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Veriler yüklenemedi.');
    }
  }

  useEffect(() => {
    loadAdminData();
  }, [token]);

  function updateQuestion(index: number, patch: Partial<QuestionDraft>) {
    setQuestions((prev) => prev.map((q, i) => (i === index ? { ...q, ...patch } : q)));
  }

  function updateQuestionOption(index: number, opt: OptionKey, value: string) {
    setQuestions((prev) =>
      prev.map((q, i) => (i === index ? { ...q, options: { ...q.options, [opt]: value } } : q))
    );
  }

  function handleApplyBulkJson() {
    setError(null);
    try {
      const parsed = JSON.parse(bulkJson) as QuestionDraft[];
      if (!Array.isArray(parsed) || parsed.length === 0) {
        setError('JSON bir soru dizisi olmalıdır.');
        return;
      }
      setQuestions(
        parsed.map((q) => ({
          topic: String(q.topic || 'Genel'),
          difficulty: q.difficulty && ['easy', 'medium', 'hard'].includes(q.difficulty) ? q.difficulty : 'medium',
          stem: String(q.stem || ''),
          options: {
            A: String(q.options?.A || ''),
            B: String(q.options?.B || ''),
            C: String(q.options?.C || ''),
            D: String(q.options?.D || ''),
            E: String(q.options?.E || ''),
          },
          correctOption: q.correctOption || 'A',
          solutionSteps: String(q.solutionSteps || ''),
        }))
      );
      setShowBulkJson(false);
      setNotice(`${parsed.length} soru toplu JSON üzerinden forma yüklendi.`);
    } catch {
      setError('Geçerli bir JSON formatı girin.');
    }
  }

  async function handleUploadExam(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ exam: { title: string; questionCount: number } }>(
        '/admin/exams',
        {
          method: 'POST',
          body: JSON.stringify({
            title,
            subject,
            gradeLevel,
            description,
            priceTry,
            durationMinutes,
            wrongPenaltyRatio: 0.25,
            questions,
          }),
        },
        token
      );
      setNotice(`"${res.exam.title}" denemesi ${res.exam.questionCount} onaylı soru ile yayına alındı.`);
      setTitle('');
      setDescription('');
      setQuestions([EMPTY_QUESTION()]);
      await loadAdminData();
      setActiveTab('exams');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Deneme yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteExam(examId: number) {
    setError(null);
    try {
      await apiFetch(`/admin/exams/${examId}`, { method: 'DELETE' }, token);
      setNotice(`Deneme #${examId} silindi.`);
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Deneme silinemedi.');
    }
  }

  async function handleApproveOrder(orderId: number) {
    setError(null);
    try {
      await apiFetch(
        `/admin/orders/${orderId}`,
        { method: 'PATCH', body: JSON.stringify({ status: 'paid' }) },
        token
      );
      setNotice(`Sipariş #${orderId} ödendi olarak onaylandı.`);
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sipariş güncellenemedi.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('exams')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold transition ${
            activeTab === 'exams' ? 'bg-black text-white' : 'border border-black/20 bg-white text-black hover:bg-neutral-100'
          }`}
        >
          <ClipboardList className="h-4 w-4" />
          Yayındaki Denemeler ({exams.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('upload')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold transition ${
            activeTab === 'upload' ? 'bg-[#fe7141] text-black' : 'border border-black/20 bg-white text-black hover:bg-neutral-100'
          }`}
        >
          <FileUp className="h-4 w-4" />
          Yeni Deneme Sınavı Yükle
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold transition ${
            activeTab === 'orders' ? 'bg-black text-white' : 'border border-black/20 bg-white text-black hover:bg-neutral-100'
          }`}
        >
          <ShoppingBag className="h-4 w-4" />
          Satın Alma Siparişleri ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('messages')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold transition ${
            activeTab === 'messages' ? 'bg-black text-white' : 'border border-black/20 bg-white text-black hover:bg-neutral-100'
          }`}
        >
          <Mail className="h-4 w-4" />
          İletişim Mesajları ({messages.length})
        </button>
      </div>

      {notice && <div className="bg-[#d1ddd3] px-4 py-3 text-sm font-bold text-black">{notice}</div>}
      {error && <div className="border border-red-600 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">{error}</div>}

      {activeTab === 'exams' && (
        <div className="grid gap-4 md:grid-cols-2">
          {exams.map((exam) => (
            <div key={exam.id} className="flex flex-col justify-between border border-black/20 bg-white p-5">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs font-bold uppercase text-neutral-500">
                  <span>
                    {exam.grade_level || 'Genel'} • {exam.subject}
                  </span>
                  <span className="bg-[#f0ff1c] px-2 py-0.5 text-black">
                    {exam.price_try > 0 ? `${exam.price_try} ₺` : 'Ücretsiz'}
                  </span>
                </div>
                <h3 className="mt-2 text-lg font-extrabold text-black">{exam.title}</h3>
                {exam.description && <p className="mt-1 text-sm text-neutral-600">{exam.description}</p>}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-black/10 pt-3 text-xs font-bold">
                <span>
                  {exam.question_count} Soru • {exam.duration_minutes} dk
                </span>
                <button
                  type="button"
                  onClick={() => handleDeleteExam(exam.id)}
                  className="inline-flex items-center gap-1 text-red-600 hover:underline"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Denemeyi Sil
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'upload' && (
        <form onSubmit={handleUploadExam} className="space-y-6 border border-black/20 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-black">Sınav Sınav Deneme Yükle</h2>
              <p className="text-sm text-neutral-600">
                Denemenin bilgilerini ve onaylı sorularını tek seferde yükleyip Türkiye geneli satışa/katılıma açın.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowBulkJson((prev) => !prev)}
              className="border border-black px-3 py-2 text-xs font-bold text-black hover:bg-neutral-100"
            >
              {showBulkJson ? 'JSON Alanını Gizle' : 'Toplu JSON ile Yükle'}
            </button>
          </div>

          {showBulkJson && (
            <div className="space-y-3 bg-[#f6f6f6] p-4">
              <p className="text-xs font-bold text-neutral-700">
                Soru dizisini JSON olarak yapıştırın (`topic`, `difficulty`, `stem`, `options: &#123;A..E&#125;`, `correctOption`, `solutionSteps`):
              </p>
              <textarea
                rows={5}
                value={bulkJson}
                onChange={(e) => setBulkJson(e.target.value)}
                placeholder='[{"topic":"Kesirler","difficulty":"easy","stem":"...","options":{"A":"...","B":"...","C":"...","D":"...","E":"..."},"correctOption":"C","solutionSteps":"1. Adım: ..."}]'
                className="w-full border border-black/30 bg-white p-3 text-xs font-mono"
              />
              <button
                type="button"
                onClick={handleApplyBulkJson}
                className="bg-black px-4 py-2 text-xs font-bold text-white"
              >
                JSON Sorularını Forma Aktar
              </button>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <label className="mb-1 block text-xs font-bold uppercase">Deneme Başlığı</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Örn: Türkiye Geneli TYT Denemesi - 3"
                className="w-full border border-black/30 px-3 py-2.5 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase">Ders / Alan</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full border border-black/30 px-3 py-2.5 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase">Sınıf / Grup</label>
              <input
                type="text"
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value)}
                className="w-full border border-black/30 px-3 py-2.5 text-sm"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase">Fiyat (₺)</label>
                <input
                  type="number"
                  min={0}
                  value={priceTry}
                  onChange={(e) => setPriceTry(Number(e.target.value))}
                  className="w-full border border-black/30 px-2.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase">Süre (dk)</label>
                <input
                  type="number"
                  min={5}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full border border-black/30 px-2.5 py-2.5 text-sm"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase">Deneme Açıklaması</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Öğretmen onaylı sorular, adım adım video/yazılı çözümler ve Türkiye geneli analiz."
              className="w-full border border-black/30 px-3 py-2.5 text-sm"
            />
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-black">Deneme Soruları ({questions.length})</h3>
              <button
                type="button"
                onClick={() => setQuestions((prev) => [...prev, EMPTY_QUESTION()])}
                className="inline-flex items-center gap-1 bg-black px-3 py-2 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Soru Satırı Ekle
              </button>
            </div>

            {questions.map((q, idx) => (
              <div key={idx} className="space-y-3 border border-black/20 bg-[#f6f6f6] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase">Soru #{idx + 1}</span>
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-xs font-bold text-red-600 hover:underline"
                    >
                      Kaldır
                    </button>
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    value={q.topic}
                    onChange={(e) => updateQuestion(idx, { topic: e.target.value })}
                    placeholder="Konu (Örn: Üslü Sayılar)"
                    className="border border-black/30 bg-white px-3 py-2 text-sm"
                    required
                  />
                  <select
                    value={q.difficulty}
                    onChange={(e) => updateQuestion(idx, { difficulty: e.target.value as 'easy' | 'medium' | 'hard' })}
                    className="border border-black/30 bg-white px-3 py-2 text-sm"
                  >
                    <option value="easy">Kolay</option>
                    <option value="medium">Orta</option>
                    <option value="hard">Zor</option>
                  </select>
                  <select
                    value={q.correctOption}
                    onChange={(e) => updateQuestion(idx, { correctOption: e.target.value as OptionKey })}
                    className="border border-black/30 bg-white px-3 py-2 text-sm font-bold"
                  >
                    {(['A', 'B', 'C', 'D', 'E'] as const).map((opt) => (
                      <option key={opt} value={opt}>
                        Doğru Cevap: {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={q.stem}
                  onChange={(e) => updateQuestion(idx, { stem: e.target.value })}
                  placeholder="Soru metni..."
                  className="w-full border border-black/30 bg-white p-2.5 text-sm"
                  required
                />
                <div className="grid gap-2 sm:grid-cols-5">
                  {(['A', 'B', 'C', 'D', 'E'] as const).map((opt) => (
                    <input
                      key={opt}
                      type="text"
                      value={q.options[opt]}
                      onChange={(e) => updateQuestionOption(idx, opt, e.target.value)}
                      placeholder={`Şık ${opt}`}
                      className="border border-black/30 bg-white px-2.5 py-1.5 text-xs"
                      required
                    />
                  ))}
                </div>
                <textarea
                  rows={2}
                  value={q.solutionSteps}
                  onChange={(e) => updateQuestion(idx, { solutionSteps: e.target.value })}
                  placeholder="Adım adım çözüm..."
                  className="w-full border border-black/30 bg-white p-2.5 text-xs"
                />
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 bg-[#fe7141] px-6 py-3 text-sm font-extrabold text-black transition hover:brightness-95 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            {loading ? 'Yayınlanıyor...' : 'Deneme Sınavını Yayınla'}
          </button>
        </form>
      )}

      {activeTab === 'orders' && (
        <div className="space-y-3 border border-black/20 bg-white p-5">
          <h3 className="text-lg font-extrabold text-black">Deneme Satın Alma Siparişleri</h3>
          {orders.length === 0 ? (
            <p className="text-sm text-neutral-500">Henüz deneme siparişi bulunmuyor.</p>
          ) : (
            <div className="space-y-2">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-3 border border-black/15 bg-[#f6f6f6] p-3 text-xs"
                >
                  <div>
                    <p className="font-extrabold text-black">
                      {order.order_code} • {order.exam_title} ({order.amount_try} ₺)
                    </p>
                    <p className="text-neutral-600">
                      {order.buyer_name} • {order.buyer_email} • {order.buyer_phone} •{' '}
                      {order.payment_channel === 'web_card' ? 'Web Ödeme' : 'WhatsApp'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-1 font-bold ${
                        order.status === 'paid' ? 'bg-[#d1ddd3] text-black' : 'bg-[#f0ff1c] text-black'
                      }`}
                    >
                      {order.status === 'paid' ? 'Ödendi / Aktif' : 'WhatsApp Onayı Bekliyor'}
                    </span>
                    {order.status !== 'paid' && (
                      <button
                        type="button"
                        onClick={() => handleApproveOrder(order.id)}
                        className="bg-black px-3 py-1 font-bold text-white hover:bg-neutral-800"
                      >
                        Onayla
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'messages' && (
        <div className="space-y-3 border border-black/20 bg-white p-5">
          <h3 className="text-lg font-extrabold text-black">Bize Ulaşın Formundan Gelen Mesajlar</h3>
          {messages.length === 0 ? (
            <p className="text-sm text-neutral-500">Henüz iletişim mesajı bulunmuyor.</p>
          ) : (
            <div className="space-y-2">
              {messages.map((m) => (
                <div key={m.id} className="border border-black/15 bg-[#f6f6f6] p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-extrabold text-black">
                      {m.full_name} — {m.subject}
                    </p>
                    <span className="text-neutral-500">
                      {m.email} {m.phone ? `• ${m.phone}` : ''}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-neutral-800">{m.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
