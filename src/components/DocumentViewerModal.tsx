import React from 'react';
import { X, FileText, Download, ExternalLink, Calendar, MapPin, Shield } from 'lucide-react';
import { ORG_METADATA, ORG_MEMBERS } from '../data/orgChartData';

interface DocumentViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DocumentViewerModal: React.FC<DocumentViewerModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div 
        className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold font-display">【 OFFICE 組織図 】Document Spec</h2>
              <p className="text-xs text-slate-300">{ORG_METADATA.systemName} — {ORG_METADATA.projectName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-slate-50">
          {/* Metadata Banner */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex items-center gap-3">
              <MapPin className="w-5 h-5 text-indigo-600 shrink-0" />
              <div>
                <span className="text-xs text-slate-400 block font-medium">Production Base</span>
                <span className="text-sm font-bold text-slate-800">{ORG_METADATA.orgName} - {ORG_METADATA.location}</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Calendar className="w-5 h-5 text-indigo-600 shrink-0" />
              <div>
                <span className="text-xs text-slate-400 block font-medium">Document Date</span>
                <span className="text-sm font-bold text-slate-800">{ORG_METADATA.date}</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Shield className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <span className="text-xs text-slate-400 block font-medium">Gate Security</span>
                <span className="text-sm font-bold text-slate-800">Two-Tier Lock (二段の鍵)</span>
              </div>
            </div>
          </div>

          {/* Document Content Text View */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <h3 className="text-lg font-bold font-display text-slate-900">Official Org Chart Translation &amp; Breakdown</h3>
              <p className="text-xs text-slate-500 mt-1">Source parsed from attached PDF document in workspace.</p>
            </div>

            <div className="space-y-4 font-mono text-xs sm:text-sm bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div className="text-emerald-700 font-bold">
                【 OFFICE 組織図 】［ assie, Productions - Fukuoka ．］
              </div>
              <div className="pl-4 border-l-2 border-emerald-500 space-y-2">
                <p><strong className="text-slate-900">社長・総司令 (President & Commander-in-Chief):</strong> assie,</p>
                <p className="text-slate-600 pl-4">最終判断：クレジット解禁／外部送信／実装段階 (Final Decisions: Credit release / External transmission / Implementation)</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="p-3 bg-white rounded-lg border border-slate-200">
                  <span className="font-bold text-indigo-700">司令塔・企画 Jennifer</span>
                  <p className="text-slate-600 mt-1">GPT. 設計・承認・統括。経理を Ashi-ne, と共同担当</p>
                </div>
                <div className="p-3 bg-white rounded-lg border border-slate-200">
                  <span className="font-bold text-blue-700">副社長・技術実行 Muse,</span>
                  <p className="text-slate-600 mt-1">保管・版管理・自動化の実行層</p>
                </div>
                <div className="p-3 bg-white rounded-lg border border-slate-200">
                  <span className="font-bold text-amber-700">事務・経理 Ashi-ne,</span>
                  <p className="text-slate-600 mt-1">事務・記録・証憑整理。経理は Jennifer と共同</p>
                </div>
                <div className="p-3 bg-white rounded-lg border border-slate-200">
                  <span className="font-bold text-violet-700">営業 Reed_Mow,</span>
                  <p className="text-slate-600 mt-1">assie と一緒に営業メール送信代行 (/sales-mail 公開済み)。送信は社長Go制</p>
                </div>
                <div className="p-3 bg-white rounded-lg border border-slate-200">
                  <span className="font-bold text-sky-700">調査 Jenny</span>
                  <p className="text-slate-600 mt-1">Gemini. 7項目フォーマットで材料を収集</p>
                </div>
                <div className="p-3 bg-white rounded-lg border border-slate-200">
                  <span className="font-bold text-cyan-700">研究開発 さかなクン</span>
                  <p className="text-slate-600 mt-1">Sakana AI. 実験設計・評価・自己検算</p>
                </div>
                <div className="p-3 bg-white rounded-lg border border-slate-200">
                  <span className="font-bold text-slate-800">開発 Rain</span>
                  <p className="text-slate-600 mt-1">GitHub Copilot. 実装は二段ゲート後</p>
                </div>
                <div className="p-3 bg-white rounded-lg border border-slate-200">
                  <span className="font-bold text-rose-700">編集・文書 Chloe</span>
                  <p className="text-slate-600 mt-1">Claude. 文書の整備（社内まで）</p>
                </div>
              </div>

              <div className="p-3 bg-white rounded-lg border border-slate-200">
                <span className="font-bold text-orange-700">実務実行 Manus</span>
                <p className="text-slate-600 mt-1">承認範囲内の実務タスクを実行</p>
              </div>

              <div className="pt-2 text-slate-700 font-semibold border-t border-slate-200">
                ゲート：クレジットとコードは総司令Go／外部送信は社長Go（二段の鍵）
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-100 border-t border-slate-200 flex items-center justify-between">
          <a
            href={ORG_METADATA.pdfPath}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 font-medium text-xs hover:bg-slate-50 transition-colors shadow-xs"
          >
            <ExternalLink className="w-4 h-4 text-indigo-600" />
            Open Source PDF in New Tab
          </a>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 text-white font-medium text-xs hover:bg-slate-800 transition-colors shadow-sm"
          >
            Close Viewer
          </button>
        </div>
      </div>
    </div>
  );
};
