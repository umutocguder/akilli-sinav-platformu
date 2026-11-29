// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import type { OptionKey } from '../types';

const OPTIONS: OptionKey[] = ['A', 'B', 'C', 'D', 'E'];

/**
 * Generates a standardized printable/scannable optical sheet PNG data URL.
 * When sampleAnswers is provided, fills the corresponding bubbles so users can test camera/file OMR immediately.
 */
export function generateOpticalSheetDataUrl(
  examTitle: string,
  questionCount: number,
  sampleAnswers?: Record<string, OptionKey | null>
): string {
  const width = 600;
  const rowHeight = 52;
  const headerHeight = 110;
  const height = headerHeight + questionCount * rowHeight + 40;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Corner alignment markers for OMR calibration
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(16, 16, 18, 18);
  ctx.fillRect(width - 34, 16, 18, 18);
  ctx.fillRect(16, height - 34, 18, 18);
  ctx.fillRect(width - 34, height - 34, 18, 18);

  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#0F172A';
  ctx.fillText('AKILLI SINAV - OPTİK CEVAP FORMU', 54, 42);

  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText(`Sınav: ${examTitle.slice(0, 44)}`, 54, 68);
  ctx.fillText('Her soru için yalnızca bir balonu tam doldurunuz.', 54, 90);

  for (let q = 1; q <= questionCount; q += 1) {
    const y = headerHeight + (q - 1) * rowHeight + 26;
    ctx.font = 'bold 16px sans-serif';
    ctx.fillStyle = '#0F172A';
    ctx.fillText(`${String(q).padStart(2, '0')}.`, 58, y + 6);

    const marked = sampleAnswers?.[String(q)] ?? null;

    OPTIONS.forEach((opt, colIdx) => {
      const cx = 140 + colIdx * 82;
      const radius = 16;

      ctx.beginPath();
      ctx.arc(cx, y, radius, 0, Math.PI * 2);
      if (marked === opt) {
        ctx.fillStyle = '#0F172A';
        ctx.fill();
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#334155';
        ctx.stroke();

        ctx.font = 'bold 13px sans-serif';
        ctx.fillStyle = '#334155';
        ctx.fillText(opt, cx - 4.5, y + 4.5);
      }
    });
  }

  return canvas.toDataURL('image/png');
}

/**
 * Analyzes an optical sheet image (from file upload or camera capture) using luminance sampling
 * on the standardized bubble grid and returns detected answers per question.
 */
export async function scanOpticalImageFile(
  imageSource: string,
  questionCount: number
): Promise<Record<string, OptionKey | null>> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Optical image could not be loaded.'));
    el.src = imageSource;
  });

  const targetWidth = 600;
  const headerHeight = 110;
  const rowHeight = 52;
  const targetHeight = headerHeight + questionCount * rowHeight + 40;

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return {};

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
  const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight).data;

  const detected: Record<string, OptionKey | null> = {};

  for (let q = 1; q <= questionCount; q += 1) {
    const cy = headerHeight + (q - 1) * rowHeight + 26;
    let darkestOption: OptionKey | null = null;
    let lowestBrightness = 255;
    const brightnessList: number[] = [];

    OPTIONS.forEach((opt, colIdx) => {
      const cx = 140 + colIdx * 82;
      let sum = 0;
      let count = 0;

      for (let dy = -9; dy <= 9; dy += 1) {
        for (let dx = -9; dx <= 9; dx += 1) {
          const px = Math.min(targetWidth - 1, Math.max(0, cx + dx));
          const py = Math.min(targetHeight - 1, Math.max(0, cy + dy));
          const idx = (py * targetWidth + px) * 4;
          const lum = 0.299 * imageData[idx] + 0.587 * imageData[idx + 1] + 0.114 * imageData[idx + 2];
          sum += lum;
          count += 1;
        }
      }

      const avg = sum / Math.max(1, count);
      brightnessList.push(avg);
      if (avg < lowestBrightness) {
        lowestBrightness = avg;
        darkestOption = opt;
      }
    });

    const sorted = [...brightnessList].sort((a, b) => a - b);
    const secondDarkest = sorted[1] ?? 255;
    // Detect filled bubble when noticeably darker than empty bubbles
    if (lowestBrightness < 145 && secondDarkest - lowestBrightness > 35) {
      detected[String(q)] = darkestOption;
    } else {
      detected[String(q)] = null;
    }
  }

  return detected;
}
