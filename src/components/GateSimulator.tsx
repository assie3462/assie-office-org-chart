import React, { useEffect, useState } from 'react';
import { useTx } from '../i18n';
import { GATE_RULES } from '../data/orgChartData';
import { ShieldCheck, Lock, CheckCircle2, Ban, Download, Trash2, ClipboardCheck } from 'lucide-react';
import { pushJenniferNotice } from '../utils/jenniferInbox';

type GateDecisionType = 'commander_review' | 'commander_go' | 'president_go' | 'hold';

interface GateDecisionRecord {
  id: string;
  gateId: string;
  gateName: string;
  subject: string;
  decision: GateDecisionType;
  actor: string;
  memo: string;
  decidedAt: string;
}

const STORAGE_KEY = 'assie-office-gate-decisions-v1';

const DECISION_META: Record<GateDecisionType, { label: string; badgeClass: string }> = {
  commander_review: { label: '一次点検済（Jennifer）', badgeClass: 'bg-sky-100 text-sky-900 border-sky-200' },
  commander_go: { label: '総司令Go（承認）', badgeClass: 'bg-cyan-100 text-cyan-900 border-cyan-300' },
  president_go: { label: '社長Go（最終承認）', badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
  hold: { label: '停止・差戻し', badgeClass: 'bg-rose-100 text-rose-900 border-rose-200' },
};

function loadDecisions(): GateDecisionRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const GateSimulator: React.FC = () => {
  const tx = useTx();
  const [selectedScenario, setSelectedScenario] = useState<string>(GATE_RULES[0]?.id || 'gate-credit');
  const [subject, setSubject] = useState('');
  const [actor, setActor] = useState('あっしぃ ,');
  const [memo, setMemo] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [records, setRecords] = useState<GateDecisionRecord[]>(() => loadDecisions());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, 200)));
    } catch {
      // Ignore storage quota errors
    }
  }, [records]);

  const currentGate = GATE_RULES.find((g) => g.id === selectedScenario) || GATE_RULES[0];

  const handleRecordDecision = (decision: GateDecisionType) => {
    const cleanSubject = subject.trim();
    if (!cleanSubject) {
      setFeedback('件名・対象作業を入力してください。');
      return;
    }
    const now = new Date();
    const record: GateDecisionRecord = {
      id: `gate_${now.getTime()}_${Math.random().toString(36).slice(2, 6)}`,
      gateId: currentGate.id,
      gateName: currentGate.gateName,
      subject: cleanSubject,
      decision,
      actor: actor.trim() || '未記入',
      memo: memo.trim(),
      decidedAt: now.toLocaleString('ja-JP'),
    };
    setRecords((prev) => [record, ...prev]);
    pushJenniferNotice({
      kind: decision,
      source: `承認ゲート管理台帳（${currentGate.gateName}）`,
      title: cleanSubject,
      actor: actor.trim() || '未記入',
      detail: memo.trim() || undefined,
    });
    setSubject('');
    setMemo('');
    setFeedback(`「${DECISION_META[decision].label}」を記録し、Jennifer ，AI 相談室へメッセージを送信しました。`);
  };

  const handleDelete = (id: string) => {
    setRecords((prev) => prev.filter((r) => r.id !== id));
  };

  const handleExportCsv = () => {
    const escapeCell = (v: string) => {
      const neutralized = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
      return /[",\n]/.test(neutralized) ? `"${neutralized.replace(/"/g, '""')}"` : neutralized;
    };
    const header = ['id', 'decidedAt', 'gateName', 'subject', 'decision', 'actor', 'memo'];
    const rows = records.map((r) =>
      [r.id, r.decidedAt, r.gateName, r.subject, DECISION_META[r.decision].label, r.actor, r.memo]
        .map(escapeCell)
        .join(',')
    );
    const csv = '\uFEFF' + [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gate-approvals-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const approvedCount = records.filter((r) => r.decision === 'commander_go' || r.decision === 'president_go').length;
  const holdCount = records.filter((r) => r.decision === 'hold').length;

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold tracking-wider">
            <Lock className="w-3.5 h-3.5" />
            {tx("二段の鍵（安全承認ゲート）")}
          </div>
          <h3 className="text-lg sm:text-xl font-bold font-display text-slate-900">
            {tx("承認ゲート管理台帳")}
          </h3>
          <p className="text-slate-600 text-xs leading-snug">
            {tx("クレジット解禁・実装反映（総司令Go）や外部メール送信（社長Go）の実判断を記録・保管します。")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {GATE_RULES.map((rule) => (
            <button
              key={rule.id}
              type="button"
              onClick={() => {
                setSelectedScenario(rule.id);
                setFeedback(null);
              }}
              className={`px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                selectedScenario === rule.id
                  ? 'bg-slate-900 border-emerald-500 text-white shadow-sm hover:border-emerald-400'
                  : 'bg-slate-100 border-transparent text-slate-600 hover:border-emerald-500'
              }`}
            >
              {rule.gateName}
            </button>
          ))}
        </div>
      </div>

      {/* Gate Info & Real Decision Form */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-slate-50 p-5 rounded-xl border border-slate-200/80 flex flex-col justify-between space-y-3">
          <div>
            <span className="text-xs font-bold tracking-wider text-slate-400">{tx("選択中の承認ゲート")}</span>
            <h4 className="text-lg font-bold font-display text-slate-900 mt-1">{currentGate.gateName}</h4>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">{currentGate.description}</p>
            <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{tx("必要な最終承認")}: {currentGate.requiredApproval}</span>
            </div>
          </div>
          <div className="pt-3 border-t border-slate-200/60 text-xs text-slate-500 font-medium">
            {tx("対象範囲")}: {currentGate.targetScope}
          </div>
        </div>

        <div className="lg:col-span-2 bg-slate-50 p-5 rounded-xl border border-slate-200/80 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1 text-xs">
              <span className="font-bold text-slate-700">{tx("件名・対象作業")} *</span>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={tx("例：office-org-chart 統合プッシュ確認")}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-bold text-slate-700">{tx("判断者・確認者")}</span>
              <input
                type="text"
                value={actor}
                onChange={(e) => setActor(e.target.value)}
                placeholder={tx("例：あっしぃ ,")}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </label>
          </div>
          <label className="block space-y-1 text-xs">
            <span className="font-bold text-slate-700">{tx("確認内容・理由メモ")}</span>
            <textarea
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              rows={2}
              placeholder={tx("宛先・金額・影響範囲・バックアップ確認などの根拠を記入")}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </label>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleRecordDecision('commander_review')}
              className="min-h-[38px] px-3.5 rounded-lg bg-sky-600 hover:border-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              {tx("一次点検済を記録")}
            </button>
            <button
              type="button"
              onClick={() => handleRecordDecision('commander_go')}
              className="min-h-[38px] px-3.5 rounded-lg bg-cyan-600 hover:border-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {tx("総司令Goを記録")}
            </button>
            <button
              type="button"
              onClick={() => handleRecordDecision('president_go')}
              className="min-h-[38px] px-3.5 rounded-lg bg-emerald-600 hover:border-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {tx("社長Goを記録")}
            </button>
            <button
              type="button"
              onClick={() => handleRecordDecision('hold')}
              className="min-h-[38px] px-3.5 rounded-lg bg-rose-600 hover:border-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Ban className="w-3.5 h-3.5" />
              {tx("停止・差戻しを記録")}
            </button>
          </div>
          {feedback && (
            <p className="text-xs font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-lg px-3 py-1.5">
              {feedback}
            </p>
          )}
        </div>
      </div>

      {/* Real Decision History Ledger */}
      <div className="space-y-3 border-t border-slate-100 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <h4 className="font-bold text-slate-900">{tx("承認ゲート記録履歴")}</h4>
            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold tabular-nums">
              全 {records.length}件
            </span>
            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-bold tabular-nums">
              Go承認 {approvedCount}件
            </span>
            <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-800 font-bold tabular-nums">
              停止 {holdCount}件
            </span>
          </div>
          {records.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:border-emerald-500 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {tx("承認履歴CSV")}
            </button>
          )}
        </div>

        {records.length === 0 ? (
          <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-xl p-4 text-center">
            {tx("まだ承認記録はありません。上のフォームから実際の判断を記録すると、ここに履歴として保存されます。")}
          </p>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {records.map((rec) => {
              const meta = DECISION_META[rec.decision];
              return (
                <div
                  key={rec.id}
                  className="p-3 rounded-xl border border-slate-200 hover:border-emerald-500 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${meta.badgeClass}`}>
                        {meta.label}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                        {rec.gateName}
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono tabular-nums">{rec.decidedAt}</span>
                    </div>
                    <div className="font-bold text-slate-900 break-anywhere">{rec.subject}</div>
                    <div className="text-[11px] text-slate-600 break-anywhere">
                      判断者: {rec.actor}
                      {rec.memo ? ` ／ ${rec.memo}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(rec.id)}
                    aria-label={tx("記録を削除")}
                    className="self-end sm:self-center p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:border-emerald-500 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
