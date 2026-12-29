import { ProjectProofType } from '../types';

export function detectProofType(link: string, hasImage: boolean): ProjectProofType {
  const lower = link.trim().toLowerCase();
  if (lower.includes('figma.com')) return 'figma';
  if (lower.includes('colab.research.google') || lower.includes('kaggle.com')) return 'colab';
  if (lower.includes('wokwi.com') || lower.includes('tinkercad.com') || lower.includes('circuito.io')) return 'wokwi';
  if (lower.includes('drive.google') || lower.includes('docs.google')) return 'drive';
  if (lower.includes('github.com') || lower.includes('gitlab.com')) return 'github';
  if (lower.endsWith('.pdf') || lower.includes('notion.site')) return 'document';
  if (lower.startsWith('http://') || lower.startsWith('https://')) return 'live_url';
  if (hasImage) return 'screenshot';
  return 'document';
}

export function getProofBadgeMeta(type?: ProjectProofType): { label: string; bg: string } {
  switch (type) {
    case 'figma':
      return { label: 'Figma UI', bg: 'bg-[#f3e8ff]' };
    case 'colab':
      return { label: 'Colab / Notebook', bg: 'bg-[#fef3c7]' };
    case 'wokwi':
      return { label: 'Wokwi / Circuit', bg: 'bg-[#dcfce7]' };
    case 'drive':
      return { label: 'Drive / Slides', bg: 'bg-[#e0f2fe]' };
    case 'github':
      return { label: 'GitHub Commit', bg: 'bg-[#e0e7ff]' };
    case 'live_url':
      return { label: 'Live Demo', bg: 'bg-[#9eff00]' };
    case 'screenshot':
      return { label: 'Screenshot Proof', bg: 'bg-[#ffd400]' };
    case 'document':
    default:
      return { label: 'Proof Artifact', bg: 'bg-[#f4f4f0]' };
  }
}

/**
 * Compresses an uploaded screenshot, hardware photo, or diagram cleanly on canvas
 * (max 960px longest side, JPEG 0.78) so previews load fast and persist reliably.
 */
export function compressProofImage(file: File): Promise<{ dataUrl: string; fileName: string }> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid PNG, JPG, or WEBP image.'));
      return;
    }

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 960;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const w = Math.max(120, Math.round((img.naturalWidth || 640) * scale));
      const h = Math.max(90, Math.round((img.naturalHeight || 480) * scale));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable.'));
        return;
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      let dataUrl = canvas.toDataURL('image/jpeg', 0.78);
      if (dataUrl.length > 140_000) {
        dataUrl = canvas.toDataURL('image/jpeg', 0.62);
      }

      resolve({
        dataUrl,
        fileName: file.name || 'proof_screenshot.jpg',
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not load uploaded image.'));
    };
    img.src = url;
  });
}

/**
 * Splits a data:image/...;base64,... string for Gemini multimodal evaluation.
 */
export function parseDataUrlForGemini(dataUrl: string): { mimeType: string; data: string } | null {
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,(.+)$/i);
  if (!match) return null;
  return {
    mimeType: match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase(),
    data: match[2],
  };
}
