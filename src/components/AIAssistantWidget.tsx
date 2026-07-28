import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bot, Send, X, RefreshCw, MessageSquare, Sparkles, User, HelpCircle } from 'lucide-react';
import { useApp } from '../lib/store';
import { getSupportResponse } from '../services/geminiService';

interface ChatMessage {
  role: 'user' | 'model';
  parts: { text: string }[];
}

export function AIAssistantWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  
  const { 
    currentUser, 
    balance, 
    allUsers, 
    depositRequests, 
    withdrawalRequests, 
    investments, 
    transactions,
    appSettings
  } = useApp();

  const telegramSupportUrl = appSettings?.supportTelegram ?? "https://t.me/Radika_Raman";
  const telegramSupportHandle = telegramSupportUrl.includes("t.me/") 
    ? "@" + telegramSupportUrl.split("t.me/")[1] 
    : telegramSupportUrl;

  const chatEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom on updates
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping, isOpen]);

  const handleReset = () => {
    setMessages([]);
    setIsTyping(false);
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputValue.trim() || isTyping) return;

    const userText = inputValue;
    setInputValue('');

    // Add user message to state
    const userMessage: ChatMessage = {
      role: 'user',
      parts: [{ text: userText }]
    };
    
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setIsTyping(true);

    // Prepare full state for contextual analysis by Gemini block
    const appStateSnapshot = {
      currentUser,
      balance,
      registeredUsers: allUsers,
      depositRequests,
      withdrawalRequests,
      investments,
      transactions
    };

    try {
      // Call standard getSupportResponse service
      const res = await getSupportResponse(userText, messages, appStateSnapshot);
      
      const assistantMessage: ChatMessage = {
        role: 'model',
        parts: [{ text: res.text }]
      };
      
      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      console.error("AI Assistant support failed:", error);
      const errorMessage: ChatMessage = {
        role: 'model',
        parts: [{ text: `I'm experiencing difficulty reaching my main server. Please try submitting again, or connect directly to Telegram support at ${telegramSupportHandle}.` }]
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="fixed bottom-24 right-5 md:right-8 z-50 pointer-events-auto font-sans select-none">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 30 }}
            transition={{ type: "spring", damping: 25, stiffness: 350 }}
            className="bg-white rounded-[32px] w-[350px] sm:w-[380px] h-[520px] shadow-[0_20px_60px_rgba(0,140,211,0.15)] border border-blue-500/10 flex flex-col overflow-hidden mb-4"
          >
            {/* Header Section */}
            <div className="bg-gradient-to-r from-vivo-blue to-teal-500 p-4 text-white flex items-center justify-between shadow relative overflow-hidden shrink-0">
              <div className="absolute inset-0 bg-grid-white/[0.05] pointer-events-none"></div>
              <div className="flex items-center gap-3 relative z-10">
                <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center border border-white/10 shrink-0 shadow-inner">
                  <Bot size={22} className="text-white animate-pulse" />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider leading-none">V-Appstore AI</h3>
                  <div className="flex items-center gap-1 mt-1">
                    <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-ping"></span>
                    <span className="text-[9px] font-bold text-white/80 uppercase tracking-widest">Always Active</span>
                  </div>
                </div>
              </div>

              {/* Utility Button Actions */}
              <div className="flex items-center gap-1 relative z-10">
                <button
                  onClick={handleReset}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/25 flex items-center justify-center transition-all"
                  title="Reset Conversation"
                >
                  <RefreshCw size={13} />
                </button>
                <button
                  onClick={() => setIsOpen(false)}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-red-500/80 flex items-center justify-center transition-all"
                  title="Close Assistant"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            {/* Chat Body Container */}
            <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-gray-50/50 no-scrollbar">
              {/* Static Greeting Message */}
              <div className="flex gap-2.5 items-start">
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-vivo-blue to-cyan-500 text-white flex items-center justify-center shrink-0 shadow-md">
                  <Bot size={15} />
                </div>
                <div className="bg-white rounded-2xl p-3 shadow-sm border border-gray-100 text-[11px] font-semibold text-gray-700 leading-relaxed max-w-[80%] uppercase tracking-wider">
                  Hello! I am the official Vivo Support Assistant powered by Gemini AI. 
                  Please share your <strong className="text-vivo-blue font-black underline">Registered Mobile Number</strong> so I can pull up and analyze your withdrawal orders, deposit receipts, and account activity automatically!
                </div>
              </div>

              {/* Message Feed list */}
              {messages.map((msg, index) => {
                const isUser = msg.role === 'user';
                return (
                  <div key={index} className={`flex gap-2.5 items-start ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 shadow-md ${isUser ? 'bg-gradient-to-tr from-gray-700 to-gray-900 text-white' : 'bg-gradient-to-tr from-vivo-blue to-teal-500 text-white'}`}>
                      {isUser ? <User size={15} /> : <Bot size={15} />}
                    </div>
                    <div className={`p-3 rounded-2xl shadow-sm max-w-[80%] text-[11px] font-semibold tracking-wider uppercase leading-relaxed ${isUser ? 'bg-gradient-to-r from-vivo-blue to-blue-600 text-white border border-blue-500/10' : 'bg-white text-gray-700 border border-gray-100'}`}>
                      {msg.parts[0].text}
                    </div>
                  </div>
                );
              })}

              {/* Bot typing state info indicator */}
              {isTyping && (
                <div className="flex gap-2.5 items-start">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-vivo-blue to-teal-500 text-white flex items-center justify-center shrink-0 shadow-md">
                    <Bot size={15} />
                  </div>
                  <div className="bg-white rounded-2xl p-3 shadow-sm border border-gray-100 flex items-center gap-1.5 py-4 px-5">
                    <span className="w-2 h-2 bg-vivo-blue rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                    <span className="w-2 h-2 bg-vivo-blue rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                    <span className="w-2 h-2 bg-vivo-blue rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                  </div>
                </div>
              )}
              
              <div ref={chatEndRef} />
            </div>

            {/* Bottom Form Submission Panel */}
            <form onSubmit={handleSend} className="p-3 bg-white border-t border-gray-100 flex gap-2 items-center shrink-0">
              <input
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder="Type your phone number or query..."
                className="flex-1 px-4 py-3 text-xs bg-gray-50 border border-gray-200 rounded-2xl focus:outline-none focus:border-vivo-blue/50 text-gray-800 font-bold uppercase tracking-widest placeholder-gray-400"
              />
              <button
                type="submit"
                disabled={!inputValue.trim() || isTyping}
                className="w-10 h-10 bg-gradient-to-tr from-vivo-blue to-cyan-500 text-white rounded-2xl flex items-center justify-center hover:scale-105 active:scale-95 transition-all shadow-md shadow-blue-500/10 disabled:opacity-50"
              >
                <Send size={15} />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating launcher trigger button */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            onClick={() => {
              window.location.href = "https://tawk.to/chat/6910f6a2aadb9719591b698f/1j9l46rvg";
            }}
            className="p-4 bg-gradient-to-tr from-vivo-blue to-teal-500 text-white rounded-full shadow-2xl border-2 border-white flex items-center justify-center hover:scale-105 active:scale-95 transition-all shadow-blue-500/20 group relative"
            id="open-ai-assistant"
          >
            <Bot size={26} className="animate-pulse" />
            <span className="absolute top-0 right-0 w-3 h-3 bg-teal-400 border-2 border-white rounded-full animate-ping"></span>
            <span className="absolute top-0 right-0 w-3 h-3 bg-teal-500 border-2 border-white rounded-full"></span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
