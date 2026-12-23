import React, { useEffect, useState } from 'react';

interface GpsRecord {
  id: string;
  lat: number;
  lng: number;
  accuracy: number;
  memo: string;
  at: string;
}

const KEY = 'assie-office-gps-history-v1';

export const GpsPanel: React.FC = () => {
  const [msg, setMsg] = useState('');
  const [memo, setMemo] = useState('');
  const [busy, setBusy] = useState(false);
  const [records, setRecords] = useState<GpsRecord[]>(() => {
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
      localStorage.setItem(KEY, JSON.stringify(records.slice(0, 100)));
    } catch {
      // Ignore storage quota errors
    }
  }, [records]);

  const send = () => {
    if (!navigator.geolocation) {
      setMsg('この端末・ブラウザではGPSが利用できません。');
      return;
    }
    setBusy(true);
    setMsg('現在地を取得中...');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const rec: GpsRecord = {
          id: `gps_${Date.now()}`,
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          accuracy: Math.round(p.coords.accuracy),
          memo: memo.trim(),
          at: new Date().toLocaleString('ja-JP'),
        };
        setRecords((prev) => [rec, ...prev]);
        setMemo('');
        setMsg(`記録完了: ${rec.lat.toFixed(5)}, ${rec.lng.toFixed(5)}（約${rec.accuracy}m）`);
        setBusy(false);
      },
      () => {
        setMsg('位置情報の許可が得られませんでした。');
        setBusy(false);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  return (
    <div className="space-y-2 text-xs text-white">
      <h3 className="font-bold">スマホGPS記録（許可したときのみ）</h3>
      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          placeholder="訪問先・メモ（任意）"
          className="px-2 py-1 rounded bg-white text-black text-xs flex-1 min-w-[140px]"
        />
        <button
          type="button"
          disabled={busy}
          onClick={send}
          className="px-3 py-1 rounded font-bold disabled:opacity-60 cursor-pointer"
          style={{ background: '#00BFFF' }}
        >
          {busy ? '取得中...' : '現在地を記録'}
        </button>
      </div>
      {msg && <p className="text-xs">{msg}</p>}
      {records.length > 0 && (
        <div className="space-y-1 max-h-36 overflow-y-auto pt-1">
          {records.map((r) => (
            <div key={r.id} className="flex items-start justify-between gap-2 bg-white/10 rounded px-2 py-1">
              <div className="min-w-0">
                <span className="font-mono text-[11px]">
                  {r.lat.toFixed(5)}, {r.lng.toFixed(5)}（約{r.accuracy}m）
                </span>
                <span className="ml-2 opacity-75 font-mono text-[10px]">{r.at}</span>
                {r.memo && <span className="block opacity-90">{r.memo}</span>}
                <a
                  href={`https://www.google.com/maps?q=${encodeURIComponent(`${r.lat},${r.lng}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-cyan-300 underline text-[10px]"
                >
                  地図で開く
                </a>
              </div>
              <button
                type="button"
                onClick={() => setRecords((prev) => prev.filter((item) => item.id !== r.id))}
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
