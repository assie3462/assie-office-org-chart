/**
 * 生活費以外のお金の使い道を 0.01 円（1 銭）単位まで記録するためのユーティリティ。
 * 金額は浮動小数点誤差を避けるため、内部では整数の「銭」(1円 = 100) で保持する。
 */

export const MONEY_USE_CATEGORIES = [
  'AI/API利用料',
  'サーバー',
  'ドメイン',
  'ツール',
  '制作',
  '営業',
  '通信',
  'その他',
] as const;

export type MoneyUseCategory = (typeof MONEY_USE_CATEGORIES)[number];

export interface MoneyUseEntry {
  id: string;
  /** 使い道（目的） */
  purpose: string;
  category: MoneyUseCategory;
  /** YYYY-MM-DD */
  date: string;
  /** 支払先 */
  payee: string;
  /** メモ */
  memo: string;
  /** 金額（銭単位の整数。37 = 0.37円） */
  amountSen: number;
  createdAt: string;
  updatedAt: string;
}

export const MONEY_USE_STORAGE_PREFIX = 'assie-office-money-use-v1:';
/** 1件あたりの上限（円）。既存経費の上限感覚に合わせた安全上限。 */
export const MONEY_USE_AMOUNT_MAX_YEN = 100_000_000;

export function moneyUseStorageKey(workspaceId: string): string {
  return `${MONEY_USE_STORAGE_PREFIX}${workspaceId || 'local'}`;
}

function isCategory(value: unknown): value is MoneyUseCategory {
  return typeof value === 'string' && (MONEY_USE_CATEGORIES as readonly string[]).includes(value);
}

/**
 * 入力文字列（"0.37" / "¥1,234.5" / "1200円" など）を銭単位の整数へ変換する。
 * 小数2桁まで有効。3桁以上・負数・空・非数は null。
 */
export function parseYenToSen(raw: unknown): number | null {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0) return null;
    const sen = Math.round(raw * 100);
    if (Math.abs(raw * 100 - sen) > 1e-6) return null;
    return sen <= MONEY_USE_AMOUNT_MAX_YEN * 100 ? sen : null;
  }
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/[¥￥,\s円]/g, '');
  if (!cleaned) return null;
  const m = cleaned.match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!m) return null;
  const yen = Number(m[1]);
  const senPart = m[2] ? Number(m[2].padEnd(2, '0')) : 0;
  const sen = yen * 100 + senPart;
  if (!Number.isSafeInteger(sen) || sen > MONEY_USE_AMOUNT_MAX_YEN * 100) return null;
  return sen;
}

/** 銭 → "0.37" のような小数2桁文字列（カンマ区切り） */
export function formatSen(sen: number): string {
  const safe = Number.isFinite(sen) ? Math.round(sen) : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const yen = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${sign}${yen.toLocaleString('ja-JP')}.${frac}`;
}

/** 銭 → "0.37円" */
export function formatSenYen(sen: number): string {
  return `${formatSen(sen)}円`;
}

/** 入力欄へ戻すための素の文字列（カンマなし・小数2桁） */
export function senToInputValue(sen: number): string {
  const safe = Number.isFinite(sen) ? Math.max(0, Math.round(sen)) : 0;
  return `${Math.floor(safe / 100)}.${String(safe % 100).padStart(2, '0')}`;
}

export interface MoneyUseInput {
  purpose: string;
  category: string;
  date: string;
  payee: string;
  memo: string;
  /** 金額の入力文字列（円・小数2桁まで） */
  amountText: string;
}

export function validateMoneyUseInput(input: MoneyUseInput): string[] {
  const errors: string[] = [];
  if (!input.purpose.trim()) errors.push('使い道（目的）を入力してください。');
  if (!isCategory(input.category)) errors.push('カテゴリを選んでください。');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) errors.push('日付を選んでください。');
  const sen = parseYenToSen(input.amountText);
  if (sen === null) {
    errors.push('金額は0.01円単位（小数2桁まで）で入力してください。例：0.37');
  } else if (sen <= 0) {
    errors.push('金額は0.01円以上で入力してください。');
  }
  return errors;
}

export function createMoneyUseEntry(
  input: MoneyUseInput,
  nowIso: string = new Date().toISOString()
): MoneyUseEntry | null {
  if (validateMoneyUseInput(input).length > 0) return null;
  const amountSen = parseYenToSen(input.amountText);
  if (amountSen === null) return null;
  return {
    id: `mu_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    purpose: input.purpose.trim().slice(0, 200),
    category: input.category as MoneyUseCategory,
    date: input.date,
    payee: input.payee.trim().slice(0, 200),
    memo: input.memo.trim().slice(0, 500),
    amountSen,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

/** 保存済みJSON（未知の形でも壊れない）を安全に読み戻す。既存データ互換のため不正行は捨てる。 */
export function parseMoneyUseEntries(raw: unknown): MoneyUseEntry[] {
  let list: unknown = raw;
  if (typeof raw === 'string') {
    if (!raw.trim()) return [];
    try {
      list = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  const entries: MoneyUseEntry[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const amountSen =
      typeof rec.amountSen === 'number' && Number.isFinite(rec.amountSen)
        ? Math.round(rec.amountSen)
        : parseYenToSen(rec.amountYen ?? rec.amount);
    if (amountSen === null || amountSen <= 0) continue;
    const date = typeof rec.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rec.date) ? rec.date : '';
    if (!date) continue;
    entries.push({
      id: typeof rec.id === 'string' && rec.id ? rec.id.slice(0, 80) : `mu_restored_${entries.length}`,
      purpose: String(rec.purpose ?? '').trim().slice(0, 200) || '（使い道未入力）',
      category: isCategory(rec.category) ? rec.category : 'その他',
      date,
      payee: String(rec.payee ?? '').trim().slice(0, 200),
      memo: String(rec.memo ?? '').trim().slice(0, 500),
      amountSen,
      createdAt: typeof rec.createdAt === 'string' ? rec.createdAt : '',
      updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : '',
    });
  }
  return sortMoneyUseEntries(entries);
}

export function sortMoneyUseEntries(entries: MoneyUseEntry[]): MoneyUseEntry[] {
  return [...entries].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  );
}

export interface MoneyUseTotals {
  count: number;
  /** 合計（銭） */
  totalSen: number;
  /** 1円未満（0.01〜0.99円）の記録だけの合計（銭）と件数 */
  subYenCount: number;
  subYenTotalSen: number;
  /** 全記録の端数（1円未満部分）だけを足した合計（銭） */
  fractionTotalSen: number;
  byCategory: Array<{ category: MoneyUseCategory; count: number; totalSen: number }>;
  byMonth: Array<{ month: string; count: number; totalSen: number; subYenTotalSen: number }>;
}

export function computeMoneyUseTotals(entries: MoneyUseEntry[]): MoneyUseTotals {
  const byCategoryMap = new Map<MoneyUseCategory, { count: number; totalSen: number }>(
    MONEY_USE_CATEGORIES.map((c) => [c, { count: 0, totalSen: 0 }])
  );
  const byMonthMap = new Map<string, { count: number; totalSen: number; subYenTotalSen: number }>();
  let totalSen = 0;
  let subYenCount = 0;
  let subYenTotalSen = 0;
  let fractionTotalSen = 0;

  for (const entry of entries) {
    totalSen += entry.amountSen;
    fractionTotalSen += entry.amountSen % 100;
    const isSubYen = entry.amountSen < 100;
    if (isSubYen) {
      subYenCount += 1;
      subYenTotalSen += entry.amountSen;
    }
    const cat = byCategoryMap.get(entry.category) ?? { count: 0, totalSen: 0 };
    cat.count += 1;
    cat.totalSen += entry.amountSen;
    byCategoryMap.set(entry.category, cat);

    const month = entry.date.slice(0, 7);
    const mon = byMonthMap.get(month) ?? { count: 0, totalSen: 0, subYenTotalSen: 0 };
    mon.count += 1;
    mon.totalSen += entry.amountSen;
    if (isSubYen) mon.subYenTotalSen += entry.amountSen;
    byMonthMap.set(month, mon);
  }

  return {
    count: entries.length,
    totalSen,
    subYenCount,
    subYenTotalSen,
    fractionTotalSen,
    byCategory: MONEY_USE_CATEGORIES.map((category) => ({
      category,
      ...(byCategoryMap.get(category) ?? { count: 0, totalSen: 0 }),
    })),
    byMonth: Array.from(byMonthMap.entries())
      .map(([month, v]) => ({ month, ...v }))
      .sort((a, b) => b.month.localeCompare(a.month)),
  };
}

export function buildMoneyUseCsv(entries: MoneyUseEntry[]): string {
  const esc = (v: unknown) => {
    const raw = String(v ?? '').replace(/\r\n|\r|\n/g, ' ');
    const neutralized = /^[=+\-@\t]/.test(raw) ? `'${raw}` : raw;
    return `"${neutralized.replace(/"/g, '""')}"`;
  };
  const header = ['日付', '使い道（目的）', 'カテゴリ', '支払先', '金額（円）', 'メモ'];
  const rows = sortMoneyUseEntries(entries).map((e) =>
    [e.date, e.purpose, e.category, e.payee, senToInputValue(e.amountSen), e.memo].map(esc).join(',')
  );
  return [header.map(esc).join(','), ...rows].join('\n');
}
