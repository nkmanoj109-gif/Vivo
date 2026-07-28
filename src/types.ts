
export enum TransactionType {
  DEPOSIT = 'DEPOSIT',
  WITHDRAWAL = 'WITHDRAWAL',
  INVESTMENT = 'INVESTMENT',
  BUDGET_SPEND = 'BUDGET_SPEND',
  REFERRAL_COMMISSION = 'REFERRAL_COMMISSION',
  INCOME = 'INCOME',
  WHEEL_SPIN = 'WHEEL_SPIN',
  SPIN_PURCHASE = 'SPIN_PURCHASE',
  REDEEM_GIFT = 'REDEEM_GIFT',
  GIFT_TRANSFER = 'GIFT_TRANSFER',
  ADMIN_ADJUSTMENT = 'ADMIN_ADJUSTMENT',
}

export enum DepositStatus {
  PENDING = 'PENDING',
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
  REJECTED = 'REJECTED',
}

export enum WithdrawalStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  BANK_PROCESSING = 'BANK_PROCESSING',
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
  REJECTED = 'REJECTED',
}

export interface BankDetails {
  holderName: string;
  accountNumber: string;
  bankName: string;
  ifscCode: string;
  branchName?: string;
  upiId?: string;
  usdtAddress?: string;
}

export interface WithdrawalRequest {
  id: string;
  userId: string;
  amount: number;
  receivedAmount: number;
  status: WithdrawalStatus;
  date: string;
  bankDetails: BankDetails;
  payoutMethod?: 'BANK' | 'UPI' | 'USDT';
  rejectionReason?: string;
  utr?: string;
  vipLevel?: number;
  source?: 'BALANCE';
  usdtAmount?: number;
  usdtRate?: number;
}

export interface DepositRequest {
  id: string;
  userId: string;
  amount: number;
  utr: string;
  screenshotUrl: string;
  status: DepositStatus;
  date: string;
  rejectionReason?: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  category: string;
  date: string;
  description: string;
}

export interface Asset {
  symbol: string;
  name: string;
  price: number;
  change24h: number;
  type: 'Low' | 'Medium' | 'High' | 'Growth' | 'Balanced' | 'Conservative' | 'Elite';
  dailyIncome?: number;
  maxQuantity?: number;
  validityDays?: number;
  imageUrl?: string;
  category?: 'long' | 'short';
}

export interface Investment {
  symbol: string;
  name: string;
  shares: number;
  averagePrice: number;
  dailyIncome: number;
  startDate: string;
  validityDays?: number;
  lastIncomeDate?: string;
  incomeCredits?: string[];
  withdrawnEarnings?: number;
  lastClaimTime?: number;
}

export interface Budget {
  category: string;
  limit: number;
  spent: number;
  icon: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'deposit' | 'withdrawal' | 'system' | 'gift' | 'promo' | 'alert';
  status: DepositStatus | WithdrawalStatus;
  amount: number;
  date: string;
  read: boolean;
  claimed?: boolean;
  attachedCode?: string;
}

export interface User {
  id: string;
  phone: string;
  password: string;
  createdAt?: string;
  withdrawalPin?: string;
  isAdmin: boolean;
  username?: string;
  referralCode: string;
  referredBy?: string; // ID of the referrer
  balance: number;
  transactions: Transaction[];
  investments: Investment[];
  bankDetails?: BankDetails;
  isBlocked?: boolean;
  isWithdrawalLocked?: boolean;
  lastCheckIn?: string;
  lastWeeklyBonusClaim?: string;
  lastMonthlyBonusClaim?: string;
  claimedPromoCodes?: string[]; // Array of promo code IDs or codes
  spinCount?: number;
  withdrawalPinResetCount?: number;
  giftBalance?: number;
  legacyReferralCodes?: string[];
  notifications?: AppNotification[];
  avatar?: string;
  activeSessionId?: string;
  securityQuestion1Id?: string;
  securityQuestion1Answer?: string;
  securityQuestion2Id?: string;
  securityQuestion2Answer?: string;
  ipAddress?: string;
  captchaCount?: number;
  captchaEarnings?: number;
  dailyCaptchaCount?: number;
  lastCaptchaDate?: string;
  isAdminOverridden?: boolean;
}

export interface AppState {
  currentUser: User | null;
  registeredUsers: User[];
  balance: number;
  transactions: Transaction[];
  investments: Investment[];
  budgets: Budget[];
  marketAssets: Asset[];
  depositRequests: DepositRequest[];
  withdrawalRequests: WithdrawalRequest[];
  promoCodes: PromoCode[];
  redeemCodes?: RedeemCode[];
  language?: string;
  supportTickets?: SupportTicket[];
  complaints?: Complaint[];
  isAiAssistantEnabled?: boolean;
  isDatabaseOffline?: boolean;
  appSettings?: {
    inviteDomain?: string;
    depositUpi?: string;
    depositBankName?: string;
    depositBankAccountNumber?: string;
    depositBankIfsc?: string;
    depositBankHolder?: string;
    minDeposit?: number;
    minWithdrawal?: number;
    luckySpinMode?: 'all' | 'restricted' | 'only_five' | 'only_ten';
    spinWeight5?: number;
    spinWeight10?: number;
    spinWeight50?: number;
    spinWeight200?: number;
    spinWeight1000?: number;
    spinPrize5?: number;
    spinPrize10?: number;
    spinPrize50?: number;
    spinPrize200?: number;
    spinPrize1000?: number;
    appDownloadUrl?: string;
    dismissedIps?: string[];
    captchaReward?: number;
    supportTelegram?: string;
    supportWhatsapp?: string;
    channelTelegram?: string;
    welcomeTitle?: string;
  };
}

export interface SupportMessage {
  id: string;
  senderId: string;
  text: string;
  date: string;
  isAi: boolean;
}

export interface SupportTicket {
  id: string;
  userId: string;
  messages: SupportMessage[];
  status: 'OPEN' | 'ASSIGNED' | 'CLOSED';
  humanSupportRequired: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PromoCode {
  id: string;
  code: string;
  amount: number;
  minAmount?: number;
  maxAmount?: number;
  isRandom?: boolean;
  minVipLevel?: number;
  maxClaims: number;
  currentClaims: number;
  createdAt: string;
  expiresAt: string;
  isActive: boolean;
}

export interface RedeemCode {
  id: string;
  code: string;
  amount: number;
  minAmount?: number;
  maxAmount?: number;
  isRandom?: boolean;
  minVipLevel?: number;
  maxClaims: number;
  currentClaims: number;
  createdAt: string;
  expiresAt: string;
  isActive: boolean;
  claimedBy?: string[];
}

export const AVATAR_PRESETS = [
  { id: 'avatar_1', icon: '👑', label: 'VIP Crown', bg: 'bg-gradient-to-tr from-amber-500 via-orange-600 to-yellow-400' },
  { id: 'avatar_2', icon: '💎', label: 'Diamond', bg: 'bg-gradient-to-tr from-cyan-500 via-blue-600 to-indigo-500' },
  { id: 'avatar_3', icon: '🚀', label: 'Rocket', bg: 'bg-gradient-to-tr from-purple-600 via-pink-600 to-red-500' },
  { id: 'avatar_4', icon: '🦁', label: 'Lion', bg: 'bg-gradient-to-tr from-rose-500 via-red-600 to-orange-500' },
  { id: 'avatar_5', icon: '💼', label: 'Executive', bg: 'bg-gradient-to-tr from-slate-700 via-gray-900 to-slate-800' },
  { id: 'avatar_6', icon: '🔥', label: 'Blaze', bg: 'bg-gradient-to-tr from-red-500 via-orange-500 to-yellow-500' },
  { id: 'avatar_7', icon: '🌟', label: 'Superstar', bg: 'bg-gradient-to-tr from-indigo-500 via-purple-600 to-indigo-600' },
  { id: 'avatar_8', icon: '⚡', label: 'Quantum', bg: 'bg-gradient-to-tr from-emerald-500 via-teal-600 to-cyan-500' }
];

export enum ComplaintType {
  WITHDRAWAL = 'WITHDRAWAL',
  DEPOSIT = 'DEPOSIT',
  BONUS = 'BONUS',
  APP = 'APP'
}

export interface Complaint {
  id: string;
  userId: string;
  userPhone: string;
  type: ComplaintType;
  status: 'PENDING' | 'RESOLVED' | 'REJECTED';
  createdAt: string;
  updatedAt?: string;

  // Withdrawal complaint details
  withdrawalOrderId?: string;
  withdrawalAmount?: number;
  withdrawalDateTime?: string;
  withdrawalMessage?: string;

  // Deposit complaint details
  depositOrderId?: string;
  depositAmount?: number;
  depositDateTime?: string;
  depositStatus?: string;
  depositVoucherUrl?: string;
  depositUtr?: string;

  // Bonus complaint details
  bonusType?: 'first_deposit' | 'welcome' | 'referral' | 'promotion' | 'other';
  bonusOtherDetails?: string;

  // App complaint details
  appErrorType?: 'registration' | 'login' | 'loading' | 'server';
  appScreenshotUrl?: string;
  appMessage?: string;

  // Admin response
  adminRemarks?: string;
}

