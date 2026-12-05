import React, { useState } from 'react';
import { GATE_RULES } from '../data/orgChartData';
import { ShieldCheck, Lock, CheckCircle2, Play, RefreshCw, AlertCircle, ArrowRight } from 'lucide-react';

export const GateSimulator: React.FC = () => {
  const [selectedScenario, setSelectedScenario] = useState<string>('gate-credit');
  const [step, setStep] = useState<'idle' | 'submitted' | 'commander-approved' | 'president-approved' | 'executed'>('idle');
  const [logMessages, setLogMessages] = useState<string[]>([]);

  const currentGate = GATE_RULES.find((g) => g.id === selectedScenario) || GATE_RULES[0];

  const handleStartSimulation = () => {
    setStep('submitted');
    setLogMessages([`[${new Date().toLocaleTimeString()}] Request initiated for: ${currentGate.gateName}`]);

    setTimeout(() => {
      setStep('commander-approved');
      setLogMessages((prev) => [
        ...prev,
        `[${new Date().toLocaleTimeString()}] Jennifer (Commander & Planning) reviewed request. Passed internal checks.`
      ]);
    }, 900);

    setTimeout(() => {
      setStep('president-approved');
      setLogMessages((prev) => [
        ...prev,
        `[${new Date().toLocaleTimeString()}] Required Gate Triggered: ${currentGate.requiredApproval}. Waiting for President Assie authorization...`
      ]);
    }, 1800);

    setTimeout(() => {
      setStep('executed');
      setLogMessages((prev) => [
        ...prev,
        `[${new Date().toLocaleTimeString()}] 🟢 Authorization Granted! Two-Tier Gate successfully unlocked. Execution completed successfully.`
      ]);
    }, 2800);
  };

  const handleReset = () => {
    setStep('idle');
    setLogMessages([]);
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 md:p-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold uppercase tracking-wider mb-2">
            <Lock className="w-3.5 h-3.5" />
            二段の鍵 (Two-Tier Gate Security System)
          </div>
          <h3 className="text-2xl font-bold font-display text-slate-900">Gate &amp; Workflow Simulator</h3>
          <p className="text-slate-600 text-sm mt-1">
            Test and simulate the rigorous authorization gates for credits, code implementations, and external transmissions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {GATE_RULES.map((rule) => (
            <button
              key={rule.id}
              onClick={() => {
                setSelectedScenario(rule.id);
                handleReset();
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                selectedScenario === rule.id
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {rule.gateName.split(' ')[0]}
            </button>
          ))}
        </div>
      </div>

      {/* Current Scenario Info */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-slate-50 p-5 rounded-xl border border-slate-200/80 flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Selected Gate</span>
            <h4 className="text-lg font-bold font-display text-slate-900 mt-1">{currentGate.gateName}</h4>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">{currentGate.description}</p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-200/60 text-xs text-slate-500 font-medium">
            Scope: {currentGate.targetScope}
          </div>
        </div>

        <div className="bg-slate-50 p-5 rounded-xl border border-slate-200/80 flex flex-col justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Required Approval</span>
            <div className="flex items-center gap-2 mt-1">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              <h4 className="text-base font-bold font-display text-slate-900">{currentGate.requiredApproval}</h4>
            </div>
            <p className="text-xs text-slate-600 mt-2">
              Mandatory dual-key compliance protocol before operational execution.
            </p>
          </div>
          <div className="mt-4">
            {step === 'idle' ? (
              <button
                onClick={handleStartSimulation}
                className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors shadow-sm flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                Simulate Workflow
              </button>
            ) : (
              <button
                onClick={handleReset}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-200 text-slate-800 text-sm font-semibold hover:bg-slate-300 transition-colors flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                Reset Simulation
              </button>
            )}
          </div>
        </div>

        {/* Live Status Tracker */}
        <div className="bg-slate-900 text-white p-5 rounded-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Live Status</span>
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  step === 'executed'
                    ? 'bg-emerald-400 animate-pulse'
                    : step !== 'idle'
                    ? 'bg-amber-400 animate-ping'
                    : 'bg-slate-600'
                }`}
              />
            </div>
            <div className="text-sm font-semibold font-display">
              {step === 'idle' && 'Ready to initiate workflow'}
              {step === 'submitted' && '1. Request submitted to Jennifer...'}
              {step === 'commander-approved' && '2. Internal planning review passed'}
              {step === 'president-approved' && '3. Awaiting President assie Go...'}
              {step === 'executed' && '4. Approved & Executed successfully!'}
            </div>
            <div className="mt-3 space-y-1.5 max-h-24 overflow-y-auto text-xs font-mono text-slate-300">
              {logMessages.map((msg, i) => (
                <div key={i}>{msg}</div>
              ))}
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-white/10 text-[11px] text-slate-400 flex justify-between items-center">
            <span>Project Universal Jennifer</span>
            <span className="text-emerald-400 font-bold">Secure</span>
          </div>
        </div>
      </div>
    </div>
  );
};
