import React, { useState } from 'react';
import { Send, Bot, User, Sparkles, Loader2, HelpCircle } from 'lucide-react';

interface Message {
  sender: 'user' | 'assistant';
  text: string;
}

export const AiAssistantChat: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      sender: 'assistant',
      text: 'Hello! I am Jennifer (司令塔・企画 - Commander & Planning powered by GPT), representing the ASSIE AI Universal Control System. How can I help you understand our organization chart, roles, or two-tier gate protocols today?',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userText = input.trim();
    setInput('');
    setMessages((prev) => [...prev, { sender: 'user', text: userText }]);
    setLoading(true);

    try {
      const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
      const res = await fetch(`${apiBaseUrl}/api/chat`, {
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
          { sender: 'assistant', text: data.error || 'Sorry, I encountered an error answering your request.' },
        ]);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { sender: 'assistant', text: 'Network error connecting to Jennifer AI assistant.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const samplePrompts = [
    'What is President assie\'s role and final authority?',
    'Explain the two-tier gate (二段の鍵) for code and credits.',
    'Who is responsible for sales emails and what page is published?',
    'What AI model powers Jenny and Sakana-kun?',
  ];

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col h-[600px]">
      {/* Header */}
      <div className="bg-slate-900 text-white p-4 sm:p-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold font-display">Jennifer &amp; AI Team Q&amp;A</h3>
              <span className="px-2 py-0.5 rounded-full bg-indigo-500/30 text-indigo-300 text-[10px] font-semibold uppercase tracking-wider">
                Powered by Gemini
              </span>
            </div>
            <p className="text-xs text-slate-300">Ask questions about ASSIE Office org chart &amp; workflows</p>
          </div>
        </div>
        <Sparkles className="w-5 h-5 text-indigo-400 hidden sm:block" />
      </div>

      {/* Suggested Prompts */}
      <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex items-center gap-2 overflow-x-auto">
        <span className="text-xs font-semibold uppercase text-slate-400 shrink-0 flex items-center gap-1">
          <HelpCircle className="w-3.5 h-3.5" /> Quick Ask:
        </span>
        {samplePrompts.map((prompt, idx) => (
          <button
            key={idx}
            onClick={() => setInput(prompt)}
            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-100 whitespace-nowrap shadow-xs transition-colors"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Message List */}
      <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4 bg-slate-50/50">
        {messages.map((msg, index) => (
          <div
            key={index}
            className={`flex items-start gap-3 ${msg.sender === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                msg.sender === 'user' ? 'bg-slate-900 text-white' : 'bg-indigo-600 text-white'
              }`}
            >
              {msg.sender === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
            </div>
            <div
              className={`max-w-[80%] p-4 rounded-2xl text-sm leading-relaxed ${
                msg.sender === 'user'
                  ? 'bg-slate-900 text-white rounded-tr-none'
                  : 'bg-white text-slate-800 border border-slate-200 shadow-sm rounded-tl-none'
              }`}
            >
              {msg.text}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="bg-white text-slate-500 border border-slate-200 p-4 rounded-2xl rounded-tl-none text-sm flex items-center gap-2 shadow-sm">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              Jennifer is formulating response...
            </div>
          </div>
        )}
      </div>

      {/* Input Form */}
      <form onSubmit={handleSend} className="p-4 bg-white border-t border-slate-200 flex items-center gap-3">
        <input
          type="text"
          placeholder="Ask Jennifer about any team member, role, or gate protocol..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="flex-1 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white transition-all"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="px-5 py-3 rounded-xl bg-slate-900 text-white font-medium text-sm hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center gap-2 shadow-sm shrink-0"
        >
          <span>Send</span>
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
