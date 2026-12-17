// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import { useState } from 'react';
import { CheckCircle2, CreditCard, MessageCircle, X } from 'lucide-react';
import { apiFetch } from '../api/client';
import type { ExamSummary } from '../types';

interface PurchaseModalProps {
  exam: ExamSummary;
  onClose: () => void;
}

const WHATSAPP_NUMBER = '905000000000';

export function PurchaseModal({ exam, onClose }: PurchaseModalProps) {
  const [buyerName, setBuyerName] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<{
    orderCode: string;
    paymentChannel: 'web_card' | 'whatsapp';
    status: string;
  } | null>(null);

  async function submitOrder(channel: 'web_card' | 'whatsapp') {
    if (!buyerName.trim() || !buyerEmail.trim() || !buyerPhone.trim()) {
      setError('Lütfen ad soyad, e-posta ve telefon bilgilerinizi eksiksiz girin.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch<{
        order: { orderCode: string; paymentChannel: 'web_card' | 'whatsapp'; status: string };
      }>('/public/orders', {
        method: 'POST',
        body: JSON.stringify({
          examId: exam.id,
          buyerName: buyerName.trim(),
          buyerEmail: buyerEmail.trim(),
          buyerPhone: buyerPhone.trim(),
          paymentChannel: channel,
        }),
      });

      setCompletedOrder(res.order);

      if (channel === 'whatsapp') {
        const message = encodeURIComponent(
          `Merhaba, AkıllıSınav üzerinden deneme satın almak istiyorum.\n` +
            `Sipariş Kodu: ${res.order.orderCode}\n` +
            `Deneme: ${exam.title} (${exam.grade_level || ''})\n` +
            `Tutar: ${exam.price_try} TL\n` +
            `Ad Soyad: ${buyerName.trim()}\n` +
            `E-posta: ${buyerEmail.trim()}`
        );
        window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${message}`, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sipariş oluşturulamadı.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-lg border-2 border-black bg-white p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-black/15 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
              {exam.grade_level || 'Türkiye Geneli'} • {exam.subject}
            </p>
            <h3 className="mt-1 text-xl font-extrabold text-black">{exam.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="border border-black/20 p-1.5 text-black transition hover:bg-neutral-100"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="my-4 flex items-center justify-between bg-[#f6f6f6] px-4 py-3">
          <span className="text-sm font-medium text-neutral-700">
            {exam.question_count} Öğretmen Onaylı Soru • {exam.duration_minutes} dk
          </span>
          <span className="text-2xl font-extrabold text-black">
            {exam.price_try > 0 ? `${exam.price_try} ₺` : 'Ücretsiz'}
          </span>
        </div>

        {completedOrder ? (
          <div className="space-y-4 bg-[#d1ddd3] p-5 text-black">
            <div className="flex items-center gap-2 text-base font-extrabold">
              <CheckCircle2 className="h-5 w-5" />
              {completedOrder.paymentChannel === 'web_card'
                ? 'Web Ödeme Kaydı Alındı'
                : 'WhatsApp Siparişi Oluşturuldu'}
            </div>
            <p className="text-sm leading-relaxed">
              Sipariş Kodunuz: <strong>{completedOrder.orderCode}</strong>.{' '}
              {completedOrder.paymentChannel === 'web_card'
                ? 'Online ödeme kaydınız oluşturuldu. Öğrenci girişiyle denemeyi çözmeye başlayabilirsiniz.'
                : 'WhatsApp penceresi açıldı; temsilcimiz ödemeyi onayladığında deneme erişiminiz aktif edilecektir.'}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="w-full bg-black px-4 py-3 text-sm font-bold text-white transition hover:bg-neutral-800"
            >
              Tamam
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {error && (
              <div className="border border-red-600 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                {error}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-neutral-700">
                Öğrenci / Veli Ad Soyad
              </label>
              <input
                type="text"
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                placeholder="Örn: Zeynep Kaya"
                className="w-full border border-black/30 px-3 py-2.5 text-sm focus:border-black focus:outline-none"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-neutral-700">
                  E-posta
                </label>
                <input
                  type="email"
                  value={buyerEmail}
                  onChange={(e) => setBuyerEmail(e.target.value)}
                  placeholder="ornek@mail.com"
                  className="w-full border border-black/30 px-3 py-2.5 text-sm focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-neutral-700">
                  Telefon (WhatsApp)
                </label>
                <input
                  type="tel"
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  placeholder="05XX XXX XX XX"
                  className="w-full border border-black/30 px-3 py-2.5 text-sm focus:border-black focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-3 pt-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitOrder('web_card')}
                className="inline-flex items-center justify-center gap-2 bg-[#fe7141] px-4 py-3 text-sm font-bold text-black transition hover:brightness-95 disabled:opacity-50"
              >
                <CreditCard className="h-4 w-4" />
                Web Üzerinden Öde
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => submitOrder('whatsapp')}
                className="inline-flex items-center justify-center gap-2 bg-black px-4 py-3 text-sm font-bold text-white transition hover:bg-neutral-800 disabled:opacity-50"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp ile Öde
              </button>
            </div>
            <p className="text-xs text-neutral-500">
              * Ödeme altyapısı adım adım Iyzico / PayTR sanal POS entegrasyonuna bağlanacak şekilde hazırlanmıştır.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
