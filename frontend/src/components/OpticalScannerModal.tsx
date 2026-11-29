// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import { useEffect, useRef, useState } from 'react';
import { Camera, Download, FileImage, ScanLine, Sparkles, Upload, X } from 'lucide-react';
import type { ExamSummary, OptionKey } from '../types';
import { generateOpticalSheetDataUrl, scanOpticalImageFile } from '../utils/omrScanner';

interface OpticalScannerModalProps {
  exam: ExamSummary;
  onClose: () => void;
  onSubmitOptical: (
    examId: number,
    answers: Record<string, OptionKey | null>,
    channel: 'optical_camera' | 'optical_upload'
  ) => Promise<void>;
}

const OPTIONS: OptionKey[] = ['A', 'B', 'C', 'D', 'E'];

export function OpticalScannerModal({ exam, onClose, onSubmitOptical }: OpticalScannerModalProps) {
  const questionCount = Math.max(1, exam.question_count);
  const [answers, setAnswers] = useState<Record<string, OptionKey | null>>({});
  const [channel, setChannel] = useState<'optical_camera' | 'optical_upload'>('optical_upload');
  const [cameraActive, setCameraActive] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [scanStatus, setScanStatus] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }

  async function startCamera() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      setChannel('optical_camera');
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      setError('Kamera erişimi reddedildi veya cihazda kamera bulunamadı. Fotoğraf yükleyerek devam edebilirsiniz.');
    }
  }

  async function captureFromCamera() {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 600;
    canvas.height = video.videoHeight || 400;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/png');
    stopCamera();
    await processImage(dataUrl, 'optical_camera');
  }

  async function processImage(dataUrl: string, sourceChannel: 'optical_camera' | 'optical_upload') {
    setPreviewImage(dataUrl);
    setChannel(sourceChannel);
    setError(null);
    setScanStatus('Optik form taranıyor...');
    try {
      const detected = await scanOpticalImageFile(dataUrl, questionCount);
      setAnswers(detected);
      const markedCount = Object.values(detected).filter(Boolean).length;
      setScanStatus(`${markedCount} / ${questionCount} soru optik form üzerinden otomatik okundu. Gerekirse aşağıdan düzeltip onaylayabilirsiniz.`);
    } catch {
      setError('Optik görüntü okunamadı. Lütfen net bir optik form görüntüsü seçin.');
      setScanStatus('');
    }
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        await processImage(reader.result, 'optical_upload');
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSimulateFilledOptical() {
    const samplePattern: OptionKey[] = ['C', 'A', 'C', 'D', 'B'];
    const simulated: Record<string, OptionKey | null> = {};
    for (let i = 1; i <= questionCount; i += 1) {
      simulated[String(i)] = i === 4 ? null : samplePattern[(i - 1) % samplePattern.length];
    }
    const dataUrl = generateOpticalSheetDataUrl(exam.title, questionCount, simulated);
    await processImage(dataUrl, 'optical_upload');
  }

  function handleDownloadBlankSheet() {
    const dataUrl = generateOpticalSheetDataUrl(exam.title, questionCount);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `optik-form-sinav-${exam.id}.png`;
    link.click();
  }

  async function handleSubmit() {
    setSubmitting(true);
    setError(null);
    try {
      await onSubmitOptical(exam.id, answers, channel);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Optik form gönderilemedi.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-sm">
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
              <ScanLine className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Akıllı Optik Okuyucu</h3>
              <p className="text-xs text-slate-500">
                {exam.title} ({questionCount} Soru)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid gap-6 p-6 lg:grid-cols-2">
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={cameraActive ? stopCamera : startCamera}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                <Camera className="h-4 w-4" />
                {cameraActive ? 'Kamerayı Kapat' : 'Kamerayı Aç'}
              </button>

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
                <Upload className="h-4 w-4" />
                Fotoğraf Yükle
                <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
              </label>

              <button
                type="button"
                onClick={handleDownloadBlankSheet}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                <Download className="h-4 w-4" />
                Boş Optik İndir
              </button>
            </div>

            <button
              type="button"
              onClick={handleSimulateFilledOptical}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-700 transition hover:bg-blue-100"
            >
              <Sparkles className="h-4 w-4" />
              Örnek Doldurulmuş Optik Form ile Hızlı Test Et
            </button>

            {cameraActive && (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-black">
                <video ref={videoRef} autoPlay playsInline className="h-64 w-full object-cover" />
                <div className="flex justify-center bg-slate-900 p-3">
                  <button
                    type="button"
                    onClick={captureFromCamera}
                    className="rounded-lg bg-emerald-500 px-5 py-2 text-sm font-bold text-white transition hover:bg-emerald-600"
                  >
                    Fotoğrafı Çek ve Oku
                  </button>
                </div>
              </div>
            )}

            {previewImage && !cameraActive && (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2">
                <img src={previewImage} alt="Optik form önizleme" className="mx-auto max-h-72 rounded-lg object-contain" />
              </div>
            )}

            {!previewImage && !cameraActive && (
              <div className="flex h-56 flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                <FileImage className="mb-2 h-10 w-10 text-slate-400" />
                <p className="text-sm font-medium text-slate-600">
                  Optik cevap kağıdını kamerayla okutun veya fotoğraf yükleyin.
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Dilerseniz sağ taraftaki optik alandan manuel işaretleme de yapabilirsiniz.
                </p>
              </div>
            )}

            {scanStatus && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                {scanStatus}
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                {error}
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div>
              <h4 className="mb-3 text-sm font-bold text-slate-800">Okunan Cevap Anahtarı (Kontrol & Düzeltme)</h4>
              <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                {Array.from({ length: questionCount }, (_, idx) => {
                  const qNum = String(idx + 1);
                  const current = answers[qNum] ?? null;
                  return (
                    <div
                      key={qNum}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2"
                    >
                      <span className="text-sm font-bold text-slate-700">Soru {qNum}</span>
                      <div className="flex items-center gap-1.5">
                        {OPTIONS.map((opt) => {
                          const active = current === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                setAnswers((prev) => ({
                                  ...prev,
                                  [qNum]: prev[qNum] === opt ? null : opt,
                                }))
                              }
                              className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition ${
                                active
                                  ? 'bg-blue-600 text-white shadow-sm'
                                  : 'border border-slate-300 bg-white text-slate-600 hover:border-blue-400'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
              >
                {submitting ? 'Hesaplanıyor...' : 'Optiği Değerlendir & Çözümleri Aç'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
