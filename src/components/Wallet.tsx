import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { 
  Building, 
  CreditCard, 
  Plus,
  Minus,
  TrendingUp, 
  ShieldCheck, 
  RefreshCw, 
  Copy, 
  Check, 
  Upload, 
  MessageCircle, 
  AlertCircle,
  HelpCircle,
  Clock,
  ArrowRight,
  User,
  Settings,
  Lock,
  Sparkles,
  ChevronRight,
  ChevronLeft
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useApp } from '../lib/store';
import { useTranslation } from '../lib/translations';
import { TransactionType } from '../types';

export function WalletView() {
  const navigate = useNavigate();
  const { language } = useApp();
  const t = useTranslation(language || 'English');
  const { balance, depositRequests: deposits, withdrawalRequests: withdrawals, submitDepositRequest: requestDeposit, submitWithdrawalRequest: requestWithdrawal, currentUser, bindBankDetails: updateBankDetails, getVipInfo } = useApp();
  const [searchParams] = useSearchParams();
  const initialMode = (searchParams.get('tab') as 'deposit' | 'withdraw' | 'bank') || 'deposit';
  const [mode, setMode] = useState<'deposit' | 'withdraw' | 'bank'>(initialMode);
  const [amount, setAmount] = useState('');
  const [utr, setUtr] = useState('');
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rechargeStep, setRechargeStep] = useState(1);
  
  // Bank logic
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [holderName, setHolderName] = useState('');
  const [upiID, setUpiID] = useState('');
  const [branchName, setBranchName] = useState('');
  const [isIfscLoading, setIsIfscLoading] = useState(false);
  const [bankError, setBankError] = useState('');
  const [bankEditPin, setBankEditPin] = useState('');
  const [withdrawalTab, setWithdrawalTab] = useState<'bank' | 'upi'>('bank');
 
  // Withdrawal PIN
  const [withdrawalPin, setWithdrawalPinInput] = useState('');
  const [showPinDialog, setShowPinDialog] = useState(false);
  const [payoutMethod, setPayoutMethod] = useState<'BANK' | 'UPI'>('BANK');
  const [withdrawalSource, setWithdrawalSource] = useState<'BALANCE' | 'PLAN_EARNINGS'>('BALANCE');
  const [selectedPlanSymbol, setSelectedPlanSymbol] = useState<string | null>(null);
 
  const mainUpiId = "radikaraman@upi";
 
  const vipLevels = [
    { level: 1, deposit: 660, fee: 0.20 },
    { level: 2, deposit: 1050, fee: 0.15 },
    { level: 3, deposit: 2350, fee: 0.12 },
    { level: 4, deposit: 3800, fee: 0.10 },
    { level: 5, deposit: 7000, fee: 0.05 },
    { level: 6, deposit: 25000, fee: 0 },
    { level: 7, deposit: 50000, fee: 0 },
    { level: 8, deposit: 100000, fee: 0 },
  ];
 
  const currentUserVip = getVipInfo();
  const vipLevel = currentUserVip.level;
  
  // For UI highlighting, find the corresponding level in our local array
  const activeVip = vipLevels.find(v => v.level === vipLevel) || vipLevels[0];

  useEffect(() => {
    if (ifscCode.length === 11) {
      validateIFSC();
    } else {
      setBranchName('');
      setBankName('');
    }
  }, [ifscCode]);

  const validateIFSC = async () => {
    setIsIfscLoading(true);
    setBankError('');
    try {
      const res = await fetch(`https://ifsc.razorpay.com/${ifscCode}`);
      if (res.ok) {
        const data = await res.json();
        setBranchName(data.BRANCH);
        setBankName(data.BANK);
      } else {
        setBankError("Invalid IFSC Protocol Detected.");
      }
    } catch (err) {
      setBankError("Regional Network Latency.");
    } finally {
      setIsIfscLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(mainUpiId);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setScreenshot(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAction = async () => {
    if (mode === 'deposit') {
      if (!amount || parseFloat(amount) < 500) {
        alert('Minimum Deposit amount: ₹500');
        return;
      }
      if (!utr || utr.length !== 12 || !screenshot) {
        alert('Transaction Incomplete: 12-Digit UTR and Payment Screenshot required.');
        return;
      }
      setIsSubmitting(true);
      try {
        await requestDeposit(parseFloat(amount), utr, screenshot);
        setMode('withdraw');
        setAmount('');
        setUtr('');
        setScreenshot(null);
        alert('Deposit Request Submitted. Verification in progress.');
      } finally {
        setIsSubmitting(false);
      }
    } else {
      const withdrawAmount = parseFloat(amount);
      if (!amount || withdrawAmount < 150) {
        alert('Minimum Withdrawal amount: ₹150');
        return;
      }

      if (withdrawalSource === 'PLAN_EARNINGS') {
        if (!selectedPlanSymbol) {
          alert('Please select a plan to withdraw from.');
          return;
        }
        const plan = currentUser?.investments?.find(i => i.symbol === selectedPlanSymbol);
        if (!plan) {
          alert('Selected plan not found.');
          return;
        }
        const totalEarned = (plan.incomeCredits?.length || 0) * plan.dailyIncome;
        const available = totalEarned - (plan.withdrawnEarnings || 0);
        if (withdrawAmount > available) {
          alert(`Insufficient plan earnings. Available: ₹${available.toLocaleString()}`);
          return;
        }
      }

      if (withdrawAmount > balance) {
        alert('Insufficient total balance for this withdrawal.');
        return;
      }
      setShowPinDialog(true);
    }
  };

  const handleWithdrawalRequestSubmit = async () => {
    if (withdrawalPin !== currentUser?.withdrawalPin) {
      alert('Security PIN mismatch.');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await requestWithdrawal(parseFloat(amount), withdrawalPin, payoutMethod, 'BALANCE');
      if (res.success) {
        setAmount('');
        setWithdrawalPinInput('');
        setShowPinDialog(false);
        navigate('/settings?tab=withdrawals');
        alert('Withdrawal Request Submitted Successfully.');
      } else {
        alert(res.error || 'Withdrawal failed. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBankSubmit = async () => {
    setBankError('');
    if (bankEditPin !== currentUser?.withdrawalPin) {
      setBankError('Security PIN mismatch.');
      return;
    }
    if (!accountNumber || !ifscCode || !holderName || !bankName || !upiID) {
      setBankError('Please fill all details (Account, IFSC, Bank Name, UPI).');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await updateBankDetails({
        accountNumber,
        bankName,
        ifscCode,
        holderName,
        upiId: upiID,
        branchName
      }, bankEditPin);
      
      if (res.success) {
        setMode('withdraw');
        alert('Withdrawal details updated and locked successfully!');
      } else {
        setBankError(res.error || 'Failed to update bank details.');
      }
    } catch (err) {
      setBankError('Failed to update withdrawal details.');
    } finally {
      setIsSubmitting(false);
    }
  };  return (
    <motion.div 
      initial={{ opacity: 0 }} 
      animate={{ opacity: 1 }} 
      className="min-h-screen pb-24 bg-[#FCFCFC]"
    >
      <div className="max-w-xl mx-auto px-6 pt-10">
        <div className="space-y-8">
          {/* Header */}
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Wallet Operations</h1>

          {/* Unified Tab Switcher */}
          <div className="bg-[#F4F4F4] p-1.5 rounded-[24px] flex items-center shadow-inner">
            <button 
              onClick={() => setMode('deposit')}
              className={`flex-1 flex items-center justify-center gap-2 py-4 rounded-[20px] transition-all duration-300 ${mode === 'deposit' ? 'bg-vivo-yellow text-gray-900 shadow-xl' : 'text-slate-400 hover:text-slate-600'}`}
            >
              <Plus size={18} />
              <span className="text-sm font-black uppercase tracking-widest">Deposit</span>
            </button>
            <button 
              onClick={() => setMode('withdraw')}
              className={`flex-1 flex items-center justify-center gap-2 py-4 rounded-[20px] transition-all duration-300 ${mode === 'withdraw' ? 'bg-vivo-yellow text-gray-900 shadow-xl' : 'text-slate-400 hover:text-slate-600'}`}
            >
              <Minus size={18} />
              <span className="text-sm font-black uppercase tracking-widest">Withdraw</span>
            </button>
            <button 
              onClick={() => setMode('bank')}
              className={`flex-1 flex items-center justify-center gap-2 py-4 rounded-[20px] transition-all duration-300 ${mode === 'bank' ? 'bg-vivo-yellow text-gray-900 shadow-xl' : 'text-slate-400 hover:text-slate-600'}`}
            >
              <Building size={18} />
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-black uppercase tracking-widest">Bank</span>
                {(currentUser?.bankDetails?.accountNumber || currentUser?.bankDetails?.upiId) && (
                  <Lock size={12} className="text-slate-900/40" />
                )}
              </div>
            </button>
          </div>

          {/* Balance Card (Only for Withdraw) */}
          {mode === 'withdraw' && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-10 bg-white border border-slate-100 rounded-[32px] shadow-sm text-center relative overflow-hidden"
            >
              <div className="relative z-10 flex flex-col items-center">
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400 mb-2">Available Balance</p>
                <div className="text-5xl font-serif italic font-black text-slate-900">₹{(balance || 0).toLocaleString()}</div>
                
                {currentUser?.giftBalance && currentUser.giftBalance > 0 && (
                  <div className="mt-4 flex items-center gap-2 bg-amber-50 px-4 py-2 rounded-xl border border-amber-100">
                    <span className="text-[9px] font-black text-amber-600 uppercase tracking-widest leading-none">Gift: ₹{currentUser.giftBalance.toLocaleString()}</span>
                  </div>
                )}
              </div>
              {/* Background Accent */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-slate-50 rounded-full -mr-16 -mt-16 z-0" />
            </motion.div>
          )}

          {/* Content Areas */}
          <div className="space-y-6">
            {mode === 'deposit' ? (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                {rechargeStep === 1 ? (
                  <div className="space-y-8">
                    {/* Amount Input */}
                    <div className="space-y-3">
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">Amount (INR)</label>
                      <div className="bg-[#F8F9FA] rounded-[20px] border border-slate-200 overflow-hidden focus-within:border-blue-600 focus-within:ring-4 focus-within:ring-blue-600/5 transition-all">
                        <div className="flex items-center px-6">
                          <span className="text-2xl font-serif italic font-black text-slate-300">₹</span>
                          <input 
                            type="number" 
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            placeholder="0.00" 
                            className="w-full py-8 px-4 bg-transparent border-none focus:ring-0 text-3xl font-serif italic font-black text-slate-900 placeholder:text-slate-200"
                          />
                        </div>
                      </div>
                    </div>

                    <button 
                      onClick={() => {
                        if (!amount || parseFloat(amount) < 500) {
                          alert('Minimum Deposit amount: ₹500');
                          return;
                        }
                        setRechargeStep(2);
                      }}
                      className="w-full bg-vivo-yellow text-gray-900 py-6 rounded-[20px] font-black uppercase tracking-[0.4em] text-[12px] shadow-2xl shadow-vivo-yellow/20 hover:scale-[1.01] active:scale-95 transition-all"
                    >
                      Next Step
                    </button>
                  </div>
                ) : (
                  <div className="space-y-8">
                    <button 
                      onClick={() => setRechargeStep(1)}
                      className="flex items-center gap-2 text-[10px] font-black uppercase text-slate-400 hover:text-slate-900 transition-colors"
                    >
                      <ChevronLeft size={16} />
                      Edit Amount
                    </button>

                    {/* UPI Card */}
                    <div className="bg-white border border-yellow-100 p-6 rounded-[24px] relative overflow-hidden shadow-sm">
                      <div className="space-y-1">
                        <p className="text-[9px] font-black uppercase text-vivo-yellow tracking-widest opacity-80">UPI ID FOR PAYMENT</p>
                        <p className="text-lg font-black text-slate-900 tracking-tight">manoj129@fam</p>
                      </div>
                      <button 
                        onClick={() => {
                          navigator.clipboard.writeText('manoj129@fam');
                          setIsCopied(true);
                          setTimeout(() => setIsCopied(false), 2000);
                        }}
                        className="absolute top-1/2 -translate-y-1/2 right-6 p-4 bg-vivo-yellow rounded-2xl shadow-sm border border-vivo-yellow text-gray-900"
                      >
                        {isCopied ? <Check size={18} className="text-emerald-700" /> : <Copy size={18} />}
                      </button>
                      <p className="mt-3 text-[9px] font-bold text-vivo-yellow/80 uppercase tracking-tight">
                        Copy UPI ID and make payment. Amount: ₹{amount}
                      </p>
                    </div>

                    {/* UTR Input */}
                    <div className="space-y-3">
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">12-Digit UTR Number</label>
                      <div className="bg-[#F4F4F4] rounded-[20px] px-6 py-5">
                        <input 
                          type="text" 
                          inputMode="numeric"
                          maxLength={12}
                          value={utr}
                          onChange={(e) => setUtr(e.target.value.replace(/\D/g, ''))}
                          placeholder="Enter 12 digit UTR" 
                          className="w-full bg-transparent border-none focus:ring-0 text-sm font-black text-slate-900 placeholder:text-slate-400 tracking-widest uppercase"
                        />
                      </div>
                    </div>

                    {/* Screenshot Upload */}
                    <div className="space-y-3">
                      <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">Payment Screenshot</label>
                      <label className="relative flex flex-col items-center justify-center w-full h-44 border-2 border-dashed border-[#E3E3E3] rounded-[24px] cursor-pointer hover:bg-slate-50 transition-all overflow-hidden group bg-white">
                        {screenshot ? (
                          <div className="absolute inset-0 w-full h-full">
                            <img src={screenshot} alt="Payment" className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                              <RefreshCw size={24} className="text-white animate-spin-slow" />
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center gap-3">
                            <div className="p-3 bg-slate-50 rounded-full text-slate-400 group-hover:text-blue-600 transition-colors">
                              <Upload size={24} />
                            </div>
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Choose Image</p>
                          </div>
                        )}
                        <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} />
                      </label>
                    </div>

                    {/* Submit */}
                    <button 
                      onClick={handleAction}
                      disabled={isSubmitting || !utr || utr.length !== 12 || !screenshot}
                      className="w-full bg-vivo-yellow text-gray-900 py-6 rounded-[20px] font-black uppercase tracking-[0.4em] text-[12px] shadow-2xl shadow-vivo-yellow/20 hover:scale-[1.01] active:scale-95 transition-all disabled:opacity-50 disabled:grayscale"
                    >
                      {isSubmitting ? 'Processing...' : 'Submit Deposit'}
                    </button>
                  </div>
                )}

                {/* Footer Notes */}
                <div className="space-y-4 pt-4">
                  <p className="text-[10px] text-slate-400 font-medium leading-relaxed italic text-center px-6">
                    The deposit will be credited within 2 minutes. In some cases, it may take up to 30 minutes. Please wait.
                  </p>
                  <div className="flex justify-center">
                    <a 
                      href="https://t.me/Radika_Raman" 
                      target="_blank" 
                      rel="noreferrer"
                      className="flex items-center gap-2 text-[10px] font-black text-blue-600 uppercase tracking-widest hover:text-slate-900 transition-all"
                    >
                      <MessageCircle size={14} />
                      Telegram Support - @Radika_Raman
                    </a>
                  </div>
                </div>
              </div>
            ) : mode === 'withdraw' ? (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                {/* Withdrawal Logic */}
                <div className="p-8 bg-white rounded-[32px] border border-slate-100 shadow-sm space-y-6">
                  <div className="flex items-center justify-between">
                    <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Withdraw From</p>
                    <div className="flex bg-slate-50 p-1 rounded-xl">
                      <div className="px-4 py-2 rounded-lg text-[8px] font-black uppercase tracking-[0.2em] bg-white text-blue-600 shadow-sm">
                        Wallet Balance
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Target Payout</p>
                    <div className="flex bg-slate-50 p-1 rounded-xl">
                      <button 
                        onClick={() => setPayoutMethod('BANK')}
                        className={`px-4 py-2 rounded-lg text-[8px] font-black uppercase tracking-[0.2em] transition-all ${payoutMethod === 'BANK' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400'}`}
                      >
                        Bank
                      </button>
                      <button 
                        onClick={() => setPayoutMethod('UPI')}
                        className={`px-4 py-2 rounded-lg text-[8px] font-black uppercase tracking-[0.2em] transition-all ${payoutMethod === 'UPI' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400'}`}
                      >
                        UPI
                      </button>
                    </div>
                  </div>
                  <div className="bg-[#F8F9FA] p-5 rounded-[20px] flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-white border border-slate-100 flex items-center justify-center text-slate-400 shadow-sm">
                      {payoutMethod === 'UPI' ? <span className="font-black italic text-[10px] text-blue-600">UPI</span> : <Building size={18} className="text-blue-600" />}
                    </div>
                    <div>
                      <p className="text-sm font-black text-slate-900 truncate max-w-[200px]">{payoutMethod === 'UPI' ? currentUser?.bankDetails?.upiId : currentUser?.bankDetails?.bankName || 'Not Linked'}</p>
                      <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                        {payoutMethod === 'UPI' ? 'Direct UPI Settlement' : 'Bank Account Settlement'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">Withdrawal Amount (Min ₹150)</label>
                  <div className="bg-[#F8F9FA] rounded-[20px] border border-slate-200 overflow-hidden px-6">
                    <div className="flex items-center">
                      <span className="text-2xl font-serif italic font-black text-slate-300">₹</span>
                      <input 
                        type="number" 
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder="0.00" 
                        className="w-full py-8 px-4 bg-transparent border-none focus:ring-0 text-3xl font-serif italic font-black text-slate-900 placeholder:text-slate-200"
                      />
                    </div>
                  </div>
                </div>

                {showPinDialog ? (
                  <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="bg-blue-50 border border-blue-100 p-6 rounded-[24px]">
                      <label className="text-[10px] font-black uppercase tracking-[0.4em] text-blue-600 mb-3 block text-center">Verify 6-Digit PIN</label>
                      <input 
                        type="password" 
                        inputMode="numeric"
                        maxLength={6}
                        value={withdrawalPin}
                        onChange={(e) => setWithdrawalPinInput(e.target.value.replace(/\D/g, ''))}
                        placeholder="••••••" 
                        className="w-full bg-white border-none rounded-[16px] py-6 text-center text-4xl font-black text-slate-900 tracking-[1em] focus:ring-2 focus:ring-blue-600/20"
                      />
                    </div>
                    <div className="flex gap-4">
                      <button onClick={() => setShowPinDialog(false)} className="flex-1 bg-white border border-slate-100 py-6 rounded-[20px] font-black uppercase text-[10px] tracking-widest text-slate-400">Back</button>
                      <button 
                        onClick={handleWithdrawalRequestSubmit}
                        disabled={isSubmitting || withdrawalPin.length !== 6}
                        className="flex-[2] bg-vivo-yellow text-gray-900 py-6 rounded-[20px] font-black uppercase tracking-[0.4em] text-[12px] shadow-2xl shadow-vivo-yellow/20"
                      >
                        {isSubmitting ? 'Authorizing...' : 'Request Payout'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button 
                    onClick={handleAction}
                    className="w-full bg-vivo-yellow text-gray-900 py-6 rounded-[20px] font-black uppercase tracking-[0.4em] text-[12px] shadow-2xl shadow-vivo-yellow/20"
                  >
                    Submit Withdrawal
                  </button>
                )}

                {/* Withdrawal Fee Table & Instructions */}
                <div className="space-y-8 pt-10 border-t border-slate-100">
                  <div className="space-y-4">
                    <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-900 text-center">VIP Withdrawal Fee Table</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {vipLevels.map((v) => (
                        <div key={v.level} className={`p-4 rounded-2xl border transition-all duration-500 ${activeVip.level === v.level ? 'bg-vivo-yellow border-transparent text-gray-900 shadow-xl' : 'bg-white border-slate-100 text-slate-900 opacity-60'}`}>
                          <p className="text-[8px] font-black uppercase tracking-widest opacity-60">VIP-{v.level}</p>
                          <p className="text-xl font-serif italic font-black">{v.fee * 100}%</p>
                          <p className="text-[8px] font-black uppercase tracking-tighter opacity-40">Tax</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white border border-slate-100 rounded-[32px] p-8 space-y-6 shadow-sm">
                    <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-900">Withdrawal Guidelines</h3>
                    <ul className="space-y-4">
                      {[
                        'Minimum withdrawal ₹150 — Maximum ₹50,000 per request.',
                        'Withdrawal fee is based on your VIP level (shown above).',
                        'Withdrawals are available 24/7.',
                        'Processing time: Typically 30-60 minutes. Maximum 24 hours.',
                        'You must have at least one active investment to withdraw.',
                        'Only one withdrawal request is allowed at a time.',
                        'If your withdrawal is not processed within 48 hours, please contact support.'
                      ].map((text, i) => (
                        <li key={i} className="flex gap-4 text-[10px] text-slate-400 leading-relaxed font-black uppercase tracking-widest italic group">
                          <div className="flex-none w-5 h-5 bg-vivo-yellow text-gray-900 rounded-full flex items-center justify-center text-[8px] font-black shadow-lg shadow-vivo-yellow/20">{i+1}</div>
                          {text}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ) : (
                <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                  {currentUser?.bankDetails?.accountNumber || currentUser?.bankDetails?.upiId ? (
                    <div className="bg-white border border-slate-100 rounded-[32px] p-8 space-y-8 shadow-sm text-center">
                      <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto shadow-sm">
                        <Lock size={24} />
                      </div>
                      <div className="space-y-2">
                        <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight">Financial Profile Locked</h3>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] leading-relaxed italic px-4">
                          Your banking details are secured. To modify, please contact official support for identity verification.
                        </p>
                      </div>
                      <div className="pt-4 divide-y divide-slate-50">
                        <div className="py-4 flex items-center justify-between">
                          <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest">Payout Identity</span>
                          <span className="text-xs font-black text-slate-900 uppercase tracking-widest leading-none truncate max-w-[150px]">{currentUser.bankDetails.holderName}</span>
                        </div>
                        <div className="py-4 flex flex-col gap-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest text-left">Bank Name</span>
                            <span className="text-xs font-black text-blue-600 uppercase tracking-widest text-right">{currentUser.bankDetails.bankName}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest text-left">A/C Number</span>
                            <span className="text-xs font-black text-slate-900 uppercase tracking-widest text-right">•••• {currentUser.bankDetails.accountNumber.slice(-4)}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest text-left">UPI ID</span>
                            <span className="text-xs font-black text-slate-900 tracking-tight text-right italic">{currentUser.bankDetails.upiId}</span>
                          </div>
                        </div>
                      </div>
                      <a 
                        href="https://t.me/Radika_Raman" 
                        target="_blank" 
                        rel="noreferrer"
                        className="w-full bg-slate-900 text-white py-5 rounded-2xl font-black uppercase text-[10px] tracking-[0.3em] shadow-lg flex items-center justify-center gap-2"
                      >
                        <MessageCircle size={14} />
                        Request Modification
                      </a>
                    </div>
                  ) : (
                    <div className="bg-white border border-slate-100 rounded-[32px] p-8 space-y-8 shadow-sm">
                      <div className="space-y-1 text-center">
                        <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight">Bank Details</h3>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] leading-relaxed italic">Add your bank and UPI details for withdrawal.</p>
                      </div>
                      
                      <div className="space-y-5">
                        <div>
                          <label className="text-[9px] font-black uppercase text-slate-400 ml-2 mb-2 block">Holder Name</label>
                          <input type="text" value={holderName} onChange={(e) => setHolderName(e.target.value)} placeholder="FULL NAME" className="w-full bg-[#F8F9FA] border-none rounded-2xl py-4 px-6 text-xs font-black text-slate-900 uppercase tracking-widest focus:ring-2 focus:ring-blue-600/10" />
                        </div>

                        <div>
                          <label className="text-[9px] font-black uppercase text-slate-400 ml-2 mb-2 block">Account Number</label>
                          <input type="text" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))} placeholder="AC NO" className="w-full bg-[#F8F9FA] border-none rounded-2xl py-4 px-6 text-xs font-black text-slate-900 uppercase tracking-widest focus:ring-2 focus:ring-blue-600/10" />
                        </div>

                        <div>
                          <label className="text-[9px] font-black uppercase text-slate-400 ml-2 mb-2 block">IFSC Code</label>
                          <div className="relative">
                            <input type="text" value={ifscCode} onChange={(e) => setIfscCode(e.target.value.toUpperCase().slice(0, 11))} placeholder="IFSC" className="w-full bg-[#F8F9FA] border-none rounded-2xl py-4 px-6 text-xs font-black text-slate-900 uppercase tracking-widest focus:ring-2 focus:ring-blue-600/10" />
                            {isIfscLoading && (
                              <div className="absolute right-4 top-1/2 -translate-y-1/2">
                                <RefreshCw size={14} className="animate-spin opacity-40 text-blue-600" />
                              </div>
                            )}
                          </div>
                        </div>

                        {branchName && (
                          <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-100/50 flex justify-between gap-4">
                            <div>
                              <p className="text-[8px] font-black uppercase text-blue-400 tracking-widest">Branch</p>
                              <p className="text-[10px] font-black text-slate-900 uppercase">{branchName}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-[8px] font-black uppercase text-blue-400 tracking-widest">Bank</p>
                              <p className="text-[10px] font-black text-blue-600 uppercase">{bankName}</p>
                            </div>
                          </div>
                        )}

                        <div>
                          <label className="text-[9px] font-black uppercase text-slate-400 ml-2 mb-2 block">Bank Name</label>
                          <input 
                            type="text" 
                            value={bankName} 
                            onChange={(e) => setBankName(e.target.value)} 
                            placeholder="BANK NAME" 
                            readOnly={!!bankName && ifscCode.length === 11}
                            className={`w-full bg-[#F8F9FA] border-none rounded-2xl py-4 px-6 text-xs font-black text-slate-900 uppercase tracking-widest focus:ring-2 focus:ring-blue-600/10 ${!!bankName && ifscCode.length === 11 ? 'opacity-50 cursor-not-allowed' : ''}`} 
                          />
                        </div>

                        <div>
                          <label className="text-[9px] font-black uppercase text-slate-400 ml-2 mb-2 block">UPI ID</label>
                          <input type="text" value={upiID} onChange={(e) => setUpiID(e.target.value)} placeholder="username@bank" className="w-full bg-[#F8F9FA] border-none rounded-2xl py-4 px-6 text-xs font-black text-slate-900 uppercase tracking-widest focus:ring-2 focus:ring-blue-600/10" />
                        </div>

                        <div className="pt-4 border-t border-slate-50">
                          <label className="text-[9px] font-black uppercase text-slate-400 ml-2 mb-2 block">Confirm PIN</label>
                          <input type="password" maxLength={6} value={bankEditPin} onChange={(e) => setBankEditPin(e.target.value)} placeholder="••••••" className="w-full bg-[#F8F9FA] border-none rounded-2xl py-4 text-center text-xl font-black text-slate-900 tracking-[0.5em] focus:ring-2 focus:ring-blue-600/10" />
                        </div>
                        
                        {bankError && (
                          <motion.div 
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="bg-rose-50 border border-rose-100 p-4 rounded-2xl"
                          >
                            <p className="text-[10px] font-black text-rose-500 uppercase tracking-widest text-center italic">{bankError}</p>
                          </motion.div>
                        )}
                        
                        <button onClick={handleBankSubmit} disabled={isSubmitting} className="w-full bg-slate-900 text-white py-5 rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl disabled:opacity-50">
                          {isSubmitting ? 'Verifying...' : 'Bind Details'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
