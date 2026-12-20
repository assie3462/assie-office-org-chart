import React, { useState } from 'react';
import { useTx } from '../i18n';
import { GATE_RULES } from '../data/orgChartData';
import { ShieldCheck, Lock, Play, RefreshCw } from 'lucide-react';

export const GateSimulator: React.FC = () => {
  const tx = useTx();
  const [selectedScenario, setSelectedScenario] = useState<string>('gate-credit');
  const [step, setStep] = useState<'idle' | 'submitted' | 'commander-approved' | 'president-approved' | 'executed'>('idle');
  const [logMessages, setLogMessages] = useState<string[]>([]);

  const currentGate = GATE_RULES.find((g) => g.id === selectedScenario) || GATE_RULES[0];

  const handleStartSimulation = () => {
    setStep('submitted');
    setLogMessages([`[${new Date().toLocaleTimeString('ja-JP')}] 申請開始: ${currentGate.gateName}`]);

    setTimeout(() => {
      setStep('commander-approved');
      setLogMessages((prev) => [
        ...prev,
        `[${new Date().toLocaleTimeString('ja-JP')}] Jennifer（司令塔・企画）が内容とリスクを一次点検しました。`,
      ]);
    }, 800);

    setTimeout(() => {
      setStep('president-approved');
      setLogMessages((prev) => [
        ...prev,
        `[${new Date().toLocaleTimeString('ja-JP')}] 必須ゲート判定: ${currentGate.requiredApproval} の承認待機中...`,
      ]);
    }, 1600);

    setTimeout(() => {
      setStep('executed');
      setLogMessages((prev) => [
        ...prev,
        `[${new Date().toLocaleTimeString('ja-JP')}] 🟢 二段の鍵を解除しました。処理が安全に完了しました。`,
      ]);
    }, 2400);
  };

  const handleReset = () => {
    setStep('idle');
    setLogMessages([]);
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold tracking-wider">
            <Lock className="w-3.5 h-3.5" />
{tx("二段の鍵（安全承認ゲート）")}
</div>
          <h3 className="text-lg sm:text-xl font-bold font-display text-slate-900">{tx("承認ゲート・シミュレーター")}</h3>
          <p className="text-slate-600 text-xs leading-snug">
{tx("クレジット解禁・実装反映（総司令Go）と外部メール送信（社長Go）の二段階承認フローを確認できます。")}
</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {GATE_RULES.map((rule) => (
            <button
              key={rule.id}
              type="button"
              onClick={() => {
                setSelectedScenario(rule.id);
                handleReset();
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                selectedScenario === rule.id
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {rule.gateName}
            </button>
          ))}
        </div>
      </div>

      {/* Current Scenario Info */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-slate-50 p-5 rounded-xl border border-slate-200/80 flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold tracking-wider text-slate-400">{tx("選択中の承認ゲート")}</span>
            <h4 className="text-lg font-bold font-display text-slate-900 mt-1">{currentGate.gateName}</h4>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">{currentGate.description}</p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-200/60 text-xs text-slate-500 font-medium">
            対象範囲: {currentGate.targetScope}
          </div>
        </div>

        <div className="bg-slate-50 p-5 rounded-xl border border-slate-200/80 flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold tracking-wider text-slate-400">{tx("必要な最終承認")}</span>
            <div className="flex items-center gap-2 mt-1">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              <h4 className="text-base font-bold font-display text-slate-900">{currentGate.requiredApproval}</h4>
            </div>
            <p className="text-xs text-slate-600 mt-2">
{tx("事故や誤課金・誤送信を防ぐため、本番実行前に必ず二段階の承認ゲートを通過させます。")}
</p>
          </div>
          <div className="mt-4">
            {step === 'idle' ? (
              <button
                type="button"
                onClick={handleStartSimulation}
                className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors shadow-sm flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
{tx("承認フローを実行テスト")}
</button>
            ) : (
              <button
                type="button"
                onClick={handleReset}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-200 text-slate-800 text-sm font-semibold hover:bg-slate-300 transition-colors flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
{tx("シミュレーションをリセット")}
</button>
            )}
          </div>
        </div>

        {/* Live Status Tracker */}
        <div className="bg-slate-900 text-white p-5 rounded-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold tracking-wider text-slate-400">{tx("進行ステータス")}</span>
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  step === 'executed'
                    ? 'bg-emerald-400'
                    : step !== 'idle'
                    ? 'bg-amber-400'
                    : 'bg-slate-600'
                }`}
              />
            </div>
            <div className="text-sm font-semibold font-display">
              {step === 'idle' && '待機中（開始ボタンを押してください）'}
              {step === 'submitted' && '1. Jennifer へ承認申請を送信中...'}
              {step === 'commander-approved' && '2. 企画・内部点検を完了'}
              {step === 'president-approved' && '3. 社長 あっしぃ , の最終 Go を確認中...'}
              {step === 'executed' && '4. 二段承認完了・安全に実行済み'}
            </div>
            <div className="mt-3 space-y-1.5 max-h-28 overflow-y-auto text-xs font-mono text-slate-300">
              {logMessages.map((msg, i) => (
                <div key={i}>{msg}</div>
              ))}
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-white/10 text-[11px] text-slate-400 flex justify-between items-center">
            <span>［ assie , Productions - Fukuoka . ］</span>
            <span className="text-emerald-400 font-bold">{tx("保護有効")}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
