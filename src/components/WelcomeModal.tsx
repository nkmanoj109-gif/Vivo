import React from 'react';
import { motion } from 'motion/react';
import { Send, CheckCircle2 } from 'lucide-react';

export function WelcomeModal({ onClose }: { onClose: () => void }) {
  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white rounded-[32px] w-full max-w-sm overflow-hidden shadow-2xl relative"
      >
        <div className="p-8 flex flex-col items-center">
          {/* Header Title */}
          <h2 className="text-3xl font-rounded text-gray-500 mb-8 tracking-tighter">Vivo</h2>

          {/* Join Channel Button */}
          <button 
            onClick={() => window.open('https://t.me/Vivo_no1', '_blank')}
            className="w-full bg-[#0088CC] text-white py-6 rounded-2xl flex items-center justify-center gap-4 shadow-xl shadow-blue-200 hover:scale-[1.02] active:scale-95 transition-all mb-10 group"
          >
            <span className="text-xl font-bold tracking-tight">JOIN CHANNEL</span>
            <div className="bg-white/20 p-2 rounded-full group-hover:rotate-12 transition-transform">
              <Send size={24} className="fill-white text-white" />
            </div>
          </button>

          {/* Details */}
          <div className="space-y-6 text-center">
            <p className="text-lg font-bold text-gray-900 tracking-tight">Long-term - App</p>
            <p className="text-lg font-bold text-gray-900 tracking-tight">Daily Income, Daily Withdrawal</p>
            
            <div className="py-2">
              <p className="text-lg font-bold text-gray-900 tracking-tight mb-2">Team Commission:</p>
              <div className="space-y-1">
                <p className="text-lg font-bold text-gray-900 tracking-tight">LV1-20%</p>
                <p className="text-lg font-bold text-gray-900 tracking-tight">LV2-5%</p>
                <p className="text-lg font-bold text-gray-900 tracking-tight">LV3-2%</p>
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-lg font-bold text-gray-900 tracking-tight">Minimum Deposit: 500 Rs</p>
              <p className="text-lg font-bold text-gray-900 tracking-tight">Minimum Withdrawal: 150 Rs</p>
            </div>
          </div>
        </div>

        {/* Confirm Button */}
        <button 
          onClick={onClose}
          className="w-full bg-[#EB2B2D] text-white py-6 text-2xl font-rounded italic shadow-inner active:opacity-90 transition-opacity"
        >
          Confirm
        </button>
      </motion.div>
    </motion.div>
  );
}
