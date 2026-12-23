import React, { useEffect, useState } from 'react';
import { pushJenniferNotice } from '../utils/jenniferInbox';

type GoKind = 'commander' | 'president' | 'stop';

interface GoEntry {
  id: string;
  kind: GoKind;
  label: string;
  note: string;
  at: string;
}

const KEY = 'assie-office-go-decisions-v1';

const LABELS: Record<GoKind, string> = {
  commander: '指令塔GO：進めてよし',
  president: '社長GO：送って・払ってよし',
  stop: '止める：まだ進めない',
};

export const GoPanel: React.FC = () => {
  const [note, setNote] = useState('');
  const [entries, setEntries] = useState<GoEntry[]>(() => {
    try {
      const raw = localStorage.getItem(KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(entries.slice(0, 100)));
    } catch {
      // Ignore storage quota errors
    }
  }, [entries]);

  const record = (kind: GoKind) => {
    const entry: GoEntry = {
      id: `go_${Date.now()}`,
      kind,
      label: LABELS[kind],
      note: note.trim(),
      at: new Date().toLocaleString('ja-JP'),
    };
    setEntries((prev) => [entry, ...prev]);
    pushJenniferNotice({
      kind: kind === 'commander' ? 'commander_go' : kind === 'president' ? 'president_go' : 'hold',
      source: '二段の鍵（GO）記録パネル',
      title: note.trim() || LABELS[kind],
      detail: note.trim() ? LABELS[kind] : undefined,
    });
    setNote('');
  };

  return (
    <div className="space-y-2 text-xs text-white border rounded-xl p-3" style={{ borderColor: '#FF8C00' }}>
      <h3 className="font-bold">二段の鍵（GO）記録</h3>
      <p>指令塔GO＝作る・直す・公開する判断。社長GO＝外へ送る・お金が動く判断。</p>
      <input
        type="text"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="判断の対象・メモ（任意）"
        className="w-full px-2 py-1.5 rounded bg-white text-black text-xs"
      />
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => record('commander')} className="px-3 py-1.5 rounded font-bold cursor-pointer" style={{ background: '#00BFFF' }}>
          指令塔GO
        </button>
        <button type="button" onClick={() => record('president')} className="px-3 py-1.5 rounded font-bold cursor-pointer" style={{ background: '#07B123' }}>
          社長GO
        </button>
        <button type="button" onClick={() => record('stop')} className="px-3 py-1.5 rounded font-bold bg-red-600 cursor-pointer">
          止める
        </button>
      </div>
      {entries.length > 0 && (
        <div className="space-y-1 max-h-36 overflow-y-auto pt-1">
          {entries.map((e) => (
            <div key={e.id} className="flex items-start justify-between gap-2 bg-white/10 border border-transparent hover:border-emerald-400 rounded px-2 py-1 transition-colors">
              <div className="min-w-0">
                <span className="font-bold">{e.label}</span>
                <span className="ml-2 opacity-75 font-mono text-[10px]">{e.at}</span>
                {e.note && <span className="block opacity-90 break-anywhere">{e.note}</span>}
              </div>
              <button
                type="button"
                onClick={() => setEntries((prev) => prev.filter((item) => item.id !== e.id))}
                className="text-[10px] opacity-80 hover:opacity-100 underline shrink-0 cursor-pointer"
              >
                削除
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
