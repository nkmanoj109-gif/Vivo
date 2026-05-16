import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ChevronLeft, 
  Lock, 
  ShieldCheck, 
  CreditCard, 
  PieChart, 
  TrendingUp, 
  History, 
  RefreshCw,
  Headset, 
  LogOut, 
  Sparkles, 
  Phone, 
  AlertCircle, 
  Check, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Download, 
  MessageCircle,
  Play,
  Copy,
  Globe,
  User as UserIcon,
  Delete,
  Keyboard as KeyboardIcon 
} from 'lucide-react';
import { useApp } from '../lib/store';
import { renderHistoryStatus } from './CommonUI';
import { useTranslation } from '../lib/translations';
import { TransactionRecords } from './TransactionRecords';

function PayoutTimer() {
  const [timeLeft, setTimeLeft] = React.useState('');

  React.useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      const midnight = new Date();
      midnight.setUTCHours(23, 59, 59, 999);
      
      const diff = midnight.getTime() - now.getTime();
      if (diff <= 0) {
        setTimeLeft('00:00:00');
        return;
      }
      
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);
      
      setTimeLeft(
        `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
      );
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  return <>{timeLeft || '00:00:00'}</>;
}

export function SettingsView() {
  const navigate = useNavigate();
  const location = useLocation();
  const { 
    currentUser, 
    changePassword, 
    setWithdrawalPin,
    bindBankDetails, 
    investments, 
    withdrawalRequests, 
    depositRequests,
    marketAssets,
    logout,
    transactions,
    language,
    getVipInfo
  } = useApp();
  const t = useTranslation(language);
  const vip = getVipInfo();
  
  const totalInvested = (investments || []).reduce((acc, inv) => acc + (inv.shares * inv.averagePrice), 0);
  
  const totalEarnings = (transactions || [])
    .filter(t => t.type === 'INCOME' || t.type === 'REFERRAL_COMMISSION' || t.type === 'WHEEL_SPIN')
    .reduce((acc, t) => acc + t.amount, 0);

  const [subView, setSubView] = React.useState<'main' | 'bank' | 'investments' | 'withdrawals' | 'deposits' | 'service' | 'download' | 'history' | 'pin' | 'profile' | 'tutorial'>('main');

  const scrollRef = React.useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  };

  React.useEffect(() => {
    const params = new URLSearchParams(location.search);
    const tab = params.get('tab');
    if (tab && ['profile', 'bank', 'investments', 'withdrawals', 'deposits', 'history', 'download', 'tutorial', 'pin', 'service'].includes(tab)) {
      setSubView(tab as any);
    }
  }, [location.search]);

  // Proactive redirect if no PIN
  React.useEffect(() => {
    if (currentUser && !currentUser.withdrawalPin && subView !== 'pin') {
      setSubView('pin');
    }
  }, [currentUser?.withdrawalPin]);
  
  // PIN State
  const [pinMode, setPinMode] = React.useState<'set' | 'change'>('set');
  const [wPin, setWPin] = React.useState('');
  const [confirmWPin, setConfirmWPin] = React.useState('');
  const [oldWPin, setOldWPin] = React.useState('');
  const [pinError, setPinError] = React.useState('');
  const [pinSuccess, setPinSuccess] = React.useState('');
  const [activeField, setActiveField] = React.useState<'pin' | 'confirm'>('pin');

  // Bank Edit State
  const [bankName, setBankName] = React.useState(currentUser?.bankDetails?.bankName || '');
  const [branchName, setBranchName] = React.useState(currentUser?.bankDetails?.branchName || '');
  const [holderName, setHolderName] = React.useState(currentUser?.bankDetails?.holderName || '');
  const [accountNumber, setAccountNumber] = React.useState(currentUser?.bankDetails?.accountNumber || '');
  const [ifscCode, setIfscCode] = React.useState(currentUser?.bankDetails?.ifscCode || '');
  const [isIfscLoading, setIsIfscLoading] = React.useState(false);
  const [upiId, setUpiId] = React.useState(currentUser?.bankDetails?.upiId || '');
  const [bankEditPin, setBankEditPin] = React.useState('');
  const [bankEditError, setBankEditError] = React.useState('');

  React.useEffect(() => {
    const lookupIFSC = async () => {
      if (ifscCode.length === 11) {
        setIsIfscLoading(true);
        try {
          const res = await fetch(`https://ifsc.razorpay.com/${ifscCode}`);
          if (res.ok) {
            const data = await res.json();
            setBankName(data.BANK);
            setBranchName(data.BRANCH);
          } else {
            setBranchName('');
          }
        } catch (error) {
          console.error("IFSC Lookup failed:", error);
          setBranchName('');
        } finally {
          setIsIfscLoading(false);
        }
      } else {
        setBranchName('');
      }
    };
    lookupIFSC();
  }, [ifscCode]);

  React.useEffect(() => {
    if (subView === 'bank' && currentUser?.bankDetails) {
      setBankName(currentUser.bankDetails.bankName);
      setBranchName(currentUser.bankDetails.branchName || '');
      setHolderName(currentUser.bankDetails.holderName);
      setAccountNumber(currentUser.bankDetails.accountNumber);
      setIfscCode(currentUser.bankDetails.ifscCode);
      setUpiId(currentUser.bankDetails.upiId || '');
    }
  }, [subView, currentUser?.bankDetails]);

  React.useEffect(() => {
    if (subView === 'pin') {
      setPinMode(currentUser?.withdrawalPin ? 'change' : 'set');
      setWPin('');
      setConfirmWPin('');
      setOldWPin('');
      setPinError('');
    }
    // Only clear success message when entering the tab, not when it updates
  }, [subView, currentUser?.withdrawalPin]);

  const handlePinAction = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setPinError('');
    setPinSuccess('');

    if (wPin.length !== 6 || confirmWPin.length !== 6) {
      setPinError('Both PIN fields must be 6 digits');
      return;
    }
    if (wPin !== confirmWPin) {
      setPinError('PINs do not match');
      return;
    }

    const res = setWithdrawalPin(wPin, confirmWPin);
    if (res.success) {
      setPinSuccess('You have successfully set security PIN');
      setWPin('');
      setConfirmWPin('');
      setTimeout(() => {
        setSubView('main');
      }, 2000);
    } else {
      setPinError(res.error || 'Failed to update PIN');
    }
  };

  const handleKeypadPress = (val: string, target: 'pin' | 'confirm') => {
    if (val === 'delete') {
      if (target === 'pin') setWPin(prev => prev.slice(0, -1));
      else if (target === 'confirm') setConfirmWPin(prev => prev.slice(0, -1));
      return;
    }

    if (target === 'pin') {
      if (wPin.length < 6) setWPin(prev => prev + val);
    } else if (target === 'confirm') {
      if (confirmWPin.length < 6) setConfirmWPin(prev => prev + val);
    }
  };

  const handleBankUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    setBankEditError('');

    if (currentUser?.bankDetails?.accountNumber || currentUser?.bankDetails?.upiId) {
      setBankEditError('Security: Withdrawal details are locked and can ONLY be changed via official support.');
      return;
    }
    
    if (!holderName || !bankName || !accountNumber || !ifscCode || !upiId || !bankEditPin) {
      setBankEditError('All fields including UPI ID and security PIN are required');
      return;
    }

    if (accountNumber) {
      const acc = accountNumber.trim().replace(/\D/g, '');
      if (!/^\d+$/.test(acc)) {
        setBankEditError('Account number must contain only digits');
        return;
      }

      const ifsc = ifscCode.trim().toUpperCase();
      if (ifsc.length !== 11) {
        setBankEditError('IFSC code is in error:code must be 11 characters');
        return;
      }
      if (ifsc[4] !== '0') {
        setBankEditError('IFSC code is in error: 5th digit must be 0');
        return;
      }
    }

    const res = bindBankDetails({
      bankName,
      holderName,
      branchName,
      accountNumber: accountNumber.trim(),
      ifscCode: ifscCode.trim().toUpperCase(),
      upiId: upiId.trim()
    }, bankEditPin);

    if (res.success) {
      alert('Security details updated successfully!');
      setBankEditPin('');
      setSubView('main');
    } else {
      setBankEditError(res.error || 'Failed to update details');
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    alert(`Copied ID: ${text}`);
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-10 pb-32"
    >
      <div className="flex items-center gap-6">
        {subView !== 'main' && !['history', 'withdrawals', 'deposits'].includes(subView) && (
          <button 
            onClick={() => setSubView('main')}
            className="p-4 bg-white border border-slate-100 rounded-[24px] hover:bg-slate-50 transition-all shadow-sm text-vivo-blue group"
          >
            <ChevronLeft size={24} className="group-hover:-translate-x-1 transition-transform" />
          </button>
        )}
        {!['history', 'withdrawals', 'deposits'].includes(subView) && (
          <div>
                 <h2 className="text-4xl font-serif italic font-black text-slate-900">
                  {subView === 'main' ? t('settings') : 
                   subView === 'profile' ? t('myProfile') :
                   subView === 'bank' ? t('bank') :
                   subView === 'investments' ? t('myPlan') :
                   subView === 'tutorial' ? t('howToUseApp') : 
                   subView === 'pin' ? t('setWithdrawalPin') : t('customerService')}
                </h2>
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400 mt-2">
              {subView === 'main' ? 'Manage your account and preferences.' : 'Update your information or view records.'}
            </p>
          </div>
        )}
      </div>

      {currentUser && !currentUser.withdrawalPin && (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-vivo-gradient p-10 rounded-[48px] text-white shadow-lg shadow-blue-500/20 relative overflow-hidden"
        >
          <div className="relative z-10 flex flex-col items-center text-center gap-6">
            <div className="w-24 h-24 bg-white/10 rounded-full flex items-center justify-center animate-pulse">
              <Lock size={48} />
            </div>
            <div className="space-y-2">
              <h3 className="text-3xl font-serif italic font-black uppercase tracking-tighter">Security Warning</h3>
              <p className="text-[10px] font-black leading-relaxed mt-2 uppercase tracking-[0.2em] opacity-60 max-w-sm">
                Your 6-digit security PIN is missing. For your protection, withdrawals and profile changes are disabled.
              </p>
            </div>
            <button 
              onClick={() => setSubView('pin')}
              className="px-12 py-5 bg-white text-vivo-blue rounded-3xl font-black uppercase tracking-[0.4em] text-[10px] hover:scale-105 active:scale-95 transition-all shadow-xl"
            >
              Set Security PIN
            </button>
          </div>
          <div className="absolute top-0 left-0 w-full h-full bg-white/5 pointer-events-none animate-pulse"></div>
        </motion.div>
      )}

      <AnimatePresence mode="wait">
        {subView === 'main' && (
          <motion.div 
            key="main"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="-mx-6 lg:-mx-12 -mt-6 lg:-mt-12"
          >
            {/* Background Header */}
            <div className="relative h-64 w-full overflow-hidden">
              <img 
                src="https://images.unsplash.com/photo-1540331547168-8b63109225b7?q=80&w=2000&auto=format&fit=crop" 
                className="w-full h-full object-cover"
                alt="Header"
              />
              <div className="absolute inset-0 bg-black/20"></div>
            </div>

            {/* Profile Card Overlay */}
            <div className="px-6 lg:px-12 -mt-20 relative z-10">
              <div className="bg-white rounded-[40px] shadow-xl p-8 border border-gray-100 mb-8">
                <div className="flex items-center justify-between mb-8">
                  <div className="bg-white rounded-2xl p-3 shadow-md border border-gray-100 -mt-16 w-24 h-24 flex items-center justify-center">
                    <img 
                      src="https://upload.wikimedia.org/wikipedia/commons/thumb/3/39/Vivo_logo_2019.svg/1200px-Vivo_logo_2019.svg.png" 
                      alt="Logo" 
                      className="w-16 h-16 object-contain"
                    />
                  </div>
                  <div className="flex flex-col items-center flex-1">
                     <span className="text-2xl font-serif font-black italic tracking-tighter text-slate-900">{currentUser.phone}</span>
                  </div>
                  <div className="w-12 h-12"></div> {/* Spacer */}
                </div>

                {/* VIP Status Bar */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between px-2">
                     <div className="bg-emerald-50 border border-emerald-100 rounded-full px-4 py-1 flex items-center gap-2">
                       <Sparkles size={12} className="text-emerald-500" />
                       <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest italic font-serif">VIP{vip.level}</span>
                     </div>
                     <span className="text-[10px] font-black text-gray-300">₹{totalInvested} / ₹{vip.nextLevelThreshold}</span>
                     <div className="bg-gray-50 border border-gray-100 rounded-full px-4 py-1 flex items-center gap-2">
                       <Sparkles size={12} className="text-gray-400" />
                       <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest italic font-serif">VIP{vip.level + 1}</span>
                     </div>
                  </div>
                  <div className="h-2 w-full bg-gray-100 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, (totalInvested / (vip.nextLevelThreshold || 1)) * 100)}%` }}
                      className="h-full bg-vivo-blue rounded-full"
                    />
                  </div>
                </div>
              </div>

              {/* Stats Grid - 2x1 */}
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="bg-gray-50/80 backdrop-blur-sm border border-gray-100 p-8 rounded-[36px] flex flex-col items-center justify-center gap-3 hover:bg-white transition-all hover:shadow-lg">
                  <span className="text-3xl font-serif font-black italic tracking-tighter text-slate-900">{currentUser.balance.toLocaleString()}</span>
                  <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1 text-center">{t('balance')}</span>
                </div>
                <div className="bg-gray-50/80 backdrop-blur-sm border border-gray-100 p-8 rounded-[36px] flex flex-col items-center justify-center gap-3 hover:bg-white transition-all hover:shadow-lg">
                  <div className="flex items-center gap-1">
                    <span className="text-lg font-black text-slate-900">₹</span>
                    <span className="text-3xl font-serif font-black italic tracking-tighter text-slate-900">{depositRequests.filter(r => r.status === 'SUCCESS' && r.userId === currentUser.id).reduce((acc, r) => acc + r.amount, 0).toLocaleString()}</span>
                  </div>
                  <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1 text-center">{t('recharge')}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-10">
                <div 
                  onClick={() => setSubView('withdrawals')}
                  className="bg-gray-50/80 backdrop-blur-sm border border-gray-100 p-8 rounded-[36px] flex flex-col items-center justify-center gap-3 hover:bg-white transition-all hover:shadow-lg cursor-pointer"
                >
                  <span className="text-2xl font-serif font-black italic tracking-tighter text-slate-900 truncate max-w-full">
                    ₹{withdrawalRequests.filter(r => r.status === 'SUCCESS' && r.userId === currentUser.id).reduce((acc, r) => acc + r.amount, 0).toLocaleString()}
                  </span>
                  <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-none mb-1 text-center">Total Withdrawal</span>
                </div>
                <div className="bg-amber-50/80 backdrop-blur-sm border border-amber-100 p-8 rounded-[36px] flex flex-col items-center justify-center gap-3 hover:bg-white transition-all hover:shadow-lg">
                  <span className="text-2xl font-serif font-black italic tracking-tighter text-amber-700 truncate max-w-full">
                    ₹{totalEarnings.toLocaleString()}
                  </span>
                  <span className="text-[10px] font-black text-amber-600/60 uppercase tracking-widest leading-none mb-1 text-center">Total Earnings</span>
                </div>
              </div>

              {/* List Menu */}
              <div className="bg-white border border-gray-100 rounded-[48px] overflow-hidden shadow-sm mb-12">
                {[
                  { id: 'profile', label: t('myProfile'), icon: <UserIcon size={20} />, desc: 'Personal Info' },
                  { id: 'pin', label: currentUser?.withdrawalPin ? "Security PIN (Set)" : "Set Security PIN", icon: <Lock size={20} />, desc: 'Withdrawal Password' },
                  { id: 'wallet_withdraw', label: "Withdraw", icon: <ArrowUpRight size={20} />, desc: 'Exit Funds' },
                  { id: 'investments', label: t('myPlan'), icon: <Sparkles size={20} />, desc: 'Active Plans' },
                  { id: 'history', label: t('allTransactions'), icon: <PieChart size={20} />, desc: 'Transaction History' },
                  { id: 'bank', label: "Bank Account", icon: <CreditCard size={20} />, desc: 'Bank Details' },
                  { id: 'tutorial', label: t('howToUseApp'), icon: <Play size={20} />, desc: 'Help Guide' },
                  { id: 'download', label: t('downloadApp'), icon: <Download size={20} />, desc: 'Android App' },
                  { id: 'service', label: t('customerService'), icon: <Headset size={20} />, desc: 'Customer Support' },
                  { id: 'logout', label: t('logout'), icon: <LogOut size={20} />, desc: 'Sign out' }
                ].map((item, index) => (
                  <button 
                    key={item.id}
                    onClick={() => {
                      if (item.id === 'logout') {
                        if (confirm('Are you sure you want to logout?')) {
                          logout();
                          navigate('/login');
                        }
                      } else if (item.id === 'wallet_withdraw') {
                        navigate('/wallet?tab=withdraw');
                      } else {
                        setSubView(item.id as any);
                      }
                    }}
                    className={`w-full flex items-center justify-between p-8 hover:bg-gray-50 transition-all group ${index !== 0 ? 'border-t border-gray-100' : ''}`}
                  >
                    <div className="flex items-center gap-6">
                      <div className="w-12 h-12 rounded-[20px] bg-gray-50 flex items-center justify-center text-slate-900 group-hover:bg-vivo-blue group-hover:text-white transition-all shadow-sm">
                        {item.icon}
                      </div>
                      <span className="text-base font-black text-slate-900 uppercase tracking-widest italic font-serif leading-none">{item.label}</span>
                    </div>
                    <ChevronLeft size={20} className="text-gray-300 group-hover:text-vivo-blue group-hover:translate-x-1 transition-all rotate-180" />
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {subView === 'profile' && currentUser && (
          <motion.div 
            key="profile"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="max-w-md space-y-6"
          >
            <div className="bg-white border border-slate-100 p-10 rounded-[56px] space-y-10 relative overflow-hidden shadow-sm">
               <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/5 rounded-full -mr-32 -mt-32 blur-3xl opacity-30"></div>
               
               <div className="relative z-10 space-y-10">
                 <div>
                   <p className="text-[10px] font-black uppercase tracking-[0.4em] text-vivo-blue opacity-40 mb-4">Phone Number</p>
                   <div className="flex items-center gap-6">
                     <div className="w-16 h-16 bg-slate-50 border border-slate-100 rounded-[28px] flex items-center justify-center text-vivo-blue shadow-sm group transition-all">
                       <Phone size={28} className="group-hover:scale-110 transition-transform" />
                     </div>
                     <p className="text-4xl font-serif font-black italic tracking-tighter text-slate-900">+91 {currentUser.phone}</p>
                   </div>
                 </div>

                 <div className="pt-10 border-t border-slate-100">
                   <p className="text-[10px] font-black uppercase tracking-[0.4em] text-vivo-blue opacity-40 mb-4">Referral Code</p>
                   <div className="flex items-center gap-6">
                     <div className="w-16 h-16 bg-slate-50 border border-slate-100 rounded-[28px] flex items-center justify-center text-vivo-blue shadow-sm">
                       <ShieldCheck size={28} />
                     </div>
                     <div>
                       <p className="text-xl md:text-3xl font-mono font-black tracking-[0.2em] md:tracking-[0.3em] text-vivo-blue drop-shadow-sm break-all">{currentUser.referralCode}</p>
                        <p className="text-[9px] font-black uppercase text-slate-400 mt-2 italic tracking-widest leading-none">Unique ID</p>
                     </div>
                   </div>
                 </div>
               </div>
            </div>

            <div className="bg-blue-50 border border-blue-100 p-8 rounded-[40px] flex gap-6 items-center backdrop-blur-md">
              <div className="w-12 h-12 bg-vivo-gradient rounded-full flex items-center justify-center text-white shrink-0 shadow-lg shadow-blue-500/20">
                <AlertCircle size={24} />
              </div>
              <p className="text-[10px] font-black leading-relaxed italic text-vivo-blue opacity-90 uppercase tracking-widest">
                Your data is secure. Your profile information is encrypted using high-security protocols. unauthorized access is strictly prohibited.
              </p>
            </div>
          </motion.div>
        )}

        {subView === 'bank' && (
          <motion.div 
            key="bank"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="max-w-md bg-white border border-slate-100 p-10 rounded-[56px] space-y-10 shadow-sm"
          >
            {currentUser?.bankDetails?.accountNumber || currentUser?.bankDetails?.upiId ? (
              <div className="space-y-10">
                <div className="p-10 bg-blue-50 border border-blue-100 rounded-[48px] flex flex-col items-center text-center gap-6 relative overflow-hidden backdrop-blur-sm shadow-sm">
                  <div className="w-20 h-20 bg-vivo-gradient rounded-full flex items-center justify-center text-white shadow-lg shadow-blue-500/20 scale-110">
                    <ShieldCheck size={40} />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-3xl font-serif italic font-black text-slate-900 uppercase tracking-tighter">Bank Details Locked</h3>
                    <p className="text-[9px] uppercase font-black text-vivo-blue opacity-60 tracking-[0.4em]">Security Policy</p>
                  </div>
                  <p className="text-[10px] font-black text-slate-400 leading-relaxed italic uppercase tracking-widest max-w-xs">
                    Account details are locked. To prevent unauthorized changes, modification requires approval from support.
                  </p>
                  <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-blue-500/10 rounded-full blur-3xl"></div>
                </div>

                <div className="space-y-6 opacity-60">
                  <div className="space-y-2 p-6 bg-slate-50 border border-slate-100 rounded-[32px]">
                    <p className="text-[9px] font-black uppercase tracking-[0.4em] text-vivo-blue opacity-40">Account Number</p>
                    <p className="text-base font-serif font-black italic text-slate-900 tracking-widest">{currentUser.bankDetails.accountNumber ? `•••• •••• ${currentUser.bankDetails.accountNumber.slice(-4)}` : 'NOT SET'}</p>
                  </div>
                  <div className="space-y-2 p-6 bg-slate-50 border border-slate-100 rounded-[32px]">
                    <p className="text-[9px] font-black uppercase tracking-[0.4em] text-vivo-blue opacity-40">UPI ID</p>
                    <p className="text-base font-serif font-black italic text-slate-900 tracking-widest">{currentUser.bankDetails.upiId || 'NOT SET'}</p>
                  </div>
                </div>

                <button 
                  onClick={() => setSubView('service')}
                  className="w-full bg-white border border-slate-200 text-vivo-blue py-6 rounded-[32px] font-black uppercase tracking-[0.4em] text-[10px] flex items-center justify-center gap-4 hover:bg-slate-50 transition-all shadow-sm"
                >
                  <Headset size={20} /> Contact Support
                </button>
              </div>
            ) : (
              <form onSubmit={handleBankUpdate} className="space-y-6">
                <div className="text-center space-y-2 mb-4">
                  <div className="w-16 h-16 bg-vivo-gradient rounded-full flex items-center justify-center mx-auto mb-4 text-white shadow-lg shadow-blue-500/20">
                    <CreditCard size={28} />
                  </div>
                  <h3 className="text-2xl font-serif italic font-black text-slate-900 uppercase tracking-tighter">Bank Details</h3>
                  <p className="text-[9px] font-black uppercase tracking-[0.3em] text-slate-400 italic">Add your bank or UPI details for withdrawal.</p>
                </div>

                {bankEditError && (
                  <div className="p-4 bg-rose-50 text-rose-500 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] border border-rose-100 italic leading-relaxed">
                    {bankEditError}
                  </div>
                )}
                  <div className="space-y-6">
                    <div className="space-y-3">
                      <label className="text-[9px] font-black uppercase text-vivo-blue opacity-40 ml-4 tracking-[0.4em]">Account Holder Name</label>
                      <input 
                        type="text" 
                        value={holderName}
                        onChange={(e) => setHolderName(e.target.value)}
                        placeholder="FULL NAME AS PER PAN/ADHAAR"
                        className="w-full bg-slate-50 border border-slate-100 rounded-[28px] py-5 px-8 text-xs font-black text-slate-900 focus:border-blue-100 transition-all uppercase tracking-widest placeholder:text-slate-200"
                        required
                      />
                    </div>
                    <div className="space-y-3">
                      <label className="text-[9px] font-black uppercase text-vivo-blue opacity-40 ml-4 tracking-[0.4em]">Bank Account Number</label>
                      <input 
                        type="text" 
                        inputMode="numeric"
                        value={accountNumber}
                        onChange={(e) => {
                          setAccountNumber(e.target.value.replace(/\D/g, ''));
                        }}
                        placeholder="ENTER ACCOUNT NUMBER"
                        className="w-full bg-slate-50 border border-slate-100 rounded-[28px] py-5 px-8 text-xs font-black text-slate-900 focus:border-blue-100 transition-all tracking-[0.4em] placeholder:text-slate-200"
                        required
                      />
                    </div>
                    <div className="space-y-3">
                      <label className="text-[9px) font-black uppercase text-vivo-blue opacity-40 ml-4 tracking-[0.4em]">IFSC Code</label>
                      <div className="relative">
                        <input 
                          type="text" 
                          value={ifscCode}
                          onChange={(e) => {
                            setIfscCode(e.target.value.toUpperCase().slice(0, 11));
                          }}
                          placeholder="11 CHARACTER IFSC (e.g. SBIN0040141)"
                          className="w-full bg-slate-50 border border-slate-100 rounded-[28px] py-5 px-8 text-xs font-black text-slate-900 focus:border-blue-100 transition-all tracking-[0.3em] placeholder:text-slate-200"
                          required
                        />
                        {isIfscLoading && (
                          <div className="absolute right-6 top-1/2 -translate-y-1/2">
                            <RefreshCw size={14} className="animate-spin opacity-40 text-vivo-blue" />
                          </div>
                        )}
                      </div>
                    </div>
                    {branchName && (
                      <motion.div 
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="p-6 bg-blue-50 border border-blue-100 rounded-[32px]"
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="text-[8px] font-black uppercase text-vivo-blue opacity-40 mb-2 tracking-widest">Branch Name</p>
                            <p className="text-xs font-black text-slate-900 uppercase tracking-widest">{branchName}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-[8px] font-black uppercase text-vivo-blue opacity-40 mb-2 tracking-widest">Bank Name</p>
                            <p className="text-xs font-black text-vivo-blue uppercase tracking-widest">{bankName}</p>
                          </div>
                        </div>
                      </motion.div>
                    )}
                    <div className="space-y-3">
                      <label className="text-[9px] font-black uppercase text-vivo-blue opacity-40 ml-4 tracking-[0.4em]">Bank Name</label>
                      <input 
                        type="text" 
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        placeholder="e.g. STATE BANK OF INDIA"
                        readOnly={!!bankName && ifscCode.length === 11}
                        className={`w-full bg-slate-50 border border-slate-100 rounded-[28px] py-5 px-8 text-xs font-black text-slate-900 focus:border-blue-100 transition-all uppercase tracking-widest placeholder:text-slate-200 ${!!bankName && ifscCode.length === 11 ? 'opacity-50 cursor-not-allowed' : ''}`}
                        required
                      />
                    </div>
                    <div className="space-y-3">
                      <label className="text-[9px] font-black uppercase text-vivo-blue opacity-40 ml-4 tracking-[0.4em]">UPI ID</label>
                      <input 
                        type="text" 
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        placeholder="username@bank"
                        className="w-full bg-slate-50 border border-slate-100 rounded-[28px] py-5 px-8 text-xs font-black text-slate-900 focus:border-blue-100 transition-all tracking-widest placeholder:text-slate-200 italic"
                        required
                      />
                    </div>

                  <div className="pt-6 border-t border-slate-100">
                    <div className="flex items-center gap-3 mb-4 ml-4">
                      <Lock size={14} className="text-vivo-blue" />
                      <label className="text-[9px] font-black uppercase text-vivo-blue tracking-[0.4em]">Verification PIN</label>
                    </div>
                    <input 
                      type="password" 
                      inputMode="numeric"
                      maxLength={6}
                      value={bankEditPin}
                      onChange={(e) => setBankEditPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="••••••"
                      className="w-full bg-blue-50 border border-blue-100 rounded-[28px] py-6 px-8 text-xl font-black text-vivo-blue text-center tracking-[0.8em] placeholder:text-blue-100"
                      required
                    />
                  </div>
                </div>
                <button 
                  type="submit"
                  className="w-full bg-vivo-gradient text-white py-6 rounded-[32px] font-black uppercase tracking-[0.4em] text-[10px] shadow-lg shadow-blue-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all"
                >
                  Save Bank Details
                </button>
              </form>
            )}
          </motion.div>
        )}

        {subView === 'history' && (
          <TransactionRecords onBack={() => setSubView('main')} initialTab="withdraw" />
        )}

        {subView === 'withdrawals' && (
          <TransactionRecords onBack={() => setSubView('main')} initialTab="withdraw" />
        )}

        {subView === 'deposits' && (
          <TransactionRecords onBack={() => setSubView('main')} initialTab="recharge" />
        )}

        {subView === 'pin' && (
          <motion.div 
            key="pin"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-6 border-b border-white/10">
              <button 
                onClick={() => setSubView('main')}
                className="text-white p-2 hover:bg-white/10 rounded-full transition-all"
              >
                <ChevronLeft size={28} />
              </button>
              <h2 className="text-xl font-serif font-black italic tracking-widest text-white">PIN</h2>
              <div className="w-10"></div>
            </div>

            {currentUser?.withdrawalPin ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 space-y-8 text-center">
                 <div className="w-32 h-32 bg-rose-500/10 border border-rose-500/20 rounded-[48px] flex items-center justify-center text-rose-500 shadow-xl mb-6">
                    <Lock size={64} />
                 </div>
                 <div className="space-y-4">
                    <h3 className="text-3xl font-serif font-black italic text-white uppercase tracking-tighter">PIN Already Set</h3>
                    <p className="text-[11px] font-black uppercase text-slate-400 tracking-[0.3em] leading-relaxed max-w-xs">
                      For your security, once the withdrawal PIN is established, it cannot be modified through the application.
                    </p>
                 </div>
                 <div className="bg-white/5 border border-white/10 p-6 rounded-[32px] text-center space-y-3">
                    <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest leading-relaxed">
                      If you have forgotten your PIN and need to reset it, please contact our official administrator.
                    </p>
                    <button 
                      onClick={() => setSubView('service')}
                      className="text-[9px] font-black text-white hover:text-vivo-blue transition-colors uppercase tracking-[0.4em] underline underline-offset-8"
                    >
                      Contact Admin
                    </button>
                 </div>
                 <button 
                   onClick={() => setSubView('main')}
                   className="mt-12 px-12 py-5 bg-white text-black rounded-[28px] font-black uppercase tracking-[0.4em] text-[10px]"
                 >
                   Back to Settings
                 </button>
              </div>
            ) : (
              <>
                <div className="flex-1 px-8 py-6 space-y-10 overflow-y-auto pb-64">
                  {pinError && (
                    <div className="p-4 bg-rose-500/10 text-rose-500 rounded-2xl text-[10px] font-black uppercase tracking-widest border border-rose-500/20 flex items-center gap-3">
                      <AlertCircle size={16} /> {pinError}
                    </div>
                  )}
                  {pinSuccess && (
                    <div className="p-4 bg-emerald-500/10 text-emerald-500 rounded-2xl text-[10px] font-black uppercase tracking-widest border border-emerald-500/20 flex items-center gap-3">
                      <Check size={16} /> {pinSuccess}
                    </div>
                  )}

                  {/* Set PIN Section */}
                  <div 
                    className={`space-y-4 transition-all ${activeField === 'confirm' ? 'opacity-50 blur-[1px]' : 'opacity-100'}`}
                    onClick={() => setActiveField('pin')}
                  >
                    <label className="text-[11px] font-black text-white/60 uppercase tracking-[0.3em] ml-1">Set PIN</label>
                    <div className="grid grid-cols-6 gap-3">
                      {[...Array(6)].map((_, i) => (
                        <div 
                          key={`set-${i}`}
                          className={`aspect-square bg-white/5 rounded-2xl flex items-center justify-center border-2 transition-all ${
                            activeField === 'pin' && wPin.length === i ? 'border-vivo-blue bg-white/10' : 'border-white/5'
                          }`}
                        >
                          {wPin.length > i && <div className="w-3 h-3 bg-white rounded-full shadow-[0_0_10px_white]" />}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Confirm PIN Section */}
                  <div 
                    className={`space-y-4 transition-all ${activeField === 'pin' ? 'opacity-50 blur-[1px]' : 'opacity-100'}`}
                    onClick={() => setActiveField('confirm')}
                  >
                    <label className="text-[11px] font-black text-white/60 uppercase tracking-[0.3em] ml-1">Confirm</label>
                    <div className="grid grid-cols-6 gap-3">
                      {[...Array(6)].map((_, i) => (
                        <div 
                          key={`confirm-${i}`}
                          className={`aspect-square bg-white/5 rounded-2xl flex items-center justify-center border-2 transition-all ${
                            activeField === 'confirm' && confirmWPin.length === i ? 'border-vivo-blue bg-white/10' : 'border-white/5'
                          }`}
                        >
                          {confirmWPin.length > i && <div className="w-3 h-3 bg-white rounded-full shadow-[0_0_10px_white]" />}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Submit Button */}
                  <button 
                    onClick={() => handlePinAction()}
                    disabled={wPin.length !== 6 || confirmWPin.length !== 6}
                    className={`w-full py-6 rounded-3xl font-black text-white text-xl tracking-[0.2em] transition-all shadow-2xl active:scale-95 ${
                      (wPin.length === 6 && confirmWPin.length === 6) 
                        ? 'bg-[#7a533c] opacity-100' 
                        : 'bg-[#7a533c]/40 cursor-not-allowed opacity-50'
                    }`}
                  >
                    Submit
                  </button>
                </div>

                {/* Keypad */}
                <div className="bg-[#1a1a1a] p-4 flex flex-col gap-3 safe-area-bottom">
                  <div className="grid grid-cols-3 gap-2">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
                      <button 
                        key={num}
                        onClick={() => handleKeypadPress(num.toString(), activeField === 'confirm' ? 'confirm' : 'pin')}
                        className="bg-white/90 backdrop-blur-sm py-4 rounded-xl text-2xl font-black text-black shadow-sm active:bg-white/70 transition-all active:scale-95"
                      >
                        {num}
                      </button>
                    ))}
                    <button 
                      onClick={() => {
                        if (activeField === 'pin') setWPin('');
                        else setConfirmWPin('');
                      }}
                      className="bg-white/20 backdrop-blur-sm py-4 rounded-xl text-xs font-black text-white/40 shadow-sm active:bg-white/30 transition-all active:scale-95 uppercase tracking-widest"
                    >
                      Clear
                    </button>
                    <button 
                      onClick={() => handleKeypadPress('0', activeField === 'confirm' ? 'confirm' : 'pin')}
                      className="bg-white/90 backdrop-blur-sm py-4 rounded-xl text-2xl font-black text-black shadow-sm active:bg-white/70 transition-all active:scale-95"
                    >
                      0
                    </button>
                    <button 
                      onClick={() => handleKeypadPress('delete', activeField === 'confirm' ? 'confirm' : 'pin')}
                      className="bg-white/90 backdrop-blur-sm py-4 rounded-xl flex items-center justify-center shadow-sm active:bg-white/70 transition-all active:scale-95"
                    >
                      <Delete size={28} className="text-black" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        )}

        {subView === 'investments' && (
          <motion.div 
            key="investments"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="-mx-6 -mt-12 space-y-0 bg-[#fffbeb] min-h-screen"
          >
            {/* Header Area */}
            <div className="bg-[#fdbc12] pt-12 pb-24 px-6 relative">
              <button 
                onClick={() => setSubView('main')}
                className="absolute top-12 left-6 text-black"
              >
                <ChevronLeft size={32} />
              </button>
              <div className="text-center">
                <h1 className="text-2xl font-bold text-black font-serif">My Portfolio</h1>
                <p className="text-sm font-medium text-black/60 capitalize mt-1">Active Hardware Analytics</p>
              </div>
            </div>

            <div className="px-5 -mt-16 space-y-6">
              {/* Stats Card */}
              <div className="bg-white rounded-[40px] p-10 flex shadow-lg shadow-black/5 relative z-10">
                <div className="flex-1 text-center border-r border-gray-100">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">ACCUMULATED</p>
                  <p className="text-3xl font-black text-gray-900">₹{(investments || []).reduce((acc, inv) => acc + ((inv.incomeCredits?.length || 0) * (marketAssets.find(a => a.symbol === inv.symbol)?.dailyIncome || 0)), 0).toFixed(2)}</p>
                </div>
                <div className="flex-1 text-center">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-2">WALLET</p>
                  <p className="text-3xl font-black text-[#fdbc12]">₹{(currentUser?.balance || 0).toFixed(2)}</p>
                </div>
              </div>

              {/* Payout Card */}
              <div className="bg-white rounded-3xl p-6 flex items-center justify-between shadow-sm border border-gray-50">
                <div className="flex items-center gap-3">
                  <div className="bg-amber-50 p-2 rounded-lg text-amber-500">
                    <History size={20} />
                  </div>
                  <span className="text-sm font-bold text-gray-900">Next Payout In:</span>
                </div>
                <div className="text-2xl font-black text-gray-900 tabular-nums">
                  <PayoutTimer />
                </div>
              </div>

              {/* Section Header */}
              <div className="flex justify-between items-center px-2 pt-2">
                 <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">MY ASSETS</h3>
                 <div className="bg-emerald-500 text-white text-[10px] font-bold px-3 py-1 rounded-lg">
                   {(investments || []).length} Active
                 </div>
              </div>

              {/* Investment Cards */}
              <div className="space-y-6 pb-20">
                {(investments || []).length === 0 ? (
                  <div className="bg-white rounded-[40px] p-20 text-center shadow-sm border border-gray-100 italic text-gray-300 uppercase tracking-widest text-[10px] font-black">
                    No active assets found
                  </div>
                ) : (
                  investments.map((inv) => {
                    const asset = marketAssets.find(a => a.symbol === inv.symbol);
                    const dailyIncome = asset?.dailyIncome || 0;
                    const incomeCredited = (inv.incomeCredits?.length || 0) * dailyIncome;
                    const remainingIncome = ((asset?.validityDays || 0) - (inv.incomeCredits?.length || 0)) * dailyIncome;
                    const progress = Math.min(100, ((inv.incomeCredits?.length || 0) / (asset?.validityDays || 1)) * 100);
                    const lastCredit = inv.incomeCredits?.length ? new Date(inv.incomeCredits[inv.incomeCredits.length - 1]).toLocaleString() : 'N/A';

                    return (
                      <div key={inv.id || inv.symbol} className="bg-white rounded-[40px] p-8 shadow-sm border border-gray-100 space-y-8">
                        <div className="flex justify-between items-start">
                          <h4 className="text-xl font-bold text-gray-900">Product - {asset?.name || inv.symbol}</h4>
                        </div>
                        <div className="grid grid-cols-2 gap-y-8 border-t border-gray-100 pt-8">
                          <div className="space-y-1">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">DATE OF PURCHASE</p>
                            <p className="text-xs font-black text-gray-900">{new Date(inv.date).toLocaleString([], { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}</p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">INVESTED AMOUNT</p>
                            <p className="text-xs font-black text-gray-900">₹{inv.averagePrice.toFixed(2)}</p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">DAILY INCOME</p>
                            <p className="text-xs font-black text-gray-900">₹{dailyIncome.toFixed(2)}</p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">INCOME CREDITED</p>
                            <p className="text-xs font-black text-gray-900">₹{incomeCredited.toFixed(2)}</p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">REMAINING INCOME</p>
                            <p className="text-xs font-black text-gray-900">₹{remainingIncome.toFixed(2)}</p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">LAST CREDIT DATE</p>
                            <p className="text-xs font-black text-gray-900">{lastCredit}</p>
                          </div>
                          <div className="col-span-2 space-y-1">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">TOTAL INCOME DAYS</p>
                            <p className="text-xs font-black text-gray-900">{inv.incomeCredits?.length || 0} Days</p>
                          </div>
                        </div>

                        <div className="space-y-3 pt-4">
                           <div className="flex justify-between items-end">
                             <span className="text-[10px] font-bold text-gray-400">Progress</span>
                             <span className="text-[10px] font-black text-gray-900">{Math.round(progress)}%</span>
                           </div>
                           <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                             <motion.div 
                               initial={{ width: 0 }}
                               animate={{ width: `${progress}%` }}
                               className="h-full bg-[#fdbc12] rounded-full"
                             />
                           </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </motion.div>
        )}

        {subView === 'withdrawals' && (
          <TransactionRecords onBack={() => setSubView('main')} initialTab="withdraw" />
        )}

        {subView === 'deposits' && (
          <TransactionRecords onBack={() => setSubView('main')} initialTab="recharge" />
        )}

        {subView === 'download' && (
          <motion.div 
            key="download"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="max-w-xl bg-luxury-dark border border-luxury p-12 rounded-[56px] space-y-12 shadow-gold/10 relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-gold/5 rounded-full blur-[100px] -mr-40 -mt-40 pointer-events-none"></div>
            
            <div className="relative space-y-10 flex flex-col items-center">
              <div className="w-24 h-24 bg-gold-gradient rounded-[32px] flex items-center justify-center shadow-gold transform -rotate-3 transition-transform hover:rotate-0 p-4">
                <img src="https://upload.wikimedia.org/wikipedia/commons/thumb/3/39/Vivo_logo_2019.svg/1200px-Vivo_logo_2019.svg.png" alt="Vivo" className="h-full w-full object-contain brightness-0" />
              </div>
              
              <div className="space-y-4 text-center">
                <h3 className="text-4xl font-serif font-black italic tracking-tighter text-gold uppercase leading-none">Vivo App</h3>
                <p className="text-sm font-black text-white/40 leading-relaxed max-w-sm uppercase tracking-[0.3em] leading-loose">
                  Faster, more secure, and better experience. Download our official app now.
                </p>
              </div>

              <div className="w-full grid grid-cols-1 gap-6">
                <div className="flex items-center gap-6 bg-black/40 p-8 rounded-[32px] border border-white/5 group hover:border-gold/20 transition-all">
                  <div className="w-14 h-14 bg-gold-gradient text-black rounded-2xl flex items-center justify-center shadow-gold shrink-0">
                    <ShieldCheck size={28} />
                  </div>
                  <div>
                    <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-white">High Security</h4>
                    <p className="text-[10px] text-amber-500 font-black uppercase tracking-widest mt-1">End-to-End Encryption</p>
                  </div>
                </div>

                <div className="flex items-center gap-6 bg-black/40 p-8 rounded-[32px] border border-white/5 group hover:border-gold/20 transition-all">
                  <div className="w-14 h-14 bg-gold-gradient text-black rounded-2xl flex items-center justify-center shadow-gold shrink-0">
                    <Sparkles size={28} />
                  </div>
                  <div>
                    <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-white">Fast Profits</h4>
                    <p className="text-[10px] text-gold/40 font-black uppercase tracking-widest mt-1">Best-in-class investing</p>
                  </div>
                </div>
              </div>

               <button 
                onClick={() => {
                  alert('Starting download...');
                  const blob = new Blob(['Vivo Investment App Stub'], { type: 'application/octet-stream' });
                  const url = window.URL.createObjectURL(blob);
                  const link = document.createElement('a');
                  link.href = url;
                  link.download = 'Vivo_Elite_Official.apk';
                  document.body.appendChild(link);
                  link.click();
                  document.body.removeChild(link);
                  window.URL.revokeObjectURL(url);
                  alert('Download complete. Please install the app.');
                  localStorage.setItem('trigger_app_splash', 'true');
                  setTimeout(() => {
                    if (confirm('Installation successful. Restart app?')) {
                      window.location.reload();
                    }
                  }, 1500);
                }}
                className="w-full bg-gold-gradient text-black py-8 rounded-[32px] font-black text-xs tracking-[0.4em] uppercase flex items-center justify-center gap-4 shadow-gold active:scale-95 transition-all"
              >
                <Download size={24} className="animate-bounce" />
                Download Official APK
              </button>
              
              <p className="text-[10px] text-center text-white/50 font-black uppercase tracking-[0.4em]">Build 2.8.4 • Official Version • Android Target</p>
            </div>
            
            <div className="bg-black/40 p-10 rounded-[40px] border border-dashed border-luxury-gold/20 space-y-4 text-center">
              <p className="text-[10px] font-black uppercase tracking-[0.4em] text-gold">Add to Home Screen</p>
              <p className="text-[10px] font-black text-white/30 leading-relaxed uppercase tracking-widest leading-loose">
                Browser Home Add: Tap <span className="text-gold">Share</span> menu and select <span className="text-gold">"Add to Home Screen"</span> for app stability.
              </p>
            </div>
          </motion.div>
        )}

        {subView === 'tutorial' && (
          <motion.div 
            key="tutorial"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="space-y-8"
          >
            <div className="bg-luxury-dark border border-luxury rounded-[56px] p-12 space-y-12 shadow-gold/5">
              <div className="space-y-6 group">
                <div className="flex items-center gap-6">
                  <div className="w-14 h-14 rounded-[20px] bg-emerald-950/20 text-emerald-500 border border-emerald-500/20 flex items-center justify-center font-black shadow-inner text-xl">1</div>
                  <h4 className="text-3xl font-serif font-black italic tracking-tighter text-white group-hover:text-gold transition-colors uppercase">How to Buy Plans</h4>
                </div>
                <div className="pl-20 space-y-4">
                  <p className="text-sm font-black text-white/40 leading-relaxed uppercase tracking-[0.2em] leading-loose">
                    Navigate to the <span className="text-white">Home</span> or <span className="text-white">Market</span> section. 
                    Browse the available hardware plans, each showing its <span className="text-gold">Price</span> and <span className="text-gold">Daily Income</span>. 
                    Click <span className="text-white">Buy Now</span> and confirm. Ensure you have enough wallet balance before purchasing.
                  </p>
                </div>
              </div>

              <div className="space-y-6 pt-12 border-t border-white/5 group">
                <div className="flex items-center gap-6">
                  <div className="w-14 h-14 rounded-[20px] bg-blue-950/20 text-blue-500 border border-blue-500/20 flex items-center justify-center font-black shadow-inner text-xl">2</div>
                  <h4 className="text-3xl font-serif font-black italic tracking-tighter text-white group-hover:text-gold transition-colors uppercase">Daily Income System</h4>
                </div>
                <div className="pl-20 space-y-4">
                  <p className="text-sm font-black text-white/40 leading-relaxed uppercase tracking-[0.2em] leading-loose">
                    Incomes are generated based on the <span className="text-gold italic">Mining Protocol</span> you have active. 
                    Your <span className="text-white">Daily Profit</span> is automatically calculated and credited to your balance every midnight (UTC 00:00). 
                    You can track your earnings in the <span className="text-white">My Portfolio</span> section.
                  </p>
                </div>
              </div>

              <div className="space-y-4 pt-12 border-t border-white/5 group">
                <div className="flex items-center gap-6">
                  <div className="w-14 h-14 rounded-[20px] bg-emerald-950/20 text-emerald-500 border border-emerald-500/20 flex items-center justify-center font-black shadow-inner text-xl">3</div>
                  <h4 className="text-3xl font-serif font-black italic tracking-tighter text-white group-hover:text-gold transition-colors uppercase">Deposit & Recharge</h4>
                </div>
                <div className="pl-20 space-y-4">
                  <p className="text-sm font-black text-white/40 leading-relaxed uppercase tracking-[0.2em] leading-loose">
                    Go to <span className="text-white">Wallet</span> → <span className="text-white">Recharge</span>.
                    Enter amount and pay via UPI. Copy the <span className="text-gold">12-digit UTR number</span> from your bank app and submit it in the app to get balance within 5-10 minutes.
                  </p>
                </div>
              </div>

              <div className="space-y-4 pt-12 border-t border-white/5 group">
                <div className="flex items-center gap-6">
                  <div className="w-14 h-14 rounded-[20px] bg-rose-950/20 text-rose-500 border border-rose-500/20 flex items-center justify-center font-black shadow-inner text-xl">4</div>
                  <h4 className="text-3xl font-serif font-black italic tracking-tighter text-white group-hover:text-gold transition-colors uppercase">Withdrawal Guide</h4>
                </div>
                <div className="pl-20 space-y-4">
                  <p className="text-sm font-black text-white/90 leading-relaxed uppercase tracking-[0.2em] leading-loose">
                    First, set up your <span className="text-white font-black underline decoration-gold/50 underline-offset-8">Security PIN</span> in settings. 
                    Withdrawals are open daily from <span className="text-gold font-black">10 AM to 6 PM</span>. Verify your bank details carefully before requesting.
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-luxury-black border border-luxury p-10 rounded-[48px] text-center space-y-6 shadow-gold/10">
              <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/20">Need Help?</p>
              <button 
                onClick={() => setSubView('service')}
                className="w-full py-6 bg-gold-gradient text-black rounded-[28px] font-black uppercase tracking-[0.4em] text-xs shadow-gold hover:scale-[1.02] active:scale-[0.98] transition-all"
              >
                Contact 24/7 Support
              </button>
            </div>
          </motion.div>
        )}

        {subView === 'publish' && (
          <motion.div 
            key="publish"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="max-w-xl space-y-8"
          >
            <div className="bg-luxury-dark border border-luxury p-10 rounded-[56px] space-y-8 shadow-sm">
              <div className="bg-emerald-gradient p-10 rounded-[40px] text-white shadow-lg relative overflow-hidden">
                <div className="relative z-10 flex flex-col items-center text-center gap-6">
                  <Globe size={56} className="opacity-40" />
                  <h3 className="text-3xl font-serif italic font-black uppercase tracking-tighter">Pure Web App (SPA)</h3>
                  <p className="text-sm font-black opacity-80 leading-relaxed max-w-sm uppercase tracking-widest leading-loose">
                    Your website is developed as a Single Page Application. It runs entirely in any browser without needing your own server.
                  </p>
                </div>
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/20 rounded-full -mr-16 -mt-16 blur-2xl"></div>
              </div>

              <div className="space-y-6">
                <div className="p-8 bg-white border border-slate-100 rounded-[32px] space-y-4 group hover:border-vivo-blue/20 transition-all">
                  <h4 className="text-[10px] font-black text-vivo-blue uppercase tracking-[0.4em]">Browser Portability</h4>
                  <p className="text-[11px] text-slate-400 font-black leading-relaxed uppercase tracking-widest leading-loose">
                    Simply use the <span className="text-vivo-blue">Shared App URL</span>. It works on any smartphone, tablet, or PC browser without a Google account.
                  </p>
                </div>

                <div className="p-8 bg-white border border-slate-100 rounded-[32px] space-y-4 group hover:border-vivo-blue/20 transition-all">
                  <h4 className="text-[10px] font-black text-vivo-blue uppercase tracking-[0.4em]">No Server Required</h4>
                  <p className="text-[11px] text-slate-400 font-black leading-relaxed uppercase tracking-widest leading-loose">
                    The build process handles everything. Once published, the files are served as static content, meaning you never have to manage a server.
                  </p>
                </div>

                <div className="p-8 bg-white border border-slate-100 rounded-[32px] space-y-4 group hover:border-vivo-blue/20 transition-all">
                  <h4 className="text-[10px] font-black text-vivo-blue uppercase tracking-[0.4em]">Offline Support (PWA)</h4>
                  <p className="text-[11px] text-slate-400 font-black leading-relaxed uppercase tracking-widest leading-loose">
                    Users can <span className="text-vivo-blue">Add to Home Screen</span> to use the app just like a native mobile application.
                  </p>
                </div>
              </div>

              <div className="pt-8 border-t border-slate-50">
                <p className="text-[9px] font-black uppercase text-center text-slate-300 tracking-[0.5em] italic">Developed for Multi-Browser Stability</p>
              </div>
            </div>
          </motion.div>
        )}

        {subView === 'service' && (
          <motion.div 
            key="service"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="max-w-xl mx-auto text-center space-y-12 py-12"
          >
            <div className="w-28 h-28 bg-gold-gradient text-black rounded-full flex items-center justify-center mx-auto mb-8 shadow-gold animate-soft-pulse">
              <Headset size={54} />
            </div>
            <div className="space-y-6">
              <h3 className="text-4xl font-serif italic font-black text-slate-900 uppercase tracking-tighter">How can we help you?</h3>
              <p className="text-sm font-black text-slate-500 max-w-sm mx-auto leading-relaxed uppercase tracking-[0.3em] leading-loose">
                Our support team is available 24/7 via Telegram for any questions regarding withdrawals or your account.
              </p>
            </div>
            <div className="flex flex-col items-center gap-6">
              <a 
                href="https://t.me/Radika_Raman" 
                target="_blank" 
                rel="noreferrer"
                className="w-full px-12 py-8 bg-gold-gradient text-black rounded-[40px] font-black text-lg shadow-gold flex items-center justify-center gap-4 hover:scale-[1.02] active:scale-[0.98] transition-all tracking-[0.1em]"
              >
                <MessageCircle fill="currentColor" size={24} /> TELEGRAM: @Radika_Raman
              </a>
              
              <div className="w-full bg-luxury-dark border border-luxury p-12 rounded-[56px] text-white space-y-6 shadow-gold/5 relative overflow-hidden">
                <div className="flex items-center justify-center gap-4 relative z-10">
                  <Sparkles size={28} className="text-gold animate-pulse" />
                  <h4 className="text-2xl font-serif italic font-black uppercase tracking-tighter text-gold">Notice Board</h4>
                </div>
                <p className="text-xs font-black text-white/80 leading-relaxed uppercase tracking-widest leading-loose relative z-10">
                  Join our official Telegram channel for the latest updates, investment plans, and promo codes.
                </p>
                <a 
                  href="https://t.me/Vivo_no1"
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-5 bg-black/40 border border-luxury text-gold rounded-[24px] font-black uppercase tracking-[0.4em] text-[10px] block relative z-10 hover:bg-gold-gradient hover:text-black transition-all"
                >
                  Enter Channel
                </a>
                <div className="absolute top-0 left-0 w-32 h-32 bg-gold/5 rounded-full blur-3xl -ml-16 -mt-16"></div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {subView === 'main' && (
        <div className="max-w-2xl bg-gold-gradient/10 border border-luxury-gold/20 p-10 rounded-[48px] flex items-start gap-8 shadow-gold/5 relative overflow-hidden backdrop-blur-md">
          <div className="w-16 h-16 bg-gold-gradient rounded-[24px] flex items-center justify-center text-black shrink-0 shadow-gold relative z-10">
            <ShieldCheck size={32} />
          </div>
          <div className="space-y-3 relative z-10">
            <h4 className="text-xl font-serif font-black text-amber-600 italic uppercase tracking-tighter">Security Tip</h4>
            <p className="text-[12px] text-slate-700 leading-relaxed font-black uppercase tracking-[0.15em]">
              Never share your password or security PIN. Our support team will never ask for your password. Always use a strong and unique password.
            </p>
          </div>
          <div className="absolute top-0 right-0 w-32 h-32 bg-gold/5 rounded-full blur-3xl -mr-16 -mt-16"></div>
        </div>
      )}
    </motion.div>
  );
}
