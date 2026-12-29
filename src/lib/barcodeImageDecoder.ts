import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';

export const BARCODE_FORMATS = [
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.CODE_93,
  Html5QrcodeSupportedFormats.CODABAR,
  Html5QrcodeSupportedFormats.ITF,
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.QR_CODE,
  Html5QrcodeSupportedFormats.DATA_MATRIX,
  Html5QrcodeSupportedFormats.PDF_417,
];

export interface DecodeBarcodeOptions {
  /** Return true when a candidate string matches a verified student ID pattern or record */
  isPreferredMatch?: (candidate: string) => boolean | Promise<boolean>;
  /** Optional stage progress indicator for the scanner UI */
  onStage?: (stageLabel: string) => void;
}

type CropBand =
  | 'full'
  | 'bottom'
  | 'lower_mid'
  | 'middle'
  | 'top'
  | 'left_strip'
  | 'right_strip'
  | 'center_tight';

type EnhanceMode = 'none' | 'auto_levels' | 'adaptive_bw';

interface VariantSpec {
  rotateDeg: number;
  cropBand: CropBand;
  enhance: EnhanceMode;
  stageLabel: string;
}

const PREFERRED_NATIVE_FORMATS = [
  'code_128',
  'code_39',
  'code_93',
  'codabar',
  'itf',
  'ean_13',
  'ean_8',
  'upc_a',
  'qr_code',
  'data_matrix',
  'pdf417',
];

let cachedNativeFormats: string[] | null = null;
let nativeDetectorInstance: any = null;

async function getNativeDetector(): Promise<any | null> {
  const Detector = (window as any).BarcodeDetector;
  if (!Detector) return null;

  if (nativeDetectorInstance) return nativeDetectorInstance;

  try {
    if (!cachedNativeFormats) {
      const supported: string[] = await Detector.getSupportedFormats();
      cachedNativeFormats = PREFERRED_NATIVE_FORMATS.filter((f) => supported.includes(f));
    }
    if (cachedNativeFormats.length === 0) return null;
    nativeDetectorInstance = new Detector({ formats: cachedNativeFormats });
    return nativeDetectorInstance;
  } catch {
    return null;
  }
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

export function canvasToFile(canvas: HTMLCanvasElement, name: string): Promise<File> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) return reject(new Error('Canvas export failed'));
        resolve(new File([blob], name, { type: 'image/png' }));
      },
      'image/png',
      0.95
    );
  });
}

/**
 * Ranks Saveetha ID-like barcodes (12-digit Reg No, 7-10 digit Ref No) ahead of stray text/URLs.
 */
function prioritizeCandidates(candidates: string[]): string[] {
  const unique = Array.from(new Set(candidates.map((c) => c.trim()).filter(Boolean)));
  return unique.sort((a, b) => scoreCandidate(b) - scoreCandidate(a));
}

function scoreCandidate(text: string): number {
  if (/^2122\d{8}$/.test(text)) return 100;
  if (/^\d{7,10}$/.test(text)) return 90;
  if (/2122\d{8}/.test(text)) return 85;
  if (/^[A-Za-z0-9\-_\s]{4,32}$/.test(text)) return 60;
  return 20;
}

async function pickWinningCandidate(
  candidates: string[],
  isPreferredMatch?: (candidate: string) => boolean | Promise<boolean>
): Promise<string | null> {
  if (candidates.length === 0) return null;
  const ranked = prioritizeCandidates(candidates);
  if (!isPreferredMatch) return ranked[0];

  for (const c of ranked) {
    if (await isPreferredMatch(c)) return c;
  }
  return ranked[0];
}

/**
 * Fast native BarcodeDetector extraction across any ImageBitmapSource (HTMLImageElement, HTMLCanvasElement, HTMLVideoElement).
 */
export async function detectBarcodesNative(source: ImageBitmapSource): Promise<string[]> {
  try {
    const detector = await getNativeDetector();
    if (!detector) return [];
    const results = await detector.detect(source);
    if (!Array.isArray(results) || results.length === 0) return [];
    return prioritizeCandidates(
      results.map((r: any) => String(r?.rawValue || '').trim()).filter(Boolean)
    );
  } catch {
    return [];
  }
}

async function tryHtml5ScanFile(containerId: string, file: File): Promise<string | null> {
  const scanner = new Html5Qrcode(containerId, {
    formatsToSupport: BARCODE_FORMATS,
    experimentalFeatures: { useBarCodeDetectorIfSupported: true },
    verbose: false,
  });
  try {
    const text = await scanner.scanFile(file, false);
    return text?.trim() || null;
  } catch {
    return null;
  } finally {
    try {
      scanner.clear();
    } catch {
      // ignore cleanup error
    }
  }
}

/**
 * Histogram-based percentile contrast stretch + mild horizontal sharpen filter.
 * Dramatically helps blurry mobile photos and dimly lit ID cards without washing out thin bars.
 */
function applyAutoLevelsAndSharpen(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const n = width * height;
  const lum = new Uint8Array(n);
  const hist = new Uint32Array(256);

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    // Rec.601 luminance
    const y = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
    lum[p] = y;
    hist[y]++;
  }

  // Find 3rd and 90th percentile bounds to stretch ink black to 0 and card white to 255
  const lowTarget = Math.floor(n * 0.03);
  const highTarget = Math.floor(n * 0.90);
  let low = 0;
  let high = 255;
  let acc = 0;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= lowTarget) {
      low = v;
      break;
    }
  }
  acc = n;
  for (let v = 255; v >= 0; v--) {
    acc -= hist[v];
    if (acc <= highTarget) {
      high = v;
      break;
    }
  }

  const span = Math.max(16, high - low);
  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) {
    lut[v] = ((v - low) * 255) / span;
  }

  // Stretch + 1D unsharp along x-axis (sharpens vertical barcode edges cleanly)
  const stretched = new Uint8ClampedArray(n);
  for (let p = 0; p < n; p++) {
    stretched[p] = lut[lum[p]];
  }

  for (let y = 0; y < height; y++) {
    const rowOff = y * width;
    for (let x = 0; x < width; x++) {
      const p = rowOff + x;
      let val = stretched[p];
      if (x > 0 && x < width - 1) {
        val = Math.round(1.4 * stretched[p] - 0.2 * stretched[p - 1] - 0.2 * stretched[p + 1]);
      }
      const clamped = val < 0 ? 0 : val > 255 ? 255 : val;
      const idx = p * 4;
      data[idx] = clamped;
      data[idx + 1] = clamped;
      data[idx + 2] = clamped;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Bradley-Roth Adaptive Integral Image Binarization (O(W*H) time).
 * Handles uneven flash glare, shadows across laminated ID cards, and curved cards.
 */
function applyAdaptiveBinarize(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const n = width * height;
  const gray = new Uint8Array(n);
  const integral = new Int32Array(n);

  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    const rowOff = y * width;
    for (let x = 0; x < width; x++) {
      const p = rowOff + x;
      const i = p * 4;
      const yVal = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
      gray[p] = yVal;
      rowSum += yVal;
      integral[p] = y === 0 ? rowSum : integral[p - width] + rowSum;
    }
  }

  // Local neighborhood half-window ~1/18th of min dimension
  const s2 = Math.max(8, Math.floor(Math.min(width, height) / 18));
  const thresholdFactor = 0.87;

  for (let y = 0; y < height; y++) {
    const y1 = Math.max(0, y - s2);
    const y2 = Math.min(height - 1, y + s2);
    const rowOff = y * width;

    for (let x = 0; x < width; x++) {
      const x1 = Math.max(0, x - s2);
      const x2 = Math.min(width - 1, x + s2);
      const count = (x2 - x1 + 1) * (y2 - y1 + 1);

      const br = integral[y2 * width + x2];
      const tr = y1 > 0 ? integral[(y1 - 1) * width + x2] : 0;
      const bl = x1 > 0 ? integral[y2 * width + (x1 - 1)] : 0;
      const tl = x1 > 0 && y1 > 0 ? integral[(y1 - 1) * width + (x1 - 1)] : 0;
      const localSum = br - tr - bl + tl;

      const p = rowOff + x;
      const bw = gray[p] * count < localSum * thresholdFactor ? 0 : 255;
      const idx = p * 4;
      data[idx] = bw;
      data[idx + 1] = bw;
      data[idx + 2] = bw;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

function getCropRect(w: number, h: number, band: CropBand): { sx: number; sy: number; sw: number; sh: number } {
  switch (band) {
    case 'bottom':
      return { sx: 0, sy: Math.floor(h * 0.50), sw: w, sh: Math.ceil(h * 0.50) };
    case 'lower_mid':
      return { sx: 0, sy: Math.floor(h * 0.35), sw: w, sh: Math.ceil(h * 0.45) };
    case 'middle':
      return { sx: 0, sy: Math.floor(h * 0.25), sw: w, sh: Math.ceil(h * 0.50) };
    case 'top':
      return { sx: 0, sy: 0, sw: w, sh: Math.ceil(h * 0.48) };
    case 'left_strip':
      return { sx: 0, sy: 0, sw: Math.ceil(w * 0.45), sh: h };
    case 'right_strip':
      return { sx: Math.floor(w * 0.55), sy: 0, sw: Math.ceil(w * 0.45), sh: h };
    case 'center_tight':
      return {
        sx: Math.floor(w * 0.08),
        sy: Math.floor(h * 0.18),
        sw: Math.ceil(w * 0.84),
        sh: Math.ceil(h * 0.68),
      };
    case 'full':
    default:
      return { sx: 0, sy: 0, sw: w, sh: h };
  }
}

/**
 * Renders a preprocessed canvas variant with smart resolution normalization (upscales tiny barcodes,
 * preserves sharp detail up to 1800px), adds clean white quiet-zone borders, and applies pixel enhancement.
 */
function renderVariantCanvas(img: HTMLImageElement, spec: VariantSpec): HTMLCanvasElement {
  const { sx, sy, sw, sh } = getCropRect(img.naturalWidth, img.naturalHeight, spec.cropBand);
  const longestSide = Math.max(sw, sh);

  // Upscale low-res / zoomed-out barcode crops so narrow bars are at least ~2-3px wide
  let scale = 1;
  if (longestSide < 750) {
    scale = Math.min(2.4, 1100 / Math.max(1, longestSide));
  } else if (longestSide > 1800) {
    scale = 1800 / longestSide;
  }

  const dw = Math.max(120, Math.round(sw * scale));
  const dh = Math.max(120, Math.round(sh * scale));

  // Right-angle swap vs arbitrary slight tilt expansion
  const rad = (spec.rotateDeg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const rotW = Math.round(dw * cos + dh * sin);
  const rotH = Math.round(dw * sin + dh * cos);

  // Quiet-zone padding (Code-128 & Code-39 fail when bars touch the canvas boundary)
  const quietPad = 24;
  const canvas = document.createElement('canvas');
  canvas.width = rotW + quietPad * 2;
  canvas.height = rotH + quietPad * 2;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(rad);
  ctx.drawImage(img, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();

  if (spec.enhance === 'auto_levels') {
    applyAutoLevelsAndSharpen(ctx, canvas.width, canvas.height);
  } else if (spec.enhance === 'adaptive_bw') {
    applyAdaptiveBinarize(ctx, canvas.width, canvas.height);
  }

  return canvas;
}

/**
 * Multi-pass ID card photo barcode decoder:
 * 1. Native hardware-accelerated BarcodeDetector on full image + rapid crop bands
 * 2. Html5Qrcode scanFile on original file
 * 3. Pixel-level Auto-Levels + Bradley-Roth Adaptive Binarization across targeted crop bands,
 *    90°/180°/270° vertical rotations, and ±6° handheld slant corrections with quiet-zone padding
 */
export async function decodeBarcodeFromPhoto(
  file: File,
  containerId: string,
  options: DecodeBarcodeOptions = {}
): Promise<string | null> {
  const { isPreferredMatch, onStage } = options;
  const img = await loadImage(file);

  // Stage 1: Instant hardware native check on untouched image
  onStage?.('Scanning original frame...');
  const nativeRaw = await detectBarcodesNative(img);
  const rawWinner = await pickWinningCandidate(nativeRaw, isPreferredMatch);
  if (rawWinner && (!isPreferredMatch || (await isPreferredMatch(rawWinner)))) {
    return rawWinner;
  }

  // Stage 2: Fast Html5Qrcode check on untouched file (if native missed or didn't match)
  const zxingRaw = await tryHtml5ScanFile(containerId, file);
  if (zxingRaw) {
    if (!isPreferredMatch || (await isPreferredMatch(zxingRaw))) {
      return zxingRaw;
    }
  }

  let fallbackDecoded: string | null = rawWinner || zxingRaw || null;

  // Ordered by highest real-world hit probability on Saveetha ID card photos
  const variants: VariantSpec[] = [
    { rotateDeg: 0, cropBand: 'full', enhance: 'auto_levels', stageLabel: 'Enhancing contrast...' },
    { rotateDeg: 0, cropBand: 'bottom', enhance: 'adaptive_bw', stageLabel: 'Deep-scanning bottom strip...' },
    { rotateDeg: 0, cropBand: 'lower_mid', enhance: 'adaptive_bw', stageLabel: 'Deep-scanning lower-middle strip...' },
    { rotateDeg: 0, cropBand: 'middle', enhance: 'adaptive_bw', stageLabel: 'Deep-scanning center band...' },
    { rotateDeg: 0, cropBand: 'top', enhance: 'adaptive_bw', stageLabel: 'Deep-scanning top band...' },
    { rotateDeg: 90, cropBand: 'full', enhance: 'auto_levels', stageLabel: 'Rotating 90°...' },
    { rotateDeg: 270, cropBand: 'full', enhance: 'auto_levels', stageLabel: 'Rotating 270°...' },
    { rotateDeg: 90, cropBand: 'right_strip', enhance: 'adaptive_bw', stageLabel: 'Checking vertical right edge...' },
    { rotateDeg: 90, cropBand: 'left_strip', enhance: 'adaptive_bw', stageLabel: 'Checking vertical left edge...' },
    { rotateDeg: 180, cropBand: 'full', enhance: 'adaptive_bw', stageLabel: 'Checking upside-down orientation...' },
    { rotateDeg: 0, cropBand: 'center_tight', enhance: 'adaptive_bw', stageLabel: 'Checking adaptive binary crop...' },
    { rotateDeg: -6, cropBand: 'bottom', enhance: 'adaptive_bw', stageLabel: 'Correcting card tilt...' },
    { rotateDeg: 6, cropBand: 'bottom', enhance: 'adaptive_bw', stageLabel: 'Correcting opposite tilt...' },
  ];

  // Fast pass with Native BarcodeDetector first across all preprocessed variants (~10ms each)
  for (const spec of variants) {
    const canvas = renderVariantCanvas(img, spec);
    const nativeHits = await detectBarcodesNative(canvas);
    if (nativeHits.length > 0) {
      const winner = await pickWinningCandidate(nativeHits, isPreferredMatch);
      if (winner) {
        if (!isPreferredMatch || (await isPreferredMatch(winner))) return winner;
        if (!fallbackDecoded) fallbackDecoded = winner;
      }
    }
  }

  // Deep pass with Html5Qrcode ZXing across highest-yield variants (capped to stay responsive)
  const zxingPrioritySpecs = variants.slice(0, 10);
  for (let i = 0; i < zxingPrioritySpecs.length; i++) {
    const spec = zxingPrioritySpecs[i];
    onStage?.(spec.stageLabel);
    const canvas = renderVariantCanvas(img, spec);
    const variantFile = await canvasToFile(canvas, `scan_pass_${i}.png`);
    const match = await tryHtml5ScanFile(containerId, variantFile);
    if (match) {
      if (!isPreferredMatch || (await isPreferredMatch(match))) return match;
      if (!fallbackDecoded) fallbackDecoded = match;
    }
  }

  return fallbackDecoded;
}
