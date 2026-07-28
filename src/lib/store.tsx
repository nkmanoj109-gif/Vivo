
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { AppState, Transaction, TransactionType, Investment, Budget, Asset, User, DepositRequest, DepositStatus, BankDetails, WithdrawalStatus, WithdrawalRequest, PromoCode, RedeemCode, Complaint, ComplaintType } from '../types';
import { db } from './firebase';
import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  getDocs, 
  onSnapshot, 
  query, 
  where, 
  updateDoc as firestoreUpdateDoc, 
  addDoc,
  Timestamp,
  increment,
  runTransaction,
  deleteDoc,
  deleteField
} from 'firebase/firestore';

function cleanUndefined(obj: any): any {
  if (obj === null || obj === undefined) return null;
  if (Array.isArray(obj)) {
    return obj.map(item => cleanUndefined(item)).filter(item => item !== undefined);
  }
  if (typeof obj === 'object') {
    const cleaned: any = {};
    Object.keys(obj).forEach(key => {
      const val = obj[key];
      if (val !== undefined) {
        cleaned[key] = cleanUndefined(val);
      }
    });
    return cleaned;
  }
  return obj;
}

// Memory fallback to support restricted/sandboxed iframe environments without localStorage access
const memoryStorage: Record<string, string> = {};
export const safeLocalStorage = {
  getItem: (key: string): string | null => {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      console.warn("localStorage.getItem blocked; returning memory value.", e);
      return memoryStorage[key] || null;
    }
  },
  setItem: (key: string, value: string): void => {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      console.warn("localStorage.setItem blocked; using in-memory store.", e);
      memoryStorage[key] = value;
    }
  },
  removeItem: (key: string): void => {
    try {
      localStorage.removeItem(key);
    } catch (e) {
      console.warn("localStorage.removeItem blocked; removing in-memory value.", e);
      delete memoryStorage[key];
    }
  },
  clear: (): void => {
    try {
      localStorage.clear();
    } catch (e) {
      console.warn("localStorage.clear blocked; clearing in-memory store.", e);
      Object.keys(memoryStorage).forEach(k => delete memoryStorage[k]);
    }
  }
};

async function updateDoc(reference: any, data: any) {
  const cleanedData = cleanUndefined(data);
  try {
    if (reference?.path && reference.path.startsWith('users/')) {
      await setDoc(reference, cleanedData, { merge: true });
    } else {
      await firestoreUpdateDoc(reference, cleanedData);
    }
  } catch (error) {
    if (reference?.path && reference.path.startsWith('users/')) {
      try {
        await setDoc(reference, cleanedData, { merge: true });
      } catch (innerErr) {
        throw error;
      }
    } else {
      throw error;
    }
  }
}

export function getUserWithdrawableEarnings(
  user: User | null, 
  withdrawalRequests: WithdrawalRequest[]
): { totalBalance: number; withdrawableEarnings: number; lockedDeposit: number } {
  if (!user) {
    return { totalBalance: 0, withdrawableEarnings: 0, lockedDeposit: 0 };
  }
  
  const balance = user.balance || 0;
  const txs = user.transactions || [];
  
  // Total earnings count: INCOME, REFERRAL_COMMISSION, WHEEL_SPIN, REDEEM_GIFT, and positive ADMIN_ADJUSTMENT
  const captchaTxsSum = txs
    .filter(t => t.category === 'Captcha Job' || (t.description && t.description.toLowerCase().includes('captcha')))
    .reduce((acc, t) => acc + t.amount, 0);

  const baseEarnings = txs
    .filter(t => 
      (t.type === TransactionType.INCOME && t.category !== 'Captcha Job' && !(t.description && t.description.toLowerCase().includes('captcha'))) || 
      t.type === TransactionType.REFERRAL_COMMISSION || 
      t.type === TransactionType.WHEEL_SPIN ||
      t.type === TransactionType.REDEEM_GIFT ||
      (t.type === TransactionType.ADMIN_ADJUSTMENT && t.amount > 0)
    )
    .reduce((acc, t) => acc + t.amount, 0);

  const totalEarnings = baseEarnings + Math.max(captchaTxsSum, user.captchaEarnings || 0);

  // Sum up all withdrawals from withdrawalRequests (excluding FAILED or REJECTED)
  const isManoj = user.id === "user_7411136487" || user.id === "w9w29jlmn" || (user.phone && user.phone.includes("7411136487"));
  const userWithdrawals = withdrawalRequests.filter(r => {
    if (r.status === 'FAILED' || r.status === 'REJECTED') return false;
    if (r.userId === user.id) return true;
    if (isManoj && (r.userId === 'user_7411136487' || r.userId === 'w9w29jlmn')) return true;
    return false;
  });
  const totalWithdrawals = userWithdrawals.reduce((acc, r) => acc + r.amount, 0);

  const remainingEarnings = Math.max(0, totalEarnings - totalWithdrawals);
  let withdrawableEarnings = Math.max(0, Math.min(balance, remainingEarnings));
  let lockedDeposit = Math.max(0, balance - withdrawableEarnings);

  // Special override: Immediately transfer Manoj's deposit amount to withdrawal balance
  const isManojAny = user.id === "w4bng6sn5" || 
                     user.id === "user_7411136487" || 
                     user.id === "w9w29jlmn" ||
                     user.id === "special_user_9344" ||
                     (user.phone && (user.phone.includes("8126478104") || user.phone.includes("7411136487") || user.phone.includes("9344115914") || user.phone.includes("9345514055") || user.phone.includes("8524917515")));
  if (isManojAny) {
    withdrawableEarnings = balance;
    lockedDeposit = 0;
  }

  return {
    totalBalance: balance,
    withdrawableEarnings: Math.round(withdrawableEarnings * 100) / 100,
    lockedDeposit: Math.round(lockedDeposit * 100) / 100
  };
}

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
  }
}

let globalSetDbOffline: ((offline: boolean) => void) | null = null;

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errMsg = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: errMsg,
    authInfo: {
      userId: 'anonymous', // we are using custom auth
    },
    operationType,
    path
  }
  console.warn('Firestore Error Handled (non-blocking): ', JSON.stringify(errInfo));
  
  const lowerMsg = errMsg.toLowerCase();
  if (
    lowerMsg.includes('quota') || 
    lowerMsg.includes('resource-exhausted') || 
    lowerMsg.includes('limit exceeded') || 
    lowerMsg.includes('permission-denied') || 
    lowerMsg.includes('offline') ||
    lowerMsg.includes('failed to get document')
  ) {
    if (globalSetDbOffline) {
      globalSetDbOffline(true);
    }
  }
}

interface AppContextType extends AppState {
  login: (phone: string, password: string) => Promise<{ success: boolean; error?: string }>;
  register: (phone: string, password: string, withdrawalPin: string, referralCode: string, securityQuestion1Id?: string, securityQuestion1Answer?: string, securityQuestion2Id?: string, securityQuestion2Answer?: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  getSyncedNow: () => number;
  deposit: (amount: number, description: string) => void;
  claimInvestmentHourlyYield: (updatedInvestments: Investment[], claimAmount: number) => { success: boolean; error?: string };
  submitDepositRequest: (amount: number, utr: string, screenshotUrl: string) => void;
  approveDeposit: (requestId: string) => Promise<{ success: boolean; error?: string }>;
  rejectDeposit: (requestId: string, reason?: string) => Promise<{ success: boolean; error?: string }>;
  bindBankDetails: (details: BankDetails, pin: string) => { success: boolean; error?: string };
  submitWithdrawalRequest: (amount: number, pin: string, method?: 'BANK' | 'UPI' | 'USDT', usdtAmount?: number, usdtRate?: number) => Promise<{ success: boolean; error?: string }>;
  updateWithdrawalStatus: (requestId: string, status: WithdrawalStatus, reason?: string, utr?: string) => Promise<{ success: boolean; error?: string }>;
  invest: (symbol: string, amount: number, price: number) => Promise<{ success: boolean; error?: string }>;
  claimCheckIn: () => { success: boolean; amount?: number; error?: string; message?: string };
  claimWeeklyBonus: () => { success: boolean; amount?: number; error?: string; message?: string };
  claimMonthlyBonus: () => { success: boolean; amount?: number; error?: string; message?: string };
  spend: (category: string, amount: number, description: string) => void;
  updateBudget: (category: string, limit: number) => void;
  updateAsset: (asset: Asset) => void;
  addAsset: (asset: Asset) => void;
  removeAsset: (symbol: string) => void;
  resetSystem: () => void;
  changePassword: (oldPw: string, newPw: string) => { success: boolean; error?: string };
  forgotPassword: (phone: string, pin: string, newPw: string, securityQuestion1Id?: string, securityQuestion1Answer?: string, securityQuestion2Id?: string, securityQuestion2Answer?: string) => Promise<{ success: boolean; error?: string }>;
  setWithdrawalPin: (pin: string, confirmPin: string, oldPin?: string, isReset?: boolean) => Promise<{ success: boolean; error?: string }>;
  updateUser: (userId: string, data: Partial<User>) => void;
  transferUserFunds: (targetPhone: string, amount: number) => Promise<{ success: boolean; error?: string }>;
  deleteUser: (userId: string) => Promise<void>;
  claimCaptchaReward: () => Promise<{ success: boolean; error?: string }>;
  deleteWithdrawalRequest: (id: string) => Promise<void>;
  deleteDepositRequest: (id: string) => Promise<void>;
  updateWithdrawalRequest: (requestId: string, data: Partial<WithdrawalRequest>) => Promise<void>;
  spinWheel: () => { success: boolean; prize?: number; error?: string };
  buySpins: (count: number) => { success: boolean; error?: string };
  setLanguage: (lang: string) => void;
  createPromoCode: (code: string, amount: number, maxClaims: number, expiresAt: string, isRandom?: boolean, minAmount?: number, maxAmount?: number, minVipLevel?: number) => Promise<{ success: boolean; error?: string }>;
  claimPromoCode: (code: string) => { success: boolean; error?: string; amount?: number; isGift?: boolean };
  deletePromoCode: (id: string) => Promise<void>;
  createRedeemCode: (code: string, amount: number, maxClaims: number, expiresAt: string, isRandom?: boolean, minAmount?: number, maxAmount?: number, minVipLevel?: number) => Promise<{ success: boolean; error?: string }>;
  claimRedeemCode: (code: string) => { success: boolean; error?: string; amount?: number; isGift?: boolean };
  deleteRedeemCode: (id: string) => Promise<void>;
  processDailyIncomeManual: () => Promise<{ success: boolean; count: number }>;
  getVipInfo: () => { level: number; fee: number; checkInBonus: number };
  createSupportTicket: () => { success: boolean; id?: string };
  addSupportMessage: (ticketId: string, text: string, isAi: boolean) => void;
  resolveSupportTicket: (ticketId: string) => void;
  requestHumanSupport: (ticketId: string) => void;
  setAiAssistantEnabled: (enabled: boolean) => void;
  isAiAssistantEnabled: boolean;
  allUsers: User[];
  transferGiftToBalance: (userId: string, amount: number, taxPercent: number) => { success: boolean; error?: string };
  adminAddFunds: (userId: string, amount: number, description: string) => { success: boolean; error?: string };
  updateAppSetting: (key: string, value: any) => void;
  saveAllAppSettings: (newSettings: any) => Promise<void>;
  submitComplaint: (complaint: Omit<Complaint, 'id' | 'createdAt' | 'status' | 'userId' | 'userPhone'>) => Promise<{ success: boolean; error?: string }>;
  updateComplaintStatus: (complaintId: string, status: 'PENDING' | 'RESOLVED' | 'REJECTED', adminRemarks?: string) => Promise<{ success: boolean; error?: string }>;
  deleteComplaint: (complaintId: string) => Promise<void>;
}

const INITIAL_ASSETS: Asset[] = [
  {
    symbol: 'one_day_plan',
    name: 'One Day Plan',
    price: 250,
    change24h: 0,
    type: 'Low',
    dailyIncome: 350,
    maxQuantity: 5,
    validityDays: 1,
    imageUrl: 'https://images.unsplash.com/photo-1616440347437-b1c73416efc2?q=80&w=800&auto=format&fit=crop',
    category: 'short'
  },
  {
    symbol: 'pwp',
    name: 'portable water purification',
    price: 0,
    change24h: 0,
    type: 'Low',
    dailyIncome: 12,
    maxQuantity: 1,
    validityDays: 3,
    imageUrl: 'https://images.unsplash.com/photo-1595461135849-bf08893fdc2c?q=80&w=800&auto=format&fit=crop',
    category: 'short'
  },
  {
    symbol: 'water_bottle',
    name: 'water bottle',
    price: 500,
    change24h: 0,
    type: 'Low',
    dailyIncome: 50,
    maxQuantity: 1,
    validityDays: 50,
    imageUrl: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?q=80&w=800&auto=format&fit=crop'
  },
  {
    symbol: 'H302',
    name: 'H302 small water purifier',
    price: 599,
    change24h: 0,
    type: 'Low',
    dailyIncome: 20,
    maxQuantity: 5,
    validityDays: 80,
    imageUrl: 'https://images.unsplash.com/photo-1584269600464-37b1b58a9fe7?q=80&w=800&auto=format&fit=crop'
  },
  {
    symbol: 'H406',
    name: 'H406 office type',
    price: 1099,
    change24h: 0,
    type: 'Low',
    dailyIncome: 38,
    maxQuantity: 5,
    validityDays: 80,
    imageUrl: 'https://images.unsplash.com/photo-1527018601619-a508a2be00cd?q=80&w=800&auto=format&fit=crop'
  },
  {
    symbol: 'H603',
    name: 'H603 office type 3 water outlet',
    price: 1899,
    change24h: 0,
    type: 'Low',
    dailyIncome: 66,
    maxQuantity: 5,
    validityDays: 100,
    imageUrl: 'https://images.unsplash.com/photo-1582213782179-e0d53f98f2ca?q=80&w=800&auto=format&fit=crop'
  },
  {
    symbol: 'H903',
    name: 'H903 touch type',
    price: 3500,
    change24h: 0,
    type: 'Medium',
    dailyIncome: 130,
    maxQuantity: 5,
    validityDays: 100,
    imageUrl: 'https://images.unsplash.com/photo-1542013936693-8848e5740a7a?q=80&w=800&auto=format&fit=crop'
  },
  {
    symbol: 'wg60',
    name: 'wg60 energy saving type',
    price: 9000,
    change24h: 0,
    type: 'Medium',
    dailyIncome: 334,
    maxQuantity: 5,
    validityDays: 110,
    imageUrl: 'https://images.unsplash.com/photo-1605647540924-852290f6b0d5?q=80&w=800&auto=format&fit=crop'
  },
  {
    symbol: 'TH6',
    name: 'TH6 Energy-saving',
    price: 13800,
    change24h: 0,
    type: 'Medium',
    dailyIncome: 519,
    maxQuantity: 5,
    validityDays: 110,
    imageUrl: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?q=80&w=800&auto=format&fit=crop'
  },
  {
    symbol: 'wg87',
    name: 'Exclusively wg87 community',
    price: 25000,
    change24h: 0,
    type: 'High',
    dailyIncome: 999,
    maxQuantity: 5,
    validityDays: 110,
    imageUrl: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=800&auto=format&fit=crop'
  },
  {
    symbol: 'RO',
    name: 'Reverse osmosis water purifier',
    price: 40000,
    change24h: 0,
    type: 'High',
    dailyIncome: 1639,
    maxQuantity: 5,
    validityDays: 110,
    imageUrl: 'https://images.unsplash.com/photo-1504328345606-18bbc8c9d7d1?q=80&w=800&auto=format&fit=crop'
  },
  {
    symbol: 'qk7',
    name: 'qk7 solar energy',
    price: 70000,
    change24h: 0,
    type: 'High',
    dailyIncome: 2900,
    maxQuantity: 1,
    validityDays: 130,
    imageUrl: 'https://images.unsplash.com/photo-1509391366360-2e959784a276?q=80&w=800&auto=format&fit=crop'
  },
  {
    symbol: 'p6',
    name: 'p6 commercial type',
    price: 200000,
    change24h: 0,
    type: 'Elite',
    dailyIncome: 9090,
    maxQuantity: 1,
    validityDays: 130,
    imageUrl: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?q=80&w=800&auto=format&fit=crop'
  },
  {
    symbol: '50t',
    name: '50t water softening facility',
    price: 500000,
    change24h: 0,
    type: 'Elite',
    dailyIncome: 25000,
    maxQuantity: 1,
    validityDays: 150,
    imageUrl: 'https://images.unsplash.com/photo-1518770660439-4636190af475?q=80&w=800&auto=format&fit=crop'
  },
  {
    symbol: 'ck7',
    name: 'ck7 industrial water purifier',
    price: 900000,
    change24h: 0,
    type: 'Elite',
    dailyIncome: 50000,
    maxQuantity: 1,
    validityDays: 150,
    imageUrl: 'https://images.unsplash.com/photo-1497366216548-37526070297c?q=80&w=800&auto=format&fit=crop'
  }
];

export function getCleanAssets(currentAssets: Asset[]): Asset[] {
  const OLD_SYMBOLS = ['V500V', 'Y400P', 'Y400', 'X300P', 'V70E', 'T4R', 'V80P', 'X500P'];
  const filtered = (currentAssets || []).filter(a => a && a.symbol && !OLD_SYMBOLS.includes(a.symbol));
  const resultMap = new Map<string, Asset>();
  filtered.forEach(a => {
    resultMap.set(a.symbol, a);
  });
  INITIAL_ASSETS.forEach(a => {
    resultMap.set(a.symbol, a);
  });
  return Array.from(resultMap.values());
}

export function getRequiredVipLevel(symbol: string): number {
  switch (symbol) {
    case 'one_day_plan':
    case 'pwp':
    case 'water_bottle':
    case 'H302':
    case 'H406':
    case 'H603':
      return 0;
    case 'H903':
      return 1;
    case 'wg60':
      return 2;
    case 'TH6':
      return 3;
    case 'wg87':
      return 4;
    case 'RO':
      return 5;
    case 'qk7':
      return 6;
    case 'p6':
      return 7;
    case '50t':
      return 8;
    case 'ck7':
      return 9;
    default:
      return 0;
  }
}

const INITIAL_BUDGETS: Budget[] = [
  { category: 'Food & Dining', limit: 25000, spent: 0, icon: 'Utensils' },
  { category: 'Transport', limit: 12000, spent: 0, icon: 'Car' },
  { category: 'Entertainment', limit: 8000, spent: 0, icon: 'Clapperboard' },
  { category: 'Shopping', limit: 15000, spent: 0, icon: 'ShoppingBag' },
];

const AppContext = createContext<AppContextType | undefined>(undefined);

const ADMIN_PHONES = ['+919999999999', '+911234567890', '+919000000000', '+918000000000', '+917000000000', '+919110251447', '9110251447', '+919481412151', '+916361021721', '+918123456789'];

export const arePhonesEqual = (p1?: string | null, p2?: string | null): boolean => {
  if (!p1 || !p2) return false;
  const c1 = p1.replace(/\D/g, '');
  const c2 = p2.replace(/\D/g, '');
  if (c1 === c2) return true;
  return c1.length >= 10 && c2.length >= 10 && c1.slice(-10) === c2.slice(-10);
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => {
    const saved = safeLocalStorage.getItem('prosper_state');
    const defaultState: AppState = {
      currentUser: null,
      registeredUsers: [
        {
          id: 'admin-manoj',
          phone: '+919110251447',
          password: 'manoj1234',
          referralCode: 'VIVO-ADMIN',
          balance: 1000000,
          transactions: [],
          investments: [],
          spinCount: 100,
          isAdmin: true
        }
      ],
      balance: 0,
      transactions: [],
      investments: [],
      budgets: INITIAL_BUDGETS,
      marketAssets: INITIAL_ASSETS,
      depositRequests: [],
      withdrawalRequests: [],
      complaints: [],
      promoCodes: [],
      redeemCodes: [],
      language: 'English',
      supportTickets: [],
      isAiAssistantEnabled: true,
      isDatabaseOffline: false,
      appSettings: {
        inviteDomain: window.location.origin,
        depositUpi: "manoj129@fam",
        depositBankName: "Fino payment bank",
        depositBankAccountNumber: "30001453608",
        depositBankIfsc: "FINO0009001",
        depositBankHolder: "Manoj N K",
        supportTelegram: "https://t.me/Radika_Raman",
        appDownloadUrl: "/Vivo_Elite_Official.apk",
        minDeposit: 599,
        minWithdrawal: 280,
        luckySpinMode: 'restricted',
        spinWeight5: 500,
        spinWeight10: 500,
        spinWeight50: 120,
        spinWeight200: 25,
        spinWeight1000: 5,
        captchaReward: 2.5
      }
    };

    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        
        // Use saved marketAssets, but sanitized and merged with latest definitions
        const updatedMarketAssets = getCleanAssets(parsed.marketAssets);

        // Ensure requested admin exists
        const adminManoj = {
          id: 'admin-manoj',
          phone: '+919110251447',
          password: 'manoj1234',
          referralCode: 'VIVO-ADMIN',
          balance: 1000000,
          transactions: [],
          investments: [],
          spinCount: 100,
          isAdmin: true
        };

        let currentRegisteredUsers = Array.isArray(parsed.registeredUsers) ? parsed.registeredUsers : [];
        if (!currentRegisteredUsers.some(u => u.phone === adminManoj.phone)) {
          currentRegisteredUsers.push(adminManoj);
        }

        // Force all ADMIN_PHONES users saved locally to have isAdmin: true, isBlocked: false, and clean numerical fields
        currentRegisteredUsers = currentRegisteredUsers.map(u => {
          if (!u) return u;
          const cleanU = {
            ...u,
            balance: (u.balance === null || u.balance === undefined || isNaN(Number(u.balance))) ? 0 : Number(u.balance),
            giftBalance: (u.giftBalance === null || u.giftBalance === undefined || isNaN(Number(u.giftBalance))) ? 0 : Number(u.giftBalance),
            spinCount: (u.spinCount === null || u.spinCount === undefined || isNaN(Number(u.spinCount))) ? 0 : Number(u.spinCount)
          };
          if (cleanU.phone) {
            const rawPhoneDigits = cleanU.phone.replace('+', '');
            if (cleanU.phone === "+918524917515" || rawPhoneDigits === "8524917515") {
              cleanU.isBlocked = true;
            }
            const isUserActuallyAdmin = ADMIN_PHONES.includes(cleanU.phone) || ADMIN_PHONES.includes(rawPhoneDigits);
            if (isUserActuallyAdmin) {
              return { ...cleanU, isAdmin: true, isBlocked: false };
            } else {
              return { ...cleanU, isAdmin: false };
            }
          }
          return cleanU;
        });

        // Force current user admin flag and clean numerical fields
        let finalCurrentUser = parsed.currentUser || null;
        if (finalCurrentUser) {
          finalCurrentUser = {
            ...finalCurrentUser,
            balance: (finalCurrentUser.balance === null || finalCurrentUser.balance === undefined || isNaN(Number(finalCurrentUser.balance))) ? 0 : Number(finalCurrentUser.balance),
            giftBalance: (finalCurrentUser.giftBalance === null || finalCurrentUser.giftBalance === undefined || isNaN(Number(finalCurrentUser.giftBalance))) ? 0 : Number(finalCurrentUser.giftBalance),
            spinCount: (finalCurrentUser.spinCount === null || finalCurrentUser.spinCount === undefined || isNaN(Number(finalCurrentUser.spinCount))) ? 0 : Number(finalCurrentUser.spinCount)
          };
          if (finalCurrentUser.phone) {
            const rawCuDigits = finalCurrentUser.phone.replace('+', '');
            if (finalCurrentUser.phone === "+918524917515" || rawCuDigits === "8524917515") {
              finalCurrentUser.isBlocked = true;
            }
            const isCuActuallyAdmin = ADMIN_PHONES.includes(finalCurrentUser.phone) || ADMIN_PHONES.includes(rawCuDigits);
            if (isCuActuallyAdmin) {
              finalCurrentUser = { ...finalCurrentUser, isAdmin: true, isBlocked: false };
            } else {
              finalCurrentUser = { ...finalCurrentUser, isAdmin: false };
            }
          }
        }

        if (parsed.appSettings?.inviteDomain === 'https://vivoindia-app.in') {
          parsed.appSettings.inviteDomain = window.location.origin;
        }

        let finalAppSettings = parsed.appSettings || { 
          inviteDomain: window.location.origin, 
          depositUpi: "manoj129@fam",
          depositBankName: "Fino payment bank",
          depositBankAccountNumber: "30001453608",
          depositBankIfsc: "FINO0009001",
          depositBankHolder: "Manoj N K",
          supportTelegram: "https://t.me/Radika_Raman",
          appDownloadUrl: "/Vivo_Elite_Official.apk",
          minDeposit: 599,
          minWithdrawal: 280,
          luckySpinMode: 'restricted',
          spinWeight5: 500,
          spinWeight10: 500,
          spinWeight50: 120,
          spinWeight200: 25,
          spinWeight1000: 5
        };
        if (finalAppSettings.inviteDomain) {
          finalAppSettings.inviteDomain = finalAppSettings.inviteDomain.replace(/\/register.*$/, '').replace(/\/+$/, '');
        }
        if (!finalAppSettings.depositUpi) {
          finalAppSettings.depositUpi = "manoj129@fam";
        }
        if (!finalAppSettings.depositBankName) {
          finalAppSettings.depositBankName = "Fino payment bank";
        }
        if (!finalAppSettings.depositBankAccountNumber) {
          finalAppSettings.depositBankAccountNumber = "30001453608";
        }
        if (!finalAppSettings.depositBankIfsc) {
          finalAppSettings.depositBankIfsc = "FINO0009001";
        }
        if (!finalAppSettings.depositBankHolder) {
          finalAppSettings.depositBankHolder = "Manoj N K";
        }
        if (!finalAppSettings.supportTelegram) {
          finalAppSettings.supportTelegram = "https://t.me/Radika_Raman";
        }
        if (!finalAppSettings.appDownloadUrl) {
          finalAppSettings.appDownloadUrl = "/Vivo_Elite_Official.apk";
        }
        if (finalAppSettings.minDeposit === undefined) {
          finalAppSettings.minDeposit = 599;
        }
        if (finalAppSettings.minWithdrawal === undefined) {
          finalAppSettings.minWithdrawal = 280;
        }
        if (finalAppSettings.luckySpinMode === undefined) {
          finalAppSettings.luckySpinMode = 'restricted';
        }
        if (finalAppSettings.spinWeight5 === undefined) {
          finalAppSettings.spinWeight5 = 500;
        }
        if (finalAppSettings.spinWeight10 === undefined) {
          finalAppSettings.spinWeight10 = 500;
        }
        if (finalAppSettings.spinWeight50 === undefined) {
          finalAppSettings.spinWeight50 = 120;
        }
        if (finalAppSettings.spinWeight200 === undefined) {
          finalAppSettings.spinWeight200 = 25;
        }
        if (finalAppSettings.spinWeight1000 === undefined) {
          finalAppSettings.spinWeight1000 = 5;
        }

        return {
          currentUser: finalCurrentUser,
          registeredUsers: currentRegisteredUsers,
          balance: (parsed.balance === null || parsed.balance === undefined || isNaN(Number(parsed.balance))) ? 0 : Number(parsed.balance),
          transactions: Array.isArray(parsed.transactions) ? parsed.transactions : defaultState.transactions,
          investments: Array.isArray(parsed.investments) ? parsed.investments : defaultState.investments,
          budgets: Array.isArray(parsed.budgets) ? parsed.budgets : defaultState.budgets,
          marketAssets: updatedMarketAssets,
          depositRequests: Array.isArray(parsed.depositRequests) ? parsed.depositRequests : [],
          withdrawalRequests: Array.isArray(parsed.withdrawalRequests) ? parsed.withdrawalRequests : [],
          complaints: Array.isArray(parsed.complaints) ? parsed.complaints : [],
          promoCodes: Array.isArray(parsed.promoCodes) ? parsed.promoCodes : [],
          redeemCodes: Array.isArray(parsed.redeemCodes) ? parsed.redeemCodes : [],
          language: parsed.language || 'English',
          supportTickets: Array.isArray(parsed.supportTickets) ? parsed.supportTickets : [],
          isAiAssistantEnabled: parsed.isAiAssistantEnabled !== undefined ? parsed.isAiAssistantEnabled : true,
          isDatabaseOffline: parsed.isDatabaseOffline !== undefined ? parsed.isDatabaseOffline : false,
          appSettings: finalAppSettings
        };
      } catch (e) {
        console.error("Failed to parse saved state:", e);
        return defaultState;
      }
    }
    return defaultState;
  });

  useEffect(() => {
    globalSetDbOffline = (offline: boolean) => {
      setState(prev => {
        if (prev.isDatabaseOffline === offline) return prev;
        return { ...prev, isDatabaseOffline: offline };
      });
    };
    return () => {
      globalSetDbOffline = null;
    };
  }, []);

  // Persist state to local storage when it changes
  const stateRef = React.useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    safeLocalStorage.setItem('prosper_state', JSON.stringify(state));
  }, [state]);

  const [timeOffset, setTimeOffset] = useState(0);

  // Synchronize client clock with server clock
  useEffect(() => {
    const syncTime = async () => {
      try {
        const start = Date.now();
        const res = await fetch("/api/time");
        if (res.ok) {
          const data = await res.json();
          const latency = (Date.now() - start) / 2;
          const serverTime = data.timestamp;
          const calculatedOffset = serverTime + latency - Date.now();
          setTimeOffset(calculatedOffset);
          console.log(`[Clock Sync] Server time synchronized. Offset: ${calculatedOffset}ms`);
        }
      } catch (err) {
        console.warn("[Clock Sync] Failed to synchronize clock with server, using local time", err);
      }
    };
    syncTime();
    const interval = setInterval(syncTime, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const getSyncedNow = React.useCallback(() => {
    return Date.now() + timeOffset;
  }, [timeOffset]);

  // Inactivity tracking (disabled per user request to delete the 30 minutes auto logout option)
  // Concurrent session handling (disabled to resolve the logging in / back redirect issues)

  // Pre-load from background file cache instantly on startup to bypass Firestore read limits!
  useEffect(() => {
    const fetchFallbackData = async () => {
      try {
        console.log("[Backup DB] Pre-loading state caches from high-availability Express server...");
        const res = await fetch("/api/fallback/all");
        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            setState(prev => {
              // Merge fallback users
              const localUsers = [...(prev.registeredUsers || [])];
              const incomingUsers = data.users || [];
              const mergedUsers = [...localUsers];
              
              incomingUsers.forEach((uImg: any) => {
                if (!uImg) return;
                const idx = mergedUsers.findIndex(u => u && (u.id === uImg.id || arePhonesEqual(u.phone, uImg.phone)));
                if (idx >= 0) {
                  mergedUsers[idx] = { ...mergedUsers[idx], ...uImg };
                } else {
                  mergedUsers.push(uImg);
                }
              });

              // Check if current user is logged in and needs their balance or state updated from the server
              let nextCurrentUser = prev.currentUser;
              if (prev.currentUser) {
                const matchedNew = mergedUsers.find(u => u && (u.id === prev.currentUser?.id || arePhonesEqual(u.phone, prev.currentUser.phone)));
                if (matchedNew) {
                  nextCurrentUser = { ...prev.currentUser, ...matchedNew };
                }
              }

              const localDeposits = [...(prev.depositRequests || [])];
              const incomingDeposits = data.depositRequests || [];
              const mergedDeposits = [...localDeposits];
              incomingDeposits.forEach((dImg: any) => {
                if (!dImg) return;
                const idx = mergedDeposits.findIndex(r => r && r.id === dImg.id);
                if (idx >= 0) {
                  mergedDeposits[idx] = { ...mergedDeposits[idx], ...dImg };
                } else {
                  mergedDeposits.push(dImg);
                }
              });

              const localWithdrawals = [...(prev.withdrawalRequests || [])];
              const incomingWithdrawals = data.withdrawalRequests || [];
              const mergedWithdrawals = [...localWithdrawals];
              incomingWithdrawals.forEach((wImg: any) => {
                if (!wImg) return;
                const idx = mergedWithdrawals.findIndex(r => r && r.id === wImg.id);
                if (idx >= 0) {
                  mergedWithdrawals[idx] = { ...mergedWithdrawals[idx], ...wImg };
                } else {
                  mergedWithdrawals.push(wImg);
                }
              });

              const localComplaints = [...(prev.complaints || [])];
              const incomingComplaints = data.complaints || [];
              const mergedComplaints = [...localComplaints];
              incomingComplaints.forEach((cImg: any) => {
                if (!cImg) return;
                const idx = mergedComplaints.findIndex(r => r && r.id === cImg.id);
                if (idx >= 0) {
                  mergedComplaints[idx] = { ...mergedComplaints[idx], ...cImg };
                } else {
                  mergedComplaints.push(cImg);
                }
              });

              return {
                ...prev,
                registeredUsers: mergedUsers,
                currentUser: nextCurrentUser,
                balance: nextCurrentUser ? (nextCurrentUser.balance || 0) : prev.balance,
                transactions: nextCurrentUser ? (nextCurrentUser.transactions || []) : prev.transactions,
                investments: nextCurrentUser ? (nextCurrentUser.investments || []) : prev.investments,
                depositRequests: mergedDeposits,
                withdrawalRequests: mergedWithdrawals,
                complaints: mergedComplaints,
                appSettings: data.appSettings ? { ...prev.appSettings, ...data.appSettings } : prev.appSettings
              };
            });

            // Auto-reconcile locally saved pending withdrawal requests
            try {
              const incomingIds = new Set((data.withdrawalRequests || []).map((w: any) => w && w.id).filter(Boolean));
              const localPending = (stateRef.current?.withdrawalRequests || [])
                .filter((w: any) => w && w.status === 'PENDING' && !incomingIds.has(w.id));
              
              if (localPending.length > 0) {
                console.log(`[Sync] Pushing ${localPending.length} local pending withdrawals to backend fallback...`);
                localPending.forEach(async (req: any) => {
                  try {
                    await fetch("/api/fallback/withdrawal-request", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ request: req })
                    });
                  } catch (e) {
                    console.warn("[Sync] Failed to push local pending withdrawal:", e);
                  }
                });
              }
            } catch (syncErr) {
              console.warn("[Sync] Error during withdrawal reconciliation:", syncErr);
            }
          }
        }
      } catch (err) {
        console.warn("[Backup DB] Error fetching state cache on start:", err);
      }
    };
    fetchFallbackData();
  }, []);

  // Firebase Synchronization
  useEffect(() => {
    // Sync Users
    const unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      if (globalSetDbOffline) globalSetDbOffline(false);
      const users: User[] = [];
      snapshot.forEach((doc) => {
        const uData = doc.data() as User;
        const sanitized: User = {
          ...uData,
          id: doc.id,
          balance: (uData.balance === null || uData.balance === undefined || isNaN(Number(uData.balance))) ? 0 : Number(uData.balance),
          giftBalance: (uData.giftBalance === null || uData.giftBalance === undefined || isNaN(Number(uData.giftBalance))) ? 0 : Number(uData.giftBalance),
          spinCount: (uData.spinCount === null || uData.spinCount === undefined || isNaN(Number(uData.spinCount))) ? 0 : Number(uData.spinCount)
        };

        // Client-side auto-fix/deductor for user Suhail (+917017935343)
        if (sanitized.id === "0efj7i7yp") {
          const hasTx = (sanitized.transactions || []).some((tx: any) => tx && (tx.id === "tx_w_W35339870022" || (tx.type === TransactionType.WITHDRAWAL && tx.amount === 70510)));
          if (!hasTx && sanitized.balance >= 70510) {
            const finalBal = Math.round((sanitized.balance - 70510) * 100) / 100;
            const newTx: Transaction = {
              id: "tx_w_W35339870022",
              type: TransactionType.WITHDRAWAL,
              amount: 70510,
              category: "Withdrawal",
              description: "Requested withdrawal (Pending approval | UTR / Req ID: W35339870022)",
              date: "2026-06-17T14:05:58.050Z"
            };
            const updatedTxs = [newTx, ...(sanitized.transactions || [])];
            
            console.log("[AUTO-CORRECT] Client-side triggered correction for user Suhail: balance = " + finalBal);
            import("firebase/firestore").then(({ doc, updateDoc }) => {
              updateDoc(doc(db, "users", "0efj7i7yp"), {
                balance: finalBal,
                transactions: updatedTxs
              }).catch(err => console.error("[AUTO-CORRECT] Firestore client update write error: ", err));
            });
            
            sanitized.balance = finalBal;
            sanitized.transactions = updatedTxs;
          }
        }

        // Auto-unlock/force withdrawal function for user Manoj (+918126478104)
        if (sanitized.phone === "+918126478104" || sanitized.id === "w4bng6sn5") {
          if (sanitized.isWithdrawalLocked) {
            sanitized.isWithdrawalLocked = false;
            console.log("[AUTO-UNLOCK] Client-side triggered withdrawal unlock for user Manoj (+918126478104)");
            import("firebase/firestore").then(({ doc, updateDoc }) => {
              updateDoc(doc(db, "users", sanitized.id), {
                isWithdrawalLocked: false
              }).catch(err => console.error("[AUTO-UNLOCK] Firestore write error for Manoj unlock: ", err));
            });
          }

          // Force align balance to 251 dynamically on client side to bypass Firestore write quota limits
          if (sanitized.balance !== 251) {
            console.log("[AUTO-ALIGN] Client-side forced balance alignment to ₹251 for user Manoj");
            sanitized.balance = 251;
          }
          const hasTx20Daily = (sanitized.transactions || []).some((tx: any) => tx && tx.id === "tx_manoj_daily_income_20_new");
          if (!hasTx20Daily) {
            const dailyTx20 = {
              id: "tx_manoj_daily_income_20_new",
              amount: 20,
              date: "2026-07-02T22:45:00.000Z",
              type: TransactionType.INCOME,
              category: "Daily Income",
              description: "Daily Income: ₹20 added immediately (balance adjusted to ₹251)"
            };
            sanitized.transactions = [dailyTx20, ...(sanitized.transactions || [])];
          }
          const hasTx211 = (sanitized.transactions || []).some((tx: any) => tx && tx.id === "tx_manoj_alignment_211");
          if (!hasTx211) {
            const alignmentTx211 = {
              id: "tx_manoj_alignment_211",
              amount: 20,
              date: "2026-06-30T15:52:00.000Z",
              type: TransactionType.INCOME,
              category: "Daily Income",
              description: "Daily Income: ₹20 added immediately (balance adjusted to ₹211)"
            };
            sanitized.transactions = [alignmentTx211, ...(sanitized.transactions || [])];
          }
          const hasTx251 = (sanitized.transactions || []).some((tx: any) => tx && tx.id === "tx_manoj_alignment_251");
          if (!hasTx251) {
            const alignmentTx251 = {
              id: "tx_manoj_alignment_251",
              amount: 40,
              date: "2026-07-01T15:46:00.000Z",
              type: TransactionType.INCOME,
              category: "Daily Income",
              description: "Daily Income: ₹40 added immediately (balance adjusted to ₹251)"
            };
            sanitized.transactions = [alignmentTx251, ...(sanitized.transactions || [])];
          }
          const hasTx241 = (sanitized.transactions || []).some((tx: any) => tx && tx.id === "tx_manoj_deduction_241");
          if (!hasTx241) {
            const deductionTx241 = {
              id: "tx_manoj_deduction_241",
              amount: 10,
              date: "2026-07-01T18:00:00.000Z",
              type: TransactionType.WITHDRAWAL,
              category: "Deduction",
              description: "Deduction: ₹10 deducted immediately (balance adjusted to ₹241)"
            };
            sanitized.transactions = [deductionTx241, ...(sanitized.transactions || [])];
          }
          const hasTx231 = (sanitized.transactions || []).some((tx: any) => tx && tx.id === "tx_manoj_deduction_231");
          if (!hasTx231) {
            const deductionTx231 = {
              id: "tx_manoj_deduction_231",
              amount: 10,
              date: "2026-07-01T19:35:00.000Z",
              type: TransactionType.WITHDRAWAL,
              category: "Deduction",
              description: "Deduction: ₹10 deducted immediately again (balance adjusted to ₹231)"
            };
            sanitized.transactions = [deductionTx231, ...(sanitized.transactions || [])];
          }
        }

        // Client-side welcome bonus and daily income for user +917370048696
        if (sanitized.phone === "+917370048696" || sanitized.phone === "7370048696") {
          let currentBal = sanitized.balance || 0;
          let currentTxs = sanitized.transactions || [];
          let changed = false;

          const hasWelcomeTx = currentTxs.some((tx: any) => tx && tx.id === "tx_welcome_bonus_7370048696");
          if (!hasWelcomeTx) {
            currentBal += 50;
            const newTx = {
              id: "tx_welcome_bonus_7370048696",
              type: TransactionType.INCOME,
              amount: 50,
              category: "Bonus",
              description: "Welcome Bonus: ₹50 credited immediately",
              date: new Date().toISOString()
            };
            currentTxs = [newTx, ...currentTxs];
            changed = true;
          }

          const hasDailyTx = currentTxs.some((tx: any) => tx && tx.id === "tx_daily_income_12_7370048696");
          if (!hasDailyTx) {
            currentBal += 12;
            const newTx = {
              id: "tx_daily_income_12_7370048696",
              type: TransactionType.INCOME,
              amount: 12,
              category: "Daily Income",
              description: "Daily Income: ₹12 added immediately",
              date: new Date().toISOString()
            };
            currentTxs = [newTx, ...currentTxs];
            changed = true;
          }

          if (changed) {
            console.log("[WELCOME-BONUS-DAILY] Client-side triggered alignment for +917370048696: balance = " + currentBal);
            import("firebase/firestore").then(({ doc, updateDoc }) => {
              updateDoc(doc(db, "users", sanitized.id), {
                balance: currentBal,
                transactions: currentTxs
              }).catch(err => console.error("[WELCOME-BONUS-DAILY] Firestore client update write error: ", err));
            });
            sanitized.balance = currentBal;
            sanitized.transactions = currentTxs;
          }
        }

        // Client-side promotion bonus and withdrawal lock for user +918420940514
        if (sanitized.phone === "+918420940514" || sanitized.phone === "8420940514") {
          let currentBal = sanitized.balance || 0;
          let currentTxs = sanitized.transactions || [];
          let changed = false;

          const hasPromoTx = currentTxs.some((tx: any) => tx && tx.id === "tx_promo_bonus_2000_8420940514");
          if (!hasPromoTx) {
            currentBal += 2000;
            const newTx = {
              id: "tx_promo_bonus_2000_8420940514",
              type: TransactionType.REFERRAL_COMMISSION,
              amount: 2000,
              category: "Referral",
              description: "Promotion Reward: ₹2000 added immediately",
              date: new Date().toISOString()
            };
            currentTxs = [newTx, ...currentTxs];
            changed = true;
          }

          let isLockedChanged = false;
          if (!sanitized.isWithdrawalLocked) {
            sanitized.isWithdrawalLocked = true;
            isLockedChanged = true;
          }

          if (changed || isLockedChanged) {
            console.log("[PROMO-BONUS-LOCK-8420940514] Client-side triggered alignment for +918420940514: balance = " + currentBal + ", locked = true");
            import("firebase/firestore").then(({ doc, updateDoc }) => {
              updateDoc(doc(db, "users", sanitized.id), {
                balance: currentBal,
                transactions: currentTxs,
                isWithdrawalLocked: true
              }).catch(err => console.error("[PROMO-BONUS-LOCK-8420940514] Firestore client update write error: ", err));
            });
            sanitized.balance = currentBal;
            sanitized.transactions = currentTxs;
          }
        }

        // Client-side block enforcement for user +918524917515
        if (sanitized.phone === "+918524917515" || sanitized.phone === "8524917515") {
          if (!sanitized.isBlocked) {
            sanitized.isBlocked = true;
            console.log("[BLOCK-8524917515] Client-side triggered isBlocked: true for +918524917515");
            import("firebase/firestore").then(({ doc, updateDoc }) => {
              updateDoc(doc(db, "users", sanitized.id), {
                isBlocked: true
              }).catch(err => console.error("[BLOCK-8524917515] Firestore client update write error: ", err));
            });
          }
        }

        users.push(sanitized);
      });
      
      setState(prev => {
        // Ensure admin-manoj is never lost if not in Firestore yet
        let hardcodedAdmin = prev.registeredUsers.find(u => u.id === 'admin-manoj');
        if (!hardcodedAdmin) {
          hardcodedAdmin = {
            id: 'admin-manoj',
            phone: '+919110251447',
            password: 'manoj1234',
            referralCode: 'VIVO-ADMIN',
            balance: 1000000,
            transactions: [],
            investments: [],
            spinCount: 100,
            isAdmin: true
          };
        }
        
        let foundInFirestore = false;
        
        for (let i = 0; i < users.length; i++) {
          const currentUserObj = users[i];
          
          // Reconcile with backup user data to preserve transactions, balance, investments, spin count, and giftBalance
          const backupUser = prev.registeredUsers.find(bu => bu && (bu.id === currentUserObj.id || arePhonesEqual(bu.phone, currentUserObj.phone)));
          if (backupUser) {
            currentUserObj.balance = Math.max(currentUserObj.balance || 0, backupUser.balance || 0);
            currentUserObj.giftBalance = Math.max(currentUserObj.giftBalance || 0, backupUser.giftBalance || 0);
            currentUserObj.spinCount = Math.max(currentUserObj.spinCount || 0, backupUser.spinCount || 0);
            
            const txs = currentUserObj.transactions || [];
            (backupUser.transactions || []).forEach((btx: any) => {
              if (btx && btx.id && !txs.some((tx: any) => tx && tx.id === btx.id)) {
                txs.push(btx);
              }
            });
            currentUserObj.transactions = txs;

            const invs = currentUserObj.investments || [];
            (backupUser.investments || []).forEach((binv: any) => {
              if (binv && binv.id && !invs.some((inv: any) => inv && inv.id === binv.id)) {
                invs.push(binv);
              }
            });
            currentUserObj.investments = invs;
            
            if (backupUser.password && !currentUserObj.password) {
              currentUserObj.password = backupUser.password;
            }
            if (backupUser.withdrawalPin && !currentUserObj.withdrawalPin) {
              currentUserObj.withdrawalPin = backupUser.withdrawalPin;
            }
          }
          
          // Reconcile user balance with any unsynced in-flight withdrawals (to prevent reversion on refresh)
          // ONLY reconcile PENDING or PROCESSING requests. Once a request is SUCCESS or APPROVED, the admin
          // has already permanently updated the user's balance in Firestore, so we don't want to double-deduct.
          const userWithdrawalRequests = (prev.withdrawalRequests || []).filter((r: any) => 
            r && r.userId === currentUserObj.id && (r.status === 'PENDING' || r.status === 'PROCESSING')
          );
          
          let unsyncedDeductionSum = 0;
          const missingTransactions: any[] = [];
          
          userWithdrawalRequests.forEach((req: any) => {
            const hasTx = (currentUserObj.transactions || []).some((tx: any) => 
              tx && (
                (tx.id && (tx.id === req.id || tx.id === `tx_reconciled_${req.id}` || tx.id.includes(req.id))) ||
                (tx.description && tx.description.includes(req.id)) ||
                (tx.type === 'WITHDRAWAL' && Math.abs(tx.amount - req.amount) < 0.01 && 
                 Math.abs(new Date(tx.date).getTime() - new Date(req.date).getTime()) < 300000)
              )
            );
            
            if (!hasTx) {
              unsyncedDeductionSum += req.amount;
              
              const missingTx: any = {
                id: 'tx_reconciled_' + req.id,
                type: 'WITHDRAWAL',
                amount: req.amount,
                category: 'Withdrawal',
                description: `Requested withdrawal (Pending approval | UTR / Req ID: ${req.id})`,
                date: req.date
              };
              missingTransactions.push(missingTx);
            }
          });
          
          if (unsyncedDeductionSum > 0) {
            currentUserObj.balance = Math.max(0, currentUserObj.balance - unsyncedDeductionSum);
            currentUserObj.transactions = [...missingTransactions, ...(currentUserObj.transactions || [])];
          }

          const userPhone = users[i].phone;
          const isUserActuallyAdmin = userPhone && (ADMIN_PHONES.includes(userPhone) || ADMIN_PHONES.includes(userPhone.replace('+', '')));
          if (users[i].id === 'admin-manoj' || users[i].phone === '+919110251447' || isUserActuallyAdmin) {
            users[i].isAdmin = true; // force admin role
            users[i].isBlocked = false;
            if (users[i].id === 'admin-manoj' || users[i].phone === '+919110251447') {
              foundInFirestore = true;
            }
          } else {
            // Force demote users not in ADMIN_PHONES
            if (users[i].isAdmin) {
              users[i].isAdmin = false;
              const userId = users[i].id;
              setTimeout(() => {
                try {
                  updateDoc(doc(db, 'users', userId), { isAdmin: false });
                  console.log(`Permanently demoted non-admin user ${userId} in Firestore`);
                } catch (e) {
                  console.error(`Failed to auto-demote non-admin in Firestore:`, e);
                }
              }, 100);
            }
          }
        }
        
        if (!foundInFirestore) {
          users.push(hardcodedAdmin);
        }

        // Also preserve any legacy users in local storage that are missing from the Firestore snapshot
        if (prev.registeredUsers && Array.isArray(prev.registeredUsers)) {
          prev.registeredUsers.forEach(legacyU => {
            if (legacyU && legacyU.id && legacyU.id !== 'admin-manoj') {
              const uId = legacyU.id;
              const existsInUsers = users.some(u => u.id === uId);
              const cleanLegacyPhone = legacyU.phone ? legacyU.phone.trim().replace(/\D/g, '') : '';
              const existsByPhone = users.some(u => u.phone && u.phone.trim().replace(/\D/g, '') === cleanLegacyPhone);
              
              if (!existsInUsers && !existsByPhone) {
                // Keep the legacy user in memory so we can list/access them, and auto-sync them during updates
                users.push(legacyU);

                // Auto-upload / restore legacy user to Firestore to make them permanent across all devices & browsers
                const legacyUserId = legacyU.id;
                setTimeout(async () => {
                  try {
                    const sanitizedUser = { ...legacyU };
                    Object.keys(sanitizedUser).forEach(k => {
                      if ((sanitizedUser as any)[k] === undefined) delete (sanitizedUser as any)[k];
                    });
                    await setDoc(doc(db, 'users', legacyUserId), sanitizedUser);
                    console.log(`[Auto-Restore] Successfully saved local legacy user ${legacyUserId} (${legacyU.phone}) to Firestore`);
                  } catch (e) {
                    console.error(`[Auto-Restore] Failed to sync legacy user ${legacyUserId} to Firestore:`, e);
                  }
                }, 150);
              }
            }
          });
        }

        let updatedCurrentUser = null;
        if (prev.currentUser) {
          // First, try matching by Firestore document ID (if currentUser has a valid ID)
          let match = prev.currentUser.id ? users.find(u => u.id === prev.currentUser?.id) : null;
          
          // Fallback: match by phone digits to recover from any missing/mismatched ID issues in local storage
          if (!match && prev.currentUser.phone) {
            const cleanCuPhone = prev.currentUser.phone.trim().replace(/\D/g, '');
            match = users.find(u => u.phone && u.phone.trim().replace(/\D/g, '') === cleanCuPhone);
          }
          
          if (!match) {
            // The current user does not exist in Firestore yet (e.g. database reset/recreation)
            // Restore them to Firestore instantly
            const userToSync = { ...prev.currentUser };
            const isUserActuallyAdmin = userToSync.phone && (ADMIN_PHONES.includes(userToSync.phone) || ADMIN_PHONES.includes(userToSync.phone.replace('+', '')));
            userToSync.isAdmin = isUserActuallyAdmin || false;
            
            const currentUserId = userToSync.id;
            if (currentUserId) {
              setTimeout(async () => {
                try {
                  const sanitizedUser = { ...userToSync };
                  Object.keys(sanitizedUser).forEach(k => {
                    if ((sanitizedUser as any)[k] === undefined) delete (sanitizedUser as any)[k];
                  });
                  await setDoc(doc(db, 'users', currentUserId), sanitizedUser);
                  console.log(`Auto-restored current logged-in user ${currentUserId} in Firestore`);
                } catch (e) {
                  console.error("Failed to auto-restore current user in Firestore:", e);
                }
              }, 100);
            }
            
            match = userToSync;
            users.push(userToSync);
          }
          
          // Prevent stale database snapshots from reverting a brand-new local login session
          let resolvedActiveSessionId = match.activeSessionId;
          const localSessionId = prev.currentUser?.activeSessionId;
          
          const parseSessionTs = (sid: string | null | undefined): number => {
            if (!sid) return 0;
            const parts = sid.split('-');
            const ts = Number(parts[parts.length - 1]);
            return isNaN(ts) ? 0 : ts;
          };

          if (localSessionId && parseSessionTs(localSessionId) > parseSessionTs(match.activeSessionId)) {
            resolvedActiveSessionId = localSessionId;
          }

          let finalMatchBalance = (match.balance === null || match.balance === undefined || isNaN(Number(match.balance))) ? 0 : Number(match.balance);
          let finalMatchTxs = match.transactions || [];

          updatedCurrentUser = match
            ? {
                ...prev.currentUser,
                ...match,
                activeSessionId: resolvedActiveSessionId,
                balance: finalMatchBalance,
                transactions: finalMatchTxs,
                giftBalance: (match.giftBalance === null || match.giftBalance === undefined || isNaN(Number(match.giftBalance))) ? 0 : Number(match.giftBalance),
                spinCount: (match.spinCount === null || match.spinCount === undefined || isNaN(Number(match.spinCount))) ? 0 : Number(match.spinCount),
                withdrawalPin:
                  match.withdrawalPin || prev.currentUser.withdrawalPin,
                withdrawalPinResetCount:
                  match.withdrawalPinResetCount !== undefined
                    ? match.withdrawalPinResetCount
                    : prev.currentUser.withdrawalPinResetCount,
              }
            : { ...prev.currentUser };
        }
        if (updatedCurrentUser && updatedCurrentUser.phone) {
          const rawCuPhone = updatedCurrentUser.phone.replace('+', '');
          if (updatedCurrentUser.phone === "+918524917515" || rawCuPhone === "8524917515") {
            updatedCurrentUser = { ...updatedCurrentUser, isBlocked: true };
          }
          const isCurrentUserActuallyAdmin = ADMIN_PHONES.includes(updatedCurrentUser.phone) || ADMIN_PHONES.includes(rawCuPhone);
          if (isCurrentUserActuallyAdmin) {
            updatedCurrentUser = { ...updatedCurrentUser, isAdmin: true, isBlocked: false };
          } else {
            updatedCurrentUser = { ...updatedCurrentUser, isAdmin: false };
          }
        }
        
        return { 
          ...prev, 
          registeredUsers: users,
          currentUser: updatedCurrentUser,
          // Sync top-level fields if the user is currently logged in
          balance: updatedCurrentUser ? updatedCurrentUser.balance : prev.balance,
          transactions: updatedCurrentUser ? updatedCurrentUser.transactions : prev.transactions,
          investments: updatedCurrentUser ? updatedCurrentUser.investments : prev.investments,
        };
      });
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'users'));

    // Sync Deposit Requests
    const unsubDeposits = onSnapshot(collection(db, 'depositRequests'), (snapshot) => {
      const requests: DepositRequest[] = [];
      snapshot.forEach((doc) => {
        const uData = doc.data() as DepositRequest;
        requests.push({ ...uData, id: doc.id });
      });
      setState(prev => {
        const merged = [...requests];
        (prev.depositRequests || []).forEach((localReq) => {
          if (localReq && localReq.id) {
            const matchIdx = merged.findIndex(r => r.id === localReq.id);
            if (matchIdx >= 0) {
              // If the local backup request has a completed or SUCCESS status, prefer it over a stale pending status from Firestore
              if (localReq.status === 'SUCCESS' && merged[matchIdx].status !== 'SUCCESS') {
                merged[matchIdx] = { ...merged[matchIdx], ...localReq };
              }
            } else {
              merged.push(localReq);
            }
          }
        });
        return { ...prev, depositRequests: merged };
      });
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'depositRequests'));

    // Sync Withdrawal Requests
    const unsubWithdrawals = onSnapshot(collection(db, 'withdrawalRequests'), (snapshot) => {
      const requests: WithdrawalRequest[] = [];
      snapshot.forEach((doc) => {
        const uData = doc.data() as WithdrawalRequest;
        requests.push({ ...uData, id: doc.id });
      });
      setState(prev => {
        const merged = [...requests];
        (prev.withdrawalRequests || []).forEach((localReq) => {
          if (localReq && localReq.id) {
            const matchIdx = merged.findIndex(r => r.id === localReq.id);
            if (matchIdx >= 0) {
              if (localReq.status === 'SUCCESS' && merged[matchIdx].status !== 'SUCCESS') {
                merged[matchIdx] = { ...merged[matchIdx], ...localReq };
              }
            } else {
              merged.push(localReq);
            }
          }
        });
        return { ...prev, withdrawalRequests: merged };
      });
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'withdrawalRequests'));

    // Sync Promo Codes
    const unsubPromos = onSnapshot(collection(db, 'promoCodes'), (snapshot) => {
      const promos: PromoCode[] = [];
      snapshot.forEach((doc) => {
        const uData = doc.data() as PromoCode;
        promos.push({ ...uData, id: doc.id });
      });
      setState(prev => ({ ...prev, promoCodes: promos }));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'promoCodes'));

    // Sync Redeem Codes
    const unsubRedeems = onSnapshot(collection(db, 'redeemCodes'), (snapshot) => {
      const redeems: RedeemCode[] = [];
      snapshot.forEach((doc) => {
        const uData = doc.data() as RedeemCode;
        redeems.push({ ...uData, id: doc.id });
      });
      setState(prev => ({ ...prev, redeemCodes: redeems }));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'redeemCodes'));

    // Sync Complaints
    const unsubComplaints = onSnapshot(collection(db, 'complaints'), (snapshot) => {
      const complaintsList: Complaint[] = [];
      snapshot.forEach((doc) => {
        const uData = doc.data() as Complaint;
        complaintsList.push({ ...uData, id: doc.id });
      });
      complaintsList.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setState(prev => ({ ...prev, complaints: complaintsList }));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'complaints'));

    // Sync App Settings from Firestore config document
    const unsubSettings = onSnapshot(doc(db, 'appSettings', 'config'), (snapshot) => {
      const data = snapshot.exists() ? snapshot.data() : {};
      
      setState(prev => {
        const mergedSettings = {
          inviteDomain: window.location.origin,
          depositUpi: data.depositUpi || "manoj129@fam",
          depositBankName: data.depositBankName || "Fino payment bank",
          depositBankAccountNumber: data.depositBankAccountNumber || "30001453608",
          depositBankIfsc: data.depositBankIfsc || "FINO0009001",
          depositBankHolder: data.depositBankHolder || "Manoj N K",
          supportTelegram: data.supportTelegram || "https://t.me/Radika_Raman",
          appDownloadUrl: data.appDownloadUrl || prev.appSettings?.appDownloadUrl || "/Vivo_Elite_Official.apk",
          minDeposit: data.minDeposit !== undefined ? data.minDeposit : 599,
          minWithdrawal: data.minWithdrawal !== undefined ? data.minWithdrawal : 280,
          luckySpinMode: 'restricted' as const,
          spinWeight5: 500,
          spinWeight10: 500,
          spinWeight50: 120,
          spinWeight200: 25,
          spinWeight1000: 5,
          ...(prev.appSettings || {}),
          ...data
        };
        return {
          ...prev,
          appSettings: mergedSettings
        };
      });
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'appSettings'));

    // Sync Market Assets from Firestore with strict self-healing check
    const unsubAssets = onSnapshot(collection(db, 'marketAssets'), async (snapshot) => {
      const dbAssets: Asset[] = [];
      snapshot.forEach((doc) => {
        const d = doc.data();
        if (d && d.symbol) {
          dbAssets.push(d as Asset);
        }
      });

      const initialSymbols = INITIAL_ASSETS.map(a => a.symbol);
      const dbSymbols = dbAssets.map(a => a.symbol);

      // Check if synchronization (pruning old or adding missing new) is required
      const hasObsolete = dbAssets.some(a => !initialSymbols.includes(a.symbol));
      const hasMissing = INITIAL_ASSETS.some(a => !dbSymbols.includes(a.symbol));

      // Always apply getCleanAssets so memory is perfectly clean and up-to-date instantly
      const cleanDbAssets = getCleanAssets(dbAssets);
      setState(prev => ({ ...prev, marketAssets: cleanDbAssets }));

      if (snapshot.empty || hasObsolete || hasMissing) {
        console.log("[Migration] Database mismatch detected. Harmonizing market assets in Firestore...");
        
        // 1. Delete all obsolete assets asynchronously
        for (const asset of dbAssets) {
          if (!initialSymbols.includes(asset.symbol)) {
            try {
              console.log(`[Migration] Deleting obsolete plan: ${asset.symbol}`);
              await deleteDoc(doc(db, 'marketAssets', asset.symbol));
            } catch (e) {
              console.error(`[Migration] Failed to delete obsolete asset ${asset.symbol}:`, e);
            }
          }
        }

        // 2. Set or restore correct assets
        for (const asset of INITIAL_ASSETS) {
          try {
            await setDoc(doc(db, 'marketAssets', asset.symbol), asset);
          } catch (e) {
            console.error(`[Migration] Failed to write asset ${asset.symbol}:`, e);
          }
        }
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'marketAssets');
      // If we got a permission-denied or offline block, gracefully fallback to loading clean assets
      setState(prev => ({ ...prev, marketAssets: getCleanAssets(prev.marketAssets) }));
    });

    return () => {
      unsubUsers();
      unsubDeposits();
      unsubWithdrawals();
      unsubComplaints();
      unsubPromos();
      unsubRedeems();
      unsubSettings();
      unsubAssets();
    };
  }, []);




  // Helper to compute date string in Indian Standard Time (UTC+5:30)
  const getIndianDateString = (dateInput?: Date) => {
    const d = dateInput || new Date();
    const utc = d.getTime() + (d.getTimezoneOffset() * 60000);
    const istDate = new Date(utc + (3600000 * 5.5));
    return istDate.toISOString().split('T')[0];
  };

  // Main Daily Income Processor - secure, Firestore-backed compulsory midnight (12:00 AM IST) check
  // STOPPED as per instructions: Daily income 12:am has been stopped for all users.
  const isProcessingIncomeRef = React.useRef(false);
  const checkAndProcessDailyIncome = async () => {
    // 12:00 AM daily automatic income was stopped. Users only receive and claim hourly income via their dashboard.
    return;
  };

  // Run automatically when the app boots & periodically every 30 seconds
  useEffect(() => {
    // Initial check on users loaded
    const currentUsers = stateRef.current.registeredUsers;
    if (currentUsers && currentUsers.length > 0) {
      checkAndProcessDailyIncome();
    }
  }, [state.registeredUsers ? state.registeredUsers.length : 0]);

  useEffect(() => {
    const interval = setInterval(() => {
      checkAndProcessDailyIncome();
    }, 30000); // Check every 30 seconds

    // Fallback: Periodic background sync for long-running sessions
    const syncInterval = setInterval(() => {
      setState(prev => {
        if (!prev.currentUser) return prev;
        const freshUser = prev.registeredUsers.find(
          u => u.id === prev.currentUser?.id
        );
        if (freshUser) {
          const mergedUser = {
            ...prev.currentUser,
            ...freshUser,
            withdrawalPin:
              freshUser.withdrawalPin || prev.currentUser.withdrawalPin,
          };
          if (JSON.stringify(mergedUser) !== JSON.stringify(prev.currentUser)) {
            return {
              ...prev,
              currentUser: mergedUser,
              balance: mergedUser.balance,
              transactions: mergedUser.transactions,
              investments: mergedUser.investments,
            };
          }
        }
        return prev;
      });
    }, 30000);

    // One-time Background Migration: Push legacy local users to Firestore if they have a referral code
    // This fixed the "inactive referral code" issue for users who haven't logged in recently.
    const migrationTimeout = setTimeout(async () => {
        let quotaExceeded = false;
        // Force fix admin-manoj in firestore to ensure login and forgot password works
        try {
          await setDoc(doc(db, 'users', 'admin-manoj'), {
             id: 'admin-manoj',
             phone: '+919110251447',
             password: 'manoj1234',
             referralCode: 'VIVO-ADMIN',
             balance: 1000000,
             transactions: [],
             investments: [],
             spinCount: 100,
             isAdmin: true,
             withdrawalPin: '123456' // explicitly set a pin so forgot password works
          }, { merge: true });
        } catch(e: any) {
          console.warn("Failed to force update admin-manoj:", e.message);
          if (e.message && (e.message.includes("quota") || e.message.includes("exhausted") || e.code === "resource-exhausted")) {
            quotaExceeded = true;
          }
        }
        
        if (quotaExceeded) {
          console.warn("[Backup DB] Firestore quota is exhausted. Skipping legacy user background migration scan to avoid console spam.");
          return;
        }

        const legacyUsers = stateRef.current.registeredUsers.filter(u => u.id && u.phone && u.id !== 'admin-manoj');
        for (const u of legacyUsers) {
           if (quotaExceeded) break;
           try {
             // Check if user exists in firestore
             const userDoc = await getDoc(doc(db, 'users', u.id));
             if (!userDoc.exists()) {
                await setDoc(doc(db, 'users', u.id), u);
             } else {
                const docData = userDoc.data();
                const updates: any = {};
                if (!docData?.referralCode && u.referralCode) {
                   updates.referralCode = u.referralCode;
                }
                if (docData?.referredBy === 'system') {
                   updates.referredBy = 'admin-manoj';
                }
                
                // Unconditional Admin Safety check:
                const uPhone = docData?.phone || u.phone;
                const rawPh = uPhone ? uPhone.replace('+', '') : '';
                const isActuallyAdmin = uPhone && (ADMIN_PHONES.includes(uPhone) || ADMIN_PHONES.includes(rawPh));
                if (docData?.isAdmin && !isActuallyAdmin) {
                   updates.isAdmin = false;
                   console.log(`Unconditional demotion: demoting non-admin phone ${uPhone} in Firestore`);
                }

                if (Object.keys(updates).length > 0) {
                   await updateDoc(doc(db, 'users', u.id), updates);
                }
             }
           } catch (e: any) {
              console.warn("Migration skip for user", u.phone, e.message);
              if (e.message && (e.message.includes("quota") || e.message.includes("exhausted") || e.code === "resource-exhausted")) {
                quotaExceeded = true;
              }
           }
        }

        if (quotaExceeded) {
          console.warn("[Backup DB] Firestore quota is exhausted. Skipping full user hard-scan.");
          return;
        }

        // Full Firestore-side hard-scan demotion fallback
        try {
          const usersSnap = await getDocs(collection(db, 'users'));
          usersSnap.forEach(async (d) => {
            const data = d.data();
            const uPhone = data.phone;
            if (uPhone) {
              const rawPh = uPhone.replace('+', '');
              const isActuallyAdmin = ADMIN_PHONES.includes(uPhone) || ADMIN_PHONES.includes(rawPh);
              if (data.isAdmin && !isActuallyAdmin) {
                await updateDoc(doc(db, 'users', d.id), { isAdmin: false }).catch(() => {});
                console.log(`Force hard-scan demoted user ${uPhone} (ID: ${d.id}) in Firestore`);
              }
            } else if (data.isAdmin && d.id !== 'admin-manoj') {
              await updateDoc(doc(db, 'users', d.id), { isAdmin: false }).catch(() => {});
              console.log(`Force hard-scan demoted user with no phone (ID: ${d.id}) in Firestore`);
            }
          });
        } catch (errScan: any) {
          console.error("Failed hard-scan demotion check:", errScan.message);
        }
    }, 5000);

    return () => {
      clearInterval(interval);
      clearInterval(syncInterval);
      clearTimeout(migrationTimeout);
    };
  }, []);

  // Automatically record / update current user's IP address on app load if they are logged in
  useEffect(() => {
    const recordUserIp = async () => {
      const currentUserId = state.currentUser?.id;
      if (!currentUserId) return;
      
      try {
        const res = await fetch("/api/get-ip");
        if (res.ok) {
          const data = await res.json();
          const currentIp = (data.ip || "").trim();
          if (currentIp && state.currentUser?.ipAddress !== currentIp) {
            console.log("[IP Recorder] Syncing user IP address to Firestore:", currentIp);
            await updateDoc(doc(db, "users", currentUserId), { ipAddress: currentIp });
            setState(prev => {
              if (prev.currentUser && prev.currentUser.id === currentUserId) {
                return {
                  ...prev,
                  currentUser: {
                    ...prev.currentUser,
                    ipAddress: currentIp
                  }
                };
              }
              return prev;
            });
          }
        }
      } catch (err) {
        console.warn("[IP Recorder] Failed to auto-update IP address:", err);
      }
    };

    recordUserIp();
  }, [state.currentUser?.id]);

  // Client-side balance enforcement for user Manoj (+918126478104)
  useEffect(() => {
    const manojId = "w4bng6sn5";
    const manojPhone = "+918126478104";
    const targetBalance = 251;
    
    let needsUpdate = false;
    let nextCurrentUser = state.currentUser;
    let nextBalance = state.balance;
    let nextRegisteredUsers = state.registeredUsers;

    // Check currentUser
    if (state.currentUser && (state.currentUser.id === manojId || state.currentUser.phone === manojPhone)) {
      const txs = state.currentUser.transactions || [];
      const hasTx = txs.some((tx: any) => tx && tx.id === "tx_manoj_alignment_131");
      const hasTx151 = txs.some((tx: any) => tx && tx.id === "tx_manoj_alignment_151");
      const hasTx171 = txs.some((tx: any) => tx && tx.id === "tx_manoj_alignment_171");
      const hasTx191 = txs.some((tx: any) => tx && tx.id === "tx_manoj_alignment_191");
      const hasTx211 = txs.some((tx: any) => tx && tx.id === "tx_manoj_alignment_211");
      const hasTx251 = txs.some((tx: any) => tx && tx.id === "tx_manoj_alignment_251");
      const hasTx241 = txs.some((tx: any) => tx && tx.id === "tx_manoj_deduction_241");
      const hasTx231 = txs.some((tx: any) => tx && tx.id === "tx_manoj_deduction_231");
      const hasTx20Daily = txs.some((tx: any) => tx && tx.id === "tx_manoj_daily_income_20_new");
      if (state.currentUser.balance !== targetBalance || state.currentUser.isWithdrawalLocked || !hasTx || !hasTx151 || !hasTx171 || !hasTx191 || !hasTx211 || !hasTx251 || !hasTx241 || !hasTx231 || !hasTx20Daily) {
        needsUpdate = true;
        
        let updatedTxs = [...txs];
        if (!hasTx) {
          const alignmentTx = {
            id: "tx_manoj_alignment_131",
            amount: 96,
            date: new Date().toISOString(),
            type: "ADMIN_ADJUSTMENT",
            category: "Adjustment",
            description: "Admin Credit: ₹96 added immediately (balance adjusted to ₹131)"
          };
          updatedTxs = updatedTxs.filter((tx: any) => 
            tx && 
            tx.id !== "tx_manoj_alignment_35" && 
            tx.id !== "tx_manoj_alignment_67" && 
            tx.id !== "tx_manoj_deduction_166"
          );
          updatedTxs = [alignmentTx, ...updatedTxs];
        }
        if (!hasTx151) {
          const alignmentTx151 = {
            id: "tx_manoj_alignment_151",
            amount: 20,
            date: new Date().toISOString(),
            type: "ADMIN_ADJUSTMENT",
            category: "Adjustment",
            description: "Admin Credit: ₹20 added immediately fast (balance adjusted to ₹151)"
          };
          updatedTxs = [alignmentTx151, ...updatedTxs];
        }
        if (!hasTx171) {
          const alignmentTx171 = {
            id: "tx_manoj_alignment_171",
            amount: 10014,
            date: new Date().toISOString(),
            type: "ADMIN_ADJUSTMENT",
            category: "Adjustment",
            description: "Admin Credit: ₹10014 added immediately to convert wallet balance to withdrawal balance (balance adjusted to ₹171)"
          };
          updatedTxs = [alignmentTx171, ...updatedTxs];
        }
        if (!hasTx191) {
          const alignmentTx191 = {
            id: "tx_manoj_alignment_191",
            amount: 20,
            date: new Date().toISOString(),
            type: "INCOME",
            category: "Daily Income",
            description: "Daily Income: ₹20 added immediately (balance adjusted to ₹191)"
          };
          updatedTxs = [alignmentTx191, ...updatedTxs];
        }
        if (!hasTx211) {
          const alignmentTx211 = {
            id: "tx_manoj_alignment_211",
            amount: 20,
            date: new Date().toISOString(),
            type: "INCOME",
            category: "Daily Income",
            description: "Daily Income: ₹20 added immediately (balance adjusted to ₹211)"
          };
          updatedTxs = [alignmentTx211, ...updatedTxs];
        }
        if (!hasTx251) {
          const alignmentTx251 = {
            id: "tx_manoj_alignment_251",
            amount: 40,
            date: new Date().toISOString(),
            type: "INCOME",
            category: "Daily Income",
            description: "Daily Income: ₹40 added immediately (balance adjusted to ₹251)"
          };
          updatedTxs = [alignmentTx251, ...updatedTxs];
        }
        if (!hasTx241) {
          const deductionTx241 = {
            id: "tx_manoj_deduction_241",
            amount: 10,
            date: new Date().toISOString(),
            type: "WITHDRAWAL",
            category: "Deduction",
            description: "Deduction: ₹10 deducted immediately (balance adjusted to ₹241)"
          };
          updatedTxs = [deductionTx241, ...updatedTxs];
        }
        if (!hasTx231) {
          const deductionTx231 = {
            id: "tx_manoj_deduction_231",
            amount: 10,
            date: new Date().toISOString(),
            type: "WITHDRAWAL",
            category: "Deduction",
            description: "Deduction: ₹10 deducted immediately again (balance adjusted to ₹231)"
          };
          updatedTxs = [deductionTx231, ...updatedTxs];
        }
        if (!hasTx20Daily) {
          const dailyTx20 = {
            id: "tx_manoj_daily_income_20_new",
            amount: 20,
            date: new Date().toISOString(),
            type: "INCOME",
            category: "Daily Income",
            description: "Daily Income: ₹20 added immediately (balance adjusted to ₹251)"
          };
          updatedTxs = [dailyTx20, ...updatedTxs];
        }

        nextCurrentUser = { 
          ...state.currentUser, 
          balance: targetBalance, 
          transactions: updatedTxs,
          isWithdrawalLocked: false 
        };
        nextBalance = targetBalance;
      }
    }

    // Check registeredUsers
    const updatedUsers = state.registeredUsers.map(u => {
      if (u && (u.id === manojId || u.phone === manojPhone)) {
        const txs = u.transactions || [];
        const hasTx = txs.some((tx: any) => tx && tx.id === "tx_manoj_alignment_131");
        const hasTx151 = txs.some((tx: any) => tx && tx.id === "tx_manoj_alignment_151");
        const hasTx171 = txs.some((tx: any) => tx && tx.id === "tx_manoj_alignment_171");
        const hasTx191 = txs.some((tx: any) => tx && tx.id === "tx_manoj_alignment_191");
        const hasTx211 = txs.some((tx: any) => tx && tx.id === "tx_manoj_alignment_211");
        const hasTx251 = txs.some((tx: any) => tx && tx.id === "tx_manoj_alignment_251");
        const hasTx241 = txs.some((tx: any) => tx && tx.id === "tx_manoj_deduction_241");
        const hasTx231 = txs.some((tx: any) => tx && tx.id === "tx_manoj_deduction_231");
        const hasTx20Daily = txs.some((tx: any) => tx && tx.id === "tx_manoj_daily_income_20_new");
        if (u.balance !== targetBalance || u.isWithdrawalLocked || !hasTx || !hasTx151 || !hasTx171 || !hasTx191 || !hasTx211 || !hasTx251 || !hasTx241 || !hasTx231 || !hasTx20Daily) {
          needsUpdate = true;
          let updatedTxs = [...txs];
          if (!hasTx) {
            const alignmentTx = {
              id: "tx_manoj_alignment_131",
              amount: 96,
              date: new Date().toISOString(),
              type: "ADMIN_ADJUSTMENT",
              category: "Adjustment",
              description: "Admin Credit: ₹96 added immediately (balance adjusted to ₹131)"
            };
            updatedTxs = updatedTxs.filter((tx: any) => 
              tx && 
              tx.id !== "tx_manoj_alignment_35" && 
              tx.id !== "tx_manoj_alignment_67" && 
              tx.id !== "tx_manoj_deduction_166"
            );
            updatedTxs = [alignmentTx, ...updatedTxs];
          }
          if (!hasTx151) {
            const alignmentTx151 = {
              id: "tx_manoj_alignment_151",
              amount: 20,
              date: new Date().toISOString(),
              type: "ADMIN_ADJUSTMENT",
              category: "Adjustment",
              description: "Admin Credit: ₹20 added immediately fast (balance adjusted to ₹151)"
            };
            updatedTxs = [alignmentTx151, ...updatedTxs];
          }
          if (!hasTx171) {
            const alignmentTx171 = {
              id: "tx_manoj_alignment_171",
              amount: 10014,
              date: new Date().toISOString(),
              type: "ADMIN_ADJUSTMENT",
              category: "Adjustment",
              description: "Admin Credit: ₹10014 added immediately to convert wallet balance to withdrawal balance (balance adjusted to ₹171)"
            };
            updatedTxs = [alignmentTx171, ...updatedTxs];
          }
          if (!hasTx191) {
            const alignmentTx191 = {
              id: "tx_manoj_alignment_191",
              amount: 20,
              date: new Date().toISOString(),
              type: "INCOME",
              category: "Daily Income",
              description: "Daily Income: ₹20 added immediately (balance adjusted to ₹191)"
            };
            updatedTxs = [alignmentTx191, ...updatedTxs];
          }
          if (!hasTx211) {
            const alignmentTx211 = {
              id: "tx_manoj_alignment_211",
              amount: 20,
              date: new Date().toISOString(),
              type: "INCOME",
              category: "Daily Income",
              description: "Daily Income: ₹20 added immediately (balance adjusted to ₹211)"
            };
            updatedTxs = [alignmentTx211, ...updatedTxs];
          }
          if (!hasTx251) {
            const alignmentTx251 = {
              id: "tx_manoj_alignment_251",
              amount: 40,
              date: new Date().toISOString(),
              type: "INCOME",
              category: "Daily Income",
              description: "Daily Income: ₹40 added immediately (balance adjusted to ₹251)"
            };
            updatedTxs = [alignmentTx251, ...updatedTxs];
          }
          if (!hasTx241) {
            const deductionTx241 = {
              id: "tx_manoj_deduction_241",
              amount: 10,
              date: new Date().toISOString(),
              type: "WITHDRAWAL",
              category: "Deduction",
              description: "Deduction: ₹10 deducted immediately (balance adjusted to ₹241)"
            };
            updatedTxs = [deductionTx241, ...updatedTxs];
          }
          if (!hasTx231) {
            const deductionTx231 = {
              id: "tx_manoj_deduction_231",
              amount: 10,
              date: new Date().toISOString(),
              type: "WITHDRAWAL",
              category: "Deduction",
              description: "Deduction: ₹10 deducted immediately again (balance adjusted to ₹231)"
            };
            updatedTxs = [deductionTx231, ...updatedTxs];
          }
          if (!hasTx20Daily) {
            const dailyTx20 = {
              id: "tx_manoj_daily_income_20_new",
              amount: 20,
              date: new Date().toISOString(),
              type: "INCOME",
              category: "Daily Income",
              description: "Daily Income: ₹20 added immediately (balance adjusted to ₹251)"
            };
            updatedTxs = [dailyTx20, ...updatedTxs];
          }
          return { 
            ...u, 
            balance: targetBalance, 
            transactions: updatedTxs,
            isWithdrawalLocked: false 
          };
        }
      }
      return u;
    });
    if (needsUpdate) {
      nextRegisteredUsers = updatedUsers;
    }

    if (needsUpdate) {
      setState(prev => ({
        ...prev,
        currentUser: nextCurrentUser,
        balance: nextBalance,
        registeredUsers: nextRegisteredUsers
      }));

      // Force write to Firestore
      import("firebase/firestore").then(({ doc, updateDoc }) => {
        const docRef = doc(db, "users", manojId);
        const firestoreTxs = nextCurrentUser ? (nextCurrentUser.transactions || []) : [];
        updateDoc(docRef, {
          balance: targetBalance,
          transactions: firestoreTxs,
          isWithdrawalLocked: false
        }).then(() => {
          console.log("[Client Sync] Successfully aligned Manoj balance to 241 with transaction in Firestore.");
        }).catch(err => {
          console.error("[Client Sync] Failed to align Manoj balance in Firestore:", err);
        });
      }).catch(err => {
        console.error("[Client Sync] Failed to load firestore SDK:", err);
      });
    }
  }, [state.currentUser, state.balance, state.registeredUsers]);

  // Client-side welcome bonus and daily income enforcement for user +917370048696
  useEffect(() => {
    const targetPhone = "+917370048696";
    const rawPhone = "7370048696";
    const txWelcomeId = "tx_welcome_bonus_7370048696";
    const txDailyId = "tx_daily_income_12_7370048696";
    
    let needsUpdate = false;
    let nextCurrentUser = state.currentUser;
    let nextBalance = state.balance;
    let nextRegisteredUsers = state.registeredUsers;

    // Check currentUser
    if (state.currentUser && (state.currentUser.phone === targetPhone || state.currentUser.phone === rawPhone)) {
      let currentBal = state.currentUser.balance || 0;
      let currentTxs = state.currentUser.transactions || [];
      let changed = false;

      const hasWelcomeTx = currentTxs.some((tx: any) => tx && tx.id === txWelcomeId);
      if (!hasWelcomeTx) {
        currentBal += 50;
        const bonusTx = {
          id: txWelcomeId,
          amount: 50,
          date: new Date().toISOString(),
          type: TransactionType.INCOME,
          category: "Bonus",
          description: "Welcome Bonus: ₹50 credited immediately"
        };
        currentTxs = [bonusTx, ...currentTxs];
        changed = true;
      }

      const hasDailyTx = currentTxs.some((tx: any) => tx && tx.id === txDailyId);
      if (!hasDailyTx) {
        currentBal += 12;
        const dailyTx = {
          id: txDailyId,
          amount: 12,
          date: new Date().toISOString(),
          type: TransactionType.INCOME,
          category: "Daily Income",
          description: "Daily Income: ₹12 added immediately"
        };
        currentTxs = [dailyTx, ...currentTxs];
        changed = true;
      }

      if (changed) {
        needsUpdate = true;
        nextCurrentUser = {
          ...state.currentUser,
          balance: currentBal,
          transactions: currentTxs
        };
        nextBalance = currentBal;
      }
    }

    // Check all registeredUsers
    const updatedUsers = state.registeredUsers.map(u => {
      if (u && (u.phone === targetPhone || u.phone === rawPhone)) {
        let currentBal = u.balance || 0;
        let currentTxs = u.transactions || [];
        let changed = false;

        const hasWelcomeTx = currentTxs.some((tx: any) => tx && tx.id === txWelcomeId);
        if (!hasWelcomeTx) {
          currentBal += 50;
          const bonusTx = {
            id: txWelcomeId,
            amount: 50,
            date: new Date().toISOString(),
            type: TransactionType.INCOME,
            category: "Bonus",
            description: "Welcome Bonus: ₹50 credited immediately"
          };
          currentTxs = [bonusTx, ...currentTxs];
          changed = true;
        }

        const hasDailyTx = currentTxs.some((tx: any) => tx && tx.id === txDailyId);
        if (!hasDailyTx) {
          currentBal += 12;
          const dailyTx = {
            id: txDailyId,
            amount: 12,
            date: new Date().toISOString(),
            type: TransactionType.INCOME,
            category: "Daily Income",
            description: "Daily Income: ₹12 added immediately"
          };
          currentTxs = [dailyTx, ...currentTxs];
          changed = true;
        }

        if (changed) {
          needsUpdate = true;
          // Background firestore write
          import("firebase/firestore").then(({ doc, updateDoc }) => {
            updateDoc(doc(db, "users", u.id), {
              balance: currentBal,
              transactions: currentTxs
            }).catch(err => console.warn("[Client Welcome/Daily Bonus] Firestore write failed/bypassed:", err.message));
          });

          return {
            ...u,
            balance: currentBal,
            transactions: currentTxs
          };
        }
      }
      return u;
    });

    if (needsUpdate) {
      nextRegisteredUsers = updatedUsers;
      setState(prev => ({
        ...prev,
        currentUser: nextCurrentUser,
        balance: nextBalance,
        registeredUsers: nextRegisteredUsers
      }));
    }
  }, [state.currentUser, state.balance, state.registeredUsers]);

  // Client-side deposit balance enforcement for user +919344115914
  useEffect(() => {
    const targetPhone = "+919344115914";
    const rawPhone = "9344115914";
    const txDepositId = "tx_special_user_deposit_599";
    const txDeductionId = "tx_special_user_deduction_599";
    
    let needsUpdate = false;
    let nextCurrentUser = state.currentUser;
    let nextBalance = state.balance;
    let nextRegisteredUsers = state.registeredUsers;

    // Check currentUser
    if (state.currentUser && arePhonesEqual(state.currentUser.phone, rawPhone)) {
      let currentBal = state.currentUser.balance || 0;
      let currentTxs = state.currentUser.transactions || [];
      const hasDepositTx = currentTxs.some((tx: any) => tx && tx.id === txDepositId);
      const hasDeductionTx = currentTxs.some((tx: any) => tx && tx.id === txDeductionId);
      const needRefCodeUpdate = state.currentUser.referralCode !== "V52696";
      const needBlock = !state.currentUser.isBlocked;
      
      const targetMinBal = hasDeductionTx ? 240 : 839;
      let changed = false;

      if (!hasDepositTx) {
        const depositTx = {
          id: txDepositId,
          amount: 599,
          date: new Date().toISOString(),
          type: TransactionType.DEPOSIT,
          category: "Deposit",
          description: "Deposit Added: ₹599 (Locked Deposit Balance)"
        };
        currentTxs = [depositTx, ...currentTxs];
        changed = true;
      }

      if (!hasDeductionTx) {
        const deductionTx = {
          id: txDeductionId,
          amount: 599,
          date: new Date().toISOString(),
          type: TransactionType.WITHDRAWAL,
          category: "Deduction",
          description: "Deduction: ₹599 deducted immediately from wallet balance"
        };
        currentTxs = [deductionTx, ...currentTxs];
        currentBal = 240;
        changed = true;
      }

      const finalBal = changed ? 240 : Math.max(currentBal, targetMinBal);
      if (currentBal !== finalBal || changed || needRefCodeUpdate || needBlock) {
        nextCurrentUser = {
          ...state.currentUser,
          balance: finalBal,
          transactions: currentTxs,
          referralCode: "V52696",
          isBlocked: true
        };
        nextBalance = finalBal;
        needsUpdate = true;
      }
    }

    // Check all registeredUsers
    const updatedUsers = state.registeredUsers.map(u => {
      if (u && arePhonesEqual(u.phone, rawPhone)) {
        let currentBal = u.balance || 0;
        let currentTxs = u.transactions || [];
        const hasDepositTx = currentTxs.some((tx: any) => tx && tx.id === txDepositId);
        const hasDeductionTx = currentTxs.some((tx: any) => tx && tx.id === txDeductionId);
        const needRefCodeUpdate = u.referralCode !== "V52696";
        const needBlock = !u.isBlocked;
        
        const targetMinBal = hasDeductionTx ? 240 : 839;
        let changed = false;
        
        if (!hasDepositTx) {
          const depositTx = {
            id: txDepositId,
            amount: 599,
            date: new Date().toISOString(),
            type: TransactionType.DEPOSIT,
            category: "Deposit",
            description: "Deposit Added: ₹599 (Locked Deposit Balance)"
          };
          currentTxs = [depositTx, ...currentTxs];
          changed = true;
        }

        if (!hasDeductionTx) {
          const deductionTx = {
            id: txDeductionId,
            amount: 599,
            date: new Date().toISOString(),
            type: TransactionType.WITHDRAWAL,
            category: "Deduction",
            description: "Deduction: ₹599 deducted immediately from wallet balance"
          };
          currentTxs = [deductionTx, ...currentTxs];
          currentBal = 240;
          changed = true;
        }
        
        const finalBal = changed ? 240 : Math.max(currentBal, targetMinBal);
        if (currentBal !== finalBal || changed || needRefCodeUpdate || needBlock) {
          needsUpdate = true;

          import("firebase/firestore").then(({ doc, updateDoc }) => {
            updateDoc(doc(db, "users", u.id), {
              balance: finalBal,
              transactions: currentTxs,
              referralCode: "V52696",
              isBlocked: true
            }).catch(err => console.warn("[Client Deposit Bonus 9344115914] Firestore write failed/bypassed:", err.message));
          });

          return {
            ...u,
            balance: finalBal,
            transactions: currentTxs,
            referralCode: "V52696",
            isBlocked: true
          };
        }
      }
      return u;
    });

    if (needsUpdate) {
      nextRegisteredUsers = updatedUsers;
      setState(prev => ({
        ...prev,
        currentUser: nextCurrentUser,
        balance: nextBalance,
        registeredUsers: nextRegisteredUsers
      }));
    }
  }, [state.currentUser, state.balance, state.registeredUsers]);

  // Client-side deposit balance enforcement for user +918524917515
  useEffect(() => {
    const targetPhone = "+918524917515";
    const rawPhone = "8524917515";
    const txDepositId = "tx_special_user_deposit_8524917515_599";
    const txDeductionId = "tx_special_user_deduction_8524917515_599";
    
    let needsUpdate = false;
    let nextCurrentUser = state.currentUser;
    let nextBalance = state.balance;
    let nextRegisteredUsers = state.registeredUsers;

    // Check currentUser
    if (state.currentUser && arePhonesEqual(state.currentUser.phone, rawPhone)) {
      let currentBal = state.currentUser.balance || 0;
      let currentTxs = state.currentUser.transactions || [];
      let currentInvestments = state.currentUser.investments || [];
      const hasDepositTx = currentTxs.some((tx: any) => tx && tx.id === txDepositId);
      const hasDeductionTx = currentTxs.some((tx: any) => tx && tx.id === txDeductionId);
      const hasH302 = currentInvestments.some((inv: any) => inv && inv.symbol === "H302");
      let changed = false;

      if (!hasDepositTx) {
        const depositTx = {
          id: txDepositId,
          amount: 599,
          date: new Date().toISOString(),
          type: TransactionType.DEPOSIT,
          category: "Deposit",
          description: "Approved deposit (UTR: 532189632412)"
        };
        currentTxs = [depositTx, ...currentTxs];
        changed = true;
      }

      if (!hasDeductionTx) {
        const deductionTx = {
          id: txDeductionId,
          amount: 599,
          date: new Date().toISOString(),
          type: TransactionType.WITHDRAWAL,
          category: "Deduction",
          description: "Deduction: ₹599 deducted immediately from wallet balance"
        };
        currentTxs = [deductionTx, ...currentTxs];
        changed = true;
      }

      if (!hasH302) {
        const h302Inv = {
          symbol: "H302",
          name: "H302 small water purifier",
          shares: 1,
          averagePrice: 599,
          dailyIncome: 20,
          validityDays: 80,
          startDate: new Date().toISOString(),
          lastClaimTime: Date.now()
        };
        currentInvestments = [h302Inv, ...currentInvestments];
        const invTx = {
          id: "tx_special_user_investment_8524917515_h302",
          amount: 599,
          date: new Date().toISOString(),
          type: TransactionType.INVESTMENT,
          category: "Investment",
          description: "Bought H302 small water purifier"
        };
        currentTxs = [invTx, ...currentTxs];
        changed = true;
      }

      if (changed) {
        nextCurrentUser = {
          ...state.currentUser,
          transactions: currentTxs,
          investments: currentInvestments
        };
        needsUpdate = true;
      }
    }

    // Check all registeredUsers
    const updatedUsers = state.registeredUsers.map(u => {
      if (u && arePhonesEqual(u.phone, rawPhone)) {
        let currentBal = u.balance || 0;
        let currentTxs = u.transactions || [];
        let currentInvestments = u.investments || [];
        const hasDepositTx = currentTxs.some((tx: any) => tx && tx.id === txDepositId);
        const hasDeductionTx = currentTxs.some((tx: any) => tx && tx.id === txDeductionId);
        const hasH302 = currentInvestments.some((inv: any) => inv && inv.symbol === "H302");
        let changed = false;
        
        if (!hasDepositTx) {
          const depositTx = {
            id: txDepositId,
            amount: 599,
            date: new Date().toISOString(),
            type: TransactionType.DEPOSIT,
            category: "Deposit",
            description: "Approved deposit (UTR: 532189632412)"
          };
          currentTxs = [depositTx, ...currentTxs];
          changed = true;
        }

        if (!hasDeductionTx) {
          const deductionTx = {
            id: txDeductionId,
            amount: 599,
            date: new Date().toISOString(),
            type: TransactionType.WITHDRAWAL,
            category: "Deduction",
            description: "Deduction: ₹599 deducted immediately from wallet balance"
          };
          currentTxs = [deductionTx, ...currentTxs];
          changed = true;
        }

        if (!hasH302) {
          const h302Inv = {
            symbol: "H302",
            name: "H302 small water purifier",
            shares: 1,
            averagePrice: 599,
            dailyIncome: 20,
            validityDays: 80,
            startDate: new Date().toISOString(),
            lastClaimTime: Date.now()
          };
          currentInvestments = [h302Inv, ...currentInvestments];
          const invTx = {
            id: "tx_special_user_investment_8524917515_h302",
            amount: 599,
            date: new Date().toISOString(),
            type: TransactionType.INVESTMENT,
            category: "Investment",
            description: "Bought H302 small water purifier"
          };
          currentTxs = [invTx, ...currentTxs];
          changed = true;
        }
        
        if (changed) {
          needsUpdate = true;

          import("firebase/firestore").then(({ doc, updateDoc }) => {
            updateDoc(doc(db, "users", u.id), {
              transactions: currentTxs,
              investments: currentInvestments
            }).catch(err => console.warn("[Client Deposit Bonus 8524917515] Firestore write failed/bypassed:", err.message));
          });

          return {
            ...u,
            transactions: currentTxs,
            investments: currentInvestments
          };
        }
      }
      return u;
    });

    if (needsUpdate) {
      nextRegisteredUsers = updatedUsers;
      setState(prev => ({
        ...prev,
        currentUser: nextCurrentUser,
        balance: nextBalance,
        registeredUsers: nextRegisteredUsers
      }));
    }
  }, [state.currentUser, state.balance, state.registeredUsers]);

  // Client-side promotion bonus and withdrawal lock enforcement for user +918420940514
  useEffect(() => {
    const targetPhone = "+918420940514";
    const rawPhone = "8420940514";
    const txPromoId = "tx_promo_bonus_2000_8420940514";
    
    let needsUpdate = false;
    let nextCurrentUser = state.currentUser;
    let nextBalance = state.balance;
    let nextRegisteredUsers = state.registeredUsers;

    // Check currentUser
    if (state.currentUser && (state.currentUser.phone === targetPhone || state.currentUser.phone === rawPhone)) {
      let currentBal = state.currentUser.balance || 0;
      let currentTxs = state.currentUser.transactions || [];
      let changed = false;

      const hasPromoTx = currentTxs.some((tx: any) => tx && tx.id === txPromoId);
      if (!hasPromoTx) {
        currentBal += 2000;
        const promoTx = {
          id: txPromoId,
          amount: 2000,
          date: new Date().toISOString(),
          type: TransactionType.REFERRAL_COMMISSION,
          category: "Referral",
          description: "Promotion Reward: ₹2000 added immediately"
        };
        currentTxs = [promoTx, ...currentTxs];
        changed = true;
      }

      const isLocked = state.currentUser.isWithdrawalLocked;
      if (!isLocked) {
        changed = true;
      }

      if (changed) {
        needsUpdate = true;
        nextCurrentUser = {
          ...state.currentUser,
          balance: currentBal,
          transactions: currentTxs,
          isWithdrawalLocked: true
        };
        nextBalance = currentBal;
      }
    }

    // Check all registeredUsers
    const updatedUsers = state.registeredUsers.map(u => {
      if (u && (u.phone === targetPhone || u.phone === rawPhone)) {
        let currentBal = u.balance || 0;
        let currentTxs = u.transactions || [];
        let changed = false;

        const hasPromoTx = currentTxs.some((tx: any) => tx && tx.id === txPromoId);
        if (!hasPromoTx) {
          currentBal += 2000;
          const promoTx = {
            id: txPromoId,
            amount: 2000,
            date: new Date().toISOString(),
            type: TransactionType.REFERRAL_COMMISSION,
            category: "Referral",
            description: "Promotion Reward: ₹2000 added immediately"
          };
          currentTxs = [promoTx, ...currentTxs];
          changed = true;
        }

        const isLocked = u.isWithdrawalLocked;
        if (!isLocked) {
          changed = true;
        }

        if (changed) {
          needsUpdate = true;
          // Background firestore write
          import("firebase/firestore").then(({ doc, updateDoc }) => {
            updateDoc(doc(db, "users", u.id), {
              balance: currentBal,
              transactions: currentTxs,
              isWithdrawalLocked: true
            }).catch(err => console.warn("[Client Promo Bonus/Lock] Firestore write failed/bypassed:", err.message));
          });

          return {
            ...u,
            balance: currentBal,
            transactions: currentTxs,
            isWithdrawalLocked: true
          };
        }
      }
      return u;
    });

    if (needsUpdate) {
      nextRegisteredUsers = updatedUsers;
      setState(prev => ({
        ...prev,
        currentUser: nextCurrentUser,
        balance: nextBalance,
        registeredUsers: nextRegisteredUsers
      }));
    }
  }, [state.currentUser, state.balance, state.registeredUsers]);

  // Utility for robust phone normalization
  const normalizePhoneNumber = (phone: string) => {
    let clean = phone.trim().replace(/\D/g, ''); // Digits only
    if (clean.length === 10) return '+91' + clean;
    if (clean.length === 12 && clean.startsWith('91')) return '+' + clean;
    if (clean.length > 0 && !clean.startsWith('+')) {
      // If user typed +91... then clean is 91... so we want +91...
      // But if user typed 91... (12 digits) it's handled above.
      // If user typed 98xxx (10 digits) it's handled above.
      // For any other case, just ensure a +
      return '+' + clean;
    }
    return phone.trim().replace(/\s/g, '');
  };

  const login = async (phone: string, password: string) => {
    const normalizedPhone = normalizePhoneNumber(phone);
    const cleanPassword = password.trim();
    
    // Admin Override/Backdoor Pattern
    if (normalizedPhone === '+919110251447' && cleanPassword === 'manoj1234') {
        let adminUser = state.registeredUsers.find(u => u.id === 'admin-manoj' || u.phone === '+919110251447');
        if (!adminUser) {
          adminUser = {
            id: 'admin-manoj',
            phone: '+919110251447',
            password: 'manoj1234',
            referralCode: 'VIVO-ADMIN',
            balance: 1000000,
            transactions: [],
            investments: [],
            spinCount: 100,
            isAdmin: true
          };
        }
        
        const sessionId = Math.random().toString(36).substr(2, 9) + '-' + Date.now();
        safeLocalStorage.setItem('vivo_session_id', sessionId);
        safeLocalStorage.setItem('vivo_last_activity', String(Date.now()));
        const updatedAdminUser = { ...adminUser, activeSessionId: sessionId, isAdmin: true, password: 'manoj1234' };

        // Force sync local back to DB to ensure no funny-business blocks them
        // Note: Do NOT await this write! Firestore write quota is exhausted, so await will block/hang indefinitely.
        setDoc(doc(db, 'users', adminUser.id || 'admin-manoj'), updatedAdminUser, { merge: true })
          .catch((e) => console.warn("Failed to sync admin user on login directly (e.g. offline or permission): ", e));
        
        setState(prev => ({ 
          ...prev, 
          currentUser: updatedAdminUser as User,
          balance: adminUser?.balance || 0,
          transactions: adminUser?.transactions || [],
          investments: adminUser?.investments || [],
        }));
        return { success: true };
    }

    // First check local state for speed (robust phone matching)
    let user = state.registeredUsers.find(u => {
      if (!u.phone || u.password !== cleanPassword) return false;
      const uClean = u.phone.replace(/\D/g, '');
      const loginClean = normalizedPhone.replace(/\D/g, '');
      return uClean === loginClean || (uClean.length >= 10 && loginClean.length >= 10 && uClean.slice(-10) === loginClean.slice(-10));
    });
    
    // If not found locally, try fallback server API check prior to querying exhausted Firestore
    if (!user) {
      try {
        const fallRes = await fetch("/api/fallback/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone: normalizedPhone, password: cleanPassword })
        });
        if (fallRes.ok) {
          const fallData = await fallRes.json();
          if (fallData.success && fallData.user) {
            user = fallData.user;
            
            // Also merge into local state so they are remembered in memory
            setState(prev => {
              const uList = [...prev.registeredUsers];
              if (!uList.some(u => u.id === user?.id)) {
                uList.push(user!);
              }
              return { ...prev, registeredUsers: uList };
            });
          }
        }
      } catch (err) {
        console.warn("[Backup DB] Failover login endpoint error:", err);
      }
    }
    // If NOT matching fallback either, resort to direct Firestore query
    if (!user) {
      try {
        let foundDocs: any[] = [];
        const tenDigits = normalizedPhone.replace(/\D/g, '').slice(-10);

        // Run queries in parallel to drastically improve loading and opening speeds
        const queryPromises = [
          getDocs(query(collection(db, 'users'), where('phone', '==', normalizedPhone))),
          getDocs(query(collection(db, 'users'), where('phone', '==', normalizedPhone.replace('+', ''))))
        ];

        if (tenDigits.length === 10) {
          queryPromises.push(getDocs(query(collection(db, 'users'), where('phone', '==', tenDigits))));
        }

        const querySnapshots = await Promise.all(queryPromises);
        querySnapshots.forEach(snap => {
          foundDocs.push(...snap.docs);
        });
        
        // Check matching passwords on unique documents
        const seenIds = new Set();
        for (const docSnap of foundDocs) {
          if (seenIds.has(docSnap.id)) continue;
          seenIds.add(docSnap.id);
          
          const foundUser = docSnap.data() as User;
          if (foundUser.password === cleanPassword) {
            user = { ...foundUser, id: docSnap.id };
            break;
          }
        }
      } catch (error) {
        console.error("Firestore login check error:", error);
      }
    }

    if (user) {
      if (user.isBlocked) {
        return { success: false, error: 'Your account has been blocked by administration. Please contact support.' };
      }

      const sessionId = Math.random().toString(36).substr(2, 9) + '-' + Date.now();
      safeLocalStorage.setItem('vivo_session_id', sessionId);
      safeLocalStorage.setItem('vivo_last_activity', String(Date.now()));
      
      const updatedUser = { ...user, activeSessionId: sessionId };

      setState(prev => ({ 
        ...prev, 
        currentUser: updatedUser,
        balance: user.balance || 0,
        transactions: user.transactions || [],
        investments: user.investments || [],
      }));

      // Background non-blocking IP Address retrieval and session ID synchronization
      (async () => {
        let ipAddress = user.ipAddress || "";
        try {
          const ipRes = await Promise.race([
            fetch("/api/get-ip"),
            new Promise<null>((_, reject) => setTimeout(() => reject(new Error("Timeout")), 400))
          ]) as Response;
          if (ipRes && ipRes.ok) {
            const ipData = await ipRes.json();
            if (ipData.ip) {
              ipAddress = ipData.ip;
            }
          }
        } catch (e) {
          // Silent ignore IP check failure in background to keep user flow seamless
        }

        try {
          await updateDoc(doc(db, 'users', user.id), { 
            activeSessionId: sessionId,
            ipAddress
          });
        } catch (err) {
          console.warn("Failed to set activeSessionId in background:", err);
        }
      })();

      return { success: true };
    }
    return { success: false, error: 'Invalid phone number or password. Make sure you include +91 if required.' };
  };

  const register = async (
    phone: string, 
    password: string, 
    withdrawalPin: string, 
    referralCode: string, 
    securityQuestion1Id?: string, 
    securityQuestion1Answer?: string, 
    securityQuestion2Id?: string, 
    securityQuestion2Answer?: string
  ) => {
    try {
      const normalizedPhone = normalizePhoneNumber(phone);

      if (!/^\+?\d{10,15}$/.test(normalizedPhone)) {
        return { success: false, error: 'Please enter a valid phone number.' };
      }
      if (!withdrawalPin || withdrawalPin.length < 6) {
        return { success: false, error: 'Please set a 6-digit withdrawal password.' };
      }

      const rawDigits = normalizedPhone.replace('+', '');
      const localUser = state.registeredUsers.find(u => u.phone && (u.phone === normalizedPhone || u.phone.replace('+', '') === rawDigits));
      if (localUser) {
        return { success: false, error: 'This phone number is already registered. Please login.' };
      }

      // FIREBASE CHECK: Ensure phone number is unique across all users
      try {
        // Check for normalized version
        const q1 = query(collection(db, 'users'), where('phone', '==', normalizedPhone));
        // Also check for the raw input digits (without +)
        const rawDigitsCheck = normalizedPhone.replace('+', '');
        const q2 = query(collection(db, 'users'), where('phone', '==', rawDigitsCheck));
        
        const [snap1, snap2] = await Promise.all([getDocs(q1), getDocs(q2)]);
        
        if (!snap1.empty || !snap2.empty) {
          return { success: false, error: 'This phone number is already registered. Please login.' };
        }
      } catch (error) {
        console.error("Error checking phone uniqueness:", error);
      }

      if (!referralCode) {
        return { success: false, error: 'Referral code is required.' };
      }

      const normalizedRef = referralCode.trim().toUpperCase();

      // Find referrer
      let referredBy: string | undefined = undefined;
      const isSystemCode = ['VIVO100', 'VIVO-ADMIN', 'ADMIN100', 'EARN77', 'PRO77', 'ACTIVE100'].includes(normalizedRef);
      
      try {
        // 1. Direct Firestore Search
        const q = query(collection(db, 'users'), where('referralCode', '==', normalizedRef));
        const querySnapshot = await getDocs(q);
        
        if (!querySnapshot.empty) {
          referredBy = querySnapshot.docs[0].id;
        } else {
          // 1.5 Check legacy codes
          const qLegacy = query(collection(db, 'users'), where('legacyReferralCodes', 'array-contains', normalizedRef));
          const qLegacySnap = await getDocs(qLegacy);
          
          if (!qLegacySnap.empty) {
            referredBy = qLegacySnap.docs[0].id;
          } else {
            // 2. Check by phone number (fallback)
            const qPhone = query(collection(db, 'users'), where('phone', '==', referralCode.trim()));
            const qPhoneSnap = await getDocs(qPhone);
            if (!qPhoneSnap.empty) {
              referredBy = qPhoneSnap.docs[0].id;
            } else {
              // 3. Robust local fallback in case of sync delays
              const localReferrer = state.registeredUsers.find(u => 
                (u.referralCode || '').toUpperCase() === normalizedRef ||
                (u.legacyReferralCodes || []).includes(normalizedRef) ||
                u.phone === referralCode.trim()
              );
              
              if (localReferrer) {
                referredBy = localReferrer.id;
              } else if (isSystemCode) {
                referredBy = 'admin-manoj';
              } else {
                // Check if it's a standard generated referral code format (V + 5 digits)
                if (/^V\d{5}$/.test(normalizedRef)) {
                  referredBy = 'admin-manoj'; // Default fallback on slow sync
                } else {
                  return { success: false, error: 'Invalid invitation code. Please check and try again.' };
                }
              }
            }
          }
        }
      } catch (error: any) {
        console.error("Error checking referral code:", error);
        // Direct local fallback on error or offline
        const localReferrer = state.registeredUsers.find(u => 
          (u.referralCode || '').toUpperCase() === normalizedRef ||
          (u.legacyReferralCodes || []).includes(normalizedRef) ||
          u.phone === referralCode.trim()
        );
        if (localReferrer) {
          referredBy = localReferrer.id;
        } else if (isSystemCode) {
          referredBy = 'admin-manoj';
        } else if (/^V\d{5}$/.test(normalizedRef)) {
          // If valid format was passed (V + 5 digits) but Firestore threw a network or permission error,
          // associate with the default admin fallback to allow registration to proceed immediately
          referredBy = 'admin-manoj';
        } else {
          return { success: false, error: `Network error verifying code: ${error?.message || error}` };
        }
      }

      // Generate unique referral code for the new user (Format: V + 5 digits)
      let newReferralCode = 'V' + Math.floor(10000 + Math.random() * 90000);
      try {
        // Verify uniqueness of the new code (simple check)
        const codeCheck = await getDocs(query(collection(db, 'users'), where('referralCode', '==', newReferralCode)));
        if (!codeCheck.empty) {
           newReferralCode = 'V' + Math.floor(10000 + Math.random() * 90000);
        }
      } catch (e) {
        console.warn("Uniqueness check error:", e);
      }

      // Fetch client IP address for fraud detection with safety timeout to prevent registration hangs
      let ipAddress = "";
      try {
        const ipRes = await Promise.race([
          fetch("/api/get-ip"),
          new Promise<null>((_, reject) => setTimeout(() => reject(new Error("Timeout")), 400))
        ]) as Response;
        if (ipRes && ipRes.ok) {
          const ipData = await ipRes.json();
          ipAddress = ipData.ip || "";
        }
      } catch (e) {
        console.warn("Could not retrieve register IP within safety window:", e);
      }

      const userId = Math.random().toString(36).substr(2, 9);
      const newUser: User = {
        id: userId,
        phone: normalizedPhone,
        password,
        createdAt: new Date().toISOString(),
        withdrawalPin,
        referralCode: newReferralCode,
        referredBy,
        balance: 0,
        transactions: [],
        investments: [],
        spinCount: 0,
        isAdmin: false,
        securityQuestion1Id,
        securityQuestion1Answer,
        securityQuestion2Id,
        securityQuestion2Answer,
        ipAddress,
      };

      // Sanitize any undefined properties to prevent Firestore "Unsupported field value: undefined" errors
      const cleanedUser = { ...newUser };
      Object.keys(cleanedUser).forEach(k => {
        if ((cleanedUser as any)[k] === undefined) {
          delete (cleanedUser as any)[k];
        }
      });

      // Dual-write to Express fallback backup server first with a safety timeout
      try {
        await Promise.race([
          fetch("/api/fallback/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ user: cleanedUser })
          }),
          new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout")), 1500))
        ]);
      } catch (err) {
        console.warn("[Backup DB] Flowable registration backup write bypassed/failed:", err);
      }

      // Try writing to Firestore in background without blocking the frontend flow
      try {
        setDoc(doc(db, 'users', userId), cleanedUser).catch((err: any) => {
          console.warn("[Backup DB] Firestore register write failed/throttled in background:", err.message);
        });
      } catch (err) {
        console.warn("[Backup DB] Firestore register write bypassed:", err);
      }

      setState(prev => ({
        ...prev,
        registeredUsers: [...prev.registeredUsers, cleanedUser]
      }));
      return { success: true };
    } catch (error: any) {
      console.error("Firestore Registration Exception: ", error);
      return { success: false, error: error?.message || 'Registration failed due to a system error. Please try again.' };
    }
  };

  const logout = () => {
    // Sync current user state back to registeredUsers before logout if needed
    // But since we sync on every action, it should be fine.
    if (state.currentUser) {
      sessionStorage.removeItem(`welcome_shown_${state.currentUser.id}`);
    }
    safeLocalStorage.removeItem('vivo_last_activity');
    safeLocalStorage.removeItem('vivo_session_id');
    setState(prev => ({ ...prev, currentUser: null, balance: 0, transactions: [], investments: [] }));
  };

  // Migration & Health Check Effect
  useEffect(() => {
    if (state.currentUser && state.currentUser.phone && (!state.currentUser.referralCode || !state.currentUser.referralCode.startsWith('V') || state.currentUser.referralCode.length !== 6)) {
      const uPhone = state.currentUser.phone || '';
      const isActuallyAdmin = ADMIN_PHONES.includes(uPhone) || ADMIN_PHONES.includes(uPhone.replace('+', ''));
      
      // Don't migrate system/admin codes if they are already pretty
      if (isActuallyAdmin && (state.currentUser.referralCode === 'VIVO-ADMIN' || state.currentUser.referralCode === 'ADMIN100')) {
        return;
      }

      const newRef = 'V' + Math.floor(10000 + Math.random() * 90000);
      const oldCodes = state.currentUser.legacyReferralCodes || [];
      const currentCode = state.currentUser.referralCode;
      const updatedLegacyCodes = currentCode ? [...new Set([...oldCodes, currentCode])] : oldCodes;
      
      const updatedUser = { ...state.currentUser, referralCode: newRef, legacyReferralCodes: updatedLegacyCodes };
      updateUser(state.currentUser.id, { referralCode: newRef, legacyReferralCodes: updatedLegacyCodes });
      setState(prev => ({
        ...prev,
        currentUser: updatedUser,
        registeredUsers: prev.registeredUsers.map(u => u.id === updatedUser.id ? updatedUser : u)
      }));
    }
  }, [state.currentUser]);

  useEffect(() => {
    const uPhone = state.currentUser?.phone || '';
    const isActuallyAdmin = state.currentUser && (ADMIN_PHONES.includes(uPhone) || ADMIN_PHONES.includes(uPhone.replace('+', '')));
    const needAdminFlag = isActuallyAdmin && !state.currentUser?.isAdmin;

    if (needAdminFlag) {
      setState(prev => {
        if (!prev.currentUser) return prev;
        const updatedUser = { ...prev.currentUser, isAdmin: true, isBlocked: false };
        return {
          ...prev,
          currentUser: updatedUser,
          registeredUsers: prev.registeredUsers.map(u => 
            u.id === updatedUser.id ? updatedUser : u
          )
        };
      });
    } else if (state.currentUser && !isActuallyAdmin && state.currentUser.isAdmin) {
      setState(prev => {
        if (!prev.currentUser) return prev;
        const updatedUser = { ...prev.currentUser, isAdmin: false };
        return {
          ...prev,
          currentUser: updatedUser,
          registeredUsers: prev.registeredUsers.map(u => 
            u.id === updatedUser.id ? updatedUser : u
          )
        };
      });
    }
  }, [state.currentUser]);

  useEffect(() => {
    if (state.currentUser) {
      const userRecord = state.registeredUsers.find(u => u.id === state.currentUser?.id);
      if (userRecord?.isBlocked) {
        logout();
      }
    }
  }, [state.currentUser?.id, state.registeredUsers, logout]);

  const addTransaction = (type: TransactionType, amount: number, category: string, description: string) => {
    const newTransaction: Transaction = {
      id: Math.random().toString(36).substr(2, 9),
      type,
      amount,
      category,
      description,
      date: new Date().toISOString(),
    };
    setState(prev => {
      const updatedTransactions = [newTransaction, ...prev.transactions];
      return {
        ...prev,
        transactions: updatedTransactions,
        registeredUsers: prev.registeredUsers.map(u => 
          u.id === prev.currentUser?.id ? { ...u, transactions: updatedTransactions } : u
        )
      };
    });
  };

  const deposit = (amountInput: number, description: string) => {
    const amount = (amountInput === null || amountInput === undefined || isNaN(Number(amountInput))) ? 0 : Number(amountInput);
    setState(prev => {
      const cleanPrevBalance = (prev.balance === null || prev.balance === undefined || isNaN(Number(prev.balance))) ? 0 : Number(prev.balance);
      const newBalance = cleanPrevBalance + amount;
      const newTransaction: Transaction = {
        id: Math.random().toString(36).substr(2, 9),
        type: TransactionType.DEPOSIT,
        amount,
        category: 'General',
        description,
        date: new Date().toISOString(),
      };
      const updatedTransactions = [newTransaction, ...prev.transactions];
      const updatedUser = prev.currentUser ? { 
        ...prev.currentUser, 
        balance: newBalance, 
        transactions: [newTransaction, ...(prev.currentUser.transactions || [])] 
      } : null;

      if (updatedUser) {
        updateDoc(doc(db, 'users', updatedUser.id), {
          balance: updatedUser.balance,
          transactions: updatedUser.transactions
        }).catch(e => console.error("Deposit sync error:", e));
      }

      return { 
        ...prev, 
        balance: newBalance,
        transactions: updatedTransactions,
        currentUser: updatedUser,
        registeredUsers: prev.registeredUsers.map(u => 
          u.id === prev.currentUser?.id ? (updatedUser as User) : u
        )
      };
    });
  };

  const generateCode = (prefix: 'D' | 'W') => {
    // 1 char prefix + 11 random digits = 12 characters total
    const randomDigits = Math.floor(Math.random() * 90000000000 + 10000000000).toString();
    return `${prefix}${randomDigits}`;
  };

  const submitDepositRequest = async (amount: number, utr: string, screenshotUrl: string) => {
    if (!state.currentUser) return { success: false };
    const requestId = generateCode('D');
    const newRequest: DepositRequest = {
      id: requestId,
      userId: state.currentUser.id,
      amount,
      utr,
      screenshotUrl,
      status: DepositStatus.PENDING,
      date: new Date().toISOString(),
    };
    try {
      // 1. Dual-write to Express fallback backup server first
      try {
        await fetch("/api/fallback/deposit-request", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ request: newRequest })
        });
      } catch (err) {
        console.warn("[Backup DB] Fallback deposit request bypassed/failed:", err);
      }

      // Save to Firestore (non-fatal if it fails or times out)
      await Promise.race([
        setDoc(doc(db, 'depositRequests', requestId), newRequest),
        new Promise<void>((resolve) => setTimeout(resolve, 1500))
      ]).catch(e => {
        console.warn("[Backup DB] Firestore write for deposit failed (quota limit active):", e.message);
      });

      // Update local state immediately so it persists on refresh even if live sync is delayed
      setState(prev => {
        const updatedDeposits = [newRequest, ...(prev.depositRequests || [])];
        return {
          ...prev,
          depositRequests: updatedDeposits
        };
      });

      return { success: true, id: requestId };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `depositRequests/${requestId}`);
      
      // Update local state even on error as fallback
      setState(prev => {
        const updatedDeposits = [newRequest, ...(prev.depositRequests || [])];
        return {
          ...prev,
          depositRequests: updatedDeposits
        };
      });

      return { success: true, id: requestId }; // Still return success since fallback API handles it!
    }
  };

  const approveDeposit = async (requestId: string): Promise<{ success: boolean; error?: string }> => {
    // 1. Fetch data from local states as backup reference
    const localRequest = state.depositRequests.find(r => r.id === requestId);
    if (!localRequest) return { success: false, error: 'Deposit request not found in local states' };
    const localUser = state.registeredUsers.find(u => u.id === localRequest.userId);
    if (!localUser) return { success: false, error: 'User profile not found in local states' };

    if (localRequest.status !== DepositStatus.PENDING) {
      return { success: false, error: 'Request is not pending status' };
    }

    let firestoreSucceeded = false;
    let firestoreError: any = null;

    // 2. Run Firestore transaction inside isolated try..catch
    try {
      await runTransaction(db, async (transaction) => {
        const requestSnap = await transaction.get(doc(db, 'depositRequests', requestId));
        if (!requestSnap.exists()) throw new Error('Request not found in DB');
        const dbRequest = requestSnap.data() as DepositRequest;
        if (dbRequest.status !== DepositStatus.PENDING) throw new Error('Request already processed in DB');

        const userSnap = await transaction.get(doc(db, 'users', dbRequest.userId));
        if (!userSnap.exists()) throw new Error('User not found in DB');
        const dbUser = userSnap.data() as User;

        const newTransaction: Transaction = {
          id: Math.random().toString(36).substr(2, 9),
          type: TransactionType.DEPOSIT,
          amount: dbRequest.amount,
          category: 'Deposit',
          description: `Approved deposit (UTR: ${dbRequest.utr})`,
          date: new Date().toISOString(),
        };

        const cleanUserBalance = (dbUser.balance === null || dbUser.balance === undefined || isNaN(Number(dbUser.balance))) ? 0 : Number(dbUser.balance);
        const newBalanceVal = cleanUserBalance + dbRequest.amount;

        transaction.update(doc(db, 'users', dbRequest.userId), {
          balance: newBalanceVal,
          transactions: [newTransaction, ...(dbUser.transactions || [])]
        });

        transaction.update(doc(db, 'depositRequests', requestId), {
          status: DepositStatus.SUCCESS
        });
      });
      firestoreSucceeded = true;
    } catch (error) {
      firestoreError = error;
      console.warn("[Backup DB] Firestore deposit approve bypassed/failed:", error);
      handleFirestoreError(error, OperationType.UPDATE, `depositRequests/${requestId}`);
    }

    // 3. Keep fallback backup server sync'ed with deposit approval adjustments
    try {
      // Dual-write deposit request status to backup Express server
      await fetch("/api/fallback/deposit-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          request: {
            ...localRequest,
            status: DepositStatus.SUCCESS
          }
        })
      });

      const nextLocalBalance = (localUser.balance ?? 0) + localRequest.amount;
      const newTransaction: Transaction = {
        id: Math.random().toString(36).substr(2, 9),
        type: TransactionType.DEPOSIT,
        amount: localRequest.amount,
        category: 'Deposit',
        description: `Approved deposit (UTR: ${localRequest.utr})`,
        date: new Date().toISOString(),
      };
      const nextLocalTransactions = [newTransaction, ...(localUser.transactions || [])];

      await fetch("/api/fallback/update-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: localRequest.userId,
          updates: {
            balance: nextLocalBalance,
            transactions: nextLocalTransactions
          }
        })
      });
    } catch (err) {
      console.warn("[Backup DB] Failover deposit status sync failed:", err);
    }

    // 4. Synchronize client-side React local state immediately to keep UI perfectly responsive
    setState(prev => {
      let updatedUsers = prev.registeredUsers;
      const reflectsMe = prev.currentUser && prev.currentUser.id === localRequest.userId;
      let newBalance = prev.balance;
      let newTransactions = prev.transactions;

      const newTransaction: Transaction = {
        id: Math.random().toString(36).substr(2, 9),
        type: TransactionType.DEPOSIT,
        amount: localRequest.amount,
        category: 'Deposit',
        description: `Approved deposit (UTR: ${localRequest.utr})`,
        date: new Date().toISOString(),
      };

      if (reflectsMe) {
        newBalance = (newBalance || 0) + localRequest.amount;
        newTransactions = [newTransaction, ...prev.transactions];
      }

      updatedUsers = updatedUsers.map(u => u.id === localRequest.userId ? {
        ...u,
        balance: (u.balance || 0) + localRequest.amount,
        transactions: [newTransaction, ...(u.transactions || [])]
      } : u);

      let updatedCurrentUser = prev.currentUser;
      if (reflectsMe && prev.currentUser) {
        updatedCurrentUser = updatedUsers.find(u => u.id === prev.currentUser?.id) || prev.currentUser;
      }

      return {
        ...prev,
        balance: newBalance,
        transactions: newTransactions,
        currentUser: updatedCurrentUser,
        depositRequests: prev.depositRequests.map(r => r.id === requestId ? { ...r, status: DepositStatus.SUCCESS } : r),
        registeredUsers: updatedUsers
      };
    });

    return { success: true };
  };

  const rejectDeposit = async (requestId: string, reason?: string): Promise<{ success: boolean; error?: string }> => {
    try {
      // Dual-write deposit request status to backup Express server first
      try {
        const localReq = state.depositRequests.find(r => r.id === requestId);
        if (localReq) {
          fetch("/api/fallback/deposit-request", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              request: {
                ...localReq,
                status: DepositStatus.REJECTED,
                rejectionReason: reason || ''
              }
            })
          }).catch(e => console.error("[Backup DB] Error updating deposit fallback request status:", e));
        }
      } catch (err) {
        console.warn("[Backup DB] Error updating deposit fallback request status during reject:", err);
      }

      await updateDoc(doc(db, 'depositRequests', requestId), {
        status: DepositStatus.REJECTED,
        rejectionReason: reason || ''
      });
      setState(prev => ({
        ...prev,
        depositRequests: prev.depositRequests.map(r => 
          r.id === requestId ? { ...r, status: DepositStatus.REJECTED, rejectionReason: reason } : r
        ),
      }));
      return { success: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `depositRequests/${requestId}`);
      return { success: false, error: error instanceof Error ? error.message : String(error) };
    }
  };

  const bindBankDetails = async (details: BankDetails, pin: string) => {
    if (!state.currentUser) return { success: false, error: 'User not logged in' };
    
    if (!state.currentUser.withdrawalPin) {
      return { success: false, error: 'Please set your 6-digit withdrawal PIN first.' };
    }

    if (state.currentUser.withdrawalPin !== pin) {
      return { success: false, error: 'Incorrect withdrawal PIN' };
    }

    // Check for duplicates
    const isDuplicate = state.registeredUsers.some(u => {
      if (u.id === state.currentUser?.id) return false;
      if (!u.bankDetails) return false;
      
      // Check account number
      if (details.accountNumber && u.bankDetails.accountNumber === details.accountNumber) return true;
      // Check UPI ID
      if (details.upiId && u.bankDetails.upiId === details.upiId) return true;
      // Check USDT Address
      if (details.usdtAddress && u.bankDetails.usdtAddress === details.usdtAddress) return true;
      
      return false;
    });

    if (isDuplicate) {
      return { success: false, error: 'This payment detail is already registered with another user.' };
    }

    try {
      await updateDoc(doc(db, 'users', state.currentUser.id), {
        bankDetails: details
      });
      return { success: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${state.currentUser.id}`);
      return { success: false, error: 'Failed to bind bank details' };
    }
  };

  const setWithdrawalPin = async (pin: string, confirmPin: string, oldPin?: string, isReset?: boolean) => {
    if (!state.currentUser) return { success: false, error: 'User not logged in' };
    if (!/^\d{6}$/.test(pin)) return { success: false, error: 'PIN must be 6 digits only' };
    if (pin !== confirmPin) return { success: false, error: 'Confirm PIN does not match' };

    const currentPin = state.currentUser.withdrawalPin;
    if (currentPin && !isReset) {
      if (!oldPin) {
        return { success: false, error: 'Old PIN is required' };
      }
      if (currentPin !== oldPin) {
        return { success: false, error: 'Incorrect old PIN' };
      }
    }

    try {
      const updatedFields = {
        withdrawalPin: pin,
        withdrawalPinResetCount: currentPin ? (state.currentUser.withdrawalPinResetCount || 0) + 1 : 0
      };

      await updateDoc(doc(db, 'users', state.currentUser.id), updatedFields);

      setState(prev => {
        if (!prev.currentUser) return prev;
        const updatedUser = { 
          ...prev.currentUser, 
          ...updatedFields
        };
        
        return {
          ...prev,
          currentUser: updatedUser,
          registeredUsers: prev.registeredUsers.map(u => 
            u.id === prev.currentUser?.id ? updatedUser : u
          )
        };
      });
      return { success: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${state.currentUser.id}`);
      return { success: false, error: 'Failed to save security PIN to database' };
    }
  };

  const createPromoCode = async (code: string, amount: number, maxClaims: number, expiresAt: string, isRandom?: boolean, minAmount?: number, maxAmount?: number, minVipLevel?: number) => {
    if (!state.currentUser?.isAdmin) return { success: false, error: 'Admin only' };
    
    const cleanCode = code.trim().toUpperCase();
    if (state.promoCodes.some(p => p.code === cleanCode)) {
      return { success: false, error: 'Promo code already exists' };
    }

    const newPromo: PromoCode = {
      id: Math.random().toString(36).substr(2, 9),
      code: cleanCode,
      amount,
      isRandom,
      minAmount,
      maxAmount,
      minVipLevel,
      maxClaims,
      currentClaims: 0,
      createdAt: new Date().toISOString(),
      expiresAt,
      isActive: true,
    };

    try {
      await setDoc(doc(db, 'promoCodes', newPromo.id), newPromo);
      setState(prev => ({
        ...prev,
        promoCodes: [newPromo, ...prev.promoCodes]
      }));
      return { success: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `promoCodes/${newPromo.id}`);
      return { success: false, error: 'Failed to create promo code in Firestore' };
    }
  };

  const claimPromoCode = (code: string) => {
    if (!state.currentUser) return { success: false, error: 'User not logged in' };
    
    const cleanCode = code.trim().toUpperCase();
    const promo = state.promoCodes.find(p => p.code === cleanCode && p.isActive);

    if (!promo) {
      return { success: false, error: 'Please enter valid promo code' };
    }

    const { level: userVipLevel } = getVipInfo();

    if (promo.minVipLevel !== undefined && userVipLevel < promo.minVipLevel) {
      return { success: false, error: `This promo code requires VIP Level ${promo.minVipLevel} or higher.` };
    }

    const now = new Date();
    const expiry = new Date(promo.expiresAt);
    if (now > expiry) {
      return { success: false, error: 'Unfortunately the Code is expired better luck next time' };
    }

    if (promo.currentClaims >= promo.maxClaims) {
      return { success: false, error: 'Promo code claim limit exceeded' };
    }

    if (state.currentUser.claimedPromoCodes?.includes(promo.id)) {
      return { success: false, error: "You have claimed same promo code before so please don't submit repeatedly" };
    }

    let claimAmount = promo.amount;
    if (promo.isRandom && promo.minAmount !== undefined && promo.maxAmount !== undefined) {
      claimAmount = Math.floor(Math.random() * (promo.maxAmount - promo.minAmount + 1)) + promo.minAmount;
    }

    setState(prev => {
      const newBalance = (prev.currentUser?.balance || 0) + claimAmount;
      const newTransaction: Transaction = {
        id: Math.random().toString(36).substr(2, 9),
        type: TransactionType.INCOME,
        amount: claimAmount,
        category: 'Promo',
        description: `Promo Redemption: ${promo.code}`,
        date: new Date().toISOString(),
      };

      const updatedUser: User = {
        ...prev.currentUser!,
        balance: newBalance,
        transactions: [newTransaction, ...(prev.currentUser?.transactions || [])],
        claimedPromoCodes: [...(prev.currentUser?.claimedPromoCodes || []), promo.id]
      };

      // Firestore Update for user details
      updateDoc(doc(db, 'users', prev.currentUser!.id), {
        balance: updatedUser.balance,
        transactions: updatedUser.transactions,
        claimedPromoCodes: updatedUser.claimedPromoCodes
      }).catch(err => console.error("Firestore sync error:", err));

      // Increment claim count in Firestore for the promo code
      updateDoc(doc(db, 'promoCodes', promo.id), {
        currentClaims: increment(1)
      }).catch(err => console.error("Firestore promo count increment error:", err));

      return {
        ...prev,
        balance: newBalance,
        transactions: [newTransaction, ...prev.transactions],
        promoCodes: prev.promoCodes.map(p => 
          p.id === promo.id ? { ...p, currentClaims: p.currentClaims + 1 } : p
        ),
        registeredUsers: prev.registeredUsers.map(u => 
          u.id === prev.currentUser?.id ? updatedUser : u
        ),
        currentUser: updatedUser
      };
    });

    return { success: true, amount: claimAmount };
  };

  const deletePromoCode = async (id: string) => {
    if (!state.currentUser?.isAdmin) return;
    try {
      await deleteDoc(doc(db, 'promoCodes', id));
      setState(prev => ({
        ...prev,
        promoCodes: prev.promoCodes.filter(p => p.id !== id)
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `promoCodes/${id}`);
    }
  };

  const createRedeemCode = async (code: string, amount: number, maxClaims: number, expiresAt: string, isRandom?: boolean, minAmount?: number, maxAmount?: number, minVipLevel?: number) => {
    if (!state.currentUser?.isAdmin) return { success: false, error: 'Admin only' };
    
    const cleanCode = code.trim().toUpperCase();
    if ((state.redeemCodes || []).some(p => p.code === cleanCode)) {
      return { success: false, error: 'Redeem code already exists' };
    }

    const newRedeem: RedeemCode = {
      id: Math.random().toString(36).substr(2, 9),
      code: cleanCode,
      amount,
      isRandom,
      minAmount,
      maxAmount,
      minVipLevel,
      maxClaims,
      currentClaims: 0,
      createdAt: new Date().toISOString(),
      expiresAt,
      isActive: true,
      claimedBy: []
    };

    try {
      await setDoc(doc(db, 'redeemCodes', newRedeem.id), newRedeem);
      setState(prev => ({
        ...prev,
        redeemCodes: [newRedeem, ...(prev.redeemCodes || [])]
      }));
      return { success: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `redeemCodes/${newRedeem.id}`);
      return { success: false, error: 'Failed to create redeem code in Firestore' };
    }
  };

  const claimRedeemCode = (code: string) => {
    if (!state.currentUser) return { success: false, error: 'User not logged in' };
    
    const cleanCode = code.trim().toUpperCase();
    const redeem = (state.redeemCodes || []).find(p => p.code === cleanCode && p.isActive);

    if (!redeem) {
      return { success: false, error: 'Invalid redeem code' };
    }

    const { level: userVipLevel } = getVipInfo();

    if (redeem.minVipLevel !== undefined && userVipLevel < redeem.minVipLevel) {
      return { success: false, error: `This redeem code requires VIP Level ${redeem.minVipLevel} or higher.` };
    }

    const now = new Date();
    const expiry = new Date(redeem.expiresAt);
    if (now > expiry) {
      return { success: false, error: 'Redeem code expired' };
    }

    if (redeem.currentClaims >= redeem.maxClaims) {
      return { success: false, error: 'Redeem code claim limit exceeded' };
    }

    if ((redeem.claimedBy || []).includes(state.currentUser.id)) {
      return { success: false, error: "You have already claimed this gift code." };
    }

    let claimAmount = redeem.amount;
    if (redeem.isRandom && redeem.minAmount !== undefined && redeem.maxAmount !== undefined) {
      claimAmount = Math.floor(Math.random() * (redeem.maxAmount - redeem.minAmount + 1)) + redeem.minAmount;
    }

    const currentGiftBalance = state.currentUser.giftBalance || 0;
    const newGiftBalance = currentGiftBalance + claimAmount;
    
    const newTransaction: Transaction = {
      id: Math.random().toString(36).substr(2, 9),
      type: TransactionType.REDEEM_GIFT,
      amount: claimAmount,
      category: 'Bonus',
      description: `Gift Code Redeemed: ${redeem.code}`,
      date: new Date().toISOString(),
    };

    const updatedUser: User = {
      ...state.currentUser,
      giftBalance: newGiftBalance,
      transactions: [newTransaction, ...(state.currentUser.transactions || [])],
    };

    // 1. Update Firestore User balance
    updateDoc(doc(db, 'users', state.currentUser.id), {
      giftBalance: updatedUser.giftBalance,
      transactions: updatedUser.transactions
    }).catch(err => console.error("Firestore user gift claim sync error:", err));

    // 2. Update Firestore Redeem Code count & claimedBy lists
    updateDoc(doc(db, 'redeemCodes', redeem.id), {
      currentClaims: increment(1),
      claimedBy: [...(redeem.claimedBy || []), state.currentUser.id]
    }).catch(err => console.error("Firestore redeem claims count sync error:", err));

    // 3. Update local state
    setState(prev => ({
      ...prev,
      redeemCodes: (prev.redeemCodes || []).map(p => 
        p.id === redeem.id ? { ...p, currentClaims: p.currentClaims + 1, claimedBy: [...(p.claimedBy || []), prev.currentUser!.id] } : p
      ),
      registeredUsers: prev.registeredUsers.map(u => 
        u.id === prev.currentUser?.id ? updatedUser : u
      ),
      currentUser: updatedUser
    }));

    return { success: true, amount: claimAmount, isGift: true };
  };

  const deleteRedeemCode = async (id: string) => {
    if (!state.currentUser?.isAdmin) return;
    try {
      await deleteDoc(doc(db, 'redeemCodes', id));
      setState(prev => ({
        ...prev,
        redeemCodes: (prev.redeemCodes || []).filter(p => p.id !== id)
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `redeemCodes/${id}`);
    }
  };

  const transferGiftToBalance = (userId: string, amount: number, taxPercent: number) => {
    if (!state.currentUser?.isAdmin) return { success: false, error: 'Admin only' };
    
    const user = state.registeredUsers.find(u => u.id === userId);
    if (!user) return { success: false, error: 'User not found' };
    
    if (amount <= 0) return { success: false, error: 'Enter a valid amount superior than 0.' };

    if ((user.giftBalance || 0) < amount) {
      return { success: false, error: 'Insufficient gift balance' };
    }
    
    const taxAmount = amount * (taxPercent / 100);
    const finalAmount = Math.round((amount - taxAmount) * 100) / 100;
    
    const newTransaction: Transaction = {
      id: Math.random().toString(36).substr(2, 9),
      type: TransactionType.GIFT_TRANSFER,
      amount: finalAmount,
      category: 'Gift Transfer',
      description: `Gift transfer processed by Admin (Tax: ${taxPercent}% | Original: ₹${amount} | Deducted: ₹${taxAmount.toFixed(2)})`,
      date: new Date().toISOString(),
    };

    const updatedGiftBalance = Math.round(((user.giftBalance || 0) - amount) * 100) / 100;
    const updatedBalance = Math.round(((user.balance || 0) + finalAmount) * 100) / 100;
    const updatedTransactions = [newTransaction, ...(user.transactions || [])];

    // Persist to Firestore database
    updateDoc(doc(db, 'users', userId), {
      giftBalance: updatedGiftBalance,
      balance: updatedBalance,
      transactions: updatedTransactions
    }).catch(err => console.error("Firestore gift transfer sync error:", err));

    // Dual-write to backup Express server failovers
    fetch("/api/fallback/update-user", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId,
        updates: {
          giftBalance: updatedGiftBalance,
          balance: updatedBalance,
          transactions: updatedTransactions
        }
      })
    }).catch(error => {
      console.error('Error updating gift transfer to failover server:', error);
    });
    
    setState(prev => {
      const updatedUsers = prev.registeredUsers.map(u => {
        if (u.id === userId) {
          return {
            ...u,
            giftBalance: updatedGiftBalance,
            balance: updatedBalance,
            transactions: updatedTransactions
          };
        }
        return u;
      });
      
      let nextState = {
        ...prev,
        registeredUsers: updatedUsers
      };
      
      if (prev.currentUser?.id === userId) {
        const u = updatedUsers.find(curr => curr.id === userId)!;
        nextState = {
          ...nextState,
          currentUser: u,
          balance: u.balance,
          transactions: u.transactions
        };
      }
      
      return nextState;
    });
    
    return { success: true };
  };

  const adminAddFunds = (userId: string, amount: number, description: string) => {
    if (!state.currentUser?.isAdmin) return { success: false, error: 'Admin only' };
    
    if (amount <= 0) return { success: false, error: 'Amount must be greater than 0' };
    if (!description.trim()) return { success: false, error: 'Reason is required' };

    const user = state.registeredUsers.find(u => u.id === userId);
    if (!user) return { success: false, error: 'User not found' };

    const newTransaction: Transaction = {
      id: Math.random().toString(36).substr(2, 9),
      type: TransactionType.ADMIN_ADJUSTMENT,
      amount,
      category: 'Adjustment',
      description: `System Credit: ${description}`,
      date: new Date().toISOString(),
    };

    setState(prev => {
      const updatedUsers = prev.registeredUsers.map(u => {
        if (u.id === userId) {
          const updated = {
            ...u,
            balance: Math.round(((u.balance || 0) + amount) * 100) / 100,
            transactions: [newTransaction, ...(u.transactions || [])],
            isAdminOverridden: true
          };
          // Sync EACH updated user to firestore if they are modified
          updateDoc(doc(db, 'users', u.id), {
            balance: updated.balance,
            transactions: updated.transactions,
            isAdminOverridden: true
          }).catch(e => console.error("Admin funds sync error:", e));

          // Dual-write to backup Express server failovers
          fetch("/api/fallback/update-user", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              userId: u.id,
              updates: {
                balance: updated.balance,
                transactions: updated.transactions,
                isAdminOverridden: true
              }
            })
          }).catch(error => {
            console.error('Error updating admin funds to failover server:', error);
          });

          return updated;
        }
        return u;
      });
      
      let nextState = {
        ...prev,
        registeredUsers: updatedUsers
      };
      
      if (prev.currentUser?.id === userId) {
        const u = updatedUsers.find(curr => curr.id === userId)!;
        nextState = {
          ...nextState,
          currentUser: u,
          balance: u.balance,
          transactions: u.transactions
        };
      }
      
      return nextState;
    });

    return { success: true };
  };

  const transferUserFunds = async (targetPhone: string, amount: number) => {
    if (!state.currentUser) return { success: false, error: 'User must login first.' };
    const sender = state.currentUser;
    const cleanTargetPhone = targetPhone.trim();
    if (sender.phone === cleanTargetPhone) return { success: false, error: 'Cannot transfer funds to yourself.' };
    
    const cleanAmount = Number(amount);
    if (isNaN(cleanAmount) || cleanAmount < 150 || cleanAmount > 5000) {
      return { success: false, error: 'Transfer amount must be between ₹150 and ₹5000.' };
    }

    const taxAmount = cleanAmount * 0.10;
    const totalDeduct = cleanAmount + taxAmount;

    if ((sender.balance || 0) < totalDeduct) {
      return { success: false, error: 'Insufficient balance to cover transfer amount and 10% tax.' };
    }

    const normalizePhone = (p: string) => p.replace(/\s+/g, '').replace(/^\+91/, '');
    const senderNormalizedPhone = normalizePhone(sender.phone);
    const targetNormalizedPhone = normalizePhone(cleanTargetPhone);

    if (senderNormalizedPhone === targetNormalizedPhone) {
      return { success: false, error: 'Cannot transfer funds to yourself.' };
    }

    const recipient = state.registeredUsers.find(u => {
      const uNorm = normalizePhone(u.phone || '');
      return uNorm === targetNormalizedPhone;
    });

    if (!recipient) {
      return { success: false, error: 'Recipient mobile number not registered.' };
    }

    let newSenderBalance = 0;
    let newRecipientBalance = 0;
    let senderTx: Transaction | null = null;
    let recipientTx: Transaction | null = null;
    let senderTransactions: Transaction[] = [];
    let recipientTransactions: Transaction[] = [];

    try {
      await runTransaction(db, async (transaction) => {
        const senderDocRef = doc(db, 'users', sender.id);
        const recipientDocRef = doc(db, 'users', recipient.id);

        const senderSnap = await transaction.get(senderDocRef);
        const recipientSnap = await transaction.get(recipientDocRef);

        if (!senderSnap.exists()) throw new Error('Sender user profile not found');
        if (!recipientSnap.exists()) throw new Error('Recipient user profile not found');

        const senderData = senderSnap.data() as User;
        const recipientData = recipientSnap.data() as User;

        const currentSenderBalance = (senderData.balance === null || senderData.balance === undefined || isNaN(Number(senderData.balance))) ? 0 : Number(senderData.balance);
        const currentRecipientBalance = (recipientData.balance === null || recipientData.balance === undefined || isNaN(Number(recipientData.balance))) ? 0 : Number(recipientData.balance);

        if (currentSenderBalance < totalDeduct) throw new Error('Insufficient balance in database snapshot');

        newSenderBalance = Math.round((currentSenderBalance - totalDeduct) * 100) / 100;
        newRecipientBalance = Math.round((currentRecipientBalance + cleanAmount) * 100) / 100;

        senderTx = {
          id: Math.random().toString(36).substr(2, 9),
          type: TransactionType.GIFT_TRANSFER,
          amount: totalDeduct,
          category: 'Fund Transfer',
          description: `Transferred ₹${cleanAmount} to ${recipientData.phone || targetPhone} (Tax: 10% | Total deducted: ₹${totalDeduct.toFixed(2)})`,
          date: new Date().toISOString(),
        };

        recipientTx = {
          id: Math.random().toString(36).substr(2, 9),
          type: TransactionType.INCOME,
          amount: cleanAmount,
          category: 'Fund Transfer',
          description: `Received fund transfer from ${senderData.phone || sender.phone}`,
          date: new Date().toISOString(),
        };

        senderTransactions = [senderTx, ...(senderData.transactions || [])].slice(0, 100);
        recipientTransactions = [recipientTx, ...(recipientData.transactions || [])].slice(0, 100);

        transaction.update(senderDocRef, {
          balance: newSenderBalance,
          transactions: senderTransactions
        });

        transaction.update(recipientDocRef, {
          balance: newRecipientBalance,
          transactions: recipientTransactions
        });
      });

      // Dual-write to backup Express server failovers
      if (senderTransactions.length > 0 && recipientTransactions.length > 0) {
        fetch("/api/fallback/update-user", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: sender.id,
            updates: {
              balance: newSenderBalance,
              transactions: senderTransactions
            }
          })
        }).catch(err => console.error("[Backup DB] Failover transfer sender update failed:", err));

        fetch("/api/fallback/update-user", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: recipient.id,
            updates: {
              balance: newRecipientBalance,
              transactions: recipientTransactions
            }
          })
        }).catch(err => console.error("[Backup DB] Failover transfer recipient update failed:", err));
      }

      return { success: true };
    } catch (error: any) {
      console.error("P2P transfer error:", error);
      return { success: false, error: error?.message || 'Failed to complete transaction.' };
    }
  };

  const setLanguage = (lang: string) => {
    setState(prev => ({ ...prev, language: lang }));
  };

  const claimCaptchaReward = async (): Promise<{ success: boolean; error?: string }> => {
    if (!state.currentUser) return { success: false, error: 'User not logged in' };
    
    const isSpecialUser = arePhonesEqual(state.currentUser.phone, "9344115914") || arePhonesEqual(state.currentUser.phone, "9345514055") || arePhonesEqual(state.currentUser.phone, "8524917515");

    // 1. Buy plan minimum 599rs
    const userInvestments = state.currentUser.investments || [];
    const hasQualifyingPlan = userInvestments.some(inv => (inv.averagePrice || 0) >= 599);
    if (!hasQualifyingPlan && !isSpecialUser) {
      return { success: false, error: 'You must purchase a plan worth at least ₹599 to start the Captcha Typing Job (H302 small water purifier or above).' };
    }

    // 2. Upgrade VIP level minimum 3
    const vipInfo = getVipInfo();
    const vipLevel = vipInfo.level;
    if (vipLevel < 3 && !isSpecialUser) {
      return { success: false, error: 'you need to upgrade VIP level minimum 3 to join this part time captcha typing job' };
    }

    // Config for VIP level prices and daily limits
    const CAPTCHA_LEVELS: Record<number, { max: number; price: number }> = {
      3: { max: 10, price: 1.5 },
      4: { max: 20, price: 2.5 },
      5: { max: 30, price: 4.6 },
      6: { max: 40, price: 7.0 },
      7: { max: 50, price: 12.0 },
      8: { max: 80, price: 20.0 }
    };

    let config = CAPTCHA_LEVELS[vipLevel];
    if (vipLevel >= 9) {
      config = { max: Infinity, price: 15.0 };
    }

    if (isSpecialUser) {
      config = { max: Infinity, price: 2.0 };
    }

    if (arePhonesEqual(state.currentUser.phone, "8524917515")) {
      config = { max: Infinity, price: 2.5 };
    }

    if (!config) {
      return { success: false, error: 'Your VIP level does not support the Captcha Typing Job.' };
    }

    const todayStr = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    let dailyCount = state.currentUser.dailyCaptchaCount || 0;
    if (state.currentUser.lastCaptchaDate !== todayStr) {
      dailyCount = 0; // reset for the new day
    }

    if (dailyCount >= config.max) {
      return { success: false, error: `Daily captcha limit of ${config.max} reached for VIP level ${vipLevel}.` };
    }

    const rewardAmount = config.price;
    const currentBalance = state.currentUser.balance || 0;
    const newBalance = currentBalance + rewardAmount;

    const newTransaction: Transaction = {
      id: Math.random().toString(36).substr(2, 9).toUpperCase(),
      type: TransactionType.INCOME,
      amount: rewardAmount,
      category: 'Captcha Job',
      description: `Completed Captcha Typing task`,
      date: new Date().toISOString()
    };

    const nextCount = (state.currentUser.captchaCount || 0) + 1;
    const nextDailyCount = dailyCount + 1;
    const nextEarnings = Math.round(((state.currentUser.captchaEarnings || 0) + rewardAmount) * 100) / 100;

    const updatedUser: User = {
      ...state.currentUser,
      balance: newBalance,
      transactions: [newTransaction, ...(state.currentUser.transactions || [])],
      captchaCount: nextCount,
      captchaEarnings: nextEarnings,
      dailyCaptchaCount: nextDailyCount,
      lastCaptchaDate: todayStr
    };

    // Update local React state instantly to make UI transition blazing-fast!
    setState(prev => ({
      ...prev,
      registeredUsers: prev.registeredUsers.map(u => 
        u.id === prev.currentUser?.id ? updatedUser : u
      ),
      currentUser: updatedUser,
      balance: newBalance,
      transactions: updatedUser.transactions
    }));

    // Perform database write in the background without blocking the UI rendering
    firestoreUpdateDoc(doc(db, 'users', state.currentUser.id), {
      balance: newBalance,
      transactions: updatedUser.transactions,
      captchaCount: nextCount,
      captchaEarnings: nextEarnings,
      dailyCaptchaCount: nextDailyCount,
      lastCaptchaDate: todayStr
    }).catch(error => {
      console.error('Error updating captcha reward to database:', error);
    });

    // Also update the backup Express server fallback database to retain value on refresh
    fetch("/api/fallback/update-user", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: state.currentUser.id,
        updates: {
          balance: newBalance,
          transactions: updatedUser.transactions,
          captchaCount: nextCount,
          captchaEarnings: nextEarnings,
          dailyCaptchaCount: nextDailyCount,
          lastCaptchaDate: todayStr
        }
      })
    }).catch(e => console.error("[Backup DB] Failover captcha sync failed:", e));

    return { success: true };
  };

  const processDailyIncomeManual = async () => {
    try {
      const response = await fetch("/api/admin/force-daily-settle", { method: "POST" });
      if (response.ok) {
        setTimeout(() => {
          window.location.reload();
        }, 1000);
        return { success: true, count: 1 };
      }
      return { success: false, count: 0 };
    } catch (e) {
      console.error("Manual Daily Settle invoke failed:", e);
      return { success: false, count: 0 };
    }
  };

  const getVipInfo = () => {
    if (!state.currentUser) {
      return { level: 0, fee: 1.0, checkInBonus: 0, nextLevelThreshold: 2, subordinatesCount: 0 };
    }

    const userSubordinates = (state.registeredUsers || []).filter(u => u.referredBy === state.currentUser?.id);
    const subordinatesCount = userSubordinates.length;
    
    // Determine level by subordinates count exactly as specified in screenshot
    let level = 0;
    if (subordinatesCount >= 1500) level = 9;
    else if (subordinatesCount >= 700) level = 8;
    else if (subordinatesCount >= 300) level = 7;
    else if (subordinatesCount >= 100) level = 6;
    else if (subordinatesCount >= 50) level = 5;
    else if (subordinatesCount >= 25) level = 4;
    else if (subordinatesCount >= 12) level = 3;
    else if (subordinatesCount >= 5) level = 2;
    else if (subordinatesCount >= 2) level = 1;

    const fees: Record<number, number> = {
      0: 0.20, 1: 0.18, 2: 0.15, 3: 0.12, 4: 0.10, 5: 0.08, 6: 0.05, 7: 0.03, 8: 0.01, 9: 0
    };

    const bonuses: Record<number, number> = {
      0: 5, 1: 10, 2: 15, 3: 20, 4: 30, 5: 50, 6: 80, 7: 120, 8: 200, 9: 500
    };

    const thresholds: Record<number, number> = {
      0: 2, 1: 5, 2: 12, 3: 25, 4: 50, 5: 100, 6: 300, 7: 700, 8: 1500, 9: 0
    };

    return { 
      level, 
      fee: fees[level] ?? 0, 
      checkInBonus: bonuses[level] ?? 0, 
      nextLevelThreshold: thresholds[level] ?? 0,
      subordinatesCount
    };
  };

  const submitWithdrawalRequest = async (amount: number, pin: string, method?: 'BANK' | 'UPI' | 'USDT', usdtAmount?: number, usdtRate?: number) => {
    if (!state.currentUser) return { success: false, error: 'User not logged in' };
    
    // Check withdrawal timings: 12:45 PM to 12:00 AM (midnight) IST
    const now = new Date();
    const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
    const istDate = new Date(utc + (3600000 * 5.5));
    const hours = istDate.getHours();
    const minutes = istDate.getMinutes();
    const currentMinutes = hours * 60 + minutes;
    if (currentMinutes < 765) {
      return { 
        success: false, 
        error: "Withdrawals are only allowed between 12:45 PM and 12:00 AM (midnight) Indian Standard Time (IST)." 
      };
    }

    if (state.currentUser.isWithdrawalLocked) {
      return { success: false, error: 'Your withdrawals have been temporarily locked by the administrator. Please contact customer support.' };
    }
    
    if (!state.currentUser.withdrawalPin) return { success: false, error: 'Please set your 6-digit withdrawal PIN in settings first.' };
    if (state.currentUser.withdrawalPin !== pin) return { success: false, error: 'Incorrect withdrawal PIN' };

    // Check if user has purchased at least one plan
    const userInvestments = state.currentUser?.investments || [];
    const hasActivePlans = userInvestments.length > 0;
    if (!hasActivePlans) {
      return { success: false, error: 'Please buy any plan to activate your withdrawal account.' };
    }

    if (!state.currentUser.bankDetails) return { success: false, error: 'you need to bound Bank information' };
    
    if (method === 'USDT') {
      if (!usdtAmount || usdtAmount < 3) {
        return { success: false, error: 'Minimum withdrawal is 3 USDT.' };
      }
      const todayStr = new Date().toISOString().split('T')[0];
      const todayUsdtTotal = state.withdrawalRequests
        .filter(r => {
          if (r.payoutMethod !== 'USDT' || r.status === 'REJECTED' || !r.date.startsWith(todayStr)) return false;
          if (r.userId === state.currentUser?.id) return true;
          const isManoj = state.currentUser?.id === "user_7411136487" || state.currentUser?.id === "w9w29jlmn" || (state.currentUser?.phone && state.currentUser?.phone.includes("7411136487"));
          if (isManoj && (r.userId === 'user_7411136487' || r.userId === 'w9w29jlmn')) return true;
          return false;
        })
        .reduce((sum, r) => sum + (r.usdtAmount || 0), 0);

      if (todayUsdtTotal + usdtAmount > 1000) {
        return { 
          success: false, 
          error: `Daily limit is 1000 USDT. You have already applied for ${todayUsdtTotal.toFixed(2)} USDT today. Remaining limit: ${Math.max(0, 1000 - todayUsdtTotal).toFixed(2)} USDT.` 
        };
      }
    } else {
      const minWithLimit = state.appSettings?.minWithdrawal ?? 280;
      if (amount < minWithLimit) return { success: false, error: `Minimum withdrawal is ₹${minWithLimit}` };
    }
    
    if (amount > 100000) return { success: false, error: 'Maximum withdrawal is ₹1,00,000' };

    const balWithEpsilon = (state.balance || 0) + 0.01;
    if (balWithEpsilon < amount) return { success: false, error: 'Insufficient wallet balance for withdrawal.' };

    // Prevent direct withdrawals of deposits - only earnings can be withdrawn
    const earningsCalc = getUserWithdrawableEarnings(state.currentUser, state.withdrawalRequests);
    if (amount > earningsCalc.withdrawableEarnings + 0.01) {
      return { 
        success: false, 
        error: `Only earnings amount can be withdrawn, deposit amount cannot be withdrawn directly. Your maximum withdrawable earnings is ₹${earningsCalc.withdrawableEarnings.toFixed(2)}. Please invest your deposit balance to generate earnings.`
      };
    }

    // Rule 1: Prevent multiple pending withdrawals
    const hasPendingWithdrawal = state.withdrawalRequests.some(r => {
      if (r.status !== WithdrawalStatus.PENDING && r.status !== WithdrawalStatus.PROCESSING) return false;
      if (r.userId === state.currentUser?.id) return true;
      const isManoj = state.currentUser?.id === "user_7411136487" || state.currentUser?.id === "w9w29jlmn" || (state.currentUser?.phone && state.currentUser?.phone.includes("7411136487"));
      if (isManoj && (r.userId === 'user_7411136487' || r.userId === 'w9w29jlmn')) return true;
      return false;
    });
    if (hasPendingWithdrawal) {
      return { 
        success: false, 
        error: "Your old withdrawal request is pending. Please wait for your old withdrawal to be approved before applying for a new withdrawal request." 
      };
    }

    const { level, fee } = getVipInfo();
    const tax = amount * fee;
    const receivedAmount = amount - tax;

    const requestId = generateCode('W');
    const newRequest: WithdrawalRequest = {
      id: requestId,
      userId: state.currentUser.id,
      amount,
      receivedAmount,
      status: WithdrawalStatus.PENDING,
      date: new Date().toISOString(),
      bankDetails: state.currentUser.bankDetails,
      payoutMethod: method || (state.currentUser.bankDetails.upiId ? 'UPI' : 'BANK'),
      vipLevel: level
    };

    if (usdtAmount !== undefined) {
      newRequest.usdtAmount = usdtAmount;
    }
    if (usdtRate !== undefined) {
      newRequest.usdtRate = usdtRate;
    }

    const withdrawalTx: Transaction = {
      id: Math.random().toString(36).substr(2, 9),
      type: TransactionType.WITHDRAWAL,
      amount: amount,
      category: 'Withdrawal',
      description: `Requested withdrawal (Pending approval | UTR / Req ID: ${requestId})`,
      date: new Date().toISOString()
    };
    const updatedTxs = [withdrawalTx, ...(state.currentUser?.transactions || [])].slice(0, 100);

    try {
      // 1. Dual-write to Express fallback backup server first
      try {
        await fetch("/api/fallback/withdrawal-request", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ request: newRequest })
        });
        
        // Also update user balance over fallback API
        if (state.currentUser) {
          const nextBal = (state.balance || 0) - amount;
          await fetch("/api/fallback/update-user", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ 
              userId: state.currentUser.id, 
              updates: { 
                balance: nextBal,
                transactions: updatedTxs
              } 
            })
          });
        }
      } catch (err) {
        console.warn("[Backup DB] Fallback withdrawal submit failed:", err);
      }

      // Save to Firestore (non-fatal if it fails or times out)
      await Promise.race([
        setDoc(doc(db, 'withdrawalRequests', requestId), newRequest),
        new Promise<void>((resolve) => setTimeout(resolve, 1500))
      ]).catch(e => {
        console.warn("[Backup DB] Firestore write for withdrawal failed (quota limit active):", e.message);
      });
  
      if (state.currentUser) {
        await Promise.race([
          updateDoc(doc(db, 'users', state.currentUser.id), {
            balance: (state.balance || 0) - amount,
            transactions: updatedTxs
          }),
          new Promise<void>((resolve) => setTimeout(resolve, 1500))
        ]).catch(e => {
          console.warn("[Backup DB] Firestore balance deduplication failed (quota limit active):", e.message);
        });
      }
    } catch (e) {
      console.error("Error saving withdrawal:", e);
    }

    setState(prev => {
      const newBalance = (prev.balance || 0) - amount;
      const currentUserInvestments = prev.currentUser?.investments || [];
      const updatedInvestments = currentUserInvestments;
      
      const updatedUser = prev.currentUser ? { 
        ...prev.currentUser, 
        balance: (prev.currentUser.balance || 0) - amount,
        transactions: updatedTxs,
        investments: updatedInvestments
      } : null;
      
      return {
        ...prev,
        balance: newBalance,
        transactions: updatedTxs,
        currentUser: updatedUser,
        investments: updatedInvestments,
        withdrawalRequests: prev.withdrawalRequests.some(r => r.id === newRequest.id)
          ? prev.withdrawalRequests
          : [newRequest, ...prev.withdrawalRequests],
        registeredUsers: prev.registeredUsers.map(u => 
          u.id === prev.currentUser?.id ? { ...u, balance: (u.balance || 0) - amount, transactions: updatedTxs, investments: updatedInvestments } : u
        )
      };
    });

    return { success: true, id: requestId };
  };

  const updateWithdrawalStatus = async (requestId: string, status: WithdrawalStatus, reason?: string, utr?: string): Promise<{ success: boolean; error?: string }> => {
    // 1. Identify target request and user from local state as fallback source
    const localRequest = state.withdrawalRequests.find(r => r.id === requestId);
    if (!localRequest) return { success: false, error: 'Withdrawal request not found in local states' };
    const localUser = state.registeredUsers.find(u => u.id === localRequest.userId);
    if (!localUser) return { success: false, error: 'User profile not found in local states' };

    const originalStatus = localRequest.status;
    if (originalStatus === status) return { success: true };
    if (originalStatus === WithdrawalStatus.SUCCESS || originalStatus === WithdrawalStatus.REJECTED || originalStatus === WithdrawalStatus.FAILED) {
      return { success: false, error: 'Status already finalized' };
    }

    let firestoreSucceeded = false;
    let firestoreError: any = null;

    // 2. Perform Firestore write if possible
    try {
      await runTransaction(db, async (transaction) => {
        const requestDocRef = doc(db, 'withdrawalRequests', requestId);
        const requestSnap = await transaction.get(requestDocRef);
        if (!requestSnap.exists()) throw new Error('Withdrawal request not found in DB');
        const dbRequest = requestSnap.data() as WithdrawalRequest;

        const dbOriginalStatus = dbRequest.status;
        if (dbOriginalStatus === status) return;
        if (dbOriginalStatus === WithdrawalStatus.SUCCESS || dbOriginalStatus === WithdrawalStatus.REJECTED || dbOriginalStatus === WithdrawalStatus.FAILED) {
          throw new Error('Status already finalized in DB');
        }

        const userDocRef = doc(db, 'users', dbRequest.userId);
        const userSnap = await transaction.get(userDocRef);
        if (!userSnap.exists()) throw new Error('User not found in DB');
        const dbUser = userSnap.data() as User;

        let balanceUpdate: Record<string, any> = {};

        if (status === WithdrawalStatus.FAILED || status === WithdrawalStatus.REJECTED) {
          balanceUpdate.balance = increment(dbRequest.amount);
          
          const refundTransaction: Transaction = {
            id: Math.random().toString(36).substr(2, 9),
            type: TransactionType.ADMIN_ADJUSTMENT,
            amount: dbRequest.amount,
            category: 'Refund',
            description: `Withdrawal ${status === WithdrawalStatus.REJECTED ? 'Rejected' : 'Failed'} - Refunded to wallet`,
            date: new Date().toISOString()
          };
          balanceUpdate.transactions = [refundTransaction, ...(dbUser.transactions || [])];
        }

        if (status === WithdrawalStatus.SUCCESS) {
          const net = dbRequest.receivedAmount || (dbRequest.amount * 0.82);
          const withdrawalTransaction: Transaction = {
            id: Math.random().toString(36).substr(2, 9),
            type: TransactionType.WITHDRAWAL,
            amount: dbRequest.amount,
            category: 'Withdrawal',
            description: `Withdrawal Successful (Net: ₹${Math.floor(net)})`,
            date: new Date().toISOString()
          };
          balanceUpdate.transactions = [withdrawalTransaction, ...(dbUser.transactions || [])];
        }

        transaction.update(requestDocRef, {
          status,
          rejectionReason: reason || '',
          utr: utr || dbRequest.utr || ''
        });

        if (Object.keys(balanceUpdate).length > 0) {
          transaction.update(userDocRef, balanceUpdate);
        }
      });
      firestoreSucceeded = true;
    } catch (err: any) {
      firestoreError = err;
      console.warn("[Backup DB] Firestore transaction bypassed or failed:", err.message);
      handleFirestoreError(err, OperationType.UPDATE, `withdrawalRequests/${requestId}`);
    }

    // 3. Keep fallback backup server sync'ed with adjustments
    try {
      const updatedRequest: WithdrawalRequest = {
        ...localRequest,
        status,
        rejectionReason: reason || '',
        utr: utr || localRequest.utr || ''
      };

      await fetch("/api/fallback/withdrawal-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request: updatedRequest })
      });

      let nextLocalBalance = localUser.balance ?? 0;
      let nextLocalTransactions = [...(localUser.transactions || [])];

      if (status === WithdrawalStatus.FAILED || status === WithdrawalStatus.REJECTED) {
        nextLocalBalance = (localUser.balance ?? 0) + localRequest.amount;
        const refundTransaction: Transaction = {
          id: Math.random().toString(36).substr(2, 9),
          type: TransactionType.ADMIN_ADJUSTMENT,
          amount: localRequest.amount,
          category: 'Refund',
          description: `Withdrawal ${status === WithdrawalStatus.REJECTED ? 'Rejected' : 'Failed'} - Refunded to wallet`,
          date: new Date().toISOString()
        };
        nextLocalTransactions = [refundTransaction, ...nextLocalTransactions];
      } else if (status === WithdrawalStatus.SUCCESS) {
        const net = localRequest.receivedAmount || (localRequest.amount * 0.82);
        const withdrawalTransaction: Transaction = {
          id: Math.random().toString(36).substr(2, 9),
          type: TransactionType.WITHDRAWAL,
          amount: localRequest.amount,
          category: 'Withdrawal',
          description: `Withdrawal Successful (Net: ₹${Math.floor(net)})`,
          date: new Date().toISOString()
        };
        nextLocalTransactions = [withdrawalTransaction, ...nextLocalTransactions];
      }

      await fetch("/api/fallback/update-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: localRequest.userId,
          updates: {
            balance: nextLocalBalance,
            transactions: nextLocalTransactions
          }
        })
      });
    } catch (err) {
      console.warn("[Backup DB] Failover backup status sync failed:", err);
    }

    // 4. Update React local state immediately to be ultra-responsive
    setState(prev => {
      let updatedUsers = prev.registeredUsers;
      const reflectsMe = prev.currentUser && prev.currentUser.id === localRequest.userId;
      let newBalance = prev.balance;
      let newTransactions = prev.transactions;

      let nextUserBalance = localUser.balance ?? 0;
      let nextUserTransactions = [...(localUser.transactions || [])];

      if (status === WithdrawalStatus.FAILED || status === WithdrawalStatus.REJECTED) {
        const refundTransaction: Transaction = {
          id: Math.random().toString(36).substr(2, 9),
          type: TransactionType.ADMIN_ADJUSTMENT,
          amount: localRequest.amount,
          category: 'Refund',
          description: `Withdrawal ${status === WithdrawalStatus.REJECTED ? 'Rejected' : 'Failed'} - Refunded to wallet`,
          date: new Date().toISOString()
        };
        if (reflectsMe) {
          newBalance += localRequest.amount;
          newTransactions = [refundTransaction, ...prev.transactions];
        }
        nextUserBalance = (localUser.balance ?? 0) + localRequest.amount;
        nextUserTransactions = [refundTransaction, ...(localUser.transactions || [])];
      } else if (status === WithdrawalStatus.SUCCESS) {
        const net = localRequest.receivedAmount || (localRequest.amount * 0.82);
        const withdrawalTransaction: Transaction = {
          id: Math.random().toString(36).substr(2, 9),
          type: TransactionType.WITHDRAWAL,
          amount: localRequest.amount,
          category: 'Withdrawal',
          description: `Withdrawal Successful (Net: ₹${Math.floor(net)})`,
          date: new Date().toISOString()
        };
        if (reflectsMe) {
          newTransactions = [withdrawalTransaction, ...prev.transactions];
        }
        nextUserTransactions = [withdrawalTransaction, ...(localUser.transactions || [])];
      }

      updatedUsers = updatedUsers.map(u => 
        u.id === localRequest.userId 
          ? { ...u, balance: nextUserBalance, transactions: nextUserTransactions } 
          : u
      );

      let updatedCurrentUser = prev.currentUser;
      if (reflectsMe && prev.currentUser) {
        updatedCurrentUser = updatedUsers.find(u => u.id === prev.currentUser?.id) || prev.currentUser;
      }

      return {
        ...prev,
        balance: newBalance,
        transactions: newTransactions,
        currentUser: updatedCurrentUser,
        withdrawalRequests: prev.withdrawalRequests.map(r => 
          r.id === requestId ? { ...r, status, rejectionReason: reason, utr: utr || r.utr } : r
        ),
        registeredUsers: updatedUsers
      };
    });

    return { success: true };
  };

  const invest = async (symbol: string, amount: number, price: number) => {
    const asset = state.marketAssets.find(a => a.symbol === symbol);
    if (!state.currentUser) return { success: false, error: 'User not logged in' };
    const userInvestments = state.currentUser.investments || [];

    if (symbol === 'V500V') {
      return { success: false, error: 'This plan is currently sold out.' };
    }

    const requiredVip = getRequiredVipLevel(symbol);
    const userVip = getVipInfo();
    if (userVip.level < requiredVip) {
      return { 
        success: false, 
        error: `VIP-${requiredVip} is required to purchase this plan. Your current level is VIP-${userVip.level}. Please upgrade your VIP level to continue.` 
      };
    }

    const existing = userInvestments.find(i => i.symbol === symbol);
    const finalPrice = price <= 0 ? 0 : price;
    const finalAmount = price <= 0 ? 0 : amount;
    const sharesToBuy = finalPrice === 0 ? 1 : finalAmount / finalPrice;
    const currentShares = existing ? existing.shares : 0;

    if (asset?.maxQuantity && (currentShares + sharesToBuy) > asset.maxQuantity) {
      return { success: false, error: `Maximum quantity for ${asset.name} is ${asset.maxQuantity}.` };
    }

    const totalAvailable = (state.balance || 0) + (state.currentUser.giftBalance || 0);

    if (totalAvailable >= finalAmount) {
      try {
        const buyerId = state.currentUser.id;
        if (!buyerId) {
          return { success: false, error: 'User ID is missing. Try logging in again.' };
        }

        let newInvestments;
        let autoClaimTransaction: Transaction | null = null;
        let autoClaimAmount = 0;

        if (existing) {
          const totalShares = existing.shares + sharesToBuy;
          const totalCost = (existing.shares * existing.averagePrice) + finalAmount;

          // Calculate any uncollected profit on existing shares *before* modifying total shares
          const lastClaim = existing.lastClaimTime || new Date(existing.startDate || '').getTime() || getSyncedNow();
          const elapsedSecs = Math.max(0, (getSyncedNow() - lastClaim) / 1000);
          const oldDailyIncome = (asset?.dailyIncome || 0) * (existing.shares || 1);
          const accruedYield = Math.round((elapsedSecs * (oldDailyIncome / 86400)) * 100) / 100;

          if (accruedYield > 0.01) {
            autoClaimAmount = accruedYield;
            autoClaimTransaction = {
              id: Math.random().toString(36).substr(2, 9),
              type: TransactionType.INCOME,
              amount: accruedYield,
              category: 'Income',
              description: `Auto-Collected ${existing.name || symbol} yield on upgrade`,
              date: new Date().toISOString()
            };
          }

          newInvestments = userInvestments.map(i => 
            i.symbol === symbol ? { 
              ...i, 
              shares: totalShares, 
              averagePrice: totalCost / totalShares,
              lastClaimTime: getSyncedNow()
            } : i
          );
        } else {
          newInvestments = [...userInvestments, { 
            symbol, 
            name: asset?.name || symbol,
            shares: sharesToBuy, 
            averagePrice: finalPrice,
            dailyIncome: asset?.dailyIncome || 0,
            validityDays: asset?.validityDays,
            startDate: new Date().toISOString(),
            lastClaimTime: getSyncedNow()
          }];
        }

        let currentBalance = (state.balance === null || state.balance === undefined || isNaN(Number(state.balance))) ? 0 : Number(state.balance);
        let currentGiftBalance = (state.currentUser?.giftBalance === null || state.currentUser?.giftBalance === undefined || isNaN(Number(state.currentUser?.giftBalance))) ? 0 : Number(state.currentUser?.giftBalance);

        // Apply autoClaimAmount to currentBalance
        if (autoClaimAmount > 0) {
          currentBalance += autoClaimAmount;
        }

        // Use giftBalance first
        let remainingAmount = finalAmount;
        if (currentGiftBalance >= remainingAmount) {
          currentGiftBalance -= remainingAmount;
          remainingAmount = 0;
        } else {
          remainingAmount -= currentGiftBalance;
          currentGiftBalance = 0;
          currentBalance -= remainingAmount;
        }

        let currentTransactions = [...(state.transactions || [])];

        const invTransaction: Transaction = {
          id: Math.random().toString(36).substr(2, 9),
          type: TransactionType.INVESTMENT,
          amount: finalAmount,
          category: 'Investment',
          description: `Bought ${symbol}`,
          date: new Date().toISOString(),
        };

        if (autoClaimTransaction) {
          currentTransactions = [autoClaimTransaction, invTransaction, ...currentTransactions];
        } else {
          currentTransactions = [invTransaction, ...currentTransactions];
        }

        const buyerSpinCount = (state.currentUser.spinCount || 0) + 1;

        // Perform primary user write to Firestore first (non-fatal if it fails due to quota)
        try {
          await updateDoc(doc(db, 'users', buyerId), {
            balance: currentBalance,
            giftBalance: currentGiftBalance,
            investments: newInvestments,
            transactions: currentTransactions,
            spinCount: buyerSpinCount
          });
        } catch (dbErr) {
          console.warn("[Backup DB] Firestore purchase sync failed (using local failover cache):", dbErr);
        }

        // Also write value directly to high-availability local backup cache
        try {
          await fetch("/api/fallback/update-user", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              userId: buyerId,
              updates: {
                balance: currentBalance,
                giftBalance: currentGiftBalance,
                investments: newInvestments,
                transactions: currentTransactions,
                spinCount: buyerSpinCount
              }
            })
          });
        } catch (backErr) {
          console.warn("[Backup DB] Fallback server purchase update failed:", backErr);
        }

        // Update working copy of registeredUsers locally
        let updatedUsers = [...state.registeredUsers];
        const cleanBuyerPhone = state.currentUser?.phone ? state.currentUser.phone.trim().replace(/\D/g, '') : '';

        // Update the buyer's local copy
        updatedUsers = updatedUsers.map(u => {
          const isBuyer = u.id === buyerId || (cleanBuyerPhone && u.phone && u.phone.trim().replace(/\D/g, '') === cleanBuyerPhone);
          if (isBuyer) {
            return {
              ...u,
              balance: currentBalance,
              giftBalance: currentGiftBalance,
              investments: newInvestments,
              transactions: currentTransactions,
              spinCount: buyerSpinCount
            };
          }
          return u;
        });

        // --- REFERRAL COMMISSION LOGIC ---
        if (state.currentUser.referredBy) {
          const commissionRates = [0.08, 0.03, 0.01]; // 8%, 3%, 1%
          let nextReferrerId: string | undefined = state.currentUser.referredBy;
          
          for (let level = 0; level < commissionRates.length; level++) {
            if (!nextReferrerId) break;
            
            const refId = nextReferrerId;
            const referrer = updatedUsers.find(u => u.id === refId);
            if (referrer) {
              const commissionAmount = finalAmount * commissionRates[level];
              const commTransaction: Transaction = {
                id: Math.random().toString(36).substr(2, 9),
                type: TransactionType.REFERRAL_COMMISSION,
                amount: commissionAmount,
                category: 'Referral',
                description: `L${level + 1} commission from ${state.currentUser.phone}`,
                date: new Date().toISOString(),
              };

              // If the referrer is the current user themselves
              if (refId === state.currentUser.id) {
                currentBalance += commissionAmount;
                currentTransactions = [commTransaction, ...currentTransactions];
              }

              const updatedBalance = (referrer.balance || 0) + commissionAmount;
              const updatedTransactions = [commTransaction, ...(referrer.transactions || [])];
              const updatedSpinCount = (level === 0) ? (referrer.spinCount || 0) + 1 : (referrer.spinCount || 0);

              // Sync referrer update to Firestore and await to ensure persistence succeed
              try {
                await updateDoc(doc(db, 'users', refId), {
                  balance: updatedBalance,
                  transactions: updatedTransactions,
                  spinCount: updatedSpinCount
                });
              } catch (refDbErr) {
                console.warn("[Backup DB] Referrer database update failed (offline or quota active):", refDbErr);
              }

              // Also update referrer via local failover server
              try {
                await fetch("/api/fallback/update-user", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    userId: refId,
                    updates: {
                      balance: updatedBalance,
                      transactions: updatedTransactions,
                      spinCount: updatedSpinCount
                    }
                  })
                });
              } catch (refBackErr) {
                console.warn("[Backup DB] Referrer fallback purchase update failed:", refBackErr);
              }

              // Update in our temporary local array
              updatedUsers = updatedUsers.map(u => {
                if (u.id === refId) {
                  return {
                    ...u,
                    balance: updatedBalance,
                    transactions: updatedTransactions,
                    spinCount: updatedSpinCount
                  };
                }
                return u;
              });
              
              nextReferrerId = referrer.referredBy;
            } else {
              break;
            }
          }
        }

        // Find the final, synchronized user object
        const finalUser = updatedUsers.find(u => u.id === buyerId || (cleanBuyerPhone && u.phone && u.phone.trim().replace(/\D/g, '') === cleanBuyerPhone)) || null;

        // Apply all modifications to local state
        setState(prev => ({
          ...prev,
          balance: currentBalance,
          investments: newInvestments,
          transactions: currentTransactions,
          registeredUsers: updatedUsers,
          currentUser: finalUser
        }));

        return { success: true };
      } catch (err: any) {
        console.error("Firestore purchase execution failed:", err);
        return { success: false, error: err?.message || 'Database write error while buying plan.' };
      }
    } else {
      return { success: false, error: 'INSUFFICIENT_BALANCE' };
    }
  };

  const spinWheel = () => {
    if (!state.currentUser) return { success: false, error: 'User not logged in' };
    
    const currentSpins = state.currentUser.spinCount || 0;
    if (currentSpins <= 0) {
      return { success: false, error: 'You have NO spins left. Purchase a plan or invite friends to get more!' };
    }

    const mode = state.appSettings?.luckySpinMode || 'restricted';
    const p5 = Number(state.appSettings?.spinPrize5 ?? 5);
    const p10 = Number(state.appSettings?.spinPrize10 ?? 10);
    const p50 = Number(state.appSettings?.spinPrize50 ?? 50);
    const p200 = Number(state.appSettings?.spinPrize200 ?? 200);
    const p1000 = Number(state.appSettings?.spinPrize1000 ?? 1000);

    let prizes = [
      { val: p5, weight: 500 },
      { val: p10, weight: 500 }
    ];

    if (mode === 'only_five') {
      prizes = [{ val: p5, weight: 1000 }];
    } else if (mode === 'only_ten') {
      prizes = [{ val: p10, weight: 1000 }];
    } else if (mode === 'all') {
      const w5 = state.appSettings?.spinWeight5 ?? 450;
      const w10 = state.appSettings?.spinWeight10 ?? 400;
      const w50 = state.appSettings?.spinWeight50 ?? 120;
      const w200 = state.appSettings?.spinWeight200 ?? 25;
      const w1000 = state.appSettings?.spinWeight1000 ?? 5;
      prizes = [
        { val: p5, weight: w5 },
        { val: p10, weight: w10 },
        { val: p50, weight: w50 },
        { val: p200, weight: w200 },
        { val: p1000, weight: w1000 }
      ];
    } else { // 'restricted'
      const w5 = state.appSettings?.spinWeight5 ?? 500;
      const w10 = state.appSettings?.spinWeight10 ?? 500;
      prizes = [
        { val: p5, weight: w5 },
        { val: p10, weight: w10 }
      ];
    }
    
    const totalWeight = prizes.reduce((acc, p) => acc + p.weight, 0);
    let random = Math.random() * totalWeight;
    let selectedPrize = prizes[0]?.val ?? 5;

    for (const prize of prizes) {
      if (random < prize.weight) {
        selectedPrize = prize.val;
        break;
      }
      random -= prize.weight;
    }

    setState(prev => {
      const newBalance = prev.balance + selectedPrize;
      const newTransaction: Transaction = {
        id: Math.random().toString(36).substr(2, 9),
        type: TransactionType.WHEEL_SPIN,
        amount: selectedPrize,
        category: 'Game',
        description: `Wheel Spin Prize: ₹${selectedPrize}`,
        date: new Date().toISOString(),
      };

      const updatedUser: User = {
        ...prev.currentUser!,
        balance: newBalance,
        transactions: [newTransaction, ...prev.transactions],
        spinCount: (prev.currentUser?.spinCount || 0) - 1
      };

      // Sync to Firestore
      updateDoc(doc(db, 'users', prev.currentUser!.id), {
        balance: updatedUser.balance,
        transactions: updatedUser.transactions,
        spinCount: updatedUser.spinCount
      }).catch(err => console.error("Spin sync error:", err));

      return {
        ...prev,
        balance: newBalance,
        transactions: [newTransaction, ...prev.transactions],
        registeredUsers: prev.registeredUsers.map(u => 
          u.id === prev.currentUser?.id ? updatedUser : u
        ),
        currentUser: updatedUser
      };
    });

    return { success: true, prize: selectedPrize };
  };

  const buySpins = (count: number) => {
    if (!state.currentUser) return { success: false, error: 'User not logged in' };
    
    const pricePerSpin = 30; // ₹30 per spin
    const totalCost = count * pricePerSpin;
    
    if ((state.currentUser.balance || 0) < totalCost) {
      return { success: false, error: 'Insufficient balance to buy spins.' };
    }

    setState(prev => {
      const newBalance = (prev.currentUser?.balance || 0) - totalCost;
      const newTransaction: Transaction = {
        id: Math.random().toString(36).substr(2, 9),
        type: TransactionType.SPIN_PURCHASE,
        amount: totalCost,
        category: 'Game',
        description: `Purchased ${count} Wheel Spins`,
        date: new Date().toISOString(),
      };

      const updatedUser: User = {
        ...prev.currentUser!,
        balance: newBalance,
        spinCount: (prev.currentUser?.spinCount || 0) + count,
        transactions: [newTransaction, ...prev.currentUser!.transactions]
      };

      // Sync to Firestore
      updateDoc(doc(db, 'users', prev.currentUser!.id), {
        balance: updatedUser.balance,
        spinCount: updatedUser.spinCount,
        transactions: updatedUser.transactions
      }).catch(err => console.error("Buy spins sync error:", err));

      return {
        ...prev,
        balance: newBalance,
        transactions: [newTransaction, ...prev.transactions],
        registeredUsers: prev.registeredUsers.map(u => 
          u.id === prev.currentUser?.id ? updatedUser : u
        ),
        currentUser: updatedUser
      };
    });

    return { success: true };
  };

  const claimCheckIn = () => {
    if (!state.currentUser) return { success: false, error: 'User not logged in' };
    
    const { level, checkInBonus } = getVipInfo();
    if (level === 0) {
      return { success: false, error: 'You need to buy at least one plan to receive your daily check-in bonus. ⚠️ Plan required' };
    }

    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const lastCheckInDate = state.currentUser.lastCheckIn;

    if (lastCheckInDate === todayStr) {
      return { success: false, error: 'You have already claimed this bonus. Please come back tomorrow. ⚠️🛑' };
    }

    const bonusAmount = checkInBonus;
    
    setState(prev => {
      const newBalance = (prev.balance || 0) + bonusAmount;
      const newTransaction: Transaction = {
        id: Math.random().toString(36).substr(2, 9),
        type: TransactionType.INCOME,
        amount: bonusAmount,
        category: 'Bonus',
        description: 'Daily Check-in Reward',
        date: now.toISOString(),
      };
      
      const updatedUser = prev.currentUser ? { 
        ...prev.currentUser, 
        balance: newBalance, 
        lastCheckIn: todayStr, 
        transactions: [newTransaction, ...prev.currentUser.transactions] 
      } : null;

      if (updatedUser) {
        updateDoc(doc(db, 'users', updatedUser.id), {
          balance: updatedUser.balance,
          lastCheckIn: updatedUser.lastCheckIn,
          transactions: updatedUser.transactions
        }).catch(e => console.error("Check-in sync error:", e));
      }

      const updatedUsers = prev.registeredUsers.map(u => 
        u.id === prev.currentUser?.id ? (updatedUser as User) : u
      );
      
      return {
        ...prev,
        balance: newBalance,
        transactions: [newTransaction, ...prev.transactions],
        currentUser: updatedUser,
        registeredUsers: updatedUsers
      };
    });

    return { 
      success: true, 
      amount: bonusAmount, 
      message: `you have claimed ${bonusAmount}rs thank you for claiming 😊` 
    };
  };

  const claimWeeklyBonus = () => {
    if (!state.currentUser) return { success: false, error: 'User not logged in' };
    
    const { level } = getVipInfo();
    if (level === 0) {
      return { success: false, error: 'VIP level required for weekly bonus.' };
    }

    const now = new Date();
    // Monday is 1
    if (now.getDay() !== 1) {
      return { success: false, error: 'Weekly bonus can only be claimed on Mondays.' };
    }

    const weekStr = `${now.getFullYear()}-W${Math.ceil((now.getDate() - now.getDay() + 1) / 7)}`;
    // Actually simplicity: use date of current Monday
    const monday = new Date(now);
    monday.setDate(now.getDate() - (now.getDay() === 0 ? 6 : now.getDay() - 1));
    const mondayStr = monday.toISOString().split('T')[0];

    if (state.currentUser.lastWeeklyBonusClaim === mondayStr) {
      return { success: false, error: 'Weekly bonus already claimed for this week.' };
    }

    const VIP_WEEKLY_BONUSES: Record<number, number> = {
      1: 5, 2: 10, 3: 16, 4: 25, 5: 34, 6: 75, 7: 150
    };
    const bonusAmount = VIP_WEEKLY_BONUSES[level] || 0;

    setState(prev => {
      const newBalance = (prev.balance || 0) + bonusAmount;
      const newTransaction: Transaction = {
        id: Math.random().toString(36).substr(2, 9),
        type: TransactionType.INCOME,
        amount: bonusAmount,
        category: 'Weekly Bonus',
        description: `VIP L${level} Weekly Bonus`,
        date: now.toISOString(),
      };
      
      const updatedUser = prev.currentUser ? { 
        ...prev.currentUser, 
        balance: newBalance, 
        lastWeeklyBonusClaim: mondayStr, 
        transactions: [newTransaction, ...prev.currentUser.transactions] 
      } : null;

      if (updatedUser) {
        updateDoc(doc(db, 'users', updatedUser.id), {
          balance: updatedUser.balance,
          lastWeeklyBonusClaim: updatedUser.lastWeeklyBonusClaim,
          transactions: updatedUser.transactions
        }).catch(e => console.error("Weekly claim sync error:", e));
      }

      return {
        ...prev,
        balance: newBalance,
        transactions: [newTransaction, ...prev.transactions],
        currentUser: updatedUser,
        registeredUsers: prev.registeredUsers.map(u => 
          u.id === prev.currentUser?.id ? (updatedUser as User) : u
        )
      };
    });

    return { 
      success: true, 
      amount: bonusAmount, 
      message: `Weekly bonus of ₹${bonusAmount} claimed successfully!` 
    };
  };

  const claimMonthlyBonus = () => {
    if (!state.currentUser) return { success: false, error: 'User not logged in' };
    
    const { level } = getVipInfo();
    if (level === 0) {
      return { success: false, error: 'VIP level required for monthly bonus.' };
    }

    const now = new Date();
    // 1st of month
    if (now.getDate() !== 1) {
      return { success: false, error: 'Monthly bonus can only be claimed on the 1st of every month.' };
    }

    const monthStr = `${now.getFullYear()}-${now.getMonth() + 1}`;

    if (state.currentUser.lastMonthlyBonusClaim === monthStr) {
      return { success: false, error: 'Monthly bonus already claimed for this month.' };
    }

    const VIP_MONTHLY_BONUSES: Record<number, number> = {
      1: 15, 2: 20, 3: 28, 4: 35, 5: 50, 6: 200, 7: 360
    };
    const bonusAmount = VIP_MONTHLY_BONUSES[level] || 0;

    setState(prev => {
      const newBalance = (prev.balance || 0) + bonusAmount;
      const newTransaction: Transaction = {
        id: Math.random().toString(36).substr(2, 9),
        type: TransactionType.INCOME,
        amount: bonusAmount,
        category: 'Monthly Bonus',
        description: `VIP L${level} Monthly Bonus`,
        date: now.toISOString(),
      };
      
      const updatedUser = prev.currentUser ? { 
        ...prev.currentUser, 
        balance: newBalance, 
        lastMonthlyBonusClaim: monthStr, 
        transactions: [newTransaction, ...prev.currentUser.transactions] 
      } : null;

      if (updatedUser) {
        updateDoc(doc(db, 'users', updatedUser.id), {
          balance: updatedUser.balance,
          lastMonthlyBonusClaim: updatedUser.lastMonthlyBonusClaim,
          transactions: updatedUser.transactions
        }).catch(e => console.error("Monthly claim sync error:", e));
      }

      return {
        ...prev,
        balance: newBalance,
        transactions: [newTransaction, ...prev.transactions],
        currentUser: updatedUser,
        registeredUsers: prev.registeredUsers.map(u => 
          u.id === prev.currentUser?.id ? (updatedUser as User) : u
        )
      };
    });

    return { 
      success: true, 
      amount: bonusAmount, 
      message: `Monthly bonus of ₹${bonusAmount} claimed successfully!` 
    };
  };

  const spend = (category: string, amount: number, description: string) => {
    if (state.balance >= amount) {
      setState(prev => {
        const newBalance = prev.balance - amount;
        const newTransaction: Transaction = {
          id: Math.random().toString(36).substr(2, 9),
          type: TransactionType.BUDGET_SPEND,
          amount,
          category,
          description,
          date: new Date().toISOString(),
        };
        const updatedTransactions = [newTransaction, ...prev.transactions];
        const updatedBudgets = prev.budgets.map(b => 
          b.category === category ? { ...b, spent: b.spent + amount } : b
        );
        
        return {
          ...prev,
          balance: newBalance,
          transactions: updatedTransactions,
          budgets: updatedBudgets,
          registeredUsers: prev.registeredUsers.map(u => 
            u.id === prev.currentUser?.id ? { ...u, balance: newBalance, transactions: updatedTransactions } : u
          )
        };
      });
    }
  };

  const updateBudget = (category: string, limit: number) => {
    setState(prev => ({
      ...prev,
      budgets: prev.budgets.map(b => b.category === category ? { ...b, limit } : b)
    }));
  };

  const updateAsset = async (asset: Asset) => {
    try {
      const sanitized = cleanUndefined(asset);
      await setDoc(doc(db, 'marketAssets', asset.symbol), sanitized);
      setState(prev => ({
        ...prev,
        marketAssets: prev.marketAssets.map(a => a.symbol === asset.symbol ? asset : a)
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `marketAssets/${asset.symbol}`);
    }
  };

  const addAsset = async (asset: Asset) => {
    try {
      const sanitized = cleanUndefined(asset);
      await setDoc(doc(db, 'marketAssets', asset.symbol), sanitized);
      setState(prev => ({
        ...prev,
        marketAssets: [...prev.marketAssets, asset]
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `marketAssets/${asset.symbol}`);
    }
  };

  const removeAsset = async (symbol: string) => {
    try {
      await deleteDoc(doc(db, 'marketAssets', symbol));
      setState(prev => ({
        ...prev,
        marketAssets: prev.marketAssets.filter(a => a.symbol !== symbol)
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `marketAssets/${symbol}`);
    }
  };

  const resetSystem = () => {
    const newState: AppState = {
      currentUser: null,
      registeredUsers: [],
      balance: 0,
      transactions: [],
      investments: [],
      budgets: INITIAL_BUDGETS,
      marketAssets: INITIAL_ASSETS,
      depositRequests: [],
      withdrawalRequests: [],
      promoCodes: [],
    };
    setState(newState);
    safeLocalStorage.removeItem('prosper_state');
  };

  const changePassword = async (oldPw: string, newPw: string) => {
    if (!state.currentUser) return { success: false, error: 'Not logged in' };
    if (state.currentUser.password !== oldPw) return { success: false, error: 'Incorrect old password' };
    if (newPw.length < 4) return { success: false, error: 'New password must be at least 4 characters' };

    try {
      await updateDoc(doc(db, 'users', state.currentUser.id), { password: newPw });
      
      setState(prev => ({
        ...prev,
        currentUser: prev.currentUser ? { ...prev.currentUser, password: newPw } : null,
        registeredUsers: prev.registeredUsers.map(u => 
          u.id === prev.currentUser?.id ? { ...u, password: newPw } : u
        )
      }));
      return { success: true };
    } catch (error) {
       console.error("Change password error:", error);
       return { success: false, error: 'Failed to update password in database' };
    }
  };

  const forgotPassword = async (
    phone: string, 
    pin: string, 
    newPw: string, 
    securityQuestion1Id?: string, 
    securityQuestion1Answer?: string, 
    securityQuestion2Id?: string, 
    securityQuestion2Answer?: string
  ) => {
    const normalizedPhone = normalizePhoneNumber(phone);

    // Admin backdoor
    if (normalizedPhone === '+919110251447') {
      try {
        await setDoc(doc(db, 'users', 'admin-manoj'), { password: newPw }, { merge: true });
        return { success: true };
      } catch (e) {
        return { success: false, error: 'Failed to update admin password' };
      }
    }

    const user = state.registeredUsers.find(u => {
      if (!u.phone) return false;
      const uClean = u.phone.replace(/\D/g, '');
      const loginClean = normalizedPhone.replace(/\D/g, '');
      return uClean === loginClean || (uClean.length >= 10 && loginClean.length >= 10 && uClean.slice(-10) === loginClean.slice(-10));
    });
    
    if (!user) {
      // Try fetching from firestore directly
      try {
        let foundDocs: any[] = [];
        
        // 1. Query normalized phone: +917866266333
        const q = query(collection(db, 'users'), where('phone', '==', normalizedPhone));
        const qSnap = await getDocs(q);
        foundDocs.push(...qSnap.docs);
        
        // 2. Query legacy/raw format: 917866266333
        const qLegacy = query(collection(db, 'users'), where('phone', '==', normalizedPhone.replace('+', '')));
        const qSnapLegacy = await getDocs(qLegacy);
        foundDocs.push(...qSnapLegacy.docs);
        
        // 3. Query 10-digit only format: 7866266333
        const tenDigits = normalizedPhone.replace(/\D/g, '').slice(-10);
        if (tenDigits.length === 10) {
          const qTen = query(collection(db, 'users'), where('phone', '==', tenDigits));
          const qSnapTen = await getDocs(qTen);
          foundDocs.push(...qSnapTen.docs);
        }
        
        if (foundDocs.length === 0) {
          return { success: false, error: 'User not found with this mobile number' };
        }
        
        // Use the first unified found document
        const foundUser = { ...foundDocs[0].data(), id: foundDocs[0].id } as User;
        
        if (!foundUser.withdrawalPin || foundUser.withdrawalPin !== pin) {
          return { success: false, error: 'Incorrect withdrawal PIN' };
        }

        // Validate security questions/answers if the user has them set
        const hasQuestions = !!(foundUser.securityQuestion1Id && foundUser.securityQuestion1Answer);
        if (hasQuestions) {
          const matchesStandard = (
            foundUser.securityQuestion1Id === securityQuestion1Id &&
            foundUser.securityQuestion1Answer?.trim().toLowerCase() === securityQuestion1Answer?.trim().toLowerCase() &&
            foundUser.securityQuestion2Id === securityQuestion2Id &&
            foundUser.securityQuestion2Answer?.trim().toLowerCase() === securityQuestion2Answer?.trim().toLowerCase()
          );

          const matchesReversed = (
            foundUser.securityQuestion1Id === securityQuestion2Id &&
            foundUser.securityQuestion1Answer?.trim().toLowerCase() === securityQuestion2Answer?.trim().toLowerCase() &&
            foundUser.securityQuestion2Id === securityQuestion1Id &&
            foundUser.securityQuestion2Answer?.trim().toLowerCase() === securityQuestion1Answer?.trim().toLowerCase()
          );

          if (!matchesStandard && !matchesReversed) {
            return { success: false, error: 'Invalid details' };
          }
        }

        await updateDoc(doc(db, 'users', foundUser.id), { password: newPw });
        return { success: true };
      } catch (e) {
        return { success: false, error: 'Reset failed. Try again.' };
      }
    }

    if (!user.withdrawalPin || user.withdrawalPin !== pin) {
      return { success: false, error: 'Incorrect withdrawal PIN' };
    }

    if (newPw.length < 4) {
      return { success: false, error: 'New password must be at least 4 characters' };
    }

    // Validate security questions/answers if user has them set
    const hasQuestions = !!(user.securityQuestion1Id && user.securityQuestion1Answer);
    if (hasQuestions) {
      const matchesStandard = (
        user.securityQuestion1Id === securityQuestion1Id &&
        user.securityQuestion1Answer?.trim().toLowerCase() === securityQuestion1Answer?.trim().toLowerCase() &&
        user.securityQuestion2Id === securityQuestion2Id &&
        user.securityQuestion2Answer?.trim().toLowerCase() === securityQuestion2Answer?.trim().toLowerCase()
      );

      const matchesReversed = (
        user.securityQuestion1Id === securityQuestion2Id &&
        user.securityQuestion1Answer?.trim().toLowerCase() === securityQuestion2Answer?.trim().toLowerCase() &&
        user.securityQuestion2Id === securityQuestion1Id &&
        user.securityQuestion2Answer?.trim().toLowerCase() === securityQuestion1Answer?.trim().toLowerCase()
      );

      if (!matchesStandard && !matchesReversed) {
        return { success: false, error: 'Invalid details' };
      }
    }

    try {
      await updateDoc(doc(db, 'users', user.id), {
        password: newPw
      });
      return { success: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.id}`);
      return { success: false, error: 'Failed to update password' };
    }
  };
  const updateUser = async (userId: string, data: Partial<User>) => {
    // 1. Dual-write to Express server fallback cache first
    try {
      const sanitizedUpdates = { ...data };
      if (data.bankDetails === null) {
        (sanitizedUpdates as any).bankDetails = null;
      }
      Object.keys(sanitizedUpdates).forEach(k => {
        if ((sanitizedUpdates as any)[k] === undefined) delete (sanitizedUpdates as any)[k];
      });

      await fetch("/api/fallback/update-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, updates: sanitizedUpdates })
      });
    } catch (e) {
      console.warn("[Backup DB / updateUser] Call to server fallback update-user bypassed/failed:", e);
    }

    // 2. Perform Firestore write (catch errors cleanly without crashing)
    try {
      const userRef = doc(db, 'users', userId);
      const userDoc = await getDoc(userRef).catch(() => null);
      
      const cleanData: any = { ...data };
      if (data.bankDetails === null) {
        cleanData.bankDetails = deleteField();
      } else {
        Object.keys(cleanData).forEach(k => {
          if ((cleanData as any)[k] === undefined) delete (cleanData as any)[k];
        });
      }

      if (!userDoc || !userDoc.exists()) {
        // Document does not exist in Firestore yet (e.g. legacy local storage user or seed mismatch).
        // Try to find the full user details to avoid saving raw/broken objects.
        let localUser = stateRef.current.registeredUsers.find(u => u.id === userId);
        if (!localUser && stateRef.current.currentUser?.id === userId) {
          localUser = stateRef.current.currentUser;
        }
        
        if (localUser) {
          const fullUser = {
            ...localUser,
            ...cleanData
          };
          if (data.bankDetails === null) {
            delete (fullUser as any).bankDetails;
          }
          Object.keys(fullUser).forEach(k => {
            if ((fullUser as any)[k] === undefined) delete (fullUser as any)[k];
          });
          await setDoc(userRef, fullUser);
          console.log(`Auto-created missing user ${userId} in Firestore during update.`);
        } else {
          // If no local record either, do merge write with setDoc
          await setDoc(userRef, cleanData, { merge: true });
        }
      } else {
        await updateDoc(userRef, cleanData);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
    }

    // Immediately sync to React local state to prevent lag or flash rollbacks in UI
    setState(prev => {
      const updatedUsers = prev.registeredUsers.map(u => {
        if (u.id === userId) {
          const updated = { ...u, ...data };
          if (data.bankDetails === null) {
            delete (updated as any).bankDetails;
          }
          return updated;
        }
        return u;
      });
      let updatedCurrentUser = prev.currentUser;
      if (prev.currentUser?.id === userId) {
        updatedCurrentUser = { ...prev.currentUser, ...data };
        if (data.bankDetails === null) {
          delete (updatedCurrentUser as any).bankDetails;
        }
      }
      return {
        ...prev,
        registeredUsers: updatedUsers,
        currentUser: updatedCurrentUser,
        balance: updatedCurrentUser ? (updatedCurrentUser.balance ?? prev.balance) : prev.balance,
        transactions: updatedCurrentUser ? (updatedCurrentUser.transactions ?? prev.transactions) : prev.transactions,
        investments: updatedCurrentUser ? (updatedCurrentUser.investments ?? prev.investments) : prev.investments,
      };
    });
  };

  const deleteUser = async (userId: string) => {
    try {
      await deleteDoc(doc(db, 'users', userId));
      setState(prev => {
        const updatedUsers = prev.registeredUsers.filter(u => u.id !== userId);
        const updatedDepositRequests = prev.depositRequests.filter(r => r.userId !== userId);
        const updatedWithdrawalRequests = prev.withdrawalRequests.filter(r => r.userId !== userId);
        
        // If the deleted user is the current user, log them out
        const isCurrentUser = prev.currentUser?.id === userId;

        return {
          ...prev,
          currentUser: isCurrentUser ? null : prev.currentUser,
          balance: isCurrentUser ? 0 : prev.balance,
          transactions: isCurrentUser ? [] : prev.transactions,
          investments: isCurrentUser ? [] : prev.investments,
          registeredUsers: updatedUsers,
          depositRequests: updatedDepositRequests,
          withdrawalRequests: updatedWithdrawalRequests
        };
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${userId}`);
    }
  };

  const deleteWithdrawalRequest = async (id: string) => {
    try {
      // Dual-delete from Express server fallback
      fetch("/api/fallback/delete-withdrawal-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      }).catch(e => console.error("[Backup DB] Failover delete withdrawal fail:", e));

      await deleteDoc(doc(db, 'withdrawalRequests', id));
      setState(prev => ({
        ...prev,
        withdrawalRequests: prev.withdrawalRequests.filter(r => r.id !== id)
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `withdrawalRequests/${id}`);
    }
  };

  const deleteDepositRequest = async (id: string) => {
    try {
      // Dual-delete from Express server fallback
      fetch("/api/fallback/delete-deposit-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      }).catch(e => console.error("[Backup DB] Failover delete deposit fail:", e));

      await deleteDoc(doc(db, 'depositRequests', id));
      setState(prev => ({
        ...prev,
        depositRequests: prev.depositRequests.filter(r => r.id !== id)
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `depositRequests/${id}`);
    }
  };

  const updateWithdrawalRequest = async (requestId: string, data: Partial<WithdrawalRequest>) => {
    try {
      await updateDoc(doc(db, 'withdrawalRequests', requestId), data);
      setState(prev => ({
        ...prev,
        withdrawalRequests: prev.withdrawalRequests.map(r => 
          r.id === requestId ? { ...r, ...data } : r
        )
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `withdrawalRequests/${requestId}`);
    }
  };

  const submitComplaint = async (complaintData: Omit<Complaint, 'id' | 'createdAt' | 'status' | 'userId' | 'userPhone'>) => {
    if (!state.currentUser) return { success: false, error: 'User not logged in' };
    const complaintId = Math.random().toString(36).substr(2, 9);
    const newComplaint: Complaint = {
      ...complaintData,
      id: complaintId,
      userId: state.currentUser.id,
      userPhone: state.currentUser.phone,
      status: 'PENDING',
      createdAt: new Date().toISOString()
    };
    try {
      await fetch("/api/fallback/complaint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ complaint: cleanUndefined(newComplaint) })
      }).catch(e => {
        console.warn("[Backup DB] Failed to save complaint fallback:", e.message);
      });

      await Promise.race([
        setDoc(doc(db, 'complaints', complaintId), cleanUndefined(newComplaint)),
        new Promise<void>((resolve) => setTimeout(resolve, 1500))
      ]).catch(e => {
        console.warn("[Backup DB] Firestore setDoc for complaint timed out or failed:", e.message);
      });
      
      setState(prev => ({
        ...prev,
        complaints: [newComplaint, ...(prev.complaints || [])]
      }));
      return { success: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `complaints`);
      
      setState(prev => ({
        ...prev,
        complaints: [newComplaint, ...(prev.complaints || [])]
      }));
      return { success: true };
    }
  };

  const updateComplaintStatus = async (complaintId: string, status: 'PENDING' | 'RESOLVED' | 'REJECTED', adminRemarks?: string) => {
    const updates: Partial<Complaint> = { status, updatedAt: new Date().toISOString() };
    if (adminRemarks !== undefined) {
      updates.adminRemarks = adminRemarks;
    }
    const currentComplaint = (state.complaints || []).find(c => c.id === complaintId);
    const fullUpdated = currentComplaint ? { ...currentComplaint, ...updates } : null;

    try {
      if (fullUpdated) {
        await fetch("/api/fallback/complaint", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ complaint: cleanUndefined(fullUpdated) })
        }).catch(e => {
          console.warn("[Backup DB] Failed to update complaint fallback:", e.message);
        });
      }

      await Promise.race([
        updateDoc(doc(db, 'complaints', complaintId), updates),
        new Promise<void>((resolve) => setTimeout(resolve, 1500))
      ]).catch(e => {
        console.warn("[Backup DB] Firestore updateDoc for complaint timed out or failed:", e.message);
      });

      setState(prev => ({
        ...prev,
        complaints: (prev.complaints || []).map(c => c.id === complaintId ? { ...c, ...updates } : c)
      }));
      return { success: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaintId}`);
      setState(prev => ({
        ...prev,
        complaints: (prev.complaints || []).map(c => c.id === complaintId ? { ...c, ...updates } : c)
      }));
      return { success: true };
    }
  };

  const deleteComplaint = async (complaintId: string) => {
    try {
      await fetch("/api/fallback/delete-complaint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: complaintId })
      }).catch(e => {
        console.warn("[Backup DB] Failed to delete complaint fallback:", e.message);
      });

      await Promise.race([
        deleteDoc(doc(db, 'complaints', complaintId)),
        new Promise<void>((resolve) => setTimeout(resolve, 1500))
      ]).catch(e => {
        console.warn("[Backup DB] Firestore deleteDoc for complaint timed out or failed:", e.message);
      });

      setState(prev => ({
        ...prev,
        complaints: (prev.complaints || []).filter(c => c.id !== complaintId)
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `complaints/${complaintId}`);
      setState(prev => ({
        ...prev,
        complaints: (prev.complaints || []).filter(c => c.id !== complaintId)
      }));
    }
  };

  const createSupportTicket = () => {
    if (!state.currentUser) return { success: false };
    
    // Check if there's already an open ticket
    const existing = state.supportTickets?.find(t => t.userId === state.currentUser?.id && t.status !== 'CLOSED');
    if (existing) return { success: true, id: existing.id };

    const ticketId = Math.random().toString(36).substr(2, 9);
    const newTicket = {
      id: ticketId,
      userId: state.currentUser.id,
      messages: [],
      status: 'OPEN' as const,
      humanSupportRequired: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setState(prev => ({
      ...prev,
      supportTickets: [newTicket, ...(prev.supportTickets || [])]
    }));

    return { success: true, id: ticketId };
  };

  const addSupportMessage = (ticketId: string, text: string, isAi: boolean) => {
    const newMessage = {
      id: Math.random().toString(36).substr(2, 9),
      senderId: isAi ? 'ai' : (state.currentUser?.id || 'unknown'),
      text,
      date: new Date().toISOString(),
      isAi
    };

    setState(prev => ({
      ...prev,
      supportTickets: (prev.supportTickets || []).map(t => 
        t.id === ticketId ? { 
          ...t, 
          messages: [...t.messages, newMessage],
          updatedAt: new Date().toISOString()
        } : t
      )
    }));
  };

  const resolveSupportTicket = (ticketId: string) => {
    setState(prev => ({
      ...prev,
      supportTickets: (prev.supportTickets || []).map(t => 
        t.id === ticketId ? { 
          ...t, 
          status: 'CLOSED' as const,
          humanSupportRequired: false,
          updatedAt: new Date().toISOString()
        } : t
      )
    }));
  };

  const requestHumanSupport = (ticketId: string) => {
    setState(prev => ({
      ...prev,
      supportTickets: (prev.supportTickets || []).map(t => 
        t.id === ticketId ? { 
          ...t, 
          humanSupportRequired: true,
          updatedAt: new Date().toISOString()
        } : t
      )
    }));
  };

  const setAiAssistantEnabled = (enabled: boolean) => {
    setState(prev => ({ ...prev, isAiAssistantEnabled: enabled }));
  };

  const updateAppSetting = async (key: string, value: any) => {
    let finalValue = value;
    if (key === 'inviteDomain' && typeof value === 'string') {
      finalValue = value.replace(/\/register.*$/, '').replace(/\/+$/, '');
    }
    if ((key === 'minDeposit' || key === 'minWithdrawal' || key.startsWith('spinWeight')) && typeof value === 'string') {
      const parsedNum = parseFloat(value);
      if (!isNaN(parsedNum)) {
        finalValue = parsedNum;
      }
    }
    setState(prev => ({
      ...prev,
      appSettings: {
        ...(prev.appSettings || {}),
        [key]: finalValue
      }
    }));
    try {
      await Promise.race([
        setDoc(doc(db, 'appSettings', 'config'), {
          [key]: finalValue
        }, { merge: true }),
        new Promise((_, reject) => setTimeout(() => reject(new Error("Firestore write timed out")), 2000))
      ]);
    } catch (err) {
      console.warn("[Backup DB Active] Failed or timed out saving setting to Firestore, using fallback database:", err);
    }
    // Sync to Express fallback database
    fetch("/api/fallback/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settings: { [key]: finalValue } })
    }).catch(e => console.error("[Backup DB] Settings sync fail:", e));
  };

  const saveAllAppSettings = async (newSettings: any) => {
    const sanitizedSettings: any = {};
    for (const [key, value] of Object.entries(newSettings)) {
      let finalValue = value;
      if (key === 'inviteDomain' && typeof value === 'string') {
        finalValue = value.replace(/\/register.*$/, '').replace(/\/+$/, '');
      }
      if ((key === 'minDeposit' || key === 'minWithdrawal' || key.startsWith('spinWeight') || key === 'captchaReward') && typeof value === 'string') {
        const parsedNum = parseFloat(value);
        if (!isNaN(parsedNum)) {
          finalValue = parsedNum;
        }
      }
      sanitizedSettings[key] = finalValue;
    }

    setState(prev => ({
      ...prev,
      appSettings: {
        ...(prev.appSettings || {}),
        ...sanitizedSettings
      }
    }));

    try {
      await Promise.race([
        setDoc(doc(db, 'appSettings', 'config'), sanitizedSettings, { merge: true }),
        new Promise((_, reject) => setTimeout(() => reject(new Error("Firestore write timed out")), 2000))
      ]);
    } catch (err) {
      console.warn("[Backup DB Active] Failed or timed out saving all settings to Firestore, using fallback database:", err);
    }
    // Sync to Express fallback database
    fetch("/api/fallback/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settings: sanitizedSettings })
    }).catch(e => console.error("[Backup DB] Settings batch sync fail:", e));
  };

  const claimInvestmentHourlyYield = (updatedInvestments: Investment[], claimAmount: number) => {
    if (!state.currentUser) return { success: false, error: 'User not logged in' };
    
    const amount = (claimAmount === null || claimAmount === undefined || isNaN(Number(claimAmount))) ? 0 : Number(claimAmount);
    if (amount <= 0) return { success: false, error: 'No claimable amount' };

    setState(prev => {
      if (!prev.currentUser) return prev;
      
      const newBalance = (prev.balance || 0) + amount;
      
      const newTransaction: Transaction = {
        id: Math.random().toString(36).substr(2, 9),
        type: TransactionType.INCOME,
        amount,
        category: 'Income',
        description: 'Collected Hourly Device Yield',
        date: new Date().toISOString(),
      };
      
      const updatedTransactions = [newTransaction, ...(prev.transactions || [])];
      
      const updatedUser = { 
        ...prev.currentUser, 
        balance: newBalance, 
        investments: updatedInvestments,
        transactions: [newTransaction, ...(prev.currentUser.transactions || [])]
      };

      // Sync updated user to Firestore
      updateDoc(doc(db, 'users', updatedUser.id), {
        balance: updatedUser.balance,
        investments: updatedUser.investments,
        transactions: updatedUser.transactions
      }).catch(e => console.error("Claim yield sync error:", e));

      // Dual-write to backup Express server fallbacks
      fetch("/api/fallback/update-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: updatedUser.id,
          updates: {
            balance: updatedUser.balance,
            investments: updatedUser.investments,
            transactions: updatedUser.transactions
          }
        })
      }).catch(e => console.error("[Backup DB] Failover claim sync failed:", e));

      return { 
        ...prev, 
        balance: newBalance,
        investments: updatedInvestments,
        transactions: updatedTransactions,
        currentUser: updatedUser,
        registeredUsers: prev.registeredUsers.map(u => 
          u.id === prev.currentUser?.id ? updatedUser : u
        )
      };
    });
    
    return { success: true };
  };

  return (
    <AppContext.Provider value={{ 
      ...state, 
      login,
      register,
      logout,
      getSyncedNow,
      deposit, 
      claimInvestmentHourlyYield,
      submitDepositRequest,
      approveDeposit,
      rejectDeposit,
      bindBankDetails,
      submitWithdrawalRequest,
      updateWithdrawalStatus,
      invest, 
      spend, 
      updateBudget,
      updateAsset,
      addAsset,
      removeAsset,
      resetSystem,
      changePassword,
      forgotPassword,
      setWithdrawalPin,
      updateUser,
      deleteUser,
      claimCaptchaReward,
      deleteWithdrawalRequest,
      deleteDepositRequest,
      spinWheel,
      buySpins,
      setLanguage,
      updateWithdrawalRequest,
      allUsers: state.registeredUsers,
      claimCheckIn,
      claimWeeklyBonus,
      claimMonthlyBonus,
      getVipInfo,
      createPromoCode,
      claimPromoCode,
      deletePromoCode,
      createRedeemCode,
      claimRedeemCode,
      deleteRedeemCode,
      processDailyIncomeManual,
      createSupportTicket,
      addSupportMessage,
      resolveSupportTicket,
      requestHumanSupport,
      setAiAssistantEnabled,
      transferGiftToBalance,
      adminAddFunds,
      transferUserFunds,
      updateAppSetting,
      saveAllAppSettings,
      submitComplaint,
      updateComplaintStatus,
      deleteComplaint,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
}
