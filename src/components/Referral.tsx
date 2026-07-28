import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ArrowLeft,
  ChevronRight,
  Copy, 
  Check, 
  Share2, 
  Users, 
  TrendingUp,
  Wallet,
  X,
  Target
} from 'lucide-react';
import { useApp } from '../lib/store';
import { TransactionType, User } from '../types';
import { useTranslation } from '../lib/translations';

// SVG Teamwork jigsaw puzzle graphic to match the mockup illustration
const TeamworkIllustration: React.FC = () => {
  return (
    <svg 
      viewBox="0 0 160 140" 
      className="w-32 h-28 select-none shrink-0" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Background shape */}
      <rect x="25" y="35" width="110" height="85" rx="24" fill="#EEF4FE" />
      
      {/* Abstract gears and puzzle connecting shapes */}
      <path 
        d="M60 45 C75 35, 95 35, 100 50" 
        stroke="#1070F7" 
        strokeWidth="3" 
        strokeLinecap="round" 
        strokeDasharray="4 4" 
        opacity="0.3" 
      />
      
      {/* Collaborative Team Silhouettes */}
      {/* Left character (Teal-blue shirt) */}
      <circle cx="55" cy="65" r="12" fill="#E6EEFD" />
      <path d="M40 98 C40 82, 58 80, 68 82 C72 83, 72 98, 72 98 Z" fill="#3B82F6" opacity="0.85" />
      <circle cx="54" cy="63" r="10" fill="#FDD2C4" />
      
      {/* Center jigsaw puzzle block being placed */}
      <g transform="translate(68, 55)">
        <rect x="4" y="10" width="24" height="20" rx="6" fill="#1070F7" />
        <circle cx="16" cy="10" r="4" fill="#EEF4FE" />
        <circle cx="28" cy="20" r="4" fill="#1070F7" />
      </g>
      
      {/* Right character (Deep navy blue shirt) */}
      <circle cx="110" cy="70" r="12" fill="#E6EEFD" />
      <path d="M96 102 C96 86, 114 84, 124 86 C128 87, 128 102, 128 102 Z" fill="#1D4ED8" />
      <circle cx="109" cy="68" r="10" fill="#FBCFB7" />
    </svg>
  );
};

export function ReferralView() {
  const navigate = useNavigate();
  const { currentUser, allUsers, transactions, language, appSettings } = useApp();
  const t = useTranslation(language);
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [activeLevel, setActiveLevel] = useState<number>(1);
  const [showTeamList, setShowTeamList] = useState(false);
  
  const inviteDomain = appSettings?.inviteDomain || window.location.origin;
  const referralLink = `${inviteDomain}/register?ref=${currentUser?.referralCode}`;
  
  const users = allUsers || [];
  
  // Direct referrals (L1)
  const level1Referrals = users.filter(u => u.referredBy === currentUser?.id);
  const level1Ids = new Set(level1Referrals.map(u => u.id));
  
  // L2 referrals (referred by L1)
  const level2Referrals = users.filter(u => u.referredBy && level1Ids.has(u.referredBy));
  const level2Ids = new Set(level2Referrals.map(u => u.id));
  
  // L3 referrals (referred by L2)
  const level3Referrals = users.filter(u => u.referredBy && level2Ids.has(u.referredBy));

  // Real Stats from Database
  const totalTeamSize = level1Referrals.length + level2Referrals.length + level3Referrals.length;
  
  const realTotalIncome = transactions
    .filter(trans => trans.type === TransactionType.REFERRAL_COMMISSION)
    .reduce((acc, trans) => acc + trans.amount, 0);

  const realLvl1Commission = transactions
    .filter(trans => trans.type === TransactionType.REFERRAL_COMMISSION && trans.description?.includes('L1'))
    .reduce((acc, trans) => acc + trans.amount, 0);

  const realLvl2Commission = transactions
    .filter(trans => trans.type === TransactionType.REFERRAL_COMMISSION && trans.description?.includes('L2'))
    .reduce((acc, trans) => acc + trans.amount, 0);

  const realLvl3Commission = transactions
    .filter(trans => trans.type === TransactionType.REFERRAL_COMMISSION && trans.description?.includes('L3'))
    .reduce((acc, trans) => acc + trans.amount, 0);

  const realCheckInIncome = transactions
    .filter(trans => 
      (trans.type === TransactionType.INCOME && trans.description?.toLowerCase().includes('check-in')) ||
      (trans.type === TransactionType.INCOME && trans.description?.toLowerCase().includes('bonus')) ||
      trans.type === TransactionType.WHEEL_SPIN
    )
    .reduce((acc, trans) => acc + trans.amount, 0);

  // Purely actual metrics
  const totalDisplayTeamSize = totalTeamSize;
  const totalDisplayIncome = realTotalIncome + realCheckInIncome;
  const displayCommission = realTotalIncome;
  const displayPromotionIncome = realTotalIncome;
  const displayTaskIncome = realCheckInIncome;

  const displayLevel1Count = level1Referrals.length;
  const displayLevel1Promotion = realLvl1Commission;

  const displayLevel2Count = level2Referrals.length;
  const displayLevel2Promotion = realLvl2Commission;

  const displayLevel3Count = level3Referrals.length;
  const displayLevel3Promotion = realLvl3Commission;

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

  const maskPhone = (phone: string) => {
    if (!phone) return '...';
    const clean = phone.replace(/[^\d]/g, '');
    if (clean.length < 10) return phone;
    return `${clean.slice(0, 3)}****${clean.slice(-3)}`;
  };

  const openLevelDetails = (level: number) => {
    setActiveLevel(level);
    setShowTeamList(true);
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen bg-[#F6FBFF] pb-24"
    >
      {/* Consistent Mockup Header Bar */}
      <div className="bg-white h-20 border-b border-[#EEF2F6] sticky top-0 z-[60] flex items-center px-6 gap-4">
        <button 
          onClick={() => navigate('/dashboard')}
          className="p-2 bg-slate-50 hover:bg-slate-100 rounded-xl transition-all text-slate-800"
          title="Go back"
        >
          <ArrowLeft size={22} className="stroke-[2.5]" />
        </button>
        <span className="font-extrabold text-[19px] text-[#222137]">My Team</span>
      </div>

      <div className="max-w-md mx-auto px-5 py-6 space-y-6">
        
        {/* Upper Master Dashboard Stats Card */}
        <div className="bg-white rounded-[32px] p-6 shadow-[0_12px_35px_rgba(16,112,247,0.04)] border border-blue-50/50">
          <div className="flex items-center justify-between pb-6 border-b border-[#F4F7FD]">
            <div className="space-y-1">
              <span className="text-[12px] font-bold text-slate-400 uppercase tracking-wider">Team Size</span>
              <p className="text-4.5xl font-black text-[#1070F7] leading-none tracking-tight">
                {totalDisplayTeamSize}
              </p>
            </div>
            
            {/* Custom illustration graphic */}
            <TeamworkIllustration />
          </div>

          {/* Master Columns Grid (Total Income, commission, Promotion, Task) */}
          <div className="grid grid-cols-2 gap-y-6 gap-x-4 pt-6">
            <div className="space-y-1">
              <p className="text-[11px] font-bold text-slate-400 capitalize">Total Income</p>
              <p className="text-[16px] font-black text-[#1070F7]">
                ₹{totalDisplayIncome.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
            
            <div className="space-y-1">
              <p className="text-[11px] font-bold text-slate-400 lowercase">commission</p>
              <p className="text-[16px] font-black text-[#1070F7]">
                ₹{displayCommission.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-[11px] font-bold text-slate-400 capitalize">Promotion income</p>
              <p className="text-[15px] font-black text-[#1070F7] truncate">
                ₹{displayPromotionIncome.toFixed(6)}
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-[11px] font-bold text-slate-400 capitalize">Task income</p>
              <p className="text-[16px] font-black text-[#1070F7]">
                ₹{displayTaskIncome.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        </div>

        {/* Level 1 Subordinate Card Trigger */}
        <div className="bg-white rounded-[28px] p-6 shadow-[0_12px_35px_rgba(16,112,247,0.03)] border border-blue-50/50 space-y-4">
          <button 
            onClick={() => openLevelDetails(1)}
            className="flex items-center justify-between w-full text-left font-extrabold text-[15px] text-slate-800 hover:text-[#1070F7] transition-colors focus:outline-none"
          >
            <span>LV 1 Subordinate members</span>
            <ChevronRight size={18} className="text-slate-300" />
          </button>
          
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">Subordinate</span>
              
              {/* Overlapping portrait avatar bubbles capsule wrapper */}
              <div className="bg-[#EFF4FE] rounded-full py-1.5 px-4 flex items-center gap-3">
                <div className="flex -space-x-2">
                  <img 
                    src="https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=90" 
                    alt="avatar1" 
                    className="w-5 h-5 rounded-full object-cover border border-white"
                  />
                  <img 
                    src="https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&q=80&w=90" 
                    alt="avatar2" 
                    className="w-5 h-5 rounded-full object-cover border border-white"
                  />
                  <img 
                    src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=90" 
                    alt="avatar3" 
                    className="w-5 h-5 rounded-full object-cover border border-white"
                  />
                </div>
                <span className="text-xs font-extrabold text-[#1070F7]">+{displayLevel1Count}</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">Promotion Income</span>
              <span className="text-sm font-extrabold text-[#1070F7]">
                {displayLevel1Promotion.toFixed(6)}
              </span>
            </div>
          </div>
        </div>

        {/* Level 2 Subordinate Card Trigger */}
        <div className="bg-white rounded-[28px] p-6 shadow-[0_12px_35px_rgba(16,112,247,0.03)] border border-blue-50/50 space-y-4">
          <button 
            onClick={() => openLevelDetails(2)}
            className="flex items-center justify-between w-full text-left font-extrabold text-[15px] text-slate-800 hover:text-[#1070F7] transition-colors focus:outline-none"
          >
            <span>LV 2 Subordinate members</span>
            <ChevronRight size={18} className="text-slate-300" />
          </button>
          
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">Subordinate</span>
              
              {/* Overlapping portrait avatar bubbles capsule wrapper */}
              <div className="bg-[#EFF4FE] rounded-full py-1.5 px-4 flex items-center gap-3">
                <div className="flex -space-x-2">
                  <img 
                    src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=90" 
                    alt="avatar1" 
                    className="w-5 h-5 rounded-full object-cover border border-white"
                  />
                  <img 
                    src="https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&q=80&w=90" 
                    alt="avatar2" 
                    className="w-5 h-5 rounded-full object-cover border border-white"
                  />
                  <img 
                    src="https://images.unsplash.com/photo-1542206395-9feb3edaa68d?auto=format&fit=crop&q=80&w=90" 
                    alt="avatar3" 
                    className="w-5 h-5 rounded-full object-cover border border-white"
                  />
                </div>
                <span className="text-xs font-extrabold text-[#1070F7]">+{displayLevel2Count}</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">Promotion Income</span>
              <span className="text-sm font-extrabold text-[#1070F7]">
                {displayLevel2Promotion.toFixed(6)}
              </span>
            </div>
          </div>
        </div>

        {/* Level 3 Subordinate Card Trigger (Included for full fidelity capability) */}
        <div className="bg-white rounded-[28px] p-6 shadow-[0_12px_35px_rgba(16,112,247,0.03)] border border-blue-50/50 space-y-4">
          <button 
            onClick={() => openLevelDetails(3)}
            className="flex items-center justify-between w-full text-left font-extrabold text-[15px] text-slate-800 hover:text-[#1070F7] transition-colors focus:outline-none"
          >
            <span>LV 3 Subordinate members</span>
            <ChevronRight size={18} className="text-slate-300" />
          </button>
          
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">Subordinate</span>
              <div className="bg-[#EFF4FE] rounded-full py-1.5 px-4 flex items-center gap-3">
                <span className="text-xs font-extrabold text-[#1070F7]">+{displayLevel3Count}</span>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-400">Promotion Income</span>
              <span className="text-sm font-extrabold text-[#1070F7]">
                {displayLevel3Promotion.toFixed(6)}
              </span>
            </div>
          </div>
        </div>

        {/* Referral credentials boxes */}
        <div className="bg-white rounded-[28px] p-5 shadow-[0_12px_35px_rgba(16,112,247,0.03)] border border-blue-50/50 space-y-4">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Share Invite Links</span>
            <span className="text-xs text-[#1070F7] font-bold">Earn Commissions</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex-1 bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 select-all overflow-hidden">
              <p className="text-[11px] font-bold text-slate-400 truncate tracking-tight">{referralLink}</p>
            </div>
            
            <button 
              onClick={copyLink}
              className={`w-12 h-12 h-12 rounded-2xl flex items-center justify-center transition-all ${linkCopied ? 'bg-emerald-500 text-white' : 'bg-[#1070F7] text-white shadow-md hover:opacity-90 active:scale-95'}`}
              title="Copy referral link"
            >
              {linkCopied ? <Check size={18} /> : <Copy size={18} />}
            </button>
          </div>

          <div className="bg-slate-50 rounded-2xl p-4 flex items-center justify-between border border-slate-100 mt-2">
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Invitation Code</span>
              <span className="text-[#1070F7] font-black text-[18px] tracking-tight">{currentUser?.referralCode}</span>
            </div>
            <button 
              onClick={copyCode}
              className={`px-6 py-2.5 rounded-xl font-bold uppercase text-[11px] tracking-wider transition-all active:scale-90 ${copied ? 'bg-emerald-500 text-white' : 'bg-[#1070F7] text-white'}`}
            >
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      </div>

      {/* Dynamic Slide-up Modal detailing targeted subordinates */}
      <AnimatePresence>
        {showTeamList && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-end sm:items-center justify-center"
            onClick={() => setShowTeamList(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              className="bg-white w-full max-w-md h-[80vh] sm:h-[550px] rounded-t-[32px] sm:rounded-[32px] overflow-hidden flex flex-col pt-3 relative"
              onClick={e => e.stopPropagation()}
            >
              {/* Modal Drag handle visual */}
              <div className="w-12 h-1 bg-slate-200 rounded-full mx-auto mb-3" />

              {/* Modal Header */}
              <div className="px-6 pb-4 flex items-center justify-between border-b border-slate-100">
                <div>
                  <h3 className="text-[17px] font-black text-slate-900">Level {activeLevel} Subordinates</h3>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                    {activeLevel === 1 ? level1Referrals.length : activeLevel === 2 ? level2Referrals.length : level3Referrals.length} registered members
                  </p>
                </div>
                <button 
                  onClick={() => setShowTeamList(false)}
                  className="w-10 h-10 bg-slate-100 text-slate-400 hover:text-slate-800 rounded-full flex items-center justify-center transition-colors"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Subordinates Scrolling List */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {(activeLevel === 1 ? level1Referrals : activeLevel === 2 ? level2Referrals : level3Referrals).length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center py-16 text-center opacity-40">
                    <Users size={48} className="mb-3 text-slate-300" />
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400 italic">No registered referrals reported</p>
                  </div>
                ) : (
                  (activeLevel === 1 ? level1Referrals : activeLevel === 2 ? level2Referrals : level3Referrals).map((user: User) => {
                    const hasPlan = user.investments && user.investments.length > 0;
                    return (
                      <div key={user.id} className="bg-slate-50 border border-slate-100 rounded-2xl p-4 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm text-[12px] ${hasPlan ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-200 text-slate-600'}`}>
                            {user.phone ? user.phone.slice(0, 2) : 'U'}
                          </div>
                          <div>
                            <p className="text-sm font-extrabold text-slate-900">{maskPhone(user.phone || '')}</p>
                            <span className="text-[10px] font-semibold text-slate-400">UID: {user.id.slice(0, 8).toUpperCase()}</span>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wide ${hasPlan ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-500'}`}>
                            {hasPlan ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
