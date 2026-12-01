import { DEFAULT_ENHANCE, type CropPoint, type EnhanceOptions, type LuminanceReport } from "@/lib/types";
import { JPEG_QUALITY, MAX_IMAGE_EDGE } from "@/lib/constants";

/**
 * Client-side image engine: capture helpers, compression,
 * 4-point perspective warp (homography), and document enhancement.
 * Zero heavy dependencies — pure HTML5 Canvas.
 */

/* ------------------------------------------------------------------ */
/* Loading & compression                                              */
/* ------------------------------------------------------------------ */

export function canvasToBlob(canvas: HTMLCanvasElement, quality = JPEG_QUALITY): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("canvas.toBlob returned null"));
      },
      "image/jpeg",
      quality
    );
  });
}

export async function blobToImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = "async";
    const loaded = new Promise<HTMLImageElement>((resolve, reject) => {
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Failed to decode image"));
    });
    img.src = url;
    return await loaded;
  } finally {
    // Revoke after the image has decoded; the bitmap stays alive.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function blobToCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  const img = await blobToImage(blob);
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable");
  ctx.drawImage(img, 0, 0);
  return canvas;
}

export function scaleCanvas(src: HTMLCanvasElement, maxEdge = MAX_IMAGE_EDGE): HTMLCanvasElement {
  const longest = Math.max(src.width, src.height);
  if (longest <= maxEdge) return src;
  const scale = maxEdge / longest;
  const out = document.createElement("canvas");
  out.width = Math.round(src.width * scale);
  out.height = Math.round(src.height * scale);
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, 0, 0, out.width, out.height);
  return out;
}

export async function compressCanvas(
  canvas: HTMLCanvasElement,
  maxEdge = MAX_IMAGE_EDGE,
  quality = JPEG_QUALITY
): Promise<{ blob: Blob; dataUrl: string }> {
  const scaled = scaleCanvas(canvas, maxEdge);
  const blob = await canvasToBlob(scaled, quality);
  return { blob, dataUrl: URL.createObjectURL(blob) };
}

/* ------------------------------------------------------------------ */
/* Luminance analysis (low-light / glare warnings)                     */
/* ------------------------------------------------------------------ */

export function analyzeLuminance(canvas: HTMLCanvasElement): LuminanceReport {
  const sample = scaleCanvas(canvas, 240);
  const ctx = sample.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { avgLuminance: 128, dark: false, glare: false };
  const { data } = ctx.getImageData(0, 0, sample.width, sample.height);
  let sum = 0;
  let clipped = 0;
  const pixels = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    sum += luma;
    if (luma > 248) clipped += 1;
  }
  const avgLuminance = sum / Math.max(pixels, 1);
  return {
    avgLuminance: Math.round(avgLuminance),
    dark: avgLuminance < 55,
    glare: clipped / Math.max(pixels, 1) > 0.18,
  };
}

/* ------------------------------------------------------------------ */
/* 4-point perspective warp via homography                            */
/* ------------------------------------------------------------------ */

/** Inset rectangle defaults (TL, TR, BR, BL) at 8% margin. */
export function defaultCropPoints(width: number, height: number): CropPoint[] {
  const mx = width * 0.08;
  const my = height * 0.08;
  return [
    { x: mx, y: my },
    { x: width - mx, y: my },
    { x: width - mx, y: height - my },
    { x: mx, y: height - my },
  ];
}

function dist(a: CropPoint, b: CropPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Gaussian elimination with partial pivoting for an 8x8 system. */
function solve8(matrix: number[][], rhs: number[]): number[] | null {
  const n = 8;
  const m = matrix.map((row, i) => [...row, rhs[i]]);
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let r = col + 1; r < n; r += 1) {
      if (Math.abs(m[r][col]) > Math.abs(m[pivot][col])) pivot = r;
    }
    if (Math.abs(m[pivot][col]) < 1e-10) return null;
    if (pivot !== col) [m[col], m[pivot]] = [m[pivot], m[col]];
    const div = m[col][col];
    for (let c = col; c <= n; c += 1) m[col][c] /= div;
    for (let r = 0; r < n; r += 1) {
      if (r === col) continue;
      const factor = m[r][col];
      if (factor === 0) continue;
      for (let c = col; c <= n; c += 1) m[r][c] -= factor * m[col][c];
    }
  }
  return m.map((row) => row[n]);
}

/**
 * Homography mapping destination rect pixels (x,y) -> source quad (u,v),
 * so we can iterate the clean output canvas and bilinearly sample the source.
 */
function homographyForWarp(
  destW: number,
  destH: number,
  quad: CropPoint[]
): number[] | null {
  const destCorners: CropPoint[] = [
    { x: 0, y: 0 },
    { x: destW - 1, y: 0 },
    { x: destW - 1, y: destH - 1 },
    { x: 0, y: destH - 1 },
  ];
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i += 1) {
    const { x, y } = destCorners[i];
    const { x: u, y: v } = quad[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  return solve8(A, b);
}

function bilinearSample(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  u: number,
  v: number,
  out: Uint8ClampedArray,
  oi: number
): void {
  const x0 = Math.floor(u);
  const y0 = Math.floor(v);
  const x1 = Math.min(x0 + 1, width - 1);
  const y1 = Math.min(y0 + 1, height - 1);
  const fx = u - x0;
  const fy = v - y0;
  const cx0 = Math.max(x0, 0);
  const cy0 = Math.max(y0, 0);
  const i00 = (cy0 * width + cx0) * 4;
  const i10 = (cy0 * width + x1) * 4;
  const i01 = (y1 * width + cx0) * 4;
  const i11 = (y1 * width + x1) * 4;
  for (let ch = 0; ch < 4; ch += 1) {
    const top = data[i00 + ch] * (1 - fx) + data[i10 + ch] * fx;
    const bottom = data[i01 + ch] * (1 - fx) + data[i11 + ch] * fx;
    out[oi + ch] = top * (1 - fy) + bottom * fy;
  }
}

/** Warp the quad (TL,TR,BR,BL) of `src` into a clean, upright rectangle. */
export function warpPerspective(src: HTMLCanvasElement, quad: CropPoint[]): HTMLCanvasElement {
  const widthOut = Math.round(Math.max(dist(quad[0], quad[1]), dist(quad[3], quad[2])));
  const heightOut = Math.round(Math.max(dist(quad[0], quad[3]), dist(quad[1], quad[2])));
  if (widthOut < 40 || heightOut < 40) return src;

  // Cap output resolution while preserving aspect ratio.
  let outW = widthOut;
  let outH = heightOut;
  const longest = Math.max(outW, outH);
  if (longest > MAX_IMAGE_EDGE) {
    const s = MAX_IMAGE_EDGE / longest;
    outW = Math.round(outW * s);
    outH = Math.round(outH * s);
  }

  const h = homographyForWarp(outW, outH, quad);
  if (!h) return src;
  const [a, b, c, d, e, f, g, hh] = h;

  const sctx = src.getContext("2d", { willReadFrequently: true });
  if (!sctx) return src;
  const sdata = sctx.getImageData(0, 0, src.width, src.height);

  const out = document.createElement("canvas");
  out.width = outW;
  out.height = outH;
  const octx = out.getContext("2d");
  if (!octx) return src;
  const outImage = octx.createImageData(outW, outH);
  const od = outImage.data;
  const sd = sdata.data;

  for (let y = 0; y < outH; y += 1) {
    for (let x = 0; x < outW; x += 1) {
      const denom = g * x + hh * y + 1;
      const u = (a * x + b * y + c) / denom;
      const v = (d * x + e * y + f) / denom;
      const oi = (y * outW + x) * 4;
      if (u < 0 || v < 0 || u > src.width - 1 || v > src.height - 1) {
        od[oi] = 255;
        od[oi + 1] = 255;
        od[oi + 2] = 255;
        od[oi + 3] = 255;
      } else {
        bilinearSample(sd, src.width, src.height, u, v, od, oi);
        od[oi + 3] = 255;
      }
    }
  }
  octx.putImageData(outImage, 0, 0);
  return out;
}

/* ------------------------------------------------------------------ */
/* Document enhancement                                               */
/* ------------------------------------------------------------------ */

function applySharpen(data: Uint8ClampedArray, w: number, h: number, amount: number): void {
  if (amount <= 0) return;
  const src = new Uint8ClampedArray(data);
  const k = amount;
  for (let y = 1; y < h - 1; y += 1) {
    for (let x = 1; x < w - 1; x += 1) {
      const i = (y * w + x) * 4;
      for (let ch = 0; ch < 3; ch += 1) {
        const center = src[i + ch];
        const up = src[i - w * 4 + ch];
        const down = src[i + w * 4 + ch];
        const left = src[i - 4 + ch];
        const right = src[i + 4 + ch];
        const sharp = center * (1 + 4 * k) - k * (up + down + left + right);
        data[i + ch] = Math.min(255, Math.max(0, sharp));
      }
    }
  }
}

/**
 * Histogram percentile stretch + brightness/contrast + optional grayscale + sharpen.
 * Tuned for photographed paper: lifts shadowed scans without blowing out text.
 */
export function enhanceCanvas(src: HTMLCanvasElement, opts: EnhanceOptions = DEFAULT_ENHANCE): HTMLCanvasElement {
  const out = document.createElement("canvas");
  out.width = src.width;
  out.height = src.height;
  const octx = out.getContext("2d", { willReadFrequently: true });
  const sctx = src.getContext("2d", { willReadFrequently: true });
  if (!octx || !sctx) return src;
  octx.drawImage(src, 0, 0);
  const image = octx.getImageData(0, 0, out.width, out.height);
  const data = image.data;

  // 1) Percentile-based auto contrast stretch (2% / 98%).
  const hist = new Array<number>(256).fill(0);
  let total = 0;
  for (let i = 0; i < data.length; i += 4) {
    const luma = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    hist[luma] += 1;
    total += 1;
  }
  let low = 0;
  let high = 255;
  let acc = 0;
  const lowTarget = total * 0.02;
  const highTarget = total * 0.98;
  for (let v = 0; v < 256; v += 1) {
    acc += hist[v];
    if (acc >= lowTarget) {
      low = v;
      break;
    }
  }
  acc = 0;
  for (let v = 255; v >= 0; v -= 1) {
    acc += hist[v];
    if (acc >= total - highTarget) {
      high = v;
      break;
    }
  }
  if (high - low < 24) {
    low = Math.max(0, low - 16);
    high = Math.min(255, high + 16);
  }
  const range = Math.max(high - low, 1);
  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v += 1) {
    lut[v] = Math.min(255, Math.max(0, ((v - low) * 255) / range));
  }

  const brightnessOffset = (opts.brightness / 100) * 128;
  const contrast = opts.contrast;

  for (let i = 0; i < data.length; i += 4) {
    for (let ch = 0; ch < 3; ch += 1) {
      let v = lut[data[i + ch]];
      v = (v - 128) * contrast + 128 + brightnessOffset;
      data[i + ch] = Math.min(255, Math.max(0, v));
    }
    if (opts.grayscale) {
      const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      data[i] = luma;
      data[i + 1] = luma;
      data[i + 2] = luma;
    }
  }

  applySharpen(data, out.width, out.height, opts.sharpen);
  octx.putImageData(image, 0, 0);
  return out;
}

export async function enhanceBlob(blob: Blob, opts: EnhanceOptions = DEFAULT_ENHANCE): Promise<Blob> {
  const canvas = await blobToCanvas(blob);
  return canvasToBlob(enhanceCanvas(canvas, opts));
}
