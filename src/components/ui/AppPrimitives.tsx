import React, { type ReactNode } from 'react';

export type SemanticTone = 'slate' | 'blue' | 'green' | 'amber' | 'red' | 'indigo';

export function StatusBadge({ tone = 'slate', label }: { tone?: SemanticTone; label: string }) {
  const styles: Record<SemanticTone, string> = {
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
    blue: 'bg-blue-50 text-blue-700 border-blue-200',
    green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-800 border-amber-200',
    red: 'bg-rose-50 text-rose-700 border-rose-200',
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  };
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${styles[tone]}`}>{label}</span>;
}

export function NoticeBanner({ type = 'info', onDismiss, children }: {
  type?: 'info' | 'ok' | 'success' | 'warn' | 'error' | 'err';
  onDismiss?: () => void;
  children: ReactNode;
}) {
  const style = type === 'warn' ? 'border-amber-200 bg-amber-50 text-amber-900'
    : type === 'error' || type === 'err' ? 'border-rose-200 bg-rose-50 text-rose-900'
    : type === 'ok' || type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
    : 'border-blue-200 bg-blue-50 text-blue-900';
  return <div role="status" className={`rounded-lg border px-3 py-2 text-xs ${style}`}>
    <div className="flex items-start justify-between gap-2"><div>{children}</div>
      {onDismiss && <button type="button" onClick={onDismiss} className="shrink-0 font-bold" aria-label="閉じる">×</button>}
    </div>
  </div>;
}

export function PageHeader({ eyebrow, title, description, badges, secondaryActions, primaryAction }: {
  eyebrow?: string; title: string; description?: string; badges?: ReactNode;
  secondaryActions?: ReactNode; primaryAction?: ReactNode;
}) {
  return <header className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-wide text-indigo-600">{eyebrow}</p>
        <h2 className="mt-1 text-lg font-bold text-slate-900">{title}</h2>
        {description && <p className="mt-1 text-xs leading-relaxed text-slate-600">{description}</p>}
        {badges && <div className="mt-2 flex flex-wrap gap-1.5">{badges}</div>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{secondaryActions}{primaryAction}</div>
    </div>
  </header>;
}

export function EmptyState({ icon, title, description, action }: {
  icon?: ReactNode; title: string; description?: string; action?: ReactNode;
}) {
  return <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
    {icon && <div className="text-slate-400">{icon}</div>}
    <h3 className="text-sm font-bold text-slate-800">{title}</h3>
    {description && <p className="max-w-xl text-xs text-slate-500">{description}</p>}
    {action && <div className="mt-2">{action}</div>}
  </div>;
}

export function StepStrip({ steps }: { steps: string[] }) {
  return <ol className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600">
    {steps.map((step, index) => <li key={step} className="rounded-full bg-slate-100 px-2.5 py-1">{index + 1}. {step}</li>)}
  </ol>;
}
