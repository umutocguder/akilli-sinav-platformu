// Created by 11Hopem
// Copyright (c) 2026 11Hopem. All rights reserved.
// Licensed under 11Hopem Proprietary License.

import type { OptionKey } from '../types';

const OPTIONS: OptionKey[] = ['A', 'B', 'C', 'D', 'E'];

interface Point2D {
  x: number;
  y: number;
}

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

  // Corner alignment markers for OMR perspective calibration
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

function solveLinearSystem(matrix: number[][], rhs: number[]): number[] | null {
  const n = rhs.length;
  const a = matrix.map((row, i) => [...row, rhs[i]]);

  for (let col = 0; col < n; col += 1) {
    let pivotRow = col;
    for (let r = col + 1; r < n; r += 1) {
      if (Math.abs(a[r][col]) > Math.abs(a[pivotRow][col])) {
        pivotRow = r;
      }
    }
    if (Math.abs(a[pivotRow][col]) < 1e-10) return null;
    [a[col], a[pivotRow]] = [a[pivotRow], a[col]];

    const pivot = a[col][col];
    for (let j = col; j <= n; j += 1) a[col][j] /= pivot;

    for (let r = 0; r < n; r += 1) {
      if (r === col) continue;
      const factor = a[r][col];
      for (let j = col; j <= n; j += 1) {
        a[r][j] -= factor * a[col][j];
      }
    }
  }

  return a.map((row) => row[n]);
}

/**
 * Computes a 3x3 projective homography mapping destination points -> source points.
 */
function computeHomography(src: Point2D[], dst: Point2D[]): number[] | null {
  if (src.length !== 4 || dst.length !== 4) return null;
  const matrix: number[][] = [];
  const rhs: number[] = [];

  for (let i = 0; i < 4; i += 1) {
    const dx = dst[i].x;
    const dy = dst[i].y;
    const sx = src[i].x;
    const sy = src[i].y;
    matrix.push([dx, dy, 1, 0, 0, 0, -sx * dx, -sx * dy]);
    rhs.push(sx);
    matrix.push([0, 0, 0, dx, dy, 1, -sy * dx, -sy * dy]);
    rhs.push(sy);
  }

  const h = solveLinearSystem(matrix, rhs);
  if (!h) return null;
  return [...h, 1];
}

function findCornerMarkers(gray: Uint8Array, width: number, height: number): [Point2D, Point2D, Point2D, Point2D] | null {
  // Compute mean luminance to adapt to photo lighting
  let sum = 0;
  for (let i = 0; i < gray.length; i += 4) sum += gray[i];
  const meanLum = sum / Math.max(1, gray.length / 4);
  const darkThreshold = Math.min(140, Math.max(55, meanLum * 0.62));

  const visited = new Uint8Array(width * height);
  const minArea = Math.max(18, Math.floor(width * height * 0.00018));
  const maxArea = Math.floor(width * height * 0.015);

  interface Blob {
    cx: number;
    cy: number;
    area: number;
  }

  const blobs: Blob[] = [];
  const queue = new Int32Array(maxArea + 64);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const startIdx = y * width + x;
      if (visited[startIdx] || gray[startIdx] > darkThreshold) continue;

      let head = 0;
      let tail = 0;
      queue[tail++] = startIdx;
      visited[startIdx] = 1;

      let area = 0;
      let sumX = 0;
      let sumY = 0;
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let overflow = false;

      while (head < tail) {
        const idx = queue[head++];
        const px = idx % width;
        const py = (idx - px) / width;

        area += 1;
        sumX += px;
        sumY += py;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;

        if (area > maxArea) {
          overflow = true;
          break;
        }

        const neighbors = [
          px > 0 ? idx - 1 : -1,
          px + 1 < width ? idx + 1 : -1,
          py > 0 ? idx - width : -1,
          py + 1 < height ? idx + width : -1,
        ];

        for (const nIdx of neighbors) {
          if (nIdx >= 0 && !visited[nIdx] && gray[nIdx] <= darkThreshold) {
            visited[nIdx] = 1;
            if (tail < queue.length) queue[tail++] = nIdx;
          }
        }
      }

      if (overflow || area < minArea) continue;
      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      const aspect = bw / Math.max(1, bh);
      const fillRatio = area / (bw * bh);
      if (aspect >= 0.6 && aspect <= 1.65 && fillRatio >= 0.55) {
        blobs.push({ cx: sumX / area, cy: sumY / area, area });
      }
    }
  }

  if (blobs.length < 4) return null;

  const pickBestInCorner = (targetX: number, targetY: number, filterFn: (b: Blob) => boolean): Point2D | null => {
    let best: Blob | null = null;
    let bestDist = Infinity;
    for (const b of blobs) {
      if (!filterFn(b)) continue;
      const dist = (b.cx - targetX) ** 2 + (b.cy - targetY) ** 2;
      if (dist < bestDist) {
        bestDist = dist;
        best = b;
      }
    }
    return best ? { x: best.cx, y: best.cy } : null;
  };

  const midX = width / 2;
  const midY = height / 2;
  const tl = pickBestInCorner(0, 0, (b) => b.cx < midX && b.cy < midY);
  const tr = pickBestInCorner(width, 0, (b) => b.cx >= midX && b.cy < midY);
  const bl = pickBestInCorner(0, height, (b) => b.cx < midX && b.cy >= midY);
  const br = pickBestInCorner(width, height, (b) => b.cx >= midX && b.cy >= midY);

  if (!tl || !tr || !bl || !br) return null;

  // Sanity check quadrilateral area using shoelace formula
  const quadArea =
    0.5 *
    Math.abs(
      tl.x * tr.y - tr.x * tl.y + (tr.x * br.y - br.x * tr.y) + (br.x * bl.y - bl.x * br.y) + (bl.x * tl.y - tl.x * bl.y)
    );
  if (quadArea < width * height * 0.15) return null;

  return [tl, tr, bl, br];
}

function warpPerspective(
  srcData: Uint8ClampedArray,
  srcWidth: number,
  srcHeight: number,
  dstWidth: number,
  dstHeight: number,
  h: number[]
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(dstWidth * dstHeight * 4);

  for (let y = 0; y < dstHeight; y += 1) {
    for (let x = 0; x < dstWidth; x += 1) {
      const denom = h[6] * x + h[7] * y + h[8];
      const sx = (h[0] * x + h[1] * y + h[2]) / denom;
      const sy = (h[3] * x + h[4] * y + h[5]) / denom;

      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const dstIdx = (y * dstWidth + x) * 4;

      if (x0 < 0 || y0 < 0 || x0 + 1 >= srcWidth || y0 + 1 >= srcHeight) {
        out[dstIdx] = 255;
        out[dstIdx + 1] = 255;
        out[dstIdx + 2] = 255;
        out[dstIdx + 3] = 255;
        continue;
      }

      const fx = sx - x0;
      const fy = sy - y0;
      const i00 = (y0 * srcWidth + x0) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + srcWidth * 4;
      const i11 = i01 + 4;

      for (let c = 0; c < 3; c += 1) {
        const top = srcData[i00 + c] * (1 - fx) + srcData[i10 + c] * fx;
        const bottom = srcData[i01 + c] * (1 - fx) + srcData[i11 + c] * fx;
        out[dstIdx + c] = Math.round(top * (1 - fy) + bottom * fy);
      }
      out[dstIdx + 3] = 255;
    }
  }

  return out;
}

/**
 * Analyzes an optical sheet image (from file upload or camera capture) using 4-corner marker
 * perspective alignment and adaptive luminance sampling on the standardized bubble grid.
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

  // Draw source image onto working canvas for corner-marker detection
  const maxDim = 900;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || targetWidth, img.naturalHeight || targetHeight));
  const srcWidth = Math.max(100, Math.round((img.naturalWidth || targetWidth) * scale));
  const srcHeight = Math.max(100, Math.round((img.naturalHeight || targetHeight) * scale));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = srcWidth;
  workCanvas.height = srcHeight;
  const workCtx = workCanvas.getContext('2d');
  if (!workCtx) return {};

  workCtx.drawImage(img, 0, 0, srcWidth, srcHeight);
  const srcPixels = workCtx.getImageData(0, 0, srcWidth, srcHeight).data;

  const gray = new Uint8Array(srcWidth * srcHeight);
  for (let i = 0; i < gray.length; i += 1) {
    const p = i * 4;
    gray[i] = Math.round(0.299 * srcPixels[p] + 0.587 * srcPixels[p + 1] + 0.114 * srcPixels[p + 2]);
  }

  let imageData: Uint8ClampedArray;
  const corners = findCornerMarkers(gray, srcWidth, srcHeight);
  const canonicalCorners: Point2D[] = [
    { x: 25, y: 25 },
    { x: targetWidth - 25, y: 25 },
    { x: 25, y: targetHeight - 25 },
    { x: targetWidth - 25, y: targetHeight - 25 },
  ];

  const homography = corners ? computeHomography(corners, canonicalCorners) : null;
  if (homography) {
    imageData = warpPerspective(srcPixels, srcWidth, srcHeight, targetWidth, targetHeight, homography);
  } else {
    // Fallback to direct scaling when corner markers are not visible
    const fallbackCanvas = document.createElement('canvas');
    fallbackCanvas.width = targetWidth;
    fallbackCanvas.height = targetHeight;
    const fallbackCtx = fallbackCanvas.getContext('2d');
    if (!fallbackCtx) return {};
    fallbackCtx.drawImage(img, 0, 0, targetWidth, targetHeight);
    imageData = fallbackCtx.getImageData(0, 0, targetWidth, targetHeight).data;
  }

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
    const paperBrightness = sorted[sorted.length - 1] ?? 255;

    // Detect filled bubble using relative contrast against empty bubbles in the same row
    if (lowestBrightness < paperBrightness * 0.78 && secondDarkest - lowestBrightness > Math.max(20, paperBrightness * 0.12)) {
      detected[String(q)] = darkestOption;
    } else {
      detected[String(q)] = null;
    }
  }

  return detected;
}
