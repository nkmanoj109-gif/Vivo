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
  MessageCircle,
  Building,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  X,
  Keyboard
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
    getVipInfo,
    appSettings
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
  const [dismissToast, setDismissToast] = React.useState(false);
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
  const [currentSlide, setCurrentSlide] = React.useState(0);
  const [lightboxImage, setLightboxImage] = React.useState<string | null>(null);

  const PROMO_SLIDES = React.useMemo(() => [
    { id: 'welcome', image: '/welcome_bonus.png', alt: 'Welcome Bonus is Back!' },
    { id: 'hdfc', image: '/hdfc_bank.png', alt: 'HDFC Bank Escrow Protection' },
    { id: 'launch', image: '/vivo_launch.png', alt: 'V-Appstore Google Play Releases' },
    { id: 'bonus', image: '/investment_bonus.png', alt: 'Vivo Platform Investment Bonus' },
    { id: 'vip', image: '/upgrade_experience.png', alt: 'Upgrade VIP Level Progression' },
    { id: 'spin', image: '/lucky_spin.png', alt: 'Lucky Spin Event' },
    { id: 'growth', image: '/investment_opportunities.png', alt: 'Vivo Platform Income Opportunities' },
    { id: 'cyber', image: '/cyber_crime.png', alt: 'Cyber Security Crime Alert Advisory' }
  ], []);

  React.useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % PROMO_SLIDES.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [PROMO_SLIDES.length]);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="min-h-screen bg-[#F6FBFF] pb-24 -mx-6 -mt-12"
    >
      {/* 1. Header Banners Slider (Replaces static image with 8 multi-modal premium sliders) */}
      <div className="relative h-[280px] xs:h-[320px] sm:h-[380px] md:h-[440px] lg:h-[480px] overflow-hidden bg-slate-950 shadow-inner flex flex-col justify-between p-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentSlide}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="absolute inset-0 cursor-pointer pointer-events-auto"
            onClick={() => setLightboxImage(PROMO_SLIDES[currentSlide].image)}
          >
            <img 
              src={PROMO_SLIDES[currentSlide].image} 
              alt={PROMO_SLIDES[currentSlide].alt} 
              className="w-full h-full object-contain select-none"
              referrerPolicy="no-referrer"
            />
          </motion.div>
        </AnimatePresence>

        {/* Navigation Overlays */}
        <div className="absolute bottom-4 left-0 right-0 z-20 flex justify-between items-center px-6 pointer-events-none">
          <div className="flex gap-1.5 pointer-events-auto">
            {PROMO_SLIDES.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setCurrentSlide(idx)}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  currentSlide === idx ? 'w-4 bg-white' : 'w-1.5 bg-white/40 hover:bg-white/60'
                }`}
              />
            ))}
          </div>
          <div className="flex gap-2 pointer-events-auto">
            <button
              type="button"
              onClick={() => setCurrentSlide((prev) => (prev - 1 + PROMO_SLIDES.length) % PROMO_SLIDES.length)}
              className="w-8 h-8 rounded-full bg-black/40 backdrop-blur-md hover:bg-black/60 flex items-center justify-center text-white active:scale-90 transition-all border border-white/10"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() => setCurrentSlide((prev) => (prev + 1) % PROMO_SLIDES.length)}
              className="w-8 h-8 rounded-full bg-black/40 backdrop-blur-md hover:bg-black/60 flex items-center justify-center text-white active:scale-90 transition-all border border-white/10"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {/* VIP Level Badge Overlay at Top Right of Banner */}
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20 pointer-events-auto">
           <div className="bg-black/40 backdrop-blur-md rounded-2xl px-4 py-2 border border-white/15 flex items-center gap-2 shadow-lg">
             <Trophy size={14} className="text-yellow-400 animate-pulse" />
             <span className="text-[10px] font-black text-white uppercase tracking-widest italic leading-none">VIP Level: {vip.level}</span>
           </div>
        </div>

        {/* Logo overlay positioned cleanly */}
        <div className="absolute -bottom-6 left-6 w-16 h-16 sm:w-24 sm:h-24 bg-white rounded-full p-2 sm:p-4 shadow-xl z-20 flex items-center justify-center border border-gray-100 overflow-hidden pointer-events-auto">
          <div className="w-full h-full rounded-lg sm:rounded-xl flex flex-col items-center justify-center border border-vivo-red overflow-hidden relative">
             <div className="absolute top-0 left-0 w-full h-full bg-vivo-red"></div>
             <span className="relative z-10 text-white font-black text-base sm:text-xl italic tracking-tighter uppercase">vivo</span>
          </div>
        </div>
      </div>

      {/* 2. User Stats Card */}
      <div className="px-6 mt-12">
        <div className="bg-white rounded-[32px] p-8 shadow-xl shadow-gray-200/50 border border-gray-100">
          {/* Phone & Masked ID */}
          <div className="text-center mb-6">
            <p className="text-xl font-bold text-gray-900">
              {(() => {
                const phone = currentUser?.phone || '';
                const clean = phone.replace(/[^\d]/g, '');
                if (clean.length > 10) {
                  const main = clean.slice(-10);
                  return `+91 ${main.slice(0, 3)}****${main.slice(-4)}`;
                } else if (clean.length === 10) {
                  return `+91 ${clean.slice(0, 3)}****${clean.slice(-4)}`;
                } else {
                  return phone;
                }
              })()}
            </p>
          </div>

          {/* VIP Progress Bar */}
          <div className="space-y-3 mb-10">
            <div className="flex justify-between items-center px-1">
              <div className="flex items-center gap-2 bg-emerald-50 px-4 py-1.5 rounded-full border border-emerald-100 shadow-sm">
                <Trophy size={14} className="text-emerald-500" />
                <span className="text-[11px] font-black text-emerald-500 italic uppercase tracking-wider">Real VIP Level: {vip.level}</span>
              </div>
              <p className="text-[10px] font-bold text-gray-400">Subordinates: {vip.subordinatesCount || 0} / {vip.nextLevelThreshold}</p>
              <div className="flex items-center gap-2 bg-gray-50 px-4 py-1.5 rounded-full border border-gray-100">
                <Trophy size={12} className="text-gray-300" />
                <span className="text-[10px] font-black text-gray-300 italic">VIP {vip.level + 1}</span>
              </div>
            </div>
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, ((vip.subordinatesCount || 0) / (vip.nextLevelThreshold || 1)) * 100)}%` }}
                className="h-full bg-emerald-400 rounded-full"
              />
            </div>
          </div>

          {/* Three Balance stats */}
          <div className="grid grid-cols-3 gap-2">
            <div className={`rounded-2xl p-4 text-center border transition-all duration-300 ${
              balance < 280 
                ? "bg-rose-50 border-rose-200 shadow-sm shadow-rose-100/50" 
                : "bg-gray-50 border-gray-100/50"
            }`}>
              <p className={`text-sm font-bold ${balance < 280 ? "text-rose-600 font-extrabold" : "text-gray-900"}`}>
                ₹{balance.toLocaleString('en-IN')}
              </p>
              <p className={`text-[10px] font-medium uppercase tracking-tighter ${balance < 280 ? "text-rose-500 font-bold animate-pulse" : "text-gray-400"}`}>
                {balance < 280 ? "Low Bal." : "Balance"}
              </p>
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

          {/* Low Balance Subtle Alert */}
          {balance < 280 && (
            <div className="mt-6 p-4 rounded-2xl bg-rose-50/80 border border-rose-100 flex items-start gap-3">
              <div className="p-2 bg-rose-100 text-rose-600 rounded-xl mt-0.5">
                <AlertCircle size={16} />
              </div>
              <div className="flex-1 space-y-1">
                <p className="text-xs font-black text-rose-900 uppercase tracking-wider">Low Account Balance</p>
                <p className="text-[10px] text-rose-600 font-semibold leading-relaxed">
                  Your balance is below ₹280. Recharge to unlock withdrawals and daily high-yield rewards!
                </p>
                <button 
                  onClick={() => navigate('/deposit')}
                  className="mt-1 text-[10px] font-black uppercase text-rose-700 hover:text-rose-800 flex items-center gap-1 active:scale-95 transition-all font-bold"
                >
                  <span>Recharge Now</span>
                  <ArrowUpRight size={12} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Captcha Typing Job Banner */}
      <div className="px-6 mt-8">
        <div 
          onClick={() => navigate('/captcha')}
          className="cursor-pointer bg-gradient-to-r from-teal-500 to-emerald-600 rounded-[32px] p-6 text-white shadow-xl shadow-teal-500/10 flex items-center justify-between hover:scale-[1.01] active:scale-95 transition-all overflow-hidden relative group"
        >
          {/* Decorative background circle */}
          <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-white/10 rounded-full blur-2xl group-hover:bg-white/20 transition-all duration-500" />
          
          <div className="space-y-2 relative z-10">
            <span className="text-[9px] font-black uppercase tracking-[0.2em] bg-white/20 px-3 py-1 rounded-full border border-white/10">Part-Time Job</span>
            <h3 className="text-2xl font-serif italic font-black">Captcha Typing Job</h3>
            <p className="text-xs text-white/80 font-medium">Earn ₹2.5 Per Captcha typing • Unlimited Jobs</p>
          </div>
          
          <div className="w-14 h-14 bg-white text-emerald-600 rounded-[20px] flex items-center justify-center shadow-lg group-hover:rotate-12 transition-transform duration-500">
            <Keyboard size={28} />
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
      <div className="px-4 xs:px-6 mt-8 grid grid-cols-5 gap-2 xs:gap-4">
        {[
          { icon: <Plus size={20} />, label: 'Recharge', onClick: () => navigate('/deposit') },
          { icon: <ArrowUpRight size={20} />, label: 'Withdraw', onClick: () => navigate('/wallet?tab=withdraw') },
          { icon: <Building size={20} />, label: 'Bank', onClick: () => navigate('/wallet?tab=bank') },
          { icon: <Share2 size={20} />, label: 'Share', onClick: () => navigate('/referrals') },
          { icon: <MessageCircle size={20} />, label: 'Join now', onClick: () => window.open(appSettings?.channelTelegram ?? 'https://t.me/Vivo_no1', '_blank') },
        ].map((item, i) => (
          <button 
            key={i} 
            onClick={item.onClick}
            className="flex flex-col items-center gap-2 py-3 px-1 rounded-[20px] bg-rose-50/50 hover:bg-rose-100 transition-colors text-center"
          >
            <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-white shadow-sm text-gray-900">
              {item.icon}
            </div>
            <span className="text-[9px] xs:text-[10px] font-bold text-gray-600 italic tracking-tighter leading-none">{item.label}</span>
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
           <button 
             onClick={() => navigate('/plans')}
             className="flex-1 py-4 bg-vivo-red text-white rounded-xl text-xs font-bold font-serif italic uppercase cursor-pointer"
           >
             vivo
           </button>
           <button 
             onClick={() => navigate('/vip')}
             className="flex-1 py-4 text-gray-400 hover:text-indigo-600 rounded-xl text-xs font-bold font-serif italic cursor-pointer transition-colors"
           >
             VIP
           </button>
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

      {/* Floating Low-Balance Responsive Toast */}
      <AnimatePresence>
        {balance < 280 && !dismissToast && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.9 }}
            className="fixed bottom-24 left-6 right-6 z-50 bg-slate-900 text-white rounded-[24px] p-5 shadow-2xl border border-slate-800 flex flex-col gap-3.5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex gap-3">
                <div className="p-2 bg-rose-500/15 text-rose-400 rounded-xl mt-0.5">
                  <AlertCircle size={18} className="animate-pulse" />
                </div>
                <div>
                  <h4 className="text-[11px] font-black uppercase tracking-wider text-rose-400">Low Balance Alert</h4>
                  <p className="text-[10px] text-slate-300 font-semibold leading-relaxed mt-1">
                    Your balance is ₹{balance.toLocaleString('en-IN')}. Top up to ensure hassle-free withdrawals and secure earnings.
                  </p>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setDismissToast(true)}
                className="text-slate-400 hover:text-white text-xs font-bold p-1 hover:bg-white/5 rounded-lg transition-colors"
              >
                ✕
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => navigate('/deposit')}
                className="flex-[2] bg-vivo-red text-white py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest text-center shadow-lg active:scale-95 transition-all"
              >
                Recharge Now
              </button>
              <button
                type="button"
                onClick={() => setDismissToast(true)}
                className="flex-1 bg-slate-800 text-slate-300 hover:text-white rounded-xl text-[10px] font-black uppercase tracking-widest text-center active:scale-95 transition-all"
              >
                Dismiss
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lightbox Image Viewer */}
      <AnimatePresence>
        {lightboxImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-md flex items-center justify-center p-4 cursor-zoom-out"
            onClick={() => setLightboxImage(null)}
          >
            <button
              onClick={() => setLightboxImage(null)}
              className="absolute top-6 right-6 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white border border-white/25 active:scale-95 transition-all z-[110]"
            >
              <X size={24} />
            </button>
            <motion.img
              initial={{ scale: 0.9, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 15 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              src={lightboxImage}
              alt="Promotion banner"
              className="max-w-full max-h-[85vh] object-contain rounded-2xl shadow-2xl border border-white/10"
              referrerPolicy="no-referrer"
              onClick={(e) => e.stopPropagation()}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
