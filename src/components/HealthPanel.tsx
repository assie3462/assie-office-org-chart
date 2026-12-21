import React, { useEffect, useState } from 'react';
type Rec = { date: string; name: string; condition: string; temp: string; note: string };
const KEY = 'assie-office-health-v1';
export const HealthPanel: React.FC = () => {
  const [recs, setRecs] = useState<Rec[]>(() => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } });
  const [form, setForm] = useState<Rec>({ date: new Date().toISOString().slice(0, 10), name: '', condition: '良好', temp: '', note: '' });
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(recs)); }, [recs]);
  return (
    <div className="space-y-1.5 text-xs text-white">
      <h3 className="font-bold">社員・体調管理</h3>
      <div className="flex flex-wrap gap-2">
        <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="px-2 py-1 rounded bg-white text-black text-sm" />
        <input placeholder="名前" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-2 py-1 rounded bg-white text-black text-sm" />
        <select value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })} className="px-2 py-1 rounded bg-white text-black text-sm">
          {['良好', '普通', '不調', '休み'].map((c) => <option key={c}>{c}</option>)}
        </select>
        <input placeholder="体温 例36.5" value={form.temp} onChange={(e) => setForm({ ...form, temp: e.target.value })} className="px-2 py-1 rounded bg-white text-black text-sm w-24" />
        <input placeholder="メモ" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className="px-2 py-1 rounded bg-white text-black text-sm flex-1 min-w-[120px]" />
        <button className="px-3 py-1 rounded font-bold" style={{ background: '#07B123' }} onClick={() => { if (form.name.trim()) setRecs([form, ...recs]); }}>記録</button>
      </div>
      {recs.map((r, i) => (
        <div key={i} className="text-xs flex justify-between border rounded-lg p-2" style={{ borderColor: r.condition === '不調' || r.condition === '休み' ? '#FF8C00' : '#07B123' }}>
          <span>{r.date} {r.name} {r.condition} {r.temp && r.temp + '℃'} {r.note}</span>
          <button onClick={() => setRecs(recs.filter((_, j) => j !== i))}>削除</button>
        </div>
      ))}
    </div>
  );
};
