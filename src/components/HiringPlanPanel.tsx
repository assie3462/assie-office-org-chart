import React, { useState } from 'react';
import { Plus, Trash2, Users } from 'lucide-react';
import {
  addMonthsToIso,
  calculateHireMonthlyCost,
  formatCurrency,
  type Department,
  type PlannedHire,
} from '../lib/financialModel';

interface HiringPlanPanelProps {
  hires: PlannedHire[];
  horizonMonths: number;
  startDateIso: string;
  payrollBurdenPercent: number;
  onAddHire: (hire: Omit<PlannedHire, 'id'>) => void;
  onUpdateHire: (id: string, patch: Partial<PlannedHire>) => void;
  onRemoveHire: (id: string) => void;
}

const DEPARTMENTS: Department[] = ['Engineering', 'Sales & GTM', 'Product', 'Operations'];

export const HiringPlanPanel: React.FC<HiringPlanPanelProps> = ({
  hires,
  horizonMonths,
  startDateIso,
  payrollBurdenPercent,
  onAddHire,
  onUpdateHire,
  onRemoveHire,
}) => {
  const [role, setRole] = useState('');
  const [department, setDepartment] = useState<Department>('Engineering');
  const [startMonth, setStartMonth] = useState<number>(3);
  const [annualSalary, setAnnualSalary] = useState<string>('150000');
  const [formError, setFormError] = useState<string | null>(null);

  const activeCount = hires.filter((h) => h.enabled).length;
  const totalIncrementalMonthly = hires
    .filter((h) => h.enabled)
    .reduce((sum, h) => sum + calculateHireMonthlyCost(h.annualSalary, payrollBurdenPercent), 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedRole = role.trim();
    const parsedSalary = parseFloat(annualSalary);

    if (!trimmedRole) {
      setFormError('Enter a role title before adding a planned hire.');
      return;
    }
    if (Number.isNaN(parsedSalary) || parsedSalary <= 0) {
      setFormError('Annual salary must be greater than $0.');
      return;
    }

    setFormError(null);
    onAddHire({
      role: trimmedRole,
      department,
      startMonth: Math.max(1, Math.min(36, startMonth)),
      annualSalary: parsedSalary,
      enabled: true,
    });
    setRole('');
  };

  const sortedHires = [...hires].sort((a, b) => a.startMonth - b.startMonth);

  return (
    <section
      id="hiring-plan"
      className="bg-white border border-slate-200 rounded-xl p-5"
      aria-labelledby="hiring-plan-heading"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <h2 id="hiring-plan-heading" className="text-base font-semibold text-slate-900">
            Planned Hires by Month
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Schedule future roles by start month · Includes {payrollBurdenPercent}% payroll tax &amp; benefits burden
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-600 font-mono-tabular">
          <span>{activeCount} active hires</span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span className="font-medium text-slate-900">
            +{formatCurrency(totalIncrementalMonthly)}/mo at full ramp
          </span>
        </div>
      </div>

      {/* Add Planned Hire Form */}
      <form noValidate onSubmit={handleSubmit} className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
        <div className="sm:col-span-4">
          <label htmlFor="hire-role-input" className="block text-xs font-medium text-slate-700 mb-1">
            Role Title
          </label>
          <input
            id="hire-role-input"
            type="text"
            placeholder="e.g. Staff Backend Engineer"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              if (formError) setFormError(null);
            }}
            className="w-full text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-900 focus:bg-white"
          />
        </div>

        <div className="sm:col-span-3">
          <label htmlFor="hire-dept-select" className="block text-xs font-medium text-slate-700 mb-1">
            Department
          </label>
          <select
            id="hire-dept-select"
            value={department}
            onChange={(e) => setDepartment(e.target.value as Department)}
            className="w-full text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-900 focus:bg-white"
          >
            {DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="hire-month-select" className="block text-xs font-medium text-slate-700 mb-1">
            Start Month
          </label>
          <select
            id="hire-month-select"
            value={startMonth}
            onChange={(e) => setStartMonth(Number(e.target.value))}
            className="w-full text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-900 focus:bg-white font-mono-tabular"
          >
            {Array.from({ length: horizonMonths }, (_, idx) => {
              const m = idx + 1;
              const dateMeta = addMonthsToIso(startDateIso, idx);
              return (
                <option key={m} value={m}>
                  Mo {m} ({dateMeta.label})
                </option>
              );
            })}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="hire-salary-input" className="block text-xs font-medium text-slate-700 mb-1">
            Annual Salary ($)
          </label>
          <input
            id="hire-salary-input"
            type="number"
            min={0}
            step={1000}
            value={annualSalary}
            onChange={(e) => {
              setAnnualSalary(e.target.value);
              if (formError) setFormError(null);
            }}
            className="w-full text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:border-slate-900 focus:bg-white font-mono-tabular"
          />
        </div>

        <div className="sm:col-span-1">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:border-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>
      </form>

      {formError && (
        <p role="alert" className="mt-2 text-xs text-red-700 font-medium">
          {formError}
        </p>
      )}

      {/* Hiring Schedule Table / Empty State */}
      {sortedHires.length === 0 ? (
        <div className="mt-5 border border-dashed border-slate-200 rounded-lg py-8 px-4 text-center">
          <Users className="w-5 h-5 text-slate-400 mx-auto mb-2" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-900">No planned hires scheduled</p>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Your model currently projects only your existing base team. Use the form above to schedule future hires by month.
          </p>
          <button
            type="button"
            onClick={() => document.getElementById('hire-role-input')?.focus()}
            className="mt-3 px-4 py-2 text-xs font-medium text-slate-900 bg-slate-100 hover:border-emerald-500 rounded-lg transition-colors cursor-pointer"
          >
            Add First Planned Hire
          </button>
        </div>
      ) : (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left border-collapse" data-testid="hiring-plan-table">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2 pr-3 w-8">Active</th>
                <th className="py-2 pr-4">Role &amp; Department</th>
                <th className="py-2 px-3">Start Month</th>
                <th className="py-2 px-3 text-right">Base Salary</th>
                <th className="py-2 px-3 text-right">Monthly Loaded</th>
                <th className="py-2 pl-3 text-right w-12">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {sortedHires.map((hire) => {
                const startMeta = addMonthsToIso(startDateIso, hire.startMonth - 1);
                const monthlyLoaded = calculateHireMonthlyCost(hire.annualSalary, payrollBurdenPercent);
                return (
                  <tr
                    key={hire.id}
                    className={`border border-transparent transition-colors hover:border-emerald-500 ${
                      !hire.enabled ? 'opacity-55' : ''
                    }`}
                  >
                    <td className="py-2.5 pr-3">
                      <input
                        type="checkbox"
                        checked={hire.enabled}
                        aria-label={`Toggle ${hire.role}`}
                        onChange={(e) => onUpdateHire(hire.id, { enabled: e.target.checked })}
                        className="w-4 h-4 accent-slate-900 rounded cursor-pointer"
                      />
                    </td>
                    <td className="py-2.5 pr-4">
                      <div className="font-medium text-slate-900">{hire.role}</div>
                      <div className="text-xs text-slate-500">{hire.department}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <select
                        aria-label={`Start month for ${hire.role}`}
                        value={hire.startMonth}
                        onChange={(e) => onUpdateHire(hire.id, { startMonth: Number(e.target.value) })}
                        className="text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-2 py-1 focus:outline-none focus:border-slate-900 font-mono-tabular"
                      >
                        {Array.from({ length: 36 }, (_, idx) => {
                          const m = idx + 1;
                          const dm = addMonthsToIso(startDateIso, idx);
                          return (
                            <option key={m} value={m}>
                              Mo {m} · {dm.label}
                            </option>
                          );
                        })}
                      </select>
                      <span className="sr-only">{startMeta.fullLabel}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-slate-700">
                      {formatCurrency(hire.annualSalary)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular font-medium text-slate-900">
                      {formatCurrency(monthlyLoaded)}/mo
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => onRemoveHire(hire.id)}
                        aria-label={`Delete ${hire.role}`}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:border-emerald-500 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
