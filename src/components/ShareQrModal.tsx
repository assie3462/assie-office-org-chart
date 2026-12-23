import React, { useMemo } from 'react';
import { useTx } from '../i18n';

const SHARE_URL = 'https://qr.paps.jp/apfj';

// Compact QR Model 2 encoder for the fixed share URL (Version 2-L, byte mode).
function makeShareQr(): boolean[][] {
  const bytes = Array.from(new TextEncoder().encode(SHARE_URL));
  const bits: number[] = [];
  const append = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1);
  };
  append(0b0100, 4);
  append(bytes.length, 8);
  bytes.forEach((byte) => append(byte, 8));
  append(0, Math.min(4, 272 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    data.push(bits.slice(i, i + 8).reduce((value, bit) => (value << 1) | bit, 0));
  }
  for (let pad = 0; data.length < 34; pad += 1) data.push(pad % 2 === 0 ? 0xec : 0x11);

  const exp = new Array<number>(512).fill(0);
  const log = new Array<number>(256).fill(0);
  let value = 1;
  for (let i = 0; i < 255; i += 1) {
    exp[i] = value;
    log[value] = i;
    value <<= 1;
    if (value & 0x100) value ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) exp[i] = exp[i - 255];
  const multiply = (a: number, b: number) => (a === 0 || b === 0 ? 0 : exp[log[a] + log[b]]);
  let generator = [1];
  for (let i = 0; i < 10; i += 1) {
    const next = new Array<number>(generator.length + 1).fill(0);
    generator.forEach((coefficient, index) => {
      next[index] ^= coefficient;
      next[index + 1] ^= multiply(coefficient, exp[i]);
    });
    generator = next;
  }
  const remainder = [...data, ...new Array<number>(10).fill(0)];
  for (let i = 0; i < data.length; i += 1) {
    const factor = remainder[i];
    if (factor !== 0) generator.forEach((coefficient, j) => {
      remainder[i + j] ^= multiply(coefficient, factor);
    });
  }
  const codewords = [...data, ...remainder.slice(data.length)];
  const size = 25;
  const matrix: (boolean | null)[][] = Array.from({ length: size }, () => Array(size).fill(null));
  const set = (x: number, y: number, dark: boolean) => {
    if (x >= 0 && y >= 0 && x < size && y < size) matrix[y][x] = dark;
  };
  const finder = (cx: number, cy: number) => {
    for (let dy = -1; dy <= 7; dy += 1) for (let dx = -1; dx <= 7; dx += 1) {
      const x = cx + dx; const y = cy + dy;
      const inside = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6;
      const dark = inside && (dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4));
      set(x, y, dark);
    }
  };
  finder(0, 0); finder(size - 7, 0); finder(0, size - 7);
  for (let i = 8; i < size - 8; i += 1) {
    set(i, 6, i % 2 === 0);
    set(6, i, i % 2 === 0);
  }
  for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) {
    set(18 + dx, 18 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  // Reserve format information cells.
  for (let i = 0; i <= 5; i += 1) set(8, i, false);
  set(8, 7, false); set(8, 8, false); set(7, 8, false);
  for (let i = 9; i < 15; i += 1) set(14 - i, 8, false);
  for (let i = 0; i < 8; i += 1) set(size - 1 - i, 8, false);
  for (let i = 8; i < 15; i += 1) set(8, size - 15 + i, false);
  set(8, size - 8, true);

  const stream = codewords.flatMap((word) => Array.from({ length: 8 }, (_, bit) => (word >>> (7 - bit)) & 1));
  let bitIndex = 0;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right -= 1;
    for (let step = 0; step < size; step += 1) {
      const y = upward ? size - 1 - step : step;
      for (let offset = 0; offset < 2; offset += 1) {
        const x = right - offset;
        if (matrix[y][x] === null) {
          const bit = bitIndex < stream.length ? stream[bitIndex] : 0;
          matrix[y][x] = (bit ^ (((x + y) % 2 === 0) ? 1 : 0)) === 1;
          bitIndex += 1;
        }
      }
    }
    upward = !upward;
  }

  // Error correction level L, mask pattern 0.
  const formatData = 0b01000;
  let formatRemainder = formatData << 10;
  for (let bit = 14; bit >= 10; bit -= 1) {
    if (((formatRemainder >>> bit) & 1) !== 0) formatRemainder ^= 0x537 << (bit - 10);
  }
  const format = ((formatData << 10) | formatRemainder) ^ 0x5412;
  const formatBit = (index: number) => ((format >>> index) & 1) !== 0;
  for (let i = 0; i <= 5; i += 1) matrix[i][8] = formatBit(i);
  matrix[7][8] = formatBit(6);
  matrix[8][8] = formatBit(7);
  matrix[8][7] = formatBit(8);
  for (let i = 9; i < 15; i += 1) matrix[8][14 - i] = formatBit(i);
  for (let i = 0; i < 8; i += 1) matrix[8][size - 1 - i] = formatBit(i);
  for (let i = 8; i < 15; i += 1) matrix[size - 15 + i][8] = formatBit(i);
  matrix[size - 8][8] = true;
  return matrix.map((row) => row.map(Boolean));
}

// language prop is kept for call-site compatibility; display text goes through useTx().
export const ShareQrModal: React.FC<{ onClose: () => void; language?: 'ja' | 'en' }> = ({ onClose }) => {
  const tx = useTx();
  const matrix = useMemo(makeShareQr, []);
  const modules = matrix.flatMap((row, y) => row.map((dark, x) => dark ? `<rect x="${x + 2}" y="${y + 2}" width="1" height="1"/>` : '')).join('');
  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-label={tx('共有QRコード')} className="w-full max-w-xs rounded-2xl bg-white p-5 shadow-2xl text-center">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-slate-900">{tx('共有QRコード')}</h2>
          <button type="button" onClick={onClose} aria-label={tx('閉じる')} className="rounded-lg p-2 text-slate-500 hover:border-emerald-500">×</button>
        </div>
        <svg viewBox="0 0 29 29" role="img" aria-label={`QR code for ${SHARE_URL}`} className="mx-auto w-64 max-w-full aspect-square bg-white" shapeRendering="crispEdges">
          <rect width="29" height="29" fill="#fff" />
          <g fill="#111827" dangerouslySetInnerHTML={{ __html: modules }} />
        </svg>
      </section>
    </div>
  );
};
