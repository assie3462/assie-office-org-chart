import React, { useEffect, useState } from 'react';

type AppDef = { id: string; name: string; fields: string[]; records: Record<string, string>[] };
const KEY = 'assie-office-appbuilder-v1';

export const AppBuilderPanel: React.FC = () => {
  const [apps, setApps] = useState<AppDef[]>(() => {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
  });
  const [name, setName] = useState('');
  const [fields, setFields] = useState('');
  const [draft, setDraft] = useState<Record<string, string>>({});
  useEffect(() => { localStorage.setItem(KEY, JSON.stringify(apps)); }, [apps]);

  const addApp = () => {
    if (!name.trim()) return;
    setApps([...apps, { id: Date.now().toString(), name: name.trim(), fields: fields.split(',').map((s) => s.trim()).filter(Boolean), records: [] }]);
    setName(''); setFields('');
  };

  return (
    <div className="space-y-1.5 text-xs text-white">
      <h3 className="font-bold">業務アプリ（キントーン風・無料）</h3>
      <p className="text-xs opacity-80">アプリ名と項目（カンマ区切り）を入れるだけ。データはこの端末に保存されます。</p>
      <div className="flex flex-wrap gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="アプリ名 例：顧客管理" className="px-2 py-1 rounded bg-white text-black text-sm" />
        <input value={fields} onChange={(e) => setFields(e.target.value)} placeholder="項目 例：名前,電話,メモ" className="px-2 py-1 rounded bg-white text-black text-sm flex-1 min-w-[160px]" />
        <button onClick={addApp} className="px-3 py-1 rounded font-bold text-white" style={{ background: '#07B123' }}>作る</button>
      </div>
      {apps.map((app) => (
        <div key={app.id} className="border rounded-xl p-3 space-y-1 text-xs" style={{ borderColor: '#07B123' }}>
          <div className="flex justify-between"><b>{app.name}</b><span className="text-xs">{app.records.length}件</span></div>
          <div className="flex flex-wrap gap-2">
            {app.fields.map((f) => (
              <input key={f} placeholder={f} value={draft[app.id + f] || ''} onChange={(e) => setDraft({ ...draft, [app.id + f]: e.target.value })} className="px-2 py-1 rounded bg-white text-black text-sm" />
            ))}
            <button className="px-3 py-1 rounded bg-sky-500 font-bold" onClick={() => {
              const rec: Record<string, string> = {}; app.fields.forEach((f) => { rec[f] = draft[app.id + f] || ''; });
              setApps(apps.map((a) => a.id === app.id ? { ...a, records: [...a.records, rec] } : a));
            }}>追加</button>
          </div>
          {app.records.map((r, i) => (
            <div key={i} className="text-xs flex justify-between gap-2">
              <span>{app.fields.map((f) => `${f}:${r[f]}`).join(' / ')}</span>
              <button onClick={() => setApps(apps.map((a) => a.id === app.id ? { ...a, records: a.records.filter((_, j) => j !== i) } : a))}>削除</button>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
};
