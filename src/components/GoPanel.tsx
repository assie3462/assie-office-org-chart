import React, { useState } from 'react';
export const GoPanel: React.FC = () => {
  const [msg, setMsg] = useState('');
  return (
    <div className="space-y-1.5 text-xs text-white border rounded-xl p-2" style={{ borderColor: '#FF8C00' }}>
      <h3 className="font-bold">二段の鍵（GO）</h3>
      <p>指令塔GO＝作る・直す・公開する判断。社長GO＝外へ送る・お金が動く判断。</p>
      <div className="flex gap-2">
        <button onClick={() => setMsg('指令塔GO：進めてよし')} className="px-3 py-1 rounded font-bold" style={{ background: '#00BFFF' }}>指令塔GO</button>
        <button onClick={() => setMsg('社長GO：送って・払ってよし')} className="px-3 py-1 rounded font-bold" style={{ background: '#07B123' }}>社長GO</button>
        <button onClick={() => setMsg('止める：まだ進めない')} className="px-3 py-1 rounded font-bold bg-red-600">止める</button>
      </div>
      {msg && <p>{msg}</p>}
    </div>
  );
};
