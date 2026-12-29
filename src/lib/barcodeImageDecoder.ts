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

function canvasToFile(canvas: HTMLCanvasElement, name: string): Promise<File> {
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

async function tryNativeBarcodeDetector(source: ImageBitmapSource): Promise<string | null> {
  const Detector = (window as any).BarcodeDetector;
  if (!Detector) return null;

  try {
    const supported: string[] = await Detector.getSupportedFormats();
    const preferred = [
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
    ].filter(f => supported.includes(f));

    if (preferred.length === 0) return null;

    const detector = new Detector({ formats: preferred });
    const results = await detector.detect(source);
    if (results && results.length > 0 && results[0].rawValue) {
      return String(results[0].rawValue).trim();
    }
  } catch {
    // Ignore native detector failure and fall through to ZXing
  }
  return null;
}

async function tryHtml5ScanFile(containerId: string, file: File): Promise<string | null> {
  try {
    const scanner = new Html5Qrcode(containerId, {
      formatsToSupport: BARCODE_FORMATS,
      experimentalFeatures: { useBarCodeDetectorIfSupported: true },
      verbose: false,
    });
    const text = await scanner.scanFile(file, false);
    scanner.clear();
    return text?.trim() || null;
  } catch {
    return null;
  }
}

/**
 * Renders an image onto a canvas with optional rotation, contrast enhancement, and vertical crop.
 */
function renderVariantCanvas(
  img: HTMLImageElement,
  opts: { rotateDeg: number; highContrast: boolean; cropBand?: 'top' | 'middle' | 'bottom'; maxDim?: number }
): HTMLCanvasElement {
  const maxDim = opts.maxDim ?? 1400;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (opts.cropBand === 'bottom') {
    sy = Math.floor(sh * 0.45);
    sh = Math.floor(sh * 0.55);
  } else if (opts.cropBand === 'top') {
    sh = Math.floor(sh * 0.55);
  } else if (opts.cropBand === 'middle') {
    sy = Math.floor(sh * 0.25);
    sh = Math.floor(sh * 0.5);
  }

  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const dw = Math.max(100, Math.round(sw * scale));
  const dh = Math.max(100, Math.round(sh * scale));

  const rotated = opts.rotateDeg === 90 || opts.rotateDeg === 270;
  const canvas = document.createElement('canvas');
  canvas.width = rotated ? dh : dw;
  canvas.height = rotated ? dw : dh;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (opts.highContrast) {
    ctx.filter = 'grayscale(1) contrast(1.85) brightness(1.08)';
  }

  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((opts.rotateDeg * Math.PI) / 180);
  ctx.drawImage(img, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();

  return canvas;
}

/**
 * Multi-pass ID card photo barcode decoder:
 * 1. Native Chrome BarcodeDetector API
 * 2. Html5Qrcode scanFile on raw image
 * 3. High-contrast grayscale + 90°/270° rotated + bottom/top crop bands
 */
export async function decodeBarcodeFromPhoto(file: File, containerId: string): Promise<string | null> {
  // Pass 1: Raw image with native detector + Html5Qrcode
  const img = await loadImage(file);

  const nativeRaw = await tryNativeBarcodeDetector(img);
  if (nativeRaw) return nativeRaw;

  const rawMatch = await tryHtml5ScanFile(containerId, file);
  if (rawMatch) return rawMatch;

  // Pass 2: Preprocessed variants (contrast, rotations, crop bands)
  const variants: Array<{ rotateDeg: number; highContrast: boolean; cropBand?: 'top' | 'middle' | 'bottom' }> = [
    { rotateDeg: 0, highContrast: true },
    { rotateDeg: 0, highContrast: true, cropBand: 'bottom' },
    { rotateDeg: 0, highContrast: true, cropBand: 'top' },
    { rotateDeg: 90, highContrast: true },
    { rotateDeg: 270, highContrast: true },
    { rotateDeg: 180, highContrast: true },
    { rotateDeg: 0, highContrast: false, cropBand: 'middle' },
  ];

  for (let i = 0; i < variants.length; i++) {
    const canvas = renderVariantCanvas(img, variants[i]);
    const nativeVariant = await tryNativeBarcodeDetector(canvas);
    if (nativeVariant) return nativeVariant;

    const variantFile = await canvasToFile(canvas, `scan_pass_${i}.png`);
    const match = await tryHtml5ScanFile(containerId, variantFile);
    if (match) return match;
  }

  return null;
}
