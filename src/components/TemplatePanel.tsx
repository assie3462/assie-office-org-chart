import React, { useState } from 'react';
const ITEMS = [
  { title: 'ビジュアル案', body: '緑 #07B123／水色 #00BFFF／オレンジ #FF8C00。カード外枠で役割を色分け。' },
  { title: '書類テンプレート', body: '請求書・領収書・源泉徴収票・履歴書・職務経歴書・資格証を書類種別から選ぶ。' },
  { title: '手順書', body: '1.撮影・添付 2.内容確認 3.承認 4.仕訳自動生成 5.試算表確認。' },
  { title: 'GO手順', body: '指令塔GO＝作る・直す・公開。社長GO＝送る・払う。迷ったら止める。' },
];
export const TemplatePanel: React.FC = () => {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="space-y-1.5 text-xs text-white">
      <h3 className="font-bold">ビジュアル案・テンプレート・手順書</h3>
      {ITEMS.map((it, i) => (
        <button key={it.title} onClick={() => setOpen(open === i ? null : i)} className="block w-full text-left border rounded-lg p-2" style={{ borderColor: '#07B123' }}>
          <b>{it.title}</b>
          {open === i && <span className="block mt-1">{it.body}</span>}
        </button>
      ))}
    </div>
  );
};
