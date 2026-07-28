import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { VivoLogo } from './VivoLogo';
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
  Keyboard as KeyboardIcon,
  ArrowLeftRight,
  ArrowLeft
} from 'lucide-react';
import { useApp, safeLocalStorage } from '../lib/store';
import { renderHistoryStatus } from './CommonUI';
import { useTranslation } from '../lib/translations';
import { TransactionRecords } from './TransactionRecords';
import { AVATAR_PRESETS, WithdrawalRequest, DepositRequest, ComplaintType } from '../types';
import { SECURITY_QUESTIONS } from './Auth';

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
    getVipInfo,
    appSettings,
    updateUser,
    transferUserFunds,
    allUsers,
    complaints,
    submitComplaint
  } = useApp();
  const t = useTranslation(language);
  const vip = getVipInfo();
  
  const totalInvested = (investments || []).reduce((acc, inv) => acc + (inv.shares * inv.averagePrice), 0);
  
  const totalEarnings = (transactions || [])
    .filter(t => t.type === 'INCOME' || t.type === 'REFERRAL_COMMISSION' || t.type === 'WHEEL_SPIN')
    .reduce((acc, t) => acc + t.amount, 0);

  const promotionIncome = (transactions || [])
    .filter(t => t.type === 'REFERRAL_COMMISSION')
    .reduce((acc, t) => acc + t.amount, 0);

  const investIncome = (transactions || [])
    .filter(t => t.type === 'INCOME' && t.category?.toLowerCase() === 'income')
    .reduce((acc, t) => acc + t.amount, 0);

  const [subView, setSubView] = React.useState<'main' | 'bank' | 'investments' | 'withdrawals' | 'deposits' | 'service' | 'download' | 'history' | 'pin' | 'profile' | 'tutorial' | 'questions' | 'transfer' | 'complaints'>('main');

  // Complaints system local states
  const [complaintCategory, setComplaintCategory] = React.useState<'WITHDRAWAL' | 'DEPOSIT' | 'BONUS' | 'APP' | null>(null);
  
  // Withdrawal complaint state
  const [selectedWithdrawal, setSelectedWithdrawal] = React.useState<WithdrawalRequest | null>(null);
  const [withdrawalMessage, setWithdrawalMessage] = React.useState('');

  // Deposit complaint state
  const [selectedDeposit, setSelectedDeposit] = React.useState<DepositRequest | null>(null);
  const [depositVoucher, setDepositVoucher] = React.useState('');
  const [depositUtr, setDepositUtr] = React.useState('');

  // Bonus complaint state
  const [bonusType, setBonusType] = React.useState<'first_deposit' | 'welcome' | 'referral' | 'promotion' | 'other' | null>(null);
  const [bonusDetails, setBonusDetails] = React.useState('');

  // App complaint state
  const [appErrorType, setAppErrorType] = React.useState<'registration' | 'login' | 'loading' | 'server' | null>(null);
  const [appScreenshot, setAppScreenshot] = React.useState('');
  const [appMessage, setAppMessage] = React.useState('');

  const [complaintSubmitting, setComplaintSubmitting] = React.useState(false);
  const [complaintFeedback, setComplaintFeedback] = React.useState<{ success: boolean; message: string } | null>(null);

  // Peer-to-Peer Wallet Transfer State (Stepped verification Flow)
  const [p2pPhone, setP2pPhone] = React.useState('');
  const [p2pTargetUser, setP2pTargetUser] = React.useState<any>(null);
  const [p2pConfirmed, setP2pConfirmed] = React.useState(false);
  const [p2pAmount, setP2pAmount] = React.useState('');
  const [p2pError, setP2pError] = React.useState('');
  const [p2pSuccess, setP2pSuccess] = React.useState('');
  const [p2pSubmitting, setP2pSubmitting] = React.useState(false);

  // Auto-verify recipient phone number
  React.useEffect(() => {
    const trimmed = p2pPhone.trim();
    if (trimmed.length < 10) {
      setP2pTargetUser(null);
      setP2pConfirmed(false);
      return;
    }
    
    const normalizePhoneStr = (p: string) => p.replace(/\s+/g, '').replace(/^\+91/, '');
    const targetNorm = normalizePhoneStr(trimmed);
    const senderNorm = normalizePhoneStr(currentUser?.phone || '');
    
    if (targetNorm === senderNorm) {
      setP2pTargetUser(null);
      setP2pConfirmed(false);
      return;
    }
    
    // Scan allUsers
    const matched = (allUsers || []).find((u: any) => {
      const uNorm = normalizePhoneStr(u.phone || '');
      return uNorm === targetNorm;
    });
    
    if (matched) {
      setP2pTargetUser(matched);
    } else {
      setP2pTargetUser(null);
    }
  }, [p2pPhone, allUsers, currentUser?.phone]);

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
    if (tab && ['profile', 'bank', 'investments', 'withdrawals', 'deposits', 'history', 'download', 'tutorial', 'pin', 'service', 'questions'].includes(tab)) {
      setSubView(tab as any);
    }
  }, [location.search]);

  // Security Questions State
  const [q1Id, setQ1Id] = React.useState(currentUser?.securityQuestion1Id || 'dob');
  const [q1Answer, setQ1Answer] = React.useState(currentUser?.securityQuestion1Answer || '');
  const [q2Id, setQ2Id] = React.useState(currentUser?.securityQuestion2Id || 'friend');
  const [q2Answer, setQ2Answer] = React.useState(currentUser?.securityQuestion2Answer || '');
  const [questionsError, setQuestionsError] = React.useState('');
  const [questionsSuccess, setQuestionsSuccess] = React.useState('');
  const [questionsAuthPin, setQuestionsAuthPin] = React.useState('');

  React.useEffect(() => {
    if (subView === 'questions' && currentUser) {
      setQ1Id(currentUser.securityQuestion1Id || 'dob');
      setQ1Answer(currentUser.securityQuestion1Answer || '');
      setQ2Id(currentUser.securityQuestion2Id || 'friend');
      setQ2Answer(currentUser.securityQuestion2Answer || '');
      setQuestionsError('');
      setQuestionsSuccess('');
      setQuestionsAuthPin('');
    }
  }, [subView, currentUser]);

  const handleQuestionsUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuestionsError('');
    setQuestionsSuccess('');

    if (!q1Id || !q1Answer.trim() || !q2Id || !q2Answer.trim()) {
      setQuestionsError('Please select both questions and fill in your answers.');
      return;
    }

    if (q1Id === q2Id) {
      setQuestionsError('Please select two different security questions.');
      return;
    }

    const isBounded = !!(currentUser?.securityQuestion1Id && currentUser?.securityQuestion1Answer);
    if (isBounded) {
      if (!questionsAuthPin) {
        setQuestionsError('Please enter your 6-digit Withdrawal PIN to authorize changes.');
        return;
      }
      if (questionsAuthPin !== currentUser?.withdrawalPin) {
        setQuestionsError('Incorrect Withdrawal PIN. Access denied.');
        return;
      }
    }

    try {
      await updateUser(currentUser!.id, {
        securityQuestion1Id: q1Id,
        securityQuestion1Answer: q1Answer.trim(),
        securityQuestion2Id: q2Id,
        securityQuestion2Answer: q2Answer.trim()
      });
      setQuestionsSuccess(isBounded ? 'Security questions updated successfully!' : 'Security questions bound successfully!');
      setTimeout(() => {
        setSubView('main');
      }, 2000);
    } catch (err) {
      console.error(err);
      setQuestionsError('Failed to update security questions. Please try again.');
    }
  };

  // Proactive redirect if no PIN
  React.useEffect(() => {
    if (currentUser && !currentUser.isAdmin && !currentUser.withdrawalPin && subView !== 'pin') {
      setSubView('pin');
    }
  }, [currentUser?.withdrawalPin]);
  
  // PIN State
  const [pinMode, setPinMode] = React.useState<'set' | 'select' | 'change' | 'reset-questions' | 'reset-new'>('set');
  const [wPin, setWPin] = React.useState('');
  const [confirmWPin, setConfirmWPin] = React.useState('');
  const [oldWPin, setOldWPin] = React.useState('');
  const [pinError, setPinError] = React.useState('');
  const [pinSuccess, setPinSuccess] = React.useState('');
  const [activeField, setActiveField] = React.useState<'old' | 'pin' | 'confirm'>('pin');
  const [isSubmittingPin, setIsSubmittingPin] = React.useState(false);

  // Security questions answers for resetting PIN
  const [secretAnswer1, setSecretAnswer1] = React.useState('');
  const [secretAnswer2, setSecretAnswer2] = React.useState('');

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
      setPinMode(currentUser?.withdrawalPin ? 'select' : 'set');
      setWPin('');
      setConfirmWPin('');
      setOldWPin('');
      setPinError('');
      setSecretAnswer1('');
      setSecretAnswer2('');
      setActiveField(currentUser?.withdrawalPin ? 'old' : 'pin');
    }
    // Only clear success message when entering the tab, not when it updates
  }, [subView, currentUser?.withdrawalPin]);

  const handlePinAction = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSubmittingPin) return;

    setPinError('');
    setPinSuccess('');
    setIsSubmittingPin(true);

    try {
      if (pinMode === 'change') {
        if (oldWPin.length !== 6 || wPin.length !== 6 || confirmWPin.length !== 6) {
          const err = 'All PIN fields must be 6 digits';
          setPinError(err);
          alert(err);
          setIsSubmittingPin(false);
          return;
        }
        if (wPin !== confirmWPin) {
          const err = 'New PINs do not match';
          setPinError(err);
          alert(err);
          setIsSubmittingPin(false);
          return;
        }
        const res = await setWithdrawalPin(wPin, confirmWPin, oldWPin);
        if (res.success) {
          const msg = 'Security PIN successfully changed';
          setPinSuccess(msg);
          alert(msg);
          setOldWPin('');
          setWPin('');
          setConfirmWPin('');
          setSubView('main');
        } else {
          const err = res.error || 'Failed to change PIN';
          setPinError(err);
          alert(err);
        }
      } else {
        if (wPin.length !== 6 || confirmWPin.length !== 6) {
          const err = 'Both PIN fields must be 6 digits';
          setPinError(err);
          alert(err);
          setIsSubmittingPin(false);
          return;
        }
        if (wPin !== confirmWPin) {
          const err = 'PINs do not match';
          setPinError(err);
          alert(err);
          setIsSubmittingPin(false);
          return;
        }

        const isReset = pinMode === 'reset-new';
        const res = await setWithdrawalPin(wPin, confirmWPin, undefined, isReset);
        if (res.success) {
          const msg = isReset ? 'PIN successfully reset' : 'PIN successfully set';
          setPinSuccess(msg);
          alert(msg);
          setWPin('');
          setConfirmWPin('');
          setSubView('main');
        } else {
          const err = res.error || 'Failed to update PIN';
          setPinError(err);
          alert(err);
        }
      }
    } catch (err: any) {
      console.error(err);
      const errMsg = err?.message || 'An unexpected error occurred';
      setPinError(errMsg);
      alert(errMsg);
    } finally {
      setIsSubmittingPin(false);
    }
  };

  const handleKeypadPress = (val: string, target: 'old' | 'pin' | 'confirm') => {
    if (val === 'delete') {
      if (target === 'confirm') {
        if (confirmWPin.length === 0) {
          setActiveField('pin');
          setWPin(prev => prev.slice(0, -1));
        } else {
          setConfirmWPin(prev => prev.slice(0, -1));
        }
      } else if (target === 'pin') {
        if (wPin.length === 0 && pinMode === 'change') {
          setActiveField('old');
          setOldWPin(prev => prev.slice(0, -1));
        } else {
          setWPin(prev => prev.slice(0, -1));
        }
      } else if (target === 'old') {
        setOldWPin(prev => prev.slice(0, -1));
      }
      return;
    }

    if (target === 'old') {
      if (oldWPin.length < 6) {
        const newVal = oldWPin + val;
        setOldWPin(newVal);
        if (newVal.length === 6) {
          setActiveField('pin');
        }
      }
    } else if (target === 'pin') {
      if (wPin.length < 6) {
        const newVal = wPin + val;
        setWPin(newVal);
        if (newVal.length === 6) {
          setActiveField('confirm');
        }
      }
    } else if (target === 'confirm') {
      if (confirmWPin.length < 6) {
        setConfirmWPin(prev => prev + val);
      }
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
      className={`pb-32 ${subView === 'main' ? '' : 'space-y-10'}`}
    >
      {subView !== 'main' && subView !== 'service' && (
        <div className="flex items-center gap-6">
          {!['history', 'withdrawals', 'deposits'].includes(subView) && (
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
                {subView === 'profile' ? t('myProfile') :
                 subView === 'bank' ? t('bank') :
                 subView === 'investments' ? t('myPlan') :
                 subView === 'tutorial' ? t('howToUseApp') : 
                 subView === 'pin' ? t('setWithdrawalPin') : 
                 subView === 'questions' ? "Security Questions" : 
                 subView === 'transfer' ? "Fund Transfer" : t('customerService')}
              </h2>
              <p className="text-[11px] font-black uppercase tracking-[0.2em] text-slate-400 mt-2">
                Update your information or view records.
              </p>
            </div>
          )}
        </div>
      )}

      {currentUser && !currentUser.isAdmin && !currentUser.withdrawalPin && (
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
            className="-mx-6 lg:-mx-12 -mt-6 lg:-mt-12 bg-[#F6FBFF] min-h-screen pb-24"
          >
            {/* Ambient Background Banner */}
            <div className="relative h-48 w-full bg-gradient-to-b from-[#0C58C5] via-[#1070F7] to-[#F6FBFF] overflow-hidden">
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-blue-400/20 via-transparent to-transparent"></div>
              {/* Floating bubbly water droplets */}
              <div className="absolute -top-10 left-10 w-24 h-24 bg-white/10 rounded-full blur-xl animate-pulse"></div>
              <div className="absolute top-20 right-20 w-36 h-36 bg-blue-300/10 rounded-full blur-2xl animate-pulse delay-700"></div>
            </div>

            {/* Mine Profile Panel */}
            <div className="px-6 lg:px-12 -mt-32 relative z-10 space-y-6">
              
              {/* Profile Card Header */}
              <div className="bg-white rounded-[40px] shadow-[0_10px_35px_rgba(16,112,247,0.06)] p-6 border border-blue-50/50 mb-6">
                <div className="flex items-center gap-5">
                  {/* Brand Logo Square - matching user-uploaded Vivo-blue-app-icon design */}
                  <div className="bg-[#1070F7] rounded-[24px] p-5 shadow-[0_8px_20px_rgba(16,112,247,0.15)] flex flex-col items-center justify-center w-24 h-24 shrink-0">
                    <VivoLogo className="w-full h-full text-white" />
                  </div>

                  {/* Profile Specs */}
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-2xl font-serif font-black italic tracking-tighter text-slate-900">{currentUser.phone}</span>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-[11px] font-bold text-slate-400 bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-1 select-none font-mono">
                        ID: {currentUser.referralCode || currentUser.id.slice(0, 6)}
                      </span>
                      <button 
                        onClick={() => navigate('/vip')}
                        className="bg-[#E0F0FF] border border-[#BADCFF] text-[#1070F7] hover:bg-[#BADCFF]/30 active:scale-95 rounded-full px-3.5 py-0.5 flex items-center gap-1.5 shadow-sm cursor-pointer transition-all"
                      >
                        <Sparkles size={11} className="text-[#1070F7]" />
                        <span className="text-[10px] font-black uppercase tracking-widest italic font-sans leading-none">VIP {vip.level}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* VIP Status progression progress bar */}
                <div 
                  onClick={() => navigate('/vip')}
                  className="mt-6 pt-4 border-t border-slate-50 space-y-2 cursor-pointer hover:opacity-90 active:scale-[0.99] transition-all"
                >
                  <div className="flex items-center justify-between px-1 text-[10px] font-bold text-slate-400">
                    <span>VIP LEVEL PROGRESSION</span>
                    <span className="font-mono text-slate-500">Subordinates: {vip.subordinatesCount || 0} / {vip.nextLevelThreshold}</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, (((vip.subordinatesCount || 0) / (vip.nextLevelThreshold || 1)) * 100))}%` }}
                      className="h-full bg-gradient-to-r from-[#1070F7] to-[#3B82F6] rounded-full"
                    />
                  </div>
                </div>
              </div>

              {/* Three Horizontal Asset Box Cards with Stacked Water Bottle Visuals */}
              <div className="bg-white rounded-[40px] border border-blue-50/50 shadow-[0_8px_30px_rgba(16,112,247,0.04)] p-6 py-8">
                <div className="grid grid-cols-3 gap-3">
                                 {/* Card 1: Balance */}
                  <div className="flex flex-col items-center justify-center text-center space-y-3 min-w-0">
                    {/* Bottle Stacks Graphic */}
                    <div className="relative flex items-center justify-center bg-blue-50 w-14 h-14 rounded-full border border-blue-100/50">
                      <svg viewBox="0 0 100 100" className="w-8 h-8 text-[#1070F7] fill-current">
                        {/* Stacked bottle pyramid */}
                        <path d="M50 15c-3 0-5 2-5 5v15c0 1 1 2 2 2h6c1 0 2-1 2-2V20c0-3-2-5-5-5zM25 45c-3 0-5 2-5 5v25c0 1 1 2 2 2h6c1 0 2-1 2-2V50c0-3-2-5-5-5zm50 0c-3 0-5 2-5 5v25c0 1 1 2 2 2h6c1 0 2-1 2-2V50c0-3-2-5-5-5z" />
                        <path d="M15 85h70v5H15z" />
                      </svg>
                      {/* Count badge overlay */}
                      <span className="absolute -top-1 -right-1 w-5 h-5 bg-[#1070F7] border border-white text-white text-[8px] font-black rounded-full flex items-center justify-center">1</span>
                    </div>
                    <div className="space-y-1 w-full min-w-0 pb-1">
                      <span className="text-[11px] font-black tracking-widest uppercase text-blue-600 block line-clamp-1 leading-none">Balance</span>
                      <span className="text-[13px] sm:text-[15px] font-black text-[#1070F7] tracking-tight block truncate">
                        ₹{currentUser.balance.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Card 2: Promotion Income */}
                  <div className="flex flex-col items-center justify-center text-center space-y-3 border-x border-slate-100 min-w-0">
                    <div className="relative flex items-center justify-center bg-blue-50 w-14 h-14 rounded-full border border-blue-100/50">
                      <svg viewBox="0 0 100 100" className="w-8 h-8 text-[#1070F7] fill-current">
                        {/* More stacked pyramid */}
                        <path d="M30 20c-2 0-3 1-3 3v15c0 1 1 2 2 2h2v35c0 1 1 2 2 2h34c1 0 2-1 2-2V40h2c1 0 2-1 2-2V23c0-2-1-3-3-3H30z" className="opacity-40" />
                        <path d="M50 10c-3 0-5 2-5 5v15c0 1 2 2 2h6c1 0 2-1 2-2V15c0-3-2-5-5-5zM35 40c-3 0-5 2-5 5v25c0 1 2 2 2h6c1 0 2-1 2-2V45c0-3-2-5-5-5zm30 0c-3 0-5 2-5 5v25c0 1 2 2 2h6c1 0 2-1 2-2V45c0-3-2-5-5-5z" />
                      </svg>
                      <span className="absolute -top-1 -right-1 w-5 h-5 bg-[#1070F7] border border-white text-white text-[8px] font-black rounded-full flex items-center justify-center">2</span>
                    </div>
                    <div className="space-y-1 w-full min-w-0 pb-1">
                      <span className="text-[11px] font-black tracking-widest uppercase text-slate-400 block line-clamp-1 leading-none">Promotion</span>
                      <span className="text-[13px] sm:text-[15px] font-black text-slate-900 tracking-tight block truncate">
                        ₹{promotionIncome.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Card 3: Invest Income */}
                  <div className="flex flex-col items-center justify-center text-center space-y-3 min-w-0">
                    <div className="relative flex items-center justify-center bg-[#FFF8E7] w-14 h-14 rounded-full border border-amber-100/50">
                      <svg viewBox="0 0 100 100" className="w-8 h-8 text-[#FFB020] fill-current">
                        <circle cx="50" cy="50" r="30" />
                        <path d="M50 10c-22 0-40 18-40 40s18 40 40 40 40-18 40-40-18-40-40-40zm0 72c-17.6 0-32-14.4-32-32s14.4-32 32-32 32 14.4 32 32-14.4 32-32 32z" />
                      </svg>
                      <span className="absolute -top-1 -right-1 w-5 h-5 bg-[#FFB020] border border-white text-white text-[8px] font-black rounded-full flex items-center justify-center">3</span>
                    </div>
                    <div className="space-y-1 w-full min-w-0 pb-1">
                      <span className="text-[11px] font-black tracking-widest uppercase text-slate-400 block line-clamp-1 leading-none">Invest Inc</span>
                      <span className="text-[13px] sm:text-[15px] font-black text-amber-600 tracking-tight block truncate">
                        ₹{investIncome.toFixed(2)}
                      </span>
                    </div>
                  </div>

                </div>
              </div>

              {/* Action Buttons: Recharge & Withdraw (Grid columns layout matching screenshot) */}
              <div className="space-y-3">
                <h3 className="text-xs font-black uppercase text-slate-400 tracking-widest ml-1 select-none">Recharge and Withdraw</h3>
                <div className="grid grid-cols-2 gap-4">
                  {/* Recharge Button (Blue gradient with detailed overlay) */}
                  <div 
                    onClick={() => navigate('/deposit')}
                    className="bg-gradient-to-br from-[#065AE1] to-[#3B82F6] rounded-[32px] p-6 shadow-md text-white flex justify-between items-center relative overflow-hidden group hover:scale-[1.03] active:scale-95 transition-all cursor-pointer border border-[#0055D0]"
                  >
                    <div className="z-10 space-y-1.5 text-left">
                      <h4 className="text-xl font-black uppercase tracking-wider leading-none">Recharge</h4>
                      <p className="text-[8px] text-blue-105 font-semibold uppercase tracking-widest">Fund Account</p>
                    </div>
                    {/* Coin Wallet 3D overlay icon */}
                    <div className="z-10 bg-white/10 p-3 rounded-2xl">
                      <CreditCard size={22} className="text-white shrink-0" />
                    </div>
                    <div className="absolute -right-6 -bottom-6 w-16 h-16 bg-white/5 rounded-full scale-150 pointer-events-none group-hover:scale-175 transition-all"></div>
                  </div>

                  {/* Withdraw Button (Indigo gradient) */}
                  <div 
                    onClick={() => navigate('/wallet?tab=withdraw')}
                    className="bg-gradient-to-br from-[#6223E1] to-[#8B5CF6] rounded-[32px] p-6 shadow-md text-white flex justify-between items-center relative overflow-hidden group hover:scale-[1.03] active:scale-95 transition-all cursor-pointer border border-[#5213D0]"
                  >
                    <div className="z-10 space-y-1.5 text-left">
                      <h4 className="text-xl font-black uppercase tracking-wider leading-none">Withdraw</h4>
                      <p className="text-[8px] text-purple-105 font-semibold uppercase tracking-widest">Payout Cash</p>
                    </div>
                    <div className="z-10 bg-white/10 p-3 rounded-2xl">
                      <TrendingUp size={22} className="text-white shrink-0" />
                    </div>
                    <div className="absolute -right-6 -bottom-6 w-16 h-16 bg-white/5 rounded-full scale-150 pointer-events-none group-hover:scale-175 transition-all"></div>
                  </div>
                </div>
              </div>

              {/* Rounded Option List Menu Items (Styled beautifully with round circles icons) */}
              <div className="bg-white border border-blue-50/50 rounded-[40px] overflow-hidden shadow-[0_8px_30px_rgba(16,112,247,0.03)] pb-2">
                {[
                  { id: 'service', label: t('customerService') || 'Customer Support', icon: <MessageCircle size={20} className="text-white" />, desc: 'Inbox Support', bg: 'bg-[#1070F7]' },
                  { id: 'complaints', label: 'Raise Complaint', icon: <AlertCircle size={20} className="text-white" />, desc: 'Withdrawal, deposit, bonus & app claims', bg: 'bg-[#E11D48]' },
                  { id: 'profile', label: 'Personal', icon: <UserIcon size={20} className="text-white" />, desc: 'Personal info card', bg: 'bg-[#1070F7]' },
                  { id: 'bank', label: 'Bind Bank Card', icon: <CreditCard size={20} className="text-white" />, desc: 'Card linking settings', bg: 'bg-[#1070F7]' },
                  { id: 'history', label: 'Bill Details', icon: <PieChart size={20} className="text-white" />, desc: 'Historical transactions', bg: 'bg-[#1070F7]' },
                  { id: 'transfer', label: 'Fund Transfer', icon: <ArrowLeftRight size={20} className="text-white" />, desc: 'Person to person transfer', bg: 'bg-[#1070F7]' },
                  ...(!currentUser?.isAdmin ? [{ id: 'pin', label: currentUser?.withdrawalPin ? "Unlock PIN (Established)" : "Set Security PIN", icon: <Lock size={20} className="text-white" />, desc: 'Set Security PIN', bg: 'bg-[#1070F7]' }] : []),
                  { id: 'questions', label: (currentUser?.securityQuestion1Id && currentUser?.securityQuestion1Answer) ? "Security Bounded" : "Set Security Questions", icon: <ShieldCheck size={20} className="text-white" />, desc: 'Bound rescue validations', bg: 'bg-[#1070F7]' },
                  ...(currentUser?.isAdmin ? [{ id: 'admin_panel', label: "👑 Admin Panel", icon: <ShieldCheck size={20} className="text-white" />, desc: 'System tools', bg: 'bg-[#D97706]' }] : []),
                  { id: 'download', label: t('downloadApp') || 'Download App', icon: <Download size={20} className="text-white" />, desc: 'Android wrapper', bg: 'bg-[#1070F7]' }
                ].map((item, index) => (
                  <button 
                    key={item.id}
                    onClick={() => {
                      if (item.id === 'admin_panel') {
                        navigate('/admin');
                      } else {
                        setSubView(item.id as any);
                      }
                    }}
                    className={`w-full flex items-center justify-between p-6 hover:bg-slate-50 transition-all group ${index !== 0 ? 'border-t border-slate-50' : ''}`}
                  >
                    <div className="flex items-center gap-4 text-left">
                      {/* Round Background Circle Wrapper */}
                      <div className={`w-11 h-11 rounded-full ${item.bg} flex items-center justify-center shadow-sm shrink-0 group-hover:scale-105 transition-transform`}>
                        {item.icon}
                      </div>
                      <div className="space-y-0.5">
                        <span className="text-base font-bold text-slate-900 tracking-tight block">{item.label}</span>
                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block leading-none">{item.desc}</span>
                      </div>
                    </div>
                    <ChevronLeft size={18} className="text-slate-300 group-hover:text-[#1070F7] group-hover:translate-x-1.5 transition-all rotate-180" />
                  </button>
                ))}
              </div>

              {/* Security Tip (Inside the layout, above logout button) */}
              <div className="bg-blue-50/50 border border-blue-100 p-8 rounded-[40px] flex items-start gap-6 shadow-[0_8px_30px_rgba(16,112,247,0.02)] relative overflow-hidden backdrop-blur-md">
                <div className="w-14 h-14 bg-gradient-to-br from-[#1070F7] to-[#3B82F6] rounded-[20px] flex items-center justify-center text-white shrink-0 shadow-md shadow-blue-500/15 relative z-10">
                  <ShieldCheck size={28} />
                </div>
                <div className="space-y-2 relative z-10 text-left">
                  <h4 className="text-lg font-serif font-black text-[#1070F7] italic uppercase tracking-tighter">Security Tip</h4>
                  <p className="text-[11px] text-slate-600 leading-relaxed font-black uppercase tracking-[0.12em]">
                    Never share your password or security PIN. Our support team will never ask for your password. Always use a strong and unique password.
                  </p>
                </div>
                <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 rounded-full blur-2xl -mr-12 -mt-12"></div>
              </div>

              {/* Logout Option Below Security Tip */}
              <button 
                onClick={() => {
                  if (confirm('Are you sure you want to logout?')) {
                    logout();
                    navigate('/login');
                  }
                }}
                className="w-full bg-rose-50 border border-rose-100/50 hover:bg-rose-100 text-rose-600 rounded-[32px] p-6 shadow-sm flex items-center justify-between transition-all group cursor-pointer"
              >
                <div className="flex items-center gap-4 text-left">
                  <div className="w-11 h-11 rounded-full bg-rose-500 flex items-center justify-center shadow-sm shrink-0 group-hover:scale-105 transition-transform">
                    <LogOut size={20} className="text-white" />
                  </div>
                  <div className="space-y-0.5">
                    <span className="text-base font-bold text-rose-600 tracking-tight block">Logout</span>
                    <span className="text-[10px] text-rose-400 font-bold uppercase tracking-wider block leading-none">Exit from account</span>
                  </div>
                </div>
                <ChevronLeft size={18} className="text-rose-300 group-hover:text-rose-600 group-hover:translate-x-1.5 transition-all rotate-180" />
              </button>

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

            {/* Custom Premium Avatar Selection Grid */}
            <div className="bg-white border border-slate-100 p-10 rounded-[56px] space-y-8 shadow-sm">
              <div className="space-y-2">
                <p className="text-[10px] font-black uppercase tracking-[0.4em] text-vivo-blue opacity-40">Profile Customs</p>
                <h3 className="text-2xl font-serif italic font-black text-slate-900 uppercase tracking-tight">Select Member Avatar</h3>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">Choose a premium identity badge to display on your system dashboard.</p>
              </div>

              <div className="grid grid-cols-4 gap-4">
                {AVATAR_PRESETS.map((preset) => {
                  const isSelected = currentUser?.avatar === preset.id;
                  return (
                    <button
                      key={preset.id}
                      onClick={async () => {
                        try {
                          await updateUser(currentUser.id, { avatar: preset.id });
                        } catch (err) {
                          console.error("Failed to select avatar:", err);
                        }
                      }}
                      className={`relative aspect-square rounded-[24px] flex flex-col items-center justify-center transition-all duration-300 relative group cursor-pointer ${
                        isSelected 
                          ? 'ring-4 ring-vivo-blue scale-105 shadow-md' 
                          : 'bg-slate-50 border border-slate-100 hover:scale-105 hover:bg-white hover:shadow-sm'
                      }`}
                      title={preset.label}
                    >
                      <div className={`w-12 h-12 rounded-[16px] ${preset.bg} flex items-center justify-center text-2xl shadow-inner mb-1`}>
                        {preset.icon}
                      </div>
                      <span className="text-[8px] font-black uppercase tracking-tight text-slate-400 group-hover:text-slate-600 transition-colors">
                        {preset.label.split(' ')[0]}
                      </span>
                      {isSelected && (
                        <div className="absolute -top-1 -right-1 w-5 h-5 bg-vivo-blue text-white rounded-full flex items-center justify-center border-2 border-white shadow-sm">
                          <Check size={10} strokeWidth={4} />
                        </div>
                      )}
                    </button>
                  );
                })}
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
          <TransactionRecords onBack={() => setSubView('main')} initialTab="all" />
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

            {pinMode === 'select' ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 space-y-6 text-center overflow-y-auto">
                 <div className="w-24 h-24 bg-[#1070F7]/10 border border-[#1070F7]/20 rounded-full flex items-center justify-center text-[#1070F7] shadow-xl mb-4">
                    <Lock size={48} />
                 </div>
                 <div className="space-y-2">
                    <h3 className="text-2xl font-serif font-black italic text-white uppercase tracking-tighter">Security PIN Set</h3>
                    <p className="text-[10px] font-black uppercase text-slate-400 tracking-[0.2em] leading-relaxed max-w-xs">
                      Your withdrawal PIN has been established successfully.
                    </p>
                 </div>
                 
                 <div className="w-full space-y-3 pt-6">
                    <button 
                      onClick={() => {
                        setPinMode('change');
                        setOldWPin('');
                        setWPin('');
                        setConfirmWPin('');
                        setActiveField('old');
                      }}
                      className="w-full py-4.5 bg-gradient-to-r from-[#1070F7] to-[#0f64dc] hover:from-[#0f64dc] hover:to-[#0e5bc8] text-white rounded-[24px] font-black uppercase tracking-[0.25em] text-[11px] transition-all shadow-md active:scale-95"
                    >
                      Change Current PIN
                    </button>
                    
                    <button 
                      onClick={() => {
                        setPinMode('reset-questions');
                        setSecretAnswer1('');
                        setSecretAnswer2('');
                      }}
                      className="w-full py-4.5 bg-white/5 hover:bg-white/10 text-white rounded-[24px] font-black uppercase tracking-[0.18em] text-[10px] transition-all border border-white/10 active:scale-95"
                    >
                      Forgot PIN? Reset via Security
                    </button>
                    
                    <button 
                      onClick={() => setSubView('main')}
                      className="w-full py-4.5 bg-transparent hover:bg-white/5 text-slate-400 hover:text-white rounded-[24px] font-black uppercase tracking-[0.2em] text-[10px] transition-all active:scale-95"
                    >
                      Back to Settings
                    </button>
                 </div>
              </div>
            ) : pinMode === 'reset-questions' ? (
              <div className="flex-1 px-8 py-6 space-y-8 overflow-y-auto">
                <div className="space-y-2">
                  <h3 className="text-xl font-serif font-black italic text-white uppercase tracking-tighter">Answer Security Questions</h3>
                  <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider">
                    Please provide the answers set during registration to recover your PIN.
                  </p>
                </div>

                {pinError && (
                  <div className="p-4 bg-rose-500/10 text-rose-500 rounded-2xl text-[10px] font-black uppercase tracking-widest border border-rose-500/20 flex items-center gap-3 animate-scale-in">
                    <AlertCircle size={16} /> {pinError}
                  </div>
                )}

                {currentUser && (currentUser.securityQuestion1Id && currentUser.securityQuestion1Answer) ? (
                  <div className="space-y-6">
                    {/* Question 1 */}
                    <div className="space-y-2">
                      <label className="text-[9px] font-black text-white/50 uppercase tracking-[0.3em] ml-1">
                        Question 1: {SECURITY_QUESTIONS.find(q => q.id === currentUser.securityQuestion1Id)?.label || currentUser.securityQuestion1Id}
                      </label>
                      <input 
                        type="text"
                        value={secretAnswer1}
                        onChange={(e) => setSecretAnswer1(e.target.value)}
                        placeholder="Enter Answer 1"
                        className="w-full bg-white/5 border border-white/5 rounded-2xl py-4 px-5 text-white font-extrabold text-sm placeholder:text-white/20 focus:outline-none focus:border-[#1070F7] focus:bg-white/10 transition-all font-sans"
                      />
                    </div>

                    {/* Question 2 */}
                    <div className="space-y-2">
                      <label className="text-[9px] font-black text-white/50 uppercase tracking-[0.3em] ml-1">
                        Question 2: {SECURITY_QUESTIONS.find(q => q.id === currentUser.securityQuestion2Id)?.label || currentUser.securityQuestion2Id}
                      </label>
                      <input 
                        type="text"
                        value={secretAnswer2}
                        onChange={(e) => setSecretAnswer2(e.target.value)}
                        placeholder="Enter Answer 2"
                        className="w-full bg-white/5 border border-white/5 rounded-2xl py-4 px-5 text-white font-extrabold text-sm placeholder:text-white/20 focus:outline-none focus:border-[#1070F7] focus:bg-white/10 transition-all font-sans"
                      />
                    </div>

                    <div className="pt-4 space-y-2">
                      <button 
                        onClick={() => {
                          const ans1 = secretAnswer1.trim().toLowerCase();
                          const ans2 = secretAnswer2.trim().toLowerCase();
                          const correctAns1 = (currentUser?.securityQuestion1Answer || '').trim().toLowerCase();
                          const correctAns2 = (currentUser?.securityQuestion2Answer || '').trim().toLowerCase();
                          
                          if (ans1 === correctAns1 && ans2 === correctAns2) {
                            setPinMode('reset-new');
                            setPinError('');
                            setWPin('');
                            setConfirmWPin('');
                            setActiveField('pin');
                          } else {
                            setPinError('Incorrect security question answers');
                          }
                        }}
                        disabled={!secretAnswer1.trim() || !secretAnswer2.trim()}
                        className="w-full py-5 bg-[#1070F7] hover:bg-[#0f64dc] disabled:opacity-50 disabled:cursor-not-allowed text-white font-black rounded-3xl uppercase tracking-[0.25em] text-[11px] transition-all active:scale-95"
                      >
                        Verify Answers & Proceed
                      </button>

                      <button 
                        onClick={() => {
                          setPinMode('select');
                          setPinError('');
                        }}
                        className="w-full py-4 text-slate-500 hover:text-white text-[10px] font-black uppercase tracking-[0.2em] transition-all"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6 text-center pt-8">
                    <div className="p-6 bg-amber-500/10 text-amber-500 border border-amber-500/20 rounded-3xl text-xs font-semibold leading-relaxed">
                      You have not set up any security questions on this account yet. Please use Change PIN option instead or contact support.
                    </div>
                    <button 
                      onClick={() => setPinMode('select')}
                      className="px-8 py-4 bg-white/5 hover:bg-white/10 text-white rounded-full text-[10px] font-black uppercase tracking-wider transition-all border border-white/10"
                    >
                      Back
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="flex-1 px-8 py-6 space-y-10 overflow-y-auto pb-64">
                  {pinError && (
                    <div className="p-4 bg-rose-500/10 text-rose-500 rounded-2xl text-[10px] font-black uppercase tracking-widest border border-rose-500/20 flex items-center gap-3 animate-scale-in">
                      <AlertCircle size={16} /> {pinError}
                    </div>
                  )}
                  {pinSuccess && (
                    <div className="p-4 bg-emerald-500/10 text-emerald-500 rounded-2xl text-[10px] font-black uppercase tracking-widest border border-emerald-500/20 flex items-center gap-3 animate-scale-in">
                      <Check size={16} /> {pinSuccess}
                    </div>
                  )}

                  {/* Old PIN Input (for change mode only) */}
                  {pinMode === 'change' && (
                    <div 
                      className={`space-y-4 transition-all ${activeField === 'old' ? 'opacity-100 scale-100' : 'opacity-40 blur-[1px]'}`}
                      onClick={() => setActiveField('old')}
                    >
                      <label className="text-[11px] font-black text-white/50 uppercase tracking-[0.3em] ml-1">Enter Old PIN</label>
                      <div className="grid grid-cols-6 gap-3">
                        {[...Array(6)].map((_, i) => (
                          <div 
                            key={`old-${i}`}
                            className={`aspect-square bg-white/5 rounded-2xl flex items-center justify-center border-2 transition-all ${
                              activeField === 'old' && oldWPin.length === i ? 'border-[#1070F7] bg-white/10' : 'border-white/5'
                            }`}
                          >
                            {oldWPin.length > i && <div className="w-3 h-3 bg-white rounded-full shadow-[0_0_10px_white]" />}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Set PIN Section */}
                  <div 
                    className={`space-y-4 transition-all ${activeField === 'pin' ? 'opacity-100 scale-100' : 'opacity-40 blur-[1px]'}`}
                    onClick={() => setActiveField('pin')}
                  >
                    <label className="text-[11px] font-black text-white/50 uppercase tracking-[0.3em] ml-1">
                      {pinMode === 'change' ? 'New Security PIN' : pinMode === 'reset-new' ? 'Reset New PIN' : 'Set Security PIN'}
                    </label>
                    <div className="grid grid-cols-6 gap-3">
                      {[...Array(6)].map((_, i) => (
                        <div 
                          key={`set-${i}`}
                          className={`aspect-square bg-white/5 rounded-2xl flex items-center justify-center border-2 transition-all ${
                            activeField === 'pin' && wPin.length === i ? 'border-[#1070F7] bg-white/10' : 'border-white/5'
                          }`}
                        >
                          {wPin.length > i && <div className="w-3 h-3 bg-white rounded-full shadow-[0_0_10px_white]" />}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Confirm PIN Section */}
                  <div 
                    className={`space-y-4 transition-all ${activeField === 'confirm' ? 'opacity-100 scale-100' : 'opacity-40 blur-[1px]'}`}
                    onClick={() => setActiveField('confirm')}
                  >
                    <label className="text-[11px] font-black text-white/50 uppercase tracking-[0.3em] ml-1">Confirm PIN</label>
                    <div className="grid grid-cols-6 gap-3">
                      {[...Array(6)].map((_, i) => (
                        <div 
                          key={`confirm-${i}`}
                          className={`aspect-square bg-white/5 rounded-2xl flex items-center justify-center border-2 transition-all ${
                            activeField === 'confirm' && confirmWPin.length === i ? 'border-[#1070F7] bg-white/10' : 'border-white/5'
                          }`}
                        >
                          {confirmWPin.length > i && <div className="w-3 h-3 bg-white rounded-full shadow-[0_0_10px_white]" />}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Action Row */}
                  <div className="flex gap-4 pt-4">
                    {currentUser?.withdrawalPin && (
                      <button 
                        onClick={() => {
                          setPinMode('select');
                          setPinError('');
                        }}
                        className="flex-1 py-5 rounded-3xl font-black text-white/60 bg-white/5 hover:bg-white/10 text-xs uppercase tracking-[0.2em] transition-all border border-white/5 active:scale-95"
                      >
                        Cancel
                      </button>
                    )}
                    <button 
                      onClick={() => handlePinAction()}
                      disabled={
                        isSubmittingPin ||
                        (pinMode === 'change' && (oldWPin.length !== 6 || wPin.length !== 6 || confirmWPin.length !== 6)) ||
                        (pinMode !== 'change' && (wPin.length !== 6 || confirmWPin.length !== 6))
                      }
                      className={`flex-[2] py-5 rounded-3xl font-black text-white text-sm tracking-[0.25em] transition-all shadow-2xl active:scale-95 ${
                        !isSubmittingPin && ((pinMode === 'change' && oldWPin.length === 6 && wPin.length === 6 && confirmWPin.length === 6) ||
                        (pinMode !== 'change' && wPin.length === 6 && confirmWPin.length === 6))
                          ? 'bg-[#1070F7] opacity-100 shadow-[0_10px_25px_rgba(16,112,247,0.3)]' 
                          : 'bg-white/10 cursor-not-allowed opacity-30'
                      }`}
                    >
                      {isSubmittingPin ? 'Submitting...' : 'Submit'}
                    </button>
                  </div>
                </div>

                {/* Keypad */}
                <div className="bg-[#151515] p-5 flex flex-col gap-3 border-t border-white/5 pb-8 safe-area-bottom">
                  <div className="grid grid-cols-3 gap-3">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
                      <button 
                        key={num}
                        onClick={() => handleKeypadPress(num.toString(), activeField)}
                        className="bg-white/90 backdrop-blur-sm py-4 rounded-2xl text-2xl font-black text-black shadow-md active:bg-white/70 transition-all active:scale-95 font-sans"
                      >
                        {num}
                      </button>
                    ))}
                    <button 
                      onClick={() => {
                        if (activeField === 'old') setOldWPin('');
                        else if (activeField === 'pin') setWPin('');
                        else setConfirmWPin('');
                      }}
                      className="bg-white/10 hover:bg-white/15 backdrop-blur-sm py-4 rounded-2xl text-xs font-black text-white shadow-sm transition-all active:scale-95 uppercase tracking-widest"
                    >
                      Clear
                    </button>
                    <button 
                      onClick={() => handleKeypadPress('0', activeField)}
                      className="bg-white/90 backdrop-blur-sm py-4 rounded-2xl text-2xl font-black text-black shadow-md active:bg-white/70 transition-all active:scale-95 font-sans"
                    >
                      0
                    </button>
                    <button 
                      onClick={() => handleKeypadPress('delete', activeField)}
                      className="bg-white/90 backdrop-blur-sm py-4 rounded-2xl flex items-center justify-center shadow-md active:bg-white/70 transition-all active:scale-95 font-sans"
                    >
                      <Delete size={28} className="text-black" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        )}

        {subView === 'questions' && currentUser && (
          <motion.div 
            key="questions"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="max-w-md bg-white border border-slate-100 p-10 rounded-[56px] space-y-10 shadow-sm"
          >
            <form onSubmit={handleQuestionsUpdate} className="space-y-6">
              <div className="text-center space-y-2 mb-4">
                <div className="relative w-16 h-16 bg-vivo-gradient rounded-full flex items-center justify-center mx-auto mb-4 text-white shadow-lg shadow-blue-500/20">
                  <ShieldCheck size={28} />
                  {!!(currentUser?.securityQuestion1Id && currentUser?.securityQuestion1Answer) && (
                    <div className="absolute -top-1 -right-1 w-5 h-5 bg-emerald-500 text-white rounded-full flex items-center justify-center border-2 border-white shadow-sm">
                      <Check size={10} strokeWidth={4} />
                    </div>
                  )}
                </div>
                <h3 className="text-2xl font-serif italic font-black text-slate-900 uppercase tracking-tighter col-span-full">
                  {!!(currentUser?.securityQuestion1Id && currentUser?.securityQuestion1Answer) ? "Setup Bound" : "Bind Questions"}
                </h3>
                <p className="text-[9px] font-black uppercase tracking-[0.3em] text-slate-400 italic">
                  {!!(currentUser?.securityQuestion1Id && currentUser?.securityQuestion1Answer) 
                    ? "Your security questions are fully bound and active." 
                    : "Add security questions to secure your account recovery."}
                </p>
              </div>

              {questionsError && (
                <div className="p-4 bg-rose-50 text-rose-500 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] border border-rose-100 italic leading-relaxed">
                  {questionsError}
                </div>
              )}
              {questionsSuccess && (
                <div className="p-4 bg-emerald-50 text-emerald-600 rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] border border-emerald-100 italic leading-relaxed">
                  {questionsSuccess}
                </div>
              )}

              <div className="space-y-6">
                {/* Question 1 */}
                <div className="space-y-3">
                  <label className="text-[9px] font-black uppercase text-vivo-blue opacity-40 ml-4 tracking-[0.4em]">Security Question 1</label>
                  <div className="bg-slate-50 rounded-[28px] border border-slate-100 p-4 transition-all focus-within:ring-2 focus-within:ring-[#1070F7]/10 focus-within:border-[#1070F7]">
                    <select 
                      value={q1Id}
                      onChange={(e) => {
                        setQ1Id(e.target.value);
                        if (e.target.value === q2Id) {
                          const nextAvailable = SECURITY_QUESTIONS.find(q => q.id !== e.target.value)?.id || '';
                          setQ2Id(nextAvailable);
                        }
                      }}
                      className="w-full bg-transparent border-none outline-none text-slate-800 font-extrabold text-xs mb-1 py-1 focus:ring-0"
                    >
                      {SECURITY_QUESTIONS.map(q => (
                        <option key={q.id} value={q.id} disabled={q.id === q2Id}>{q.label}</option>
                      ))}
                    </select>
                    <input 
                      type="text"
                      required
                      value={q1Answer}
                      onChange={(e) => setQ1Answer(e.target.value)}
                      placeholder="ENTER ANSWER FOR QUESTION 1"
                      className="w-full bg-transparent border-none outline-none text-slate-800 font-black placeholder:text-slate-300 text-xs px-1 focus:ring-0 h-10 border-t border-slate-100 mt-2 pt-2"
                    />
                  </div>
                </div>

                {/* Question 2 */}
                <div className="space-y-3">
                  <label className="text-[9px] font-black uppercase text-vivo-blue opacity-40 ml-4 tracking-[0.4em]">Security Question 2</label>
                  <div className="bg-slate-50 rounded-[28px] border border-slate-100 p-4 transition-all focus-within:ring-2 focus-within:ring-[#1070F7]/10 focus-within:border-[#1070F7]">
                    <select 
                      value={q2Id}
                      onChange={(e) => {
                        setQ2Id(e.target.value);
                      }}
                      className="w-full bg-transparent border-none outline-none text-slate-800 font-extrabold text-xs mb-1 py-1 focus:ring-0"
                    >
                      {SECURITY_QUESTIONS.map(q => (
                        <option key={q.id} value={q.id} disabled={q.id === q1Id}>{q.label}</option>
                      ))}
                    </select>
                    <input 
                      type="text"
                      required
                      value={q2Answer}
                      onChange={(e) => setQ2Answer(e.target.value)}
                      placeholder="ENTER ANSWER FOR QUESTION 2"
                      className="w-full bg-transparent border-none outline-none text-slate-800 font-black placeholder:text-slate-300 text-xs px-1 focus:ring-0 h-10 border-t border-slate-100 mt-2 pt-2"
                    />
                  </div>
                </div>

                {/* Authorized Withdrawal PIN (Only seen if already bounded) */}
                {!!(currentUser?.securityQuestion1Id && currentUser?.securityQuestion1Answer) && (
                  <div className="space-y-3 p-5 rounded-[28px] bg-amber-50/50 border border-amber-100/40">
                    <label className="text-[9px] font-black uppercase text-amber-600 block pl-1 tracking-wider">Confirm Withdrawal PIN</label>
                    <p className="text-[10px] text-slate-500 leading-normal mb-2">Please enter your 6-digit withdrawal PIN to authorize modifying your bounding questions.</p>
                    <input 
                      type="password"
                      maxLength={6}
                      required
                      value={questionsAuthPin}
                      onChange={(e) => setQuestionsAuthPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="6-DIGIT SECURITY PIN"
                      className="w-full bg-white rounded-2xl border border-amber-200/60 p-4 text-center font-mono font-bold tracking-widest text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20 text-sm"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="w-full bg-vivo-gradient text-white py-6 rounded-[32px] font-black uppercase tracking-[0.4em] text-[10px] hover:scale-[1.02] active:scale-95 transition-all shadow-md shadow-blue-500/10 mt-6"
              >
                {!!(currentUser?.securityQuestion1Id && currentUser?.securityQuestion1Answer) ? "Update Question Bounding" : "Bind Questions"}
              </button>
            </form>
          </motion.div>
        )}

        {subView === 'transfer' && currentUser && (
          <motion.div 
            key="transfer"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="max-w-md bg-white border border-slate-100 p-8 sm:p-10 rounded-[56px] space-y-8 shadow-sm"
          >
            <div className="space-y-6">
              <div className="text-center space-y-2 mb-4">
                <div className="relative w-16 h-16 bg-vivo-gradient rounded-full flex items-center justify-center mx-auto mb-4 text-white shadow-lg shadow-blue-500/20">
                  <ArrowLeftRight size={28} />
                </div>
                <h3 className="text-2xl font-serif italic font-black text-slate-900 uppercase tracking-tighter col-span-full">
                  Wallet Fund Transfer
                </h3>
                <p className="text-[9px] font-black uppercase tracking-[0.3em] text-slate-400 italic">
                  Person-to-person instant wallet balance transfer
                </p>
              </div>

              {p2pError && (
                <div className="p-4 bg-rose-50 text-rose-500 rounded-2xl text-[10px] font-black uppercase tracking-[0.15em] border border-rose-100 italic leading-relaxed">
                  ⚠️ {p2pError}
                </div>
              )}

              {p2pSuccess && (
                <div className="p-4 bg-emerald-50 text-emerald-600 rounded-2xl text-[10px] font-black uppercase tracking-[0.15em] border border-emerald-100 italic leading-relaxed">
                  🎉 {p2pSuccess}
                </div>
              )}

              {/* Wallet Information Area */}
              <div className="bg-slate-50 border border-slate-100 rounded-[32px] p-6 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Your Balance:</span>
                  <span className="text-sm font-black text-slate-800">₹{(currentUser?.balance || 0).toLocaleString()}</span>
                </div>
                <div className="text-[8px] font-bold text-slate-400 uppercase tracking-widest text-right leading-none">
                  Min limit: ₹150 | Max limit: ₹5000 | Tax: 10%
                </div>
              </div>

              {/* Step 1: Destination Registered Mobile Number */}
              <div className="space-y-3">
                <label className="text-[9px] font-black uppercase text-vivo-blue opacity-40 ml-4 tracking-[0.4em]">Recipient Mobile Number</label>
                <div className="bg-slate-50 rounded-[28px] border border-slate-100 p-4 transition-all focus-within:ring-2 focus-within:ring-[#1070F7]/10 focus-within:border-[#1070F7] flex items-center">
                  <input 
                    type="tel"
                    value={p2pPhone}
                    onChange={(e) => {
                      setP2pPhone(e.target.value.replace(/\s+/g, ''));
                      setP2pError('');
                    }}
                    disabled={p2pConfirmed}
                    placeholder="ENTER REGISTERED MOBILE NUMBER"
                    className="w-full bg-transparent border-none outline-none text-slate-800 font-black placeholder:text-slate-300 text-xs px-1 focus:ring-0 h-10 uppercase"
                  />
                  {p2pTargetUser && (
                    <span className="text-[8px] font-black text-emerald-500 bg-emerald-50 px-2.5 py-1 rounded-full uppercase shrink-0 border border-emerald-100 select-none animate-bounce">
                      Verified
                    </span>
                  )}
                </div>
              </div>

              {/* Step 2: Show Verified Referral Code */}
              {p2pTargetUser && (
                <div className="p-6 rounded-[28px] bg-slate-50 border border-slate-100/50 space-y-4 animate-fade-in">
                  <div>
                    <span className="text-[9px] font-black uppercase text-slate-400 tracking-wider block mb-1">Target User Referral Code</span>
                    <span className="text-xl font-mono font-black text-indigo-600 block pl-1">
                      {p2pTargetUser.referralCode || 'N/A'}
                    </span>
                  </div>

                  {!p2pConfirmed ? (
                    <button
                      type="button"
                      onClick={() => setP2pConfirmed(true)}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-4 rounded-2xl font-black uppercase tracking-[0.2em] text-[10px] active:scale-95 transition-all shadow-md shadow-indigo-500/10"
                    >
                      Confirm Referral Code
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 text-[10px] font-black uppercase text-emerald-500 bg-emerald-50 p-3 rounded-2xl border border-emerald-100">
                      <Check size={16} /> Bounded & Confirmed Referral
                    </div>
                  )}
                </div>
              )}

              {/* Step 3: Enter Amount Option */}
              {p2pConfirmed && p2pTargetUser && (
                <div className="space-y-6 animate-fade-in border-t border-slate-100 pt-6">
                  <div className="space-y-3">
                    <label className="text-[9px] font-black uppercase text-vivo-blue opacity-40 ml-4 tracking-[0.4em]">Transfer Amount (INR)</label>
                    <div className="bg-slate-50 rounded-[28px] border border-slate-100 p-4 transition-all focus-within:ring-2 focus-within:ring-[#1070F7]/10 focus-within:border-[#1070F7]">
                      <input 
                        type="number"
                        min="150"
                        max="5000"
                        value={p2pAmount}
                        onChange={(e) => {
                          setP2pAmount(e.target.value);
                          setP2pError('');
                        }}
                        placeholder="MIN ₹150 - MAX ₹5000"
                        className="w-full bg-transparent border-none outline-none text-slate-800 font-black placeholder:text-slate-300 text-xs px-1 focus:ring-0 h-10"
                      />
                    </div>
                  </div>

                  {/* Calculations Display */}
                  {parseFloat(p2pAmount) > 0 && (
                    <div className="bg-amber-50/50 border border-amber-100/40 rounded-2xl p-5 space-y-2 text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                      <div className="flex justify-between">
                        <span>Base Amount:</span>
                        <span>₹{parseFloat(p2pAmount).toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-amber-600">
                        <span>Platform Tax (10%):</span>
                        <span>₹{(parseFloat(p2pAmount) * 0.1).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-slate-800 font-extrabold border-t border-slate-200/50 pt-2 text-xs">
                        <span>Total Deduction:</span>
                        <span>₹{(parseFloat(p2pAmount) * 1.1).toFixed(2)}</span>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={p2pSubmitting}
                    onClick={async () => {
                      setP2pError('');
                      setP2pSuccess('');
                      const amt = parseFloat(p2pAmount);
                      if (isNaN(amt) || amt < 150 || amt > 5000) {
                        setP2pError('Enter an amount between ₹150 and ₹5000.');
                        return;
                      }
                      
                      const totalDeduct = amt * 1.1;
                      if ((currentUser?.balance || 0) < totalDeduct) {
                        setP2pError(`Insufficient balance. You need ₹${totalDeduct.toFixed(2)} in your wallet to cover base value and 10% tax.`);
                        return;
                      }

                      setP2pSubmitting(true);
                      const result = await transferUserFunds(p2pPhone, amt);
                      setP2pSubmitting(false);

                      if (result.success) {
                        setP2pSuccess(`Successfully transferred ₹${amt.toLocaleString()} to ${p2pPhone}!`);
                        // Reset forms
                        setP2pPhone('');
                        setP2pTargetUser(null);
                        setP2pConfirmed(false);
                        setP2pAmount('');
                        
                        setTimeout(() => {
                          setP2pSuccess('');
                        }, 5000);
                      } else {
                        setP2pError(result.error || 'Failed to complete transaction.');
                      }
                    }}
                    className="w-full bg-vivo-gradient text-white py-6 rounded-[32px] font-black uppercase tracking-[0.4em] text-[10px] hover:scale-[1.02] active:scale-95 transition-all shadow-md shadow-blue-500/10"
                  >
                    {p2pSubmitting ? 'Processing Transaction...' : 'Transfer Balance Now'}
                  </button>
                </div>
              )}
            </div>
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
                  <p className="text-3xl font-black text-gray-900">₹{(investments || []).reduce((acc, inv) => acc + ((inv.incomeCredits?.length || 0) * (marketAssets.find(a => a.symbol === inv.symbol)?.dailyIncome || 0) * (inv.shares || 1)), 0).toFixed(2)}</p>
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
                  investments.map((inv, idx) => {
                    const asset = marketAssets.find(a => a.symbol === inv.symbol);
                    const dailyIncome = (asset?.dailyIncome || 0) * (inv.shares || 1);
                    const incomeCredited = (inv.incomeCredits?.length || 0) * dailyIncome;
                    const remainingIncome = ((asset?.validityDays || 0) - (inv.incomeCredits?.length || 0)) * dailyIncome;
                    const progress = Math.min(100, ((inv.incomeCredits?.length || 0) / (asset?.validityDays || 1)) * 100);
                    const lastCredit = inv.incomeCredits?.length ? new Date(inv.incomeCredits[inv.incomeCredits.length - 1]).toLocaleString() : 'N/A';

                    return (
                      <div key={`${inv.symbol}-${idx}`} className="bg-white rounded-[40px] p-8 shadow-sm border border-gray-100 space-y-8">
                        <div className="flex justify-between items-start">
                          <h4 className="text-xl font-bold text-gray-900">Product - {asset?.name || inv.symbol}</h4>
                        </div>
                        <div className="grid grid-cols-2 gap-y-8 border-t border-gray-100 pt-8">
                          <div className="space-y-1">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">DATE OF PURCHASE</p>
                            <p className="text-xs font-black text-gray-900">{new Date(inv.startDate || inv.date || new Date().toISOString()).toLocaleString([], { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}</p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">INVESTED AMOUNT</p>
                            <p className="text-xs font-black text-gray-900">₹{inv.averagePrice.toFixed(2)}</p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">QUANTITY OWNED</p>
                            <p className="text-xs font-black text-emerald-600">{inv.shares || 1} Unit(s)</p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">DAILY INCOME</p>
                            <p className="text-xs font-black text-gray-900">₹{dailyIncome.toFixed(2)} <span className="text-[10px] text-gray-400 font-normal">(₹{(asset?.dailyIncome || 0).toFixed(2)}/unit)</span></p>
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
              <div className="w-24 h-24 bg-gold-gradient rounded-[32px] flex items-center justify-center shadow-gold transform -rotate-3 transition-transform hover:rotate-0 p-5">
                <VivoLogo className="h-full w-full text-black" />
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
                  const downloadUrl = (appSettings?.appDownloadUrl || "/Vivo_Elite_Official.apk").trim();
                  if (!downloadUrl) {
                    alert('Official Notice:\nThe direct app download link has not been configured yet inside the Admin Panel. Please ask the system administrator to log into the Admin panel, go to "Settings", and configure the "App Download Link (APK URL)" with your direct hosted APK link.');
                    return;
                  }

                  // Instruct the user clearly so they know it is starting in Google Chrome
                  alert('Starting secure download in Google Chrome...\nPlease permit any browser security prompts on your device to successfully complete the download and install the official Vivo app.');

                  const link = document.createElement('a');
                  link.href = downloadUrl;
                  link.target = '_blank';
                  link.rel = 'noopener noreferrer';
                  
                  // Suggest file name for the downloaded file
                  const filename = downloadUrl.substring(downloadUrl.lastIndexOf('/') + 1) || 'Vivo_Elite_Official.apk';
                  if (filename.toLowerCase().endsWith('.apk')) {
                    link.setAttribute('download', filename);
                  } else {
                    link.setAttribute('download', 'Vivo_Elite_Official.apk');
                  }
                  
                  document.body.appendChild(link);
                  link.click();
                  document.body.removeChild(link);

                  safeLocalStorage.setItem('trigger_app_splash', 'true');
                }}
                className="w-full bg-gold-gradient text-black py-8 rounded-[32px] font-black text-xs tracking-[0.4em] uppercase flex items-center justify-center gap-4 shadow-gold active:scale-95 transition-all text-center"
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

            <div className="bg-white border border-slate-100 p-10 rounded-[48px] text-center space-y-6 shadow-[0_8px_30px_rgba(16,112,247,0.03)]">
              <p className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-400">Need Help?</p>
              <button 
                onClick={() => setSubView('service')}
                className="w-full py-6 bg-gradient-to-r from-[#1070F7] to-[#3B82F6] text-white rounded-[28px] font-black uppercase tracking-[0.4em] text-xs shadow-lg shadow-blue-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
              >
                Contact 24/7 Support
              </button>
            </div>
          </motion.div>
        )}



        {subView === 'service' && (
          <motion.div 
            key="service"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="w-full max-w-md mx-auto bg-white rounded-[24px] overflow-hidden shadow-md border border-slate-100/80 flex flex-col min-h-[580px] -mt-4 text-left font-sans"
          >
            {/* Custom Header matching the screenshot exactly */}
            <div className="flex items-center gap-4 px-4 py-4.5 bg-white border-b border-gray-100">
              <button 
                onClick={() => setSubView('main')}
                className="p-1.5 hover:bg-slate-50 active:scale-95 rounded-full transition-all text-gray-800"
              >
                <ArrowLeft size={22} strokeWidth={2.5} />
              </button>
              <h2 className="text-[17px] font-bold text-gray-900 tracking-tight">
                Customer Service
              </h2>
            </div>

            {/* Content Area with light background */}
            <div className="flex-1 bg-[#F8F9FB] px-4.5 py-6 space-y-6">
              {/* Chat Bubble Area */}
              <div className="flex items-start gap-3">
                {/* Custom Avatar with Headset & yellow online status dot */}
                <div className="relative flex-shrink-0">
                  <div className="w-12 h-12 rounded-full bg-slate-50 border border-slate-100 flex items-center justify-center shadow-sm">
                    {/* Beautiful smile person with headset representation */}
                    <svg viewBox="0 0 48 48" className="w-9.5 h-9.5 text-[#008cd3] fill-current">
                      <circle cx="24" cy="24" r="17" className="text-[#EEF4FE] fill-current" />
                      {/* Eyes */}
                      <circle cx="19" cy="22" r="1.8" className="text-slate-700 fill-current" />
                      <circle cx="29" cy="22" r="1.8" className="text-slate-700 fill-current" />
                      {/* Smile */}
                      <path d="M 21 27.5 Q 24 30 27 27.5" stroke="#1E293B" strokeWidth="1.8" strokeLinecap="round" fill="none" />
                      {/* Headset band */}
                      <path d="M 14 24 A 10 10 0 0 1 34 24" stroke="#008cd3" strokeWidth="3" fill="none" strokeLinecap="round" />
                      {/* Earpieces */}
                      <rect x="11.5" y="21" width="3" height="5.5" rx="1.2" className="text-[#008cd3] fill-current" />
                      <rect x="33.5" y="21" width="3" height="5.5" rx="1.2" className="text-[#008cd3] fill-current" />
                      {/* Microphone boom */}
                      <path d="M 13.5 25 Q 15.5 31.5 19.5 30.5" stroke="#008cd3" strokeWidth="1.8" fill="none" />
                      <circle cx="19.5" cy="30.5" r="1.2" className="text-slate-800 fill-current" />
                    </svg>
                  </div>
                  {/* Yellow Online Status Indicator Dot */}
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-[#FBBC05] border-2 border-white rounded-full"></span>
                </div>

                {/* Bubble Container */}
                <div className="space-y-1 max-w-[80%] text-left">
                  <span className="text-[11px] font-medium text-slate-400 block tracking-wide lowercase ml-1">
                    customer service
                  </span>
                  <div className="bg-[#EEF4FE] text-[#1E293B] px-5 py-3.5 rounded-[22px] rounded-tl-none shadow-sm text-[13.5px] font-normal leading-relaxed">
                    <p>Hi, I am exclusive customer service</p>
                    <p>Glad to serve you</p>
                  </div>
                </div>
              </div>

              {/* Service Actions (Three custom cards) */}
              <div className="space-y-4 pt-4">
                {/* Card 1: WhatsApp */}
                <a 
                  href={appSettings?.supportWhatsapp ?? "https://wa.me/+918050802275"}
                  target="_blank"
                  rel="noreferrer"
                  className="block bg-white border border-slate-100/70 rounded-2xl p-4.5 shadow-[0_2px_10px_rgba(0,0,0,0.01)] hover:bg-slate-50/50 active:scale-[0.99] transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      {/* Double Ring with WhatsApp Icon */}
                      <div className="w-12 h-12 rounded-full border border-slate-100 flex items-center justify-center bg-white">
                        <div className="w-10 h-10 rounded-full border border-slate-200/50 flex items-center justify-center bg-[#FDFDFD]">
                          {/* WhatsApp Green Speech Icon */}
                          <div className="w-8 h-8 rounded-full bg-[#25D366] flex items-center justify-center text-white">
                            <svg viewBox="0 0 24 24" className="w-4.5 h-4.5 fill-current">
                              <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.438 2.5 1.177 3.464L6.696 18l2.695-.707c.928.508 1.99.799 3.118.8 3.18 0 5.766-2.587 5.767-5.768.001-3.18-2.585-5.766-5.766-5.766zm0 10.373c-2.54 0-4.607-2.066-4.607-4.607 0-1.055.35-2.023.943-2.8l-.558-2.086 2.143.56c.72-.439 1.56-.693 2.459-.693 2.54 0 4.606 2.066 4.606 4.607 0 2.54-2.066 4.606-4.607 4.606z" />
                            </svg>
                          </div>
                        </div>
                      </div>
                      <div>
                        <h4 className="text-[15px] font-bold text-gray-900 tracking-tight">WhatsApp</h4>
                        <p className="text-[11px] text-slate-400 font-medium">Problem handling</p>
                      </div>
                    </div>
                  </div>
                </a>

                {/* Card 2: Telegram */}
                <a 
                  href={appSettings?.supportTelegram ?? "https://t.me/Radika_Raman"}
                  target="_blank"
                  rel="noreferrer"
                  className="block bg-white border border-slate-100/70 rounded-2xl p-4.5 shadow-[0_2px_10px_rgba(0,0,0,0.01)] hover:bg-slate-50/50 active:scale-[0.99] transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      {/* Double Ring with Telegram Icon */}
                      <div className="w-12 h-12 rounded-full border border-slate-100 flex items-center justify-center bg-white">
                        <div className="w-10 h-10 rounded-full border border-slate-200/50 flex items-center justify-center bg-[#FDFDFD]">
                          {/* Telegram Blue Icon */}
                          <div className="w-8 h-8 rounded-full bg-[#1070F7] flex items-center justify-center text-white">
                            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
                              <path d="M12 0c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm5.56 8.161l-1.885 8.885c-.141.63-.514.787-1.042.49l-2.87-2.115-1.385 1.332c-.153.153-.282.282-.578.282l.206-2.924 5.322-4.807c.23-.204-.05-.318-.357-.113l-6.58 4.14-2.834-.886c-.615-.192-.628-.615.13-.91l11.07-4.266c.513-.192.96.115.76.924z"/>
                            </svg>
                          </div>
                        </div>
                      </div>
                      <div>
                        <h4 className="text-[15px] font-bold text-gray-900 tracking-tight">Telegram</h4>
                        <p className="text-[11px] text-slate-400 font-medium">
                          {(() => {
                            const telegramUrl = appSettings?.supportTelegram ?? "https://t.me/Radika_Raman";
                            return telegramUrl.includes("t.me/") 
                              ? "@" + telegramUrl.split("t.me/")[1] 
                              : telegramUrl.startsWith("@") ? telegramUrl : "@Radika_Raman";
                          })()}
                        </p>
                      </div>
                    </div>
                  </div>
                </a>

                {/* Card 3: Telegram Channel */}
                <a 
                  href={appSettings?.channelTelegram ?? "https://t.me/Vivo_no1"}
                  target="_blank"
                  rel="noreferrer"
                  className="block bg-white border border-slate-100/70 rounded-2xl p-4.5 shadow-[0_2px_10px_rgba(0,0,0,0.01)] hover:bg-slate-50/50 active:scale-[0.99] transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      {/* Double Ring with Telegram Icon */}
                      <div className="w-12 h-12 rounded-full border border-slate-100 flex items-center justify-center bg-white">
                        <div className="w-10 h-10 rounded-full border border-slate-200/50 flex items-center justify-center bg-[#FDFDFD]">
                          {/* Telegram Channel Icon SVG */}
                          <div className="w-8 h-8 rounded-full bg-[#1070F7] flex items-center justify-center text-white">
                            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
                              <path d="M12 0c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm5.56 8.161l-1.885 8.885c-.141.63-.514.787-1.042.49l-2.87-2.115-1.385 1.332c-.153.153-.282.282-.578.282l.206-2.924 5.322-4.807c.23-.204-.05-.318-.357-.113l-6.58 4.14-2.834-.886c-.615-.192-.628-.615.13-.91l11.07-4.266c.513-.192.96.115.76.924z"/>
                            </svg>
                          </div>
                        </div>
                      </div>
                      <div>
                        <h4 className="text-[15px] font-bold text-gray-900 tracking-tight">Telegram Channel</h4>
                        <p className="text-[11px] text-slate-400 font-medium">Join our official channel</p>
                      </div>
                    </div>
                  </div>
                </a>
              </div>
            </div>
          </motion.div>
        )}

        {subView === 'complaints' && (
          <motion.div 
            key="complaints"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="w-full max-w-md mx-auto bg-white rounded-[24px] overflow-hidden shadow-md border border-slate-100/80 flex flex-col min-h-[580px] -mt-4 text-left font-sans"
          >
            {/* Custom Header */}
            <div className="flex items-center gap-4 px-4 py-4.5 bg-white border-b border-gray-100">
              <button 
                onClick={() => {
                  setSubView('main');
                  setComplaintCategory(null);
                  setSelectedWithdrawal(null);
                  setSelectedDeposit(null);
                  setBonusType(null);
                  setAppErrorType(null);
                  setComplaintFeedback(null);
                }}
                className="p-1.5 hover:bg-slate-50 active:scale-95 rounded-full transition-all text-gray-800"
              >
                <ArrowLeft size={22} strokeWidth={2.5} />
              </button>
              <h2 className="text-[17px] font-bold text-gray-900 tracking-tight">
                Support Complaint Centre
              </h2>
            </div>

            {/* Content Area with light background */}
            <div className="flex-1 bg-[#F8F9FB] px-4.5 py-6 space-y-6 overflow-y-auto max-h-[75vh]">
              
              {/* UPPER SIDE: Track Complaint Status */}
              <div className="bg-white border border-slate-100/70 rounded-2xl p-4.5 shadow-[0_2px_10px_rgba(0,0,0,0.01)] space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-sm font-bold text-gray-900 tracking-tight flex items-center gap-2">
                    <ShieldCheck size={16} className="text-[#1070F7]" /> Track Complaint Status
                  </h3>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-slate-50 px-2 py-0.5 rounded-md border border-slate-100">
                    Real Update
                  </span>
                </div>

                {/* Complaints list */}
                {(!complaints || complaints.filter(c => c.userId === currentUser?.id).length === 0) ? (
                  <div className="text-center py-6 space-y-2">
                    <p className="text-xs text-slate-400 font-medium">No complaints raised yet. Your account is in good standing.</p>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[180px] overflow-y-auto pr-1">
                    {complaints
                      .filter(c => c.userId === currentUser?.id)
                      .map((comp) => (
                        <div key={comp.id} className="p-3 bg-slate-50/60 border border-slate-100 rounded-xl space-y-2.5 hover:bg-slate-50 transition-all text-xs">
                          <div className="flex items-center justify-between">
                            <div className="font-bold text-gray-800 flex items-center gap-1.5">
                              {comp.type === 'WITHDRAWAL' && '💸 Withdrawal Issue'}
                              {comp.type === 'DEPOSIT' && '📥 Deposit Claim'}
                              {comp.type === 'BONUS' && '🎁 Bonus Query'}
                              {comp.type === 'APP' && '📱 App technical'}
                              <span className="text-[9px] font-mono text-slate-400">#{comp.id}</span>
                            </div>
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                              comp.status === 'PENDING' ? 'bg-amber-50 text-amber-600 border border-amber-200/50' :
                              comp.status === 'RESOLVED' ? 'bg-emerald-50 text-emerald-600 border border-emerald-200/50' :
                              'bg-rose-50 text-rose-600 border border-rose-200/50'
                            }`}>
                              {comp.status}
                            </span>
                          </div>

                          <div className="text-[11px] text-slate-500 font-medium leading-relaxed">
                            {comp.type === 'WITHDRAWAL' && `Amount: ₹${comp.withdrawalAmount || 0} | Message: ${comp.withdrawalMessage || 'N/A'}`}
                            {comp.type === 'DEPOSIT' && `Amount: ₹${comp.depositAmount || 0} | UTR: ${comp.depositUtr || 'N/A'}`}
                            {comp.type === 'BONUS' && `Type: ${comp.bonusType?.replace('_', ' ') || 'N/A'} ${comp.bonusOtherDetails ? `(${comp.bonusOtherDetails})` : ''}`}
                            {comp.type === 'APP' && `Error: ${comp.appErrorType || 'N/A'} | Msg: ${comp.appMessage || 'N/A'}`}
                          </div>

                          {comp.adminRemarks && (
                            <div className="mt-1.5 p-2 bg-blue-50/40 border border-blue-100/60 rounded-lg text-[11px]">
                              <span className="font-bold text-blue-800 block mb-0.5">Admin Response:</span>
                              <p className="text-blue-900 leading-normal font-medium">{comp.adminRemarks}</p>
                            </div>
                          )}
                          
                          <div className="text-[9px] text-slate-400 font-semibold tracking-wider text-right">
                            {new Date(comp.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              {/* LOWER SIDE: Raise a New Complaint */}
              {complaintFeedback && (
                <div className={`p-4 rounded-2xl border text-center space-y-2 ${
                  complaintFeedback.success 
                    ? 'bg-emerald-50 border-emerald-100 text-emerald-800' 
                    : 'bg-rose-50 border-rose-100 text-rose-800'
                }`}>
                  <p className="text-xs font-bold">{complaintFeedback.message}</p>
                  <button 
                    onClick={() => setComplaintFeedback(null)} 
                    className="text-[10px] font-black uppercase tracking-wider text-[#1070F7] hover:underline cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {!complaintCategory ? (
                <div className="space-y-4">
                  <div className="text-center space-y-1.5 mb-2">
                    <h3 className="text-[15px] font-bold text-gray-900 tracking-tight">Raise New Support Complaint</h3>
                    <p className="text-[11px] text-slate-400 font-medium">Select a category below to report or resolve issues:</p>
                  </div>

                  <div className="grid grid-cols-2 gap-3.5">
                    {/* Category 1: Withdrawal */}
                    <button
                      onClick={() => setComplaintCategory('WITHDRAWAL')}
                      className="bg-white border border-slate-100 hover:border-blue-100 rounded-2xl p-4 flex flex-col items-center justify-center text-center space-y-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.01)] hover:bg-slate-50/30 active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center">
                        <ArrowUpRight size={20} />
                      </div>
                      <div className="space-y-0.5">
                        <h4 className="text-[13px] font-bold text-gray-900">Withdrawal</h4>
                        <p className="text-[9px] text-slate-400 font-medium">Payout issues</p>
                      </div>
                    </button>

                    {/* Category 2: Deposit */}
                    <button
                      onClick={() => setComplaintCategory('DEPOSIT')}
                      className="bg-white border border-slate-100 hover:border-blue-100 rounded-2xl p-4 flex flex-col items-center justify-center text-center space-y-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.01)] hover:bg-slate-50/30 active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-500 flex items-center justify-center">
                        <ArrowDownLeft size={20} />
                      </div>
                      <div className="space-y-0.5">
                        <h4 className="text-[13px] font-bold text-gray-900">Deposit</h4>
                        <p className="text-[9px] text-slate-400 font-medium">Recharge claims</p>
                      </div>
                    </button>

                    {/* Category 3: Bonus */}
                    <button
                      onClick={() => setComplaintCategory('BONUS')}
                      className="bg-white border border-slate-100 hover:border-blue-100 rounded-2xl p-4 flex flex-col items-center justify-center text-center space-y-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.01)] hover:bg-slate-50/30 active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-full bg-purple-50 text-purple-500 flex items-center justify-center">
                        <Sparkles size={20} />
                      </div>
                      <div className="space-y-0.5">
                        <h4 className="text-[13px] font-bold text-gray-900">Bonus Claims</h4>
                        <p className="text-[9px] text-slate-400 font-medium">Promo, referrals</p>
                      </div>
                    </button>

                    {/* Category 4: App technical */}
                    <button
                      onClick={() => setComplaintCategory('APP')}
                      className="bg-white border border-slate-100 hover:border-blue-100 rounded-2xl p-4 flex flex-col items-center justify-center text-center space-y-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.01)] hover:bg-slate-50/30 active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-500 flex items-center justify-center">
                        <AlertCircle size={20} />
                      </div>
                      <div className="space-y-0.5">
                        <h4 className="text-[13px] font-bold text-gray-900">App Error</h4>
                        <p className="text-[9px] text-slate-400 font-medium">Technical issues</p>
                      </div>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <button 
                      onClick={() => {
                        setComplaintCategory(null);
                        setSelectedWithdrawal(null);
                        setSelectedDeposit(null);
                        setBonusType(null);
                        setAppErrorType(null);
                      }}
                      className="text-xs font-bold text-[#1070F7] flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <ChevronLeft size={16} /> Choose other Category
                    </button>
                    <span className="text-[11px] font-bold text-gray-900 uppercase tracking-wider">
                      {complaintCategory} form
                    </span>
                  </div>

                  {/* 1. WITHDRAWAL WORKFLOW */}
                  {complaintCategory === 'WITHDRAWAL' && (
                    <div className="space-y-4">
                      {!selectedWithdrawal ? (
                        <div className="space-y-3">
                          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                            Click to select a payout from your history:
                          </p>

                          {(!withdrawalRequests || withdrawalRequests.filter(r => r.userId === currentUser?.id).length === 0) ? (
                            <div className="p-6 bg-white border border-slate-100 rounded-2xl text-center">
                              <p className="text-xs text-slate-400 font-medium">You have no withdrawal records in your history.</p>
                            </div>
                          ) : (
                            <div className="space-y-2 max-h-[250px] overflow-y-auto pr-1">
                              {withdrawalRequests
                                .filter(r => r.userId === currentUser?.id)
                                .map((req) => {
                                  const isLocked = complaints?.some(c => c.type === 'WITHDRAWAL' && c.withdrawalOrderId === req.id);
                                  return (
                                    <button
                                      key={req.id}
                                      onClick={() => {
                                        if (isLocked) {
                                          setComplaintFeedback({ success: false, message: 'A complaint has already been submitted for this withdrawal. It is currently locked.' });
                                          return;
                                        }
                                        setSelectedWithdrawal(req);
                                      }}
                                      className={`w-full text-left bg-white border p-3 rounded-xl flex items-center justify-between shadow-[0_2px_6px_rgba(0,0,0,0.005)] hover:bg-slate-50/50 transition-all cursor-pointer ${
                                        isLocked ? 'border-rose-100 opacity-80 cursor-not-allowed bg-rose-50/10' : 'border-slate-100 hover:border-blue-200'
                                      }`}
                                    >
                                      <div className="space-y-1">
                                        <p className="text-xs font-bold text-slate-800">₹{req.amount.toLocaleString()}</p>
                                        <p className="text-[9px] font-medium text-slate-400">Order ID: {req.id}</p>
                                        <p className="text-[9px] text-slate-400 font-medium">
                                          {req.date ? new Date(req.date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : 'N/A'}
                                        </p>
                                      </div>
                                      <div className="flex flex-col items-end gap-1.5">
                                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                                          isLocked ? 'bg-rose-100 text-rose-700 border border-rose-200' :
                                          req.status === 'PENDING' ? 'bg-amber-50 text-amber-600' :
                                          req.status === 'SUCCESS' ? 'bg-emerald-50 text-emerald-600' :
                                          'bg-rose-50 text-rose-600'
                                        }`}>
                                          {isLocked ? 'LOCKED' : req.status}
                                        </span>
                                      </div>
                                    </button>
                                  );
                                })}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-4 bg-white border border-slate-100 p-4.5 rounded-2xl">
                          <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider border-b border-slate-50 pb-2">
                            Complaint Details:
                          </h4>
                          <div className="grid grid-cols-2 gap-x-2 gap-y-3 text-xs">
                            <div>
                              <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wide">Withdrawal Order ID</span>
                              <span className="font-bold text-gray-800 select-all font-mono">{selectedWithdrawal.id}</span>
                            </div>
                            <div>
                              <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wide">Withdrawal Amount</span>
                              <span className="font-bold text-gray-800">₹{selectedWithdrawal.amount.toLocaleString()}</span>
                            </div>
                            <div className="col-span-2">
                              <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wide">Withdrawal Date & Time</span>
                              <span className="font-bold text-gray-800">
                                {selectedWithdrawal.date ? new Date(selectedWithdrawal.date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : 'N/A'}
                              </span>
                            </div>
                          </div>

                          <div className="space-y-1.5 pt-2">
                            <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Write Message</label>
                            <textarea
                              rows={3}
                              value={withdrawalMessage}
                              onChange={(e) => setWithdrawalMessage(e.target.value)}
                              placeholder="Please describe your withdrawal complaint (e.g., amount not received in bank, success but pending on ledger, etc.)"
                              className="w-full text-xs p-3 border border-slate-100 rounded-xl focus:border-blue-300 outline-none resize-none font-medium text-gray-800 bg-slate-50/30"
                            />
                          </div>

                          <div className="flex gap-2.5 pt-2">
                            <button
                              onClick={() => setSelectedWithdrawal(null)}
                              className="flex-1 py-3 border border-slate-200 text-slate-500 font-bold uppercase tracking-widest text-[10px] rounded-xl hover:bg-slate-50 active:scale-95 transition-all cursor-pointer"
                            >
                              Back
                            </button>
                            <button
                              onClick={async () => {
                                if (!withdrawalMessage.trim()) return;
                                setComplaintSubmitting(true);
                                const res = await submitComplaint({
                                  type: 'WITHDRAWAL' as any,
                                  withdrawalOrderId: selectedWithdrawal.id,
                                  withdrawalAmount: selectedWithdrawal.amount,
                                  withdrawalDateTime: selectedWithdrawal.date || new Date().toISOString(),
                                  withdrawalMessage: withdrawalMessage.trim()
                                });
                                setComplaintSubmitting(false);
                                if (res.success) {
                                  setComplaintFeedback({ success: true, message: 'Your complaint request has been successfully submitted. Our platform manager will resolve your complaint within 24 hours. Thank you.' });
                                  setComplaintCategory(null);
                                  setSelectedWithdrawal(null);
                                  setWithdrawalMessage('');
                                } else {
                                  setComplaintFeedback({ success: false, message: res.error || 'Failed to submit complaint.' });
                                }
                              }}
                              disabled={complaintSubmitting || !withdrawalMessage.trim()}
                              className="flex-1 py-3 bg-[#E11D48] text-white font-black uppercase tracking-widest text-[10px] rounded-xl shadow-md hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer"
                            >
                              {complaintSubmitting ? 'Submitting...' : 'Submit'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 2. DEPOSIT WORKFLOW */}
                  {complaintCategory === 'DEPOSIT' && (
                    <div className="space-y-4">
                      {!selectedDeposit ? (
                        <div className="space-y-3">
                          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                            Click to select a pending deposit:
                          </p>

                          {(!depositRequests || depositRequests.filter(r => r.userId === currentUser?.id && r.status === 'PENDING').length === 0) ? (
                            <div className="p-6 bg-white border border-slate-100 rounded-2xl text-center space-y-2">
                              <p className="text-xs text-slate-400 font-medium">You have no pending deposit requests.</p>
                              <p className="text-[10px] text-slate-400 max-w-xs mx-auto leading-relaxed">To submit a deposit complaint, you must have an active pending deposit ticket in your ledger queue.</p>
                            </div>
                          ) : (
                            <div className="space-y-2 max-h-[250px] overflow-y-auto pr-1">
                              {depositRequests
                                .filter(r => r.userId === currentUser?.id && r.status === 'PENDING')
                                .map((req) => {
                                  const isLocked = complaints?.some(c => c.type === 'DEPOSIT' && c.depositOrderId === req.id);
                                  return (
                                    <button
                                      key={req.id}
                                      onClick={() => {
                                        if (isLocked) {
                                          setComplaintFeedback({ success: false, message: 'A complaint has already been submitted for this deposit. It is currently locked.' });
                                          return;
                                        }
                                        setSelectedDeposit(req);
                                      }}
                                      className={`w-full text-left bg-white border p-3 rounded-xl flex items-center justify-between shadow-[0_2px_6px_rgba(0,0,0,0.005)] hover:bg-slate-50/50 transition-all cursor-pointer ${
                                        isLocked ? 'border-rose-100 opacity-80 cursor-not-allowed bg-rose-50/10' : 'border-slate-100 hover:border-blue-200'
                                      }`}
                                    >
                                      <div className="space-y-1">
                                        <p className="text-xs font-bold text-slate-800">₹{req.amount.toLocaleString()}</p>
                                        <p className="text-[9px] font-semibold text-[#1070F7]">UTR Ref: {req.utr}</p>
                                        <p className="text-[9px] text-slate-400 font-medium">
                                          {req.date ? new Date(req.date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : 'N/A'}
                                        </p>
                                      </div>
                                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                                        isLocked ? 'bg-rose-100 text-rose-700 border border-rose-200' : 'bg-amber-50 text-amber-600'
                                      }`}>
                                        {isLocked ? 'LOCKED' : 'PENDING'}
                                      </span>
                                    </button>
                                  );
                                })}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-4 bg-white border border-slate-100 p-4.5 rounded-2xl">
                          <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider border-b border-slate-50 pb-2">
                            Auto-filled Deposit Info:
                          </h4>
                          <div className="grid grid-cols-2 gap-x-2 gap-y-3 text-xs">
                            <div>
                              <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wide">Deposit Amount</span>
                              <span className="font-bold text-gray-800">₹{selectedDeposit.amount.toLocaleString()}</span>
                            </div>
                            <div>
                              <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wide">Deposit Status</span>
                              <span className="font-bold text-amber-500 uppercase">PENDING</span>
                            </div>
                            <div className="col-span-2">
                              <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wide">Deposit Date & Time</span>
                              <span className="font-bold text-gray-800">
                                {selectedDeposit.date ? new Date(selectedDeposit.date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : 'N/A'}
                              </span>
                            </div>
                          </div>

                          <div className="space-y-3 pt-2 border-t border-slate-50">
                            {/* UTR Input */}
                            <div className="space-y-1.5">
                              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">UTR No (12 Digits)</label>
                              <input
                                type="text"
                                maxLength={12}
                                value={depositUtr}
                                onChange={(e) => setDepositUtr(e.target.value.replace(/\D/g, '').slice(0, 12))}
                                placeholder="Enter correct 12 digit numeric UTR"
                                className="w-full text-xs p-3 border border-slate-100 rounded-xl focus:border-blue-300 outline-none font-mono font-bold tracking-widest text-gray-800 bg-slate-50/30 text-center"
                              />
                              <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">
                                * Enter the UPI reference UTR number from your payment receipt
                              </p>
                            </div>

                            {/* Payment Voucher Upload */}
                            <div className="space-y-1.5">
                              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Upload Payment Voucher</label>
                              
                              <div className="flex flex-col items-center justify-center border-2 border-dashed border-slate-200 hover:border-blue-400 rounded-2xl p-4 bg-slate-50/40 text-center relative transition-all">
                                {depositVoucher ? (
                                  <div className="space-y-2 w-full text-center">
                                    <img src={depositVoucher} alt="Voucher" className="max-h-24 mx-auto rounded-lg shadow-sm object-cover" />
                                    <button 
                                      type="button"
                                      onClick={() => setDepositVoucher('')}
                                      className="text-[9px] font-black uppercase text-rose-500 tracking-wider hover:underline"
                                    >
                                      Remove Voucher Image
                                    </button>
                                  </div>
                                ) : (
                                  <label className="cursor-pointer w-full flex flex-col items-center py-2">
                                    <Download size={24} className="text-slate-400 mb-1" />
                                    <span className="text-[11px] font-bold text-slate-600 block">Click or Drop Payment Screen</span>
                                    <span className="text-[9px] text-slate-400 block font-semibold mt-0.5">JPG, PNG format</span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (file) {
                                          const reader = new FileReader();
                                          reader.onloadend = () => setDepositVoucher(reader.result as string);
                                          reader.readAsDataURL(file);
                                        }
                                      }}
                                      className="hidden"
                                    />
                                  </label>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex gap-2.5 pt-2">
                            <button
                              onClick={() => setSelectedDeposit(null)}
                              className="flex-1 py-3 border border-slate-200 text-slate-500 font-bold uppercase tracking-widest text-[10px] rounded-xl hover:bg-slate-50 active:scale-95 transition-all cursor-pointer"
                            >
                              Back
                            </button>
                            <button
                              onClick={async () => {
                                if (depositUtr.length !== 12 || !depositVoucher) return;
                                setComplaintSubmitting(true);
                                const res = await submitComplaint({
                                  type: 'DEPOSIT' as any,
                                  depositOrderId: selectedDeposit.id,
                                  depositAmount: selectedDeposit.amount,
                                  depositDateTime: selectedDeposit.date || new Date().toISOString(),
                                  depositStatus: 'PENDING',
                                  depositUtr: depositUtr,
                                  depositVoucherUrl: depositVoucher
                                });
                                setComplaintSubmitting(false);
                                if (res.success) {
                                  setComplaintFeedback({ success: true, message: 'Your complaint request has been successfully submitted. Our platform manager will resolve your complaint within 24 hours. Thank you.' });
                                  setComplaintCategory(null);
                                  setSelectedDeposit(null);
                                  setDepositUtr('');
                                  setDepositVoucher('');
                                } else {
                                  setComplaintFeedback({ success: false, message: res.error || 'Failed to submit complaint.' });
                                }
                              }}
                              disabled={complaintSubmitting || depositUtr.length !== 12 || !depositVoucher}
                              className="flex-1 py-3 bg-[#E11D48] text-white font-black uppercase tracking-widest text-[10px] rounded-xl shadow-md hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer"
                            >
                              {complaintSubmitting ? 'Submitting...' : 'Submit'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 3. BONUS WORKFLOW */}
                  {complaintCategory === 'BONUS' && (
                    <div className="space-y-4 bg-white border border-slate-100 p-4.5 rounded-2xl">
                      <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                        Select any 1 bonus at a time:
                      </p>

                      <div className="space-y-2.5">
                        {[
                          { id: 'first_deposit', label: 'First time deposit bonus' },
                          { id: 'welcome', label: 'Welcome bonus' },
                          { id: 'referral', label: 'Referral bonus' },
                          { id: 'promotion', label: 'Promotion bonus' },
                          { id: 'other', label: 'Other bonus type' }
                        ].map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => setBonusType(b.id as any)}
                            className={`w-full text-left p-3.5 border rounded-xl flex items-center justify-between text-xs font-bold transition-all cursor-pointer ${
                              bonusType === b.id 
                                ? 'border-[#1070F7] bg-blue-50/10 text-[#1070F7]' 
                                : 'border-slate-100 bg-slate-50/20 hover:bg-slate-50 text-slate-700'
                            }`}
                          >
                            <span>{b.label}</span>
                            <div className={`w-4.5 h-4.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              bonusType === b.id ? 'border-[#1070F7]' : 'border-slate-300'
                            }`}>
                              {bonusType === b.id && <div className="w-2 h-2 rounded-full bg-[#1070F7]" />}
                            </div>
                          </button>
                        ))}
                      </div>

                      {bonusType === 'other' && (
                        <div className="space-y-1.5 pt-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Bonus Details / Explanation</label>
                          <textarea
                            rows={3}
                            value={bonusDetails}
                            onChange={(e) => setBonusDetails(e.target.value)}
                            placeholder="Please elaborate on your bonus request details (referral phones, dates, deposit slips etc.)"
                            className="w-full text-xs p-3 border border-slate-100 rounded-xl focus:border-blue-300 outline-none resize-none font-medium text-gray-800 bg-slate-50/30"
                          />
                        </div>
                      )}

                      <button
                        onClick={async () => {
                          if (!bonusType) return;
                          if (bonusType === 'other' && !bonusDetails.trim()) return;
                          
                          setComplaintSubmitting(true);
                          const res = await submitComplaint({
                            type: 'BONUS' as any,
                            bonusType: bonusType,
                            bonusOtherDetails: bonusType === 'other' ? bonusDetails.trim() : undefined
                          });
                          setComplaintSubmitting(false);
                          if (res.success) {
                            setComplaintFeedback({ success: true, message: 'Your complaint request has been successfully submitted. Our platform manager will resolve your complaint within 24 hours. Thank you.' });
                            setComplaintCategory(null);
                            setBonusType(null);
                            setBonusDetails('');
                          } else {
                            setComplaintFeedback({ success: false, message: res.error || 'Failed to submit complaint.' });
                          }
                        }}
                        disabled={complaintSubmitting || !bonusType || (bonusType === 'other' && !bonusDetails.trim())}
                        className="w-full py-4.5 bg-[#E11D48] text-white font-black uppercase tracking-widest text-[11px] rounded-xl shadow-md hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer"
                      >
                        {complaintSubmitting ? 'Submitting...' : 'Submit Claim'}
                      </button>
                    </div>
                  )}

                  {/* 4. APP COMPLAINT WORKFLOW */}
                  {complaintCategory === 'APP' && (
                    <div className="space-y-4 bg-white border border-slate-100 p-4.5 rounded-2xl">
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Select error type:</span>
                        <div className="grid grid-cols-2 gap-2">
                          {[
                            { id: 'registration', label: 'Registration' },
                            { id: 'login', label: 'Login' },
                            { id: 'loading', label: 'Loading' },
                            { id: 'server', label: 'Server Error' }
                          ].map((err) => (
                            <button
                              key={err.id}
                              type="button"
                              onClick={() => setAppErrorType(err.id as any)}
                              className={`p-2.5 border rounded-xl text-center text-xs font-bold transition-all cursor-pointer ${
                                appErrorType === err.id 
                                  ? 'border-[#1070F7] bg-blue-50/10 text-[#1070F7]' 
                                  : 'border-slate-100 bg-slate-50/20 hover:bg-slate-50 text-slate-700'
                              }`}
                            >
                              {err.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* App Error Message */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Describe technical error</label>
                        <textarea
                          rows={3}
                          value={appMessage}
                          onChange={(e) => setAppMessage(e.target.value)}
                          placeholder="Describe exactly what happened, when it happened, and any error message you saw."
                          className="w-full text-xs p-3 border border-slate-100 rounded-xl focus:border-blue-300 outline-none resize-none font-medium text-gray-800 bg-slate-50/30"
                        />
                      </div>

                      {/* Screenshot Uploader */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Upload Screenshot (Optional)</label>
                        
                        <div className="flex flex-col items-center justify-center border-2 border-dashed border-slate-200 hover:border-blue-400 rounded-2xl p-4 bg-slate-50/40 text-center relative transition-all">
                          {appScreenshot ? (
                            <div className="space-y-2 w-full text-center">
                              <img src={appScreenshot} alt="Screenshot" className="max-h-24 mx-auto rounded-lg shadow-sm object-cover" />
                              <button 
                                type="button"
                                onClick={() => setAppScreenshot('')}
                                className="text-[9px] font-black uppercase text-rose-500 tracking-wider hover:underline"
                              >
                                Remove Screenshot
                              </button>
                            </div>
                          ) : (
                            <label className="cursor-pointer w-full flex flex-col items-center py-1">
                              <Download size={24} className="text-slate-400 mb-1" />
                              <span className="text-[11px] font-bold text-slate-600 block">Click or Drop Screenshot</span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    const reader = new FileReader();
                                    reader.onloadend = () => setAppScreenshot(reader.result as string);
                                    reader.readAsDataURL(file);
                                  }
                                }}
                                className="hidden"
                              />
                            </label>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={async () => {
                          if (!appErrorType || !appMessage.trim()) return;
                          
                          setComplaintSubmitting(true);
                          const res = await submitComplaint({
                            type: 'APP' as any,
                            appErrorType: appErrorType,
                            appMessage: appMessage.trim(),
                            appScreenshotUrl: appScreenshot || undefined
                          });
                          setComplaintSubmitting(false);
                          if (res.success) {
                            setComplaintFeedback({ success: true, message: 'Your complaint request has been successfully submitted. Our platform manager will resolve your complaint within 24 hours. Thank you.' });
                            setComplaintCategory(null);
                            setAppErrorType(null);
                            setAppMessage('');
                            setAppScreenshot('');
                          } else {
                            setComplaintFeedback({ success: false, message: res.error || 'Failed to submit complaint.' });
                          }
                        }}
                        disabled={complaintSubmitting || !appErrorType || !appMessage.trim()}
                        className="w-full py-4.5 bg-[#E11D48] text-white font-black uppercase tracking-widest text-[11px] rounded-xl shadow-md hover:scale-[1.01] active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer"
                      >
                        {complaintSubmitting ? 'Submitting...' : 'Submit Tech Complaint'}
                      </button>
                    </div>
                  )}

                </div>
              )}

            </div>
          </motion.div>
        )}

        {subView === 'service' && (
          <motion.div 
            key="service"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="w-full max-w-md mx-auto bg-white rounded-[24px] overflow-hidden shadow-md border border-slate-100/80 flex flex-col min-h-[580px] -mt-4 text-left font-sans"
          >
            {/* Custom Header matching the screenshot exactly */}
            <div className="flex items-center gap-4 px-4 py-4.5 bg-white border-b border-gray-100">
              <button 
                onClick={() => setSubView('main')}
                className="p-1.5 hover:bg-slate-50 active:scale-95 rounded-full transition-all text-gray-800"
              >
                <ArrowLeft size={22} strokeWidth={2.5} />
              </button>
              <h2 className="text-[17px] font-bold text-gray-900 tracking-tight">
                Customer Service
              </h2>
            </div>

            {/* Content Area with light background */}
            <div className="flex-1 bg-[#F8F9FB] px-4.5 py-6 space-y-6">
              {/* Chat Bubble Area */}
              <div className="flex items-start gap-3">
                {/* Custom Avatar with Headset & yellow online status dot */}
                <div className="relative flex-shrink-0">
                  <div className="w-12 h-12 rounded-full bg-slate-50 border border-slate-100 flex items-center justify-center shadow-sm">
                    {/* Beautiful smile person with headset representation */}
                    <svg viewBox="0 0 48 48" className="w-9.5 h-9.5 text-[#008cd3] fill-current">
                      <circle cx="24" cy="24" r="17" className="text-[#EEF4FE] fill-current" />
                      {/* Eyes */}
                      <circle cx="19" cy="22" r="1.8" className="text-slate-700 fill-current" />
                      <circle cx="29" cy="22" r="1.8" className="text-slate-700 fill-current" />
                      {/* Smile */}
                      <path d="M 21 27.5 Q 24 30 27 27.5" stroke="#1E293B" strokeWidth="1.8" strokeLinecap="round" fill="none" />
                      {/* Headset band */}
                      <path d="M 14 24 A 10 10 0 0 1 34 24" stroke="#008cd3" strokeWidth="3" fill="none" strokeLinecap="round" />
                      {/* Earpieces */}
                      <rect x="11.5" y="21" width="3" height="5.5" rx="1.2" className="text-[#008cd3] fill-current" />
                      <rect x="33.5" y="21" width="3" height="5.5" rx="1.2" className="text-[#008cd3] fill-current" />
                      {/* Microphone boom */}
                      <path d="M 13.5 25 Q 15.5 31.5 19.5 30.5" stroke="#008cd3" strokeWidth="1.8" fill="none" />
                      <circle cx="19.5" cy="30.5" r="1.2" className="text-slate-800 fill-current" />
                    </svg>
                    {/* Yellow status dot with soft outer shadow */}
                    <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-[#FFBF00] border-2 border-white rounded-full shadow-sm animate-pulse"></div>
                  </div>
                </div>

                <div className="space-y-1 max-w-[78%]">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider pl-1.5">Agent Manoj</span>
                  <div className="bg-white border border-slate-100 rounded-tr-2xl rounded-br-2xl rounded-bl-2xl p-4 shadow-[0_2px_10px_rgba(0,0,0,0.015)] leading-relaxed text-xs font-medium text-slate-600">
                    Hello! Welcome to <span className="font-serif italic font-bold text-gray-800">Vivo</span> Customer Support. If you have any issue with your deposit/recharge, bonus claims, bank accounts, or withdrawals, please use the <span className="font-bold text-[#E11D48] hover:underline cursor-pointer" onClick={() => setSubView('complaints')}>Raise Complaint option</span> or contact our official channels below:
                  </div>
                </div>
              </div>

              {/* Support channels list */}
              <div className="space-y-3">
                {/* Card 1: WhatsApp Support */}
                {appSettings?.supportWhatsapp && (
                  <a 
                    href={appSettings.supportWhatsapp}
                    target="_blank"
                    rel="noreferrer"
                    className="block bg-white border border-slate-100/70 rounded-2xl p-4.5 shadow-[0_2px_10px_rgba(0,0,0,0.01)] hover:bg-slate-50/50 active:scale-[0.99] transition-all cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-full border border-slate-100 flex items-center justify-center bg-white">
                          <div className="w-10 h-10 rounded-full border border-slate-200/50 flex items-center justify-center bg-[#FDFDFD]">
                            <div className="w-8 h-8 rounded-full bg-[#25D366] flex items-center justify-center text-white">
                              <svg viewBox="0 0 24 24" className="w-4.5 h-4.5 fill-current">
                                <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.514 2.266 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.455L0 24zm6.59-4.846c1.6.95 3.188 1.449 4.825 1.451 5.436 0 9.86-4.37 9.864-9.799.002-2.63-1.023-5.101-2.885-6.968C16.528 1.971 14.076.945 11.454.945a9.87 9.87 0 0 0-9.855 9.805c-.002 1.698.455 3.356 1.325 4.864L1.93 19.98l4.717-1.252zM17.5 14.3c-.3-.15-1.74-.86-2.01-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.65.07-1.12-.56-1.93-1.01-2.68-2.3-.2-.35-.02-.54.15-.71.15-.15.35-.4.52-.6.17-.2.22-.35.32-.55.1-.2.05-.38-.02-.53-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51H9.13c-.2 0-.54.07-.82.38-.28.3-1.08 1.06-1.08 2.6s1.11 3.01 1.26 3.21c.15.2 2.19 3.35 5.3 4.69.74.32 1.32.51 1.77.65.74.23 1.41.2 1.95.12.6-.09 1.74-.71 1.99-1.4.25-.69.25-1.28.17-1.4-.08-.12-.28-.2-.58-.35z"/>
                              </svg>
                            </div>
                          </div>
                        </div>
                        <div>
                          <h4 className="text-[15px] font-bold text-gray-900 tracking-tight">WhatsApp Support</h4>
                          <p className="text-[11px] text-slate-400 font-medium">Text us on WhatsApp</p>
                        </div>
                      </div>
                    </div>
                  </a>
                )}

                {/* Card 2: Telegram */}
                <a 
                  href={appSettings?.supportTelegram ?? "https://t.me/Radika_Raman"}
                  target="_blank"
                  rel="noreferrer"
                  className="block bg-white border border-slate-100/70 rounded-2xl p-4.5 shadow-[0_2px_10px_rgba(0,0,0,0.01)] hover:bg-slate-50/50 active:scale-[0.99] transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      {/* Double Ring with Telegram Icon */}
                      <div className="w-12 h-12 rounded-full border border-slate-100 flex items-center justify-center bg-white">
                        <div className="w-10 h-10 rounded-full border border-slate-200/50 flex items-center justify-center bg-[#FDFDFD]">
                          {/* Telegram Blue Icon */}
                          <div className="w-8 h-8 rounded-full bg-[#1070F7] flex items-center justify-center text-white">
                            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
                              <path d="M12 0c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm5.56 8.161l-1.885 8.885c-.141.63-.514.787-1.042.49l-2.87-2.115-1.385 1.332c-.153.153-.282.282-.578.282l.206-2.924 5.322-4.807c.23-.204-.05-.318-.357-.113l-6.58 4.14-2.834-.886c-.615-.192-.628-.615.13-.91l11.07-4.266c.513-.192.96.115.76.924z"/>
                            </svg>
                          </div>
                        </div>
                      </div>
                      <div>
                        <h4 className="text-[15px] font-bold text-gray-900 tracking-tight">Telegram</h4>
                        <p className="text-[11px] text-slate-400 font-medium">
                          {(() => {
                            const telegramUrl = appSettings?.supportTelegram ?? "https://t.me/Radika_Raman";
                            return telegramUrl.includes("t.me/") 
                              ? "@" + telegramUrl.split("t.me/")[1] 
                              : telegramUrl.startsWith("@") ? telegramUrl : "@Radika_Raman";
                          })()}
                        </p>
                      </div>
                    </div>
                  </div>
                </a>

                {/* Card 3: Telegram Channel */}
                <a 
                  href={appSettings?.channelTelegram ?? "https://t.me/Vivo_no1"}
                  target="_blank"
                  rel="noreferrer"
                  className="block bg-white border border-slate-100/70 rounded-2xl p-4.5 shadow-[0_2px_10px_rgba(0,0,0,0.01)] hover:bg-slate-50/50 active:scale-[0.99] transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      {/* Double Ring with Telegram Icon */}
                      <div className="w-12 h-12 rounded-full border border-slate-100 flex items-center justify-center bg-white">
                        <div className="w-10 h-10 rounded-full border border-slate-200/50 flex items-center justify-center bg-[#FDFDFD]">
                          {/* Telegram Channel Icon SVG */}
                          <div className="w-8 h-8 rounded-full bg-[#1070F7] flex items-center justify-center text-white">
                            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current">
                              <path d="M12 0c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm5.56 8.161l-1.885 8.885c-.141.63-.514.787-1.042.49l-2.87-2.115-1.385 1.332c-.153.153-.282.282-.578.282l.206-2.924 5.322-4.807c.23-.204-.05-.318-.357-.113l-6.58 4.14-2.834-.886c-.615-.192-.628-.615.13-.91l11.07-4.266c.513-.192.96.115.76.924z"/>
                            </svg>
                          </div>
                        </div>
                      </div>
                      <div>
                        <h4 className="text-[15px] font-bold text-gray-900 tracking-tight">Telegram Channel</h4>
                        <p className="text-[11px] text-slate-400 font-medium">Join our official channel</p>
                      </div>
                    </div>
                  </div>
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </motion.div>
  );
}
