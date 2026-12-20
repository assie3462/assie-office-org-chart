import React, { useState } from 'react';
import { Send, User, Loader2, HelpCircle, MessageSquareDashed } from 'lucide-react';

interface Message {
  sender: 'user' | 'assistant';
  text: string;
}

export const AiAssistantChat: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      sender: 'assistant',
      text: 'こんにちは！［ assie , Productions - Fukuoka . ］の司令塔・企画担当「Jennifer」です。組織図の役割分担、fukuoka.website を核とした医療・福祉Web案件の獲得フロー、または二段の鍵（総司令Go / 社長Go）についてなど、何でも尋ねくださいね。[ I can also assist you in English. ]',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [temporaryChat, setTemporaryChat] = useState(false);
  const resetChat = () => setMessages([]);
  const handleTemporaryChat = () => {
    if (temporaryChat) resetChat();
    setTemporaryChat((current) => !current);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userText = input.trim();
    setInput('');
    setMessages((prev) => [...prev, { sender: 'user', text: userText }]);
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userText }),
      });
      const data = await res.json();
      if (res.ok && data.text) {
        setMessages((prev) => [...prev, { sender: 'assistant', text: data.text }]);
      } else {
        setMessages((prev) => [
          ...prev,
          { sender: 'assistant', text: data.error || '申し訳ありません、回答の生成中にエラーが発生しました。' },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { sender: 'assistant', text: 'Jennifer AI アシスタントとの通信中にネットワークエラーが発生しました。' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const samplePrompts = [
    '社長 あっしぃ , の最終承認権限（総司令Go / 社長Go）とは？',
    '医療・福祉向けWebデザイン案件の業務運用フローを教えて',
    '営業メール（/sales-mail）と Reed_Mow, の役割は？',
    'Jenny と さかなクン、Neon の担当業務の違いは？',
    'fukuoka.website を使ったWeb案件の進め方は？',
    'APIとは何？初心者向けに説明して',
  ];

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col h-[min(600px,calc(100dvh-170px))] min-h-[420px]">
      {/* Header */}
      <div className="bg-slate-900 text-white p-3 sm:p-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-indigo-600 flex items-center justify-center text-white shadow-md shrink-0 overflow-hidden">
            <img src="/Jennifer.png" alt="Jennifer" className="w-full h-full rounded-full object-cover object-center" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-bold font-display">Jennifer ，AI 相談室</h3>
              <span className="px-2 py-0.5 rounded-full bg-indigo-500/30 text-indigo-300 text-[10px] font-semibold tracking-wider">
                司令塔・企画
              </span>
            </div>
            <p className="text-xs text-slate-300">組織・業務・用語解説・日常の相談 など</p>
          </div>
        </div>
        <button type="button" onClick={handleTemporaryChat} aria-label="一時チャット。再度押すと履歴を全削除" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 px-2.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"><MessageSquareDashed className="w-4 h-4" />{temporaryChat ? "履歴を削除" : "一時チャット"}</button>
      </div>

      {/* Suggested Prompts */}
      <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 flex items-center gap-2 overflow-x-auto">
        <span className="text-xs font-semibold text-slate-400 shrink-0 flex items-center gap-1">
          <HelpCircle className="w-3.5 h-3.5" /> よくある質問:
        </span>
        {samplePrompts.map((prompt, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setInput(prompt)}
            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-100 whitespace-nowrap shadow-xs transition-colors"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Message List */}
      <div className="flex-1 p-3 sm:p-5 overflow-y-auto space-y-3 bg-slate-50/50">
        {messages.map((msg, index) => (
          <div
            key={index}
            className={`flex items-start gap-3 ${msg.sender === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
          >
            <div
              className={`w-9 h-9 rounded-full overflow-hidden flex items-center justify-center shrink-0 ${
                msg.sender === 'user' ? 'bg-slate-900 text-white' : 'bg-indigo-600 text-white'
              }`}
            >
              {msg.sender === 'user' ? <User className="w-4 h-4" /> : <img src="/Jennifer.png" alt="Jennifer" className="w-full h-full rounded-full object-cover object-center" />}
            </div>
            <div
              className={`max-w-[80%] p-4 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                msg.sender === 'user'
                  ? 'bg-slate-900 text-white rounded-tr-none'
                  : 'bg-white text-slate-800 border border-slate-200 shadow-sm rounded-tl-none'
              }`}
            >
              {msg.text.split("[ I can also assist you in English. ]").map((part, partIndex, all) => <React.Fragment key={partIndex}>{part}{partIndex < all.length - 1 && <strong>[ I can also assist you in English. ]</strong>}</React.Fragment>)}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <img src="/Jennifer.png" alt="Jennifer" className="w-full h-full rounded-full object-cover object-center" />
            </div>
            <div className="bg-white text-slate-500 border border-slate-200 p-4 rounded-2xl rounded-tl-none text-sm flex items-center gap-2 shadow-sm">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              Jennifer が回答を作成しています...
            </div>
          </div>
        )}
      </div>

      {/* Input Form */}
      <form onSubmit={handleSend} className="p-3 sm:p-4 bg-white border-t border-slate-200 flex items-center gap-2 sm:gap-3">
        <input
          type="text"
          placeholder="仕事の質問、用語解説、ちょっとした相談もどうぞ..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="min-w-0 flex-1 px-3 sm:px-4 py-2.5 sm:py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white transition-all"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="px-3 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-slate-900 text-white font-medium text-sm hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center gap-2 shadow-sm shrink-0"
        >
          <span>送信</span>
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
