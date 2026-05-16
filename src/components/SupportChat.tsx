
import React from 'react';
import { motion } from 'motion/react';
import { useApp } from '../lib/store';

export function SupportChat() {
  const { currentUser } = useApp();

  if (!currentUser) return null;

  return (
    <motion.button
      drag
      dragMomentum={false}
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.9 }}
      onClick={() => {
        window.location.href = 'https://direct.lc.chat/19687747';
      }}
      className="fixed bottom-6 right-6 w-20 h-20 z-50 cursor-grab active:cursor-grabbing drop-shadow-2xl group"
    >
      <div className="w-full h-full rounded-full border-4 border-white overflow-hidden shadow-2xl relative">
        <img 
          src="https://img.freepik.com/free-vector/chatbot-artificial-intelligence-abstract-concept-illustration_335657-3723.jpg" 
          alt="AI Customer Service" 
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-blue-600/10 group-hover:bg-transparent transition-colors" />
      </div>
      <div className="absolute -top-1 -right-1 bg-emerald-500 w-6 h-6 rounded-full border-2 border-white shadow-lg animate-pulse" />
      <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap bg-slate-900 text-white text-[8px] font-black uppercase tracking-[0.2em] px-3 py-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-xl">
        Live AI Support
      </div>
    </motion.button>
  );
}
