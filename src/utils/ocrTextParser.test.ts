import test from 'node:test';
import assert from 'node:assert/strict';
import { parseExpenseFromOcrText } from './ocrTextParser';

test('parses Japanese mixed-tax receipt OCR text accurately', () => {
  const sample = `
    領 収 書
    （動作確認用デモ見本・合成画像）
    発行日: 2026-12-15
    発行元: 博多ステーショナリー株式会社
    登録番号: T9876543210987
    品目: コピー用紙 A4 x2  ¥1,100 (10%)
    品目: 会議用お茶・菓子  ¥1,080 (8%)
    税抜小計(10%): ¥1,000  税: ¥100
    税抜小計(8%): ¥1,000  税: ¥80
    税抜金額: ¥2,000
    消費税: ¥180
    合計金額(税込): ¥2,180
    お支払方法: クレジットカード（支払済）
  `;

  const parsed = parseExpenseFromOcrText(sample);
  assert.equal(parsed.docType, 'receipt');
  assert.equal(parsed.issueDate, '2026-12-15');
  assert.equal(parsed.vendorName, '博多ステーショナリー株式会社');
  assert.equal(parsed.invoiceNumber, 'T9876543210987');
  assert.equal(parsed.taxRateType, 'mixed');
  assert.equal(parsed.subtotal10, 1000);
  assert.equal(parsed.tax10Amount, 100);
  assert.equal(parsed.subtotal8, 1000);
  assert.equal(parsed.tax8Amount, 80);
  assert.equal(parsed.subtotalExclTax, 2000);
  assert.equal(parsed.taxAmount, 180);
  assert.equal(parsed.totalInclTax, 2180);
  assert.equal(parsed.paymentMethod, 'card');
  assert.equal(parsed.confidenceFlags.issueDate, 'high');
  assert.equal(parsed.confidenceFlags.vendorName, 'high');
  assert.equal(parsed.confidenceFlags.totalInclTax, 'high');
});

test('parses Japanese invoice OCR text including due date, Reiwa date, and bank transfer', () => {
  const sample = `
    御 請 求 書
    発行日: 令和8年12月10日
    支払期限: 2026/12/31
    発行元: 福岡クラウド印刷株式会社
    登録番号: T1234-5678-90123
    品目: 医療福祉パンフレット印刷 1式
    税抜金額: ¥50,000
    消費税(10%): ¥5,000
    合計金額(税込): ¥55,000
    お支払方法: 銀行振込（未払）
  `;

  const parsed = parseExpenseFromOcrText(sample);
  assert.equal(parsed.docType, 'invoice');
  assert.equal(parsed.issueDate, '2026-12-10');
  assert.equal(parsed.dueDate, '2026-12-31');
  assert.equal(parsed.vendorName, '福岡クラウド印刷株式会社');
  assert.equal(parsed.invoiceNumber, 'T1234567890123');
  assert.equal(parsed.taxRateType, '10');
  assert.equal(parsed.subtotalExclTax, 50000);
  assert.equal(parsed.taxAmount, 5000);
  assert.equal(parsed.totalInclTax, 55000);
  assert.equal(parsed.paymentMethod, 'bank_transfer');
  assert.equal(parsed.accountCategory, '外注費');
  assert.equal(parsed.confidenceFlags.dueDate, 'high');
});

test('marks unreadable fields as low confidence and derives tax from total when omitted', () => {
  const noisy = `
    お買い上げありがとうございます
    タクシー代
    合計 ￥3,300
    10%対象
    現金
  `;

  const parsed = parseExpenseFromOcrText(noisy);
  assert.equal(parsed.issueDate, '');
  assert.equal(parsed.confidenceFlags.issueDate, 'low');
  assert.equal(parsed.vendorName, '');
  assert.equal(parsed.confidenceFlags.vendorName, 'low');
  assert.equal(parsed.totalInclTax, 3300);
  assert.equal(parsed.taxRateType, '10');
  assert.equal(parsed.subtotalExclTax, 3000);
  assert.equal(parsed.taxAmount, 300);
  assert.equal(parsed.paymentMethod, 'cash');
  assert.equal(parsed.accountCategory, '旅費交通費');
});

test('derives subtotalExclTax with medium confidence when only totalInclTax and taxAmount are parsed', () => {
  const partialInvoice = `
    請 求 書
    発行日: 2026-12-10
    支払期限: 2026-12-31
    発行元: 福岡クラウド印刷株式会社
    登録番号: T1234567890123
    消費税(10%): ¥5,000
    合計金額(税込): ¥55,000
  `;

  const parsed = parseExpenseFromOcrText(partialInvoice);
  assert.equal(parsed.totalInclTax, 55000);
  assert.equal(parsed.taxAmount, 5000);
  assert.equal(parsed.subtotalExclTax, 50000);
  assert.equal(parsed.confidenceFlags.subtotalExclTax, 'medium');
  assert.equal(parsed.confidenceFlags.taxAmount, 'high');
});

test('reconciles mixed-tax demo receipt when OCR corrupts total line and omits 8%/10% breakdown colons/taxes', () => {
  const corruptedTesseractSample = `
    領収書
    発行日: 2026-12-15
    発行元: 博多ステーショナリー株式会社
    登録番号: T9876543210987
    税抜小計(10%): \\1,000 税
    税抜小計(8%): Y1,000 税
    税抜金額: ¥2,000
    消費税: ¥180
    税合計: ¥180
    合計金額(税込): ¥2, 180
    お支払方法: クレジットカード（支払済）
  `;

  const parsed = parseExpenseFromOcrText(corruptedTesseractSample);
  assert.equal(parsed.taxRateType, 'mixed');
  assert.equal(parsed.subtotal10, 1000);
  assert.equal(parsed.tax10Amount, 100);
  assert.equal(parsed.subtotal8, 1000);
  assert.equal(parsed.tax8Amount, 80);
  assert.equal(parsed.subtotalExclTax, 2000);
  assert.equal(parsed.taxAmount, 180);
  assert.equal(parsed.totalInclTax, 2180);
  assert.equal(parsed.confidenceFlags.tax10Amount, 'medium');
  assert.equal(parsed.confidenceFlags.tax8Amount, 'medium');
});

test('replaces impossible totalInclTax (¥180 <= taxAmount) with subtotal + tax and marks medium confidence', () => {
  const impossibleTotalSample = `
    領収書
    発行日: 2026-12-15
    発行元: 博多ステーショナリー株式会社
    登録番号: T9876543210987
    税抜小計(10%) ¥1,000 税 ¥100
    税抜小計(8%) ¥1,000 税 ¥80
    税抜金額: ¥2,000
    消費税: ¥180
    合計金額(税込): ¥180
  `;

  const parsed = parseExpenseFromOcrText(impossibleTotalSample);
  assert.equal(parsed.subtotalExclTax, 2000);
  assert.equal(parsed.taxAmount, 180);
  assert.equal(parsed.totalInclTax, 2180);
  assert.equal(parsed.tax10Amount, 100);
  assert.equal(parsed.tax8Amount, 80);
  assert.equal(parsed.confidenceFlags.totalInclTax, 'medium');
});
