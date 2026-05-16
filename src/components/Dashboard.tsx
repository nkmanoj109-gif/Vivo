import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, 
  Clock, 
  Gift,
  RefreshCw,
  Trophy,
  Lock,
  ArrowUpRight,
  Bell,
  Users,
  Headset,
  Plus,
  Share2,
  MessageCircle
} from 'lucide-react';
import { useApp } from '../lib/store';
import { TransactionType, DepositStatus, WithdrawalStatus } from '../types';
import { getAdvisorInsight } from '../services/geminiService';
import { useTranslation } from '../lib/translations';

export function DashboardView() {
  const { 
    balance, 
    transactions, 
    investments, 
    budgets, 
    marketAssets, 
    currentUser, 
    registeredUsers, 
    depositRequests, 
    withdrawalRequests,
    promoCodes,
    claimCheckIn,
    claimWeeklyBonus,
    claimMonthlyBonus,
    claimPromoCode,
    language,
    getVipInfo
  } = useApp();
  const t = useTranslation(language);
  const vip = getVipInfo();

  const [insights, setInsights] = React.useState<any[]>([]);
  const [loadingInsights, setLoadingInsights] = React.useState(false);
  const [checkInLoading, setCheckInLoading] = React.useState(false);
  const [checkInStatus, setCheckInStatus] = React.useState<{ message?: string; error?: string }>({});
  const [weeklyLoading, setWeeklyLoading] = React.useState(false);
  const [weeklyStatus, setWeeklyStatus] = React.useState<{ message?: string; error?: string }>({});
  const [monthlyLoading, setMonthlyLoading] = React.useState(false);
  const [monthlyStatus, setMonthlyStatus] = React.useState<{ message?: string; error?: string }>({});
  const navigate = useNavigate();

  const handleCheckIn = async () => {
    setCheckInLoading(true);
    setCheckInStatus({});
    const res = claimCheckIn();
    if (res.success) {
      setCheckInStatus({ message: res.message });
    } else {
      setCheckInStatus({ error: res.error });
    }
    setCheckInLoading(false);
  };

  const handleWeeklyClaim = async () => {
    setWeeklyLoading(true);
    setWeeklyStatus({});
    const res = claimWeeklyBonus();
    if (res.success) {
      setWeeklyStatus({ message: res.message });
    } else {
      setWeeklyStatus({ error: res.error });
    }
    setWeeklyLoading(false);
  };

  const handleMonthlyClaim = async () => {
    setMonthlyLoading(true);
    setMonthlyStatus({});
    const res = claimMonthlyBonus();
    if (res.success) {
      setMonthlyStatus({ message: res.message });
    } else {
      setMonthlyStatus({ error: res.error });
    }
    setMonthlyLoading(false);
  };

  React.useEffect(() => {
    async function load() {
      setLoadingInsights(true);
      const data = await getAdvisorInsight({ 
        balance, 
        transactions, 
        investments, 
        budgets, 
        marketAssets, 
        currentUser, 
        registeredUsers, 
        depositRequests, 
        withdrawalRequests,
        promoCodes
      });
      if (data) setInsights(data);
      setLoadingInsights(false);
    }
    load();
  }, []);

  const totalInvested = (investments || []).reduce((acc, inv) => acc + (inv.shares * inv.averagePrice), 0);
  const dailyEarnings = (investments || []).reduce((acc, inv) => {
    const asset = marketAssets.find(a => a.symbol === inv.symbol);
    return acc + (inv.shares * (asset?.dailyIncome || 0));
  }, 0);

  const totalDeposits = (depositRequests || []).filter(r => r.userId === currentUser?.id && r.status === DepositStatus.SUCCESS).reduce((acc, r) => acc + r.amount, 0);
  const totalWithdrawals = (withdrawalRequests || []).filter(r => r.userId === currentUser?.id && r.status === WithdrawalStatus.SUCCESS).reduce((acc, r) => acc + r.amount, 0);
  const totalEarnings = (transactions || [])
    .filter(t => t.type === TransactionType.INCOME || t.type === TransactionType.REFERRAL_COMMISSION || t.type === TransactionType.WHEEL_SPIN || t.type === TransactionType.ADMIN_ADJUSTMENT)
    .reduce((acc, t) => acc + t.amount, 0);

  const pendingDeposits = (currentUser && Array.isArray(depositRequests)) 
    ? depositRequests.filter(r => r.userId === currentUser.id && r.status === DepositStatus.PENDING) 
    : [];

  // Three Balance stats
  const [showGiftDetails, setShowGiftDetails] = React.useState(false);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="pb-24 -mx-6 -mt-12"
    >
      {/* 1. Header Banner with Logo Overlay */}
      <div className="relative h-64 overflow-hidden">
        <img 
          src="https://images.unsplash.com/photo-1590080875515-8a3a8dc2fe0a?auto=format&fit=crop&q=80&w=1000" 
          alt="Banner" 
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-black/10"></div>
        {/* VIP Level Badge */}
        <div className="absolute top-6 right-6 z-20">
           <div className="bg-white/10 backdrop-blur-md rounded-2xl px-4 py-2 border border-white/20 flex items-center gap-2">
             <Trophy size={14} className="text-vivo-yellow" />
             <span className="text-[10px] font-black text-white uppercase tracking-widest italic">VIP Level: {vip.level}</span>
           </div>
        </div>
        {/* Logo overlay */}
        <div className="absolute -bottom-8 left-6 w-24 h-24 bg-white rounded-full p-4 shadow-xl z-20 flex items-center justify-center border-2 border-gray-50 overflow-hidden">
          <div className="w-full h-full rounded-xl flex flex-col items-center justify-center border-2 border-vivo-red overflow-hidden relative">
             <div className="absolute top-0 left-0 w-full h-full bg-vivo-red"></div>
             <span className="relative z-10 text-white font-black text-xl italic tracking-tighter uppercase">vivo</span>
          </div>
        </div>
      </div>

      {/* 2. User Stats Card */}
      <div className="px-6 mt-12">
        <div className="bg-white rounded-[32px] p-8 shadow-xl shadow-gray-200/50 border border-gray-100">
          {/* Phone & Masked ID */}
          <div className="text-center mb-6">
            <p className="text-xl font-bold text-gray-900">+91 {currentUser?.phone.slice(0, 3)}****{currentUser?.phone.slice(-5)}</p>
          </div>

          {/* VIP Progress Bar */}
          <div className="space-y-3 mb-10">
            <div className="flex justify-between items-center px-1">
              <div className="flex items-center gap-2 bg-emerald-50 px-4 py-1.5 rounded-full border border-emerald-100 shadow-sm">
                <Trophy size={14} className="text-emerald-500" />
                <span className="text-[11px] font-black text-emerald-500 italic uppercase tracking-wider">Real VIP Level: {vip.level}</span>
              </div>
              <p className="text-[10px] font-bold text-gray-400">₹{totalInvested} / ₹{vip.nextLevelThreshold}</p>
              <div className="flex items-center gap-2 bg-gray-50 px-4 py-1.5 rounded-full border border-gray-100">
                <Trophy size={12} className="text-gray-300" />
                <span className="text-[10px] font-black text-gray-300 italic">VIP {vip.level + 1}</span>
              </div>
            </div>
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, (totalInvested / (vip.nextLevelThreshold || 1)) * 100)}%` }}
                className="h-full bg-emerald-400 rounded-full"
              />
            </div>
          </div>

          {/* Three Balance stats */}
          <div className="grid grid-cols-3 gap-2">
            <div className="bg-gray-50 rounded-2xl p-4 text-center border border-gray-100/50">
              <p className="text-sm font-bold text-gray-900">{balance.toLocaleString('en-IN')}</p>
              <p className="text-[10px] font-medium text-gray-400 uppercase tracking-tighter">Balance</p>
            </div>
            <div 
              className="bg-amber-50 rounded-2xl p-4 text-center border border-amber-100 hover:bg-amber-100 transition-colors cursor-pointer relative group"
              onClick={() => setShowGiftDetails(!showGiftDetails)}
            >
              <p className="text-sm font-bold text-amber-700">₹{(currentUser?.giftBalance || 0).toLocaleString('en-IN')}</p>
              <p className="text-[10px] font-medium text-amber-500 uppercase tracking-tighter">Gift</p>
              <AnimatePresence>
                {showGiftDetails && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 bg-slate-900 text-white rounded-xl p-3 text-[9px] font-black uppercase tracking-widest z-50 pointer-events-none"
                  >
                    Gift balance can only be used to purchase plans. Non-withdrawable.
                    <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-slate-900" />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <div className="bg-gray-50 rounded-2xl p-4 text-center border border-gray-100/50">
              <p className="text-sm font-bold text-gray-900 italic">₹{totalEarnings.toLocaleString('en-IN')}</p>
              <p className="text-[10px] font-medium text-gray-400 uppercase tracking-tighter">Total Earn</p>
            </div>
          </div>
        </div>
      </div>

      {/* 2.5 Rewards & Bonus Section */}
      <div className="px-6 mt-8 grid grid-cols-2 gap-4">
        <button 
          onClick={handleCheckIn}
          disabled={checkInLoading}
          className="bg-white border border-gray-100 rounded-[28px] p-6 flex flex-col items-center gap-3 shadow-sm hover:shadow-md transition-all active:scale-95 overflow-hidden relative group"
        >
          <div className="w-12 h-12 bg-vivo-red/5 text-vivo-red rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110">
            {checkInLoading ? <RefreshCw className="animate-spin" size={24} /> : <Clock size={24} />}
          </div>
          <div className="text-center">
            <span className="text-[11px] font-black uppercase text-slate-900 italic tracking-[0.1em] block">Daily Check-in</span>
            {checkInStatus.message && <p className="text-[8px] text-emerald-500 font-bold mt-1 animate-pulse">{checkInStatus.message}</p>}
            {checkInStatus.error && <p className="text-[9px] text-rose-500 font-bold mt-1">{checkInStatus.error}</p>}
          </div>
        </button>

        <button 
          onClick={() => navigate('/redeem')}
          className="bg-white border border-gray-100 rounded-[28px] p-6 flex flex-col items-center gap-3 shadow-sm hover:shadow-md transition-all active:scale-95 overflow-hidden relative group"
        >
          <div className="w-12 h-12 bg-vivo-red/5 text-vivo-red rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110">
            <Gift size={24} />
          </div>
          <div className="text-center">
            <span className="text-[11px] font-black uppercase text-slate-900 italic tracking-[0.1em] block">Redeem Code</span>
            <p className="text-[8px] text-slate-400 font-bold mt-1 uppercase">Claim Bonus</p>
          </div>
        </button>
      </div>

      {/* 3. Quick Action Tiles */}
      <div className="px-6 mt-8 grid grid-cols-4 gap-4">
        {[
          { icon: <Plus size={24} />, label: 'Recharge', color: 'bg-rose-100 text-rose-500', onClick: () => navigate('/wallet') },
          { icon: <ArrowUpRight size={24} />, label: 'Withdraw', color: 'bg-rose-100 text-rose-500', onClick: () => navigate('/wallet?tab=withdraw') },
          { icon: <Share2 size={24} />, label: 'Share', color: 'bg-rose-100 text-rose-500', onClick: () => navigate('/referrals') },
          { icon: <MessageCircle size={24} />, label: 'Join now', color: 'bg-rose-100 text-rose-500', onClick: () => window.open('https://t.me/Vivo_no1', '_blank') },
        ].map((item, i) => (
          <button 
            key={i} 
            onClick={item.onClick}
            className="flex flex-col items-center gap-3 p-4 rounded-[24px] bg-rose-50/50 hover:bg-rose-100 transition-colors"
          >
            <div className={`w-12 h-12 flex items-center justify-center rounded-xl bg-white shadow-sm text-gray-900`}>
              {item.icon}
            </div>
            <span className="text-[10px] font-bold text-gray-600 italic tracking-tight">{item.label}</span>
          </button>
        ))}
      </div>

      {/* 3.2 Weekly & Monthly Bonus */}
      <div className="px-6 mt-8 grid grid-cols-2 gap-4">
        <button 
          onClick={handleWeeklyClaim}
          disabled={weeklyLoading}
          className="bg-white border border-gray-100 rounded-[28px] p-6 flex flex-col items-center gap-3 shadow-sm hover:shadow-md transition-all active:scale-95 overflow-hidden relative group"
        >
          <div className="w-12 h-12 bg-vivo-red/5 text-indigo-600 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110">
             {weeklyLoading ? <RefreshCw className="animate-spin" size={24} /> : <Clock size={24} />}
          </div>
          <div className="text-center">
            <span className="text-[11px] font-black uppercase text-slate-900 italic tracking-[0.1em] block">Weekly Bonus</span>
            <p className="text-[8px] text-slate-400 font-bold mt-1 uppercase">Monday Special</p>
          </div>
          <AnimatePresence>
            {weeklyStatus.message && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-emerald-500 flex items-center justify-center p-4 text-center text-[10px] font-black uppercase text-white">
                {weeklyStatus.message}
              </motion.div>
            )}
            {weeklyStatus.error && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-rose-500 flex items-center justify-center p-4 text-center text-[10px] font-black uppercase text-white">
                {weeklyStatus.error}
              </motion.div>
            )}
          </AnimatePresence>
        </button>

        <button 
          onClick={handleMonthlyClaim}
          disabled={monthlyLoading}
          className="bg-white border border-gray-100 rounded-[28px] p-6 flex flex-col items-center gap-3 shadow-sm hover:shadow-md transition-all active:scale-95 overflow-hidden relative group"
        >
          <div className="w-12 h-12 bg-vivo-red/5 text-amber-500 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110">
             {monthlyLoading ? <RefreshCw className="animate-spin" size={24} /> : <Gift size={24} />}
          </div>
          <div className="text-center">
            <span className="text-[11px] font-black uppercase text-slate-900 italic tracking-[0.1em] block">Monthly Bonus</span>
            <p className="text-[8px] text-slate-400 font-bold mt-1 uppercase">1st Day Reward</p>
          </div>
          <AnimatePresence>
            {monthlyStatus.message && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-emerald-500 flex items-center justify-center p-4 text-center text-[10px] font-black uppercase text-white">
                {monthlyStatus.message}
              </motion.div>
            )}
            {monthlyStatus.error && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-rose-500 flex items-center justify-center p-4 text-center text-[10px] font-black uppercase text-white">
                {monthlyStatus.error}
              </motion.div>
            )}
          </AnimatePresence>
        </button>
      </div>

      {/* 3.5 Lucky Spin Banner */}
      <div className="px-6 mt-8">
        <button 
          onClick={() => navigate('/wheel')}
          className="w-full bg-slate-900 rounded-[32px] p-8 flex items-center justify-between group overflow-hidden relative shadow-lg shadow-gray-200/50"
        >
          <div className="relative z-10 flex items-center gap-6">
            <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center text-white/40 group-hover:scale-110 transition-transform">
              <Sparkles size={32} />
            </div>
            <div className="text-left">
              <h3 className="text-xl font-serif italic font-black text-white uppercase tracking-tighter">Lucky Spin</h3>
              <p className="text-[10px] font-black text-white/40 uppercase tracking-[0.4em] italic mt-1">Win Real Cash Prizes Instantly</p>
            </div>
          </div>
          <div className="relative z-10 p-3 bg-white/10 rounded-full text-white group-hover:translate-x-1 transition-transform">
            <ArrowUpRight size={24} />
          </div>
          <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 blur-3xl -mr-16 -mt-16 group-hover:bg-white/10 transition-colors"></div>
        </button>
      </div>

      {/* 4. Tab Switcher */}
      <div className="px-6 mt-10">
        <div className="flex bg-white rounded-2xl p-1 shadow-sm border border-gray-100">
          <button className="flex-1 py-4 bg-vivo-red text-white rounded-xl text-xs font-bold font-serif italic uppercase">vivo</button>
          <button className="flex-1 py-4 text-gray-400 rounded-xl text-xs font-bold font-serif italic">VIP</button>
        </div>
      </div>

      {/* 5. Product List */}
      <div className="px-6 mt-10 space-y-8">
        <div className="bg-white border border-gray-100 rounded-[32px] overflow-hidden shadow-sm">
          <div className="p-6 border-b border-gray-50 flex items-center justify-between">
             <div className="flex items-center gap-3">
               <div className="w-8 h-8 rounded-lg bg-vivo-red flex items-center justify-center text-white">
                 <span className="font-black italic text-[10px] uppercase">vivo</span>
               </div>
               <span className="text-sm font-bold text-gray-900 tracking-tight">Plan - A</span>
             </div>
          </div>
          <div className="p-6">
            <div className="aspect-[16/9] w-full rounded-[24px] overflow-hidden mb-6">
              <img src="https://images.unsplash.com/photo-1591154706845-24879210086d?w=800&auto=format&fit=crop&q=60" alt="Product" className="w-full h-full object-cover" />
            </div>
            <div className="flex items-center justify-between">
              <button 
                onClick={() => navigate('/plans')}
                className="flex items-center gap-2 text-rose-500 font-bold italic"
              >
                <div className="bg-rose-50 p-2 rounded-full"><Plus size={16} /></div>
                Buy now ( ₹ 500.00 )
              </button>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
