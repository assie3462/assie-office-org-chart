export type VideoAspectRatio = '16:9' | '9:16';
export type VideoResolution = '360p' | '720p' | '1080p';
export type VideoSourceKind = 'blog' | 'script' | 'product';

export interface VideoGenerationInput {
  sourceText: string;
  sourceKind: VideoSourceKind;
  aspectRatio: VideoAspectRatio;
  durationSec: number;
  resolution: VideoResolution;
  visualStyle?: string;
}

export interface VideoPromptValidation {
  valid: boolean;
  error?: string;
  normalizedDuration: string;
  cleanedText: string;
}

export const VIDEO_PRESETS: Array<{
  id: string;
  label: string;
  sourceKind: VideoSourceKind;
  aspectRatio: VideoAspectRatio;
  durationSec: number;
  visualStyle: string;
  sourceText: string;
}> = [
  {
    id: 'medical-clinic',
    label: '医療法人・クリニック案内（website 未存在向け）',
    sourceKind: 'product',
    aspectRatio: '16:9',
    durationSec: 10,
    visualStyle: '清潔感のある明るい自然光、安心感のある日本のクリニック紹介映像',
    sourceText:
      '福岡市内の地域密着型クリニック様向けに、スマホ対応の公式ホームページを最短2週間で新規立ち上げ。診療案内・Web予約導線・スタッフ採用ページをワンストップで構築し、地域の患者様とご家族に安心を届けます。（fukuoka.website）',
  },
  {
    id: 'welfare-recruit',
    label: '介護・福祉事業所 採用ショート動画（縦型）',
    sourceKind: 'script',
    aspectRatio: '9:16',
    durationSec: 8,
    visualStyle: '温かみのあるドキュメンタリー調、笑顔のスタッフと明るい施設内',
    sourceText:
      '「資格を活かして、地域で長く働きたい。」博多・福岡のデイサービス事業所では、最新の業務効率化ツールと温かいチーム体制で未経験の方も安心して働けます。見学予約は公式Webサイトから30秒で完了。',
  },
  {
    id: 'blog-dx',
    label: 'ブログ記事要約：業務自動化・kintone連携',
    sourceKind: 'blog',
    aspectRatio: '16:9',
    durationSec: 10,
    visualStyle: 'クリーンなビジネスモーショングラフィックス、整理されたデスクとタブレット',
    sourceText:
      '紙やExcelに散らばっていた案件台帳・請求メモを、Office Org Chartの業務台帳へ一本化。AIエージェント（Jennifer・Jenny・Chloe）が調査と下書きを担当し、人間が最終承認（社長Go）を行うことでミスと作業時間を大幅に削減します。',
  },
];

export const SOURCE_KIND_LABELS: Record<VideoSourceKind, string> = {
  blog: 'ブログ記事',
  script: '動画台本・ナレーション',
  product: '商品・サービス紹介文',
};

export function clampDurationSeconds(durationSec: number): number {
  if (!Number.isFinite(durationSec)) return 10;
  const rounded = Math.round(durationSec);
  return Math.min(15, Math.max(3, rounded));
}

export function validateVideoGenerationInput(input: VideoGenerationInput): VideoPromptValidation {
  const cleanedText = input.sourceText.trim();
  if (!cleanedText) {
    return {
      valid: false,
      error: '動画にしたいテキスト（ブログ記事・台本・商品説明）を入力してください。',
      normalizedDuration: '10s',
      cleanedText: '',
    };
  }
  if (cleanedText.length < 10) {
    return {
      valid: false,
      error: '映像シーンを構成するため、10文字以上の文章を入力してください。',
      normalizedDuration: '10s',
      cleanedText,
    };
  }
  if (cleanedText.length > 4000) {
    return {
      valid: false,
      error: '入力テキストは4,000文字以内で指定してください。',
      normalizedDuration: '10s',
      cleanedText,
    };
  }

  const clampedSec = clampDurationSeconds(input.durationSec);
  return {
    valid: true,
    normalizedDuration: `${clampedSec}s`,
    cleanedText,
  };
}

export function buildVideoScenePrompt(input: VideoGenerationInput): string {
  const kindLabel = SOURCE_KIND_LABELS[input.sourceKind];
  const styleText = input.visualStyle?.trim()
    ? `Visual style: ${input.visualStyle.trim()}.`
    : 'Visual style: clean, natural lighting, steady cinematic camera movement, modern Japanese business aesthetic.';
  const framingText =
    input.aspectRatio === '9:16'
      ? 'Vertical 9:16 framing tailored for smartphone short-form clips.'
      : 'Widescreen 16:9 framing tailored for website hero banners and presentations.';

  return [
    `Create a cohesive short video clip based on this ${kindLabel} content.`,
    framingText,
    styleText,
    'Avoid cluttered overlaid text; express the core message clearly through expressive visuals and smooth transitions.',
    `Source content: ${input.sourceText.trim()}`,
  ].join(' ');
}
