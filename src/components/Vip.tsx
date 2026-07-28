import React from "react";
import { motion } from "motion/react";
import { ArrowLeft, Crown, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../lib/store";

export function VipView() {
  const navigate = useNavigate();
  const { getVipInfo } = useApp();
  const currentVip = getVipInfo();

  // Determine thresholds and progress
  const getPrevThreshold = (level: number) => {
    const list = [0, 2, 5, 12, 25, 50, 100, 300, 700, 1500];
    return list[level] ?? 0;
  };
  const prevThreshold = getPrevThreshold(currentVip.level);
  const targetThreshold = currentVip.nextLevelThreshold;
  const subordinates = currentVip.subordinatesCount || 0;
  
  let percent = 0;
  if (currentVip.level >= 9) {
    percent = 100;
  } else {
    const range = targetThreshold - prevThreshold;
    const completed = subordinates - prevThreshold;
    percent = Math.max(0, Math.min(100, (completed / Math.max(1, range)) * 100));
  }

  // VIP data exactly matching the screenshot
  const vipData = [
    {
      level: 1,
      name: "VIP 1",
      requirements: "2 subordinates",
      rebatePurchase: "6%",
      rebateProfit: "2.1.1",
      bgGradient: "from-[#6EE7B7] to-[#10B981]", // Minty Green Gradient
    },
    {
      level: 2,
      name: "VIP 2",
      requirements: "5 subordinates",
      rebatePurchase: "7%",
      rebateProfit: "2.1.1",
      bgGradient: "from-[#93C5FD] to-[#3B82F6]", // Cool Blue Gradient
    },
    {
      level: 3,
      name: "VIP 3",
      requirements: "12 subordinates",
      rebatePurchase: "8%",
      rebateProfit: "3.1.1",
      bgGradient: "from-[#C084FC] to-[#8B5CF6]", // Purple/Lavender Gradient
    },
    {
      level: 4,
      name: "VIP 4",
      requirements: "25 subordinates",
      rebatePurchase: "9%",
      rebateProfit: "3.2.1",
      bgGradient: "from-[#FCA5A5] to-[#EF4444]", // Coral/Red Gradient
    },
    {
      level: 5,
      name: "VIP 5",
      requirements: "50 subordinates",
      rebatePurchase: "10%",
      rebateProfit: "4.2.1",
      bgGradient: "from-[#FCD34D] to-[#F59E0B]", // Yellow/Orange Gradient
    },
    {
      level: 6,
      name: "VIP 6",
      requirements: "100 subordinates",
      rebatePurchase: "11%",
      rebateProfit: "4.2.1",
      bgGradient: "from-[#34D399] to-[#059669]", // Emerald Dark Gradient
    },
    {
      level: 7,
      name: "VIP 7",
      requirements: "300 subordinates",
      rebatePurchase: "12%",
      rebateProfit: "5.2.1",
      bgGradient: "from-[#60A5FA] to-[#1D4ED8]", // Navy/Royal Blue Gradient
    },
    {
      level: 8,
      name: "VIP 8",
      requirements: "700 subordinates",
      rebatePurchase: "13%",
      rebateProfit: "6.3.2",
      bgGradient: "from-[#A78BFA] to-[#5B21B6]", // Indigo/Deep Violet Gradient
    },
    {
      level: 9,
      name: "VIP 9",
      requirements: "1500 subordinates",
      rebatePurchase: "14%",
      rebateProfit: "8.3.2",
      bgGradient: "from-[#FBBF24] via-[#F59E0B] to-[#B45309]", // Golden Luxury Gradient
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#1A183E] via-[#100D28] to-[#0E0B1F] text-white -m-6 lg:-m-12 p-6 lg:p-12 pb-24 relative overflow-hidden">
      
      {/* Immersive glowing background effects */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-[300px] left-10 w-[300px] h-[300px] bg-purple-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* 1. Header Navigation */}
      <div className="flex items-center gap-4 relative z-10 mb-8">
        <button 
          onClick={() => navigate(-1)}
          className="p-3 bg-white/5 hover:bg-white/10 active:scale-95 border border-white/10 rounded-2xl transition-all cursor-pointer"
        >
          <ArrowLeft size={18} />
        </button>
        <span className="text-xl font-bold tracking-tight">VIP</span>
      </div>

      {/* 2. Top Visual Section */}
      <div className="flex flex-col items-center justify-center text-center relative z-10 py-6 mb-8">
        <div className="relative w-40 h-40 flex items-center justify-center mb-6">
          {/* Neon gemstone backdrop glow */}
          <div className="absolute inset-0 bg-blue-500/20 rounded-full blur-2xl animate-pulse" />
          
          {/* Custom SVG Gemstone Pentagon matching screenshot */}
          <svg className="w-32 h-32 drop-shadow-[0_10px_15px_rgba(147,197,253,0.3)] animate-bounce-slow" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="gemGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#A5B4FC" />
                <stop offset="30%" stopColor="#818CF8" />
                <stop offset="70%" stopColor="#4F46E5" />
                <stop offset="100%" stopColor="#312E81" />
              </linearGradient>
              <linearGradient id="facetGradient" x1="50%" y1="0%" x2="50%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
            </defs>
            {/* Outer Pentagon base */}
            <polygon points="50,5 95,38 78,92 22,92 5,38" fill="url(#gemGradient)" />
            {/* Glossy top triangle facet */}
            <polygon points="50,5 95,38 50,50" fill="url(#facetGradient)" />
            <polygon points="50,5 5,38 50,50" fill="url(#facetGradient)" />
            {/* Bottom facets */}
            <polygon points="50,50 95,38 78,92" fill="#4338CA" fillOpacity="0.3" />
            <polygon points="50,50 5,38 22,92" fill="#4338CA" fillOpacity="0.3" />
            <polygon points="50,50 22,92 78,92" fill="#312E81" fillOpacity="0.4" />
            
            {/* Inner Glowing 'V' letter */}
            <path d="M35,32 L46,65 C47,68 53,68 54,65 L65,32" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M35,32 L46,65 C47,68 53,68 54,65 L65,32" stroke="url(#facetGradient)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>

        {/* Caption */}
        <p className="text-sm font-sans italic text-slate-300 font-medium px-4 max-w-sm">
          In Vivo Finance , different VIP levels enjoy different benefits.
        </p>

        {/* VIP Progression Milestone Tracker Box */}
        <div className="mt-8 w-full max-w-md bg-white/5 backdrop-blur-md border border-white/10 rounded-[32px] p-6 shadow-2xl relative overflow-hidden text-left">
          {/* Subtle glowing backdrop for progress card */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />
          
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-amber-400/15 border border-amber-400/25">
                <Crown size={18} className="text-amber-400 animate-pulse" />
              </div>
              <div>
                <h4 className="text-[10px] font-black uppercase tracking-widest text-[#94A3B8]">Progression Pathway</h4>
                <p className="text-lg font-serif font-black italic text-transparent bg-clip-text bg-gradient-to-r from-amber-200 to-yellow-400">VIP Level {currentVip.level}</p>
              </div>
            </div>
            
            <span className="text-xs font-mono font-bold bg-white/10 text-slate-300 rounded-xl px-3 py-1 border border-white/5">
              {currentVip.subordinatesCount || 0} Subordinates
            </span>
          </div>

          {currentVip.level < 9 ? (
            <>
              {/* Progress track */}
              <div className="relative mt-5">
                <div className="h-3 w-full bg-slate-950/60 rounded-full overflow-hidden p-0.5 border border-white/5">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${percent}%` }}
                    className="h-full bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 rounded-full shadow-[0_0_12px_rgba(251,191,36,0.5)]"
                  />
                </div>
                
                {/* Track Anchors / Node Details */}
                <div className="flex justify-between items-center mt-3">
                  <span className="text-[10px] font-black text-slate-400 font-sans tracking-wide uppercase">
                    VIP {currentVip.level} (min: {prevThreshold})
                  </span>
                  <span className="text-[10px] font-black text-amber-400 font-sans tracking-wide uppercase flex items-center gap-1">
                    <Sparkles size={10} className="text-amber-400 animate-pulse" /> VIP {currentVip.level + 1} (req: {targetThreshold})
                  </span>
                </div>
              </div>

              {/* Status Message */}
              <p className="text-xs text-slate-300 mt-4 leading-relaxed font-sans text-center bg-white/5 p-3.5 rounded-2xl border border-white/5">
                🔥 You are only <strong className="text-emerald-400 font-bold">{targetThreshold - (currentVip.subordinatesCount || 0)} subordinates</strong> away from unlocking premium <strong className="text-amber-300 font-bold">VIP {currentVip.level + 1}</strong> status!
              </p>
            </>
          ) : (
            <div className="text-center py-4">
              <div className="inline-flex items-center gap-1.5 bg-amber-400/20 text-amber-200 border border-amber-400/30 rounded-2xl px-4 py-2 font-black text-xs uppercase tracking-widest animate-pulse">
                <Sparkles size={12} /> Ultimate Champion Tier VIP-9 reached <Sparkles size={12} />
              </div>
              <p className="text-xs text-amber-100/70 mt-3 font-sans max-w-xs mx-auto">
                You have reached the absolute pinnacle of Vivo Finance. Enjoy your exclusive tier-9 subordinate equipment and product revenue rebates!
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 3. VIP Cards List exactly matching screenshot layout */}
      <div className="max-w-md mx-auto space-y-6 relative z-10">
        {vipData.map((v) => {
          const isUserLevel = currentVip.level === v.level;
          
          return (
            <motion.div
              key={v.level}
              initial={{ opacity: 0, y: 15 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className={`bg-white rounded-[32px] overflow-hidden flex flex-col shadow-[0_12px_40px_rgba(0,0,0,0.15)] transition-all border ${
                isUserLevel ? 'border-amber-400 ring-2 ring-amber-400/50' : 'border-gray-100/10'
              }`}
            >
              {/* Card Header matching screen-shot style layout (wide Pill header) */}
              <div className={`bg-gradient-to-r ${v.bgGradient} p-4 px-6 flex items-center justify-between`}>
                <span className="text-lg font-black tracking-wider text-white select-none">
                  {v.name}
                </span>
                <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white">
                  <Crown size={14} />
                </div>
              </div>

              {/* Card Body with white fields */}
              <div className="p-6 bg-white text-gray-800 space-y-4">
                
                {/* Upgrade requirements field */}
                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                  <span className="text-xs font-medium text-gray-500 font-sans">
                    Upgrade requirements
                  </span>
                  <span className="text-sm font-black text-gray-900 font-sans">
                    {v.requirements}
                  </span>
                </div>

                {/* Rebate for subordinates purchasing equipment */}
                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                  <span className="text-xs font-medium text-gray-500 font-sans">
                    Rebate for subordinates purchasing equipment
                  </span>
                  <span className="text-sm font-black text-gray-900 font-sans">
                    {v.rebatePurchase}
                  </span>
                </div>

                {/* Subordinate product profit rebates */}
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-gray-500 font-sans">
                    Subordinate product profit rebates
                  </span>
                  <span className="text-sm font-black text-gray-900 font-mono tracking-widest">
                    {v.rebateProfit}
                  </span>
                </div>

              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
