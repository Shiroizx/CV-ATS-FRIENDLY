import { useEffect, useState } from 'react';

const chromaCache = new Map<string, string>();

// Precomputed sRGB-to-linear LUT for fast per-pixel alpha matte and edge despill
const SRGB_TO_LINEAR = new Float32Array(256);
const LINEAR_TO_SRGB_STEPS = 4096;
const LINEAR_TO_SRGB = new Uint8ClampedArray(LINEAR_TO_SRGB_STEPS + 1);

for (let i = 0; i < 256; i++) {
  const c = i / 255;
  SRGB_TO_LINEAR[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

for (let i = 0; i <= LINEAR_TO_SRGB_STEPS; i++) {
  const c = i / LINEAR_TO_SRGB_STEPS;
  const srgb = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  LINEAR_TO_SRGB[i] = Math.round(Math.max(0, Math.min(1, srgb)) * 255);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function toSrgbByte(linearValue: number): number {
  const idx = Math.round(Math.max(0, Math.min(1, linearValue)) * LINEAR_TO_SRGB_STEPS);
  return LINEAR_TO_SRGB[idx];
}

function processChromaKeyCanvas(img: HTMLImageElement): string {
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  if (!width || !height) return '';

  const workCanvas = document.createElement('canvas');
  workCanvas.width = width;
  workCanvas.height = height;

  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';

  ctx.drawImage(img, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const rLin = SRGB_TO_LINEAR[data[i]];
    let gLin = SRGB_TO_LINEAR[data[i + 1]];
    const bLin = SRGB_TO_LINEAR[data[i + 2]];

    const maxRB = rLin > bLin ? rLin : bLin;
    const excessGreen = gLin - maxRB;

    const alpha = 1 - smoothstep(0.18, 0.48, excessGreen);
    const alphaByte = Math.round(alpha * 255);

    if (alphaByte > 10) {
      const x = p % width;
      const y = (p - x) / width;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }

    // Preserve deep emerald UI badge colors while stripping neon green edge spill
    const isEmeraldBadge =
      rLin < 0.08 && bLin > 0.03 && gLin < 0.36 && excessGreen < 0.16;

    if (!isEmeraldBadge && excessGreen > 0.03) {
      const spill = smoothstep(0.03, 0.28, excessGreen);
      const targetG = Math.min(gLin, maxRB * 0.96 + 0.004);
      gLin = gLin * (1 - spill) + targetG * spill;
      data[i + 1] = toSrgbByte(gLin);
    }

    data[i + 3] = alphaByte;
  }

  ctx.putImageData(imageData, 0, 0);

  if (maxX <= minX || maxY <= minY) {
    return workCanvas.toDataURL('image/png');
  }

  // Re-center opaque bounds into a balanced square canvas so shadows align cleanly
  const bboxW = maxX - minX + 1;
  const bboxH = maxY - minY + 1;
  const side = Math.round(Math.max(bboxW, bboxH) * 1.08);
  const outCanvas = document.createElement('canvas');
  outCanvas.width = side;
  outCanvas.height = side;

  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return workCanvas.toDataURL('image/png');

  const destX = Math.round((side - bboxW) * 0.5);
  const destY = Math.round((side - bboxH) * 0.5);
  outCtx.drawImage(workCanvas, minX, minY, bboxW, bboxH, destX, destY, bboxW, bboxH);

  return outCanvas.toDataURL('image/png');
}

/**
 * Menghapus latar hijau chroma (#00FF00) dan green-spill pada tepi gambar secara asinkron di offscreen canvas.
 */
export function useChromaKeyImage(src: string): string | null {
  const [resolved, setResolved] = useState<{ src: string; dataUrl: string } | null>(null);
  const cached = chromaCache.get(src);

  useEffect(() => {
    if (chromaCache.has(src)) {
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      if (cancelled) return;
      try {
        const result = processChromaKeyCanvas(img);
        if (!cancelled && result) {
          chromaCache.set(src, result);
          setResolved({ src, dataUrl: result });
        }
      } catch {
        // Fallback aman jika canvas tidak tersedia
      }
    };

    img.src = src;

    return () => {
      cancelled = true;
    };
  }, [src]);

  if (cached) return cached;
  return resolved?.src === src ? resolved.dataUrl : null;
}
