// Client-side image compression, SHA-256 hashing, and local demo receipt canvas generator.
// Keeps Firestore strictly free-tier (no base64 blobs stored in Firestore).

export interface PreparedReceiptImage {
  fileName: string;
  mimeType: string;
  originalSizeBytes: number;
  compressedSizeBytes: number;
  sha256Hash: string;
  ocrDataUrl: string; // resized <=1280px for OCR request (ephemeral)
  ocrBase64: string;
  thumbnailDataUrl: string; // tiny <=280px preview kept locally in memory/localStorage
}

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const bytes = new Uint8Array(hashBuffer);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback non-crypto fingerprint if WebCrypto unavailable in older environment
  const view = new Uint8Array(buffer);
  let h = 2166136261;
  for (let i = 0; i < view.length; i++) {
    h ^= view[i];
    h = Math.imul(h, 16777619);
  }
  return `fnv_${(h >>> 0).toString(16).padStart(8, '0')}_${view.length}`;
}

function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('画像の読み込みに失敗しました。JPEG / PNG / WebP 画像をお選びください。'));
    };
    img.src = url;
  });
}

function drawResizedJpeg(img: HTMLImageElement, maxEdge: number, quality: number): string {
  const scale = Math.min(1, maxEdge / Math.max(img.width || 1, img.height || 1));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('端末の画像処理コンテキストを取得できませんでした。');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', quality);
}

export async function prepareReceiptImage(file: File): Promise<PreparedReceiptImage> {
  const buffer = await file.arrayBuffer();
  const sha256Hash = await computeSha256Hex(buffer);
  const img = await loadImageFromBlob(file);

  const ocrDataUrl = drawResizedJpeg(img, 1280, 0.78);
  const thumbnailDataUrl = drawResizedJpeg(img, 320, 0.55);
  const ocrBase64 = ocrDataUrl.split(',')[1] || '';
  const compressedSizeBytes = Math.round((ocrBase64.length * 3) / 4);

  return {
    fileName: file.name || `receipt_${Date.now()}.jpg`,
    mimeType: 'image/jpeg',
    originalSizeBytes: file.size,
    compressedSizeBytes,
    sha256Hash,
    ocrDataUrl,
    ocrBase64,
    thumbnailDataUrl,
  };
}

const LOCAL_THUMB_PREFIX = 'assie_exp_thumb_';

export function cacheLocalThumbnail(imageHash: string, thumbnailDataUrl: string): void {
  if (!imageHash || !thumbnailDataUrl) return;
  if (thumbnailDataUrl.length > 45_000) return; // Keep localStorage tiny & safe
  try {
    localStorage.setItem(`${LOCAL_THUMB_PREFIX}${imageHash.slice(0, 32)}`, thumbnailDataUrl);
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getLocalThumbnail(imageHash?: string): string | null {
  if (!imageHash) return null;
  try {
    return localStorage.getItem(`${LOCAL_THUMB_PREFIX}${imageHash.slice(0, 32)}`);
  } catch {
    return null;
  }
}

export async function createSyntheticDemoReceiptFile(
  kind: 'receipt' | 'invoice' = 'receipt'
): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 1280;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvasが利用できません。');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer frame
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, 864, 1184);

  const drawRule = (y: number) => {
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(84, y);
    ctx.lineTo(876, y);
    ctx.stroke();
  };

  // Title
  ctx.fillStyle = '#000000';
  ctx.font = 'bold 52px "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", sans-serif';
  ctx.fillText(kind === 'invoice' ? '御 請 求 書' : '領 収 書', 340, 148);

  ctx.fillStyle = '#475569';
  ctx.font = '24px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
  ctx.fillText('（動作確認用デモ見本・合成画像）', 280, 198);

  drawRule(234);

  ctx.fillStyle = '#000000';
  ctx.font = '32px "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", sans-serif';

  if (kind === 'invoice') {
    ctx.fillText('発行日: 2026-12-10', 96, 308);
    ctx.fillText('支払期限: 2026-12-31', 96, 368);
    ctx.fillText('発行元: 福岡クラウド印刷株式会社', 96, 428);
    ctx.fillText('登録番号: T1234567890123', 96, 488);

    drawRule(538);
    ctx.fillText('品目: 医療福祉パンフレット印刷 1式', 96, 610);
    ctx.fillText('数量: 1   単価: ¥50,000', 96, 670);

    drawRule(724);
    ctx.fillText('税抜金額: ¥50,000', 96, 796);
    ctx.fillText('消費税(10%): ¥5,000', 96, 856);

    ctx.fillStyle = '#000000';
    ctx.font = 'bold 46px "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", sans-serif';
    ctx.fillText('合計金額(税込): ¥55,000', 96, 946);

    drawRule(992);
    ctx.font = '30px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
    ctx.fillText('お支払方法: 銀行振込（未払）', 96, 1064);
  } else {
    ctx.fillText('発行日: 2026-12-15', 96, 308);
    ctx.fillText('発行元: 博多ステーショナリー株式会社', 96, 368);
    ctx.fillText('登録番号: T9876543210987', 96, 428);

    drawRule(478);
    ctx.fillText('品目: コピー用紙 A4 x2  ¥1,100 (10%)', 96, 550);
    ctx.fillText('品目: 会議用お茶・菓子  ¥1,080 (8%)', 96, 610);

    drawRule(664);
    ctx.fillText('税抜小計(10%): ¥1,000  税: ¥100', 96, 736);
    ctx.fillText('税抜小計(8%): ¥1,000  税: ¥80', 96, 796);
    ctx.fillText('税抜金額: ¥2,000', 96, 856);
    ctx.fillText('消費税: ¥180', 96, 912);

    ctx.fillStyle = '#000000';
    ctx.font = 'bold 46px "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", sans-serif';
    ctx.fillText('合計金額(税込): ¥2,180', 96, 996);

    drawRule(1038);
    ctx.font = '30px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
    ctx.fillText('お支払方法: クレジットカード（支払済）', 96, 1106);
  }

  ctx.fillStyle = '#64748b';
  ctx.font = '22px "Hiragino Kaku Gothic ProN", "Noto Sans JP", sans-serif';
  ctx.fillText('※ 実証憑・実実績ではありません（ローカル検証用）', 96, 1190);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('サンプル画像の生成に失敗しました。'))),
      'image/png'
    );
  });
  return new File([blob], kind === 'invoice' ? 'demo_invoice.png' : 'demo_receipt.png', {
    type: 'image/png',
  });
}
