import React from 'react';
import { motion } from 'motion/react';

export function SplashScreen({ onComplete }: { onComplete: () => void }) {
  React.useEffect(() => {
    const timer = setTimeout(() => {
      onComplete();
    }, 4500); // Auto-dismiss after 4.5s if not clicked
    return () => clearTimeout(timer);
  }, [onComplete]);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[200] bg-white flex flex-col items-center justify-center text-slate-900 overflow-hidden"
    >
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[150%] h-[150%] bg-vivo-blue/5 rounded-full blur-[180px] animate-pulse"></div>
      </div>

      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col items-center relative z-10"
      >
        <div className="w-40 h-40 mb-12 relative flex items-center justify-center">
          <div className="absolute inset-0 bg-vivo-blue/10 rounded-[48px] animate-ping opacity-20 duration-[3000ms]"></div>
          <div className="w-full h-full bg-white border border-slate-100 rounded-[48px] flex items-center justify-center shadow-2xl p-8 transform -rotate-3 transition-transform hover:rotate-0">
             <img 
              src="https://upload.wikimedia.org/wikipedia/commons/thumb/3/39/Vivo_logo_2019.svg/1200px-Vivo_logo_2019.svg.png" 
              alt="Vivo" 
              className="w-full h-full object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
        <div className="text-center">
          <h1 className="text-6xl font-serif italic font-black tracking-tighter mb-1 text-vivo-blue uppercase">Vivo</h1>
          <p className="text-[10px] text-slate-400 font-black uppercase tracking-[0.8em] italic">The Elite Authority</p>
        </div>
      </motion.div>
      
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.5 }}
        className="mt-24 text-center relative z-10"
      >
        <p className="text-4xl font-serif italic tracking-tighter text-slate-900/80">Welcome, Elite.</p>
        <div className="w-16 h-1 bg-vivo-gradient mx-auto rounded-full mt-8 shadow-lg shadow-blue-500/20"></div>
      </motion.div>

      <motion.button
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 2.8 }}
        onClick={onComplete}
        className="absolute bottom-20 px-16 py-6 bg-vivo-gradient text-white rounded-full font-black text-xs tracking-[0.4em] uppercase shadow-lg shadow-blue-500/20 hover:scale-105 transition-all active:scale-95"
      >
        Authorize Initial Session
      </motion.button>
    </motion.div>
  );
}
