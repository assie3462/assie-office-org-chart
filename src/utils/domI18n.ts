import { JA_TO_EN } from './domI18nDict';

/**
 * Non-destructive JA/EN display translation.
 *
 * The previous implementation rewrote DOM text in place and tried to
 * translate English back to Japanese with a reverse dictionary. That lost
 * the original Japanese (so EN -> JA left English behind) and short
 * entries such as "h" / "m" corrupted unrelated words
 * (e.g. "Office Org Chart" -> "Office Org C時間art").
 *
 * This implementation never reverse-translates. For every text node and
 * translatable attribute it remembers the original (Japanese) value it
 * first saw, renders English from that original while EN is active, and
 * restores the exact original when JA is selected again. Toggling
 * JA -> EN -> JA any number of times is therefore lossless.
 *
 * If React later writes a new value into a node we translated (the
 * current DOM value no longer equals what we applied), that new value is
 * treated as the new original.
 */

const JP_CHAR = /[\u3040-\u30ff\u3400-\u9fff]/;
const ATTRS = ['placeholder', 'title', 'aria-label', 'aria-description', 'alt'];

/* ------------------------------------------------------------------ */
/* Aho-Corasick longest-match substring translation                    */
/* ------------------------------------------------------------------ */

interface AcNode {
  next: Map<string, number>;
  fail: number;
  /** Longest dictionary key ending at this state, if any. */
  outKey: string | null;
  outValue: string | null;
  /** Nearest failure ancestor that also ends a dictionary key. */
  dictLink: number;
}

function buildAutomaton(dict: Record<string, string>): AcNode[] {
  const nodes: AcNode[] = [{ next: new Map(), fail: 0, outKey: null, outValue: null, dictLink: -1 }];
  for (const [key, value] of Object.entries(dict)) {
    if (!key) continue;
    let state = 0;
    for (const ch of key) {
      let nxt = nodes[state].next.get(ch);
      if (nxt === undefined) {
        nxt = nodes.length;
        nodes[state].next.set(ch, nxt);
        nodes.push({ next: new Map(), fail: 0, outKey: null, outValue: null, dictLink: -1 });
      }
      state = nxt;
    }
    if (nodes[state].outKey === null) {
      nodes[state].outKey = key;
      nodes[state].outValue = value;
    }
  }
  const queue: number[] = [];
  for (const child of nodes[0].next.values()) queue.push(child);
  while (queue.length) {
    const state = queue.shift()!;
    for (const [ch, child] of nodes[state].next) {
      let f = nodes[state].fail;
      while (f !== 0 && !nodes[f].next.has(ch)) f = nodes[f].fail;
      const target = nodes[f].next.get(ch) ?? 0;
      nodes[child].fail = target === child ? 0 : target;
      const failNode = nodes[nodes[child].fail];
      nodes[child].dictLink = failNode.outKey ? nodes[child].fail : failNode.dictLink;
      queue.push(child);
    }
  }
  return nodes;
}

const AUTOMATON = buildAutomaton(JA_TO_EN);

/* ------------------------------------------------------------------ */
/* Normalized matching                                                 */
/*                                                                     */
/* Stored member data (Firestore / localStorage) often differs from   */
/* the source literals only in whitespace or punctuation width        */
/* (e.g. "Ashi-ne，と" vs "Ashi-ne, と", "支援:ジェニー" vs           */
/* "支援：ジェニー", a trailing "。" dropped, or an HTML entity such  */
/* as "&#10;" where the DOM holds a real newline). Exact whole-string */
/* matching then misses and short fragments leave Japanese behind     */
/* (observed: org-chart card summaries / Overview summaries, Manus    */
/* title variants, Add Member placeholders). Normalizing both the     */
/* dictionary keys and the input before matching makes those variants */
/* hit reliably.                                                       */
/* ------------------------------------------------------------------ */

function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

export function normalizeForMatch(s: string): string {
  return decodeEntities(s)
    .replace(/[\s\u3000]+/g, '')
    .replace(/[：:]/g, ':')
    .replace(/[，、,]/g, ',')
    .replace(/[（(]/g, '(')
    .replace(/[）)]/g, ')')
    .replace(/[。．.]/g, '.')
    .replace(/[／/・･]/g, '/')
    .replace(/[「『]/g, '"')
    .replace(/[」』]/g, '"')
    .replace(/[〜～~]/g, '~')
    .replace(/[！!]/g, '!')
    .replace(/[？?]/g, '?')
    .replace(/[［[]/g, '[')
    .replace(/[］\]]/g, ']')
    .toLowerCase();
}

const NORMALIZED_EXACT = new Map<string, string>();
const NORMALIZED_DICT: Record<string, string> = {};
for (const [key, value] of Object.entries(JA_TO_EN)) {
  const nk = normalizeForMatch(key);
  if (!nk || !JP_CHAR.test(nk)) continue;
  if (!NORMALIZED_EXACT.has(nk)) NORMALIZED_EXACT.set(nk, value);
  // For substring fallback keep the longest original key per normalized
  // form so specific phrases win over generic ones.
  if (!(nk in NORMALIZED_DICT)) NORMALIZED_DICT[nk] = value;
}
const NORMALIZED_AUTOMATON = buildAutomaton(NORMALIZED_DICT);

function jpCount(s: string): number {
  return (s.match(/[\u3040-\u30ff\u3400-\u9fff]/g) ?? []).length;
}

/** AC longest-match over normalized text with normalized keys. */
function translateNormalized(text: string): string {
  const norm = normalizeForMatch(text);
  interface Match { start: number; end: number; value: string }
  const all: Match[] = [];
  let state = 0;
  for (let i = 0; i < norm.length; i++) {
    const ch = norm[i];
    while (state !== 0 && !NORMALIZED_AUTOMATON[state].next.has(ch)) state = NORMALIZED_AUTOMATON[state].fail;
    state = NORMALIZED_AUTOMATON[state].next.get(ch) ?? 0;
    for (let s = state; s !== -1; s = NORMALIZED_AUTOMATON[s].dictLink) {
      const node = NORMALIZED_AUTOMATON[s];
      if (node.outKey && node.outValue !== null && node.outKey.length >= 2) {
        all.push({ start: i - node.outKey.length + 1, end: i + 1, value: node.outValue });
      }
      if (s === 0) break;
    }
  }
  if (!all.length) return text;
  all.sort((a, b) => a.start - b.start || b.end - a.end);
  let result = '';
  let pos = 0;
  for (const m of all) {
    if (m.start < pos) continue;
    result += norm.slice(pos, m.start) + m.value;
    pos = m.end;
  }
  result += norm.slice(pos);
  return result;
}

/**
 * Short keys (1-2 Japanese characters, e.g. 件 / 名 / 分) must not fire
 * inside a longer Japanese word that has no dictionary entry of its own;
 * they are counters/units and legitimately appear next to digits,
 * punctuation, or string boundaries (e.g. "0件", "3名", "30分").
 */
function shortKeyBoundaryOk(text: string, start: number, end: number, key: string): boolean {
  if (key.length > 2) return true;
  const before = start > 0 ? text[start - 1] : '';
  const after = end < text.length ? text[end] : '';
  return !JP_CHAR.test(before) && !JP_CHAR.test(after);
}

const translationCache = new Map<string, string>();

export function translateJaToEn(text: string): string {
  if (!JP_CHAR.test(text)) return text;
  const cached = translationCache.get(text);
  if (cached !== undefined) return cached;
  const result = translateJaToEnUncached(text);
  if (translationCache.size > 10000) translationCache.clear();
  translationCache.set(text, result);
  return result;
}

function translateJaToEnUncached(text: string): string {
  // Exact whole-string match (including fragment keys that carry their
  // own leading/trailing whitespace from template literals).
  const trimmed = text.trim();
  for (const candidate of [text, trimmed, ` ${trimmed}`, `${trimmed} `, ` ${trimmed} `]) {
    const exact = JA_TO_EN[candidate];
    if (exact !== undefined) {
      if (candidate === text) return exact;
      const at = text.indexOf(trimmed);
      return text.slice(0, at) + exact.trim() + text.slice(at + trimmed.length);
    }
  }

  // Normalized whole-string match: whitespace / punctuation-width /
  // entity variants of a dictionary key (stored-data summaries etc.).
  const normalizedExact = NORMALIZED_EXACT.get(normalizeForMatch(trimmed));
  if (normalizedExact !== undefined) {
    const at = text.indexOf(trimmed);
    return text.slice(0, at) + normalizedExact.trim() + text.slice(at + trimmed.length);
  }

  // Sentence-by-sentence: a multi-sentence summary whose one sentence
  // differs in punctuation still translates sentence by sentence.
  if (/[。！？\n]/.test(trimmed)) {
    const parts = text.split(/(?<=[。！？\n])/);
    if (parts.length > 1) {
      const joined = parts.map((p) => (JP_CHAR.test(p) ? translateJaToEnUncached(p) : p)).join('');
      if (jpCount(joined) < jpCount(text)) {
        return JP_CHAR.test(joined) ? pickBetter(joined, translateNormalized(text)) : joined;
      }
    }
  }

  // Collect every dictionary match, then select greedily by earliest
  // start and longest length so a long phrase always wins over shorter
  // keys contained inside it.
  interface Match { start: number; end: number; value: string }
  const all: Match[] = [];
  let state = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    while (state !== 0 && !AUTOMATON[state].next.has(ch)) state = AUTOMATON[state].fail;
    state = AUTOMATON[state].next.get(ch) ?? 0;
    for (let s = state; s !== -1; s = AUTOMATON[s].dictLink) {
      const node = AUTOMATON[s];
      if (node.outKey && node.outValue !== null) {
        const start = i - node.outKey.length + 1;
        if (shortKeyBoundaryOk(text, start, i + 1, node.outKey)) {
          all.push({ start, end: i + 1, value: node.outValue });
        }
      }
      if (s === 0) break;
    }
  }
  if (!all.length) return pickBetter(text, translateNormalized(text));
  all.sort((a, b) => a.start - b.start || b.end - a.end);
  const matches: Match[] = [];
  let coveredUntil = 0;
  for (const m of all) {
    if (m.start >= coveredUntil) {
      matches.push(m);
      coveredUntil = m.end;
    }
  }
  let result = '';
  let pos = 0;
  for (const m of matches) {
    result += text.slice(pos, m.start) + m.value;
    pos = m.end;
  }
  result += text.slice(pos);
  // Fragments left Japanese behind (variant punctuation inside a long
  // summary): the normalized pass usually clears it.
  if (JP_CHAR.test(result)) result = pickBetter(result, translateNormalized(text));
  return result;
}

/** Prefer whichever candidate leaves less Japanese; ties keep the first. */
function pickBetter(a: string, b: string): string {
  return jpCount(b) < jpCount(a) ? b : a;
}

/* ------------------------------------------------------------------ */
/* Non-destructive DOM application                                     */
/* ------------------------------------------------------------------ */

interface Tracked { original: string; applied: string; language: 'ja' | 'en' }
const textOriginals = new WeakMap<Text, Tracked>();
const attrOriginals = new WeakMap<Element, Map<string, Tracked>>();

function renderValue(original: string, language: 'ja' | 'en'): string {
  return language === 'en' ? translateJaToEn(original) : original;
}

function applyTextNode(node: Text, language: 'ja' | 'en') {
  const current = node.nodeValue ?? '';
  const tracked = textOriginals.get(node);
  // Already rendered for this language and untouched since: nothing to do.
  // This keeps whole-root re-application (see observeDomLanguage) cheap.
  if (tracked && current === tracked.applied && tracked.language === language) return;
  const original = tracked && current === tracked.applied ? tracked.original : current;
  const rendered = renderValue(original, language);
  if (rendered !== current) node.nodeValue = rendered;
  textOriginals.set(node, { original, applied: rendered, language });
}

function applyAttributes(el: Element, language: 'ja' | 'en') {
  let perElement = attrOriginals.get(el);
  for (const attr of ATTRS) {
    const current = el.getAttribute(attr);
    if (current === null) continue;
    const tracked = perElement?.get(attr);
    if (tracked && current === tracked.applied && tracked.language === language) continue;
    const original = tracked && current === tracked.applied ? tracked.original : current;
    const rendered = renderValue(original, language);
    if (rendered !== current) el.setAttribute(attr, rendered);
    if (!perElement) {
      perElement = new Map();
      attrOriginals.set(el, perElement);
    }
    perElement.set(attr, { original, applied: rendered, language });
  }
}

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'NOSCRIPT']);

export function applyDomLanguage(root: Node, language: 'ja' | 'en') {
  const visit = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const parent = (node as Text).parentElement;
      if (parent && (SKIP_TAGS.has(parent.tagName) || parent.closest('[data-no-auto-translate]'))) return;
      applyTextNode(node as Text, language);
      return;
    }
    if (!(node instanceof Element)) return;
    if (node.closest('[data-no-auto-translate]')) return;
    // Attributes (placeholder etc.) translate even on TEXTAREA; only its
    // text/value is user content and must stay untouched. Skipping the
    // element entirely left Add Member summary/details placeholders JA.
    applyAttributes(node, language);
    if (SKIP_TAGS.has(node.tagName)) return;
    for (const child of Array.from(node.childNodes)) {
      // One malformed node must not abort translation of its siblings
      // (e.g. the rest of a freshly mounted tab).
      try { visit(child); } catch { /* keep translating the rest */ }
    }
  };
  visit(root);
}

export function observeDomLanguage(root: HTMLElement, language: 'ja' | 'en') {
  applyDomLanguage(root, language);
  let applying = false;
  const observer = new MutationObserver(() => {
    if (applying) return;
    applying = true;
    try {
      // Re-apply to the whole root instead of trusting individual
      // MutationRecords. A tab switch mounts a large subtree in one
      // commit; if any addedNodes record is missed, coalesced, or a
      // node is moved/reused by React, record-by-record handling can
      // leave that whole screen in Japanese (observed on the org-chart
      // tab: member summaries / "詳細を見る" / "報告先:" stayed JA in
      // EN mode even though the dictionary has those keys).
      // Whole-root application is safe and terminates: nodes already
      // rendered for this language are skipped via the WeakMap check,
      // so the mutations caused by our own writes trigger one extra
      // scan that changes nothing.
      applyDomLanguage(root, language);
    } finally {
      applying = false;
    }
  });
  observer.observe(root, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ATTRS,
  });
  return () => observer.disconnect();
}
