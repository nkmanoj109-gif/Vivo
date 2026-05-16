import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, 
  TrendingUp, 
  Copy, 
  Check, 
  Plus, 
  PieChart, 
  ChevronRight, 
  Share2, 
  Users, 
  Wallet,
  ArrowRight,
  UserPlus,
  ArrowUpRight,
  ShieldCheck,
  Star,
  Building,
  X,
  Calendar
} from 'lucide-react';
import { useApp } from '../lib/store';
import { TransactionType, User } from '../types';
import { useTranslation } from '../lib/translations';

export function ReferralView() {
  const { currentUser, allUsers, transactions, language } = useApp();
  const t = useTranslation(language);
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [activeLevel, setActiveLevel] = useState(1);
  const [showTeamList, setShowTeamList] = useState(false);
  const [showActiveList, setShowActiveList] = useState(false);
  
  const referralLink = `${window.location.origin}/register?ref=${currentUser?.referralCode}`;
  
  const users = allUsers || [];
  
  // Direct referrals (L1)
  const level1Referrals = users.filter(u => u.referredBy === currentUser?.id);
  const level1Ids = new Set(level1Referrals.map(u => u.id));
  
  // L2 referrals (referred by L1)
  const level2Referrals = users.filter(u => u.referredBy && level1Ids.has(u.referredBy));
  const level2Ids = new Set(level2Referrals.map(u => u.id));
  
  // L3 referrals (referred by L2)
  const level3Referrals = users.filter(u => u.referredBy && level2Ids.has(u.referredBy));

  const getStats = (level: number) => {
    const list = level === 1 ? level1Referrals : level === 2 ? level2Referrals : level3Referrals;
    return {
      size: list.length,
      investors: list.filter(u => u.investments && u.investments.length > 0).length,
      recharge: 0, 
      commission: transactions
        .filter(trans => trans.type === TransactionType.REFERRAL_COMMISSION && trans.description?.includes(`L${level}`))
        .reduce((acc, trans) => acc + trans.amount, 0)
    };
  };

  const activeStats = getStats(activeLevel);

  const totalTeamSize = level1Referrals.length + level2Referrals.length + level3Referrals.length;
  const totalIncome = transactions
    .filter(trans => trans.type === TransactionType.REFERRAL_COMMISSION)
    .reduce((acc, trans) => acc + trans.amount, 0);

  const copyCode = () => {
    navigator.clipboard.writeText(currentUser?.referralCode || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const copyLink = () => {
    navigator.clipboard.writeText(referralLink);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Join Vivo',
          text: `Use my referral code ${currentUser?.referralCode} to join and earn!`,
          url: referralLink,
        });
      } else {
        copyLink();
      }
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  const maskPhone = (phone: string) => {
    if (!phone) return '...';
    // Format: 911****447
    const clean = phone.replace(/[^\d]/g, '');
    if (clean.length < 10) return phone;
    return `${clean.slice(0, 3)}****${clean.slice(-3)}`;
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen bg-[#F8F9FA] -mx-6 -mt-12 pb-32 overflow-x-hidden"
    >
      {/* Header Section - Blue Background */}
      <div className="bg-vivo-blue h-72 relative flex flex-col items-center pt-10">
        <h2 className="text-white text-2xl font-black italic tracking-tight relative z-20">Team</h2>
        
        {/* Decorative Assets */}
        <div className="absolute right-0 bottom-0 w-80 h-56 opacity-90 z-10 pointer-events-none">
          <svg viewBox="0 0 200 150" className="w-full h-full">
            <path d="M100 150 Q120 80 160 120 T200 150" fill="#005a9c" opacity="0.4" />
            <path d="M20 150 Q60 70 100 110 T150 150" fill="#008cd3" opacity="0.6" />
            <path d="M140 150 Q170 90 200 130" fill="#003a6c" opacity="0.3" />
            
            {/* Minimalist Team Illustration */}
            <g transform="translate(60, 50)">
              {/* Person 1 */}
              <circle cx="20" cy="20" r="12" fill="#FFD3B6" />
              <path d="M5 60 Q20 30 35 60 Z" fill="#FBC02D" />
              {/* Person 2 */}
              <circle cx="50" cy="15" r="12" fill="#FFC4A3" />
              <path d="M35 55 Q50 25 65 55 Z" fill="#E91E63" />
              {/* Person 3 */}
              <circle cx="80" cy="20" r="12" fill="#FFE0BD" />
              <path d="M65 60 Q80 30 95 60 Z" fill="#4CAF50" />
              {/* Person 4 */}
              <circle cx="110" cy="18" r="12" fill="#FFCC99" />
              <path d="M95 58 Q110 28 125 58 Z" fill="#2196F3" />
            </g>
          </svg>
        </div>
      </div>

      {/* Profile & Main Stats Card */}
      <div className="px-6 -mt-28 relative z-30">
        <div className="bg-white rounded-[40px] shadow-2xl shadow-blue-600/5 p-8 border border-white mb-8">
          <div className="flex flex-col items-center">
            {/* Floating Logo Circle */}
            <div className="w-24 h-24 bg-white rounded-full p-2 shadow-xl -mt-20 border-[6px] border-white overflow-hidden">
               <div className="w-full h-full bg-vivo-red rounded-full flex flex-col items-center justify-center p-2 relative overflow-hidden">
                 <span className="text-white font-black text-xl italic leading-none relative z-10 uppercase">vivo</span>
                 <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-6 bg-white/20 rotate-[-15deg]"></div>
               </div>
            </div>
            
            {/* User Phone */}
            <h3 className="mt-5 text-2xl font-black text-slate-900 tracking-tight">
              {maskPhone(currentUser?.phone || '')}
            </h3>
            
            {/* Team Recharge */}
            <div className="mt-8 flex flex-col items-center">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] italic mb-1">Team recharge</p>
              <p className="text-4xl font-black text-vivo-red italic">0.00</p>
            </div>

            {/* Quick Stats Grid (Blue boxes) */}
            <div className="grid grid-cols-2 gap-4 w-full mt-10">
              <div className="bg-blue-50 rounded-[28px] py-7 px-4 text-center border border-blue-100">
                <p className="text-[10px] font-black text-vivo-blue uppercase tracking-widest mb-1 italic">Team size</p>
                <p className="text-2xl font-black text-vivo-blue italic">{totalTeamSize}</p>
              </div>
              <div className="bg-blue-50 rounded-[28px] py-7 px-4 text-center border border-blue-100">
                <p className="text-[10px] font-black text-vivo-blue uppercase tracking-widest mb-1 italic">Total income</p>
                <p className="text-2xl font-black text-vivo-blue italic">{totalIncome.toLocaleString()}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Level Switcher (Blue Active Bar) */}
        <div className="bg-white rounded-2xl border border-vivo-blue/20 flex overflow-hidden mb-8 shadow-sm">
          {[1, 2, 3].map((lvl) => (
            <button
              key={lvl}
              onClick={() => setActiveLevel(lvl)}
              className={`flex-1 py-4 text-[11px] font-black uppercase tracking-[0.2em] transition-all duration-500 ${activeLevel === lvl ? 'bg-vivo-blue text-white shadow-lg' : 'text-vivo-blue/60 hover:bg-blue-50'}`}
            >
              LV.{lvl}
            </button>
          ))}
        </div>

        {/* Level Detailed Stats (Light Blue Grid) */}
        <div className="grid grid-cols-2 gap-4 mb-10">
          <div className="bg-[#EFF8FF] rounded-2xl p-6 text-center border border-blue-50">
            <p className="text-2xl font-black text-vivo-blue italic mb-1">{activeStats.size}</p>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest italic">Team size</p>
          </div>
          <div className="bg-[#EFF8FF] rounded-2xl p-6 text-center border border-blue-50">
            <p className="text-2xl font-black text-vivo-blue italic mb-1">{activeStats.investors}</p>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest italic">Number of investors</p>
          </div>
          <div className="bg-[#EFF8FF] rounded-2xl p-6 text-center border border-blue-50">
            <p className="text-2xl font-black text-vivo-blue italic mb-1">{activeStats.recharge.toFixed(2)}</p>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest italic">Team recharge</p>
          </div>
          <div className="bg-[#EFF8FF] rounded-2xl p-6 text-center border border-blue-50">
            <p className="text-2xl font-black text-vivo-blue italic mb-1">{activeStats.commission.toFixed(2)}</p>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest italic">Purchase commission</p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-4 mb-10">
          <button 
            onClick={() => setShowTeamList(true)}
            className="w-full bg-[#46A1FF] py-6 rounded-2xl text-[12px] font-black text-white uppercase tracking-[0.3em] shadow-xl shadow-blue-500/10 active:scale-95 transition-all"
          >
            View all LV.{activeLevel}
          </button>
          <button 
            onClick={() => setShowActiveList(true)}
            className="w-full bg-[#69C92D] py-6 rounded-2xl text-[12px] font-black text-white uppercase tracking-[0.3em] shadow-xl shadow-lime-500/10 active:scale-95 transition-all"
          >
            Subordinate rechargeLV.{activeLevel}
          </button>
        </div>

        {/* Team List Modal */}
        <AnimatePresence>
          {showTeamList && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[100] flex items-end sm:items-center justify-center"
              onClick={() => setShowTeamList(false)}
            >
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                className="bg-white w-full max-w-2xl h-[85vh] sm:h-[600px] rounded-t-[40px] sm:rounded-[40px] overflow-hidden flex flex-col pt-4"
                onClick={e => e.stopPropagation()}
              >
                {/* Modal Header */}
                <div className="px-8 pb-4 flex items-center justify-between border-b border-slate-50">
                  <div>
                    <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">Level {activeLevel} Team</h3>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                      {activeStats.size} Subordinates
                    </p>
                  </div>
                  <button 
                    onClick={() => setShowTeamList(false)}
                    className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400 hover:text-slate-900 transition-colors"
                  >
                    <X size={24} />
                  </button>
                </div>

                {/* List Container */}
                <div className="flex-1 overflow-y-auto p-8 space-y-4">
                  {(activeLevel === 1 ? level1Referrals : activeLevel === 2 ? level2Referrals : level3Referrals).length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center py-20 text-center opacity-40">
                      <Users size={64} className="mb-4 text-slate-300" />
                      <p className="text-sm font-black uppercase tracking-widest text-slate-400 italic">No team members yet</p>
                    </div>
                  ) : (
                    (activeLevel === 1 ? level1Referrals : activeLevel === 2 ? level2Referrals : level3Referrals).map((user: User) => (
                      <div key={user.id} className="bg-slate-50 rounded-3xl p-6 flex items-center justify-between group hover:bg-white hover:shadow-xl hover:shadow-blue-500/5 transition-all border border-transparent hover:border-blue-50">
                        <div className="flex items-center gap-4">
                          <div className="w-14 h-14 bg-white rounded-2xl flex items-center justify-center text-vivo-blue font-black shadow-sm group-hover:scale-110 transition-transform">
                            <Users size={20} className="text-vivo-blue/40" />
                          </div>
                          <div>
                            <p className="text-sm font-black text-slate-900 tracking-tight">{maskPhone(user.phone || '')}</p>
                            <div className="flex items-center gap-2 mt-1 opacity-50">
                              <ShieldCheck size={10} className="text-slate-400" />
                              <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 italic">
                                Verified Member
                              </span>
                            </div>
                          </div>
                        </div>
                        
                        <div className="text-right">
                          <div className={`text-[9px] font-black px-3 py-1.5 rounded-full inline-block uppercase tracking-widest ${user.investments && user.investments.length > 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-200/50 text-slate-400'}`}>
                            {user.investments && user.investments.length > 0 ? 'Active' : 'Inactive'}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Active List Modal (Investors only) */}
        <AnimatePresence>
          {showActiveList && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[100] flex items-end sm:items-center justify-center"
              onClick={() => setShowActiveList(false)}
            >
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                className="bg-white w-full max-w-2xl h-[85vh] sm:h-[600px] rounded-t-[40px] sm:rounded-[40px] overflow-hidden flex flex-col pt-4"
                onClick={e => e.stopPropagation()}
              >
                {/* Modal Header */}
                <div className="px-8 pb-4 flex items-center justify-between border-b border-slate-50">
                  <div>
                    <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">Level {activeLevel} Investors</h3>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                      {activeStats.investors} Active Subordinates
                    </p>
                  </div>
                  <button 
                    onClick={() => setShowActiveList(false)}
                    className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-400 hover:text-slate-900 transition-colors"
                  >
                    <X size={24} />
                  </button>
                </div>

                {/* List Container */}
                <div className="flex-1 overflow-y-auto p-8 space-y-4">
                  {(activeLevel === 1 ? level1Referrals : activeLevel === 2 ? level2Referrals : level3Referrals).filter(u => u.investments && u.investments.length > 0).length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center py-20 text-center opacity-40">
                      <TrendingUp size={64} className="mb-4 text-slate-300" />
                      <p className="text-sm font-black uppercase tracking-widest text-slate-400 italic">No active investors in this level</p>
                    </div>
                  ) : (
                    (activeLevel === 1 ? level1Referrals : activeLevel === 2 ? level2Referrals : level3Referrals)
                      .filter(u => u.investments && u.investments.length > 0)
                      .map((user: User) => (
                      <div key={user.id} className="bg-white shadow-xl shadow-blue-500/[0.02] border border-blue-50 rounded-3xl p-6 flex items-center justify-between group hover:border-emerald-100 transition-all">
                        <div className="flex items-center gap-4">
                          <div className="w-14 h-14 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600 font-black shadow-sm group-hover:scale-110 transition-transform">
                            <TrendingUp size={20} />
                          </div>
                          <div>
                            <p className="text-sm font-black text-slate-900 tracking-tight">{maskPhone(user.phone || '')}</p>
                            <div className="flex items-center gap-2 mt-1 opacity-70">
                              <Wallet size={10} className="text-emerald-500" />
                              <span className="text-[9px] font-black uppercase tracking-widest text-emerald-600 italic">
                                Recharge & Plan Active
                              </span>
                            </div>
                          </div>
                        </div>
                        
                        <div className="text-right">
                           <p className="text-xs font-black text-rose-500 italic">#{user.investments?.length} Plans</p>
                           <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Purchased</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Invitation Link Box */}
        <div className="bg-white rounded-[32px] p-6 border border-slate-100 shadow-sm mb-6">
          <div className="flex items-center justify-between mb-4 px-2">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] italic">Invite Link</span>
            <button 
              onClick={handleShare}
              className="w-10 h-10 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center active:scale-90 transition-transform"
            >
              <Share2 size={18} />
            </button>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex-1 bg-slate-50 rounded-2xl p-4 overflow-hidden">
              <p className="text-[10px] font-bold text-slate-400 truncate opacity-70 italic">{referralLink}</p>
            </div>
            <button 
              onClick={copyLink}
              className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all ${linkCopied ? 'bg-emerald-500 text-white' : 'bg-vivo-blue text-white shadow-lg shadow-blue-500/20 active:scale-95'}`}
            >
              {linkCopied ? <Check size={20} /> : <Copy size={20} />}
            </button>
          </div>
        </div>

        {/* Referral Code Box */}
        <div className="bg-white rounded-2xl p-4 flex items-center justify-between border border-slate-100 shadow-sm mb-12">
          <div className="flex flex-col px-4">
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest italic mb-1">Invite Code</span>
            <span className="text-vivo-blue font-black text-2xl italic tracking-tighter">{currentUser?.referralCode}</span>
          </div>
          <button 
            onClick={copyCode}
            className={`px-10 py-3.5 rounded-xl font-black uppercase text-[10px] tracking-widest transition-all active:scale-90 ${copied ? 'bg-[#2ECC71] text-white shadow-lg shadow-emerald-500/20' : 'bg-vivo-blue text-white shadow-lg shadow-blue-500/20'}`}
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        {/* Commission Guide List */}
        <div className="space-y-4 mb-20">
          <div className="bg-white border-l-[4px] border-vivo-blue p-6 rounded-r-3xl shadow-sm">
            <p className="text-[11px] font-bold text-vivo-blue leading-relaxed italic pr-4">
              Users who register through the link and purchase the plan will receive corresponding commissions.
            </p>
            <div className="mt-4 p-4 bg-amber-50 rounded-2xl border border-amber-100">
               <p className="text-[9px] font-black text-amber-700 uppercase tracking-widest leading-relaxed">
                 Note: Subordinates are marked as "Active" only after they purchase their first plan. Inactive users can still use the platform but do not generate commission.
               </p>
            </div>
          </div>
          
          <div className="bg-white border-l-[4px] border-vivo-blue p-5 rounded-r-3xl flex items-center justify-between shadow-sm group hover:bg-blue-50 transition-colors">
            <span className="text-[11px] font-black text-vivo-blue uppercase tracking-widest italic">LV1-8%</span>
            <ChevronRight className="text-blue-200 group-hover:text-blue-400 transition-colors" size={16} />
          </div>
          
          <div className="bg-white border-l-[4px] border-vivo-blue p-5 rounded-r-3xl flex items-center justify-between shadow-sm group hover:bg-blue-50 transition-colors">
            <span className="text-[11px] font-black text-vivo-blue uppercase tracking-widest italic">LV2-3%</span>
            <ChevronRight className="text-blue-200 group-hover:text-blue-400 transition-colors" size={16} />
          </div>
          
          <div className="bg-white border-l-[4px] border-vivo-blue p-5 rounded-r-3xl flex items-center justify-between shadow-sm group hover:bg-blue-50 transition-colors">
            <span className="text-[11px] font-black text-vivo-blue uppercase tracking-widest italic">LV3-1%</span>
            <ChevronRight className="text-blue-200 group-hover:text-blue-400 transition-colors" size={16} />
          </div>
        </div>
      </div>
    </motion.div>
  );
}
