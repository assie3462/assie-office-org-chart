import React from 'react';
const STEPS = ['企画（Jennifer）', '審査（Neon ｘ Floot）', '指令塔GO', '実行（Muse ，）', '社長GO（送る・払う時）', '報告'];
export const WorkflowPanel: React.FC = () => (
  <div className="space-y-1.5 text-xs text-white">
    <h3 className="font-bold">🔄 仕事の流れ図</h3>
    <div className="flex flex-wrap items-center gap-1">
      {STEPS.map((s, i) => (
        <span key={s} className="flex items-center gap-1">
          <span className="border rounded-lg px-2 py-1" style={{ borderColor: '#07B123' }}>{s}</span>
          {i < STEPS.length - 1 && <span>→</span>}
        </span>
      ))}
    </div>
  </div>
);
