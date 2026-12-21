import React, { useState } from 'react';
export const GpsPanel: React.FC = () => {
  const [msg, setMsg] = useState('');
  const send = () => {
    if (!navigator.geolocation) { setMsg('GPSが使えません'); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => setMsg(`現在地 ${p.coords.latitude.toFixed(5)}, ${p.coords.longitude.toFixed(5)}（約${Math.round(p.coords.accuracy)}m）`),
      () => setMsg('許可されませんでした'),
      { timeout: 10000 }
    );
  };
  return (
    <div className="space-y-1 text-xs text-white">
      <h3 className="font-bold">スマホGPS発信（許可したときのみ）</h3>
      <button onClick={send} className="px-3 py-1 rounded font-bold" style={{ background: '#00BFFF' }}>現在地を発信</button>
      {msg && <p className="text-xs">{msg}</p>}
    </div>
  );
};
