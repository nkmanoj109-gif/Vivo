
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
}

export interface WithdrawalRequest {
  id: string;
  userId: string;
  amount: number;
  receivedAmount: number;
  status: WithdrawalStatus;
  date: string;
  bankDetails: BankDetails;
  payoutMethod?: 'BANK' | 'UPI';
  rejectionReason?: string;
  utr?: string;
  vipLevel?: number;
  source?: 'BALANCE' | 'PLAN_EARNINGS';
  planSymbol?: string;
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
}

export interface Budget {
  category: string;
  limit: number;
  spent: number;
  icon: string;
}

export interface User {
  id: string;
  phone: string;
  password: string;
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
  lastCheckIn?: string;
  lastWeeklyBonusClaim?: string;
  lastMonthlyBonusClaim?: string;
  claimedPromoCodes?: string[]; // Array of promo code IDs or codes
  spinCount?: number;
  withdrawalPinResetCount?: number;
  giftBalance?: number;
  legacyReferralCodes?: string[];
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
  isAiAssistantEnabled?: boolean;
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
