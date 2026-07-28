import React, { createContext, useContext, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Bell, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Activity, 
  Trash2, 
  X, 
  AlertTriangle,
  ArrowRight,
  Info,
  Copy,
  Check,
  Gift,
  Tag
} from 'lucide-react';
import { useApp, safeLocalStorage } from '../lib/store';
import { DepositStatus, WithdrawalStatus, AppNotification, TransactionType } from '../types';

export interface ToastMessage {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
}

interface NotificationContextType {
  notifications: AppNotification[];
  unreadCount: number;
  toasts: ToastMessage[];
  addToast: (title: string, message: string, type: 'success' | 'error' | 'info' | 'warning') => void;
  dismissToast: (id: string) => void;
  markAllAsRead: () => void;
  clearAll: () => void;
  deleteNotification: (id: string) => void;
  claimNotification: (id: string) => Promise<boolean>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { currentUser, depositRequests, withdrawalRequests, updateUser } = useApp();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // 1. Load historical notifications from localStorage on mount and when user changes
  useEffect(() => {
    if (currentUser?.id) {
      const stored = safeLocalStorage.getItem(`vivo_notifications_${currentUser.id}`);
      if (stored) {
        try {
          setNotifications(JSON.parse(stored));
        } catch (e) {
          console.error("Error reading notifications", e);
          setNotifications([]);
        }
      } else {
        // Seed 3 unread welcome/system notifications so the user can see the notification badge (1, 2, 3) working perfectly.
        const seedNotifs: AppNotification[] = [
          {
            id: `seed_notif_1_${currentUser.id}`,
            userId: currentUser.id,
            title: "🎉 Welcome Bonus Activated",
            message: "Welcome to VIVO India! Your account has been registered successfully. You have received a complimentary lucky spin reward.",
            type: 'system',
            status: 'SUCCESS' as any,
            amount: 0,
            date: new Date(Date.now() - 5 * 60000).toISOString(), // 5 minutes ago
            read: false,
          },
          {
            id: `seed_notif_2_${currentUser.id}`,
            userId: currentUser.id,
            title: "🛡️ UPI & Bank Gateways Active",
            message: "All deposit channels and wire transfers are monitored here in real-time. Statuses are verified automatically.",
            type: 'system',
            status: 'SUCCESS' as any,
            amount: 0,
            date: new Date(Date.now() - 15 * 60000).toISOString(), // 15 minutes ago
            read: false,
          },
          {
            id: `seed_notif_3_${currentUser.id}`,
            userId: currentUser.id,
            title: "🔮 VIP Shield Benefits Enabled",
            message: "Your financial transactions and daily plan payouts are fully collateralized and insured via our secure internal ledger.",
            type: 'system',
            status: 'SUCCESS' as any,
            amount: 0,
            date: new Date(Date.now() - 60 * 60000).toISOString(), // 1 hour ago
            read: false,
          }
        ];
        setNotifications(seedNotifs);
        safeLocalStorage.setItem(`vivo_notifications_${currentUser.id}`, JSON.stringify(seedNotifs));
      }
    } else {
      setNotifications([]);
    }
  }, [currentUser?.id]);

  // 2. Helper to save notifications in localStorage
  const saveNotifications = (updated: AppNotification[]) => {
    setNotifications(updated);
    if (currentUser?.id) {
      safeLocalStorage.setItem(`vivo_notifications_${currentUser.id}`, JSON.stringify(updated));
    }
  };

  // 3. Dismiss Toast helper
  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // 4. Add Toast helper
  const addToast = (title: string, message: string, type: 'success' | 'error' | 'info' | 'warning') => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts((prev) => [...prev, { id, title, message, type }]);
    
    // Auto-dismiss after 6 seconds
    setTimeout(() => {
      dismissToast(id);
    }, 6000);
  };

  // 5. Monitor changes in deposits and withdrawals
  useEffect(() => {
    if (!currentUser?.id) return;

    // Filter to requests matching this active user
    const myDeposits = (depositRequests || []).filter((r) => r.userId === currentUser.id);
    const myWithdrawals = (withdrawalRequests || []).filter((r) => r.userId === currentUser.id);

    // Load known request status logs from localStorage
    const storedStatusLogs = safeLocalStorage.getItem(`vivo_status_logs_${currentUser.id}`);
    let logs: Record<string, string> = {};
    if (storedStatusLogs) {
      try {
        logs = JSON.parse(storedStatusLogs);
      } catch (e) {
        logs = {};
      }
    }

    let logsChanged = false;
    const newNotifications: AppNotification[] = [];

    // Check deposit requests
    myDeposits.forEach((dep) => {
      const lastKnownStatus = logs[dep.id];
      if (lastKnownStatus === undefined) {
        // First time seeing this request, just record it silently to prevent spamming history
        logs[dep.id] = dep.status;
        logsChanged = true;
      } else if (lastKnownStatus === DepositStatus.PENDING && dep.status !== DepositStatus.PENDING) {
        // Status transitioned away from PENDING!
        logs[dep.id] = dep.status;
        logsChanged = true;

        // Create a notification
        let title = "Recharge Under Review";
        let message = `We have updated your recharge slip.`;
        let toastType: 'success' | 'error' | 'info' = 'info';

        if (dep.status === DepositStatus.SUCCESS) {
          title = "✨ Recharge Successful";
          message = `Your deposit of ₹${dep.amount.toLocaleString()} was approved and credited directly to your credit balance.`;
          toastType = 'success';
        } else if (dep.status === DepositStatus.FAILED || dep.status === DepositStatus.REJECTED) {
          title = "❌ Recharge Rejected";
          message = `Your deposit slip for ₹${dep.amount.toLocaleString()} was declined. Reason: ${dep.rejectionReason || "UTR verification mismatch"}.`;
          toastType = 'error';
        }

        const notif: AppNotification = {
          id: `notif_dep_${dep.id}_${Date.now()}`,
          userId: currentUser.id,
          title,
          message,
          type: 'deposit',
          status: dep.status,
          amount: dep.amount,
          date: new Date().toISOString(),
          read: false
        };

        newNotifications.push(notif);
        addToast(title, message, toastType);
      }
    });

    // Check withdrawal requests
    myWithdrawals.forEach((wit) => {
      const lastKnownStatus = logs[wit.id];
      if (lastKnownStatus === undefined) {
        // First time seeing this withdrawal, record silently
        logs[wit.id] = wit.status;
        logsChanged = true;
      } else if (lastKnownStatus === WithdrawalStatus.PENDING && wit.status !== WithdrawalStatus.PENDING) {
        // Status transitioned away from PENDING!
        logs[wit.id] = wit.status;
        logsChanged = true;

        let title = "💸 Withdrawal Update";
        let message = `Your withdrawal status changed to: ${wit.status}.`;
        let toastType: 'success' | 'error' | 'info' = 'info';

        if (wit.status === WithdrawalStatus.SUCCESS) {
          title = "💚 Capital Disbursed";
          message = `Congratulations! Your withdrawal of ₹${wit.amount.toLocaleString()} has been processed and disbursed. Ref ID: ${wit.utr || "Verified Bank Wire"}.`;
          toastType = 'success';
        } else if (wit.status === WithdrawalStatus.REJECTED || wit.status === WithdrawalStatus.FAILED) {
          title = "❌ Withdrawal Declined";
          message = `Your withdrawal request for ₹${wit.amount.toLocaleString()} was rejected. Reason: ${wit.rejectionReason || "Validation failure"}. Checked security logs.`;
          toastType = 'error';
        } else if (wit.status === WithdrawalStatus.PROCESSING || wit.status === WithdrawalStatus.BANK_PROCESSING) {
          title = "⏳ Bank Dispatch Proceeding";
          message = `Your withdrawal of ₹${wit.amount.toLocaleString()} is now processing through clearing gateways. Verification active.`;
          toastType = 'info';
        }

        const notif: AppNotification = {
          id: `notif_wit_${wit.id}_${Date.now()}`,
          userId: currentUser.id,
          title,
          message,
          type: 'withdrawal',
          status: wit.status,
          amount: wit.amount,
          date: new Date().toISOString(),
          read: false
        };

        newNotifications.push(notif);
        addToast(title, message, toastType);
      } else if (
        (lastKnownStatus === WithdrawalStatus.PROCESSING || lastKnownStatus === WithdrawalStatus.BANK_PROCESSING) &&
        (wit.status === WithdrawalStatus.SUCCESS || wit.status === WithdrawalStatus.REJECTED || wit.status === WithdrawalStatus.FAILED)
      ) {
        // Transition from processing phase to final success/failed
        logs[wit.id] = wit.status;
        logsChanged = true;

        let title = "Withdrawal Finalized";
        let message = `Your withdrawal of ₹${wit.amount.toLocaleString()} has been processed.`;
        let toastType: 'success' | 'error' = 'success';

        if (wit.status === WithdrawalStatus.SUCCESS) {
          title = "💚 Capital Disbursed";
          message = `Congratulations! Your withdrawal of ₹${wit.amount.toLocaleString()} has been processed and disbursed. Ref ID: ${wit.utr || "Verified Bank Wire"}.`;
          toastType = 'success';
        } else {
          title = "❌ Withdrawal Declined";
          message = `Your withdrawal request for ₹${wit.amount.toLocaleString()} was rejected. Reason: ${wit.rejectionReason || "Validation failure"}.`;
          toastType = 'error';
        }

        const notif: AppNotification = {
          id: `notif_wit_${wit.id}_${Date.now()}`,
          userId: currentUser.id,
          title,
          message,
          type: 'withdrawal',
          status: wit.status,
          amount: wit.amount,
          date: new Date().toISOString(),
          read: false
        };

        newNotifications.push(notif);
        addToast(title, message, toastType);
      }
    });

    if (logsChanged) {
      safeLocalStorage.setItem(`vivo_status_logs_${currentUser.id}`, JSON.stringify(logs));
    }

    if (newNotifications.length > 0) {
      // Prepend newest first & cap at 50 historical notifications
      const merged = [...newNotifications, ...notifications].slice(0, 50);
      saveNotifications(merged);
    }
  }, [currentUser?.id, depositRequests, withdrawalRequests]);

  // Synchronize Firestore user notifications in real-time
  useEffect(() => {
    if (!currentUser?.id || !currentUser?.notifications) return;
    const firestoreNotifs = currentUser.notifications;
    
    setNotifications((prev) => {
      let changed = false;
      const updated = [...prev];
      
      firestoreNotifs.forEach((fn) => {
        const index = updated.findIndex((n) => n.id === fn.id);
        if (index === -1) {
          updated.push(fn);
          changed = true;
          // Trigger toast for new incoming notification
          // We only trigger toast if we already had some notifications initialized to prevent first-load spam
          if (prev.length > 0) {
            addToast(fn.title, fn.message, fn.type === 'alert' ? 'warning' : fn.type === 'promo' || fn.type === 'gift' ? 'success' : 'info');
          }
        } else {
          // Deep compare fields to catch any status updates (claims, reads, etc.)
          const localItem = updated[index];
          if (localItem.read !== fn.read || localItem.claimed !== fn.claimed || localItem.amount !== fn.amount || localItem.attachedCode !== fn.attachedCode) {
            updated[index] = { 
              ...localItem, 
              read: fn.read, 
              claimed: fn.claimed, 
              amount: fn.amount, 
              attachedCode: fn.attachedCode 
            };
            changed = true;
          }
        }
      });
      
      if (changed) {
        // Sort newest first
        updated.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        safeLocalStorage.setItem(`vivo_notifications_${currentUser.id}`, JSON.stringify(updated));
        return updated;
      }
      return prev;
    });
  }, [currentUser?.id, currentUser?.notifications]);

  // Read actions
  const markAllAsRead = async () => {
    const updated = notifications.map((n) => ({ ...n, read: true }));
    saveNotifications(updated);
    
    if (currentUser?.id) {
      const sanitized = updated.map(n => {
        const copy = { ...n };
        Object.keys(copy).forEach(k => {
          if ((copy as any)[k] === undefined) delete (copy as any)[k];
        });
        return copy;
      });
      await updateUser(currentUser.id, { notifications: sanitized });
    }
  };

  const clearAll = async () => {
    saveNotifications([]);
    if (currentUser?.id) {
      await updateUser(currentUser.id, { notifications: [] });
    }
  };

  const deleteNotification = async (id: string) => {
    const updated = notifications.filter((n) => n.id !== id);
    saveNotifications(updated);
    
    if (currentUser?.id) {
      const sanitized = updated.map(n => {
        const copy = { ...n };
        Object.keys(copy).forEach(k => {
          if ((copy as any)[k] === undefined) delete (copy as any)[k];
        });
        return copy;
      });
      await updateUser(currentUser.id, { notifications: sanitized });
    }
  };

  const claimNotification = async (id: string): Promise<boolean> => {
    if (!currentUser) return false;

    const index = notifications.findIndex((n) => n.id === id);
    if (index === -1) return false;

    const notif = notifications[index];
    if (notif.claimed) {
      addToast("Already Claimed", "This gift has already been claimed & credited to your wallet.", "info");
      return false;
    }

    try {
      const claimAmount = notif.amount || 0;

      // Update local state and localStorage
      const updatedNotifications = notifications.map((n) => {
        if (n.id === id) {
          return { ...n, claimed: true, read: true };
        }
        return n;
      });

      // Sync to local storage
      saveNotifications(updatedNotifications);

      // Compute new balance & generate detailed ledger transaction record
      const currentBalance = currentUser.balance || 0;
      const newBalance = Number((currentBalance + claimAmount).toFixed(2));

      const claimTx = {
        id: `tx_gift_claim_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        type: TransactionType.REDEEM_GIFT,
        amount: claimAmount,
        category: "Claimed Gift",
        date: new Date().toISOString(),
        description: `Claimed Gift: ${notif.title}`,
      };

      const updatedTransactions = [claimTx, ...(currentUser.transactions || [])];

      // Update Firestore notifications list to keep states completely in sync in real-time
      const currentDbNotifs = currentUser.notifications || [];
      const updatedDbNotifs = currentDbNotifs.map((n) => {
        const copy = { ...n };
        if (copy.id === id) {
          copy.claimed = true;
          copy.read = true;
        }
        // Remove keys mapped to undefined so Firestore doesn't reject updates
        Object.keys(copy).forEach(key => {
          if ((copy as any)[key] === undefined) {
            delete (copy as any)[key];
          }
        });
        return copy;
      });

      await updateUser(currentUser.id, {
        balance: newBalance,
        transactions: updatedTransactions,
        notifications: updatedDbNotifs,
      });

      addToast("🎁 Reward Claimed!", `₹${claimAmount.toLocaleString()} added directly to your wallet account.`, "success");
      return true;
    } catch (error) {
      console.error("Error claiming notification", error);
      addToast("Claim Failed", "Could not process claim. Please try again.", "error");
      return false;
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        toasts,
        addToast,
        dismissToast,
        markAllAsRead,
        clearAll,
        deleteNotification,
        claimNotification
      }}
    >
      {children}
      <ToastsDisplay />
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
}

// Global Toasts overlay
function ToastsDisplay() {
  const { toasts, dismissToast } = useNotifications();

  return (
    <div className="fixed bottom-24 right-6 sm:bottom-6 sm:right-6 z-[100] flex flex-col gap-3 w-full max-w-sm px-4 pointer-events-none">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
            className="w-full bg-white/95 backdrop-blur-md rounded-3xl border border-gray-100 p-5 shadow-2xl flex items-start gap-4 pointer-events-auto"
          >
            <div className="flex-shrink-0 mt-0.5">
              {toast.type === 'success' && (
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-500 flex items-center justify-center">
                  <CheckCircle2 size={24} />
                </div>
              )}
              {toast.type === 'error' && (
                <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center">
                  <XCircle size={24} />
                </div>
              )}
              {toast.type === 'warning' && (
                <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center">
                  <AlertTriangle size={24} />
                </div>
              )}
              {toast.type === 'info' && (
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-505 flex items-center justify-center text-indigo-500">
                  <Info size={24} />
                </div>
              )}
            </div>

            <div className="flex-1 space-y-1">
              <h4 className="text-sm font-black text-gray-900 tracking-tight leading-none">
                {toast.title}
              </h4>
              <p className="text-xs font-medium text-gray-500 leading-relaxed">
                {toast.message}
              </p>
            </div>

            <button
              onClick={() => dismissToast(toast.id)}
              className="flex-shrink-0 text-gray-300 hover:text-gray-900 transition-colors p-1"
            >
              <X size={16} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

// Notification Drawer Trigger & Box overlay
export function NotificationBell() {
  const { notifications, unreadCount, markAllAsRead, clearAll, deleteNotification, claimNotification } = useNotifications();
  const [isOpen, setIsOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyToClipboard = async (code: string, notifId: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(code);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = code;
        textarea.style.position = "fixed";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopiedId(notifId);
      setTimeout(() => setCopiedId(null), 3000);
    } catch (e) {
      console.error("Clipboard copy failed fallback scenario", e);
    }
  };

  const formatNotificationTime = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' - ' + d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    } catch (e) {
      return '';
    }
  };

  return (
    <div className="relative">
      {/* Icon button */}
      <button 
        onClick={() => {
          setIsOpen(!isOpen);
        }} 
        className="relative group focus:outline-none"
        id="bell-notification-trigger"
      >
        <div className="p-3 rounded-full bg-white border border-gray-100 group-hover:bg-vivo-blue transition-all duration-300 shadow-sm flex items-center justify-center">
          <Bell size={24} className="text-vivo-blue group-hover:text-white transition-colors" />
        </div>
        
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 border-2 border-white rounded-full flex items-center justify-center text-[9px] font-black text-white px-1 leading-none animate-bounce">
            {unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown panel */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Click-away overlay */}
            <div 
              className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-xs cursor-default" 
              onClick={() => setIsOpen(false)}
              onTouchStart={() => setIsOpen(false)}
            />

            {/* Panel */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ type: "spring", stiffness: 350, damping: 30 }}
              className="absolute top-16 right-[-48px] xs:right-[-60px] sm:right-0 w-[88vw] max-w-[340px] sm:w-[380px] bg-white rounded-[32px] border border-gray-100 shadow-2xl z-[70] overflow-hidden flex flex-col max-h-[85vh] sm:max-h-[500px]"
            >
              {/* Header */}
              <div className="p-5 sm:p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                <div className="flex items-center gap-2">
                  <Activity size={16} className="text-vivo-blue animate-pulse" />
                  <span className="text-xs font-black uppercase tracking-widest text-slate-800">
                    Operation Centre
                  </span>
                  {unreadCount > 0 && (
                    <span className="h-5 min-w-5 px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center shadow-sm">
                      {unreadCount}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2">
                  {unreadCount > 0 && (
                    <button
                      onClick={() => {
                        markAllAsRead();
                      }}
                      className="text-[9px] font-black uppercase tracking-wider text-vivo-blue hover:text-white hover:bg-vivo-blue bg-blue-50 px-2.5 py-1.5 rounded-full transition-all"
                    >
                      Mark Read
                    </button>
                  )}
                  {notifications.length > 0 && (
                    <button
                      onClick={() => {
                        clearAll();
                      }}
                      className="text-[9px] font-black uppercase tracking-wider text-rose-500 hover:text-white hover:bg-rose-500 bg-rose-50 px-2.5 py-1.5 rounded-full transition-all"
                    >
                      Clear All
                    </button>
                  )}
                  <button
                    onClick={() => setIsOpen(false)}
                    className="p-1.5 bg-gray-100 text-gray-500 hover:bg-gray-200 hover:text-gray-800 rounded-full transition-colors flex items-center justify-center"
                    aria-label="Close"
                    title="Close"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto max-h-[355px] divide-y divide-gray-50 no-scrollbar">
                {notifications.length === 0 ? (
                  <div className="py-16 px-6 text-center space-y-4">
                    <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center text-gray-300 mx-auto">
                      <Bell size={28} />
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest leading-none mb-2 animate-pulse">
                        System Silent
                      </h4>
                      <p className="text-xs text-gray-500 font-medium px-4 leading-relaxed">
                        Recharge slips and wire transfers are monitored here in real-time. Statuses are green-lighted automatically.
                      </p>
                    </div>
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div 
                      key={n.id} 
                      className={`p-5 flex flex-col gap-3 transition-colors hover:bg-gray-50/70 relative group border-b border-gray-50 last:border-0 ${!n.read ? 'bg-indigo-50/10' : ''}`}
                    >
                      <div className="flex items-start gap-4">
                        {/* Icon */}
                        <div className="flex-shrink-0 mt-0.5">
                          {n.type === 'gift' ? (
                            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center shadow-sm">
                              <Gift size={18} />
                            </div>
                          ) : n.type === 'promo' ? (
                            <div className="w-9 h-9 rounded-xl bg-violet-50 text-violet-500 flex items-center justify-center shadow-sm">
                              <Tag size={18} />
                            </div>
                          ) : n.type === 'alert' ? (
                            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center shadow-sm">
                              <AlertTriangle size={18} />
                            </div>
                          ) : n.status === 'SUCCESS' ? (
                            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-500 flex items-center justify-center shadow-sm">
                              <CheckCircle2 size={18} />
                            </div>
                          ) : n.status === 'REJECTED' || n.status === 'FAILED' ? (
                            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center shadow-sm">
                              <XCircle size={18} />
                            </div>
                          ) : (
                            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center shadow-sm animate-pulse">
                              <Clock size={18} />
                            </div>
                          )}
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0 pr-4 space-y-1">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                            <h4 className="text-xs font-black text-slate-800 uppercase tracking-tight leading-tight break-words">
                              {n.title}
                            </h4>
                            <span className="text-[8px] font-mono text-gray-400 whitespace-nowrap">
                              {formatNotificationTime(n.date)}
                            </span>
                          </div>
                          <p className="text-[11px] font-medium text-slate-500 leading-relaxed pr-2 break-words whitespace-pre-line">
                            {n.message}
                          </p>
                        </div>
                      </div>

                      {/* Micro actions area for Copy & Claim */}
                      <div className="pl-13 flex flex-wrap items-center gap-2">
                        {/* Copy Option for code links */}
                        {n.attachedCode && (
                          <button
                            type="button"
                            onClick={() => copyToClipboard(n.attachedCode!, n.id)}
                            className="text-[10px] font-black uppercase text-vivo-blue bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-full transition-all flex items-center gap-1.5 cursor-pointer border border-blue-100"
                          >
                            {copiedId === n.id ? (
                              <>
                                <Check size={11} strokeWidth={3} className="text-emerald-500" />
                                <span className="text-emerald-600 font-black">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy size={11} className="text-vivo-blue" />
                                <span>Copy: {n.attachedCode}</span>
                              </>
                            )}
                          </button>
                        )}

                        {/* Claim Option for direct payouts */}
                        {n.amount > 0 && n.claimed !== undefined && (
                          <div>
                            {n.claimed ? (
                              <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-100/50">
                                <Check size={11} strokeWidth={3} />
                                Claimed ₹{n.amount}
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={async () => {
                                  await claimNotification(n.id);
                                }}
                                className="text-[10px] font-black uppercase text-white bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-650 hover:to-teal-650 px-3.5 py-1.5 rounded-full transition-all cursor-pointer shadow-xs font-sans"
                              >
                                🎁 Claim ₹{n.amount}
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Delete button */}
                      <button
                        onClick={() => deleteNotification(n.id)}
                        className="absolute right-4 top-5 opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-rose-50 text-gray-300 hover:text-rose-500 rounded-lg"
                        title="Delete record"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))
                )}
              </div>

              {/* Footer */}
              <div className="p-4 border-t border-gray-100 bg-gray-50 text-center">
                <p className="text-[9px] font-black text-indigo-505 text-indigo-500 uppercase tracking-[0.2em] animate-pulse">
                  Vivo Operations Monitor
                </p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
