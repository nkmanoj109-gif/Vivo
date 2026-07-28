import React from 'react';
import { motion } from 'motion/react';
import { Send, X, ArrowUpRight } from 'lucide-react';
import { useApp } from '../lib/store';

export function WelcomeModal({ onClose }: { onClose: () => void }) {
  const { appSettings } = useApp();
  const minDeposit = appSettings?.minDeposit ?? 599;
  const minWithdrawal = appSettings?.minWithdrawal ?? 280;

  const welcomeTitle = appSettings?.welcomeTitle ?? "★ OFFICIAL PLATFORM RELEASES ★";
  const welcomeSubtitle = appSettings?.welcomeSubtitle ?? "Launching Worldwide on July 22nd";
  const welcomeAnnouncement = appSettings?.welcomeAnnouncement ?? "We are thrilled to announce that our official vivo platform will be available to download from the Google Play Store and Apple App Store on July 22nd.";
  const telegramChannel = appSettings?.channelTelegram ?? "https://t.me/Vivo_no1";

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
    >
      <motion.div 
        initial={{ scale: 0.9, opacity: 0, y: 30 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: 30 }}
        transition={{ type: "spring", damping: 25, stiffness: 350 }}
        className="bg-zinc-950 rounded-[32px] w-full max-w-lg overflow-hidden shadow-[0_0_50px_rgba(251,191,36,0.12)] border border-yellow-500/10 relative flex flex-col"
      >
        {/* Floating Close Button at top corner */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-[110] w-10 h-10 rounded-full bg-black/60 hover:bg-red-500/80 text-white flex items-center justify-center border border-white/10 hover:border-red-500/30 active:scale-95 transition-all shadow-lg"
          title="Close Welcome Page"
        >
          <X size={20} />
        </button>

        {/* The Official Launch Announcement Image (Same to Same) */}
        <div className="relative w-full aspect-[1.8/1] overflow-hidden bg-black group">
          <img 
            src="/vivo_launch.png" 
            alt="vivo V-Appstore Launch Announcement" 
            className="w-full h-full object-contain select-none"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/10 to-transparent"></div>
          
          {/* Subtle live indicator tag */}
          <div className="absolute top-4 left-4 bg-teal-500 text-black text-[9px] font-black uppercase px-2.5 py-1 rounded-full flex items-center gap-1 shadow border border-teal-400/20">
            <span className="w-1.5 h-1.5 bg-white rounded-full animate-ping"></span>
            <span>Official Event</span>
          </div>
        </div>

        {/* Content Details & Core Info */}
        <div className="px-6 pb-6 pt-3 space-y-4">
          <div className="text-center space-y-1">
            <h2 className="text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-amber-400 to-yellow-200 uppercase tracking-widest leading-none font-sans">
              {welcomeTitle}
            </h2>
            <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-widest italic">
              {welcomeSubtitle}
            </p>
          </div>

          {/* Quick Specifications Table */}
          <div className="bg-zinc-900/60 rounded-2xl border border-zinc-800 p-4 space-y-3">
            <div className="grid grid-cols-2 gap-3 border-b border-zinc-800 pb-3">
              <div>
                <span className="text-[8px] text-zinc-500 uppercase tracking-wider block">Minimum Deposit</span>
                <span className="text-sm font-black text-white font-mono">₹{minDeposit.toLocaleString('en-IN')}</span>
              </div>
              <div className="border-l border-zinc-800 pl-3">
                <span className="text-[8px] text-zinc-500 uppercase tracking-wider block">Minimum Withdrawal</span>
                <span className="text-sm font-black text-emerald-400 font-mono">₹{minWithdrawal.toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div className="flex justify-between items-center text-[9px] font-black uppercase text-zinc-400 tracking-wider">
              <span>LV1 Commission: <strong className="text-emerald-400 font-mono">8%</strong></span>
              <span className="w-1.5 h-1.5 bg-zinc-800 rounded-full"></span>
              <span>LV2 Commission: <strong className="text-emerald-400 font-mono">3%</strong></span>
              <span className="w-1.5 h-1.5 bg-zinc-800 rounded-full"></span>
              <span>LV3 Commission: <strong className="text-emerald-400 font-mono">1%</strong></span>
            </div>
          </div>

          {/* App Store & Google Play Announcement (Same to Same flyer logic) */}
          <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 p-4 rounded-2xl border border-yellow-500/20 space-y-3 shadow-inner relative group overflow-hidden">
            <div className="absolute top-0 right-0 w-16 h-16 bg-yellow-500/5 rounded-full blur-xl"></div>
            <div className="flex items-center justify-between">
              <p className="text-[9px] text-yellow-400 font-black uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 bg-yellow-400 rounded-full animate-pulse"></span>
                Google Play & App Store Release
              </p>
              <span className="text-[8px] text-zinc-500 font-black uppercase tracking-widest bg-zinc-800/80 px-2 py-0.5 rounded-full border border-zinc-700/50">
                Official Launch
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center gap-2.5 bg-black/60 p-2.5 rounded-xl border border-zinc-800/80 hover:border-yellow-500/20 transition-all">
                {/* Google Play Styled Icon */}
                <div className="w-8 h-8 rounded-lg bg-zinc-900 flex items-center justify-center border border-zinc-700/50 shrink-0">
                  <svg className="w-4 h-4 text-amber-400" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M3,5.27V18.73L16.55,12L3,5.27M17.87,11.33L19.24,12L17.87,12.67L16.55,12L17.87,11.33M3,3.15L16.55,12L3,20.85V3.15M17.87,11.33C17.87,11.33 17.87,11.33 17.87,11.33Z" />
                  </svg>
                </div>
                <div>
                  <span className="text-[7px] text-zinc-500 uppercase block leading-none font-bold">Download on</span>
                  <span className="text-[9px] text-white font-black block tracking-tight leading-normal">Google Play</span>
                  <span className="text-[7px] text-yellow-400 font-extrabold uppercase block leading-none mt-0.5 animate-pulse">July 22nd</span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 bg-black/60 p-2.5 rounded-xl border border-zinc-800/80 hover:border-yellow-500/20 transition-all">
                {/* Apple Styled Icon */}
                <div className="w-8 h-8 rounded-lg bg-zinc-900 flex items-center justify-center border border-zinc-700/50 shrink-0">
                  <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M18.71,19.5C17.88,20.74 17,21.95 15.66,22C14.32,22.05 13.89,21.24 12.37,21.24C10.84,21.24 10.37,21.97 9.1,22C7.79,22.05 6.8,20.68 5.96,19.5C4.25,17 2.94,12.45 4.7,9.39C5.57,7.87 7.13,6.91 8.82,6.88C10.1,6.86 11.32,7.75 12.11,7.75C12.89,7.75 14.37,6.68 15.92,6.84C16.57,6.87 18.39,7.1 19.56,8.82C19.47,8.88 17.39,10.1 17.41,12.63C17.44,15.65 20.06,16.66 20.1,16.67C20.08,16.74 19.67,18.11 18.71,19.5M15.97,4.17C16.63,3.37 17.07,2.28 16.95,1C16,1.04 14.9,1.6 14.24,2.38C13.68,3.04 13.19,4.14 13.34,5.39C14.39,5.47 15.4,4.88 15.97,4.17Z" />
                  </svg>
                </div>
                <div>
                  <span className="text-[7px] text-zinc-500 uppercase block leading-none font-bold">Download on the</span>
                  <span className="text-[9px] text-white font-black block tracking-tight leading-normal">App Store</span>
                  <span className="text-[7px] text-yellow-400 font-extrabold uppercase block leading-none mt-0.5 animate-pulse">July 22nd</span>
                </div>
              </div>
            </div>
            <p className="text-[8px] text-zinc-400 text-center font-semibold tracking-wide leading-relaxed px-1">
              "{welcomeAnnouncement}"
            </p>
          </div>

          <p className="text-[9px] text-zinc-500 text-center uppercase tracking-wide leading-relaxed font-semibold">
            Contact online services if you need credit rewards or experience any issues with daily auto withdrawals!
          </p>

          {/* Double Call to Actions */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              onClick={() => window.open(telegramChannel, '_blank')}
              className="bg-gradient-to-r from-[#0088CC] to-[#00a2f3] text-white font-black text-[10px] uppercase tracking-wider py-4 px-4 rounded-xl shadow-lg border border-[#0099e6]/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2"
            >
              <Send size={12} className="fill-white" />
              <span>Join TG Channel</span>
            </button>
            <button
              onClick={onClose}
              className="bg-gradient-to-r from-red-600 to-rose-700 text-white font-black text-[10px] uppercase tracking-wider py-4 px-4 rounded-xl shadow-lg border border-red-500/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-1.5"
            >
              <span>Enter Platform</span>
              <ArrowUpRight size={12} />
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
