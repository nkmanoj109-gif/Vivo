
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { AppState, Transaction, TransactionType, Investment, Budget, Asset, User, DepositRequest, DepositStatus, BankDetails, WithdrawalStatus, WithdrawalRequest, PromoCode, RedeemCode } from '../types';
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
  updateDoc, 
  addDoc,
  Timestamp,
  increment,
  runTransaction
} from 'firebase/firestore';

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

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: 'anonymous', // we are using custom auth
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

interface AppContextType extends AppState {
  login: (phone: string, password: string) => { success: boolean; error?: string };
  register: (phone: string, password: string, withdrawalPin: string, referralCode: string) => { success: boolean; error?: string };
  logout: () => void;
  deposit: (amount: number, description: string) => void;
  submitDepositRequest: (amount: number, utr: string, screenshotUrl: string) => void;
  approveDeposit: (requestId: string) => void;
  rejectDeposit: (requestId: string, reason?: string) => void;
  bindBankDetails: (details: BankDetails, pin: string) => { success: boolean; error?: string };
  submitWithdrawalRequest: (amount: number, pin: string, method?: 'BANK' | 'UPI', source?: 'BALANCE' | 'PLAN_EARNINGS', planSymbol?: string) => { success: boolean; error?: string };
  updateWithdrawalStatus: (requestId: string, status: WithdrawalStatus, reason?: string, utr?: string) => void;
  invest: (symbol: string, amount: number, price: number) => { success: boolean; error?: string };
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
  forgotPassword: (phone: string, pin: string, newPw: string) => { success: boolean; error?: string };
  setWithdrawalPin: (pin: string, confirmPin: string) => { success: boolean; error?: string };
  updateUser: (userId: string, data: Partial<User>) => void;
  deleteUser: (userId: string) => void;
  updateWithdrawalRequest: (requestId: string, data: Partial<WithdrawalRequest>) => void;
  spinWheel: () => { success: boolean; prize?: number; error?: string };
  buySpins: (count: number) => { success: boolean; error?: string };
  setLanguage: (lang: string) => void;
  createPromoCode: (code: string, amount: number, maxClaims: number, expiresAt: string, isRandom?: boolean, minAmount?: number, maxAmount?: number, minVipLevel?: number) => { success: boolean; error?: string };
  claimPromoCode: (code: string) => { success: boolean; error?: string; amount?: number; isGift?: boolean };
  deletePromoCode: (id: string) => void;
  createRedeemCode: (code: string, amount: number, maxClaims: number, expiresAt: string, isRandom?: boolean, minAmount?: number, maxAmount?: number, minVipLevel?: number) => { success: boolean; error?: string };
  claimRedeemCode: (code: string) => { success: boolean; error?: string; amount?: number; isGift?: boolean };
  deleteRedeemCode: (id: string) => void;
  processDailyIncomeManual: () => { success: boolean; count: number };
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
}

const INITIAL_ASSETS: Asset[] = [
  { 
    symbol: 'Y400P', 
    name: 'Vivo Y400 Pro 5G', 
    price: 660, 
    change24h: 0, 
    type: 'Low',
    dailyIncome: 10,
    maxQuantity: 2,
    validityDays: 100,
    imageUrl: 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?q=80&w=800&auto=format&fit=crop'
  },
  { 
    symbol: 'Y400', 
    name: 'Vivo Y400 5G', 
    price: 1050, 
    change24h: 0, 
    type: 'Low',
    dailyIncome: 20,
    maxQuantity: 3,
    validityDays: 200,
    imageUrl: 'https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?q=80&w=800&auto=format&fit=crop'
  },
  { 
    symbol: 'X300P', 
    name: 'Vivo X300 Pro', 
    price: 2350, 
    change24h: 0, 
    type: 'Medium',
    dailyIncome: 45,
    maxQuantity: 3,
    validityDays: 100,
    imageUrl: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?q=80&w=800&auto=format&fit=crop'
  },
  { 
    symbol: 'V70E', 
    name: 'Vivo V70 Elite', 
    price: 3800, 
    change24h: 0, 
    type: 'Medium',
    dailyIncome: 110,
    maxQuantity: 2,
    validityDays: 100,
    imageUrl: 'https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?q=80&w=800&auto=format&fit=crop'
  },
  { 
    symbol: 'T4R', 
    name: 'Vivo T4R', 
    price: 7000, 
    change24h: 0, 
    type: 'High',
    dailyIncome: 196,
    maxQuantity: 1,
    validityDays: 150,
    imageUrl: 'https://images.unsplash.com/photo-1546054454-aa26e2b734c7?q=80&w=800&auto=format&fit=crop'
  },
  { 
    symbol: 'V80P', 
    name: 'Vivo V80 Pro 5G', 
    price: 18000, 
    change24h: 0, 
    type: 'High',
    dailyIncome: 380,
    maxQuantity: 2,
    validityDays: 100,
    imageUrl: 'https://images.unsplash.com/photo-1574706186812-3b4181bd2934?q=80&w=800&auto=format&fit=crop'
  },
  { 
    symbol: 'X500P', 
    name: 'Vivo X500 Pro Max', 
    price: 25000, 
    change24h: 0, 
    type: 'High',
    dailyIncome: 600,
    maxQuantity: 1,
    validityDays: 100,
    imageUrl: 'https://images.unsplash.com/photo-1533228891725-217c9735d4fa?q=80&w=800&auto=format&fit=crop'
  }
];

const INITIAL_BUDGETS: Budget[] = [
  { category: 'Food & Dining', limit: 25000, spent: 0, icon: 'Utensils' },
  { category: 'Transport', limit: 12000, spent: 0, icon: 'Car' },
  { category: 'Entertainment', limit: 8000, spent: 0, icon: 'Clapperboard' },
  { category: 'Shopping', limit: 15000, spent: 0, icon: 'ShoppingBag' },
];

const AppContext = createContext<AppContextType | undefined>(undefined);

const ADMIN_PHONES = ['+919999999999', '+911234567890', '+919000000000', '+918000000000', '+917000000000', '+919110251447', '9110251447', '+919481412151', '+916361021721', '+918123456789'];

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => {
    const saved = localStorage.getItem('prosper_state');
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
      promoCodes: [],
      redeemCodes: [],
      language: 'English',
      supportTickets: [],
      isAiAssistantEnabled: true,
    };

    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        
        // Force sync marketAssets with INITIAL_ASSETS to ensure latest plan details
        const updatedMarketAssets = INITIAL_ASSETS.map(initial => {
          const existing = (parsed.marketAssets || []).find((a: Asset) => a.symbol === initial.symbol);
          return existing ? { ...existing, ...initial } : initial;
        });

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

        return {
          currentUser: parsed.currentUser || null,
          registeredUsers: currentRegisteredUsers,
          balance: typeof parsed.balance === 'number' ? parsed.balance : 0,
          transactions: Array.isArray(parsed.transactions) ? parsed.transactions : defaultState.transactions,
          investments: Array.isArray(parsed.investments) ? parsed.investments : defaultState.investments,
          budgets: Array.isArray(parsed.budgets) ? parsed.budgets : defaultState.budgets,
          marketAssets: updatedMarketAssets,
          depositRequests: Array.isArray(parsed.depositRequests) ? parsed.depositRequests : [],
          withdrawalRequests: Array.isArray(parsed.withdrawalRequests) ? parsed.withdrawalRequests : [],
          promoCodes: Array.isArray(parsed.promoCodes) ? parsed.promoCodes : [],
          redeemCodes: Array.isArray(parsed.redeemCodes) ? parsed.redeemCodes : [],
          language: parsed.language || 'English',
          supportTickets: Array.isArray(parsed.supportTickets) ? parsed.supportTickets : [],
          isAiAssistantEnabled: parsed.isAiAssistantEnabled !== undefined ? parsed.isAiAssistantEnabled : true,
        };
      } catch (e) {
        console.error("Failed to parse saved state:", e);
        return defaultState;
      }
    }
    return defaultState;
  });

  // Persist state to local storage when it changes
  useEffect(() => {
    localStorage.setItem('prosper_state', JSON.stringify(state));
  }, [state]);

  // Firebase Synchronization
  useEffect(() => {
    // Sync Users
    const unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      const users: User[] = [];
      snapshot.forEach((doc) => users.push({ ...doc.data(), id: doc.id } as User));
      
      setState(prev => {
        const updatedCurrentUser = prev.currentUser ? (users.find(u => u.id === prev.currentUser?.id) || prev.currentUser) : null;
        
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
      snapshot.forEach((doc) => requests.push(doc.data() as DepositRequest));
      setState(prev => ({ ...prev, depositRequests: requests }));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'depositRequests'));

    // Sync Withdrawal Requests
    const unsubWithdrawals = onSnapshot(collection(db, 'withdrawalRequests'), (snapshot) => {
      const requests: WithdrawalRequest[] = [];
      snapshot.forEach((doc) => requests.push(doc.data() as WithdrawalRequest));
      setState(prev => ({ ...prev, withdrawalRequests: requests }));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'withdrawalRequests'));

    // Sync Promo Codes
    const unsubPromos = onSnapshot(collection(db, 'promoCodes'), (snapshot) => {
      const promos: PromoCode[] = [];
      snapshot.forEach((doc) => promos.push(doc.data() as PromoCode));
      setState(prev => ({ ...prev, promoCodes: promos }));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'promoCodes'));

    return () => {
      unsubUsers();
      unsubDeposits();
      unsubWithdrawals();
      unsubPromos();
    };
  }, []);

  // Periodic Daily Income Processing - Midnight check for ALL users
  useEffect(() => {
    const interval = setInterval(() => {
      setState(prev => {
        if (!prev || !Array.isArray(prev.registeredUsers)) return prev;
        
        const now = new Date();
        const todayStr = now.toISOString().split('T')[0];
        let stateChanged = false;

        const updatedUsers = prev.registeredUsers.map(u => {
          if (!u || !Array.isArray(u.investments) || u.investments.length === 0) return u;

          let userTotalIncome = 0;
          const userIncomeTx: Transaction[] = [];
          
          const updatedInvestments = u.investments.map(inv => {
            const lastDate = inv.lastIncomeDate ? new Date(inv.lastIncomeDate) : null;
            const lastDateStr = lastDate ? lastDate.toISOString().split('T')[0] : '';
            const startDate = new Date(inv.startDate);
            const startDateStr = startDate.toISOString().split('T')[0];

            // Expiration Check
            if (inv.validityDays) {
              const diffTime = Math.abs(now.getTime() - startDate.getTime());
              const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
              if (diffDays > inv.validityDays) {
                return inv; // Logic could also remove it, but let's keep it for history
              }
            }

            // Don't credit income on the same day as purchase
            if (startDateStr === todayStr && !inv.lastIncomeDate) {
              return inv;
            }

            // If last income was not today
            if (lastDateStr !== todayStr) {
              stateChanged = true;
              userTotalIncome += inv.dailyIncome;
              
              // Generate the "Midnight" timestamp for this credit
              const midnightCredit = `${todayStr}T00:00:00.000Z`;
              const updatedCredits = [...(inv.incomeCredits || []), midnightCredit];
              
              userIncomeTx.push({
                id: Math.random().toString(36).substr(2, 9),
                type: TransactionType.INCOME,
                amount: inv.dailyIncome,
                category: 'Income',
                description: `${inv.name} yield`,
                date: midnightCredit // Record as midnight
              });

              return { 
                ...inv, 
                lastIncomeDate: midnightCredit,
                incomeCredits: updatedCredits.slice(-10)
              };
            }
            return inv;
          });

          if (userTotalIncome > 0) {
            const newBalance = (u.balance || 0) + userTotalIncome;
            return {
              ...u,
              balance: newBalance,
              transactions: [...userIncomeTx, ...(u.transactions || [])],
              investments: updatedInvestments
            };
          }
          return u;
        });

        if (stateChanged) {
          const nextState = {
            ...prev,
            registeredUsers: updatedUsers,
          };
          
          if (prev.currentUser) {
            const updatedProfile = updatedUsers.find(u => u.id === prev.currentUser?.id);
            if (updatedProfile) {
              nextState.currentUser = updatedProfile;
              nextState.balance = updatedProfile.balance;
              nextState.transactions = updatedProfile.transactions;
              nextState.investments = updatedProfile.investments;
            }
          }
          return nextState;
        }
        
        return prev;
      });
    }, 60000); // Check every 60 seconds

    // Fallback: Periodic background sync for long-running sessions
    const syncInterval = setInterval(() => {
      // Logic to ensure current user state matches most recent in registeredUsers
      setState(prev => {
        if (!prev.currentUser) return prev;
        const freshUser = prev.registeredUsers.find(u => u.id === prev.currentUser?.id);
        if (freshUser && JSON.stringify(freshUser) !== JSON.stringify(prev.currentUser)) {
          return {
            ...prev,
            currentUser: freshUser,
            balance: freshUser.balance,
            transactions: freshUser.transactions,
            investments: freshUser.investments
          };
        }
        return prev;
      });
    }, 30000);

    // One-time Background Migration: Push legacy local users to Firestore if they have a referral code
    // This fixed the "inactive referral code" issue for users who haven't logged in recently.
    setTimeout(async () => {
       const legacyUsers = state.registeredUsers.filter(u => u.id && u.phone && !u.id.startsWith('admin-'));
       for (const u of legacyUsers) {
          try {
            // Check if user exists in firestore
            const userDoc = await getDoc(doc(db, 'users', u.id));
            if (!userDoc.exists()) {
               await setDoc(doc(db, 'users', u.id), u);
            } else if (!userDoc.data()?.referralCode && u.referralCode) {
               await updateDoc(doc(db, 'users', u.id), { referralCode: u.referralCode });
            }
          } catch (e) {
             console.warn("Migration skip for user", u.phone);
          }
       }
    }, 5000);

    return () => {
      clearInterval(interval);
      clearInterval(syncInterval);
    };
  }, []);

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
    
    // First check local state for speed
    let user = state.registeredUsers.find(u => 
      (u.phone === normalizedPhone || u.phone.replace('+', '') === normalizedPhone.replace('+', '')) && 
      u.password === password
    );
    
    // If not found locally, try direct Firestore check (robustness for newly created users)
    if (!user) {
      try {
        const q = query(collection(db, 'users'), where('phone', '==', normalizedPhone));
        const querySnapshot = await getDocs(q);
        if (querySnapshot.empty) {
          // Try without the + as well (for legacy records)
          const qLegacy = query(collection(db, 'users'), where('phone', '==', normalizedPhone.replace('+', '')));
          const qSnapLegacy = await getDocs(qLegacy);
          
          if (!qSnapLegacy.empty) {
            for (const docSnap of qSnapLegacy.docs) {
              const foundUser = docSnap.data() as User;
              if (foundUser.password === password) {
                user = foundUser;
                break;
              }
            }
          }
        } else {
          // Check ALL users with this phone number (in case of previous duplicate registrations)
          for (const docSnap of querySnapshot.docs) {
            const foundUser = docSnap.data() as User;
            if (foundUser.password === password) {
              user = foundUser;
              break;
            }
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
      setState(prev => ({ 
        ...prev, 
        currentUser: user,
        balance: user.balance || 0,
        transactions: user.transactions || [],
        investments: user.investments || [],
      }));
      return { success: true };
    }
    return { success: false, error: 'Invalid phone number or password. Make sure you include +91 if required.' };
  };

  const register = async (phone: string, password: string, withdrawalPin: string, referralCode: string) => {
    const normalizedPhone = normalizePhoneNumber(phone);

    if (!/^\+?\d{10,15}$/.test(normalizedPhone)) {
      return { success: false, error: 'Please enter a valid phone number.' };
    }
    if (!withdrawalPin || withdrawalPin.length < 6) {
      return { success: false, error: 'Please set a 6-digit withdrawal password.' };
    }

    // FIREBASE CHECK: Ensure phone number is unique across all users
    try {
      // Check for normalized version
      const q1 = query(collection(db, 'users'), where('phone', '==', normalizedPhone));
      // Also check for the raw input digits (without +)
      const rawDigits = normalizedPhone.replace('+', '');
      const q2 = query(collection(db, 'users'), where('phone', '==', rawDigits));
      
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
    
    if (isSystemCode) {
      referredBy = 'system';
    } else {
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
              if (!localReferrer) {
                return { success: false, error: 'Invalid invitation code. Please check and try again.' };
              }
              referredBy = localReferrer.id;
            }
          }
        }
      } catch (error) {
        console.error("Error checking referral code:", error);
        // Direct local fallback on error
        const localReferrer = state.registeredUsers.find(u => (u.referralCode || '').toUpperCase() === normalizedRef);
        if (localReferrer) {
          referredBy = localReferrer.id;
        } else {
          return { success: false, error: 'Network error verifying code. Please try again.' };
        }
      }
    }

    // Generate unique referral code for the new user (Format: V + 5 digits)
    let newReferralCode = 'V' + Math.floor(10000 + Math.random() * 90000);
    // Verify uniqueness of the new code (simple check)
    const codeCheck = await getDocs(query(collection(db, 'users'), where('referralCode', '==', newReferralCode)));
    if (!codeCheck.empty) {
       newReferralCode = 'V' + Math.floor(10000 + Math.random() * 90000);
    }

    const userId = Math.random().toString(36).substr(2, 9);
    const newUser: User = {
      id: userId,
      phone: normalizedPhone,
      password,
      withdrawalPin,
      referralCode: newReferralCode,
      referredBy,
      balance: 0,
      transactions: [],
      investments: [],
      spinCount: 0,
      isAdmin: ADMIN_PHONES.includes(normalizedPhone) || ADMIN_PHONES.includes(normalizedPhone.replace('+', '')) || state.registeredUsers.length === 0,
    };

    try {
      await setDoc(doc(db, 'users', userId), newUser);
      setState(prev => ({
        ...prev,
        registeredUsers: [...prev.registeredUsers, newUser]
      }));
      return { success: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${userId}`);
      return { success: false, error: 'Registration failed. Please try again.' };
    }
  };

  const logout = () => {
    // Sync current user state back to registeredUsers before logout if needed
    // But since we sync on every action, it should be fine.
    if (state.currentUser) {
      sessionStorage.removeItem(`welcome_shown_${state.currentUser.id}`);
    }
    setState(prev => ({ ...prev, currentUser: null, balance: 0, transactions: [], investments: [] }));
  };

  // Migration & Health Check Effect
  useEffect(() => {
    if (state.currentUser && (!state.currentUser.referralCode || !state.currentUser.referralCode.startsWith('V') || state.currentUser.referralCode.length !== 6)) {
      const isActuallyAdmin = ADMIN_PHONES.includes(state.currentUser.phone) || ADMIN_PHONES.includes(state.currentUser.phone.replace('+', ''));
      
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
    const isActuallyAdmin = state.currentUser && (ADMIN_PHONES.includes(state.currentUser.phone) || ADMIN_PHONES.includes(state.currentUser.phone.replace('+', '')));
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

  const deposit = (amount: number, description: string) => {
    setState(prev => {
      const newBalance = prev.balance + amount;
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
        transactions: [newTransaction, ...prev.currentUser.transactions] 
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
      await setDoc(doc(db, 'depositRequests', requestId), newRequest);
      return { success: true, id: requestId };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `depositRequests/${requestId}`);
      return { success: false };
    }
  };

  const approveDeposit = async (requestId: string) => {
    try {
      await runTransaction(db, async (transaction) => {
        const requestSnap = await transaction.get(doc(db, 'depositRequests', requestId));
        if (!requestSnap.exists()) throw new Error('Request not found');
        const request = requestSnap.data() as DepositRequest;
        if (request.status !== DepositStatus.PENDING) throw new Error('Request not pending');

        const userSnap = await transaction.get(doc(db, 'users', request.userId));
        if (!userSnap.exists()) throw new Error('User not found');
        const user = userSnap.data() as User;

        const newTransaction: Transaction = {
          id: Math.random().toString(36).substr(2, 9),
          type: TransactionType.DEPOSIT,
          amount: request.amount,
          category: 'Deposit',
          description: `Approved deposit (UTR: ${request.utr})`,
          date: new Date().toISOString(),
        };

        transaction.update(doc(db, 'users', request.userId), {
          balance: increment(request.amount),
          transactions: [newTransaction, ...(user.transactions || [])]
        });

        transaction.update(doc(db, 'depositRequests', requestId), {
          status: DepositStatus.SUCCESS
        });
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `depositRequests/${requestId}`);
    }
  };

  const rejectDeposit = (requestId: string, reason?: string) => {
    setState(prev => ({
      ...prev,
      depositRequests: prev.depositRequests.map(r => 
        r.id === requestId ? { ...r, status: DepositStatus.REJECTED, rejectionReason: reason } : r
      ),
    }));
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
      
      return false;
    });

    if (isDuplicate) {
      return { success: false, error: 'This bank account or UPI ID is already registered with another user.' };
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

  const setWithdrawalPin = (pin: string, confirmPin: string) => {
    if (!state.currentUser) return { success: false, error: 'User not logged in' };
    if (!/^\d{6}$/.test(pin)) return { success: false, error: 'PIN must be 6 digits only' };
    if (pin !== confirmPin) return { success: false, error: 'Confirm PIN does not match' };

    const isReset = !!state.currentUser.withdrawalPin;
    const resetCount = state.currentUser.withdrawalPinResetCount || 0;

    if (isReset && resetCount >= 1) {
      return { success: false, error: 'Withdrawal password reset limit reached. Reset setting is locked.' };
    }

    setState(prev => {
      if (!prev.currentUser) return prev;
      const updatedUser = { 
        ...prev.currentUser, 
        withdrawalPin: pin, 
        withdrawalPinResetCount: isReset ? resetCount + 1 : 0 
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
  };

  const createPromoCode = (code: string, amount: number, maxClaims: number, expiresAt: string, isRandom?: boolean, minAmount?: number, maxAmount?: number, minVipLevel?: number) => {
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

    setState(prev => ({
      ...prev,
      promoCodes: [newPromo, ...prev.promoCodes]
    }));

    return { success: true };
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

      // Firestore Update
      updateDoc(doc(db, 'users', prev.currentUser!.id), {
        balance: updatedUser.balance,
        transactions: updatedUser.transactions,
        claimedPromoCodes: updatedUser.claimedPromoCodes
      }).catch(err => console.error("Firestore sync error:", err));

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

  const deletePromoCode = (id: string) => {
    if (!state.currentUser?.isAdmin) return;
    setState(prev => ({
      ...prev,
      promoCodes: prev.promoCodes.filter(p => p.id !== id)
    }));
  };

  const createRedeemCode = (code: string, amount: number, maxClaims: number, expiresAt: string, isRandom?: boolean, minAmount?: number, maxAmount?: number, minVipLevel?: number) => {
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

    setState(prev => ({
      ...prev,
      redeemCodes: [newRedeem, ...(prev.redeemCodes || [])]
    }));

    return { success: true };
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

    setState(prev => {
      const currentGiftBalance = prev.currentUser?.giftBalance || 0;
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
        ...prev.currentUser!,
        giftBalance: newGiftBalance,
        transactions: [newTransaction, ...(prev.currentUser?.transactions || [])],
      };

      // Firestore update
      updateDoc(doc(db, 'users', prev.currentUser!.id), {
        giftBalance: updatedUser.giftBalance,
        transactions: updatedUser.transactions
      }).catch(err => console.error("Firestore sync error:", err));

      return {
        ...prev,
        redeemCodes: (prev.redeemCodes || []).map(p => 
          p.id === redeem.id ? { ...p, currentClaims: p.currentClaims + 1, claimedBy: [...(p.claimedBy || []), prev.currentUser!.id] } : p
        ),
        registeredUsers: prev.registeredUsers.map(u => 
          u.id === prev.currentUser?.id ? updatedUser : u
        ),
        currentUser: updatedUser
      };
    });

    return { success: true, amount: claimAmount, isGift: true };
  };

  const deleteRedeemCode = (id: string) => {
    if (!state.currentUser?.isAdmin) return;
    setState(prev => ({
      ...prev,
      redeemCodes: (prev.redeemCodes || []).filter(p => p.id !== id)
    }));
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
    
    setState(prev => {
      const updatedUsers = prev.registeredUsers.map(u => {
        if (u.id === userId) {
          return {
            ...u,
            giftBalance: Math.round(((u.giftBalance || 0) - amount) * 100) / 100,
            balance: Math.round(((u.balance || 0) + finalAmount) * 100) / 100,
            transactions: [newTransaction, ...(u.transactions || [])]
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
            transactions: [newTransaction, ...(u.transactions || [])]
          };
          // Sync EACH updated user to firestore if they are modified
          updateDoc(doc(db, 'users', u.id), {
            balance: updated.balance,
            transactions: updated.transactions
          }).catch(e => console.error("Admin funds sync error:", e));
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

  const setLanguage = (lang: string) => {
    setState(prev => ({ ...prev, language: lang }));
  };

  const processDailyIncomeManual = () => {
    let creditCount = 0;
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    
    setState(prev => {
      if (!prev || !Array.isArray(prev.registeredUsers)) return prev;
      
      let stateChanged = false;
      const updatedUsers = prev.registeredUsers.map(u => {
        if (!u || !Array.isArray(u.investments) || u.investments.length === 0) return u;

        let userTotalIncome = 0;
        const userIncomeTx: Transaction[] = [];
        
        const updatedInvestments = u.investments.map(inv => {
          const lastDate = inv.lastIncomeDate ? new Date(inv.lastIncomeDate) : null;
          const lastDateStr = lastDate ? lastDate.toISOString().split('T')[0] : '';
          const startDate = new Date(inv.startDate);
          const startDateStr = startDate.toISOString().split('T')[0];

          // Expiration Check
          if (inv.validityDays) {
            const diffTime = Math.abs(now.getTime() - startDate.getTime());
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
            if (diffDays > inv.validityDays) {
              return inv;
            }
          }

          // Special logic for manual trigger: if they bought it before today and haven't received income today
          if (startDateStr === todayStr && !inv.lastIncomeDate) {
             // Still skipping day 0 even in manual unless instructed otherwise
             return inv;
          }

          if (lastDateStr !== todayStr) {
            stateChanged = true;
            creditCount++;
            userTotalIncome += inv.dailyIncome;
            
            const midnightCredit = `${todayStr}T00:00:00.000Z`;
            const updatedCredits = [...(inv.incomeCredits || []), midnightCredit];
            
            userIncomeTx.push({
              id: Math.random().toString(36).substr(2, 9),
              type: TransactionType.INCOME,
              amount: inv.dailyIncome,
              category: 'Income',
              description: `${inv.name} yield (Manual Realize)`,
              date: midnightCredit
            });

            return { 
              ...inv, 
              lastIncomeDate: midnightCredit,
              incomeCredits: updatedCredits.slice(-10)
            };
          }
          return inv;
        });

        if (userTotalIncome > 0) {
          return {
            ...u,
            balance: (u.balance || 0) + userTotalIncome,
            transactions: [...userIncomeTx, ...(u.transactions || [])],
            investments: updatedInvestments
          };
        }
        return u;
      });

      if (stateChanged) {
        // Collect updated users and sync them to Firestore
        updatedUsers.forEach(u => {
          const originalU = prev.registeredUsers.find(ou => ou.id === u.id);
          if (originalU && (u.balance !== originalU.balance || u.investments !== originalU.investments)) {
             updateDoc(doc(db, 'users', u.id), {
               balance: u.balance,
               transactions: u.transactions,
               investments: u.investments
             }).catch(e => console.error("Income sync error:", e));
          }
        });

        const nextState = {
          ...prev,
          registeredUsers: updatedUsers,
        };
        
        if (prev.currentUser) {
          const updatedProfile = updatedUsers.find(u => u.id === prev.currentUser?.id);
          if (updatedProfile) {
            nextState.currentUser = updatedProfile;
            nextState.balance = updatedProfile.balance;
            nextState.transactions = updatedProfile.transactions;
            nextState.investments = updatedProfile.investments;
          }
        }
        return nextState;
      }
      return prev;
    });
    
    return { success: true, count: creditCount };
  };

  const getVipInfo = () => {
    if (!state.currentUser) {
      return { level: 0, fee: 1.0, checkInBonus: 0, nextLevelThreshold: 660 };
    }

    const userInvestments = state.currentUser?.investments || [];
    const investments = userInvestments;
    const totalInvested = investments.reduce((acc, inv) => acc + (inv.shares * inv.averagePrice), 0);
    
    // Determine level by highest priced plan owned
    let levelByPlan = 0;
    const maxPrice = investments.length > 0 ? Math.max(...investments.map(i => i.averagePrice)) : 0;
    
    if (maxPrice >= 25000) levelByPlan = 7;
    else if (maxPrice >= 18000) levelByPlan = 6;
    else if (maxPrice >= 7000) levelByPlan = 5;
    else if (maxPrice >= 3800) levelByPlan = 4;
    else if (maxPrice >= 2350) levelByPlan = 3;
    else if (maxPrice >= 1050) levelByPlan = 2;
    else if (maxPrice >= 660) levelByPlan = 1;

    // Determine level by total investment for higher levels
    let levelByTotal = 0;
    if (totalInvested >= 100000) levelByTotal = 8;
    else if (totalInvested >= 25000) levelByTotal = 7;
    else if (totalInvested >= 18000) levelByTotal = 6;
    else if (totalInvested >= 7000) levelByTotal = 5;
    else if (totalInvested >= 3800) levelByTotal = 4;
    else if (totalInvested >= 2350) levelByTotal = 3;
    else if (totalInvested >= 1050) levelByTotal = 2;
    else if (totalInvested >= 660) levelByTotal = 1;

    const level = Math.max(levelByPlan, levelByTotal);
    
    const fees: Record<number, number> = {
      0: 0.18, 1: 0.18, 2: 0.15, 3: 0.12, 4: 0.10, 5: 0.05, 6: 0.05, 7: 0, 8: 0
    };

    const bonuses: Record<number, number> = {
      0: 0, 1: 1, 2: 2, 3: 3, 4: 5, 5: 7, 6: 10, 7: 15, 8: 20
    };

    const thresholds: Record<number, number> = {
      0: 660, 1: 1050, 2: 2350, 3: 3800, 4: 7000, 5: 18000, 6: 25000, 7: 100000, 8: 0
    };

    return { 
      level, 
      fee: fees[level] ?? 0, 
      checkInBonus: bonuses[level] ?? 0, 
      nextLevelThreshold: thresholds[level] ?? 0 
    };
  };

  const submitWithdrawalRequest = (amount: number, pin: string, method?: 'BANK' | 'UPI', source: 'BALANCE' | 'PLAN_EARNINGS' = 'BALANCE', planSymbol?: string) => {
    if (!state.currentUser) return { success: false, error: 'User not logged in' };
    
    if (!state.currentUser.withdrawalPin) return { success: false, error: 'Please set your 6-digit withdrawal PIN in settings first.' };
    if (state.currentUser.withdrawalPin !== pin) return { success: false, error: 'Incorrect withdrawal PIN' };

    // Check if user has purchased at least one plan
    const userInvestments = state.currentUser?.investments || [];
    const hasActivePlans = userInvestments.length > 0;
    if (!hasActivePlans) {
      return { success: false, error: 'Please buy any plan to activate your withdrawal account.' };
    }

    if (!state.currentUser.bankDetails) return { success: false, error: 'Please bind bank card first' };
    
    if (amount < 150) return { success: false, error: 'Minimum withdrawal is ₹150' };
    if (amount > 50000) return { success: false, error: 'Maximum withdrawal is ₹50,000' };
    
    if (source === 'PLAN_EARNINGS' && planSymbol) {
      const plan = userInvestments.find(i => i.symbol === planSymbol);
      if (!plan) return { success: false, error: 'Investment plan not found' };
      
      const totalEarned = (plan.incomeCredits?.length || 0) * plan.dailyIncome;
      const alreadyWithdrawn = plan.withdrawnEarnings || 0;
      const availableFromPlan = totalEarned - alreadyWithdrawn;
      
      if (amount > availableFromPlan) {
        return { success: false, error: `Insufficient earnings from ${plan.name}. Max available: ₹${availableFromPlan}` };
      }
    }

    const balWithEpsilon = (state.balance || 0) + 0.01;
    if (balWithEpsilon < amount) return { success: false, error: 'Insufficient wallet balance for withdrawal.' };

    // Rule 1: Prevent multiple pending withdrawals
    const hasPendingWithdrawal = state.withdrawalRequests.some(r => 
      r.userId === state.currentUser?.id && 
      (r.status === WithdrawalStatus.PENDING || r.status === WithdrawalStatus.PROCESSING)
    );
    if (hasPendingWithdrawal) {
      return { 
        success: false, 
        error: "Your old withdrawal request is pending. Please wait for your old withdrawal to be approved before applying for a new withdrawal request." 
      };
    }

    const { level, fee } = getVipInfo();
    // Special logic: Plan Earnings have a fixed 5% fee instead of VIP fee if they choose this separate path
    const effectiveFee = source === 'PLAN_EARNINGS' ? 0.05 : fee;
    const tax = amount * effectiveFee;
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
      vipLevel: level,
      source,
      planSymbol
    };

    setState(prev => {
      const newBalance = (prev.balance || 0) - amount;
      const currentUserInvestments = prev.currentUser?.investments || [];
      let updatedInvestments = currentUserInvestments;
      
      if (source === 'PLAN_EARNINGS' && planSymbol) {
        updatedInvestments = currentUserInvestments.map(i => 
          i.symbol === planSymbol ? { ...i, withdrawnEarnings: (i.withdrawnEarnings || 0) + amount } : i
        );
      }

      const updatedUser = prev.currentUser ? { 
        ...prev.currentUser, 
        balance: (prev.currentUser.balance || 0) - amount,
        investments: updatedInvestments
      } : null;
      
      return {
        ...prev,
        balance: newBalance,
        currentUser: updatedUser,
        investments: updatedInvestments,
        withdrawalRequests: [newRequest, ...prev.withdrawalRequests],
        registeredUsers: prev.registeredUsers.map(u => 
          u.id === prev.currentUser?.id ? { ...u, balance: (u.balance || 0) - amount, investments: updatedInvestments } : u
        )
      };
    });

    return { success: true, id: requestId };
  };

  const updateWithdrawalStatus = (requestId: string, status: WithdrawalStatus, reason?: string, utr?: string) => {
    setState(prev => {
      const request = prev.withdrawalRequests.find(r => r.id === requestId);
      if (!request) return prev;

      let newBalance = prev.balance;
      let updatedUsers = prev.registeredUsers;

      // If failed or rejected, refund the balance so they can check info and submit again
      if ((status === WithdrawalStatus.FAILED || status === WithdrawalStatus.REJECTED) && request.status !== WithdrawalStatus.FAILED && request.status !== WithdrawalStatus.REJECTED && request.status !== WithdrawalStatus.SUCCESS) {
        if (prev.currentUser?.id === request.userId) {
          newBalance += request.amount;
        }
        updatedUsers = updatedUsers.map(u => {
          if (u.id === request.userId) {
            let updatedInvestments = u.investments || [];
            if (request.source === 'PLAN_EARNINGS' && request.planSymbol) {
              updatedInvestments = updatedInvestments.map(inv => 
                inv.symbol === request.planSymbol ? { ...inv, withdrawnEarnings: Math.max(0, (inv.withdrawnEarnings || 0) - request.amount) } : inv
              );
            }
            return { ...u, balance: (u.balance || 0) + request.amount, investments: updatedInvestments };
          }
          return u;
        });
      }

      // If marked as Success, maybe add a transaction record (optional but good)
      let newTransactions = prev.transactions;
      if (status === WithdrawalStatus.SUCCESS && request.status !== WithdrawalStatus.SUCCESS) {
        const withdrawalTransaction: Transaction = {
          id: Math.random().toString(36).substr(2, 9),
          type: TransactionType.WITHDRAWAL,
          amount: request.amount,
          category: 'Withdrawal',
          description: `Withdrawal Successful (Net: ₹${request.receivedAmount})`,
          date: new Date().toISOString()
        };
        
        if (prev.currentUser?.id === request.userId) {
          newTransactions = [withdrawalTransaction, ...prev.transactions];
        }

        updatedUsers = updatedUsers.map(u => {
          if (u.id === request.userId) {
            return {
              ...u,
              transactions: [withdrawalTransaction, ...(u.transactions || [])]
            };
          }
          return u;
        });
      }

      // Update the current user object if this request belongs to them
      let updatedCurrentUser = prev.currentUser;
      let finalInvestments = prev.investments;
      if (prev.currentUser?.id === request.userId) {
        updatedCurrentUser = updatedUsers.find(u => u.id === request.userId) || prev.currentUser;
        finalInvestments = updatedCurrentUser?.investments || prev.investments;
      }

      return {
        ...prev,
        balance: newBalance,
        transactions: newTransactions,
        currentUser: updatedCurrentUser,
        investments: finalInvestments,
        withdrawalRequests: prev.withdrawalRequests.map(r => 
          r.id === requestId ? { ...r, status, rejectionReason: reason, utr: utr || r.utr } : r
        ),
        registeredUsers: updatedUsers
      };
    });
  };

  const invest = (symbol: string, amount: number, price: number) => {
    const asset = state.marketAssets.find(a => a.symbol === symbol);
    const userInvestments = state.currentUser?.investments || [];
    const existing = userInvestments.find(i => i.symbol === symbol);
    const sharesToBuy = amount / price;
    const currentShares = existing ? existing.shares : 0;

    if (asset?.maxQuantity && (currentShares + sharesToBuy) > asset.maxQuantity) {
      return { success: false, error: `Maximum quantity for ${asset.name} is ${asset.maxQuantity}.` };
    }

    const totalAvailable = (state.balance || 0) + (state.currentUser?.giftBalance || 0);

    if (totalAvailable >= amount) {
      setState(prev => {
        const buyerId = prev.currentUser?.id;
        const currentUserInvestments = prev.currentUser?.investments || [];
        let newInvestments;
        if (existing) {
          const totalShares = existing.shares + sharesToBuy;
          const totalCost = (existing.shares * existing.averagePrice) + amount;
          newInvestments = currentUserInvestments.map(i => 
            i.symbol === symbol ? { ...i, shares: totalShares, averagePrice: totalCost / totalShares } : i
          );
        } else {
          newInvestments = [...currentUserInvestments, { 
            symbol, 
            name: asset?.name || symbol,
            shares: sharesToBuy, 
            averagePrice: price,
            dailyIncome: asset?.dailyIncome || 0,
            validityDays: asset?.validityDays,
            startDate: new Date().toISOString()
          }];
        }

        let updatedUsers = [...prev.registeredUsers];
        let currentBalance = prev.balance;
        let currentGiftBalance = prev.currentUser?.giftBalance || 0;

        // Use giftBalance first
        let remainingAmount = amount;
        if (currentGiftBalance >= remainingAmount) {
          currentGiftBalance -= remainingAmount;
          remainingAmount = 0;
        } else {
          remainingAmount -= currentGiftBalance;
          currentGiftBalance = 0;
          currentBalance -= remainingAmount;
        }

        let currentTransactions = [...prev.transactions];

        const invTransaction: Transaction = {
          id: Math.random().toString(36).substr(2, 9),
          type: TransactionType.INVESTMENT,
          amount,
          category: 'Investment',
          description: `Bought ${symbol}`,
          date: new Date().toISOString(),
        };

        // Grant spins: 1 to buyer, 1 to direct referrer
        const referrerId = prev.currentUser?.referredBy;

        currentTransactions = [invTransaction, ...currentTransactions];

        // --- REFERRAL COMMISSION LOGIC ---
        if (prev.currentUser && prev.currentUser.referredBy) {
          const commissionRates = [0.08, 0.03, 0.01]; // 8%, 3%, 1%
          let nextReferrerId: string | undefined = prev.currentUser.referredBy;
          
          for (let level = 0; level < commissionRates.length; level++) {
            if (!nextReferrerId) break;
            
            const refId = nextReferrerId; // local copy for closure
            const referrer = updatedUsers.find(u => u.id === refId);
            if (referrer) {
              const commissionAmount = amount * commissionRates[level];
              const commTransaction: Transaction = {
                id: Math.random().toString(36).substr(2, 9),
                type: TransactionType.REFERRAL_COMMISSION,
                amount: commissionAmount,
                category: 'Referral',
                description: `L${level + 1} commission from ${prev.currentUser.phone}`,
                date: new Date().toISOString(),
              };

              // If the referrer is the current user (weird but possible in logic), update session balance
              if (refId === prev.currentUser.id) {
                currentBalance += commissionAmount;
                currentTransactions = [commTransaction, ...currentTransactions];
              }

              // Update the user's permanent record
              updatedUsers = updatedUsers.map(u => {
                if (u.id === refId) {
                  const isDirectReferrer = level === 0;
                  const updatedBalance = (u.balance || 0) + commissionAmount;
                  const updatedTransactions = [commTransaction, ...(u.transactions || [])];
                  const updatedSpinCount = isDirectReferrer ? (u.spinCount || 0) + 1 : (u.spinCount || 0);

                  // Fix: Sync referrer update to Firestore
                  updateDoc(doc(db, 'users', refId), {
                    balance: updatedBalance,
                    transactions: updatedTransactions,
                    spinCount: updatedSpinCount
                  }).catch(e => console.error("Referrer commission sync error:", e));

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

        // Update active user's record with new balance/investments/transactions AND 1 spin for investing
        updatedUsers = updatedUsers.map(u => {
          if (u.id === buyerId) {
            const updated = {
              ...u,
              balance: currentBalance,
              giftBalance: currentGiftBalance,
              investments: newInvestments,
              transactions: currentTransactions,
              spinCount: (u.spinCount || 0) + 1
            };
            
            // Sync current user to Firestore
            updateDoc(doc(db, 'users', buyerId), {
              balance: updated.balance,
              giftBalance: updated.giftBalance,
              investments: updated.investments,
              transactions: updated.transactions,
              spinCount: updated.spinCount
            }).catch(e => console.error("Invest sync error:", e));

            return updated;
          }
          return u;
        });

        const finalUser = updatedUsers.find(u => u.id === buyerId) || null;

        return {
          ...prev,
          balance: currentBalance,
          investments: newInvestments,
          transactions: currentTransactions,
          registeredUsers: updatedUsers,
          currentUser: finalUser
        };
      });
      return { success: true };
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

    // Prizes: 5, 10, 50, 200, 1000
    // Probability distribution (weights)
    const prizes = [
      { val: 5, weight: 450 },
      { val: 10, weight: 400 },
      { val: 50, weight: 120 },
      { val: 200, weight: 25 },
      { val: 1000, weight: 5 }
    ];
    
    const totalWeight = prizes.reduce((acc, p) => acc + p.weight, 0);
    let random = Math.random() * totalWeight;
    let selectedPrize = 5;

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

  const updateAsset = (asset: Asset) => {
    setState(prev => ({
      ...prev,
      marketAssets: prev.marketAssets.map(a => a.symbol === asset.symbol ? asset : a)
    }));
  };

  const addAsset = (asset: Asset) => {
    setState(prev => ({
      ...prev,
      marketAssets: [...prev.marketAssets, asset]
    }));
  };

  const removeAsset = (symbol: string) => {
    setState(prev => ({
      ...prev,
      marketAssets: prev.marketAssets.filter(a => a.symbol !== symbol)
    }));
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
    localStorage.removeItem('prosper_state');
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

  const forgotPassword = async (phone: string, pin: string, newPw: string) => {
    const normalizedPhone = normalizePhoneNumber(phone);

    const user = state.registeredUsers.find(u => 
      u.phone === normalizedPhone || u.phone.replace('+', '') === normalizedPhone.replace('+', '')
    );
    
    if (!user) {
      // Try fetching from firestore directly
      try {
        const q = query(collection(db, 'users'), where('phone', '==', normalizedPhone));
        const qSnap = await getDocs(q);
        if (qSnap.empty) {
          return { success: false, error: 'User not found with this mobile number' };
        }
        const foundUser = { ...qSnap.docs[0].data(), id: qSnap.docs[0].id } as User;
        
        if (!foundUser.withdrawalPin || foundUser.withdrawalPin !== pin) {
          return { success: false, error: 'Incorrect withdrawal PIN' };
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
    try {
      await updateDoc(doc(db, 'users', userId), data);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
    }
  };

  const deleteUser = (userId: string) => {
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
  };

  const updateWithdrawalRequest = (requestId: string, data: Partial<WithdrawalRequest>) => {
    setState(prev => ({
      ...prev,
      withdrawalRequests: prev.withdrawalRequests.map(r => 
        r.id === requestId ? { ...r, ...data } : r
      )
    }));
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

  return (
    <AppContext.Provider value={{ 
      ...state, 
      login,
      register,
      logout,
      deposit, 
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
