import React from 'react';
const STEPS = ['企画（Jennifer）', '審査（Neon）', '指令塔GO', '実行（Muse ，）', '社長GO（送る・払う時）', '報告'];
const SHIGODEKI = [
  { title: '無くせないか？', body: 'そもそもその仕事は本当に必要か？' },
  { title: '減らせないか？', body: '回数・量・範囲をコンパクトにできないか？' },
  { title: '任せられないか？', body: '周りの得意を活かしてお願いする。' },
  { title: 'ついでにできないか？', body: '一度の行動で複数の仕事を済ませる。' },
  { title: 'シンプルにできないか？', body: '複雑な手順を簡素化する。' },
  { title: '小さく試せないか？', body: '最小限の労力で検証する。' },
  { title: '仕組みにできないか？', body: '同じ苦労を繰り返さない。' },
  { title: '予防できないか？', body: '問題が起きる前に手を打つ。' },
  { title: '他にも活かせないか？', body: '一つの成果から価値を広げる。' },
  { title: '本当にやるべきことか？', body: '仕事そのものの価値を問う。' },
];
export const WorkflowPanel: React.FC = () => (
  <div className="space-y-1.5 text-xs text-white">
    <h3 className="font-bold">🔄 仕事の流れ図</h3>
    <div className="flex flex-wrap items-center gap-1">
      {STEPS.map((s, i) => (
        <span key={s} className="flex items-center gap-1">
          <span className="border rounded-lg px-2 py-1" style={{ borderColor: '#07B123' }}>{s}</span>
          {i < STEPS.length - 1 && <span>→</span>}
        </span>
      ))}
    </div>
    <h3 className="font-bold pt-1">💡 シゴデキの考え方</h3>
    <p>仕事を始める前に、この10個を順に考えます。</p>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
      {SHIGODEKI.map((it, i) => (
        <div key={it.title} className="border rounded-lg p-2" style={{ borderColor: '#07B123' }}>
          <b>{i + 1}. {it.title}</b>
          <span className="block mt-0.5">{it.body}</span>
        </div>
      ))}
    </div>
  </div>
);
