import React from 'react';
import { motion } from 'motion/react';
import { 
  Trash2, 
  CreditCard, 
  RefreshCw, 
  Check, 
  ShieldCheck, 
  ExternalLink, 
  Search, 
  Plus, 
  Edit, 
  Unlock, 
  Lock,
  UserX, 
  Users,
  Share2,
  RotateCcw,
  ArrowDownLeft,
  Gift,
  Copy,
  Save,
  Package,
  PackagePlus,
  ArrowUpRight,
  Sparkles,
  ArrowDownRight,
  ArrowRight,
  Smartphone,
  Zap
} from 'lucide-react';
import { useApp } from '../lib/store';
import { Asset, Transaction, TransactionType, User, WithdrawalRequest, DepositRequest, DepositStatus, WithdrawalStatus } from '../types';

export function AdminView() {
  const { 
    transactions, 
    marketAssets, 
    balance, 
    investments, 
    resetSystem,
    addAsset,
    updateAsset,
    removeAsset,
    depositRequests,
    withdrawalRequests,
    approveDeposit,
    rejectDeposit,
    updateWithdrawalStatus,
    updateUser,
    updateWithdrawalRequest,
    allUsers,
    register,
    promoCodes,
    redeemCodes,
    createPromoCode,
    claimPromoCode,
    deletePromoCode,
    createRedeemCode,
    deleteRedeemCode,
    deleteUser,
    processDailyIncomeManual,
    isAiAssistantEnabled,
    setAiAssistantEnabled,
    supportTickets,
    addSupportMessage,
    resolveSupportTicket,
    transferGiftToBalance,
    adminAddFunds,
  } = useApp();

  const handleRemoveUser = (userId: string, phone: string) => {
    if (confirm(`CRITICAL ACTION: Are you sure you want to PERMANENTLY DELETE user ${phone}? All assets, balances, and history will be wiped. This allows the user to register again as a new account.`)) {
      deleteUser(userId);
      setEditingUserId(null);
    }
  };

  const [activeTab, setActiveTab] = React.useState<'assets' | 'deposits' | 'withdrawals' | 'users' | 'promos' | 'redeems' | 'support'>('deposits');
  
  const scrollRefDepositsSuccess = React.useRef<HTMLDivElement>(null);
  const scrollRefDepositsRejected = React.useRef<HTMLDivElement>(null);
  const scrollRefWithdrawalsSuccess = React.useRef<HTMLDivElement>(null);
  const scrollRefWithdrawalsRejected = React.useRef<HTMLDivElement>(null);
  const scrollRefUsers = React.useRef<HTMLDivElement>(null);

  const scrollToBottom = (ref: React.RefObject<HTMLDivElement>) => {
    if (ref.current) {
      ref.current.scrollTo({
        top: ref.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  };

  const [newAsset, setNewAsset] = React.useState<Partial<Asset>>({
    symbol: '',
    name: '',
    price: 0,
    dailyIncome: 0,
    maxQuantity: 1,
    change24h: 0,
    type: 'Growth'
  });

  const depositStats = {
    total: (depositRequests || []).reduce((acc, r) => acc + r.amount, 0),
    totalCount: (depositRequests || []).length,
    pending: (depositRequests || []).filter(r => r.status === DepositStatus.PENDING).reduce((acc, r) => acc + r.amount, 0),
    pendingCount: (depositRequests || []).filter(r => r.status === DepositStatus.PENDING).length,
    success: (depositRequests || []).filter(r => r.status === DepositStatus.SUCCESS).reduce((acc, r) => acc + r.amount, 0),
    successCount: (depositRequests || []).filter(r => r.status === DepositStatus.SUCCESS).length,
  };

  const withdrawalStats = {
    total: (withdrawalRequests || []).reduce((acc, r) => acc + r.amount, 0),
    totalCount: (withdrawalRequests || []).length,
    pending: (withdrawalRequests || []).filter(r => r.status === WithdrawalStatus.PENDING || r.status === WithdrawalStatus.PROCESSING).reduce((acc, r) => acc + r.amount, 0),
    pendingCount: (withdrawalRequests || []).filter(r => r.status === WithdrawalStatus.PENDING || r.status === WithdrawalStatus.PROCESSING).length,
    success: (withdrawalRequests || []).filter(r => r.status === WithdrawalStatus.SUCCESS).reduce((acc, r) => acc + r.amount, 0),
    successCount: (withdrawalRequests || []).filter(r => r.status === WithdrawalStatus.SUCCESS).length,
  };

  const platformStats = {
    accountBalance: (allUsers || []).reduce((acc, u) => acc + (u.balance || 0), 0),
    totalGiftBalance: (allUsers || []).reduce((acc, u) => acc + (u.giftBalance || 0), 0),
    totalUsers: (allUsers || []).length,
    totalReferrals: (allUsers || []).filter(u => u.referredBy && u.referredBy !== 'system').length,
    totalDeposit: (depositRequests || []).filter(r => r.status === DepositStatus.SUCCESS).reduce((acc, r) => acc + r.amount, 0),
    totalWithdrawal: (withdrawalRequests || []).filter(r => r.status === WithdrawalStatus.SUCCESS).reduce((acc, r) => acc + r.amount, 0),
    totalInvested: (allUsers || []).reduce((acc, u) => {
      const userInvestments = u.investments || [];
      return acc + userInvestments.reduce((sum, inv) => sum + (inv.shares * inv.averagePrice), 0);
    }, 0),
    totalDailyIncome: (allUsers || []).reduce((acc, u) => {
      const userInvestments = u.investments || [];
      return acc + userInvestments.reduce((sum, inv) => sum + (inv.dailyIncome || 0), 0);
    }, 0),
  };

  const handleManualIncome = () => {
    const res = processDailyIncomeManual();
    if (res.success) {
      alert(`Manual income processing complete. ${res.count} investment yields were verified and credited for today.`);
    }
  };

  const [editingUserId, setEditingUserId] = React.useState<string | null>(null);
  const [editUserData, setEditUserData] = React.useState<Partial<User>>({});
  const [editingWithdrawalId, setEditingWithdrawalId] = React.useState<string | null>(null);
  const [editWithdrawalData, setEditWithdrawalData] = React.useState<Partial<WithdrawalRequest>>({});
  const [searchTerm, setSearchTerm] = React.useState('');
  const [supportSearch, setSupportSearch] = React.useState('');
  const [selectedTicketId, setSelectedTicketId] = React.useState<string | null>(null);
  const [ticketMessage, setTicketMessage] = React.useState('');
  const [depositSearch, setDepositSearch] = React.useState('');
  const [withdrawalSearch, setWithdrawalSearch] = React.useState('');
  const [showAddUser, setShowAddUser] = React.useState(false);
  const [newUserForm, setNewUserForm] = React.useState({ phone: '', password: '', pin: '' });
  const [selectedDepositRequest, setSelectedDepositRequest] = React.useState<DepositRequest | null>(null);
  const [isFetchingBank, setIsFetchingBank] = React.useState(false);
  const [rejectionRequestId, setRejectionRequestId] = React.useState<string | null>(null);
  const [rejectionType, setRejectionType] = React.useState<'deposit' | 'withdrawal' | null>(null);
  const [rejectionReasonInput, setRejectionReasonInput] = React.useState('');
  const [successWithdrawalId, setSuccessWithdrawalId] = React.useState<string | null>(null);
  const [successUTR, setSuccessUTR] = React.useState('');
  const [editingAssetSymbol, setEditingAssetSymbol] = React.useState<string | null>(null);
  const [transferAmount, setTransferAmount] = React.useState<number>(0);
  const [taxPercent, setTaxPercent] = React.useState<number>(18);
  const [payingWithdrawalId, setPayingWithdrawalId] = React.useState<string | null>(null);
  const [adminAddAmount, setAdminAddAmount] = React.useState<number>(0);
  const [adminAddReason, setAdminAddReason] = React.useState<string>('');

  const getUPIUrl = (r: WithdrawalRequest, appPrefix?: string) => {
    const amount = r.receivedAmount;
    const name = r.bankDetails.holderName;
    let pa = '';
    
    if (r.payoutMethod === 'UPI' && r.bankDetails.upiId) {
      pa = r.bankDetails.upiId;
    } else {
      pa = `${r.bankDetails.accountNumber}@${r.bankDetails.ifscCode}.ifsc.npci`;
    }
    
    const params = new URLSearchParams({
      pa: pa,
      pn: name,
      am: amount.toString(),
      cu: 'INR',
      tn: `Payout Ref: ${r.id.slice(-8)}`
    });

    const baseUrl = params.toString();
    if (appPrefix) return `${appPrefix}pay?${baseUrl}`;
    return `upi://pay?${baseUrl}`;
  };

  const handleConfirmSuccess = () => {
    if (!successWithdrawalId || !successUTR) return;
    updateWithdrawalStatus(successWithdrawalId, WithdrawalStatus.SUCCESS, undefined, successUTR);
    setSuccessWithdrawalId(null);
    setSuccessUTR('');
  };

  const fetchBankData = async (ifsc: string, callback: (data: { bank: string, branch: string }) => void) => {
    if (ifsc.length !== 11) return;
    
    setIsFetchingBank(true);
    try {
      const response = await fetch(`https://ifsc.razorpay.com/${ifsc.toUpperCase()}`);
      if (response.ok) {
        const data = await response.json();
        callback({
          bank: data.BANK || '',
          branch: data.BRANCH || ''
        });
      }
    } catch (error) {
      console.error('Error fetching bank details:', error);
    } finally {
      setIsFetchingBank(false);
    }
  };

  // Promo Code State
  const [pCode, setPCode] = React.useState('');
  const [pAmount, setPAmount] = React.useState(0);
  const [pIsRandom, setPIsRandom] = React.useState(false);
  const [pMinAmount, setPMinAmount] = React.useState(0);
  const [pMaxAmount, setPMaxAmount] = React.useState(0);
  const [pMinVipLevel, setPMinVipLevel] = React.useState(0);
  const [pMaxClaims, setPMaxClaims] = React.useState(1);
  const [pExpiresAt, setPExpiresAt] = React.useState('');
  const [pError, setPError] = React.useState('');
  const [pSuccess, setPSuccess] = React.useState('');

  const handleCreatePromo = (e: React.FormEvent) => {
    e.preventDefault();
    setPError('');
    setPSuccess('');
    
    if (!pCode || (pAmount <= 0 && !pIsRandom) || pMaxClaims <= 0 || !pExpiresAt) {
      setPError('Please fill all fields correctly, including expiration date');
      return;
    }

    if (pIsRandom && (pMinAmount <= 0 || pMaxAmount <= 0 || pMinAmount >= pMaxAmount)) {
      setPError('Invalid random range. Min must be < Max and both > 0');
      return;
    }

    const res = createPromoCode(
      pCode, 
      pAmount, 
      pMaxClaims, 
      pExpiresAt, 
      pIsRandom, 
      pMinAmount, 
      pMaxAmount, 
      pMinVipLevel
    );
    if (res.success) {
      setPSuccess('Promo code created successfully!');
      setPCode('');
      setPAmount(0);
      setPIsRandom(false);
      setPMinAmount(0);
      setPMaxAmount(0);
      setPMinVipLevel(0);
      setPMaxClaims(1);
    } else {
      setPError(res.error || 'Failed to create promo code');
    }
  };

  // Redeem Code State
  const [rCode, setRCode] = React.useState('');
  const [rAmount, setRAmount] = React.useState(0);
  const [rIsRandom, setRIsRandom] = React.useState(false);
  const [rMinAmount, setRMinAmount] = React.useState(0);
  const [rMaxAmount, setRMaxAmount] = React.useState(0);
  const [rMinVipLevel, setRMinVipLevel] = React.useState(0);
  const [rMaxClaims, setRMaxClaims] = React.useState(1);
  const [rExpiresAt, setRExpiresAt] = React.useState('');
  const [rError, setRError] = React.useState('');
  const [rSuccess, setRSuccess] = React.useState('');

  const handleCreateRedeem = (e: React.FormEvent) => {
    e.preventDefault();
    setRError('');
    setRSuccess('');

    if (!rCode || (rAmount <= 0 && !rIsRandom) || rMaxClaims <= 0 || !rExpiresAt) {
      setRError('Please fill all fields correctly');
      return;
    }

    if (rIsRandom && (rMinAmount <= 0 || rMaxAmount <= 0 || rMinAmount >= rMaxAmount)) {
      setRError('Invalid random range. Min must be < Max and both > 0');
      return;
    }

    const res = createRedeemCode(
      rCode, 
      rAmount, 
      rMaxClaims, 
      rExpiresAt, 
      rIsRandom, 
      rMinAmount, 
      rMaxAmount, 
      rMinVipLevel
    );
    if (res.success) {
      setRSuccess('Redeem code minted successfully!');
      setRCode('');
      setRAmount(0);
      setRIsRandom(false);
      setRMinAmount(0);
      setRMaxAmount(0);
      setRMinVipLevel(0);
      setRMaxClaims(1);
      setRExpiresAt('');
    } else {
      setRError(res.error || 'Failed to mint redeem code');
    }
  };

  const handleAddAsset = () => {
    if (newAsset.symbol && newAsset.name && newAsset.price) {
      if (editingAssetSymbol) {
        updateAsset({
          ...newAsset,
          symbol: editingAssetSymbol, // Ensure symbol doesn't change
        } as Asset);
        setEditingAssetSymbol(null);
      } else {
        addAsset({
          ...newAsset,
          id: Math.random().toString(36).substr(2, 9),
        } as Asset);
      }
      setNewAsset({ symbol: '', name: '', price: 0, dailyIncome: 0, maxQuantity: 1, change24h: 0, type: 'Growth' });
    }
  };

  const handleUpdateWithdrawal = (id: string) => {
    updateWithdrawalRequest(id, editWithdrawalData);
    setEditingWithdrawalId(null);
  };

  const handleConfirmRejection = () => {
    if (!rejectionRequestId || !rejectionType) return;
    
    if (rejectionType === 'deposit') {
      rejectDeposit(rejectionRequestId, rejectionReasonInput);
    } else {
      updateWithdrawalStatus(rejectionRequestId, WithdrawalStatus.REJECTED, rejectionReasonInput);
    }
    
    setRejectionRequestId(null);
    setRejectionType(null);
    setRejectionReasonInput('');
  };

  const filterDeposits = (requests: DepositRequest[]) => {
    if (!depositSearch) return requests;
    const query = depositSearch.toLowerCase();
    return requests.filter(r => {
      const user = (allUsers || []).find(u => u.id === r.userId);
      return (
        r.id.toLowerCase().includes(query) ||
        r.utr.toLowerCase().includes(query) ||
        (user?.phone || '').toLowerCase().includes(query)
      );
    });
  };

  const filterWithdrawals = (requests: WithdrawalRequest[]) => {
    if (!withdrawalSearch) return requests;
    const query = withdrawalSearch.toLowerCase();
    return requests.filter(r => {
      const user = (allUsers || []).find(u => u.id === r.userId);
      return (
        r.id.toLowerCase().includes(query) ||
        (r.bankDetails.holderName || '').toLowerCase().includes(query) ||
        (r.bankDetails.accountNumber || '').toLowerCase().includes(query) ||
        (r.bankDetails.upiId || '').toLowerCase().includes(query) ||
        (user?.phone || '').toLowerCase().includes(query)
      );
    });
  };

  const handleSendMessage = (ticketId: string) => {
    if (!ticketMessage.trim()) return;
    addSupportMessage(ticketId, ticketMessage, false); // Admin message is not AI
    setTicketMessage('');
  };

  const pendingDeposits = filterDeposits((depositRequests || []).filter(r => r.status === DepositStatus.PENDING)).reverse();
  const successDeposits = filterDeposits((depositRequests || []).filter(r => r.status === DepositStatus.SUCCESS));
  const rejectedDeposits = filterDeposits((depositRequests || []).filter(r => r.status === DepositStatus.REJECTED || r.status === DepositStatus.FAILED));
  const pendingWithdrawals = filterWithdrawals((withdrawalRequests || []).filter(r => 
    r.status === WithdrawalStatus.PENDING || 
    r.status === WithdrawalStatus.PROCESSING ||
    r.status === WithdrawalStatus.BANK_PROCESSING
  )).reverse();
  const successWithdrawals = filterWithdrawals((withdrawalRequests || []).filter(r => r.status === WithdrawalStatus.SUCCESS));
  const rejectedWithdrawals = filterWithdrawals((withdrawalRequests || []).filter(r => r.status === WithdrawalStatus.REJECTED || r.status === WithdrawalStatus.FAILED));

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    alert(`Copied ID: ${text}`);
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6 sm:space-y-12 pb-24"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 bg-white border border-gray-100 p-8 sm:p-12 rounded-[56px] relative overflow-hidden shadow-xl">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-slate-100 rounded-full blur-[100px] -mr-40 -mt-40"></div>
        
        <div className="relative z-10">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-500 mb-2 italic">System Control</p>
          <h2 className="text-4xl sm:text-5xl font-serif italic font-black text-gray-900 tracking-tighter leading-none">System Administration</h2>
          <p className="text-sm font-bold text-gray-400 mt-4 uppercase tracking-[0.1em] max-w-sm leading-relaxed">Manage users, verify transactions, and override account details.</p>
        </div>

        <div className="relative z-10 flex flex-col sm:flex-row gap-4">
          <button 
            onClick={handleManualIncome}
            className="group flex items-center justify-center gap-3 bg-emerald-50 text-emerald-600 px-8 py-5 rounded-[28px] text-xs font-black uppercase tracking-widest hover:bg-emerald-600 hover:text-white transition-all shadow-xl shadow-emerald-500/10 active:scale-95"
          >
            <RotateCcw size={20} className="group-hover:rotate-180 transition-transform duration-700" /> 
            Force Credit Today's Income
          </button>
          <button 
            onClick={() => {
              if (confirm('Are you sure you want to reset the entire system? This will clear all transactions, balance, and portfolios.')) {
                resetSystem();
              }
            }}
            className="flex items-center justify-center gap-3 bg-rose-50 text-rose-600 px-8 py-5 rounded-[28px] text-xs font-black uppercase tracking-widest hover:bg-rose-600 hover:text-white transition-all shadow-xl shadow-rose-500/10 active:scale-95"
          >
            <Trash2 size={20} /> 
            Purge Database
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {[
          { label: 'Total Users', value: platformStats.totalUsers, color: 'blue', icon: Users, isCurrency: false },
          { label: 'Referral Count', value: platformStats.totalReferrals, color: 'indigo', icon: Share2, isCurrency: false },
          { label: 'Platform Balance', value: platformStats.accountBalance, color: 'indigo', icon: CreditCard, isCurrency: true },
          { label: 'Total Gift Amount', value: platformStats.totalGiftBalance, color: 'indigo', icon: Gift, isCurrency: true },
          { label: 'Total Deposits', value: platformStats.totalDeposit, color: 'emerald', icon: ArrowDownLeft, isCurrency: true },
          { label: 'Total Withdrawals', value: platformStats.totalWithdrawal, color: 'rose', icon: ExternalLink, isCurrency: true },
          { label: 'Total Invested', value: platformStats.totalInvested, color: 'blue', icon: ShieldCheck, isCurrency: true },
          { label: 'Total Daily Income', value: platformStats.totalDailyIncome, color: 'amber', icon: Gift, isCurrency: true },
        ].map((stat, i) => (
          <motion.div 
            key={i}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.1 }}
            className={`p-6 rounded-[32px] flex flex-col gap-3 group transition-all shadow-sm ${stat.color === 'rose' ? 'bg-slate-900 text-white border-transparent' : 'bg-white border-gray-100 hover:border-vivo-blue/40'}`}
          >
             <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-inner border ${stat.color === 'rose' ? 'bg-white/10 text-white border-white/20' : 'bg-gray-50 text-vivo-blue border-gray-100'}`}>
               <stat.icon size={20} />
             </div>
             <div>
               <p className={`text-[10px] font-black uppercase tracking-widest mb-1 ${stat.color === 'rose' ? 'text-white/40' : 'text-gray-400'}`}>{stat.label}</p>
               <p className={`text-2xl font-serif font-black italic ${stat.color === 'rose' ? 'text-white' : 'text-vivo-blue'}`}>
                 {stat.isCurrency ? '₹' : ''}{stat.value.toLocaleString()}
               </p>
             </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        {/* Detailed Deposit Stats */}
        <div className="space-y-6">
          <div className="flex items-center gap-4 px-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400 border border-emerald-500/20">
              <ArrowDownLeft size={16} />
            </div>
            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-900">Deposit Statistics</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-gray-100 p-8 rounded-[40px] shadow-sm relative overflow-hidden group">
              <div className="absolute -bottom-4 -right-4 w-12 h-12 bg-gray-50 rounded-full opacity-50 group-hover:scale-150 transition-transform"></div>
              <p className="text-[9px] font-black uppercase text-gray-400 mb-2 tracking-widest">Total Deposits</p>
              <p className="text-3xl font-serif font-black italic text-gray-900">₹{depositStats.total.toLocaleString()}</p>
              <p className="text-[8px] font-black uppercase text-gray-300 mt-4 tracking-tighter">{depositStats.totalCount} Requests</p>
            </div>
            <div className="bg-amber-50 border border-amber-100 p-8 rounded-[40px] shadow-sm relative overflow-hidden group text-amber-600">
              <div className="absolute -bottom-4 -right-4 w-12 h-12 bg-amber-500/10 rounded-full opacity-50 group-hover:scale-150 transition-transform"></div>
              <p className="text-[9px] font-black uppercase text-amber-500/60 mb-2 tracking-widest">Pending Deposits</p>
              <p className="text-3xl font-serif font-black italic">₹{depositStats.pending.toLocaleString()}</p>
              <p className="text-[8px] font-black uppercase text-amber-500/40 mt-4 tracking-tighter">{depositStats.pendingCount} Pending</p>
            </div>
            <div className="bg-emerald-50 border border-emerald-100 p-8 rounded-[40px] shadow-sm relative overflow-hidden group text-emerald-600">
              <div className="absolute -bottom-4 -right-4 w-12 h-12 bg-emerald-500/10 rounded-full opacity-50 group-hover:scale-150 transition-transform"></div>
              <p className="text-[9px] font-black uppercase text-emerald-500/60 mb-2 tracking-widest">Approved Deposits</p>
              <p className="text-3xl font-serif font-black italic">₹{depositStats.success.toLocaleString()}</p>
              <p className="text-[8px] font-black uppercase text-emerald-500/40 mt-4 tracking-tighter">{depositStats.successCount} Approved</p>
            </div>
          </div>
        </div>

        {/* Detailed Withdrawal Stats */}
        <div className="space-y-6">
          <div className="flex items-center gap-4 px-2">
            <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-900 border border-slate-200">
              <CreditCard size={16} />
            </div>
            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-900">Withdrawal Statistics</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-gray-100 p-8 rounded-[40px] shadow-sm relative overflow-hidden group">
              <div className="absolute -bottom-4 -right-4 w-12 h-12 bg-gray-50 rounded-full opacity-50 group-hover:scale-150 transition-transform"></div>
              <p className="text-[9px] font-black uppercase text-gray-400 mb-2 tracking-widest">Total Withdrawals</p>
              <p className="text-3xl font-serif font-black italic text-gray-900">₹{withdrawalStats.total.toLocaleString()}</p>
              <p className="text-[8px] font-black uppercase text-gray-300 mt-4 tracking-tighter">{withdrawalStats.totalCount} Requests</p>
            </div>
            <div className="bg-amber-50 border border-amber-100 p-8 rounded-[40px] shadow-sm relative overflow-hidden group text-amber-600">
              <div className="absolute -bottom-4 -right-4 w-12 h-12 bg-amber-500/10 rounded-full opacity-50 group-hover:scale-150 transition-transform"></div>
              <p className="text-[9px] font-black uppercase text-amber-500/60 mb-2 tracking-widest">Pending Withdrawals</p>
              <p className="text-3xl font-serif font-black italic">₹{withdrawalStats.pending.toLocaleString()}</p>
              <p className="text-[8px] font-black uppercase text-amber-500/40 mt-4 tracking-tighter">{withdrawalStats.pendingCount} Processing</p>
            </div>
            <div className="bg-slate-900 border border-slate-800 p-8 rounded-[40px] shadow-sm relative overflow-hidden group text-white">
              <div className="absolute -bottom-4 -right-4 w-12 h-12 bg-white/5 rounded-full opacity-50 group-hover:scale-150 transition-transform"></div>
              <p className="text-[9px] font-black uppercase text-white/40 mb-2 tracking-widest">Approved Withdrawals</p>
              <p className="text-3xl font-serif font-black italic">₹{withdrawalStats.success.toLocaleString()}</p>
              <p className="text-[8px] font-black uppercase text-white/20 mt-4 tracking-tighter">{withdrawalStats.successCount} Completed</p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 bg-white p-2 rounded-[24px] w-full lg:w-fit overflow-x-auto no-scrollbar shadow-sm border border-gray-100">
        {[
          { id: 'deposits', label: 'Deposits', count: pendingDeposits.length },
          { id: 'withdrawals', label: 'Withdrawals', count: pendingWithdrawals.length },
          { id: 'assets', label: 'Plans', count: marketAssets.length },
          { id: 'users', label: 'Users', count: allUsers.length },
          { id: 'promos', label: 'Promo Codes', count: promoCodes.length },
          { id: 'redeems', label: 'Redeem Codes', count: (redeemCodes || []).length },
          { id: 'support', label: 'Support', count: (supportTickets || []).filter(t => t.status !== 'CLOSED').length },
        ].map((tab) => (
          <button 
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex-1 lg:flex-none px-8 py-4 rounded-[20px] text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap flex items-center gap-2 ${activeTab === tab.id ? 'bg-slate-900 text-white shadow-lg shadow-black/20 scale-105' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50 border border-transparent hover:border-gray-100'}`}
          >
            {tab.label} <span className={`text-[8px] px-2 py-0.5 rounded-full ${activeTab === tab.id ? 'bg-white/20' : 'bg-gray-100'}`}>{tab.count}</span>
          </button>
        ))}
      </div>

      {activeTab === 'deposits' ? (
        <div className="space-y-12 text-gray-900">
          {/* Search Bar */}
          <div className="bg-white border border-gray-100 p-2 rounded-3xl flex items-center gap-3 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-gray-50 flex items-center justify-center text-gray-400">
              <Search size={22} />
            </div>
            <input 
              type="text"
              placeholder="Search by ID, Phone, or UTR..."
              className="flex-1 bg-transparent border-none outline-none text-sm font-bold placeholder:text-gray-300"
              value={depositSearch}
              onChange={(e) => setDepositSearch(e.target.value)}
            />
            {depositSearch && (
              <button 
                onClick={() => setDepositSearch('')}
                className="px-4 py-2 text-[10px] font-black uppercase text-gray-400 hover:text-gray-900 transition-all"
              >
                Clear
              </button>
            )}
          </div>

          {/* Pending Section */}
          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-amber-500/10 text-amber-500 rounded-2xl flex items-center justify-center shadow-inner border border-amber-500/20">
                   <RefreshCw size={24} className="animate-spin-slow" />
                </div>
                <div>
                  <h3 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-amber-600">Pending Deposits</h3>
                  <p className="text-[10px] uppercase font-black tracking-[0.2em] text-gray-400">Needs Approval</p>
                </div>
              </div>
              <span className="bg-amber-50 text-amber-600 text-[10px] font-black px-6 py-2 rounded-full border border-amber-100 shadow-sm">{pendingDeposits.length} PENDING</span>
            </div>
  
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
              {pendingDeposits.length === 0 ? (
                <div className="col-span-full p-32 border border-dashed border-gray-100 rounded-[56px] text-center bg-gray-50">
                  <ShieldCheck size={64} className="mx-auto mb-6 text-gray-200" />
                  <p className="text-2xl font-serif font-black italic text-gray-400 uppercase tracking-tighter">No Pending Deposits</p>
                  <p className="text-[10px] font-black uppercase text-gray-300 tracking-widest mt-2">All deposits are processed</p>
                </div>
              ) : (
                [...pendingDeposits].map(request => {
                  const user = (allUsers || []).find(u => u.id === request.userId);
                  return (
                    <motion.div 
                      layout
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      key={request.id} 
                      className="bg-white border border-gray-100 rounded-[44px] overflow-hidden flex flex-col hover:shadow-xl transition-all group"
                    >
                      <div 
                        onClick={() => setSelectedDepositRequest(request)}
                        className="aspect-[4/3] bg-gray-50 relative overflow-hidden cursor-zoom-in"
                      >
                        <img src={request.screenshotUrl} alt="Payment" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-80 group-hover:opacity-60 transition-opacity"></div>
                        <div className="absolute top-6 left-6 bg-vivo-blue px-6 py-3 rounded-[20px] border border-white/20 flex items-center gap-3 shadow-xl">
                          <span className="text-lg font-serif font-black italic text-white">₹{request.amount.toLocaleString('en-IN')}</span>
                        </div>
                      </div>
                      <div className="p-8 space-y-6 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-4 mb-6">
                            <div>
                              <p className="text-[9px] font-black tracking-[0.2em] uppercase text-gray-400 mb-2">Request ID</p>
                              <div className="flex items-center gap-2">
                                <p className="text-lg font-black font-mono text-gray-900 bg-gray-50 px-4 py-2 rounded-[16px] w-fit shadow-inner">{request.id}</p>
                                <button 
                                  onClick={() => handleCopy(request.id)}
                                  className="p-3 bg-gray-50 hover:bg-vivo-blue hover:text-white rounded-[16px] transition-all text-gray-400"
                                >
                                  <Copy size={16} />
                                </button>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-[9px] font-black tracking-[0.2em] uppercase text-gray-400 mb-2">User</p>
                              <p className="text-base font-serif font-black italic text-gray-900">{user?.phone || 'Unknown'}</p>
                            </div>
                          </div>

                          <div className="bg-vivo-blue/5 p-5 rounded-[24px] border border-vivo-blue/10">
                            <p className="text-[9px] font-black tracking-[0.2em] uppercase text-vivo-blue/60 mb-2">Payment Reference (UTR)</p>
                            <p className="text-lg font-mono font-black tracking-tight text-gray-900">{request.utr}</p>
                          </div>
                        </div>
  
                        <div className="flex gap-4 pt-4">
                          <button 
                            onClick={() => approveDeposit(request.id)}
                            className="flex-1 bg-emerald-600 text-white py-5 rounded-[24px] text-xs font-black uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-600/20 active:scale-95"
                          >
                            <Check size={18} /> Validate
                          </button>
                          <button 
                            onClick={() => {
                              setRejectionRequestId(request.id);
                              setRejectionType('deposit');
                              setRejectionReasonInput('');
                            }}
                            className="flex-1 bg-gray-50 border border-rose-100 text-rose-500 py-5 rounded-[24px] text-xs font-black uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-rose-600 hover:text-white transition-all shadow-sm active:scale-95"
                          >
                            <Trash2 size={18} /> Reject Payment
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </div>
          </div>

          {/* Success Section */}
          <div className="space-y-8">
            <div className="flex items-center justify-between pt-16 border-t border-gray-100">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center shadow-inner border border-emerald-100">
                  <Check size={24} />
                </div>
                <div>
                  <h3 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-emerald-600">Deposit History</h3>
                  <p className="text-[10px] uppercase font-black tracking-[0.2em] text-gray-400">Already approved deposits</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="bg-emerald-50 text-emerald-600 text-[10px] font-black px-6 py-2 rounded-full border border-emerald-100 shadow-sm">{successDeposits.length} APPROVED</span>
              </div>
            </div>
 
            <div className="bg-white border border-gray-100 rounded-[48px] overflow-hidden flex flex-col shadow-xl">
              <div ref={scrollRefDepositsSuccess} className="overflow-x-auto overflow-y-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="px-10 py-8 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">ID</th>
                      <th className="px-10 py-8 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">User</th>
                      <th className="px-10 py-8 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">UTR Proof</th>
                      <th className="px-10 py-8 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">Amount</th>
                      <th className="px-10 py-8 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">Timestamp</th>
                      <th className="px-10 py-8 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 px-4">
                    {successDeposits.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-10 py-32 text-center text-gray-300 font-serif font-black italic text-2xl uppercase tracking-widest">No History</td>
                      </tr>
                    ) : ( 
                      [...successDeposits].map(req => {
                        const user = (allUsers || []).find(u => u.id === req.userId);
                        return (
                          <tr key={req.id} className="hover:bg-gray-50 transition-all group">
                            <td className="px-10 py-8">
                              <div className="flex items-center gap-3">
                                <span className="text-[12px] font-black font-mono text-gray-900 bg-gray-50 px-4 py-2 rounded-[12px] shadow-inner">{req.id}</span>
                                <button 
                                  onClick={() => handleCopy(req.id)}
                                  className="p-2 opacity-0 group-hover:opacity-100 bg-gray-50 hover:bg-vivo-blue hover:text-white rounded-[12px] transition-all text-gray-400"
                                >
                                  <Copy size={12} />
                                </button>
                              </div>
                            </td>
                            <td className="px-10 py-8">
                              <p className="text-sm font-serif font-black text-gray-900 italic">{user?.phone || 'ANONYMOUS'}</p>
                              <p className="text-[9px] font-black uppercase text-gray-400 tracking-widest mt-1">User ID: {req.userId.substring(0, 10)}</p>
                            </td>
                            <td className="px-10 py-8 text-xs font-mono font-black text-indigo-600">{req.utr}</td>
                            <td className="px-10 py-8">
                               <p className="text-xl font-serif font-black italic text-gray-900">₹{req.amount.toLocaleString()}</p>
                            </td>
                            <td className="px-10 py-8">
                              <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest leading-loose">
                                {new Date(req.date).toLocaleDateString()}<br/>
                                <span className="opacity-40 italic">{new Date(req.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                              </p>
                            </td>
                            <td className="px-10 py-8">
                              <span className="text-[9px] font-black uppercase bg-emerald-50 text-emerald-600 px-4 py-1.5 rounded-full border border-emerald-100 tracking-widest">Validated</span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Rejected Section */}
          <div className="space-y-6">
            <div className="flex items-center justify-between pt-12 border-t border-[#F5F5F5]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center">
                  <Trash2 size={20} />
                </div>
                <div>
                  <h3 className="text-xl font-bold italic">Rejected Protocol Initiatives</h3>
                  <p className="text-[10px] uppercase font-bold opacity-30">Failed or Denied Protocol Injections</p>
                </div>
              </div>
              <span className="bg-rose-50 text-rose-600 text-[10px] font-black px-4 py-1.5 rounded-full border border-rose-100">{rejectedDeposits.length} REJECTED</span>
            </div>

            <div className="bg-white border border-[#E5E5E5] rounded-[40px] overflow-hidden flex flex-col shadow-sm">
              <div ref={scrollRefDepositsRejected} className="overflow-x-auto overflow-y-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-[#F5F5F5]">
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest opacity-40">ID</th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest opacity-40">User</th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest opacity-40">UTR Number</th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest opacity-40">Amount</th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest opacity-40">Reason</th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest opacity-40">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F5F5F5]">
                    {rejectedDeposits.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-8 py-20 text-center opacity-20 italic">No rejected deposits found</td>
                      </tr>
                    ) : (
                      [...rejectedDeposits].map(req => {
                        const user = (allUsers || []).find(u => u.id === req.userId);
                        return (
                          <tr key={req.id} className="hover:bg-[#FAFAFA] transition-all">
                            <td className="px-4 sm:px-8 py-4">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-black font-mono text-[#141414] bg-[#F5F5F5] px-3 py-1 rounded-lg">ID: {req.id}</span>
                                <button 
                                  onClick={() => handleCopy(req.id)}
                                  className="p-1.5 bg-[#F5F5F5] hover:bg-[#E5E5E5] rounded-lg transition-all text-[#141414]"
                                >
                                  <Copy size={10} />
                                </button>
                              </div>
                            </td>
                            <td className="px-4 sm:px-8 py-4">
                              <p className="text-xs font-bold">{user?.phone || 'Unknown'}</p>
                              <p className="text-[8px] opacity-30 font-mono">{req.userId.substring(0, 8)}...</p>
                            </td>
                            <td className="px-4 sm:px-8 py-4 text-xs font-mono font-bold">{req.utr}</td>
                            <td className="px-4 sm:px-8 py-4 text-sm font-black text-rose-300 italic">₹{req.amount.toLocaleString()}</td>
                            <td className="px-4 sm:px-8 py-4">
                              <p className="text-[10px] font-bold text-rose-600 uppercase tracking-tight">{req.rejectionReason || 'No Reason Provided'}</p>
                              <div className="mt-1">
                                <p className="text-[8px] opacity-40 leading-tight">{new Date(req.date).toLocaleDateString()}</p>
                                <p className="text-[7px] font-black opacity-20 uppercase tracking-tighter">{new Date(req.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                              </div>
                            </td>
                            <td className="px-4 sm:px-8 py-4">
                              <span className="text-[8px] font-black uppercase bg-rose-100 text-rose-600 px-2 py-1 rounded">Rejected</span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : activeTab === 'withdrawals' ? (
        <div className="space-y-12 text-gray-900">
          {/* Search Bar */}
          <div className="bg-white border border-gray-100 p-2 rounded-3xl flex items-center gap-3 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-gray-50 flex items-center justify-center text-gray-400">
              <Search size={22} />
            </div>
            <input 
              type="text"
              placeholder="Search by ID, Phone, Name, or Account/UPI..."
              className="flex-1 bg-transparent border-none outline-none text-sm font-bold placeholder:text-gray-300"
              value={withdrawalSearch}
              onChange={(e) => setWithdrawalSearch(e.target.value)}
            />
            {withdrawalSearch && (
              <button 
                onClick={() => setWithdrawalSearch('')}
                className="px-4 py-2 text-[10px] font-black uppercase text-gray-400 hover:text-gray-900 transition-all"
              >
                Clear
              </button>
            )}
          </div>

          {/* Pending Section */}
          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center shadow-inner border border-amber-100">
                   <RefreshCw size={24} className="animate-spin-slow" />
                </div>
                <div>
                  <h3 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-amber-600">Withdrawal Requests</h3>
                  <p className="text-[10px] uppercase font-black tracking-[0.2em] text-gray-400">Waiting for processing</p>
                </div>
              </div>
              <span className="bg-amber-50 text-amber-600 text-[10px] font-black px-6 py-2 rounded-full border border-amber-100 shadow-sm">{pendingWithdrawals.length} PENDING</span>
            </div>
  
            <div className="bg-white border border-gray-100 rounded-[56px] overflow-hidden shadow-xl">
              <div className="divide-y divide-gray-100">
                {pendingWithdrawals.length === 0 ? (
                  <div className="p-32 text-center text-gray-200 bg-gray-50">
                    <CreditCard size={64} className="mx-auto mb-6 opacity-20" />
                    <p className="text-2xl font-serif font-black italic uppercase tracking-tighter">Queue Empty</p>
                    <p className="text-[10px] font-black uppercase opacity-20 tracking-widest mt-2">All withdrawals are processed</p>
                  </div>
                ) : (
                  [...pendingWithdrawals].map(r => {
                    const user = (allUsers || []).find(u => u.id === r.userId);
                    return (
                      <div key={r.id} className="p-10 flex flex-col xl:flex-row xl:items-center justify-between hover:bg-gray-50 transition-all text-gray-900 gap-10 group">
                        <div className="flex flex-col sm:flex-row sm:items-start gap-10 flex-1">
                          <div className="flex items-center gap-6">
                            <div className="w-16 h-16 rounded-[24px] flex items-center justify-center font-serif font-black italic text-xl shrink-0 bg-amber-50 text-amber-600 shadow-inner group-hover:bg-amber-100 transition-colors border border-amber-100">
                              {user?.phone.slice(-3)}
                            </div>
                            <div>
                               <div className="flex flex-col">
                                 <p className="text-2xl font-serif font-black italic tracking-tighter text-gray-900">{user?.phone || 'HIDDEN_NODE'}</p>
                                 <div className="flex items-center gap-3 mt-2">
                                   <span className="text-xs font-black font-mono text-gray-900 bg-gray-50 px-4 py-1 rounded-[12px] shadow-inner tracking-tighter">ID: {r.id}</span>
                                   <button 
                                     onClick={() => handleCopy(r.id)}
                                     className="p-2 bg-gray-50 hover:bg-vivo-blue hover:text-white rounded-[12px] transition-all text-gray-400 shadow-sm"
                                   >
                                     <Copy size={12} />
                                   </button>
                                 </div>
                               </div>
                              <p className="text-[10px] text-gray-400 font-black uppercase tracking-[0.2em] mt-3">{new Date(r.date).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>
                            </div>
                          </div>
  
                          <div className="bg-gray-50 p-8 rounded-[36px] border border-gray-100 w-full xl:max-w-2xl">
                            <div className="flex items-center justify-between mb-6">
                              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Bank / UPI Details</p>
                              <button 
                                onClick={() => {
                                  setEditingWithdrawalId(r.id);
                                  setEditWithdrawalData({ bankDetails: r.bankDetails, amount: r.amount });
                                }}
                                className="text-[10px] font-black uppercase text-vivo-blue hover:underline tracking-widest flex items-center gap-2"
                              >
                                <Edit size={12} /> Override Details
                              </button>
                            </div>
                            
                            {editingWithdrawalId === r.id ? (
                               <div className="space-y-4">
                               <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                 <div className="space-y-2">
                                   <label className="text-[9px] font-black uppercase text-gray-500 ml-2">Holder Name</label>
                                   <input className="w-full bg-white border border-gray-100 rounded-2xl py-3 px-5 text-xs font-bold text-gray-900" placeholder="Holder Name" value={editWithdrawalData.bankDetails?.holderName || ''} onChange={(e) => setEditWithdrawalData({...editWithdrawalData, bankDetails: { ...editWithdrawalData.bankDetails!, holderName: e.target.value }})} />
                                 </div>
                                 <div className="space-y-2">
                                   <label className="text-[9px] font-black uppercase text-gray-500 ml-2">Bank Identity</label>
                                   <input className="w-full bg-white border border-gray-100 rounded-2xl py-3 px-5 text-xs font-bold text-gray-900" placeholder="Bank Name" value={editWithdrawalData.bankDetails?.bankName || ''} onChange={(e) => setEditWithdrawalData({...editWithdrawalData, bankDetails: { ...editWithdrawalData.bankDetails!, bankName: e.target.value }})} />
                                 </div>
                               </div>
                               <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                 <div className="space-y-2">
                                   <label className="text-[9px] font-black uppercase text-gray-500 ml-2">Account Hash</label>
                                   <input className="w-full bg-white border border-gray-100 rounded-2xl py-3 px-5 text-xs font-bold font-mono text-gray-900" placeholder="Account" value={editWithdrawalData.bankDetails?.accountNumber || ''} onChange={(e) => setEditWithdrawalData({...editWithdrawalData, bankDetails: { ...editWithdrawalData.bankDetails!, accountNumber: e.target.value }})} />
                                 </div>
                                 <div className="space-y-2">
                                   <label className="text-[9px] font-black uppercase text-gray-500 ml-2">IFSC Protocol</label>
                                   <input className="w-full bg-white border border-gray-100 rounded-2xl py-3 px-5 text-xs font-bold uppercase text-gray-900" placeholder="IFSC" value={editWithdrawalData.bankDetails?.ifscCode || ''} onChange={(e) => setEditWithdrawalData({...editWithdrawalData, bankDetails: { ...editWithdrawalData.bankDetails!, ifscCode: e.target.value.toUpperCase() }})} />
                                 </div>
                               </div>
                               <div className="flex gap-4 pt-2">
                                 <button onClick={() => handleUpdateWithdrawal(r.id)} className="flex-1 bg-vivo-blue text-white py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-lg shadow-vivo-blue/20 active:scale-95 transition-all">Write Overrides</button>
                                 <button onClick={() => setEditingWithdrawalId(null)} className="flex-1 bg-white border border-gray-100 text-gray-400 py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] active:scale-95 transition-all">Cancel</button>
                               </div>
                             </div>
                            ) : (
                              <div className="grid grid-cols-2 sm:grid-cols-3 xl:flex xl:flex-wrap gap-8">
                                <div className="space-y-1">
                                  <p className="text-[9px] text-gray-400 uppercase font-black tracking-widest">Protocol</p>
                                  <p className={`text-sm font-black italic ${r.payoutMethod === 'UPI' ? 'text-indigo-600' : 'text-gray-900'}`}>
                                    {r.payoutMethod || 'BANK'}
                                  </p>
                                </div>
                                <div className="space-y-1">
                                  <p className="text-[9px] text-gray-400 uppercase font-black tracking-widest">Source</p>
                                  <p className={`text-sm font-black italic ${r.source === 'PLAN_EARNINGS' ? 'text-amber-600' : 'text-gray-900'}`}>
                                    {r.source === 'PLAN_EARNINGS' ? `Plan: ${r.planSymbol}` : 'Wallet Balance'}
                                  </p>
                                </div>
                                <div className="space-y-1">
                                  <p className="text-[9px] text-gray-400 uppercase font-black tracking-widest">Beneficiary</p>
                                  <p className="text-sm font-serif font-black italic truncate max-w-[140px] text-gray-900">{r.bankDetails.holderName}</p>
                                </div>
                                {r.payoutMethod === 'UPI' ? (
                                  <div className="space-y-1">
                                    <p className="text-[9px] text-gray-400 uppercase font-black tracking-widest">UPI ID</p>
                                    <p className="text-sm font-black text-indigo-600 font-mono tracking-tighter">{r.bankDetails.upiId || 'NOT_FOUND'}</p>
                                  </div>
                                ) : (
                                  <>
                                    <div className="space-y-1">
                                      <p className="text-[9px] text-gray-400 uppercase font-black tracking-widest">Bank Name</p>
                                      <p className="text-sm font-black truncate max-w-[140px] text-gray-900">{r.bankDetails.bankName}</p>
                                    </div>
                                    <div className="space-y-1">
                                      <p className="text-[9px] text-gray-400 uppercase font-black tracking-widest">Account #</p>
                                      <p className="text-sm font-black font-mono tracking-tighter text-gray-900">{r.bankDetails.accountNumber}</p>
                                    </div>
                                    <div className="space-y-1">
                                      <p className="text-[9px] text-gray-400 uppercase font-black tracking-widest">IFSC Code</p>
                                      <p className="text-sm font-black uppercase text-indigo-600">{r.bankDetails.ifscCode}</p>
                                    </div>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
  
                        <div className="flex flex-col sm:flex-row xl:flex-col lg:items-center xl:items-end gap-6 sm:gap-10 shrink-0">
                            <div className="bg-emerald-50 p-8 rounded-[40px] border border-emerald-100 flex flex-col items-center sm:items-end shadow-inner relative overflow-hidden group/income">
                               <div className="absolute top-0 right-0 w-20 h-20 bg-emerald-500/10 rounded-full -mr-10 -mt-10 blur-xl group-hover/income:scale-150 transition-transform"></div>
                               <p className="text-[10px] font-black tracking-[0.2em] uppercase text-emerald-600 mb-2 opacity-40">Payout Amount</p>
                               <div className="flex items-center gap-3">
                                 <p className="text-4xl font-serif font-black italic text-emerald-600">₹{r.receivedAmount.toLocaleString()}</p>
                                 <ShieldCheck size={28} className="text-emerald-600 animate-pulse" />
                               </div>
                               <p className="text-[10px] font-bold text-gray-400 mt-3 uppercase tracking-widest">Total Requested: ₹{r.amount.toLocaleString()}</p>
                            </div>
 
                             <div className="flex flex-wrap items-center gap-4">
                            {(r.status === WithdrawalStatus.PENDING || r.status === WithdrawalStatus.PROCESSING || r.status === WithdrawalStatus.BANK_PROCESSING) && (
                              <div className="flex flex-col gap-2 relative">
                                <button 
                                  onClick={() => setPayingWithdrawalId(payingWithdrawalId === r.id ? null : r.id)}
                                  className="flex-1 sm:flex-none px-8 py-5 bg-indigo-500 text-white rounded-[24px] text-[10px] font-black uppercase tracking-widest hover:bg-indigo-600 transition-all flex items-center justify-center gap-3 shadow-xl active:scale-95 border border-indigo-400/20"
                                >
                                  <Smartphone size={18} /> Pay via UPI
                                </button>
                                
                                {payingWithdrawalId === r.id && (
                                  <motion.div 
                                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    className="absolute bottom-full mb-4 right-0 bg-white border border-gray-100 p-4 rounded-[32px] shadow-2xl z-50 flex flex-col gap-2 min-w-[240px]"
                                  >
                                    <p className="text-[9px] font-black uppercase text-gray-400 mb-2 px-4">Redirect to UPI App</p>
                                    <button 
                                      onClick={() => {
                                        window.open(getUPIUrl(r, 'phonepe://'), '_blank');
                                        setPayingWithdrawalId(null);
                                      }}
                                      className="flex items-center gap-4 p-4 hover:bg-gray-50 rounded-2xl transition-all text-xs font-black text-gray-900 group"
                                    >
                                      <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">P</div>
                                      PhonePe
                                    </button>
                                    <button 
                                      onClick={() => {
                                        window.open(getUPIUrl(r, 'paytmmp://'), '_blank');
                                        setPayingWithdrawalId(null);
                                      }}
                                      className="flex items-center gap-4 p-4 hover:bg-gray-50 rounded-2xl transition-all text-xs font-black text-gray-900 group"
                                    >
                                      <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">Pt</div>
                                      Paytm
                                    </button>
                                    <button 
                                      onClick={() => {
                                        window.open(getUPIUrl(r, 'fampay://'), '_blank');
                                        setPayingWithdrawalId(null);
                                      }}
                                      className="flex items-center gap-4 p-4 hover:bg-gray-50 rounded-2xl transition-all text-xs font-black text-gray-900 group"
                                    >
                                      <div className="w-8 h-8 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center group-hover:bg-orange-600 group-hover:text-white transition-colors">Fm</div>
                                      FamPay
                                    </button>
                                    <button 
                                      onClick={() => {
                                        window.open(getUPIUrl(r, 'gpay://'), '_blank');
                                        setPayingWithdrawalId(null);
                                      }}
                                      className="flex items-center gap-4 p-4 hover:bg-gray-50 rounded-2xl transition-all text-xs font-black text-gray-900 group"
                                    >
                                      <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">G</div>
                                      Google Pay
                                    </button>
                                    <div className="h-px bg-gray-50 my-1" />
                                    <button 
                                      onClick={() => {
                                        window.open(getUPIUrl(r), '_blank');
                                        setPayingWithdrawalId(null);
                                      }}
                                      className="flex items-center gap-4 p-4 hover:bg-gray-50 rounded-2xl transition-all text-xs font-black text-gray-400 group"
                                    >
                                      <div className="w-8 h-8 rounded-lg bg-gray-100 text-gray-400 flex items-center justify-center group-hover:bg-gray-200 transition-colors">
                                        <ExternalLink size={14} />
                                      </div>
                                      System Default Chooser
                                    </button>
                                  </motion.div>
                                )}
                              </div>
                            )}
                            {r.status === WithdrawalStatus.PENDING && (
                              <button 
                                onClick={() => updateWithdrawalStatus(r.id, WithdrawalStatus.PROCESSING)}
                                className="flex-1 sm:flex-none px-8 py-5 bg-blue-600 text-white rounded-[24px] text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 transition-all flex items-center justify-center gap-3 shadow-xl active:scale-95 border border-blue-500/20"
                              >
                                <RefreshCw size={18} /> Processing
                              </button>
                            )}
                            {r.status === WithdrawalStatus.PROCESSING && (
                              <button 
                                onClick={() => updateWithdrawalStatus(r.id, WithdrawalStatus.BANK_PROCESSING)}
                                className="flex-1 sm:flex-none px-8 py-5 bg-indigo-600 text-white rounded-[24px] text-[10px] font-black uppercase tracking-widest hover:bg-indigo-700 transition-all flex items-center justify-center gap-3 shadow-xl active:scale-95 border border-indigo-500/20"
                              >
                                <ExternalLink size={18} /> Bank Processing
                              </button>
                            )}
                            {(r.status === WithdrawalStatus.PENDING || r.status === WithdrawalStatus.PROCESSING || r.status === WithdrawalStatus.BANK_PROCESSING) && (
                              <button 
                                onClick={() => setSuccessWithdrawalId(r.id)}
                                className="flex-1 sm:flex-none px-8 py-5 bg-emerald-600 text-white rounded-[24px] text-[10px] font-black uppercase tracking-widest hover:bg-emerald-700 transition-all flex items-center justify-center gap-3 shadow-xl active:scale-95 border border-emerald-500/20"
                              >
                                <Check size={18} /> Approved
                              </button>
                            )}
                            {(r.status === WithdrawalStatus.PENDING || r.status === WithdrawalStatus.PROCESSING || r.status === WithdrawalStatus.BANK_PROCESSING) && (
                              <>
                                <button 
                                  onClick={() => {
                                    updateWithdrawalStatus(r.id, WithdrawalStatus.FAILED, 'Bank information mismatch or incorrect');
                                  }}
                                  className="flex-1 sm:flex-none px-8 py-5 bg-amber-500 text-white rounded-[24px] text-[10px] font-black uppercase tracking-widest hover:bg-amber-600 transition-all flex items-center justify-center gap-3 shadow-xl active:scale-95 border border-amber-500/20"
                                >
                                  <Lock size={18} /> Failed
                                </button>
                                <button 
                                  onClick={() => {
                                    setRejectionRequestId(r.id);
                                    setRejectionType('withdrawal');
                                    setRejectionReasonInput('');
                                  }}
                                  className="flex-1 sm:flex-none px-8 py-5 bg-gray-50 border border-rose-100 text-rose-500 rounded-[24px] text-[10px] font-black uppercase tracking-widest hover:bg-rose-600 hover:text-white transition-all flex items-center justify-center gap-3 shadow-sm active:scale-95"
                                >
                                  <Trash2 size={18} /> Rejected
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Success Section */}
          <div className="space-y-8">
            <div className="flex items-center justify-between pt-16 border-t border-gray-100">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center shadow-inner border border-emerald-100">
                  <Check size={24} />
                </div>
                <div>
                  <h3 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-emerald-600">Withdrawal History</h3>
                  <p className="text-[10px] uppercase font-black tracking-[0.2em] text-gray-400">Completed withdrawal records</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="bg-emerald-50 text-emerald-600 text-[10px] font-black px-6 py-2 rounded-full border border-emerald-100 shadow-sm">{successWithdrawals.length} COMPLETED</span>
              </div>
            </div>
 
            <div className="bg-white border border-gray-100 rounded-[56px] overflow-hidden flex flex-col shadow-xl">
              <div ref={scrollRefWithdrawalsSuccess} className="overflow-x-auto overflow-y-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="px-10 py-8 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">ID</th>
                      <th className="px-10 py-8 text-xs font-black uppercase tracking-[0.2em] text-gray-500">User Name</th>
                      <th className="px-10 py-8 text-xs font-black uppercase tracking-[0.2em] text-gray-500">UTR Number</th>
                      <th className="px-10 py-8 text-xs font-black uppercase tracking-[0.2em] text-gray-500">Method</th>
                      <th className="px-10 py-8 text-xs font-black uppercase tracking-[0.2em] text-gray-500">Amount</th>
                      <th className="px-10 py-8 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">Timestamp</th>
                      <th className="px-10 py-8 text-xs font-black uppercase tracking-[0.2em] text-gray-500">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {successWithdrawals.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-10 py-32 text-center text-gray-200 font-serif font-black italic text-2xl uppercase tracking-widest">Archives Empty</td>
                      </tr>
                    ) : (
                      [...successWithdrawals].map(req => {
                        return (
                          <tr key={req.id} className="hover:bg-gray-50 transition-all group">
                             <td className="px-10 py-8">
                              <div className="flex items-center gap-3">
                                <span className="text-[12px] font-black font-mono text-gray-900 bg-gray-50 px-4 py-2 rounded-[12px] shadow-inner">{req.id}</span>
                                <button 
                                  onClick={() => handleCopy(req.id)}
                                  className="p-2 opacity-0 group-hover:opacity-100 bg-gray-50 hover:bg-vivo-blue hover:text-white rounded-[12px] transition-all text-gray-400"
                                >
                                  <Copy size={12} />
                                </button>
                              </div>
                            </td>
                            <td className="px-10 py-8">
                               <p className="text-sm font-serif font-black italic text-gray-900">{req.bankDetails.holderName}</p>
                               <p className="text-[9px] font-black uppercase text-gray-400 tracking-widest mt-1">UID: {req.userId.substring(0, 10)}</p>
                            </td>
                            <td className="px-10 py-8 text-xs font-mono font-black text-rose-600">{req.utr || 'INTERNAL_RELEASE'}</td>
                            <td className="px-10 py-8">
                               <span className="text-[9px] font-black uppercase bg-gray-100 text-gray-500 px-3 py-1 rounded-full">{req.payoutMethod || 'BANK'}</span>
                            </td>
                            <td className="px-10 py-8">
                               <p className="text-xl font-serif font-black italic text-emerald-600">₹{req.receivedAmount.toLocaleString()}</p>
                            </td>
                            <td className="px-10 py-8">
                              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-loose">
                                {new Date(req.date).toLocaleDateString()}<br/>
                                <span className="opacity-40 italic">{new Date(req.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                              </p>
                            </td>
                            <td className="px-10 py-8">
                               <span className="text-[9px] font-black uppercase bg-emerald-50 text-emerald-600 px-4 py-1.5 rounded-full border border-emerald-100 tracking-widest">Disbursed</span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Rejected Section */}
          <div className="space-y-6">
            <div className="flex items-center justify-between pt-12 border-t border-gray-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center border border-rose-100">
                  <Trash2 size={20} />
                </div>
                <div>
                  <h3 className="text-xl font-serif font-black italic uppercase text-slate-900 tracking-tighter">Rejected Withdrawals</h3>
                  <p className="text-[10px] uppercase font-black text-gray-400 tracking-widest">Declined withdrawal requests</p>
                </div>
              </div>
              <span className="bg-rose-50 text-rose-600 text-[10px] font-black px-4 py-1.5 rounded-full border border-rose-100">{rejectedWithdrawals.length} REJECTED</span>
            </div>

            <div className="bg-white border border-gray-100 rounded-[40px] overflow-hidden flex flex-col shadow-sm">
              <div ref={scrollRefWithdrawalsRejected} className="overflow-x-auto overflow-y-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest text-gray-500">ID</th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest text-gray-500">Beneficiary</th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest text-gray-500">Payout Method</th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest text-gray-500">Amount</th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest text-gray-500">Reason</th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest text-gray-500">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {rejectedWithdrawals.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-8 py-20 text-center text-gray-400 italic">No rejected withdrawals found</td>
                      </tr>
                    ) : (
                      [...rejectedWithdrawals].map(req => {
                        const user = (allUsers || []).find(u => u.id === req.userId);
                        return (
                          <tr key={req.id} className="hover:bg-gray-50 transition-all">
                             <td className="px-4 sm:px-8 py-4">
                               <div className="flex items-center gap-2">
                                 <span className="text-xs font-black font-mono text-gray-900 bg-gray-50 px-3 py-1 rounded-lg">ID: {req.id}</span>
                                 <button 
                                   onClick={() => handleCopy(req.id)}
                                   className="p-1.5 bg-gray-50 hover:bg-gray-100 rounded-lg transition-all text-gray-400"
                                 >
                                   <Copy size={10} />
                                 </button>
                               </div>
                             </td>
                            <td className="px-4 sm:px-8 py-4">
                              <p className="text-xs font-bold text-gray-900">{user?.phone || 'Unknown'}</p>
                              <p className="text-[8px] opacity-40 bg-gray-50 px-2 py-0.5 rounded w-fit text-gray-500">{req.bankDetails?.holderName}</p>
                            </td>
                            <td className="px-4 sm:px-8 py-4">
                              <div className="flex flex-col">
                                <span className="text-[10px] font-bold text-rose-600">{req.payoutMethod || 'BANK'}</span>
                                <span className="text-[8px] font-mono opacity-40 text-gray-400">{req.bankDetails?.accountNumber || req.bankDetails?.upiId}</span>
                              </div>
                            </td>
                            <td className="px-4 sm:px-8 py-4 text-sm font-black text-rose-600 italic">₹{req.amount.toLocaleString()}</td>
                            <td className="px-4 sm:px-8 py-4">
                               <p className="text-[10px] font-bold text-rose-600 uppercase tracking-tight">{req.rejectionReason || 'No Reason Provided'}</p>
                               <div className="mt-1">
                                 <p className="text-[8px] opacity-40 leading-tight text-gray-400">{new Date(req.date).toLocaleDateString()}</p>
                                 <p className="text-[7px] font-black opacity-20 uppercase tracking-tighter text-gray-400">{new Date(req.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                               </div>
                            </td>
                            <td className="px-4 sm:px-8 py-4">
                              <span className={`text-[8px] font-black uppercase px-2 py-1 rounded border shadow-sm ${req.status === WithdrawalStatus.FAILED ? 'bg-amber-500 text-white border-amber-600' : 'bg-rose-500/10 text-rose-500 border-rose-500/20'}`}>
                                {req.status === WithdrawalStatus.FAILED ? 'Failed' : 'Rejected'}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : activeTab === 'support' ? (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 text-gray-900">
           <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 bg-white border border-gray-100 p-6 md:p-10 rounded-[32px] md:rounded-[48px] shadow-xl">
             <div>
               <h3 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-gray-900">AI Assistant Control</h3>
               <p className="text-[10px] uppercase font-black text-gray-400 tracking-[0.2em] mt-1">Global AI assistant settings</p>
             </div>
             <div className="flex items-center gap-6">
                <div className="flex items-center gap-4 bg-gray-50 px-6 py-4 rounded-[24px] border border-gray-100">
                  <p className="text-[10px] font-black uppercase text-gray-500 tracking-widest">AI Status:</p>
                  <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${isAiAssistantEnabled ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-rose-50 text-rose-600 border border-rose-100'}`}>
                    {isAiAssistantEnabled ? 'Active' : 'Disabled'}
                  </span>
                </div>
                <button 
                  onClick={() => setAiAssistantEnabled(!isAiAssistantEnabled)}
                  className={`px-10 py-5 rounded-[24px] text-[10px] font-black uppercase tracking-widest transition-all shadow-xl active:scale-95 ${isAiAssistantEnabled ? 'bg-rose-600 text-white shadow-rose-500/20' : 'bg-emerald-600 text-white shadow-emerald-500/20'}`}
                >
                  {isAiAssistantEnabled ? 'Disable AI Assistant' : 'Enable AI Assistant'}
                </button>
             </div>
           </div>

           <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
             {/* Ticket List */}
             <div className="lg:col-span-4 space-y-4">
               <div className="flex items-center justify-between px-4">
                 <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">Support Enquiries</h4>
                 <div className="flex items-center gap-2">
                   <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                   <p className="text-[10px] font-black uppercase text-indigo-500">Real-time Feed</p>
                 </div>
               </div>

               <div className="bg-white border border-gray-100 rounded-[40px] overflow-hidden shadow-xl min-h-[600px] max-h-[800px] overflow-y-auto custom-scrollbar">
                 <div className="divide-y divide-gray-50">
                    {(supportTickets || []).length === 0 ? (
                      <div className="p-20 text-center opacity-20">
                        <Package size={48} className="mx-auto mb-4" />
                        <p className="text-sm font-black uppercase">No active tickets</p>
                      </div>
                    ) : (
                      supportTickets.map(ticket => {
                        const user = allUsers.find(u => u.id === ticket.userId);
                        const lastMessage = ticket.messages[ticket.messages.length - 1];
                        return (
                          <div 
                            key={ticket.id}
                            onClick={() => setSelectedTicketId(ticket.id)}
                            className={`p-8 cursor-pointer transition-all hover:bg-gray-50 relative ${selectedTicketId === ticket.id ? 'bg-indigo-50/50' : ''}`}
                          >
                            {ticket.humanSupportRequired && ticket.status !== 'CLOSED' && (
                              <div className="absolute top-0 right-0 p-2">
                                <div className="w-2 h-2 rounded-full bg-rose-500 shadow-lg shadow-rose-500/50" />
                              </div>
                            )}
                            <div className="flex items-center justify-between mb-3">
                              <p className="text-xs font-black text-gray-900">{user?.phone || 'Unknown User'}</p>
                              <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-full ${ticket.status === 'CLOSED' ? 'bg-gray-100 text-gray-400' : 'bg-emerald-50 text-emerald-600'}`}>
                                {ticket.status}
                              </span>
                            </div>
                            <p className="text-[10px] text-gray-400 truncate font-bold">{lastMessage?.text || 'No messages yet'}</p>
                            <div className="flex items-center justify-between mt-4">
                              <p className="text-[8px] font-black text-gray-300 uppercase tracking-widest">{new Date(ticket.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                              {ticket.humanSupportRequired && <span className="text-[8px] font-black text-rose-500 uppercase tracking-widest bg-rose-50 px-2 py-0.5 rounded">Needs Transfer</span>}
                            </div>
                          </div>
                        );
                      })
                    )}
                 </div>
               </div>
             </div>

             {/* Chat View */}
             <div className="lg:col-span-8">
                {selectedTicketId ? (
                  <div className="bg-white border border-gray-100 rounded-[48px] overflow-hidden shadow-xl flex flex-col h-[800px]">
                    {/* Header */}
                    <div className="p-8 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
                       <div className="flex items-center gap-4">
                         <div className="w-12 h-12 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-serif font-black italic text-xl shadow-lg">
                           {allUsers.find(u => u.id === supportTickets.find(t => t.id === selectedTicketId)?.userId)?.phone.slice(-3)}
                         </div>
                         <div>
                            <p className="text-sm font-black text-gray-900">Conversation with {allUsers.find(u => u.id === supportTickets.find(t => t.id === selectedTicketId)?.userId)?.phone}</p>
                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Ticket ID: {selectedTicketId}</p>
                         </div>
                       </div>
                       <button 
                         onClick={() => resolveSupportTicket(selectedTicketId)}
                         className="px-6 py-3 bg-emerald-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-emerald-500/20 active:scale-95 transition-all"
                       >
                         Resolve Ticket
                       </button>
                    </div>

                    {/* Messages */}
                    <div className="flex-1 p-8 overflow-y-auto space-y-6 custom-scrollbar bg-gray-50/20">
                       {supportTickets.find(t => t.id === selectedTicketId)?.messages.map((m, idx) => (
                         <div key={idx} className={`flex ${m.senderId === 'ai' || m.senderId === 'admin' ? 'justify-start' : 'justify-end'}`}>
                           <div className={`max-w-[80%] p-6 rounded-[32px] text-sm font-bold shadow-sm ${
                             m.isAi ? 'bg-slate-900 text-white rounded-tl-none' : 
                             m.senderId === 'ai' || m.senderId === 'admin' ? 'bg-indigo-600 text-white rounded-tl-none' : 
                             'bg-white text-gray-900 border border-gray-100 rounded-tr-none'
                           }`}>
                             <p className="leading-relaxed">{m.text}</p>
                             <p className={`text-[8px] mt-2 opacity-40 text-right uppercase tracking-[0.2em] ${m.isAi || m.senderId === 'admin' ? 'text-white' : 'text-gray-400'}`}>
                               {m.isAi ? 'AI Assistant' : m.senderId === 'admin' ? 'Admin Support' : 'User'} • {new Date(m.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                             </p>
                           </div>
                         </div>
                       ))}
                    </div>

                    {/* Input */}
                    <div className="p-8 border-t border-gray-100">
                       <div className="flex gap-4">
                         <input 
                           type="text" 
                           placeholder="Type a message to the user..."
                           className="flex-1 bg-gray-50 border border-gray-100 rounded-[28px] py-5 px-8 text-sm font-bold text-gray-900 focus:bg-white transition-all shadow-inner outline-none placeholder:text-gray-300"
                           value={ticketMessage}
                           onChange={(e) => setTicketMessage(e.target.value)}
                           onKeyDown={(e) => e.key === 'Enter' && handleSendMessage(selectedTicketId)}
                         />
                         <button 
                           onClick={() => handleSendMessage(selectedTicketId)}
                           className="bg-indigo-600 text-white px-10 rounded-[28px] font-black uppercase tracking-widest text-[10px] shadow-xl shadow-indigo-500/20 active:scale-95 transition-all"
                         >
                           Send Reply
                         </button>
                       </div>
                    </div>
                  </div>
                ) : (
                  <div className="bg-white border border-gray-100 rounded-[48px] h-[800px] flex flex-col items-center justify-center text-center p-20 shadow-xl opacity-40">
                    <ShieldCheck size={80} className="text-gray-200 mb-8" />
                    <h4 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-gray-900 mb-4">No Conversation Selected</h4>
                    <p className="text-sm font-bold text-gray-400 uppercase tracking-widest max-w-sm">Select a support ticket from the left column to begin assisting users or managing AI flows.</p>
                  </div>
                )}
             </div>
           </div>
        </div>
      ) : activeTab === 'users' ? (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 text-gray-900">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div>
              <h3 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-gray-900">User Management</h3>
              <div className="flex items-center gap-4 mt-1">
                <p className="text-[10px] uppercase font-black text-gray-400 tracking-[0.2em]">Manage all registered accounts</p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative group">
                <input 
                  type="text" 
                  placeholder="Search by phone..."
                  className="pl-14 pr-6 py-4 bg-white border border-gray-100 rounded-[24px] text-[11px] font-black w-full sm:w-80 shadow-inner focus:border-vivo-blue/30 transition-all placeholder:opacity-20 placeholder:font-black tracking-widest text-gray-900"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                <Search size={18} className="absolute left-6 top-1/2 -translate-y-1/2 opacity-20 group-focus-within:opacity-100 group-focus-within:text-vivo-blue transition-all" />
              </div>
              <button 
                onClick={() => setShowAddUser(!showAddUser)}
                className={`${showAddUser ? 'bg-rose-600' : 'bg-vivo-blue'} text-white px-10 py-4 rounded-[24px] text-[10px] font-black uppercase tracking-[0.2em] shadow-xl transition-all flex items-center justify-center gap-4 border border-white/5`}
              >
                {showAddUser ? <Trash2 size={18} /> : <Plus size={18} />}
                {showAddUser ? 'Cancel' : 'Add User'}
              </button>
            </div>
          </div>

          {showAddUser && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              className="bg-white border border-gray-100 rounded-[40px] p-10 shadow-xl overflow-hidden"
            >
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-end">
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-4">Phone Number</label>
                  <div className="bg-gray-50 border border-gray-100 rounded-[24px] overflow-hidden flex items-center h-[62px] shadow-sm">
                    <div className="h-full flex items-center px-6 border-r-2 border-gray-300 bg-gray-200 shrink-0">
                      <span className="text-[16px] font-black text-gray-900">+91</span>
                    </div>
                    <input 
                      type="text"
                      inputMode="numeric"
                      placeholder="Enter 10 digits"
                      className="flex-1 bg-transparent border-none outline-none text-sm font-black text-gray-900 px-6 h-full"
                      maxLength={10}
                      value={newUserForm.phone}
                      onChange={(e) => setNewUserForm({ ...newUserForm, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                    />
                  </div>
                </div>
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-4">Password</label>
                  <input 
                    type="text"
                    placeholder="Set Password"
                    className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-5 px-8 text-sm font-black text-gray-900 focus:bg-white transition-all shadow-inner outline-none"
                    value={newUserForm.password}
                    onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                  />
                </div>
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-4">Withdrawal PIN</label>
                  <input 
                    type="text"
                    placeholder="Set 6-digit PIN"
                    className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-5 px-8 text-sm font-black text-gray-900 focus:bg-white transition-all shadow-inner outline-none"
                    maxLength={6}
                    value={newUserForm.pin}
                    onChange={(e) => setNewUserForm({ ...newUserForm, pin: e.target.value.replace(/\D/g, '') })}
                  />
                </div>
                <button 
                  onClick={async () => {
                    if (!newUserForm.phone || !newUserForm.password || !newUserForm.pin) {
                      alert('Please fill all fields.');
                      return;
                    }
                    const res = await register(newUserForm.phone, newUserForm.password, newUserForm.pin, 'VIVO-ADMIN');
                    if (res.success) {
                      setNewUserForm({ phone: '', password: '', pin: '' });
                      setShowAddUser(false);
                      alert('User registered successfully.');
                    } else {
                      alert(res.error || 'Registration failed.');
                    }
                  }}
                  className="bg-emerald-600 text-white py-5 rounded-[24px] text-xs font-black uppercase tracking-widest hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-600/20 active:scale-95 flex items-center justify-center gap-3"
                >
                  <Check size={18} /> Confirm 
                </button>
              </div>
            </motion.div>
          )}

          <div className="bg-white border border-gray-100 rounded-[56px] overflow-hidden flex flex-col shadow-xl">
            <div ref={scrollRefUsers} className="divide-y divide-gray-100 overflow-y-auto">
              {(() => {
                const searchLower = searchTerm.toLowerCase().trim();
                const filteredUsers = (allUsers || []).filter(u => {
                  if (!searchLower) return true;
                  const phone = (u.phone || '').toLowerCase();
                  const id = (u.id || '').toLowerCase();
                  const ref = (u.referralCode || '').toLowerCase();
                  return phone.includes(searchLower) || id.includes(searchLower) || ref.includes(searchLower);
                });

                if (filteredUsers.length === 0) {
                  return (
                    <div className="p-20 text-center">
                      <UserX size={48} className="mx-auto text-gray-200 mb-4" />
                      <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest">No users found matching your search</p>
                    </div>
                  );
                }

                return filteredUsers
                  .slice()
                  .reverse()
                  .map(u => (
                <div key={u.id} className="p-10 hover:bg-gray-50 transition-all group">
                  <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-10">
                    <div className="flex items-center gap-8 min-w-0 pr-4">
                      <div className="w-20 h-20 rounded-[28px] bg-gray-50 flex items-center justify-center font-serif text-3xl font-black italic text-gray-900 shadow-inner group-hover:bg-vivo-blue group-hover:text-white transition-all">
                        {u.phone.slice(-3)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-3 mb-2">
                          <h4 className="text-2xl font-serif font-black italic tracking-tighter text-gray-900">{u.phone}</h4>
                          {u.isAdmin && <span className="text-[10px] font-black uppercase tracking-[0.2em] bg-emerald-50 text-emerald-600 px-4 py-1 rounded-full border border-emerald-100">Admin</span>}
                          {u.investments && u.investments.length > 0 && <span className="text-[10px] font-black uppercase tracking-[0.2em] bg-blue-50 text-vivo-blue px-4 py-1 rounded-full border border-blue-100">Investor</span>}
                          {u.isBlocked && <span className="text-[10px] font-black uppercase tracking-[0.2em] bg-rose-50 text-rose-500 px-4 py-1 rounded-full border border-rose-100">Blocked</span>}
                        </div>
                          <div className="flex flex-wrap gap-x-6 gap-y-2 text-[10px] font-black uppercase tracking-widest opacity-20">
                            <span className="flex items-center gap-2 text-gray-900">
                               <div className="w-2 h-2 rounded-full bg-emerald-500" />
                               UID: {u.id}
                            </span>
                            <span className="flex items-center gap-2 text-gray-900">
                               <div className="w-2 h-2 rounded-full bg-indigo-500" />
                               Ref: {u.referralCode}
                            </span>
                            <span className="flex items-center gap-2 text-gray-900">
                               <div className="w-2 h-2 rounded-full bg-amber-500" />
                               Referred By: {(() => {
                                 const referrer = (allUsers || []).find(ref => ref.id === u.referredBy);
                                 return referrer ? `${referrer.phone} (${referrer.id})` : (u.referredBy || 'Organic/Direct');
                               })()}
                            </span>
                          </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-6 flex-1 max-w-5xl">
                       <div className="bg-gray-50 p-6 rounded-[32px] border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                         <p className="text-[11px] font-black uppercase tracking-[0.2em] text-gray-400 mb-2">Withdrawable Balance</p>
                         <p className="text-2xl font-serif font-black italic text-gray-900">₹{(u.balance || 0).toLocaleString()}</p>
                       </div>
                       <div className="bg-gray-50 p-6 rounded-[32px] border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                         <p className="text-[11px] font-black uppercase tracking-[0.2em] text-gray-400 mb-2">Gift Amount</p>
                         <p className="text-2xl font-serif font-black italic text-indigo-600">₹{(u.giftBalance || 0).toLocaleString()}</p>
                       </div>
                       <div className="bg-gray-50 p-6 rounded-[32px] border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                         <p className="text-[11px] font-black uppercase tracking-[0.2em] text-gray-400 mb-2">Wheel Spins</p>
                         <p className="text-2xl font-serif font-black italic text-gray-900">{(u.spinCount || 0)}</p>
                       </div>
                       <div className="bg-gray-50 p-6 rounded-[32px] border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                         <p className="text-[11px] font-black uppercase tracking-[0.2em] text-gray-400 mb-2">Referral Network</p>
                         <p className="text-2xl font-serif font-black italic text-gray-900">{(allUsers || []).filter(ref => ref.referredBy === u.id).length} Referrals</p>
                       </div>
                       <div className="bg-gray-50 p-6 rounded-[32px] border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                         <p className="text-[11px] font-black uppercase tracking-[0.2em] text-gray-400 mb-2">Active Plans</p>
                         <p className="text-2xl font-serif font-black italic text-gray-900">{(u.investments || []).length}</p>
                       </div>
                       <div className="bg-gray-50 p-6 rounded-[32px] border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                         <p className="text-[11px] font-black uppercase tracking-[0.2em] text-gray-400 mb-2">Transactions</p>
                         <p className="text-2xl font-serif font-black italic text-gray-900">{(u.transactions || []).length}</p>
                       </div>
                     </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
                      {u.bankDetails ? (
                        <div className="bg-blue-50/50 border border-blue-100 p-8 rounded-[40px] space-y-4">
                          <div className="flex items-center justify-between">
                            <p className="text-[10px] font-black uppercase tracking-widest text-blue-600/60">Bank Account Details</p>
                            <span className="text-[8px] px-3 py-1 bg-blue-100 text-blue-600 rounded-full font-black uppercase">Linked</span>
                          </div>
                          <div className="grid grid-cols-2 gap-6">
                            <div>
                              <p className="text-[8px] font-black uppercase text-gray-400 mb-1">A/C Holder</p>
                              <p className="text-sm font-black text-gray-900">{u.bankDetails.holderName}</p>
                            </div>
                            <div>
                              <p className="text-[8px] font-black uppercase text-gray-400 mb-1">Bank Name</p>
                              <p className="text-sm font-black text-gray-900">{u.bankDetails.bankName}</p>
                            </div>
                            <div>
                              <p className="text-[8px] font-black uppercase text-gray-400 mb-1">Account Number</p>
                              <p className="text-sm font-mono font-black text-gray-900">{u.bankDetails.accountNumber}</p>
                            </div>
                            <div>
                              <p className="text-[8px] font-black uppercase text-gray-400 mb-1">IFSC / UPI ID</p>
                              <p className="text-sm font-mono font-black text-gray-900">{u.bankDetails.upiId || u.bankDetails.ifscCode}</p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-gray-50 border border-gray-100 p-10 rounded-[40px] border-dashed flex flex-col items-center justify-center text-center opacity-40">
                          <CreditCard size={24} className="text-gray-400 mb-3" />
                          <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">No bank account linked</p>
                        </div>
                      )}
                      
                      <div className="bg-emerald-50/50 border border-emerald-100 p-10 rounded-[40px] space-y-4">
                        <div className="flex items-center justify-between">
                          <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600/60">Security Credentials</p>
                          <Lock size={14} className="text-emerald-400" />
                        </div>
                        <div className="grid grid-cols-2 gap-8">
                          <div>
                            <p className="text-[8px] font-black uppercase text-gray-400 mb-1">Live Password</p>
                            <p className="text-sm font-mono font-black text-gray-900">{u.password}</p>
                          </div>
                          <div>
                            <p className="text-[8px] font-black uppercase text-gray-400 mb-1">Withdrawal PIN</p>
                            <p className="text-sm font-mono font-black text-gray-900">{u.withdrawalPin || 'NOT SET'}</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex xl:flex-col gap-3 shrink-0">
                      <button 
                        onClick={() => {
                          setEditingUserId(u.id);
                          setEditUserData({ ...u });
                        }}
                        className="flex-1 bg-gray-50 text-gray-500 px-8 py-4 rounded-[24px] text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-3 shadow-sm hover:bg-vivo-blue hover:text-white transition-all border border-gray-100"
                      >
                        <Edit size={16} /> Edit User Account
                      </button>
                    </div>
                  </div>

                  {editingUserId === u.id && (
                    <motion.div 
                      layout
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      className="mt-10 pt-10 border-t border-gray-100 overflow-hidden"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-8">
                        <div className="space-y-4">
                          <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-4 mb-2 block">Withdrawable Balance (INR)</label>
                          <div className="flex gap-3">
                            <input 
                              type="number"
                              className="w-full bg-gray-50 border border-gray-100 rounded-[20px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all"
                              value={editUserData.balance || 0}
                              onChange={(e) => setEditUserData({...editUserData, balance: parseFloat(e.target.value)})}
                            />
                            <button 
                              onClick={() => {
                                const newAmount = editUserData.balance || 0;
                                const diff = newAmount - u.balance;
                                const newTrans: Transaction = {
                                  id: Math.random().toString(36).substr(2, 9),
                                  type: diff >= 0 ? TransactionType.DEPOSIT : TransactionType.WITHDRAWAL,
                                  amount: Math.abs(diff),
                                  category: 'Admin Adjustment',
                                  description: `System balance adjustment by administrator`,
                                  date: new Date().toISOString()
                                };
                                updateUser(u.id, { 
                                  balance: newAmount,
                                  transactions: [newTrans, ...(u.transactions || [])]
                                });
                                setEditingUserId(null);
                              }}
                              className="bg-emerald-600 text-white px-6 rounded-[20px] shadow-lg shadow-emerald-500/20 active:scale-95 transition-all"
                            >
                              <Check size={18} />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-4">
                          <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-4 mb-2 block">Gift Balance (INR)</label>
                          <div className="flex gap-3">
                            <input 
                              type="number"
                              className="w-full bg-gray-50 border border-gray-100 rounded-[20px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all"
                              value={editUserData.giftBalance || 0}
                              onChange={(e) => setEditUserData({...editUserData, giftBalance: parseFloat(e.target.value)})}
                            />
                            <button 
                              onClick={() => {
                                const newAmount = editUserData.giftBalance || 0;
                                updateUser(u.id, { giftBalance: newAmount });
                                setEditingUserId(null);
                              }}
                              className="bg-indigo-600 text-white px-6 rounded-[20px] shadow-lg shadow-indigo-500/20 active:scale-95 transition-all"
                            >
                              <Gift size={18} />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-4">
                          <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-4 mb-2 block">Set Wheel Spins</label>
                          <div className="flex gap-3">
                            <input 
                              type="number"
                              className="w-full bg-gray-50 border border-gray-100 rounded-[20px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all"
                              value={editUserData.spinCount ?? u.spinCount ?? 0}
                              onChange={(e) => setEditUserData({...editUserData, spinCount: parseInt(e.target.value)})}
                            />
                            <button 
                              onClick={() => {
                                updateUser(u.id, { spinCount: editUserData.spinCount ?? u.spinCount ?? 0 });
                                setEditingUserId(null);
                              }}
                              className="bg-amber-600 text-white px-6 rounded-[20px] shadow-lg shadow-amber-500/20 active:scale-95 transition-all"
                            >
                              <RotateCcw size={18} />
                            </button>
                          </div>
                        </div>

                        <div className="md:col-span-2 xl:col-span-1 space-y-4">
                           <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-4 mb-2 block">Referral Network</label>
                           <div className="bg-gray-50 border border-gray-100 rounded-[32px] p-6 space-y-3 max-h-[200px] overflow-y-auto shadow-inner">
                              {(() => {
                                const directRefs = (allUsers || []).filter(ref => ref.referredBy === u.id);
                                if (directRefs.length === 0) return <p className="text-[10px] font-black uppercase text-gray-300">No direct referrals yet</p>;
                                return directRefs.map(dr => (
                                  <div key={dr.id} className="flex items-center justify-between bg-white px-4 py-3 rounded-2xl shadow-sm border border-gray-100">
                                    <span className="text-[10px] font-black text-gray-900">{dr.phone}</span>
                                    <span className="text-[8px] font-black text-emerald-500 bg-emerald-50 px-2 py-0.5 rounded-full uppercase">L1</span>
                                  </div>
                                ));
                              })()}
                           </div>
                        </div>

                        <div className="space-y-4">
                          <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-4 mb-2 block">Reset User Password</label>
                          <div className="flex gap-3">
                            <input 
                              type="text"
                              placeholder="SECRET STRING..."
                              className="w-full bg-gray-50 border border-gray-100 rounded-[20px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all placeholder:opacity-30 placeholder:tracking-tighter"
                              value={editUserData.password || ''}
                              onChange={(e) => setEditUserData({...editUserData, password: e.target.value})}
                            />
                            <button 
                              onClick={() => {
                                if (editUserData.password) {
                                  updateUser(u.id, { password: editUserData.password });
                                  setEditingUserId(null);
                                  alert('User security credentials updated.');
                                }
                              }}
                              className="bg-indigo-600 text-white px-6 rounded-[20px] shadow-lg shadow-indigo-500/20 active:scale-95 transition-all"
                            >
                              <Lock size={18} />
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-col gap-3">
                           <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-4 block opacity-0">Actions</label>
                          <button 
                            onClick={() => {
                              const isBlocked = !u.isBlocked;
                              updateUser(u.id, { isBlocked });
                              alert(`User account ${isBlocked ? 'blocked' : 'unblocked'}.`);
                            }}
                            className={`w-full flex items-center justify-center gap-3 py-4 rounded-[20px] text-[10px] font-black uppercase tracking-widest transition-all shadow-lg ${
                              u.isBlocked ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-500/20' : 'bg-rose-600 text-white hover:bg-rose-700 shadow-rose-500/20'
                            }`}
                          >
                            {u.isBlocked ? <Unlock size={16} /> : <UserX size={16} />}
                            {u.isBlocked ? 'Unlock Account' : 'Lock Account'}
                          </button>
                          <button 
                            onClick={() => setEditingUserId(null)}
                            className="w-full bg-white border border-gray-100 py-4 rounded-[20px] text-[9px] font-black uppercase tracking-widest text-gray-400 active:scale-95 transition-all shadow-sm"
                          >
                            Discard Changes
                          </button>
                        </div>
                      </div>

                      <div className="md:col-span-2 xl:col-span-5 bg-indigo-50/50 p-8 rounded-[40px] border border-indigo-100 mt-8 relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-8 opacity-5">
                           <Gift size={80} className="text-indigo-900" />
                        </div>
                        <h5 className="text-xs font-black uppercase tracking-widest text-indigo-600 mb-6 flex items-center gap-3 relative z-10">
                          <ArrowUpRight size={18} /> Forced Gift to Wallet Transfer (With Admin Tax)
                        </h5>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
                          <div className="space-y-4">
                            <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-4 block">Amount to Transfer</label>
                            <input 
                              type="number"
                              className="w-full bg-white border border-indigo-100 rounded-[20px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:ring-2 focus:ring-indigo-500/20"
                              value={transferAmount || ''}
                              onChange={(e) => setTransferAmount(e.target.value === '' ? 0 : parseFloat(e.target.value))}
                              placeholder="0.00"
                            />
                          </div>
                          <div className="space-y-4">
                            <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-4 block">Tax Percentage (%)</label>
                            <input 
                              type="number"
                              className="w-full bg-white border border-indigo-100 rounded-[20px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:ring-2 focus:ring-indigo-500/20"
                              value={taxPercent || ''}
                              onChange={(e) => setTaxPercent(e.target.value === '' ? 0 : parseFloat(e.target.value))}
                            />
                          </div>
                          <div className="flex items-end">
                            <button 
                              onClick={() => {
                                if (transferAmount <= 0) return alert('Enter valid amount');
                                const res = transferGiftToBalance(u.id, transferAmount, taxPercent);
                                if (res.success) {
                                  alert('Transfer successful! Funds moved to withdrawable balance.');
                                  setTransferAmount(0);
                                  // We keep panel open so admin can see the new Withdrawable Balance above
                                } else {
                                  alert(res.error || 'Transfer failed');
                                }
                              }}
                              className="w-full bg-indigo-600 text-white py-4 rounded-[20px] text-xs font-black uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-500/20 flex items-center justify-center gap-3"
                            >
                              <Save size={18} /> Confirm & Process Transfer
                            </button>
                          </div>
                        </div>
                        <div className="mt-6 flex flex-wrap items-center gap-4 text-[9px] font-black text-gray-400 uppercase tracking-widest relative z-10">
                          <span className="bg-white px-3 py-1 rounded-lg border border-indigo-50 shadow-sm">Current Gift: ₹{(u.giftBalance || 0).toLocaleString()}</span>
                          <ArrowRight size={12} className="text-indigo-300" />
                          <span className="text-indigo-600 bg-white px-3 py-1 rounded-lg border border-indigo-50 shadow-sm">Net Addition: ₹{(transferAmount * (1 - taxPercent/100)).toFixed(2)}</span>
                        </div>
                      </div>

                      <div className="md:col-span-2 xl:col-span-5 bg-emerald-50/50 p-8 rounded-[40px] border border-emerald-100 mt-8 relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-8 opacity-5">
                           <CreditCard size={80} className="text-emerald-900" />
                        </div>
                        <h5 className="text-xs font-black uppercase tracking-widest text-emerald-600 mb-6 flex items-center gap-3 relative z-10">
                          <Plus size={18} /> Add System Credit (Direct Adjustment)
                        </h5>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
                          <div className="space-y-4">
                            <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-4 block">Amount to Add (₹)</label>
                            <input 
                              type="number"
                              className="w-full bg-white border border-emerald-100 rounded-[20px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:ring-2 focus:ring-emerald-500/20"
                              value={adminAddAmount || ''}
                              onChange={(e) => setAdminAddAmount(e.target.value === '' ? 0 : parseFloat(e.target.value))}
                              placeholder="0.00"
                            />
                          </div>
                          <div className="space-y-4">
                            <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-4 block">Reason / Description</label>
                            <input 
                              type="text"
                              className="w-full bg-white border border-emerald-100 rounded-[20px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:ring-2 focus:ring-emerald-500/20"
                              value={adminAddReason}
                              onChange={(e) => setAdminAddReason(e.target.value)}
                              placeholder="e.g. Compensation, Bonus, Correction"
                            />
                          </div>
                          <div className="flex items-end">
                            <button 
                              onClick={() => {
                                if (adminAddAmount <= 0) return alert('Enter valid amount');
                                if (!adminAddReason.trim()) return alert('Reason is required');
                                const res = adminAddFunds(u.id, adminAddAmount, adminAddReason);
                                if (res.success) {
                                  alert('Funds added successfully!');
                                  setAdminAddAmount(0);
                                  setAdminAddReason('');
                                } else {
                                  alert(res.error || 'Failed to add funds');
                                }
                              }}
                              className="w-full bg-emerald-600 text-white py-4 rounded-[20px] text-xs font-black uppercase tracking-widest hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-500/20 flex items-center justify-center gap-3"
                            >
                              <Save size={18} /> Send System Credit
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="mt-10 bg-gray-50/50 p-8 rounded-[40px] border border-gray-100">
                        <div className="flex items-center justify-between mb-8">
                          <h5 className="text-[11px] font-black uppercase tracking-[0.3em] text-gray-400 flex items-center gap-3">
                            <Sparkles size={16} className="text-indigo-500" /> Recent Activity Log
                          </h5>
                        </div>
                        
                        <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                          {(!u.transactions || u.transactions.length === 0) ? (
                            <div className="bg-white p-10 rounded-[32px] text-center border border-gray-100 border-dashed">
                              <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest">No recent transactions recorded</p>
                            </div>
                          ) : (
                            u.transactions.map((t) => (
                              <div key={t.id} className="bg-white p-6 rounded-[28px] border border-gray-50 flex items-center justify-between shadow-sm hover:shadow-md transition-all">
                                <div className="flex items-center gap-5">
                                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-inner
                                    ${t.type === TransactionType.DEPOSIT || t.type === TransactionType.INCOME || t.type === TransactionType.REFERRAL_COMMISSION || t.type === TransactionType.GIFT_TRANSFER || t.type === TransactionType.REDEEM_GIFT || t.type === TransactionType.ADMIN_ADJUSTMENT
                                      ? 'bg-emerald-50 text-emerald-600' 
                                      : 'bg-rose-50 text-rose-600'}`}>
                                    {t.type === TransactionType.DEPOSIT || t.type === TransactionType.ADMIN_ADJUSTMENT ? <ArrowUpRight size={18} /> : 
                                     t.type === TransactionType.WITHDRAWAL ? <ArrowDownRight size={18} /> :
                                     t.type === TransactionType.GIFT_TRANSFER || t.type === TransactionType.WHEEL_SPIN ? <Gift size={18} /> :
                                     <Sparkles size={18} />}
                                  </div>
                                  <div>
                                    <p className="text-xs font-black text-gray-900">{t.category}</p>
                                    <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mt-0.5 opacity-60 leading-tight">{t.description}</p>
                                  </div>
                                </div>
                                <div className="text-right">
                                  <p className={`text-sm font-serif font-black italic ${
                                    t.type === TransactionType.DEPOSIT || t.type === TransactionType.INCOME || t.type === TransactionType.REFERRAL_COMMISSION || t.type === TransactionType.GIFT_TRANSFER || t.type === TransactionType.REDEEM_GIFT || t.type === TransactionType.WHEEL_SPIN || t.type === TransactionType.ADMIN_ADJUSTMENT
                                      ? 'text-emerald-600' 
                                      : 'text-rose-600'}`}>
                                    {t.type === TransactionType.DEPOSIT || t.type === TransactionType.INCOME || t.type === TransactionType.REFERRAL_COMMISSION || t.type === TransactionType.GIFT_TRANSFER || t.type === TransactionType.REDEEM_GIFT || t.type === TransactionType.WHEEL_SPIN || t.type === TransactionType.ADMIN_ADJUSTMENT ? '+' : '-'}
                                    ₹{t.amount.toLocaleString()}
                                  </p>
                                  <p className="text-[8px] font-black text-gray-300 uppercase mt-1">
                                    {new Date(t.date).toLocaleDateString()} • {new Date(t.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </p>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                      
                      <div className="mt-12 grid grid-cols-1 lg:grid-cols-2 gap-10">
                        <div className="bg-gray-50 p-6 md:p-10 rounded-[32px] md:rounded-[48px] border border-gray-100 shadow-inner">
                          <div className="flex items-center justify-between mb-8">
                            <h5 className="text-[11px] font-black uppercase tracking-[0.3em] text-gray-400">User Bank Details</h5>
                            <button 
                              onClick={() => {
                                if (editUserData.bankDetails) {
                                  updateUser(u.id, { bankDetails: editUserData.bankDetails });
                                  alert('User bank details updated successfully.');
                                } else {
                                  alert('Please ensure bank details are filled.');
                                }
                              }}
                              className="text-[10px] font-black uppercase text-emerald-600 hover:scale-105 transition-transform flex items-center gap-2 bg-emerald-50 px-4 py-2 rounded-full border border-emerald-100"
                            >
                              <Save size={14} /> Commit Changes
                            </button>
                          </div>
                          
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                            <div className="space-y-2">
                              <p className="text-[11px] text-gray-500 uppercase font-black ml-4">Holder Name</p>
                              <input 
                                className="w-full text-xs font-black bg-white border border-gray-100 rounded-2xl py-4 px-6 shadow-sm text-gray-900 focus:border-vivo-blue/30 transition-all"
                                value={editUserData.bankDetails?.holderName || ''}
                                onChange={(e) => setEditUserData({
                                  ...editUserData,
                                  bankDetails: { ...(editUserData.bankDetails || { accountNumber: '', bankName: '', ifscCode: '', holderName: '' }), holderName: e.target.value }
                                })}
                              />
                            </div>
                            <div className="space-y-2">
                              <p className="text-[11px] text-gray-500 uppercase font-black ml-4">Account #</p>
                              <input 
                                className="w-full text-xs font-black bg-white border border-gray-100 rounded-2xl py-4 px-6 shadow-sm font-mono tracking-widest text-gray-900 focus:border-vivo-blue/30 transition-all"
                                value={editUserData.bankDetails?.accountNumber || ''}
                                onChange={(e) => setEditUserData({
                                  ...editUserData,
                                  bankDetails: { 
                                    ...(editUserData.bankDetails || { accountNumber: '', bankName: '', ifscCode: '', holderName: '' }), 
                                    accountNumber: e.target.value
                                  }
                                })}
                              />
                            </div>
                            <div className="space-y-2">
                              <p className="text-[11px] text-gray-500 uppercase font-black ml-4">IFSC Code {isFetchingBank && '(!)'}</p>
                              <input 
                                className="w-full text-xs font-black bg-white border border-gray-100 rounded-2xl py-4 px-6 shadow-sm uppercase font-mono text-gray-900 focus:border-vivo-blue/30 transition-all"
                                value={editUserData.bankDetails?.ifscCode || ''}
                                maxLength={11}
                                onChange={(e) => {
                                  const val = e.target.value.toUpperCase().slice(0, 11);
                                  setEditUserData({
                                    ...editUserData,
                                    bankDetails: {
                                      ...(editUserData.bankDetails || { accountNumber: '', bankName: '', ifscCode: '', holderName: '' }),
                                      ifscCode: val
                                    }
                                  });
                                  if (val.length === 11) {
                                    fetchBankData(val, (data) => {
                                      setEditUserData(prev => ({
                                        ...prev,
                                        bankDetails: {
                                          ...(prev.bankDetails || { accountNumber: '', bankName: '', ifscCode: '', holderName: '' }),
                                          bankName: data.bank,
                                          branchName: data.branch
                                        }
                                      }));
                                    });
                                  }
                                }}
                              />
                            </div>
                            <div className="space-y-2">
                              <p className="text-[11px] text-gray-500 uppercase font-black ml-4">Bank Name</p>
                              <input 
                                className="w-full text-xs font-black bg-white border border-gray-100 rounded-2xl py-4 px-6 shadow-sm text-gray-900 focus:border-vivo-blue/30 transition-all"
                                value={editUserData.bankDetails?.bankName || ''}
                                onChange={(e) => setEditUserData({
                                  ...editUserData,
                                  bankDetails: { ...(editUserData.bankDetails || { accountNumber: '', bankName: '', ifscCode: '', holderName: '' }), bankName: e.target.value }
                                })}
                              />
                            </div>
                            <div className="space-y-2">
                              <p className="text-[11px] text-gray-500 uppercase font-black ml-4">Branch Name</p>
                              <input 
                                className="w-full text-xs font-black bg-white border border-gray-100 rounded-2xl py-4 px-6 shadow-sm text-gray-900 focus:border-vivo-blue/30 transition-all"
                                value={editUserData.bankDetails?.branchName || ''}
                                onChange={(e) => setEditUserData({
                                  ...editUserData,
                                  bankDetails: { ...(editUserData.bankDetails || { accountNumber: '', bankName: '', ifscCode: '', holderName: '' }), branchName: e.target.value }
                                })}
                              />
                            </div>
                            <div className="space-y-2">
                              <p className="text-[11px] text-gray-500 uppercase font-black ml-4">UPI ID</p>
                              <input 
                                className="w-full text-xs font-black bg-white border border-gray-100 rounded-2xl py-4 px-6 shadow-sm text-vivo-blue font-mono focus:border-vivo-blue/30 transition-all"
                                value={editUserData.bankDetails?.upiId || ''}
                                onChange={(e) => setEditUserData({
                                  ...editUserData,
                                  bankDetails: { ...(editUserData.bankDetails || { accountNumber: '', bankName: '', ifscCode: '', holderName: '' }), upiId: e.target.value }
                                })}
                              />
                            </div>
                          </div>
                        </div>
                        
                        <div className="space-y-8">
                           <div className="bg-gray-50 p-6 md:p-10 rounded-[32px] md:rounded-[48px] border border-gray-100 shadow-inner h-fit">
                            <h5 className="text-[11px] font-black uppercase tracking-[0.3em] text-gray-400 mb-6 md:mb-8">Security & Referrer</h5>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-8">
                              <div className="p-6 bg-white rounded-3xl border border-gray-100 shadow-sm relative overflow-hidden group/pin">
                                <div className="absolute top-0 right-0 w-16 h-16 bg-vivo-blue/5 rounded-full -mr-8 -mt-8 group-hover/pin:scale-150 transition-transform"></div>
                                <p className="text-[11px] text-gray-400 uppercase font-black mb-3">User PIN</p>
                                <div className="flex items-center gap-3 md:gap-4">
                                  <p className="text-xl md:text-2xl font-mono font-black tracking-[0.2em] md:tracking-[0.3em] text-gray-900">{u.withdrawalPin || 'NONE'}</p>
                                  {u.withdrawalPin && (
                                    <button 
                                      onClick={() => {
                                        if (confirm('Are you sure you want to clear this user\'s security PIN?')) {
                                          updateUser(u.id, { withdrawalPin: '' });
                                          alert('Security PIN reset successfully.');
                                        }
                                      }}
                                      className="p-2 md:p-2.5 bg-rose-50 text-rose-500 hover:bg-rose-500 hover:text-white border border-rose-100 transition-all rounded-xl"
                                    >
                                      <RefreshCw size={14} />
                                    </button>
                                  )}
                                </div>
                              </div>
                              <div className="p-6 bg-white rounded-3xl border border-gray-100 shadow-sm relative overflow-hidden group/ref">
                                 <div className="absolute top-0 right-0 w-16 h-16 bg-vivo-blue/5 rounded-full -mr-8 -mt-8 group-hover/ref:scale-150 transition-transform"></div>
                                <p className="text-[11px] text-gray-400 uppercase font-black mb-3">Referral Code</p>
                                <p className="text-lg md:text-xl font-mono font-black uppercase text-vivo-blue tracking-tighter break-all">{u.referralCode}</p>
                              </div>
                              <div className="sm:col-span-2 p-5 md:p-6 bg-white rounded-3xl border border-gray-100 shadow-sm relative overflow-hidden">
                                <p className="text-[11px] text-gray-400 uppercase font-black mb-3">Referred By (User ID)</p>
                                <p className="text-sm font-black font-mono uppercase tracking-tighter truncate text-gray-400 bg-gray-50 px-4 py-2 rounded-xl border border-gray-100">{u.referredBy || 'DIRECT_REGISTRATION'}</p>
                              </div>
                            </div>
                          </div>

                           <div className="bg-rose-50 p-6 md:p-10 rounded-[32px] md:rounded-[48px] border border-rose-100 shadow-xl shadow-rose-500/5">
                            <h5 className="text-[11px] font-black uppercase text-rose-600 mb-6 md:mb-8 tracking-[0.3em]">Delete Account (Danger Zone)</h5>
                            <div className="flex flex-col gap-5 md:gap-6">
                              <div>
                                <p className="text-sm font-black text-rose-900 mb-2">Remove User Account</p>
                                <p className="text-[10px] text-rose-500 font-bold leading-relaxed uppercase tracking-wider">Irreversible removal of all funds, rewards, and personal data. Account will be deleted permanently.</p>
                              </div>
                              <button 
                                onClick={() => handleRemoveUser(u.id, u.phone)}
                                className="w-full bg-rose-600 text-white py-5 rounded-3xl text-[10px] font-black uppercase tracking-[0.2em] shadow-2xl shadow-rose-500/20 hover:bg-rose-700 active:scale-95 transition-all flex items-center justify-center gap-4"
                              >
                                <Trash2 size={20} /> Delete User
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* User Investment Plans Section */}
                      <div className="mt-10 md:mt-12 bg-gray-50 p-6 md:p-10 rounded-[32px] md:rounded-[56px] border border-gray-100 shadow-inner">
                          <div className="flex flex-col sm:flex-row items-center justify-between gap-6 mb-10">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 bg-slate-900 text-white rounded-xl flex items-center justify-center shadow-lg">
                               <Package size={20} />
                            </div>
                            <h5 className="text-xl font-serif font-black italic tracking-tighter text-gray-900">Active Plan Subscriptions</h5>
                          </div>
                          <span className="text-[10px] font-black bg-white text-gray-500 px-6 py-2 rounded-full border border-gray-100 shadow-sm uppercase tracking-widest">
                            {(u.investments || []).length} Active Plans
                          </span>
                        </div>

                        {(u.investments || []).length === 0 ? (
                          <div className="text-center py-24 border-2 border-dashed border-gray-200 rounded-[40px] opacity-20 bg-gray-50">
                            <p className="text-2xl font-serif font-black italic text-gray-500 uppercase tracking-widest">No Active Plans</p>
                            <p className="text-[10px] font-black uppercase tracking-[0.2em] mt-3 text-gray-400">User has no active investment plans</p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                            {u.investments.map((inv, idx) => (
                              <div 
                                key={idx}
                                className="bg-white p-8 rounded-[36px] border border-gray-100 hover:border-vivo-blue transition-all shadow-xl shadow-black/5 relative overflow-hidden group/asset"
                              >
                                <div className="absolute top-0 right-0 w-32 h-32 bg-vivo-blue/5 rounded-full -mr-16 -mt-16 blur-3xl opacity-0 group-hover/asset:opacity-100 transition-opacity"></div>
                                <div className="flex items-center justify-between mb-8 relative z-10">
                                  <div className="flex items-center gap-4">
                                    <div className="w-14 h-14 rounded-[20px] bg-gray-50 flex items-center justify-center font-serif text-2xl font-black italic text-gray-900 shadow-inner">
                                      {inv.name.charAt(0)}
                                    </div>
                                    <div>
                                      <p className="text-base font-serif font-black italic text-gray-900 tracking-tight">{inv.name}</p>
                                      <p className="text-[9px] font-black uppercase tracking-[0.2em] text-vivo-blue opacity-60">Plan: {inv.symbol}</p>
                                    </div>
                                  </div>
                                  <div className="bg-emerald-50 text-emerald-600 px-3 py-1.5 rounded-xl text-[10px] font-black italic shadow-sm border border-emerald-100">
                                    x{inv.shares}
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4 mb-8 relative z-10">
                                  <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 shadow-inner">
                                    <p className="text-[8px] font-black uppercase opacity-30 mb-1 tracking-widest text-gray-900">Yield/24h</p>
                                    <p className="text-base font-serif font-black italic text-emerald-600">₹{inv.dailyIncome}</p>
                                  </div>
                                  <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 shadow-inner">
                                    <p className="text-[8px] font-black uppercase opacity-30 mb-1 tracking-widest text-gray-900">Horizon</p>
                                    <p className="text-base font-serif font-black italic text-gray-900">{inv.validityDays} <span className="text-[10px]">d</span></p>
                                  </div>
                                </div>

                                <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-widest text-gray-400 relative z-10">
                                  <span>LOGGED: {new Date(inv.startDate).toLocaleDateString()}</span>
                                  <div className="flex items-center gap-2 text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100">
                                    <div className="w-2 h-2 rounded-full bg-current animate-pulse" />
                                    <span>LIVE</span>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </div>
              ))})()}
            </div>
          </div>
        </div>
      ) : activeTab === 'redeems' ? (
        <div className="grid grid-cols-12 gap-10 text-gray-900 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="col-span-12 lg:col-span-4 space-y-6">
            <div className="bg-white border border-gray-100 p-10 rounded-[48px] sticky top-10 shadow-xl">
              <h3 className="text-2xl font-serif font-black italic tracking-tighter mb-8 uppercase text-gray-900">Mint Redeem Code</h3>
              <p className="text-[10px] text-gray-400 font-bold uppercase mb-6 tracking-widest leading-relaxed">
                Redeem codes provide gift balance that can ONLY be used for buying plans. These funds cannot be withdrawn.
              </p>
              <form onSubmit={handleCreateRedeem} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">Redeem Code</label>
                  <input 
                    type="text" 
                    placeholder="E.G. GIFT_2024_ABC" 
                    className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 uppercase tracking-widest shadow-inner focus:bg-white transition-all shadow-sm"
                    value={rCode}
                    onChange={(e) => setRCode(e.target.value)}
                  />
                </div>
                <div className="space-y-4 pt-2 mb-6">
                  <div className="flex items-center justify-between bg-gray-50 p-4 rounded-3xl border border-gray-100">
                    <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">Random Amount</span>
                    <button 
                      type="button"
                      onClick={() => setRIsRandom(!rIsRandom)}
                      className={`w-12 h-6 rounded-full transition-all duration-300 relative ${rIsRandom ? 'bg-indigo-600' : 'bg-gray-200'}`}
                    >
                      <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all duration-300 ${rIsRandom ? 'left-7' : 'left-1'}`} />
                    </button>
                  </div>
                </div>

                {!rIsRandom ? (
                  <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-300">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">Gift Amount (₹)</label>
                    <input 
                      type="number" 
                      placeholder="1000" 
                      className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                      value={rAmount || ''}
                      onChange={(e) => setRAmount(parseFloat(e.target.value))}
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-4 animate-in fade-in slide-in-from-top-2 duration-300">
                    <div className="space-y-2">
                       <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">Min (₹)</label>
                       <input 
                        type="number" 
                        placeholder="100" 
                        className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                        value={rMinAmount || ''}
                        onChange={(e) => setRMinAmount(parseFloat(e.target.value))}
                      />
                    </div>
                    <div className="space-y-2">
                       <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">Max (₹)</label>
                       <input 
                        type="number" 
                        placeholder="500" 
                        className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                        value={rMaxAmount || ''}
                        onChange={(e) => setRMaxAmount(parseFloat(e.target.value))}
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">Max Users</label>
                    <input 
                      type="number" 
                      placeholder="100" 
                      className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                      value={rMaxClaims || ''}
                      onChange={(e) => setRMaxClaims(parseInt(e.target.value))}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">Min VIP Level</label>
                    <select 
                      className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm appearance-none"
                      value={rMinVipLevel}
                      onChange={(e) => setRMinVipLevel(parseInt(e.target.value))}
                    >
                      {[0,1,2,3,4,5,6,7,8].map(l => (
                        <option key={l} value={l}>VIP {l}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">Expiration Date (UTC)</label>
                  <input 
                    type="datetime-local" 
                    className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                    value={rExpiresAt}
                    onChange={(e) => setRExpiresAt(e.target.value)}
                  />
                </div>
                
                {rError && <p className="text-rose-600 text-[10px] font-black uppercase tracking-widest bg-rose-50 p-4 rounded-2xl border border-rose-100">{rError}</p>}
                {rSuccess && <p className="text-emerald-600 text-[10px] font-black uppercase tracking-widest bg-emerald-50 p-4 rounded-2xl border border-emerald-100">{rSuccess}</p>}

                <button 
                  type="submit"
                  className="w-full bg-indigo-600 text-white py-5 rounded-[24px] font-black uppercase tracking-[0.2em] shadow-xl shadow-indigo-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all mt-4 flex items-center justify-center gap-3"
                >
                  <Gift size={18} /> Mint Redeem Code
                </button>
              </form>
            </div>
          </div>

          <div className="col-span-12 lg:col-span-8">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-gray-900">Redeem Code Ledger</h3>
              <div className="flex items-center gap-3 bg-gray-50 px-5 py-2 rounded-full border border-gray-100">
                 <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                 <p className="text-[9px] font-black uppercase tracking-[0.2em] text-gray-400">Gift System Verified</p>
              </div>
            </div>
            
            <div className="bg-white border border-gray-100 rounded-[56px] overflow-hidden shadow-xl">
              <div className="divide-y divide-gray-100">
                {(redeemCodes || []).length === 0 ? (
                  <div className="p-32 text-center opacity-10">
                    <Gift size={64} className="mx-auto mb-6 text-gray-900" />
                    <p className="text-xl font-serif font-black italic uppercase tracking-widest text-gray-900">No Codes Minted</p>
                  </div>
                ) : (
                  [...redeemCodes].reverse().map(code => (
                    <div key={code.id} className="p-10 flex items-center justify-between hover:bg-gray-50 transition-all group">
                      <div className="flex items-center gap-8">
                        <div className={`w-20 h-20 rounded-[28px] flex items-center justify-center shadow-inner transition-all ${code.currentClaims >= code.maxClaims ? 'bg-gray-100 text-gray-400' : 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white'}`}>
                          <Gift size={32} />
                        </div>
                        <div>
                          <div className="flex items-center gap-4 mb-2">
                            <h4 className={`text-2xl font-serif font-black italic tracking-tighter uppercase ${code.currentClaims >= code.maxClaims ? 'text-gray-400 line-through' : 'text-gray-900'}`}>{code.code}</h4>
                            <span className={`text-[10px] font-black uppercase tracking-[0.3em] px-4 py-1 rounded-full border tracking-widest ${code.currentClaims >= code.maxClaims ? 'bg-gray-50 text-gray-400 border-gray-200' : 'bg-emerald-50 text-emerald-600 border-emerald-100'}`}>
                              {code.currentClaims >= code.maxClaims ? 'FULLY REDEEMED' : `${code.maxClaims - code.currentClaims} LEFT`}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.1em]">
                            <span className="flex items-center gap-2">
                               <div className={`w-1.5 h-1.5 rounded-full ${code.currentClaims >= code.maxClaims ? 'bg-gray-300' : 'bg-emerald-500'}`} />
                               Value: {code.isRandom ? `₹${code.minAmount}-₹${code.maxAmount}` : `₹${code.amount.toLocaleString()}`}
                            </span>
                            <span className="flex items-center gap-2">
                               <div className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                               Claims: {code.currentClaims}/{code.maxClaims}
                            </span>
                            {code.minVipLevel && code.minVipLevel > 0 && (
                               <span className="flex items-center gap-2 text-indigo-600">
                                  <div className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                                  Min VIP: {code.minVipLevel}
                               </span>
                            )}
                            {code.expiresAt && (
                               <span className="flex items-center gap-2">
                                  <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                  Exp: {new Date(code.expiresAt).toLocaleString()}
                                </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-6">
                        <button 
                          onClick={() => {
                            if (confirm('Delete this redeem code?')) {
                              deleteRedeemCode(code.id);
                            }
                          }}
                          className="p-4 text-rose-500 bg-gray-50 rounded-2xl shadow-sm hover:bg-rose-600 hover:text-white border border-gray-100 transition-all opacity-0 group-hover:opacity-100"
                        >
                          <Trash2 size={20} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      ) : activeTab === 'promos' ? (
        <div className="grid grid-cols-12 gap-10 text-gray-900 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="col-span-12 lg:col-span-4 space-y-6">
            <div className="bg-white border border-gray-100 p-10 rounded-[48px] sticky top-10 shadow-xl">
              <h3 className="text-2xl font-serif font-black italic tracking-tighter mb-8 uppercase text-gray-900">Mint Promo Code</h3>
              <form onSubmit={handleCreatePromo} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">Promo Code</label>
                  <input 
                    type="text" 
                    placeholder="E.G. ALPHA_X_99" 
                    className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 uppercase tracking-widest shadow-inner focus:bg-white transition-all shadow-sm"
                    value={pCode}
                    onChange={(e) => setPCode(e.target.value)}
                  />
                </div>
                <div className="space-y-4 pt-2">
                  <div className="flex items-center justify-between bg-gray-50 p-4 rounded-2xl border border-gray-100">
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-gray-900">Random Amount</p>
                      <p className="text-[8px] text-gray-400 font-bold uppercase mt-0.5">Generate a random reward range</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPIsRandom(!pIsRandom)}
                      className={`w-12 h-6 rounded-full transition-all relative ${pIsRandom ? 'bg-vivo-blue' : 'bg-gray-200'}`}
                    >
                      <div className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-all ${pIsRandom ? 'translate-x-6' : 'translate-x-0'}`} />
                    </button>
                  </div>

                  {!pIsRandom ? (
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">Fixed Amount (₹)</label>
                      <input 
                        type="number" 
                        placeholder="500" 
                        className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                        value={pAmount || ''}
                        onChange={(e) => setPAmount(parseFloat(e.target.value))}
                      />
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">Min (₹)</label>
                        <input 
                          type="number" 
                          placeholder="100" 
                          className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                          value={pMinAmount || ''}
                          onChange={(e) => setPMinAmount(parseFloat(e.target.value))}
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">Max (₹)</label>
                        <input 
                          type="number" 
                          placeholder="1000" 
                          className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                          value={pMaxAmount || ''}
                          onChange={(e) => setPMaxAmount(parseFloat(e.target.value))}
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">Minimum VIP Level Required</label>
                    <select 
                      className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm appearance-none cursor-pointer"
                      value={pMinVipLevel}
                      onChange={(e) => setPMinVipLevel(parseInt(e.target.value))}
                    >
                      <option value={0}>VIP 0 (No Requirement)</option>
                      <option value={1}>VIP 1</option>
                      <option value={2}>VIP 2</option>
                      <option value={3}>VIP 3</option>
                      <option value={4}>VIP 4</option>
                      <option value={5}>VIP 5</option>
                      <option value={6}>VIP 6</option>
                      <option value={7}>VIP 7</option>
                      <option value={8}>VIP 8</option>
                      <option value={9}>VIP 9</option>
                      <option value={10}>VIP 10</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">Maximum Valid Redemptions</label>
                  <input 
                    type="number" 
                    placeholder="100" 
                    className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                    value={pMaxClaims || ''}
                    onChange={(e) => setPMaxClaims(parseInt(e.target.value))}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">Expiration Date (UTC)</label>
                  <input 
                    type="datetime-local" 
                    className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                    value={pExpiresAt}
                    onChange={(e) => setPExpiresAt(e.target.value)}
                  />
                </div>
                
                {pError && <p className="text-rose-600 text-[10px] font-black uppercase tracking-widest bg-rose-50 p-4 rounded-2xl border border-rose-100">{pError}</p>}
                {pSuccess && <p className="text-emerald-600 text-[10px] font-black uppercase tracking-widest bg-emerald-50 p-4 rounded-2xl border border-emerald-100">{pSuccess}</p>}

                <button 
                  type="submit"
                  className="w-full bg-vivo-blue text-white py-5 rounded-[24px] font-black uppercase tracking-[0.2em] shadow-xl shadow-vivo-blue/20 hover:scale-[1.02] active:scale-[0.98] transition-all mt-4 flex items-center justify-center gap-3"
                >
                  <ShieldCheck size={18} /> Update Promo Code
                </button>
              </form>
            </div>
          </div>

          <div className="col-span-12 lg:col-span-8">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-gray-900">Distribution Ledger</h3>
              <div className="flex items-center gap-3 bg-gray-50 px-5 py-2 rounded-full border border-gray-100">
                 <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                 <p className="text-[9px] font-black uppercase tracking-[0.2em] text-gray-400">Secure Sync Verified</p>
              </div>
            </div>
            
            <div className="bg-white border border-gray-100 rounded-[56px] overflow-hidden shadow-xl">
              <div className="divide-y divide-gray-100">
                {promoCodes.length === 0 ? (
                  <div className="p-32 text-center opacity-10">
                    <Gift size={64} className="mx-auto mb-6 text-gray-900" />
                    <p className="text-xl font-serif font-black italic uppercase tracking-widest text-gray-900">Vault Empty</p>
                  </div>
                ) : (
                  promoCodes.map(promo => (
                    <div key={promo.id} className="p-10 flex items-center justify-between hover:bg-gray-50 transition-all group">
                      <div className="flex items-center gap-8">
                        <div className="w-20 h-20 bg-gray-50 text-vivo-blue rounded-[28px] flex items-center justify-center shadow-inner group-hover:bg-vivo-blue group-hover:text-white transition-all">
                          <Gift size={32} />
                        </div>
                        <div>
                          <div className="flex items-center gap-4 mb-2">
                            <h4 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-gray-900">{promo.code}</h4>
                            <span className="text-[10px] font-black uppercase tracking-[0.3em] bg-emerald-50 text-emerald-600 px-4 py-1 rounded-full border border-emerald-100">Valid</span>
                          </div>
                          <div className="flex flex-wrap gap-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.1em]">
                            <span className="flex items-center gap-2">
                               <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                               {promo.isRandom ? (
                                 `₹${promo.minAmount} - ₹${promo.maxAmount} (Random)`
                               ) : (
                                 `₹${promo.amount.toLocaleString()} Fixed`
                               )}
                            </span>
                            {promo.minVipLevel && promo.minVipLevel > 0 ? (
                               <span className="flex items-center gap-2 text-indigo-600">
                                  <div className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                                  VIP {promo.minVipLevel}+ Required
                               </span>
                            ) : null}
                            {promo.expiresAt && (
                               <span className="flex items-center gap-2">
                                  <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                  Exp: {new Date(promo.expiresAt).toLocaleString()}
                                </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-12">
                        <div className="text-right hidden sm:block">
                          <p className="text-[9px] font-black uppercase text-gray-400 mb-3 tracking-[0.2em]">Usage Saturation</p>
                          <div className="flex items-center gap-4">
                             <div className="w-40 h-2.5 bg-gray-100 rounded-full overflow-hidden shadow-inner p-0.5">
                               <div 
                                 className="h-full bg-vivo-blue rounded-full transition-all duration-1000" 
                                 style={{ width: `${(promo.currentClaims / promo.maxClaims) * 100}%` }}
                               />
                             </div>
                             <span className="text-xs font-black font-serif italic text-gray-900">{promo.currentClaims}<span className="opacity-20 mx-1">/</span>{promo.maxClaims}</span>
                          </div>
                        </div>
                        <button 
                          onClick={() => deletePromoCode(promo.id)}
                          className="p-4 text-rose-500 bg-gray-50 rounded-2xl shadow-sm hover:bg-rose-600 hover:text-white border border-gray-100 transition-all opacity-0 group-hover:opacity-100"
                        >
                          <Trash2 size={20} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-12 gap-10 text-gray-900 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="col-span-12 xl:col-span-4 space-y-6">
            <div className="bg-white border border-gray-100 p-10 rounded-[48px] sticky top-10 shadow-xl">
              <div className="flex items-center justify-between mb-8">
                <h3 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-gray-900">
                  {editingAssetSymbol ? 'Update Plan' : 'Create New Plan'}
                </h3>
                {editingAssetSymbol && (
                  <button 
                    onClick={() => {
                      setEditingAssetSymbol(null);
                      setNewAsset({ symbol: '', name: '', price: 0, dailyIncome: 0, maxQuantity: 1, change24h: 0, type: 'Growth' });
                    }}
                    className="text-[10px] font-black uppercase text-rose-500 hover:text-rose-600 transition-colors"
                  >
                    Cancel
                  </button>
                )}
              </div>
              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">Protocol Name & Symbol</label>
                  <div className="flex gap-3">
                    <input 
                      type="text" 
                      placeholder="Protocol Name..." 
                      className="flex-1 bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                      value={newAsset.name}
                      onChange={(e) => setNewAsset({...newAsset, name: e.target.value})}
                    />
                    <input 
                      type="text" 
                      placeholder="SYM" 
                      className="w-24 bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-4 text-xs font-black text-vivo-blue uppercase tracking-widest text-center shadow-inner focus:bg-white transition-all shadow-sm"
                      value={newAsset.symbol}
                      onChange={(e) => setNewAsset({...newAsset, symbol: e.target.value?.toUpperCase() || ''})}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">Cost (INR)</label>
                    <input 
                      type="number" 
                      placeholder="500" 
                      className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                      value={newAsset.price || ''}
                      onChange={(e) => setNewAsset({...newAsset, price: parseFloat(e.target.value)})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">24h Yield</label>
                    <input 
                      type="number" 
                      placeholder="110" 
                      className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                      value={newAsset.dailyIncome || ''}
                      onChange={(e) => setNewAsset({...newAsset, dailyIncome: parseFloat(e.target.value)})}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">Saturation Limit (Max Qty)</label>
                  <input 
                    type="number" 
                    placeholder="3" 
                    className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                    value={newAsset.maxQuantity || ''}
                    onChange={(e) => setNewAsset({...newAsset, maxQuantity: parseInt(e.target.value)})}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">Plan Image URL</label>
                  <input 
                    type="text" 
                    placeholder="IMAGE_LINK..." 
                    className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-[10px] font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm font-mono truncate"
                    value={newAsset.imageUrl || ''}
                    onChange={(e) => setNewAsset({...newAsset, imageUrl: e.target.value})}
                  />
                </div>
                <button 
                  onClick={handleAddAsset}
                  className={`w-full ${editingAssetSymbol ? 'bg-emerald-600 shadow-emerald-500/20' : 'bg-vivo-blue shadow-vivo-blue/20'} text-white py-5 rounded-[24px] font-black uppercase tracking-[0.2em] shadow-xl hover:scale-[1.03] active:scale-[0.98] transition-all mt-4 flex items-center justify-center gap-3`}
                >
                  {editingAssetSymbol ? <Save size={18} /> : <PackagePlus size={18} />}
                  {editingAssetSymbol ? 'Save Changes' : 'Add Plan Account'}
                </button>
              </div>
            </div>
          </div>

          <div className="col-span-12 xl:col-span-8">
            <div className="flex items-center justify-between mb-8">
               <h3 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-gray-900">Market Inventory</h3>
               <div className="bg-gray-50 px-5 py-2 rounded-full border border-gray-100">
                  <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">{marketAssets.length} Active SKUs</p>
               </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {marketAssets.map(asset => (
                <div key={asset.symbol} className="bg-white border border-gray-100 p-8 rounded-[48px] group hover:border-vivo-blue/30 transition-all text-gray-900 shadow-xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-vivo-blue/5 rounded-full -mr-16 -mt-16 blur-3xl opacity-0 group-hover:opacity-100 transition-opacity"></div>
                  
                  <div className="flex items-center justify-between mb-8 relative z-10">
                    <div className="flex items-center gap-5">
                      <div className="w-16 h-16 rounded-[24px] bg-gray-50 overflow-hidden border border-gray-100 shadow-inner p-1">
                                <img src={asset.imageUrl} alt={asset.name} referrerPolicy="no-referrer" className="w-full h-full object-cover rounded-[18px]" />
                                </div>
                      <div>
                        <p className="text-xl font-serif font-black italic tracking-tighter leading-tight text-gray-900">{asset.name}</p>
                        <p className="text-[10px] font-black uppercase text-vivo-blue tracking-[0.3em] font-mono">{asset.symbol}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => {
                          setEditingAssetSymbol(asset.symbol);
                          setNewAsset(asset);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="p-3 text-indigo-500 bg-gray-50 shadow-sm rounded-2xl opacity-0 group-hover:opacity-100 hover:bg-indigo-600 hover:text-white transition-all border border-gray-100"
                      >
                        <Edit size={20} />
                      </button>
                      <button 
                        onClick={() => removeAsset(asset.symbol)}
                        className="p-3 text-rose-500 bg-gray-50 shadow-sm rounded-2xl opacity-0 group-hover:opacity-100 hover:bg-rose-600 hover:text-white transition-all border border-gray-100"
                      >
                        <Trash2 size={20} />
                      </button>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 relative z-10">
                    <div className="bg-gray-50 p-5 rounded-[28px] border border-gray-100 shadow-sm backdrop-blur-sm">
                      <p className="text-[9px] font-black uppercase text-gray-400 mb-2 tracking-[0.2em]">Plan Price</p>
                      <p className="text-xl font-serif font-black italic text-gray-900 font-mono">₹{asset.price.toLocaleString('en-IN')}</p>
                    </div>
                    <div className="bg-emerald-50 p-5 rounded-[28px] border border-emerald-100 shadow-sm backdrop-blur-sm">
                      <p className="text-[9px] font-black uppercase text-emerald-600 mb-2 tracking-[0.2em]">Daily Profit</p>
                      <p className="text-xl font-serif font-black italic text-emerald-600 font-mono">₹{asset.dailyIncome}</p>
                    </div>
                  </div>
                  
                  <div className="mt-6 flex items-center justify-between px-2 text-gray-400">
                     <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-emerald-500" />
                        <span className="text-[9px] font-black uppercase tracking-widest">Active Market State</span>
                     </div>
                     <p className="text-[9px] font-black uppercase">Max Qty: {asset.maxQuantity}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {/* Screenshot Viewer Modal */}
      {selectedDepositRequest && (
        <div 
          className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm"
          onClick={() => setSelectedDepositRequest(null)}
        >
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="relative max-w-4xl w-full max-h-[90vh] flex flex-col items-center gap-6"
            onClick={e => e.stopPropagation()}
          >
            <div className="absolute -top-12 left-0 right-0 flex items-center justify-between">
              <button 
                onClick={() => setSelectedDepositRequest(null)}
                className="text-white font-black uppercase tracking-widest text-xs flex items-center gap-2 hover:text-emerald-400 transition-colors bg-white/10 px-4 py-2 rounded-full backdrop-blur-md"
              >
                <ArrowDownLeft size={16} /> Back to Dashboard
              </button>
              
              <div className="flex gap-3">
                <button 
                  onClick={() => {
                    approveDeposit(selectedDepositRequest.id);
                    setSelectedDepositRequest(null);
                  }}
                  className="bg-emerald-600 text-white px-6 py-2 rounded-full text-xs font-black uppercase tracking-widest flex items-center gap-2 shadow-xl shadow-emerald-900/40"
                >
                  <Check size={14} /> Approve Now
                </button>
                <button 
                  onClick={() => {
                    rejectDeposit(selectedDepositRequest.id);
                    setSelectedDepositRequest(null);
                  }}
                  className="bg-rose-600 text-white px-6 py-2 rounded-full text-xs font-black uppercase tracking-widest flex items-center gap-2 shadow-xl shadow-rose-900/40"
                >
                  <Trash2 size={14} /> Ignore (Reject)
                </button>
              </div>
            </div>

            <div className="relative group w-full h-full flex justify-center">
              <img 
                src={selectedDepositRequest.screenshotUrl} 
                alt="Payment Screenshot Large" 
                className="max-w-full max-h-[75vh] object-contain rounded-2xl shadow-2xl border border-white/10"
              />
              <div className="absolute bottom-6 left-6 right-6 p-6 bg-white/10 backdrop-blur-xl rounded-[32px] border border-white/20 text-white hidden md:block">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-50">UTR Number</p>
                    <p className="text-xl font-mono font-bold">{selectedDepositRequest.utr}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-50">Amount</p>
                    <p className="text-3xl font-black italic">₹{selectedDepositRequest.amount.toLocaleString('en-IN')}</p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Rejection Reason Modal */}
      {rejectionRequestId && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 sm:p-6">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setRejectionRequestId(null)}
            className="absolute inset-0 bg-black/90 backdrop-blur-xl"
          />
          <motion.div 
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            className="relative bg-white w-full max-w-md rounded-[56px] overflow-hidden shadow-2xl border border-gray-100 p-12 space-y-8"
          >
            <div className="space-y-3">
              <h3 className="text-3xl font-serif italic font-black text-rose-500 tracking-tighter">Reject Request</h3>
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 leading-relaxed">Specify the reason for rejection. This will be shown to the user.</p>
            </div>

            <div className="space-y-6">
              <textarea 
                className="w-full h-40 bg-gray-50 border border-gray-100 rounded-[32px] p-8 text-xs font-black text-gray-900 focus:bg-white focus:ring-4 focus:ring-rose-500/10 transition-all placeholder:opacity-20 placeholder:font-black tracking-widest leading-loose"
                placeholder="REASON (E.G. INVALID UTR)..."
                value={rejectionReasonInput}
                onChange={(e) => setRejectionReasonInput(e.target.value)}
                autoFocus
              />
              
              <div className="flex gap-4">
                <button 
                  onClick={() => setRejectionRequestId(null)}
                  className="flex-1 py-5 rounded-[24px] text-[10px] font-black uppercase tracking-widest bg-gray-100 text-gray-400 hover:bg-gray-200 transition-all active:scale-95 border border-gray-100"
                >
                  Abort
                </button>
                <button 
                  onClick={handleConfirmRejection}
                  disabled={!rejectionReasonInput.trim()}
                  className="flex-[2] py-5 rounded-[24px] text-[10px] font-black uppercase tracking-widest bg-rose-600 text-white shadow-2xl shadow-rose-500/20 hover:bg-rose-700 transition-all disabled:opacity-50 disabled:grayscale active:scale-95"
                >
                  Confirm Rejection
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Withdrawal UTR Input Modal */}
      {successWithdrawalId && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 sm:p-6">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSuccessWithdrawalId(null)}
            className="absolute inset-0 bg-[#000000dd] backdrop-blur-xl"
          />
          <motion.div 
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            className="relative bg-white w-full max-w-md rounded-[56px] overflow-hidden shadow-2xl border border-gray-100 p-12 space-y-8"
          >
            <div className="space-y-3">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-4 border border-emerald-100 shadow-sm">
                 <Check size={24} />
              </div>
              <h3 className="text-3xl font-serif italic font-black text-emerald-600 tracking-tighter">Confirm Payment</h3>
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 leading-relaxed">Enter the 12-digit transaction UTR number from your banking app.</p>
            </div>

            <div className="space-y-6">
              <div>
                <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-300 ml-4 mb-2 block">TRANSACTION UTR (12 DIGITS)</label>
                <input 
                  type="text"
                  maxLength={12}
                  className="w-full bg-gray-50 border border-gray-100 rounded-[32px] p-8 text-2xl font-black font-mono text-gray-900 tracking-[0.4em] text-center focus:bg-white focus:ring-4 focus:ring-emerald-500/10 transition-all placeholder:opacity-10 shadow-inner"
                  placeholder="000000000000"
                  value={successUTR}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '').slice(0, 12);
                    setSuccessUTR(val);
                  }}
                  autoFocus
                />
                <div className="flex justify-between items-center mt-4 px-6">
                  <p className="text-[8px] font-black text-gray-400 tracking-widest uppercase">Target ID: {successWithdrawalId}</p>
                  <p className={`text-[9px] font-black ${successUTR.length === 12 ? 'text-emerald-600' : 'text-rose-500'} uppercase tracking-[0.2em]`}>{successUTR.length} / 12 BITS</p>
                </div>
              </div>
              
              <div className="flex gap-4">
                <button 
                  onClick={() => setSuccessWithdrawalId(null)}
                  className="flex-1 py-5 rounded-[24px] text-[10px] font-black uppercase tracking-widest bg-gray-100 text-gray-400 hover:bg-gray-200 transition-all active:scale-95 border border-gray-100"
                >
                  Abort
                </button>
                <button 
                  onClick={handleConfirmSuccess}
                  disabled={successUTR.length !== 12}
                  className="flex-[2] py-5 rounded-[24px] text-[10px] font-black uppercase tracking-widest bg-emerald-600 text-white shadow-2xl shadow-emerald-500/20 hover:bg-emerald-700 transition-all disabled:opacity-50 disabled:grayscale active:scale-95"
                >
                  Finalize Disbursal
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}
