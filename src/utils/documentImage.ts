import type { ApprovalDocType } from '../types/cloud';

export interface CompressedDocumentAttachment {
  id: string;
  fileName: string;
  mimeType: string;
  originalSizeBytes: number;
  compressedSizeBytes: number;
  sha256Hash: string;
  width: number;
  height: number;
  dataUrl: string;
  ocrBase64?: string;
}

async function sha256Hex(data: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyDataUrlHash(dataUrl: string, expectedHash: string): Promise<boolean> {
  try {
    const response = await fetch(dataUrl);
    const bytes = await response.arrayBuffer();
    return (await sha256Hex(bytes)) === expectedHash;
  } catch {
    return false;
  }
}

export async function compressDocumentImageFile(file: File): Promise<CompressedDocumentAttachment> {
  if (!file.type.startsWith('image/')) throw new Error('画像ファイルを選択してください。');
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('画像ファイルを読み込めませんでした。'));
    reader.readAsDataURL(file);
  });
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('画像を展開できませんでした。'));
    img.src = dataUrl;
  });
  const maxEdge = 1600;
  const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('画像圧縮を開始できません。');
  context.drawImage(image, 0, 0, width, height);
  const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.72);
  const base64 = compressedDataUrl.split(',')[1] || '';
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
  const hash = await sha256Hex(bytes.buffer);
  return {
    id: `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    fileName: file.name || 'document.jpg',
    mimeType: 'image/jpeg',
    originalSizeBytes: file.size,
    compressedSizeBytes: bytes.byteLength,
    sha256Hash: hash,
    width,
    height,
    dataUrl: compressedDataUrl,
    ocrBase64: base64,
  };
}

export async function createSyntheticDemoDocumentFile(kind: ApprovalDocType): Promise<File> {
  const title = kind === 'invoice' ? 'デモ請求書' : 'デモ申請書';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200"><rect width="100%" height="100%" fill="white"/><rect x="45" y="45" width="810" height="1110" fill="none" stroke="#334155" stroke-width="5"/><text x="450" y="150" font-size="52" text-anchor="middle" fill="#0f172a">${title}</text><text x="100" y="280" font-size="28" fill="#334155">assie Productions / Fukuoka</text><text x="100" y="380" font-size="26" fill="#334155">発行日 2026-12-20</text><text x="100" y="480" font-size="26" fill="#334155">合計金額 33,000円</text><text x="100" y="580" font-size="26" fill="#334155">摘要：書類承認フローのデモ</text></svg>`;
  return new File([svg], `${kind}-demo.svg`, { type: 'image/svg+xml' });
}
