// Free in-browser OCR fallback powered by Tesseract.js (Japanese + English).
// Runs entirely on the user's device with zero cloud billing or image uploads.

export interface LocalOcrProgress {
  statusText: string;
  progressPct: number; // 0..100
}

export async function runLocalBrowserOcr(
  imageDataUrl: string,
  onProgress?: (progress: LocalOcrProgress) => void
): Promise<string> {
  onProgress?.({ statusText: '端末内無料OCR（日本語＋英語）を初期化中...', progressPct: 5 });

  const tesseract = await import('tesseract.js');
  const worker = await tesseract.createWorker('jpn+eng', 1, {
    logger: (msg: { status?: string; progress?: number }) => {
      const pct = Math.max(5, Math.min(99, Math.round((msg.progress || 0) * 100)));
      let label = '端末内無料OCRで文字を読み取り中...';
      if (msg.status?.includes('loading tesseract')) {
        label = 'OCRエンジンを読み込み中...';
      } else if (msg.status?.includes('loading language')) {
        label = '日本語・英語辞書を読み込み中（初回のみ数秒かかります）...';
      } else if (msg.status?.includes('recognizing text')) {
        label = '画像内の文字・金額を抽出中...';
      }
      onProgress?.({ statusText: label, progressPct: pct });
    },
  });

  try {
    const result = await worker.recognize(imageDataUrl);
    onProgress?.({ statusText: '抽出完了・自動検証中...', progressPct: 100 });
    return result?.data?.text || '';
  } finally {
    await worker.terminate();
  }
}
