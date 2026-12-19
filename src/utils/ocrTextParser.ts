import type {
  ExpenseConfidenceLevel,
  ExpenseDocType,
  ExpensePaymentMethod,
  ExpenseTaxRateType,
} from '../types/cloud';
import { normalizeAmount, normalizeDateString, normalizeInvoiceNumber, recalculateTaxFromTotal } from './expense';

export interface ParsedOcrExpenseResult {
  docType: ExpenseDocType;
  issueDate: string;
  dueDate: string;
  vendorName: string;
  invoiceNumber: string;
  subtotalExclTax: number;
  taxAmount: number;
  taxRateType: ExpenseTaxRateType;
  subtotal8: number;
  tax8Amount: number;
  subtotal10: number;
  tax10Amount: number;
  totalInclTax: number;
  currency: 'JPY' | 'USD' | 'EUR' | 'OTHER';
  paymentMethod: ExpensePaymentMethod;
  accountCategory: string;
  summary: string;
  confidenceFlags: Record<string, ExpenseConfidenceLevel>;
  rawTextSnippet: string;
}

function toHalfWidth(str: string): string {
  return str
    .replace(/[！-～]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/　/g, ' ')
    .replace(/[¥￥]/g, '¥')
    .replace(/[−―‐–—]/g, '-');
}

function parseReiwaOrIsoDate(raw: string): string {
  const s = toHalfWidth(raw).trim();
  const reiwa = s.match(/令和\s*(\d{1,2})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日?/);
  if (reiwa) {
    const year = 2018 + Number(reiwa[1]);
    const mm = reiwa[2].padStart(2, '0');
    const dd = reiwa[3].padStart(2, '0');
    return `${year}-${mm}-${dd}`;
  }
  return normalizeDateString(s);
}

function normalizeAmountText(line: string): string {
  let s = toHalfWidth(line);
  // Treat common OCR misreads of ¥ (\, ￥, or leading Y before digits) as ¥
  s = s.replace(/\\(?=\s*\d)/g, '¥');
  s = s.replace(/(?:^|[\s:：;|(])Y(?=\s*\d)/g, (m) => m.slice(0, -1) + '¥');
  // Join OCR space-split or dot-split thousands separators: e.g. "2, 180" -> "2180", "2.180" -> "2180", "¥2 180" -> "¥2180"
  s = s.replace(/(\d{1,3})\s*[,.]\s*(\d{3})(?!\d)/g, '$1$2');
  s = s.replace(/(\d{1,3})\s*[,.]\s*(\d{3})(?!\d)/g, '$1$2');
  s = s.replace(/(¥\s*\d{1,3})\s+(\d{3})(?!\d)/g, '$1$2');
  return s;
}

function extractFirstAmountFromLine(line: string): number {
  const normalized = normalizeAmountText(line);
  // Remove percentages, invoice registration numbers, and dates so they are never mistaken for amounts
  const stripped = normalized
    .replace(/\b(?:8|10)\s*%/g, '')
    .replace(/[TＴ]\s*[-]?\s*(?:\d[\s\-]*){13}/g, '')
    .replace(/\d{4}\s*[年/\-.]\s*\d{1,2}\s*[月/\-.]\s*\d{1,2}\s*日?/g, '');

  // Prefer amounts prefixed with ¥ or followed by 円
  const yenMatch = stripped.match(/¥\s*(\d{1,12})/);
  if (yenMatch) return normalizeAmount(yenMatch[1]);
  const enMatch = stripped.match(/(\d{1,12})\s*円/);
  if (enMatch) return normalizeAmount(enMatch[1]);
  // Fallback: last standalone integer >= 2 digits
  const nums = stripped.match(/\b\d{2,10}\b/g);
  if (nums && nums.length > 0) {
    return normalizeAmount(nums[nums.length - 1]);
  }
  return 0;
}

function extractTaxBreakdownLine(line: string): { subtotal: number; tax: number } {
  const normalized = normalizeAmountText(line).replace(/\(\s*(?:8|10)\s*%\s*\)|(?:8|10)\s*%/g, '');
  // Split into subtotal segment and tax segment if "税:" / "税 " / "消費税:" appears later on the same line
  const taxSplit = normalized.split(/(?:消\s*費\s*税|税)\s*[:：;|]?\s*(?=[¥\d])/);
  let subtotal = 0;
  let tax = 0;

  if (taxSplit.length >= 2) {
    const left = taxSplit[0];
    const right = taxSplit[taxSplit.length - 1];
    const subMatch = left.match(/(?:小\s*計|対\s*象|税\s*抜)[^¥\d]*(¥?\s*\d{1,12})/);
    if (subMatch) subtotal = normalizeAmount(subMatch[1]);
    else subtotal = extractFirstAmountFromLine(left);

    const taxMatch = right.match(/¥?\s*(\d{1,12})/);
    if (taxMatch) tax = normalizeAmount(taxMatch[1]);
  } else {
    const mSub = normalized.match(/(?:小\s*計|対\s*象|税\s*抜)[^¥\d]*(¥?\s*\d{1,12})/);
    if (mSub) subtotal = normalizeAmount(mSub[1]);
  }

  return { subtotal, tax };
}

function inferAccountCategory(text: string): { category: string; confidence: ExpenseConfidenceLevel } {
  const t = text;
  if (/(印刷|パンフレット|デザイン|制作|外注|委託|開発)/.test(t)) {
    return { category: '外注費', confidence: 'medium' };
  }
  if (/(タクシー|JR|地下鉄|新幹線|航空|交通|駐車場|高速|ガソリン|Suica|乗車)/.test(t)) {
    return { category: '旅費交通費', confidence: 'medium' };
  }
  if (/(コピー用紙|文具|ステーショナリー|インク|封筒|事務用品|消耗品|Amazon)/.test(t)) {
    return { category: '消耗品費', confidence: 'medium' };
  }
  if (/(お茶|コーヒー|カフェ|菓子|飲料|会議|弁当)/.test(t)) {
    return { category: '会議費', confidence: 'medium' };
  }
  if (/(通信|携帯|インターネット|Wi-Fi|サーバー|ドメイン|クラウド)/.test(t)) {
    return { category: '通信費', confidence: 'medium' };
  }
  if (/(広告|PR|宣伝|チラシ|SNS広告)/.test(t)) {
    return { category: '広告宣伝費', confidence: 'medium' };
  }
  if (/(電気|ガス|水道|光熱)/.test(t)) {
    return { category: '水道光熱費', confidence: 'medium' };
  }
  if (/(書籍|新聞|雑誌|図書)/.test(t)) {
    return { category: '新聞図書費', confidence: 'medium' };
  }
  if (/(振込手数料|手数料)/.test(t)) {
    return { category: '支払手数料', confidence: 'medium' };
  }
  return { category: '雑費', confidence: 'low' };
}

export function parseExpenseFromOcrText(rawText: string): ParsedOcrExpenseResult {
  const normalizedFull = toHalfWidth(rawText || '');
  const lines = normalizedFull
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 0);
  const compactAll = normalizedFull.replace(/\s+/g, ' ');

  const confidenceFlags: Record<string, ExpenseConfidenceLevel> = {};

  // 1. Document Type
  let docType: ExpenseDocType = 'other';
  if (/請\s*求\s*書|INVOICE/i.test(compactAll)) {
    docType = 'invoice';
    confidenceFlags.docType = 'high';
  } else if (/領\s*収\s*書|RECEIPT/i.test(compactAll)) {
    docType = 'receipt';
    confidenceFlags.docType = 'high';
  } else if (/レ\s*シ\s*ー\s*ト|お買上げ|お買い上げ/.test(compactAll)) {
    docType = 'slip';
    confidenceFlags.docType = 'medium';
  } else {
    docType = 'receipt';
    confidenceFlags.docType = 'low';
  }

  // 2. Dates (issueDate & dueDate)
  let issueDate = '';
  let dueDate = '';
  for (const line of lines) {
    if (!dueDate && /(支\s*払\s*期\s*限|お\s*支\s*払\s*期\s*限|振\s*込\s*期\s*限|期\s*限|期\s*日|DUE)/i.test(line)) {
      const m = line.match(/(令和\s*\d{1,2}\s*年\s*\d{1,2}\s*月\s*\d{1,2}\s*日?|\d{4}\s*[年/\-.]\s*\d{1,2}\s*[月/\-.]\s*\d{1,2}\s*日?)/);
      if (m) dueDate = parseReiwaOrIsoDate(m[1]);
    } else if (!issueDate && /(発\s*行\s*日|請\s*求\s*日|取\s*引\s*日|日\s*付|DATE)/i.test(line)) {
      const m = line.match(/(令和\s*\d{1,2}\s*年\s*\d{1,2}\s*月\s*\d{1,2}\s*日?|\d{4}\s*[年/\-.]\s*\d{1,2}\s*[月/\-.]\s*\d{1,2}\s*日?)/);
      if (m) issueDate = parseReiwaOrIsoDate(m[1]);
    }
  }
  if (!issueDate) {
    const firstDate = compactAll.match(/(令和\s*\d{1,2}\s*年\s*\d{1,2}\s*月\s*\d{1,2}\s*日?|\d{4}\s*[年/\-.]\s*\d{1,2}\s*[月/\-.]\s*\d{1,2}\s*日?)/);
    if (firstDate) {
      issueDate = parseReiwaOrIsoDate(firstDate[1]);
      confidenceFlags.issueDate = 'medium';
    } else {
      confidenceFlags.issueDate = 'low';
    }
  } else {
    confidenceFlags.issueDate = 'high';
  }
  if (docType === 'invoice') {
    confidenceFlags.dueDate = dueDate ? 'high' : 'low';
  } else if (dueDate) {
    confidenceFlags.dueDate = 'medium';
  }

  // 3. Invoice registration number (T + 13 digits)
  let invoiceNumber = '';
  const invMatch = compactAll.match(/[TＴ]\s*[-]?\s*(\d[\s\-]*){13}/);
  if (invMatch) {
    invoiceNumber = normalizeInvoiceNumber(invMatch[0]);
    confidenceFlags.invoiceNumber = /^T\d{13}$/.test(invoiceNumber) ? 'high' : 'low';
  } else {
    const labelLine = lines.find((l) => /登\s*録\s*番\s*号/.test(l));
    if (labelLine) {
      invoiceNumber = normalizeInvoiceNumber(labelLine.replace(/.*登\s*録\s*番\s*号\s*[:：]?\s*/, ''));
      confidenceFlags.invoiceNumber = /^T\d{13}$/.test(invoiceNumber) ? 'medium' : 'low';
    }
  }

  // 4. Vendor Name
  let vendorName = '';
  for (const line of lines) {
    const m = line.match(/^(?:発\s*行\s*元|発\s*行\s*者|請\s*求\s*元|支\s*払\s*先|店\s*舗|会\s*社\s*名)\s*[:：]\s*(.+)$/);
    if (m && m[1].trim().length >= 2) {
      vendorName = m[1].trim().replace(/\s+/g, '');
      confidenceFlags.vendorName = 'high';
      break;
    }
  }
  if (!vendorName) {
    const companyLine = lines.find(
      (l) =>
        /(株式会社|有限会社|合同会社|医療法人|社会福祉法人|㈱|ステーショナリー|ストア|マート|薬局|ホテル)/.test(l) &&
        !/(御中|様|サンプル|デモ)/.test(l)
    );
    if (companyLine) {
      vendorName = companyLine.replace(/^(?:発\s*行\s*元|発\s*行\s*者)\s*[:：]?\s*/, '').trim();
      confidenceFlags.vendorName = 'medium';
    } else {
      confidenceFlags.vendorName = 'low';
    }
  }

  // 5. Amounts & Tax Breakdown (8% / 10% / mixed)
  let subtotal8 = 0;
  let tax8Amount = 0;
  let subtotal10 = 0;
  let tax10Amount = 0;
  let subtotalExclTax = 0;
  let taxAmount = 0;
  let totalInclTax = 0;

  for (const line of lines) {
    const has10 = /10\s*%/.test(line);
    const has8 = /8\s*%/.test(line);

    if (has10 && /(小\s*計|対\s*象|税\s*抜)/.test(line)) {
      const { subtotal, tax } = extractTaxBreakdownLine(line);
      if (subtotal > 0) subtotal10 = subtotal;
      if (tax > 0) tax10Amount = tax;
      continue;
    }
    if (has8 && /(小\s*計|対\s*象|税\s*抜)/.test(line)) {
      const { subtotal, tax } = extractTaxBreakdownLine(line);
      if (subtotal > 0) subtotal8 = subtotal;
      if (tax > 0) tax8Amount = tax;
      continue;
    }
    if (
      /(合\s*計\s*金\s*[額穎]|税\s*込\s*合\s*計|請\s*求\s*金\s*[額穎]|お\s*支\s*払\s*[額穎]|合\s*計)/.test(line) &&
      !/(税\s*抜|小\s*計|品\s*目|消\s*費\s*税|税\s*合\s*計|税\s*額)/.test(line)
    ) {
      const amt = extractFirstAmountFromLine(line);
      if (amt > totalInclTax) totalInclTax = amt;
      continue;
    }
    if (/(税\s*抜\s*金\s*[額穎]|税\s*抜\s*合\s*計|税\s*抜\s*額|小\s*計)/.test(line) && !has8 && !has10) {
      const amt = extractFirstAmountFromLine(line);
      if (amt > 0 && subtotalExclTax === 0) subtotalExclTax = amt;
      continue;
    }
    if (/(消\s*費\s*税|消\s*貴\s*税|内\s*消\s*費\s*税|税\s*額|税\s*合\s*計)/.test(line)) {
      const amt = extractFirstAmountFromLine(line);
      if (has10 && tax10Amount === 0) tax10Amount = amt;
      else if (has8 && tax8Amount === 0) tax8Amount = amt;
      else if (amt > 0 && taxAmount === 0) taxAmount = amt;
    }
  }

  let taxRateType: ExpenseTaxRateType = 'unknown';
  const hasMixed = (subtotal8 > 0 || tax8Amount > 0) && (subtotal10 > 0 || tax10Amount > 0);
  let subtotalDerived = false;
  let taxDerived = false;
  let totalReconciled = false;

  if (hasMixed) {
    taxRateType = 'mixed';
    if (subtotalExclTax === 0 && subtotal8 + subtotal10 > 0) {
      subtotalExclTax = subtotal8 + subtotal10;
      subtotalDerived = true;
    }
    if (taxAmount === 0 && tax8Amount + tax10Amount > 0) {
      taxAmount = tax8Amount + tax10Amount;
      taxDerived = true;
    }
    confidenceFlags.taxRateType = 'high';
  } else if (subtotal10 > 0 || tax10Amount > 0 || /10\s*%/.test(compactAll)) {
    taxRateType = '10';
    if (subtotalExclTax === 0 && subtotal10 > 0) {
      subtotalExclTax = subtotal10;
    }
    if (taxAmount === 0 && tax10Amount > 0) {
      taxAmount = tax10Amount;
    }
    confidenceFlags.taxRateType = 'high';
  } else if (subtotal8 > 0 || tax8Amount > 0 || /8\s*%/.test(compactAll)) {
    taxRateType = '8';
    if (subtotalExclTax === 0 && subtotal8 > 0) {
      subtotalExclTax = subtotal8;
    }
    if (taxAmount === 0 && tax8Amount > 0) {
      taxAmount = tax8Amount;
    }
    confidenceFlags.taxRateType = 'high';
  } else if (/(非課税|不課税|免税)/.test(compactAll)) {
    taxRateType = 'exempt';
    confidenceFlags.taxRateType = 'medium';
  } else {
    confidenceFlags.taxRateType = 'low';
  }

  // Reconcile missing 8%/10% tax breakdown ONLY when mathematically grounded in parsed OCR subtotals/tax total
  if (taxRateType === 'mixed') {
    const exp10 = subtotal10 > 0 ? Math.floor(subtotal10 * 0.1) : 0;
    const exp8 = subtotal8 > 0 ? Math.floor(subtotal8 * 0.08) : 0;
    const cand10 = tax10Amount > 0 ? tax10Amount : exp10;
    const cand8 = tax8Amount > 0 ? tax8Amount : exp8;

    const consistentWithTotalTax =
      taxAmount === 0 || Math.abs(cand10 + cand8 - taxAmount) <= 2;

    if (consistentWithTotalTax) {
      if (subtotal10 > 0 && tax10Amount === 0 && exp10 > 0) {
        tax10Amount = exp10;
        confidenceFlags.tax10Amount = 'medium';
      }
      if (subtotal8 > 0 && tax8Amount === 0 && exp8 > 0) {
        tax8Amount = exp8;
        confidenceFlags.tax8Amount = 'medium';
      }
      if (taxAmount === 0 && tax10Amount + tax8Amount > 0) {
        taxAmount = tax10Amount + tax8Amount;
        taxDerived = true;
      }
    } else if (tax10Amount === 0 && tax8Amount === 0 && taxAmount > 0) {
      // Leave breakdown taxes at 0 if they don't reconcile with the parsed total tax
      confidenceFlags.tax10Amount = 'low';
      confidenceFlags.tax8Amount = 'low';
      confidenceFlags.taxRateType = 'medium';
    }
  } else if (taxRateType === '10' && subtotal10 > 0 && tax10Amount === 0) {
    const exp10 = Math.floor(subtotal10 * 0.1);
    if (taxAmount === 0 || Math.abs(exp10 - taxAmount) <= 2) {
      tax10Amount = exp10;
      confidenceFlags.tax10Amount = 'medium';
      if (taxAmount === 0) {
        taxAmount = exp10;
        taxDerived = true;
      }
    }
  } else if (taxRateType === '8' && subtotal8 > 0 && tax8Amount === 0) {
    const exp8 = Math.floor(subtotal8 * 0.08);
    if (taxAmount === 0 || Math.abs(exp8 - taxAmount) <= 2) {
      tax8Amount = exp8;
      confidenceFlags.tax8Amount = 'medium';
      if (taxAmount === 0) {
        taxAmount = exp8;
        taxDerived = true;
      }
    }
  }

  // Reconcile totalInclTax: never keep an impossible total (e.g., ¥180 when subtotal=¥2,000 and tax=¥180)
  const breakdownTotal =
    subtotal8 > 0 || subtotal10 > 0 ? subtotal8 + tax8Amount + subtotal10 + tax10Amount : 0;
  const sumSubtotalAndTax = subtotalExclTax > 0 ? subtotalExclTax + taxAmount : 0;

  const isTotalImpossible =
    totalInclTax === 0 ||
    (subtotalExclTax > 0 && totalInclTax < subtotalExclTax) ||
    (subtotalExclTax > 0 && taxAmount > 0 && totalInclTax <= taxAmount) ||
    (breakdownTotal > 0 && totalInclTax < subtotal8 + subtotal10);

  if (isTotalImpossible && sumSubtotalAndTax > 0) {
    totalInclTax = sumSubtotalAndTax;
    totalReconciled = true;
    confidenceFlags.totalInclTax = 'medium';
  } else if (isTotalImpossible && breakdownTotal > 0) {
    totalInclTax = breakdownTotal;
    totalReconciled = true;
    confidenceFlags.totalInclTax = 'medium';
  } else if (totalInclTax === 0) {
    // Last fallback: largest yen amount anywhere in normalized text
    const allYen = Array.from(normalizeAmountText(compactAll).matchAll(/¥\s*(\d{2,12})/g)).map((m) =>
      normalizeAmount(m[1])
    );
    if (allYen.length > 0) {
      totalInclTax = Math.max(...allYen);
      confidenceFlags.totalInclTax = 'medium';
    } else {
      confidenceFlags.totalInclTax = 'low';
    }
  } else {
    // Downgrade confidence if parsed total conflicts with parsed subtotal + tax
    if (subtotalExclTax > 0 && taxAmount > 0 && Math.abs(totalInclTax - (subtotalExclTax + taxAmount)) > 2) {
      confidenceFlags.totalInclTax = 'low';
    } else {
      confidenceFlags.totalInclTax = totalReconciled ? 'medium' : 'high';
    }
  }

  if (subtotalExclTax === 0 && taxAmount === 0 && totalInclTax > 0 && (taxRateType === '10' || taxRateType === '8')) {
    const calc = recalculateTaxFromTotal(totalInclTax, taxRateType);
    subtotalExclTax = calc.subtotalExclTax;
    taxAmount = calc.taxAmount;
    confidenceFlags.subtotalExclTax = 'medium';
    confidenceFlags.taxAmount = 'medium';
  } else if (subtotalExclTax === 0 && totalInclTax > 0 && taxAmount > 0 && totalInclTax > taxAmount) {
    subtotalExclTax = totalInclTax - taxAmount;
    confidenceFlags.subtotalExclTax = 'medium';
    confidenceFlags.taxAmount = taxDerived ? 'medium' : 'high';
  } else {
    confidenceFlags.subtotalExclTax =
      subtotalExclTax > 0 ? (subtotalDerived ? 'medium' : 'high') : 'low';
    confidenceFlags.taxAmount =
      taxAmount > 0
        ? taxDerived
          ? 'medium'
          : 'high'
        : taxRateType === 'exempt'
          ? 'high'
          : 'low';
  }

  // 6. Payment Method
  let paymentMethod: ExpensePaymentMethod = docType === 'invoice' ? 'unpaid' : 'other';
  if (/(クレジットカード|クレジット|カード|VISA|MASTER|JCB|AMEX)/i.test(compactAll)) {
    paymentMethod = 'card';
    confidenceFlags.paymentMethod = 'high';
  } else if (/(銀行振込|お振込|振込)/.test(compactAll)) {
    paymentMethod = 'bank_transfer';
    confidenceFlags.paymentMethod = 'high';
  } else if (/(電子マネー|QR|PayPay|Suica|PASMO|交通系)/i.test(compactAll)) {
    paymentMethod = 'e_money';
    confidenceFlags.paymentMethod = 'high';
  } else if (/(現金)/.test(compactAll)) {
    paymentMethod = 'cash';
    confidenceFlags.paymentMethod = 'high';
  } else if (docType === 'invoice' || /(未払)/.test(compactAll)) {
    paymentMethod = 'unpaid';
    confidenceFlags.paymentMethod = 'medium';
  } else {
    confidenceFlags.paymentMethod = 'low';
  }

  // 7. Account Category & Summary
  const cat = inferAccountCategory(compactAll);
  confidenceFlags.accountCategory = cat.confidence;

  const itemLine = lines.find((l) => /^(?:品\s*目|内\s*容|摘\s*要)\s*[:：]/.test(l));
  const summary = itemLine
    ? itemLine.replace(/^(?:品\s*目|内\s*容|摘\s*要)\s*[:：]\s*/, '').trim().slice(0, 140)
    : '';

  return {
    docType,
    issueDate,
    dueDate,
    vendorName,
    invoiceNumber,
    subtotalExclTax,
    taxAmount,
    taxRateType,
    subtotal8,
    tax8Amount,
    subtotal10,
    tax10Amount,
    totalInclTax,
    currency: 'JPY',
    paymentMethod,
    accountCategory: cat.category,
    summary,
    confidenceFlags,
    rawTextSnippet: compactAll.slice(0, 240),
  };
}
