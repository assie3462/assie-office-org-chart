import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Columns,
  Download,
  Edit2,
  ExternalLink,
  FileSpreadsheet,
  Filter,
  Layers,
  MessageSquare,
  MoreVertical,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Share2,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import type {
  ApprovalDocument,
  AttendanceRecord,
  ExpenseRecord,
  KintoneSyncConfig,
  LedgerApp,
  LedgerComment,
  LedgerField,
  LedgerRecord,
  WebLead,
  WorkspaceRole,
} from '../types/cloud';
import {
  checkLedgerPermissions,
  createDefaultLedgerTemplates,
  evaluateCalculatedField,
  exportLedgerRecordsToCsv,
  generateRecordChanges,
  parseLedgerRecordsFromCsv,
  syncApprovalDocToLedger,
  syncWebLeadToLedger,
} from '../utils/customLedger';
import { PageHeader, StatusBadge } from './ui/AppPrimitives';

export interface CustomLedgerPanelProps {
  apps: LedgerApp[];
  records: LedgerRecord[];
  documents: ApprovalDocument[];
  expenses: ExpenseRecord[];
  leads: WebLead[];
  attendanceRecords: AttendanceRecord[];
  kintoneConfig: KintoneSyncConfig | null;
  workspaceId: string;
  actorUid: string;
  actorName: string;
  globalRole?: WorkspaceRole;
  workspaceRole?: WorkspaceRole;
  isLocalPreview: boolean;
  onSaveApp: (app: LedgerApp) => Promise<void>;
  onDeleteApp: (appId: string) => Promise<void>;
  onSaveRecord: (record: LedgerRecord, historyEntry?: any) => Promise<void>;
  onDeleteRecord: (appId: string, recordId: string) => Promise<void>;
  onAddComment?: (appId: string, comment: LedgerComment) => Promise<void>;
  onSaveKintoneConfig?: (config: KintoneSyncConfig) => Promise<void>;
}

export const CustomLedgerPanel: React.FC<CustomLedgerPanelProps> = ({
  apps,
  records,
  documents,
  expenses,
  leads,
  attendanceRecords,
  kintoneConfig,
  workspaceId,
  actorUid,
  actorName,
  globalRole,
  workspaceRole,
  isLocalPreview,
  onSaveApp,
  onDeleteApp,
  onSaveRecord,
  onDeleteRecord,
  onAddComment,
  onSaveKintoneConfig,
}) => {
  // Preset templates if none exist
  const defaultTemplates = useMemo(
    () => createDefaultLedgerTemplates(workspaceId, actorUid, actorName),
    [workspaceId, actorUid, actorName]
  );

  const displayedApps = useMemo(() => {
    return apps.length > 0 ? apps : defaultTemplates;
  }, [apps, defaultTemplates]);

  const [selectedAppId, setSelectedAppId] = useState<string>(
    () => displayedApps[0]?.id || ''
  );

  const activeApp = useMemo(() => {
    return displayedApps.find((a) => a.id === selectedAppId) || displayedApps[0];
  }, [displayedApps, selectedAppId]);

  const permissions = useMemo(() => {
    if (!activeApp) return { canView: true, canEdit: true, canManage: true };
    if (isLocalPreview || globalRole === 'admin' || workspaceRole === 'admin') {
      return { canView: true, canEdit: true, canManage: true };
    }
    return checkLedgerPermissions(activeApp, workspaceRole);
  }, [activeApp, isLocalPreview, globalRole, workspaceRole]);

  // App records
  const appRecords = useMemo(() => {
    return records.filter((r) => r.appId === activeApp?.id);
  }, [records, activeApp]);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [sortField, setSortField] = useState<'recordNumber' | 'title' | 'updatedAt'>('recordNumber');
  const [sortAsc, setSortAsc] = useState(false);

  // Modals
  const [isNewAppModalOpen, setIsNewAppModalOpen] = useState(false);
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<LedgerRecord | null>(null);
  const [recordFormValues, setRecordFormValues] = useState<Record<string, unknown>>({});
  const [recordTitle, setRecordTitle] = useState('');
  const [recordStatus, setRecordStatus] = useState('');
  const [recordAssignee, setRecordAssignee] = useState('');
  const [isKintoneModalOpen, setIsKintoneModalOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // Filtered & sorted records
  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return appRecords
      .filter((r) => {
        if (filterStatus !== 'all' && r.status !== filterStatus) return false;
        if (!q) return true;
        const hay = [
          r.title,
          r.assigneeName || '',
          ...Object.values(r.values || {}).map(String),
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        let diff = 0;
        if (sortField === 'recordNumber') {
          diff = (a.recordNumber || 0) - (b.recordNumber || 0);
        } else if (sortField === 'title') {
          diff = (a.title || '').localeCompare(b.title || '');
        } else {
          diff = String(a.updatedAt || '').localeCompare(String(b.updatedAt || ''));
        }
        return sortAsc ? diff : -diff;
      });
  }, [appRecords, filterStatus, searchQuery, sortField, sortAsc]);

  // Auto-sync existing docs and leads into the Deals ledger
  const handleAutoImportExisting = async () => {
    if (!activeApp) return;
    setIsSyncing(true);
    let imported = 0;

    try {
      // 1. From approval documents
      for (const doc of documents) {
        const existing = records.some(
          (r) => r.sourceRef?.id === doc.id && r.appId === activeApp.id
        );
        if (!existing && (doc.status === 'approved' || doc.status === 'submitted')) {
          const draft = syncApprovalDocToLedger(doc, activeApp, actorUid, actorName);
          const newRec: LedgerRecord = {
            id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            appId: activeApp.id,
            workspaceId,
            recordNumber: (appRecords.length + imported + 1),
            title: draft.title || doc.title,
            status: draft.status || activeApp.statuses[0]?.key || 'open',
            assigneeName: draft.assigneeName,
            values: draft.values || {},
            sourceRef: draft.sourceRef,
            createdByUid: actorUid,
            createdByName: actorName,
          };
          await onSaveRecord(newRec);
          imported++;
        }
      }

      // 2. From web leads if deals app
      if (activeApp.code === 'DEALS') {
        for (const lead of leads) {
          const existing = records.some(
            (r) => r.sourceRef?.id === lead.id && r.appId === activeApp.id
          );
          if (!existing) {
            const draft = syncWebLeadToLedger(lead, activeApp, actorUid, actorName);
            const newRec: LedgerRecord = {
              id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              appId: activeApp.id,
              workspaceId,
              recordNumber: (appRecords.length + imported + 1),
              title: draft.title || lead.projectName,
              status: draft.status || activeApp.statuses[0]?.key || 'lead',
              values: draft.values || {},
              sourceRef: draft.sourceRef,
              createdByUid: actorUid,
              createdByName: actorName,
            };
            await onSaveRecord(newRec);
            imported++;
          }
        }
      }

      alert(`既存データ（書類・案件）から ${imported}件 のレコードを安全に取り込みました。二重計上は防止されています。`);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleExportCsv = () => {
    if (!activeApp) return;
    const csv = exportLedgerRecordsToCsv(activeApp, filteredRecords);
    const blob = new Blob([new Uint8Array([0xef, 0xbb, 0xbf]), csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeApp.title}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeApp) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const text = String(reader.result || '');
      const parsed = parseLedgerRecordsFromCsv(activeApp, text, actorUid, actorName);
      let count = 0;
      for (const p of parsed) {
        const newRec: LedgerRecord = {
          id: `rec_${Date.now()}_${count}_${Math.random().toString(36).slice(2, 6)}`,
          appId: activeApp.id,
          workspaceId,
          recordNumber: appRecords.length + count + 1,
          title: p.title || `インポート #${count + 1}`,
          status: p.status || activeApp.statuses[0]?.key || 'open',
          values: p.values || {},
          createdByUid: actorUid,
          createdByName: actorName,
        };
        await onSaveRecord(newRec);
        count++;
      }
      alert(`CSVから ${count}件 のレコードを取り込みました。`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const openNewRecordModal = () => {
    if (!activeApp) return;
    setEditingRecord(null);
    setRecordTitle('');
    setRecordStatus(activeApp.statuses[0]?.key || 'open');
    setRecordAssignee(actorName);

    // Initial values
    const initial: Record<string, unknown> = {};
    activeApp.fields.forEach((f) => {
      initial[f.code] = f.defaultValue ?? '';
    });
    setRecordFormValues(initial);
    setIsRecordModalOpen(true);
  };

  const openEditRecordModal = (record: LedgerRecord) => {
    setEditingRecord(record);
    setRecordTitle(record.title);
    setRecordStatus(record.status);
    setRecordAssignee(record.assigneeName || '');
    setRecordFormValues({ ...(record.values || {}) });
    setIsRecordModalOpen(true);
  };

  const handleSaveRecordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeApp) return;

    const isNew = !editingRecord;
    const recId = editingRecord?.id || `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const nextRecNo = isNew ? appRecords.length + 1 : editingRecord.recordNumber;

    // Evaluate calculated fields
    const finalValues = { ...recordFormValues };
    activeApp.fields.forEach((f) => {
      if (f.type === 'calculated' && f.calculationFormula) {
        finalValues[f.code] = evaluateCalculatedField(f.calculationFormula, finalValues);
      }
    });

    const recordToSave: LedgerRecord = {
      id: recId,
      appId: activeApp.id,
      workspaceId,
      recordNumber: nextRecNo,
      title: recordTitle.trim() || `レコード #${nextRecNo}`,
      status: recordStatus,
      assigneeName: recordAssignee.trim() || undefined,
      values: finalValues,
      sourceRef: editingRecord?.sourceRef,
      createdByUid: editingRecord?.createdByUid || actorUid,
      createdByName: editingRecord?.createdByName || actorName,
      createdAt: editingRecord?.createdAt,
    };

    const historyEntry = !isNew
      ? generateRecordChanges(
          activeApp.fields,
          editingRecord.values || {},
          finalValues,
          recId,
          activeApp.id,
          workspaceId,
          actorUid,
          actorName
        )
      : undefined;

    await onSaveRecord(recordToSave, historyEntry);
    setIsRecordModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="社内業務データベース (No-Code)"
        title="台帳管理（キントーン風）"
        description="顧客・案件・備品・問い合わせなどの台帳をノーコードで作成し、書類や経費と自動連携して一元管理します。"
        badges={
          <>
            <StatusBadge tone="slate" label="Firebase Spark無料範囲" />
            <StatusBadge tone="blue" label={`台帳 ${displayedApps.length}件`} />
            <StatusBadge tone="green" label={`レコード計 ${appRecords.length}件`} />
          </>
        }
        primaryAction={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleAutoImportExisting}
              disabled={isSyncing}
              className="min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-indigo-600 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>既存データから自動取込</span>
            </button>
            <button
              type="button"
              onClick={openNewRecordModal}
              className="min-h-[44px] sm:min-h-[36px] px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>レコード追加</span>
            </button>
          </div>
        }
      />

      {/* App Selector and Kintone Settings Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl p-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {displayedApps.map((app) => {
            const isSel = app.id === activeApp?.id;
            return (
              <button
                key={app.id}
                type="button"
                onClick={() => setSelectedAppId(app.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isSel ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>{app.title}</span>
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${isSel ? 'bg-slate-700 text-slate-200' : 'bg-slate-200 text-slate-700'}`}>
                  {records.filter((r) => r.appId === app.id).length}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 self-end sm:self-auto">
          <button
            type="button"
            onClick={() => setIsKintoneModalOpen(true)}
            className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>kintone公式REST API連携設定</span>
          </button>
        </div>
      </div>

      {/* Action / Search / Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl p-3">
        <div className="flex items-center gap-2 flex-1 sm:max-w-md">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`${activeApp?.title || '台帳'}内を検索`}
              className="w-full min-h-[34px] pl-8 pr-2.5 rounded-lg border border-slate-300 text-xs bg-white"
            />
          </div>
          {activeApp && activeApp.statuses.length > 0 && (
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="min-h-[34px] px-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700"
            >
              <option value="all">状態: すべて</option>
              {activeApp.statuses.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <label className="min-h-[34px] px-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center gap-1 cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-slate-500" />
            <span>CSV取込</span>
            <input type="file" accept=".csv" onChange={handleImportCsv} className="hidden" />
          </label>
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[34px] px-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>CSV出力</span>
          </button>
        </div>
      </div>

      {/* Main Records Display: Responsive Table on PC, Compact Cards on Mobile */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
        {filteredRecords.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 space-y-1">
            <FileSpreadsheet className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="font-bold text-slate-700">レコードはまだありません</p>
            <p>「レコード追加」または「既存データから自動取込」を押して作成してください。</p>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <tr>
                    <th className="py-2.5 px-3 whitespace-nowrap">#</th>
                    <th className="py-2.5 px-3">タイトル</th>
                    <th className="py-2.5 px-3">ステータス</th>
                    <th className="py-2.5 px-3">担当者</th>
                    {activeApp?.fields.slice(0, 4).map((f) => (
                      <th key={f.id} className="py-2.5 px-3">
                        {f.label}
                      </th>
                    ))}
                    <th className="py-2.5 px-3 text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRecords.map((r) => {
                    const statusObj = activeApp?.statuses.find((s) => s.key === r.status);
                    return (
                      <tr key={r.id} className="hover:bg-slate-50/80">
                        <td className="py-2 px-3 font-mono text-slate-500 whitespace-nowrap">#{r.recordNumber}</td>
                        <td className="py-2 px-3">
                          <button
                            type="button"
                            onClick={() => openEditRecordModal(r)}
                            className="font-bold text-slate-900 hover:text-indigo-600 text-left cursor-pointer"
                          >
                            {r.title}
                          </button>
                          {r.sourceRef && (
                            <span className="block text-[10px] text-slate-400">
                              連携元: {r.sourceRef.label}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span
                            className="px-2 py-0.5 rounded text-[10px] font-bold"
                            style={{
                              backgroundColor: `${statusObj?.color || '#94a3b8'}20`,
                              color: statusObj?.color || '#334155',
                            }}
                          >
                            {statusObj?.label || r.status}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                          {r.assigneeName || '未割当'}
                        </td>
                        {activeApp?.fields.slice(0, 4).map((f) => {
                          const val = r.values[f.code];
                          return (
                            <td key={f.id} className="py-2 px-3 text-slate-800">
                              {f.type === 'currency' && typeof val === 'number'
                                ? `¥${val.toLocaleString()}`
                                : val !== undefined && val !== null
                                  ? String(val)
                                  : '—'}
                            </td>
                          );
                        })}
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditRecordModal(r)}
                            className="px-2 py-1 text-slate-700 hover:text-indigo-600 font-semibold cursor-pointer"
                          >
                            編集
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View (360/390/430px) */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredRecords.map((r) => {
                const statusObj = activeApp?.statuses.find((s) => s.key === r.status);
                return (
                  <div
                    key={r.id}
                    onClick={() => openEditRecordModal(r)}
                    className="p-3 hover:bg-slate-50 space-y-2 cursor-pointer active:bg-slate-100 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono text-slate-400">#{r.recordNumber}</span>
                        <h5 className="text-xs font-bold text-slate-900 leading-snug break-anywhere">
                          {r.title}
                        </h5>
                      </div>
                      <span
                        className="px-2 py-0.5 rounded text-[10px] font-bold shrink-0"
                        style={{
                          backgroundColor: `${statusObj?.color || '#94a3b8'}20`,
                          color: statusObj?.color || '#334155',
                        }}
                      >
                        {statusObj?.label || r.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-600">
                      <div>
                        <span className="text-[10px] text-slate-400 block">担当</span>
                        <span className="font-medium">{r.assigneeName || '未割当'}</span>
                      </div>
                      {activeApp?.fields.slice(0, 1).map((f) => (
                        <div key={f.id}>
                          <span className="text-[10px] text-slate-400 block">{f.label}</span>
                          <span className="font-medium truncate block">{String(r.values[f.code] ?? '—')}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Record Create / Edit Modal */}
      {isRecordModalOpen && activeApp && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3">
          <form
            onSubmit={handleSaveRecordSubmit}
            className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <h4 className="text-sm font-bold">
                {editingRecord ? `レコード #${editingRecord.recordNumber} 編集` : `${activeApp.title}の新規レコード`}
              </h4>
              <button
                type="button"
                onClick={() => setIsRecordModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3 text-xs flex-1">
              <div>
                <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                  レコード件名・タイトル <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={recordTitle}
                  onChange={(e) => setRecordTitle(e.target.value)}
                  placeholder="件名・名称を入力"
                  required
                  className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-semibold text-slate-700 block mb-1">ステータス</label>
                  <select
                    value={recordStatus}
                    onChange={(e) => setRecordStatus(e.target.value)}
                    className="w-full min-h-[36px] px-2 rounded-lg border border-slate-300 text-xs font-semibold"
                  >
                    {activeApp.statuses.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-700 block mb-1">担当者</label>
                  <input
                    type="text"
                    value={recordAssignee}
                    onChange={(e) => setRecordAssignee(e.target.value)}
                    placeholder="担当者名"
                    className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
              </div>

              {/* Dynamic Fields */}
              <div className="pt-2 border-t border-slate-100 space-y-3">
                <h5 className="font-bold text-slate-800 text-[11px]">台帳フィールド項目</h5>
                {activeApp.fields.map((field) => {
                  const val = recordFormValues[field.code];
                  return (
                    <div key={field.id}>
                      <label className="text-[11px] font-semibold text-slate-700 flex items-center justify-between mb-1">
                        <span>
                          {field.label} {field.required && <span className="text-rose-500">*</span>}
                        </span>
                        {field.type === 'calculated' && (
                          <span className="text-[10px] text-indigo-600 font-mono">計算式: {field.calculationFormula}</span>
                        )}
                      </label>

                      {field.type === 'multi_line_text' ? (
                        <textarea
                          value={String(val ?? '')}
                          onChange={(e) =>
                            setRecordFormValues((prev) => ({ ...prev, [field.code]: e.target.value }))
                          }
                          rows={3}
                          required={field.required}
                          className="w-full p-2 rounded-lg border border-slate-300 text-xs"
                        />
                      ) : field.type === 'number' || field.type === 'currency' ? (
                        <input
                          type="number"
                          value={typeof val === 'number' ? val : ''}
                          onChange={(e) =>
                            setRecordFormValues((prev) => ({
                              ...prev,
                              [field.code]: e.target.value ? parseFloat(e.target.value) : '',
                            }))
                          }
                          required={field.required}
                          className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs font-mono"
                        />
                      ) : field.type === 'date' ? (
                        <input
                          type="date"
                          value={String(val ?? '')}
                          onChange={(e) =>
                            setRecordFormValues((prev) => ({ ...prev, [field.code]: e.target.value }))
                          }
                          required={field.required}
                          className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs"
                        />
                      ) : (
                        <input
                          type="text"
                          value={String(val ?? '')}
                          onChange={(e) =>
                            setRecordFormValues((prev) => ({ ...prev, [field.code]: e.target.value }))
                          }
                          required={field.required}
                          className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
              {editingRecord && permissions.canManage && (
                <button
                  type="button"
                  onClick={() => {
                    if (confirm('このレコードを削除しますか？')) {
                      void onDeleteRecord(activeApp.id, editingRecord.id);
                      setIsRecordModalOpen(false);
                    }
                  }}
                  className="text-xs text-rose-600 hover:underline font-semibold cursor-pointer"
                >
                  削除する
                </button>
              )}
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => setIsRecordModalOpen(false)}
                  className="min-h-[36px] px-3 rounded-lg border border-slate-300 text-xs text-slate-700 cursor-pointer"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  className="min-h-[36px] px-4 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 cursor-pointer"
                >
                  保存する
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Official kintone Integration Info Modal */}
      {isKintoneModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl max-w-lg w-full p-4 space-y-3 shadow-xl border border-slate-200 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <ExternalLink className="w-4 h-4 text-indigo-600" />
                Cybozu kintone 公式REST API 連携の前提条件
              </h4>
              <button
                type="button"
                onClick={() => setIsKintoneModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2 text-slate-700 leading-relaxed">
              <p>
                <strong>公式連携の確認結果：</strong><br />
                サイボウズ公式のkintoneと実データ連携を行う場合、公式ルートは<strong>kintone REST API（HTTPSエンドポイント）</strong>のみとなります。
              </p>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                <p className="font-semibold text-slate-900">必要な公式認証情報（ユーザーが契約・保有している場合のみ）：</p>
                <p>• サブドメイン (例: <code>example.cybozu.com</code>)</p>
                <p>• アプリID (例: <code>123</code>)</p>
                <p>• APIトークン (レコード閲覧・追加権限)</p>
              </div>
              <p className="text-emerald-800 font-semibold">
                ※ 本アプリは完全無料で利用できるよう、社内版データベースを完備しており、外部kintoneの契約・課金は一切不要です。
              </p>
            </div>

            <div className="pt-2 flex justify-end border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsKintoneModalOpen(false)}
                className="min-h-[36px] px-4 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                確認して閉じる
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
