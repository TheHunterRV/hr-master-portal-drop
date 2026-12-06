import React, { useState, useRef, useEffect } from 'react';
import { 
  Send, 
  MessageSquare, 
  HelpCircle, 
  User, 
  Headphones, 
  Building, 
  FileSpreadsheet, 
  PlaneTakeoff,
  TrendingUp,
  RotateCcw
} from 'lucide-react';
import Markdown from 'react-markdown';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: Date;
}

interface ChatbotViewProps {
  token: string | null;
}

const PRESET_PROMPTS = [
  "How many active employees are in the directory?",
  "What active leave applications are currently pending?",
  "List all open job openings on the recruitment board.",
  "Which departments have the highest headcount?"
];

export const ChatbotView: React.FC<ChatbotViewProps> = ({ token }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-msg',
      sender: 'assistant',
      text: "Hello! I am **HR Master Concierge**, your organizational assistant. I have live access to active staff sheets, leaves diaries, and job board openings. Ask me anything about headcount, pending reviews, department summaries, or HR processes!",
      timestamp: new Date()
    }
  ]);
  const [inputVal, setInputVal] = useState<string>('');
  const [sending, setSending] = useState<boolean>(false);
  
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || sending) return;
    
    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      text: textToSend,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);
    setInputVal('');
    setSending(true);

    try {
      const res = await fetch('/api/concierge/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          message: textToSend,
          // Feed last 8 items as context
          chatHistory: messages.slice(-8).map(m => ({
            role: m.sender === 'user' ? 'user' : 'model',
            parts: [{ text: m.text }]
          }))
        })
      });

      if (res.ok) {
        const data = await res.json();
        const replyMsg: ChatMessage = {
          id: `reply-${Date.now()}`,
          sender: 'assistant',
          text: data.reply || "I encountered a communication gap. Please rephrase your query.",
          timestamp: new Date()
        };
        setMessages(prev => [...prev, replyMsg]);
      } else {
        const err = await res.json();
        setMessages(prev => [...prev, {
          id: `err-${Date.now()}`,
          sender: 'assistant',
          text: `⚠️ **Portal Integration Faulted:** ${err.error || "Failed context validation."}`,
          timestamp: new Date()
        }]);
      }
    } catch (err: any) {
      setMessages(prev => [...prev, {
        id: `err-${Date.now()}`,
        sender: 'assistant',
        text: `⚠️ **Network Connection Interrupted:** Could not bind request packets.`,
        timestamp: new Date()
      }]);
    } finally {
      setSending(false);
    }
  };

  const handleClearHistory = () => {
    if (confirm("Clear conversational index thread?")) {
      setMessages([
        {
          id: 'welcome-msg',
          sender: 'assistant',
          text: "Welcome back! History purged successfully. Submit any question or pick a prompt topic below.",
          timestamp: new Date()
        }
      ]);
    }
  };

  return (
    <div className="bg-white rounded-sm border border-gray-100 flex flex-col h-[75vh] overflow-hidden" id="chatbot-frame">
      {/* Visual Header */}
      <div className="px-6 py-4 border-b border-gray-100 bg-slate-50 flex items-center justify-between">
        <div className="flex items-center space-x-2.5">
          <div className="h-9 w-9 bg-indigo-50 text-indigo-600 rounded-sm flex items-center justify-center">
            <MessageSquare className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-bold text-gray-900 leading-none">HR assistant</h3>
            <span className="text-[10px] text-emerald-600 font-extrabold uppercase mt-0.5 block flex items-center">
              <span className="h-1.5 w-1.5 bg-emerald-500 rounded-full mr-1" />
              AI-assisted replies
            </span>
          </div>
        </div>
        <button
          onClick={handleClearHistory}
          className="p-1 px-2 hover:bg-slate-100 rounded-sm text-[10px] font-bold text-slate-400 flex items-center space-x-1"
          title="Clear chat thread"
          id="btn-clear-chat"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Clear chat</span>
        </button>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/55 scrollbar-thin">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex items-start max-w-(--breakpoint-md) space-x-3 ${
              m.sender === 'user' ? 'flex-row-reverse space-x-reverse ml-auto' : 'mr-auto'
            }`}
          >
            {/* Avatar block */}
            <div className={`h-8.5 w-8.5 rounded-sm flex items-center justify-center font-bold text-xs ${
              m.sender === 'user' ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-indigo-600'
            }`}>
              {m.sender === 'user' ? <User className="h-4 w-4" /> : <Headphones className="h-4 w-4" />}
            </div>

            {/* Bubble content */}
            <div className={`p-4 rounded-sm text-xs leading-relaxed space-y-1 block max-w-sm sm:max-w-md md:max-w-xl ${
              m.sender === 'user' 
              ? 'bg-indigo-600 text-white font-semibold rounded-tr-xs' 
              : 'bg-white text-gray-800 rounded-tl-xs border border-slate-150'
            }`}>
              <div className="markdown-body select-text">
                <Markdown>{m.text}</Markdown>
              </div>
              <span className={`text-[8px] font-mono block text-right mt-1.5 ${
                m.sender === 'user' ? 'text-indigo-200' : 'text-gray-400'
              }`}>
                {m.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </div>
        ))}

        {sending && (
          <div role="status" className="text-sm text-slate-600">
            <span className="text-[10px] uppercase font-bold text-gray-450 tracking-wider">Preparing reply?</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Preset prompt helper pills */}
      <div className="px-6 py-2 border-t border-gray-100 flex items-center space-x-2 overflow-x-auto scrollbar-none whitespace-nowrap bg-slate-50/20">
        <HelpCircle className="h-3.5 w-3.5 text-gray-450 flex-shrink-0" />
        {PRESET_PROMPTS.map((prompt, idx) => (
          <button
            key={idx}
            onClick={() => handleSendMessage(prompt)}
            disabled={sending}
            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 active:bg-indigo-50 border border-slate-200 text-slate-650 rounded-sm text-[10px] font-bold whitespace-nowrap cursor-pointer"
            id={`preset-pill-${idx}`}
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Inputs tray */}
      <div className="p-4 border-t border-gray-100 bg-white flex items-center space-x-2">
        <input
          type="text"
          placeholder="Ask HR assistant about rosters, logs, or payouts..."
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSendMessage(inputVal);
          }}
          className="flex-1 px-4 py-2 text-xs bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white focus:outline-hidden rounded-sm leading-none"
          id="chat-input-box"
        />
        <button
          onClick={() => handleSendMessage(inputVal)}
          disabled={!inputVal.trim() || sending}
          className="p-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-sm"
          id="chat-send-btn"
        >
          <Send className="h-4 w-4" fill="currentColor" />
        </button>
      </div>
    </div>
  );
};
