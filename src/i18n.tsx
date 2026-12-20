import React, { createContext, useContext, type ReactNode } from 'react';
import { translateJaToEn } from './utils/domI18n';

export type UiLanguage = 'ja' | 'en';
const messages: Record<string, { ja: string; en: string }> = {
  orgChart: { ja: '組織図', en: 'Organization Chart' },
  president: { ja: '社長・総司令', en: 'President & Commander-in-Chief' },
  active: { ja: '稼働中', en: 'Active' },
  attendance: { ja: '出退勤', en: 'Attendance' },
  operationsMonitor: { ja: '稼働モニター', en: 'Operations Monitor' },
  accounting: { ja: '決算・申告・資金管理', en: 'Accounting, Tax Filing & Cash Management' },
  documents: { ja: '書類添付・承認', en: 'Documents & Approval' },
  viewer: { ja: '閲覧者', en: 'Viewer' }, sales: { ja: '営業', en: 'Sales' },
  research: { ja: '調査', en: 'Research' }, development: { ja: '開発', en: 'Development' },
  researchDevelopment: { ja: '研究開発', en: 'Research & Development' },
  editing: { ja: '編集・文書', en: 'Editing & Documentation' },
  administrationAccounting: { ja: '事務・経理', en: 'Administration & Accounting' },
  strategyPlanning: { ja: '司令塔・企画', en: 'Strategy & Planning' },
  vicePresidentTechnical: { ja: '副社長・技術実行', en: 'Vice President & Technical Execution' },
  operationsExecution: { ja: '実務実行', en: 'Operations Execution' },
  internalAuditExecution: { ja: '内部監査／実務実行', en: 'Internal Audit / Operations Execution' },
  monthlyRevenueTarget: { ja: '毎月の売上目標：20万円', en: 'Monthly Revenue Target: ¥200,000' },
  achievement275: { ja: '達成率275%', en: 'Achievement: 275%' },
  items: { ja: '件', en: 'items' }, pinned: { ja: '固定中', en: 'Pinned' },
  internalUseOnly: { ja: '社内業務専用', en: 'For internal business use only' },
};
const LanguageContext = createContext<UiLanguage>('ja');
export function LanguageProvider({ language, children }: { language: UiLanguage; children: ReactNode }) {
  return <LanguageContext.Provider value={language}>{children}</LanguageContext.Provider>;
}
export function useLanguage() { return useContext(LanguageContext); }
export function useTranslation() {
  const language = useLanguage();
  return (key: string, fallback?: string) => messages[key]?.[language] ?? fallback ?? key;
}
/**
 * React直接レンダリング用: tx('日本語') は JAで原文、ENで辞書訳を返す。
 * DOM翻訳(observeDomLanguage)の段階廃止のため、新規/移行済みコンポーネントはこれを使う。
 */
export function useTx() {
  const language = useLanguage();
  return (ja: string) => (language === 'en' ? translateJaToEn(ja) : ja);
}
export function txFor(language: UiLanguage, ja: string): string {
  return language === 'en' ? translateJaToEn(ja) : ja;
}
