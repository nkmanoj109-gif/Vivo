import React from "react";
import { jsPDF } from "jspdf";
import { motion } from "motion/react";
import {
  X,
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
  Zap,
  Download,
  ShieldAlert,
  LayoutDashboard,
  Bell,
  HelpCircle,
  Keyboard,
  Settings,
  Landmark,
  ShoppingCart,
  ChevronRight,
  Menu,
  AlertTriangle,
} from "lucide-react";
import { useApp, getUserWithdrawableEarnings } from "../lib/store";
import { AdminNotificationPanel } from "./AdminNotificationPanel";
import { ComplaintsAdminPanel } from "./ComplaintsAdminPanel";
import { SECURITY_QUESTIONS } from "./Auth";
import { useNotifications } from "./NotificationCenter";
import {  Asset,
  Transaction,
  TransactionType,
  User,
  WithdrawalRequest,
  DepositRequest,
  DepositStatus,
  WithdrawalStatus,
} from "../types";

const getSafeTime = (date: any): number => {
  if (!date) return 0;
  if (typeof date === 'object') {
    if (typeof date.seconds === 'number') return date.seconds * 1000;
    if (typeof date.toDate === 'function') {
      try {
        return date.toDate().getTime();
      } catch (e) {}
    }
  }
  const val = new Date(date).getTime();
  return isNaN(val) ? 0 : val;
};

const getSerialNumber = (item: any) => {
  if (item.serialNumber) return item.serialNumber;
  const hash = item.id ? item.id.split('').reduce((acc: number, char: string) => acc + char.charCodeAt(0), 112) : 112;
  const time = getSafeTime(item.date) || 1716911167790;
  const baseNum = `${hash}${time}`.replace(/[^0-9]/g, '');
  return '112' + baseNum.padEnd(15, '1').slice(0, 15);
};

const cleanPdfText = (text: string): string => {
  if (!text) return "";
  let cleaned = text.replace(/₹/g, "INR ");
  cleaned = cleaned.split('').map(char => {
    const code = char.charCodeAt(0);
    if (code >= 32 && code <= 126) {
      return char;
    }
    if (code === 10 || code === 13) return char;
    return "";
  }).join('');
  return cleaned;
};

const findUserByIdOrAlias = (usersList: any[], id: string) => {
  if (!id) return undefined;
  return (usersList || []).find(u => {
    if (u.id === id) return true;
    const isManojU = u.id === "user_7411136487" || u.id === "w9w29jlmn";
    const isManojReq = id === "user_7411136487" || id === "w9w29jlmn";
    return isManojU && isManojReq;
  });
};

const getUserVipLevel = (user?: User, allUsers?: User[]): number => {
  if (!user) return 0;
  
  // Support subordinate-based Calculation exactly as depicted in VIP conditions
  if (allUsers && allUsers.length > 0) {
    const subordinatesCount = allUsers.filter(u => u.referredBy === user.id).length;
    if (subordinatesCount >= 1500) return 9;
    if (subordinatesCount >= 700) return 8;
    if (subordinatesCount >= 300) return 7;
    if (subordinatesCount >= 100) return 6;
    if (subordinatesCount >= 50) return 5;
    if (subordinatesCount >= 25) return 4;
    if (subordinatesCount >= 12) return 3;
    if (subordinatesCount >= 5) return 2;
    if (subordinatesCount >= 2) return 1;
    return 0;
  }
  
  const userInvestments = user.investments || [];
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

  return Math.max(levelByPlan, levelByTotal);
};

const getUserJoinedDate = (user?: User): string => {
  if (!user) return "2026-06-01T12:00:00.000Z";
  if (user.createdAt) return user.createdAt;
  
  // Estimate/fallback based on transactions, investments, or notifications
  let earliestTime = Infinity;

  if (user.transactions && user.transactions.length > 0) {
    user.transactions.forEach((t: any) => {
      if (t.date) {
        const time = new Date(t.date).getTime();
        if (!isNaN(time) && time < earliestTime) {
          earliestTime = time;
        }
      }
    });
  }

  if (user.investments && user.investments.length > 0) {
    user.investments.forEach((i: any) => {
      if (i.startDate) {
        const time = new Date(i.startDate).getTime();
        if (!isNaN(time) && time < earliestTime) {
          earliestTime = time;
        }
      }
    });
  }

  if (user.notifications && user.notifications.length > 0) {
    user.notifications.forEach((n: any) => {
      if (n.date) {
        const time = new Date(n.date).getTime();
        if (!isNaN(time) && time < earliestTime) {
          earliestTime = time;
        }
      }
    });
  }

  if (earliestTime !== Infinity) {
    return new Date(earliestTime).toISOString();
  }

  // Fallback default date based on user id length to generate semi-randomly but deterministically
  const seed = (user.id || "abc").split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const dayOffset = (seed % 20) + 1; // 1 to 20
  return `2026-06-${dayOffset.toString().padStart(2, "0")}T10:00:00.000Z`;
};

const downloadCSV = (headers: string[], rows: string[][], filename: string) => {
  const escapeCSV = (val: any) => {
    if (val === null || val === undefined) return "";
    const str = String(val).replace(/"/g, '""');
    return str.includes(",") || str.includes("\n") || str.includes('"') ? `"${str}"` : str;
  };
  
  const csvContent = [
    headers.map(escapeCSV).join(","),
    ...rows.map(row => row.map(escapeCSV).join(","))
  ].join("\n");
  
  const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  link.style.visibility = "hidden";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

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
    isDatabaseOffline,
    register,
    promoCodes,
    redeemCodes,
    createPromoCode,
    claimPromoCode,
    deletePromoCode,
    createRedeemCode,
    deleteRedeemCode,
    deleteUser,
    deleteWithdrawalRequest,
    deleteDepositRequest,
    processDailyIncomeManual,
    isAiAssistantEnabled,
    setAiAssistantEnabled,
    supportTickets,
    addSupportMessage,
    resolveSupportTicket,
    transferGiftToBalance,
    adminAddFunds,
    appSettings,
    updateAppSetting,
    saveAllAppSettings,
    complaints,
    updateComplaintStatus,
    deleteComplaint,
  } = useApp();

  const { addToast } = useNotifications();

  // Shadow window.alert to be fully sandbox-compatible and show premium on-screen toasts
  const alert = (message: string) => {
    const lower = message.toLowerCase();
    let type: "success" | "error" | "warning" | "info" = "info";
    let title = "Notification";

    if (
      lower.includes("success") ||
      lower.includes("successfully") ||
      lower.includes("run successfully") ||
      lower.includes("completed")
    ) {
      type = "success";
      title = "Success";
    } else if (
      lower.includes("error") ||
      lower.includes("failed") ||
      lower.includes("invalid") ||
      lower.includes("cannot") ||
      lower.includes("please provide") ||
      lower.includes("please fill") ||
      lower.includes("please pick") ||
      lower.includes("incorrect") ||
      lower.includes("missing")
    ) {
      type = "error";
      title = "Error";
    } else if (
      lower.includes("now:") ||
      lower.includes("are now") ||
      lower.includes("status is now")
    ) {
      type = "warning";
      title = "Status Updated";
    }

    addToast(title, message, type);
  };

  const ipSharesMap = React.useMemo(() => {
    const map: Record<string, User[]> = {};
    const rawDismissed = appSettings?.dismissedIps;
    const dismissed = (Array.isArray(rawDismissed) ? rawDismissed : [])
      .filter((x): x is string => typeof x === "string")
      .map((x) => x.trim().toLowerCase());

    (allUsers || []).forEach((u) => {
      const ip = typeof u.ipAddress === "string" ? u.ipAddress.trim() : "";
      const lowerIp = ip.toLowerCase();
      if (
        ip && 
        lowerIp !== "127.0.0.1" && 
        lowerIp !== "::1" && 
        lowerIp !== "::ffff:127.0.0.1" && 
        lowerIp !== "localhost" && 
        lowerIp !== "unknown" &&
        !dismissed.includes(lowerIp)
      ) {
        if (!map[ip]) {
          map[ip] = [];
        }
        map[ip].push(u);
      }
    });
    
    const result: Record<string, User[]> = {};
    Object.keys(map).forEach((ip) => {
      if (map[ip].length > 1) {
        result[ip] = map[ip];
      }
    });
    return result;
  }, [allUsers, appSettings?.dismissedIps]);

  const handleRemoveUser = (userId: string, phone: string) => {
    if (
      confirm(
        `CRITICAL ACTION: Are you sure you want to PERMANENTLY DELETE user ${phone}? All assets, balances, and history will be wiped. This allows the user to register again as a new account.`,
      )
    ) {
      deleteUser(userId);
      setEditingUserId(null);
    }
  };

  const exportUsersToPDF = () => {
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    let pageNum = 1;
    let y = 30;

    const printHeader = () => {
      // Header bar
      doc.setFillColor(15, 23, 42); // slate-900
      doc.rect(0, 0, 210, 14, "F");
      
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(255, 255, 255);
      doc.text("VIVO PLATFORM ADMINISTRATIVE AUDIT LEDGER", 14, 9);
      
      // Bottom Bar
      doc.setFillColor(241, 245, 249); // slate-100
      doc.rect(0, 287, 210, 10, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139); // slate-500
      doc.text(`REGISTERED USER DIRECTORY | SECURE INTERNAL REPORT`, 14, 293.5);
      doc.text(`PAGE ${pageNum}`, 196, 293.5, { align: "right" });
    };

    // First page header
    printHeader();

    // Document Title
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.text("REGISTERED USER DIRECTORY PROFILE REPORT", 14, 26);

    // Metadata block
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(`Record count: ${(allUsers || []).length} users`, 14, 32);
    doc.text(`Export date: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`, 14, 37);

    // Draw line
    doc.setDrawColor(226, 232, 240); // slate-200
    doc.setLineWidth(0.5);
    doc.line(14, 41, 196, 41);

    y = 48;

    (allUsers || []).forEach((u, idx) => {
      // Check for page break
      if (y > 240) {
        doc.addPage();
        pageNum++;
        printHeader();
        y = 25;
      }

      // Draw background box for user profile
      doc.setFillColor(250, 250, 250); // slight gray offwhite
      doc.rect(14, y, 182, 38, "F");

      // Draw active/blocked stripe indicator
      if (u.isBlocked) {
        doc.setFillColor(239, 68, 68); // Red
      } else {
        doc.setFillColor(59, 130, 246); // Blue
      }
      doc.rect(14, y, 3, 38, "F");

      // User details
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text(`#${idx + 1} User: ${u.phone} (${u.isAdmin ? "ADMIN" : "USER"})`, 20, y + 6);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`ID: ${u.id || "N/A"}`, 20, y + 12);
      doc.text(`Password: ${u.password || "N/A"}`, 20, y + 17);
      doc.text(`Withdrawal PIN: ${u.withdrawalPin || "Not Set"}`, 20, y + 22);

      const referrer = (allUsers || []).find((r) => r.id === u.referredBy);
      const referredByStr = referrer
        ? `${referrer.phone} (ID: ${referrer.id})`
        : u.referredBy || "Direct Join";
      doc.text(`Referrals: Code: ${u.referralCode || "N/A"} | Referred By: ${referredByStr}`, 20, y + 27);
      doc.text(`Spins: ${u.spinCount || 0} times`, 20, y + 32);

      // Bank Details block directly structured on the right
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(30, 41, 59);
      doc.text("FINANCIAL CREDENTIALS", 108, y + 6);
      
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      if (u.bankDetails?.holderName) {
        doc.text(`Holder: ${u.bankDetails.holderName}`, 108, y + 12);
        doc.text(`Bank: ${u.bankDetails.bankName}`, 108, y + 16);
        doc.text(`A/C: ${u.bankDetails.accountNumber}`, 108, y + 20);
        doc.text(`IFSC: ${u.bankDetails.ifscCode}`, 108, y + 24);
        doc.text(`Branch: ${u.bankDetails.branchName || "N/A"}`, 108, y + 28);
      } else {
        doc.text("No bank credentials bound.", 108, y + 12);
      }

      // Vertical dividing line
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.3);
      doc.line(104, y + 3, 104, y + 35);

      // Financial balance details top right
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(16, 185, 129); // emerald-500
      doc.text(`Balance: Rs. ${(u.balance || 0).toLocaleString()}`, 108, y + 33);
      doc.setTextColor(99, 102, 241); // indigo-500
      doc.text(`Gift: Rs. ${(u.giftBalance || 0).toLocaleString()}`, 154, y + 33);

      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(1);
      doc.rect(14, y, 182, 38);

      y += 44;
    });

    doc.save(`registered_users_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const exportDepositsToPDF = () => {
    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    let pageNum = 1;
    
    const printHeader = () => {
      // Header
      doc.setFillColor(15, 23, 42); // slate-900
      doc.rect(0, 0, 297, 14, "F");
      
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(255, 255, 255);
      doc.text("VIVO PLATFORM DEPOSIT AUDIT LEDGER - CONFIDENTIAL RECORD", 14, 9);
      
      // Footer
      doc.setFillColor(241, 245, 249); // slate-100
      doc.rect(0, 200, 297, 10, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139); // slate-500
      doc.text("DEPOSIT RECHARGE REQUEST AUDIT REPORT ENGINE", 14, 206.5);
      doc.text(`PAGE ${pageNum}`, 283, 206.5, { align: "right" });
    };

    printHeader();

    // Title
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.text("DEPOSIT RECHARGE TRANSACTION LOGS REPORT", 14, 26);

    // Stats
    const totalDepositsSum = (depositRequests || []).reduce((sum, r) => sum + (r.amount || 0), 0);
    const approvedDepositsSum = (depositRequests || []).filter(r => r.status === "SUCCESS").reduce((sum, r) => sum + (r.amount || 0), 0);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(`Total Deposits Logged: ${(depositRequests || []).length} requests | Gross Value: Rs. ${totalDepositsSum.toLocaleString()} | Approved: Rs. ${approvedDepositsSum.toLocaleString()}`, 14, 32);
    doc.text(`Generated on: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`, 14, 37);

    // Print table headers
    let y = 48;
    doc.setFillColor(30, 41, 59); // dark headers
    doc.rect(14, y, 269, 8, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text("ID", 18, y + 5.5);
    doc.text("USER PHONE", 50, y + 5.5);
    doc.text("AMOUNT (Rs.)", 105, y + 5.5);
    doc.text("UTR / REF NUMBER", 135, y + 5.5);
    doc.text("STATUS", 195, y + 5.5);
    doc.text("DATE", 225, y + 5.5);
    doc.text("Screenshot UTR Status Details", 250, y + 5.5);

    y += 8;

    (depositRequests || []).forEach((req, idx) => {
      if (y > 185) {
        doc.addPage();
        pageNum++;
        printHeader();
        
        // Redraw table headers on new page
        y = 25;
        doc.setFillColor(30, 41, 59);
        doc.rect(14, y, 269, 8, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(255, 255, 255);
        doc.text("ID", 18, y + 5.5);
        doc.text("USER PHONE", 50, y + 5.5);
        doc.text("AMOUNT (Rs.)", 105, y + 5.5);
        doc.text("UTR / REF NUMBER", 135, y + 5.5);
        doc.text("STATUS", 195, y + 5.5);
        doc.text("DATE", 225, y + 5.5);
        doc.text("Screenshot UTR Status Details", 250, y + 5.5);
        y += 8;
      }

      // Zebra striping
      if (idx % 2 === 0) {
        doc.setFillColor(248, 250, 252); // slate-50
        doc.rect(14, y, 269, 7.5, "F");
      } else {
        doc.setFillColor(255, 255, 255);
        doc.rect(14, y, 269, 7.5, "F");
      }

      const user = findUserByIdOrAlias(allUsers, req.userId);
      const phoneNum = user ? user.phone : "N/A";

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      
      // Draw content cells
      doc.text(req.id || `req_${idx}`, 18, y + 5);
      doc.text(phoneNum, 50, y + 5);
      
      doc.setFont("helvetica", "bold");
      doc.text(Number(req.amount || 0).toLocaleString(), 105, y + 5);
      
      doc.setFont("helvetica", "normal");
      doc.text(req.utr || "N/A", 135, y + 5);

      // Status color matching
      if (req.status === "SUCCESS") {
        doc.setTextColor(16, 185, 129); // emerald green
      } else if (req.status === "PENDING") {
        doc.setTextColor(245, 158, 11); // amber status
      } else {
        doc.setTextColor(239, 68, 68); // rose red rejected
      }
      doc.setFont("helvetica", "bold");
      doc.text(req.status || "PENDING", 195, y + 5);

      doc.setFont("helvetica", "normal");
      doc.setTextColor(100, 116, 139);
      const cleanDate = req.date ? req.date.split("T")[0] : "N/A";
      doc.text(cleanDate, 225, y + 5);

      const statusDetail = req.rejectionReason 
        ? `Rejection: ${req.rejectionReason}` 
        : (req.screenshotUrl ? "Slip uploaded" : "No Slip");
      doc.setFontSize(6.5);
      doc.text(statusDetail, 250, y + 5, { maxWidth: 30 });

      // Draw horizontal separator
      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(0.3);
      doc.line(14, y + 7.5, 283, y + 7.5);

      y += 7.5;
    });

    doc.save(`deposit_history_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const exportTransactionsToPDF = () => {
    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    let pageNum = 1;

    const printHeader = () => {
      // Header
      doc.setFillColor(15, 23, 42); // slate-900
      doc.rect(0, 0, 297, 14, "F");
      
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(255, 255, 255);
      doc.text("VIVO PLATFORM TRANSACTION LEDGER - CONFIDENTIAL RECORD", 14, 9);
      
      // Footer
      doc.setFillColor(241, 245, 249); // slate-100
      doc.rect(0, 200, 297, 10, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139); // slate-500
      doc.text("TRANSACTION LEDGER HISTORY REPORT ENGINE", 14, 206.5);
      doc.text(`PAGE ${pageNum}`, 283, 206.5, { align: "right" });
    };

    printHeader();

    // Title
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.text("TRANSACTION HISTORY REGISTRY LEDGER", 14, 26);

    // Count
    let totalTransactionCount = 0;
    const rows: {
      id: string;
      phone: string;
      userId: string;
      type: string;
      category: string;
      amount: number;
      description: string;
      date: string;
    }[] = [];

    (allUsers || []).forEach((u) => {
      (u.transactions || []).forEach((t) => {
        totalTransactionCount++;
        rows.push({
          id: t.id || "",
          phone: u.phone || "",
          userId: u.id || "",
          type: t.type || "",
          category: t.category || "",
          amount: t.amount || 0,
          description: t.description || "",
          date: t.date || "",
        });
      });
    });

    // Sort chronologically (newest first)
    rows.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(`Total Transactions Recorded: ${totalTransactionCount} operations. Sorted chronologically.`, 14, 32);
    doc.text(`Generated on: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`, 14, 37);

    // Print table headers
    let y = 48;
    doc.setFillColor(15, 23, 42); // dark header
    doc.rect(14, y, 269, 8, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text("TX ID", 18, y + 5.5);
    doc.text("USER PHONE", 50, y + 5.5);
    doc.text("TYPE", 85, y + 5.5);
    doc.text("CATEGORY", 110, y + 5.5);
    doc.text("AMOUNT (Rs.)", 145, y + 5.5);
    doc.text("DATE TIME", 175, y + 5.5);
    doc.text("DESCRIPTION / SUMMARY", 215, y + 5.5);

    y += 8;

    rows.forEach((row, idx) => {
      if (y > 185) {
        doc.addPage();
        pageNum++;
        printHeader();
        
        // Redraw table headers on new page
        y = 25;
        doc.setFillColor(15, 23, 42);
        doc.rect(14, y, 269, 8, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(255, 255, 255);
        doc.text("TX ID", 18, y + 5.5);
        doc.text("USER PHONE", 50, y + 5.5);
        doc.text("TYPE", 85, y + 5.5);
        doc.text("CATEGORY", 110, y + 5.5);
        doc.text("AMOUNT (Rs.)", 145, y + 5.5);
        doc.text("DATE TIME", 175, y + 5.5);
        doc.text("DESCRIPTION / SUMMARY", 215, y + 5.5);
        y += 8;
      }

      // Zebra striping
      if (idx % 2 === 0) {
        doc.setFillColor(248, 250, 252);
        doc.rect(14, y, 269, 7.5, "F");
      } else {
        doc.setFillColor(255, 255, 255);
        doc.rect(14, y, 269, 7.5, "F");
      }

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      
      // Cells
      doc.text(row.id || `tx_${idx}`, 18, y + 5);
      doc.text(row.phone || "N/A", 50, y + 5);

      // Color scheme for type
      const isCredit = row.type === "DEPOSIT" || row.type === "INCOME" || row.type === "COMMISSION" || row.type === "GIFT" || row.type === "BONUS" || row.type === "PROMO";
      if (isCredit) {
        doc.setTextColor(16, 185, 129); // emerald
      } else {
        doc.setTextColor(239, 68, 68); // rose
      }
      doc.setFont("helvetica", "bold");
      doc.text(row.type || "N/A", 85, y + 5);

      doc.setFont("helvetica", "normal");
      doc.setTextColor(71, 85, 105);
      doc.text(row.category || "General", 110, y + 5);
      
      doc.setFont("helvetica", "bold");
      if (isCredit) {
        doc.text(`+ Rs. ${row.amount.toLocaleString()}`, 145, y + 5);
      } else {
        doc.setTextColor(239, 68, 68);
        doc.text(`- Rs. ${row.amount.toLocaleString()}`, 145, y + 5);
      }
      
      doc.setFont("helvetica", "normal");
      doc.setTextColor(100, 116, 139);
      const formattedDate = row.date ? row.date.replace("T", " ").slice(0, 16) : "N/A";
      doc.text(formattedDate, 175, y + 5);
      
      doc.text(row.description || "System automatic audit.", 215, y + 5, { maxWidth: 65 });

      // Draw horizontal separator
      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(0.3);
      doc.line(14, y + 7.5, 283, y + 7.5);

      y += 7.5;
    });

    doc.save(`all_transactions_${new Date().toISOString().slice(0, 10)}.pdf`);
  };  const exportSingleTransactionToPDF = (item: any, type: "deposit" | "withdrawal") => {
    try {
      const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      const isDeposit = type === "deposit";
      const snNumber = cleanPdfText(getSerialNumber(item));
      const user = findUserByIdOrAlias(allUsers, item.userId);
      const phone = cleanPdfText(user ? user.phone : "Unknown");

      const displayAmount = item.receivedAmount || item.amount || 0;
      const formattedAmount = Number(displayAmount).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

      // Format Date exactly like: "06 Jul, 12:34 AM"
      const formatDateImageStyle = (dateStr: string) => {
        try {
          const d = new Date(dateStr);
          const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
          const day = String(d.getDate()).padStart(2, '0');
          const month = months[d.getMonth()];
          let hours = d.getHours();
          const minutes = String(d.getMinutes()).padStart(2, '0');
          const ampm = hours >= 12 ? 'PM' : 'AM';
          hours = hours % 12;
          hours = hours ? hours : 12; // the hour '0' should be '12'
          return `${day} ${month}, ${hours}:${minutes} ${ampm}`;
        } catch (e) {
          return dateStr;
        }
      };

      const dateStrFormatted = formatDateImageStyle(item.date);

      // Clean Page Setup
      doc.setFillColor(255, 255, 255);
      doc.rect(0, 0, 210, 297, "F");

      // Header Brand bar
      doc.setFillColor(15, 23, 42); // deep slate-900
      doc.rect(0, 0, 210, 20, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(255, 255, 255);
      doc.text("VIVO PLATFORM", 15, 12.5);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184); // slate-400
      doc.text("SECURE DIGITAL TRANSACTION RECEIPT", 195, 12.5, { align: "right" });

      // --- Block 1: Total Withdrawal Amount Card ---
      doc.setFillColor(248, 250, 252); // slate-50/100
      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(0.3);
      doc.roundedRect(15, 30, 180, 18, 4, 4, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.setTextColor(15, 23, 42); // slate-900
      const amountPrefix = isDeposit ? "Total Deposit Amount: " : "Total Withdrawal Amount: ";
      doc.text(amountPrefix, 22, 41);

      const prefixWidth = doc.getTextWidth(amountPrefix);
      if (isDeposit) {
        doc.setTextColor(16, 124, 65); // dark green
      } else {
        doc.setTextColor(239, 68, 68); // rich red
      }
      doc.text(`₹ ${formattedAmount}`, 22 + prefixWidth, 41);


      const hasReason = !!item.rejectionReason;
      const cardHeight = hasReason ? 122 : 106;
      const sealY = hasReason ? 194 : 178;

      // --- Block 2: Main Transfer Details Box ---
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(226, 232, 240); // slate-200
      doc.setLineWidth(0.4);
      doc.roundedRect(15, 56, 180, cardHeight, 5, 5, "FD");

      // Transfer ID line
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(115, 125, 140); // muted gray-slate for Transfer ID label
      doc.text("Transfer ID", 22, 68);

      // Status on Right
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      const statusStr = (item.status || "PENDING").toUpperCase();
      if (statusStr === "SUCCESS" || statusStr === "APPROVED" || statusStr === "VALIDATED" || statusStr === "DISBURSED") {
        doc.setTextColor(16, 124, 65); // green
        doc.text("Success", 188, 68, { align: "right" });
      } else if (statusStr === "REJECTED" || statusStr === "FAILED") {
        doc.setTextColor(220, 38, 38); // red
        doc.text(statusStr === "FAILED" ? "Failed" : "Rejected", 188, 68, { align: "right" });
      } else {
        doc.setTextColor(217, 119, 6); // amber
        doc.text("Pending", 188, 68, { align: "right" });
      }

      // Transfer ID Value & Amount
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42); // slate-900
      doc.text(cleanPdfText(item.id || ""), 22, 78);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.setTextColor(15, 23, 42); // slate-900
      doc.text(`₹ ${formattedAmount}`, 188, 78, { align: "right" });

      // Thin Divider Line inside card
      doc.setDrawColor(241, 245, 249);
      doc.setLineWidth(0.4);
      doc.line(15, 87, 195, 87);

      // "Transfer Details" Title
      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.setTextColor(15, 23, 42);
      doc.text(isDeposit ? "Deposit Details" : "Transfer Details", 22, 98);

      // Details Grid
      const drawInlineGridDetail = (label: string, value: string, x: number, y: number) => {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.setTextColor(120, 130, 150); // Muted gray
        doc.text(label, x, y);
        
        const lblWidth = doc.getTextWidth(label);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11.5);
        doc.setTextColor(15, 23, 42); // Bold dark
        doc.text(value, x + lblWidth + 3, y);
      };

      // Determine Grid values based on payment method
      let col1Label1 = "Acct.No";
      let col1Value1 = item.bankDetails?.accountNumber || item.bankDetails?.upiId || item.bankDetails?.usdtAddress || phone;
      if (item.payoutMethod === "UPI") {
        col1Label1 = "UPI ID";
      } else if (item.payoutMethod === "USDT") {
        col1Label1 = "USDT Addr";
      }
      if (col1Value1.length > 21) {
        col1Value1 = col1Value1.slice(0, 18) + "...";
      }

      let col2Label1 = "IFSC";
      let col2Value1 = item.bankDetails?.ifscCode || "N/A";
      if (item.payoutMethod === "UPI") {
        col2Label1 = "Beneficiary";
        col2Value1 = item.bankDetails?.actualName || item.bankDetails?.holderName || "N/A";
      } else if (item.payoutMethod === "USDT") {
        col2Label1 = "Network";
        col2Value1 = "TRC20";
      }
      if (col2Value1.length > 21) {
        col2Value1 = col2Value1.slice(0, 18) + "...";
      }

      const col1X = 22;
      const col2X = 110;

      // Row 1: Account / IFSC
      drawInlineGridDetail(col1Label1, col1Value1, col1X, 110);
      drawInlineGridDetail(col2Label1, col2Value1, col2X, 110);

      // Row 2: UTR / Transfer Method
      const utrVal = item.utr || "N/A";
      let transferVal = item.payoutMethod || "IMPS";
      if (transferVal === "BANK" || transferVal === "BANK TRANSFER") {
        transferVal = "IMPS";
      }
      drawInlineGridDetail("UTR No", utrVal, col1X, 124);
      drawInlineGridDetail("Transfer", transferVal, col2X, 124);

      // Row 3: Time / Remark
      const remarkValue = item.id ? item.id.toUpperCase().slice(-9) : "KV8L5F3WJ";
      drawInlineGridDetail("Time", dateStrFormatted, col1X, 138);
      drawInlineGridDetail("Remark", remarkValue, col2X, 138);

      if (hasReason) {
        const isFailed = statusStr === "FAILED";
        const reasonLabel = isFailed ? "Failure Reason" : "Rejection Reason";
        const labelColor = isFailed ? [217, 119, 6] : [220, 38, 38]; // amber for failure, red for rejection
        
        // Draw a very light accent block for the reason
        const bgR = isFailed ? 255 : 254;
        const bgG = isFailed ? 251 : 242;
        const bgB = isFailed ? 235 : 242;
        doc.setFillColor(bgR, bgG, bgB); // light amber-50 or light red-50
        doc.roundedRect(20, 144, 170, 10, 2, 2, "F");

        doc.setFont("helvetica", "bold");
        doc.setFontSize(10.5);
        doc.setTextColor(labelColor[0], labelColor[1], labelColor[2]);
        doc.text(`${reasonLabel}:`, 24, 150.5);

        const lblWidth = doc.getTextWidth(`${reasonLabel}:`);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10.5);
        doc.setTextColor(15, 23, 42); // bold dark for text
        doc.text(cleanPdfText(item.rejectionReason), 24 + lblWidth + 2, 150.5);
      }

      // --- Cryptographic Security Seal & Details ---
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text("VIVO DIGITAL TRANSACTION ASSURANCE SEAL", 15, sealY);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184); // slate-400
      doc.text("This transaction has been securely synchronized with the database ledger. Cryptographically matched", 15, sealY + 6);
      doc.text(`under ID ${cleanPdfText(item.id)}. Generation authorized by nkmanoj109@gmail.com on local date ${new Date().toLocaleDateString()}.`, 15, sealY + 9.5);

      // Footer bottom accent bar
      doc.setFillColor(241, 245, 249); // slate-100
      doc.rect(0, 287, 210, 10, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139); // slate-500
      doc.text("VIVO TRANSACTION LEDGER NETWORK SECURITY PROTOCOL", 15, 293.5);
      doc.text("CONFIDENTIAL OFFICE COPY", 195, 293.5, { align: "right" });

      doc.save(`VIVO-RECEIPT-${isDeposit ? "DEP" : "WTH"}-${snNumber}.pdf`);
    } catch (err: any) {
      console.error("PDF generation failed:", err);
      alert(`Critical PDF Error: Selected transaction contains un-renderable special characters. Error: ${err?.message || "Unknown error"}`);
    }
  };

  const [activeTab, setActiveTab] = React.useState<
    | "dashboard"
    | "assets"
    | "deposits"
    | "withdrawals"
    | "users"
    | "promos"
    | "redeems"
    | "support"
    | "complaints"
    | "settings"
    | "notifications"
    | "captcha"
    | "kyc"
    | "orders"
  >("dashboard");

  const [saveStatus, setSaveStatus] = React.useState<string | null>(null);
  const [localSettings, setLocalSettings] = React.useState<any>(null);
  const [isSaving, setIsSaving] = React.useState(false);

  // Synchronize local config draft with system settings on initial load or changes
  React.useEffect(() => {
    if (appSettings && !localSettings) {
      setLocalSettings(appSettings);
    }
  }, [appSettings, localSettings]);

  const handleUpdateSettingDraft = (key: string, value: any) => {
    setLocalSettings((prev: any) => ({
      ...(prev || appSettings || {}),
      [key]: value
    }));
  };

  const handleSaveAllSettings = async () => {
    if (!localSettings) return;
    setIsSaving(true);
    setSaveStatus("Saving changes...");
    try {
      const changedSettings: any = {};
      let hasChanges = false;
      for (const key of Object.keys(localSettings)) {
        if (localSettings[key] !== appSettings?.[key]) {
          changedSettings[key] = localSettings[key];
          hasChanges = true;
        }
      }

      if (hasChanges) {
        await saveAllAppSettings(changedSettings);
      }
      setSaveStatus("Changes saved successfully to Firestore!");
      setTimeout(() => setSaveStatus(null), 3000);
    } catch (err) {
      console.error("Failed to commit settings changes:", err);
      setSaveStatus("Failed to save changes.");
      setTimeout(() => setSaveStatus(null), 3000);
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateSettingLocal = async (key: string, value: any) => {
    setSaveStatus("Saving changes...");
    try {
      await updateAppSetting(key, value);
      setSaveStatus("Changes saved successfully to Firestore!");
      setTimeout(() => setSaveStatus(null), 3000);
    } catch (err) {
      setSaveStatus("Failed to save changes.");
      setTimeout(() => setSaveStatus(null), 3000);
    }
  };

  const getSpinProbabilities = () => {
    const mode = localSettings?.luckySpinMode || appSettings?.luckySpinMode || 'restricted';
    const p5 = Number(localSettings?.spinPrize5 ?? appSettings?.spinPrize5 ?? 5);
    const p10 = Number(localSettings?.spinPrize10 ?? appSettings?.spinPrize10 ?? 10);
    const p50 = Number(localSettings?.spinPrize50 ?? appSettings?.spinPrize50 ?? 50);
    const p200 = Number(localSettings?.spinPrize200 ?? appSettings?.spinPrize200 ?? 200);
    const p1000 = Number(localSettings?.spinPrize1000 ?? appSettings?.spinPrize1000 ?? 1000);

    if (mode === 'only_five') {
      return [{ prize: p5, prob: 100 }];
    }
    if (mode === 'only_ten') {
      return [{ prize: p10, prob: 100 }];
    }
    
    const w5 = parseFloat(String(localSettings?.spinWeight5 ?? appSettings?.spinWeight5 ?? 500));
    const w10 = parseFloat(String(localSettings?.spinWeight10 ?? appSettings?.spinWeight10 ?? 500));
    
    if (mode === 'restricted') {
      const total = w5 + w10;
      if (total <= 0) return [{ prize: p5, prob: 50 }, { prize: p10, prob: 50 }];
      return [
        { prize: p5, prob: Math.round((w5 / total) * 100) },
        { prize: p10, prob: Math.round((w10 / total) * 100) }
      ];
    }
    
    // mode === 'all'
    const w50 = parseFloat(String(localSettings?.spinWeight50 ?? appSettings?.spinWeight50 ?? 120));
    const w200 = parseFloat(String(localSettings?.spinWeight200 ?? appSettings?.spinWeight200 ?? 25));
    const w1000 = parseFloat(String(localSettings?.spinWeight1000 ?? appSettings?.spinWeight1000 ?? 5));
    const total = w5 + w10 + w50 + w200 + w1000;
    if (total <= 0) {
      return [
        { prize: p5, prob: 20 },
        { prize: p10, prob: 20 },
        { prize: p50, prob: 20 },
        { prize: p200, prob: 20 },
        { prize: p1000, prob: 20 }
      ];
    }
    return [
      { prize: p5, prob: Math.round((w5 / total) * 100) },
      { prize: p10, prob: Math.round((w10 / total) * 100) },
      { prize: p50, prob: Math.round((w50 / total) * 100) },
      { prize: p200, prob: Math.round((w200 / total) * 100) },
      { prize: p1000, prob: Math.round((w1000 / total) * 100) }
    ];
  };

  const scrollRefDepositsSuccess = React.useRef<HTMLDivElement>(null);
  const scrollRefDepositsRejected = React.useRef<HTMLDivElement>(null);
  const scrollRefWithdrawalsSuccess = React.useRef<HTMLDivElement>(null);
  const scrollRefWithdrawalsRejected = React.useRef<HTMLDivElement>(null);
  const scrollRefUsers = React.useRef<HTMLDivElement>(null);

  const scrollToBottom = (ref: React.RefObject<HTMLDivElement>) => {
    if (ref.current) {
      ref.current.scrollTo({
        top: ref.current.scrollHeight,
        behavior: "smooth",
      });
    }
  };

  const [newAsset, setNewAsset] = React.useState<Partial<Asset>>({
    symbol: "",
    name: "",
    price: 0,
    dailyIncome: 0,
    maxQuantity: 1,
    change24h: 0,
    type: "Growth",
  });

  const depositStats = {
    total: (depositRequests || []).reduce(
      (acc, r) => acc + (r?.amount || 0),
      0,
    ),
    totalCount: (depositRequests || []).length,
    pending: (depositRequests || [])
      .filter((r) => r && r.status === DepositStatus.PENDING)
      .reduce((acc, r) => acc + (r?.amount || 0), 0),
    pendingCount: (depositRequests || []).filter(
      (r) => r && r.status === DepositStatus.PENDING,
    ).length,
    success: (depositRequests || [])
      .filter((r) => r && r.status === DepositStatus.SUCCESS)
      .reduce((acc, r) => acc + (r?.amount || 0), 0),
    successCount: (depositRequests || []).filter(
      (r) => r && r.status === DepositStatus.SUCCESS,
    ).length,
  };

  const withdrawalStats = {
    total: (withdrawalRequests || []).reduce(
      (acc, r) => acc + (r?.amount || 0),
      0,
    ),
    totalCount: (withdrawalRequests || []).length,
    pending: (withdrawalRequests || [])
      .filter(
        (r) =>
          r &&
          (r.status === WithdrawalStatus.PENDING ||
            r.status === WithdrawalStatus.PROCESSING),
      )
      .reduce((acc, r) => acc + (r?.amount || 0), 0),
    pendingCount: (withdrawalRequests || []).filter(
      (r) =>
        r &&
        (r.status === WithdrawalStatus.PENDING ||
          r.status === WithdrawalStatus.PROCESSING),
    ).length,
    success: (withdrawalRequests || [])
      .filter((r) => r && r.status === WithdrawalStatus.SUCCESS)
      .reduce((acc, r) => acc + (r?.amount || 0), 0),
    successCount: (withdrawalRequests || []).filter(
      (r) => r && r.status === WithdrawalStatus.SUCCESS,
    ).length,
  };

  const platformStats = {
    accountBalance: (allUsers || []).reduce(
      (acc, u) => acc + (u?.balance || 0),
      0,
    ),
    totalGiftBalance: (allUsers || []).reduce(
      (acc, u) => acc + (u?.giftBalance || 0),
      0,
    ),
    totalUsers: (allUsers || []).length,
    totalReferrals: (allUsers || []).filter((u) => u && u.referredBy).length,
    totalDeposit: (depositRequests || [])
      .filter((r) => r && r.status === DepositStatus.SUCCESS)
      .reduce((acc, r) => acc + (r?.amount || 0), 0),
    totalWithdrawal: (withdrawalRequests || [])
      .filter((r) => r && r.status === WithdrawalStatus.SUCCESS)
      .reduce((acc, r) => acc + (r?.amount || 0), 0),
    totalInvested: (allUsers || []).reduce((acc, u) => {
      if (!u) return acc;
      const userInvestments = u.investments || [];
      return (
        acc +
        userInvestments.reduce(
          (sum, inv) => sum + (inv?.shares || 0) * (inv?.averagePrice || 0),
          0,
        )
      );
    }, 0),
    totalDailyIncome: (allUsers || []).reduce((acc, u) => {
      if (!u) return acc;
      const userInvestments = u.investments || [];
      return (
        acc +
        userInvestments.reduce((sum, inv) => sum + (inv?.dailyIncome || 0), 0)
      );
    }, 0),
  };

  const handleManualIncome = async () => {
    try {
      const confirmRun = window.confirm("Are you sure you want to run the midnight daily income distribution for all users right now?");
      if (!confirmRun) return;
      const res = await processDailyIncomeManual();
      if (res && res.success) {
        alert("Daily income manual settlement run successfully across all users!");
      } else {
        alert("Daily income manual settlement completed.");
      }
    } catch (e: any) {
      alert("Error triggering manual settlement: " + e.message);
    }
  };

  const [editingUserId, setEditingUserId] = React.useState<string | null>(null);
  const [editUserData, setEditUserData] = React.useState<Partial<User>>({});
  const [depositTransferAmount, setDepositTransferAmount] = React.useState<string>("");
  const [editingWithdrawalId, setEditingWithdrawalId] = React.useState<
    string | null
  >(null);
  const [editWithdrawalData, setEditWithdrawalData] = React.useState<
    Partial<WithdrawalRequest>
  >({});
  const [searchTerm, setSearchTerm] = React.useState("");
  const [supportSearch, setSupportSearch] = React.useState("");
  const [selectedTicketId, setSelectedTicketId] = React.useState<string | null>(
    null,
  );
  const [ticketMessage, setTicketMessage] = React.useState("");
  const [depositSearch, setDepositSearch] = React.useState("");
  const [withdrawalSearch, setWithdrawalSearch] = React.useState("");
  const [captchaSearch, setCaptchaSearch] = React.useState("");
  const [captchaRewardRate, setCaptchaRewardRate] = React.useState("");

  React.useEffect(() => {
    if (appSettings?.captchaReward !== undefined) {
      setCaptchaRewardRate(String(appSettings.captchaReward));
    } else {
      setCaptchaRewardRate("2.5");
    }
  }, [appSettings?.captchaReward]);
  const [showAddUser, setShowAddUser] = React.useState(false);
  const [newUserForm, setNewUserForm] = React.useState({
    phone: "",
    password: "",
    pin: "",
  });
  const [selectedDepositRequest, setSelectedDepositRequest] =
    React.useState<DepositRequest | null>(null);
  const [isFetchingBank, setIsFetchingBank] = React.useState(false);
  const [rejectionRequestId, setRejectionRequestId] = React.useState<
    string | null
  >(null);
  const [rejectionType, setRejectionType] = React.useState<
    "deposit" | "withdrawal" | "withdrawal_failed" | null
  >(null);
  const [rejectionReasonInput, setRejectionReasonInput] = React.useState("");
  const [successWithdrawalId, setSuccessWithdrawalId] = React.useState<
    string | null
  >(null);
  const [successUTR, setSuccessUTR] = React.useState("");
  const [editingAssetSymbol, setEditingAssetSymbol] = React.useState<
    string | null
  >(null);
  const [transferAmount, setTransferAmount] = React.useState<number>(0);
  const [taxPercent, setTaxPercent] = React.useState<number>(20);
  const [payingWithdrawalId, setPayingWithdrawalId] = React.useState<
    string | null
  >(null);
  const [adminAddAmount, setAdminAddAmount] = React.useState<number>(0);
  const [adminAddReason, setAdminAddReason] = React.useState<string>("");

  const getUPIUrl = (r: WithdrawalRequest, appPrefix?: string) => {
    const amount = r.receivedAmount;
    const name = r.bankDetails?.holderName || "";
    let pa = "";

    if (r.payoutMethod === "UPI" && r.bankDetails?.upiId) {
      pa = r.bankDetails.upiId;
    } else if (r.bankDetails) {
      pa = `${r.bankDetails.accountNumber}@${r.bankDetails.ifscCode}.ifsc.npci`;
    }

    const params = new URLSearchParams({
      pa: pa,
      pn: name,
      am: amount.toString(),
      cu: "INR",
      tn: `Payout Ref: ${r.id.slice(-8)}`,
    });

    const baseUrl = params.toString();
    if (appPrefix) return `${appPrefix}pay?${baseUrl}`;
    return `upi://pay?${baseUrl}`;
  };

  const handleConfirmSuccess = async () => {
    if (!successWithdrawalId || !successUTR) return;
    const res = await updateWithdrawalStatus(
      successWithdrawalId,
      WithdrawalStatus.SUCCESS,
      undefined,
      successUTR,
    );
    if (res && !res.success) {
      alert(`Error approving withdrawal: ${res.error}`);
    } else {
      alert("Withdrawal approved successfully!");
    }
    setSuccessWithdrawalId(null);
    setSuccessUTR("");
  };

  const fetchBankData = async (
    ifsc: string,
    callback: (data: { bank: string; branch: string }) => void,
  ) => {
    if (ifsc.length !== 11) return;

    setIsFetchingBank(true);
    try {
      const response = await fetch(
        `https://ifsc.razorpay.com/${ifsc.toUpperCase()}`,
      );
      if (response.ok) {
        const data = await response.json();
        callback({
          bank: data.BANK || "",
          branch: data.BRANCH || "",
        });
      }
    } catch (error) {
      console.error("Error fetching bank details:", error);
    } finally {
      setIsFetchingBank(false);
    }
  };

  // Promo Code State
  const [pCode, setPCode] = React.useState("");
  const [pAmount, setPAmount] = React.useState(0);
  const [pIsRandom, setPIsRandom] = React.useState(false);
  const [pMinAmount, setPMinAmount] = React.useState(0);
  const [pMaxAmount, setPMaxAmount] = React.useState(0);
  const [pMinVipLevel, setPMinVipLevel] = React.useState(0);
  const [pMaxClaims, setPMaxClaims] = React.useState(1);
  const [pExpiresAt, setPExpiresAt] = React.useState("");
  const [pError, setPError] = React.useState("");
  const [pSuccess, setPSuccess] = React.useState("");

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setPError("");
    setPSuccess("");

    if (
      !pCode ||
      (pAmount <= 0 && !pIsRandom) ||
      pMaxClaims <= 0 ||
      !pExpiresAt
    ) {
      setPError("Please fill all fields correctly, including expiration date");
      return;
    }

    if (
      pIsRandom &&
      (pMinAmount <= 0 || pMaxAmount <= 0 || pMinAmount >= pMaxAmount)
    ) {
      setPError("Invalid random range. Min must be < Max and both > 0");
      return;
    }

    const res = await createPromoCode(
      pCode,
      pAmount,
      pMaxClaims,
      pExpiresAt,
      pIsRandom,
      pMinAmount,
      pMaxAmount,
      pMinVipLevel,
    );
    if (res.success) {
      setPSuccess("Promo code created successfully!");
      setPCode("");
      setPAmount(0);
      setPIsRandom(false);
      setPMinAmount(0);
      setPMaxAmount(0);
      setPMinVipLevel(0);
      setPMaxClaims(1);
    } else {
      setPError(res.error || "Failed to create promo code");
    }
  };

  // Redeem Code State
  const [rCode, setRCode] = React.useState("");
  const [rAmount, setRAmount] = React.useState(0);
  const [rIsRandom, setRIsRandom] = React.useState(false);
  const [rMinAmount, setRMinAmount] = React.useState(0);
  const [rMaxAmount, setRMaxAmount] = React.useState(0);
  const [rMinVipLevel, setRMinVipLevel] = React.useState(0);
  const [rMaxClaims, setRMaxClaims] = React.useState(1);
  const [rExpiresAt, setRExpiresAt] = React.useState("");
  const [rError, setRError] = React.useState("");
  const [rSuccess, setRSuccess] = React.useState("");

  const handleCreateRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setRError("");
    setRSuccess("");

    if (
      !rCode ||
      (rAmount <= 0 && !rIsRandom) ||
      rMaxClaims <= 0 ||
      !rExpiresAt
    ) {
      setRError("Please fill all fields correctly");
      return;
    }

    if (
      rIsRandom &&
      (rMinAmount <= 0 || rMaxAmount <= 0 || rMinAmount >= rMaxAmount)
    ) {
      setRError("Invalid random range. Min must be < Max and both > 0");
      return;
    }

    const res = await createRedeemCode(
      rCode,
      rAmount,
      rMaxClaims,
      rExpiresAt,
      rIsRandom,
      rMinAmount,
      rMaxAmount,
      rMinVipLevel,
    );
    if (res.success) {
      setRSuccess("Redeem code minted successfully!");
      setRCode("");
      setRAmount(0);
      setRIsRandom(false);
      setRMinAmount(0);
      setRMaxAmount(0);
      setRMinVipLevel(0);
      setRMaxClaims(1);
      setRExpiresAt("");
    } else {
      setRError(res.error || "Failed to mint redeem code");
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
      setNewAsset({
        symbol: "",
        name: "",
        price: 0,
        dailyIncome: 0,
        maxQuantity: 1,
        change24h: 0,
        type: "Growth",
      });
    }
  };

  const handleUpdateWithdrawal = (id: string) => {
    updateWithdrawalRequest(id, editWithdrawalData);
    setEditingWithdrawalId(null);
  };

  const handleConfirmRejection = async () => {
    if (!rejectionRequestId || !rejectionType) return;

    let res;
    if (rejectionType === "deposit") {
      res = await rejectDeposit(rejectionRequestId, rejectionReasonInput);
    } else if (rejectionType === "withdrawal_failed") {
      res = await updateWithdrawalStatus(
        rejectionRequestId,
        WithdrawalStatus.FAILED,
        rejectionReasonInput,
      );
    } else {
      res = await updateWithdrawalStatus(
        rejectionRequestId,
        WithdrawalStatus.REJECTED,
        rejectionReasonInput,
      );
    }

    if (res && !res.success) {
      alert(`Error rejecting request: ${res.error}`);
    } else {
      alert(`${
        rejectionType === "deposit"
          ? "Deposit"
          : rejectionType === "withdrawal_failed"
          ? "Withdrawal Failure"
          : "Withdrawal"
      } request processed successfully!`);
    }

    setRejectionRequestId(null);
    setRejectionType(null);
    setRejectionReasonInput("");
  };

  const filterDeposits = (requests: DepositRequest[]) => {
    if (!depositSearch) return requests;
    const query = depositSearch.toLowerCase().trim();
    const cleanQuery = query.replace(/\s+/g, '').replace(/^sn/, '');
    return requests.filter((r) => {
      const user = findUserByIdOrAlias(allUsers, r.userId);
      const serialNum = getSerialNumber(r).toLowerCase();
      return (
        (r.id || "").toLowerCase().includes(query) ||
        (r.utr || "").toLowerCase().includes(query) ||
        (user?.phone || "").toLowerCase().includes(query) ||
        serialNum.includes(cleanQuery) ||
        `sn${serialNum}`.includes(cleanQuery)
      );
    });
  };

  const filterWithdrawals = (requests: WithdrawalRequest[]) => {
    if (!withdrawalSearch) return requests;
    const query = withdrawalSearch.toLowerCase().trim();
    const cleanQuery = query.replace(/\s+/g, '').replace(/^sn/, '');
    return requests.filter((r) => {
      const user = findUserByIdOrAlias(allUsers, r.userId);
      const serialNum = getSerialNumber(r).toLowerCase();
      return (
        (r.id || "").toLowerCase().includes(query) ||
        (r.bankDetails?.holderName || "").toLowerCase().includes(query) ||
        (r.bankDetails?.accountNumber || "").toLowerCase().includes(query) ||
        (r.bankDetails?.upiId || "").toLowerCase().includes(query) ||
        (user?.phone || "").toLowerCase().includes(query) ||
        serialNum.includes(cleanQuery) ||
        `sn${serialNum}`.includes(cleanQuery)
      );
    });
  };

  const handleSendMessage = (ticketId: string) => {
    if (!ticketMessage.trim()) return;
    addSupportMessage(ticketId, ticketMessage, false); // Admin message is not AI
    setTicketMessage("");
  };

  const pendingDeposits = filterDeposits(
    (depositRequests || []).filter((r) => r.status === DepositStatus.PENDING),
  ).sort((a, b) => getSafeTime(b.date) - getSafeTime(a.date));
  const successDeposits = filterDeposits(
    (depositRequests || []).filter((r) => r.status === DepositStatus.SUCCESS),
  ).sort((a, b) => getSafeTime(b.date) - getSafeTime(a.date));
  const rejectedDeposits = filterDeposits(
    (depositRequests || []).filter(
      (r) =>
        r.status === DepositStatus.REJECTED ||
        r.status === DepositStatus.FAILED,
    ),
  ).sort((a, b) => getSafeTime(b.date) - getSafeTime(a.date));
  const pendingWithdrawals = filterWithdrawals(
    (withdrawalRequests || []).filter(
      (r) =>
        r.status === WithdrawalStatus.PENDING ||
        r.status === WithdrawalStatus.PROCESSING ||
        r.status === WithdrawalStatus.BANK_PROCESSING,
    ),
  ).sort((a, b) => getSafeTime(b.date) - getSafeTime(a.date));
  const successWithdrawals = filterWithdrawals(
    (withdrawalRequests || []).filter(
      (r) => r.status === WithdrawalStatus.SUCCESS,
    ),
  ).sort((a, b) => getSafeTime(b.date) - getSafeTime(a.date));
  const rejectedWithdrawals = filterWithdrawals(
    (withdrawalRequests || []).filter(
      (r) =>
        r.status === WithdrawalStatus.REJECTED ||
        r.status === WithdrawalStatus.FAILED,
    ),
  ).sort((a, b) => getSafeTime(b.date) - getSafeTime(a.date));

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
      <div className="flex flex-col lg:flex-row gap-8 text-gray-900 font-sans min-h-[900px] w-full">
        {/* Mobile Menu Toggle */}
        <div className="lg:hidden flex items-center justify-between bg-[#0B1528] p-4 rounded-2xl text-white w-full">
          <div className="flex items-center gap-3">
            <span className="font-extrabold text-xl tracking-tight text-white">25K Demo</span>
            <span className="text-[10px] uppercase bg-blue-600 text-white px-2 py-0.5 rounded-full font-black">Admin</span>
          </div>
          <button
            onClick={() => {
              const menu = document.getElementById("admin-sidebar-menu");
              if (menu) menu.classList.toggle("hidden");
            }}
            className="p-2 bg-white/10 rounded-lg"
          >
            <Menu size={20} />
          </button>
        </div>

        {/* Admin Sidebar */}
        <aside
          id="admin-sidebar-menu"
          className="hidden lg:flex w-full lg:w-72 bg-[#0B1528] text-white flex-col rounded-[32px] p-6 shadow-2xl shrink-0 border border-slate-800"
        >
          <div className="mb-8 p-2">
            <div className="flex items-center gap-3">
              <h2 className="text-2xl font-black tracking-tight text-white font-sans">25K Demo</h2>
              <span className="text-[10px] font-black uppercase tracking-wider bg-blue-600 text-white px-2.5 py-0.5 rounded-full">Admin</span>
            </div>
            <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider mt-1.5">Admin Control Panel</p>
          </div>

          <nav className="space-y-1 flex-1">
            <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-3 mb-2 mt-4">Main Menu</p>
            {[
              { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
              { id: "deposits", label: "Recharge Requests", icon: ArrowDownLeft, count: pendingDeposits.length },
              { id: "withdrawals", label: "Withdrawals", icon: CreditCard, count: pendingWithdrawals.length },
              { id: "users", label: "All Users", icon: Users, count: (allUsers || []).length },
              { id: "kyc", label: "Bank KYC", icon: Landmark, count: (allUsers || []).filter(u => u.bankDetails && u.bankDetails.accountNumber).length },
              { id: "assets", label: "Products", icon: Package, count: (marketAssets || []).length },
              { id: "orders", label: "Orders", icon: ShoppingCart, count: (allUsers || []).reduce((acc, u) => acc + (u?.investments || []).length, 0) },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id as any);
                    const menu = document.getElementById("admin-sidebar-menu");
                    if (menu && window.innerWidth < 1024) menu.classList.add("hidden");
                  }}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all font-semibold text-sm ${isActive ? "bg-blue-600 text-white shadow-lg shadow-blue-500/20" : "text-slate-300 hover:bg-slate-800/60 hover:text-white"}`}
                >
                  <div className="flex items-center gap-3">
                    <Icon size={18} />
                    <span>{tab.label}</span>
                  </div>
                  {tab.count !== undefined && tab.count > 0 && (
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${isActive ? "bg-white/20 text-white" : "bg-slate-800 text-slate-300"}`}>
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}

            <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-3 mb-2 mt-6">System Tools</p>
            {[
              { id: "promos", label: "Promo Codes", icon: ArrowRight, count: (promoCodes || []).length },
              { id: "redeems", label: "Redeem Codes", icon: Gift, count: (redeemCodes || []).length },
              { id: "complaints", label: "User Complaints", icon: AlertTriangle, count: (complaints || []).filter((c) => c.status === "PENDING").length },
              { id: "support", label: "Support Tickets", icon: HelpCircle, count: (supportTickets || []).filter((t) => t.status !== "CLOSED").length },
              { id: "notifications", label: "Notifications", icon: Bell },
              { id: "captcha", label: "Captcha Settings", icon: Keyboard },
              { id: "settings", label: "Settings", icon: Settings },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id as any);
                    const menu = document.getElementById("admin-sidebar-menu");
                    if (menu && window.innerWidth < 1024) menu.classList.add("hidden");
                  }}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all font-semibold text-sm ${isActive ? "bg-blue-600 text-white shadow-lg shadow-blue-500/20" : "text-slate-300 hover:bg-slate-800/60 hover:text-white"}`}
                >
                  <div className="flex items-center gap-3">
                    <Icon size={18} />
                    <span>{tab.label}</span>
                  </div>
                  {tab.count !== undefined && tab.count > 0 && (
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${isActive ? "bg-white/20 text-white" : "bg-slate-800 text-slate-300"}`}>
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-8 pt-4 border-t border-slate-800 text-center text-[10px] text-slate-500 font-semibold uppercase tracking-[0.2em]">
            Super Admin Console
          </div>
        </aside>

        {/* Main Admin Content Container */}
        <div className="flex-1 min-w-0 bg-white border border-slate-100 p-6 lg:p-8 rounded-[32px] shadow-sm">
          {/* Firestore Database Quota Warning Banner */}
          {isDatabaseOffline && (
            <div className="mb-6 p-5 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col sm:flex-row gap-4 items-start text-amber-900 font-sans shadow-sm">
              <div className="p-2.5 bg-amber-100 rounded-xl text-amber-700 shrink-0 mt-0.5 animate-pulse">
                <AlertTriangle size={24} />
              </div>
              <div className="space-y-1.5">
                <h4 className="text-base font-bold tracking-tight text-amber-950">⚠️ Firestore Daily Quota Exceeded (Failover Mode Active)</h4>
                <p className="text-xs font-semibold leading-relaxed text-amber-800">
                  The application has hit the <strong>Firebase Free Tier daily limit of 50,000 read/write units</strong>. 
                  To prevent any platform disruption, we have automatically activated the <strong>High Availability Failover Mode</strong>.
                </p>
                <p className="text-xs font-medium leading-relaxed text-amber-700">
                  💡 <strong>Your real users and data are 100% safe!</strong> All registered users and their balances are saved securely in Firestore, but they cannot be retrieved until the quota limit resets. Currently, only the <strong>{allUsers.length}</strong> cached offline fallback users are shown. Once the quota resets (at midnight Pacific Time / daily cycle, or if you upgrade to Pay-As-You-Go/Blaze plan in your Firebase console to remove all limits), <strong>all your original users will instantly restore and display here automatically!</strong>
                </p>
                <div className="pt-1.5 flex flex-wrap gap-2">
                  <a 
                    href="https://console.firebase.google.com/" 
                    target="_blank" 
                    rel="noreferrer" 
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-1.5 rounded-lg shadow-sm transition-all"
                  >
                    Open Firebase Console <ExternalLink size={12} />
                  </a>
                  <button 
                    onClick={() => window.location.reload()} 
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-white border border-amber-300 hover:bg-amber-100 text-amber-800 px-3.5 py-1.5 rounded-lg transition-all"
                  >
                    Check Online Status <RefreshCw size={12} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === "dashboard" && (
            <div className="space-y-8">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h1 className="text-2xl font-black text-slate-900 tracking-tight">Admin Dashboard</h1>
                  <p className="text-xs text-slate-400 font-semibold mt-1">Platform overview and general statistics</p>
                </div>
                <div className="bg-slate-50 border border-slate-100 px-3.5 py-1.5 text-slate-500 rounded-full flex items-center gap-1.5 text-xs font-bold shadow-sm">
                  <ShieldCheck size={14} className="text-blue-600" />
                  <span>🛡️ Super Admin</span>
                </div>
              </div>

              {/* Top Stat Cards (3 grid) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Total Deposit Balance */}
                <div className="bg-gradient-to-br from-blue-600 to-blue-700 text-white rounded-2xl p-6 shadow-xl shadow-blue-500/10">
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-xs uppercase font-bold tracking-wider text-blue-100">Total Deposit Balance</p>
                    <div className="p-2 bg-white/10 rounded-xl">
                      <ArrowDownLeft size={18} className="text-blue-100" />
                    </div>
                  </div>
                  <h3 className="text-3xl font-black">
                    ₹{(allUsers || []).reduce((acc, u) => acc + (u?.balance || 0), 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </h3>
                  <p className="text-[10px] font-bold text-blue-200 uppercase mt-4 tracking-wider">All User Cash Balances</p>
                </div>

                {/* Total Invested Balance */}
                <div className="bg-gradient-to-br from-emerald-600 to-emerald-700 text-white rounded-2xl p-6 shadow-xl shadow-emerald-500/10">
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-xs uppercase font-bold tracking-wider text-emerald-100">Total Invested Balance</p>
                    <div className="p-2 bg-white/10 rounded-xl">
                      <Zap size={18} className="text-emerald-100" />
                    </div>
                  </div>
                  <h3 className="text-3xl font-black">
                    ₹{platformStats.totalInvested.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </h3>
                  <p className="text-[10px] font-bold text-emerald-200 uppercase mt-4 tracking-wider">Active Portfolio Valuations</p>
                </div>

                {/* Total Earning Balance */}
                <div className="bg-gradient-to-br from-amber-600 to-amber-700 text-white rounded-2xl p-6 shadow-xl shadow-amber-500/10">
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-xs uppercase font-bold tracking-wider text-amber-100">Total Earning Balance</p>
                    <div className="p-2 bg-white/10 rounded-xl">
                      <Gift size={18} className="text-amber-100" />
                    </div>
                  </div>
                  <h3 className="text-3xl font-black">
                    ₹{((allUsers || []).reduce((acc, u) => acc + (u?.captchaEarnings || 0) + (u?.investments || []).reduce((sum, inv) => sum + (inv.withdrawnEarnings || 0), 0), 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </h3>
                  <p className="text-[10px] font-bold text-amber-200 uppercase mt-4 tracking-wider">Disbursed User Rewards & Yields</p>
                </div>
              </div>

              {/* Second Row Cards (4 grid) */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {/* Total Users */}
                <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm flex items-center justify-between">
                  <div>
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Total Users</p>
                    <h4 className="text-2xl font-black text-slate-900 mt-1">{(allUsers || []).length}</h4>
                  </div>
                  <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
                    <Users size={18} />
                  </div>
                </div>

                {/* Active Orders */}
                <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm flex items-center justify-between">
                  <div>
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Active Orders</p>
                    <h4 className="text-2xl font-black text-slate-900 mt-1">
                      {(allUsers || []).reduce((acc, u) => acc + (u?.investments || []).length, 0)}
                    </h4>
                  </div>
                  <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
                    <ShoppingCart size={18} />
                  </div>
                </div>

                {/* Pending Recharge */}
                <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm flex items-center justify-between">
                  <div>
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Pending Recharge</p>
                    <h4 className="text-2xl font-black text-slate-900 mt-1">{pendingDeposits.length}</h4>
                  </div>
                  <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
                    <ArrowDownLeft size={18} />
                  </div>
                </div>

                {/* Total Revenue */}
                <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm flex items-center justify-between">
                  <div>
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Total Revenue</p>
                    <h4 className="text-2xl font-black text-slate-900 mt-1">
                      ₹{Math.round(platformStats.totalDeposit).toLocaleString()}
                    </h4>
                  </div>
                  <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
                    <CreditCard size={18} />
                  </div>
                </div>
              </div>

              {/* Third Row Panels (2-column layout) */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Recent Activities */}
                <div className="lg:col-span-2 bg-white border border-slate-100 rounded-2xl p-6 shadow-sm">
                  <div className="flex items-center gap-2 border-b border-slate-50 pb-4 mb-4">
                    <Bell size={16} className="text-blue-600" />
                    <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">Recent Activities</h3>
                  </div>
                  <div className="space-y-4">
                    {(() => {
                      const combined: any[] = [];
                      (depositRequests || []).forEach(r => combined.push({ ...r, type: 'recharge' }));
                      (withdrawalRequests || []).forEach(r => combined.push({ ...r, type: 'withdrawal' }));
                      
                      return combined
                        .sort((a, b) => getSafeTime(b.date) - getSafeTime(a.date))
                        .slice(0, 5)
                        .map((item, index) => {
                          const isRecharge = item.type === 'recharge';
                          let statusText = 'Pending';
                          let badgeColor = 'bg-amber-50 text-amber-600 border border-amber-100';
                          
                          if (item.status === 'SUCCESS') {
                            statusText = isRecharge ? 'Approved' : 'Completed';
                            badgeColor = isRecharge ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-sky-50 text-sky-600 border border-sky-100';
                          } else if (item.status === 'REJECTED' || item.status === 'FAILED') {
                            statusText = 'Rejected';
                            badgeColor = 'bg-rose-50 text-rose-600 border border-rose-100';
                          }

                          return (
                            <div key={index} className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-100/60 hover:bg-slate-100/40 transition-colors">
                              <div className="flex items-center gap-3">
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isRecharge ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                                  {isRecharge ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
                                </div>
                                <div>
                                  <p className="text-sm font-bold text-slate-900">
                                    {isRecharge ? 'Recharge Request' : 'Withdraw Request'}
                                  </p>
                                  <p className="text-[10px] text-slate-400 font-semibold mt-0.5">
                                    {isRecharge ? `UTR: ${item.utr}` : `${item.bankDetails?.upiId || item.bankDetails?.holderName || 'Payout'}`}
                                  </p>
                                </div>
                              </div>
                              <div className="text-right">
                                <p className="text-sm font-black text-slate-900">₹{(item.amount || 0).toLocaleString()}</p>
                                <span className={`inline-block text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full mt-1.5 ${badgeColor}`}>
                                  {statusText}
                                </span>
                              </div>
                            </div>
                          );
                        });
                    })()}
                    {((depositRequests || []).length === 0 && (withdrawalRequests || []).length === 0) && (
                      <div className="text-center py-10 text-slate-400 font-semibold text-sm">No recent activities found</div>
                    )}
                  </div>
                </div>

                {/* Quick Stats */}
                <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 border-b border-slate-50 pb-4 mb-4">
                      <Zap size={16} className="text-emerald-500" />
                      <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">Quick Stats</h3>
                    </div>
                    <div className="space-y-4">
                      {[
                        { label: "Products", value: (marketAssets || []).length },
                        { label: "Pending Withdrawals", value: pendingWithdrawals.length },
                        { label: "Pending KYC", value: (allUsers || []).filter(u => u.bankDetails && u.bankDetails.accountNumber).length },
                        { label: "Total Orders", value: (allUsers || []).reduce((acc, u) => acc + (u?.investments || []).length, 0) },
                      ].map((stat, i) => (
                        <div key={i} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-none">
                          <span className="text-sm font-semibold text-slate-500">{stat.label}:</span>
                          <span className="text-sm font-black text-slate-900 bg-slate-50 border border-slate-100 px-2.5 py-0.5 rounded-md">{stat.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-8 pt-6 border-t border-slate-100 space-y-3">
                    <button
                      onClick={handleManualIncome}
                      className="w-full flex items-center justify-center gap-2 bg-emerald-50 text-emerald-600 border border-emerald-100 py-3.5 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-emerald-600 hover:text-white transition-all active:scale-95"
                    >
                      <RotateCcw size={14} />
                      Force Credit Income
                    </button>
                    <button
                      onClick={() => {
                        if (confirm("Are you sure you want to reset the entire system? This will clear all transactions, balance, and portfolios.")) {
                          resetSystem();
                        }
                      }}
                      className="w-full flex items-center justify-center gap-2 bg-rose-50 text-rose-600 border border-rose-100 py-3.5 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-rose-600 hover:text-white transition-all active:scale-95"
                    >
                      <Trash2 size={14} />
                      Purge Database
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "kyc" && (
            <div className="space-y-6">
              <div className="border-b border-slate-100 pb-4">
                <h1 className="text-2xl font-black text-slate-900 tracking-tight">Bank KYC Management</h1>
                <p className="text-xs text-slate-400 font-semibold mt-1">Manage, verify, or unlock/reset bank details bound by users</p>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-100 shadow-sm">
                <table className="w-full text-left border-collapse bg-white">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100 text-[10px] font-black uppercase tracking-wider text-slate-400">
                      <th className="p-4">User Phone</th>
                      <th className="p-4">Holder Name</th>
                      <th className="p-4">Bank Name</th>
                      <th className="p-4">A/C Number</th>
                      <th className="p-4">IFSC Code</th>
                      <th className="p-4">UPI ID</th>
                      <th className="p-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {(allUsers || [])
                      .filter((u) => u.bankDetails)
                      .map((user) => (
                        <tr key={user.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="p-4 font-black text-slate-900">{user.phone}</td>
                          <td className="p-4 font-bold text-slate-700">{user.bankDetails?.holderName || 'N/A'}</td>
                          <td className="p-4 font-semibold text-slate-600">{user.bankDetails?.bankName || 'N/A'}</td>
                          <td className="p-4 font-mono font-medium text-slate-600">{user.bankDetails?.accountNumber || 'N/A'}</td>
                          <td className="p-4 font-mono font-medium text-slate-600">{user.bankDetails?.ifscCode || 'N/A'}</td>
                          <td className="p-4 font-semibold text-blue-600">{user.bankDetails?.upiId || 'N/A'}</td>
                          <td className="p-4 text-center">
                            <button
                              onClick={async () => {
                                if (confirm(`Are you sure you want to clear/unlock bank details for user ${user.phone}? This allows the user to re-bind their details.`)) {
                                  try {
                                    await updateUser(user.id, { bankDetails: null });
                                    alert(`Bank details cleared successfully for ${user.phone}`);
                                  } catch (err: any) {
                                    alert(`Failed to clear bank details: ${err?.message || 'Error'}`);
                                  }
                                }
                              }}
                              className="bg-rose-50 text-rose-600 border border-rose-100 hover:bg-rose-600 hover:text-white px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-all"
                            >
                              Reset KYC
                            </button>
                          </td>
                        </tr>
                      ))}
                    {(allUsers || []).filter((u) => u.bankDetails).length === 0 && (
                      <tr>
                        <td colSpan={7} className="p-10 text-center text-slate-400 font-semibold">
                          No users with bound bank card / KYC details found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "orders" && (
            <div className="space-y-6">
              <div className="border-b border-slate-100 pb-4">
                <h1 className="text-2xl font-black text-slate-900 tracking-tight">All Active Investment Orders</h1>
                <p className="text-xs text-slate-400 font-semibold mt-1">Real-time status of active device purchases and portfolios across all users</p>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-100 shadow-sm">
                <table className="w-full text-left border-collapse bg-white">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100 text-[10px] font-black uppercase tracking-wider text-slate-400">
                      <th className="p-4">User Phone</th>
                      <th className="p-4">Product Name</th>
                      <th className="p-4">Investment Capital</th>
                      <th className="p-4">Daily Yield</th>
                      <th className="p-4">Purchased On</th>
                      <th className="p-4">Duration</th>
                      <th className="p-4 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {(() => {
                      const ordersList: any[] = [];
                      (allUsers || []).forEach(u => {
                        (u.investments || []).forEach((inv, index) => {
                          ordersList.push({
                            id: `${u.id}-${index}`,
                            phone: u.phone,
                            name: inv.name,
                            price: inv.averagePrice * inv.shares,
                            dailyIncome: inv.dailyIncome,
                            date: inv.startDate,
                            validity: inv.validityDays || 0,
                          });
                        });
                      });
                      return ordersList;
                    })().map((order) => {
                      const daysElapsed = Math.floor((getSafeTime(new Date().toISOString()) - getSafeTime(order.date)) / (1000 * 60 * 60 * 24));
                      const isExpired = order.validity > 0 && daysElapsed >= order.validity;

                      return (
                        <tr key={order.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="p-4 font-black text-slate-900">{order.phone}</td>
                          <td className="p-4 font-bold text-slate-700">
                            <div className="flex items-center gap-2">
                              <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                              <span>{order.name}</span>
                            </div>
                          </td>
                          <td className="p-4 font-black text-slate-900">₹{(order.price || 0).toLocaleString()}</td>
                          <td className="p-4 font-black text-emerald-600">₹{(order.dailyIncome || 0).toLocaleString()} / day</td>
                          <td className="p-4 font-mono text-slate-500 font-medium">{new Date(order.date).toLocaleDateString()}</td>
                          <td className="p-4 text-slate-600 font-semibold">
                            {order.validity > 0 ? `${daysElapsed} / ${order.validity} Days` : 'Lifetime'}
                          </td>
                          <td className="p-4 text-center">
                            <span className={`inline-block text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full ${isExpired ? 'bg-rose-50 text-rose-600 border border-rose-100' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'}`}>
                              {isExpired ? 'Expired' : 'Active Yielding'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                    {(() => {
                      let totalCount = 0;
                      (allUsers || []).forEach(u => { totalCount += (u.investments || []).length; });
                      return totalCount;
                    })() === 0 && (
                      <tr>
                        <td colSpan={7} className="p-10 text-center text-slate-400 font-semibold">
                          No active device purchases / investment orders found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "deposits" ? (
        <div className="space-y-12 text-gray-900">
          {/* Search Bar & Export Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
            <div className="flex-1 bg-white border border-gray-100 p-2 rounded-3xl flex items-center gap-3 shadow-sm">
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
                  onClick={() => setDepositSearch("")}
                  className="px-4 py-2 text-[10px] font-black uppercase text-gray-400 hover:text-gray-900 transition-all"
                >
                  Clear
                </button>
              )}
            </div>
            <button
              onClick={exportDepositsToPDF}
              className="px-8 h-14 bg-rose-50 hover:bg-rose-100 border border-rose-100 text-rose-700 rounded-3xl text-xs font-black uppercase tracking-widest hover:scale-102 active:scale-98 transition-all flex items-center justify-center gap-3 shadow-md"
            >
              <Download size={18} />
              Export Deposits PDF
            </button>
          </div>

          {/* Pending Section */}
          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-amber-500/10 text-amber-500 rounded-2xl flex items-center justify-center shadow-inner border border-amber-500/20">
                  <RefreshCw size={24} className="animate-spin-slow" />
                </div>
                <div>
                  <h3 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-amber-600">
                    Pending Deposits
                  </h3>
                  <p className="text-[10px] uppercase font-black tracking-[0.2em] text-gray-400">
                    Needs Approval
                  </p>
                </div>
              </div>
              <span className="bg-amber-50 text-amber-600 text-[10px] font-black px-6 py-2 rounded-full border border-amber-100 shadow-sm">
                {pendingDeposits.length} PENDING
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
              {pendingDeposits.length === 0 ? (
                <div className="col-span-full p-32 border border-dashed border-gray-100 rounded-[56px] text-center bg-gray-50">
                  <ShieldCheck
                    size={64}
                    className="mx-auto mb-6 text-gray-200"
                  />
                  <p className="text-2xl font-serif font-black italic text-gray-400 uppercase tracking-tighter">
                    No Pending Deposits
                  </p>
                  <p className="text-[10px] font-black uppercase text-gray-300 tracking-widest mt-2">
                    All deposits are processed
                  </p>
                </div>
              ) : (
                [...pendingDeposits].map((request) => {
                  const user = findUserByIdOrAlias(allUsers, request.userId);
                  return (
                    <motion.div
                      layout
                      key={request.id}
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="bg-white border border-gray-100 rounded-[44px] overflow-hidden flex flex-col hover:shadow-xl transition-all group"
                    >
                      <div
                        onClick={() => setSelectedDepositRequest(request)}
                        className="aspect-[4/3] bg-gray-50 relative overflow-hidden cursor-zoom-in"
                      >
                        <img
                          src={request.screenshotUrl}
                          alt="Payment"
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-80 group-hover:opacity-60 transition-opacity"></div>
                        <div className="absolute top-6 left-6 bg-vivo-blue px-6 py-3 rounded-[20px] border border-white/20 flex items-center gap-3 shadow-xl">
                          <span className="text-lg font-serif font-black italic text-white">
                            ₹{(request.amount || 0).toLocaleString("en-IN")}
                          </span>
                        </div>
                      </div>
                      <div className="p-8 space-y-6 flex-1 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-4 mb-6">
                            <div>
                              <p className="text-[9px] font-black tracking-[0.2em] uppercase text-gray-400 mb-2">
                                Request ID
                              </p>
                              <div className="flex items-center gap-2">
                                <p className="text-lg font-black font-mono text-gray-900 bg-gray-50 px-4 py-2 rounded-[16px] w-fit shadow-inner">
                                  {request.id}
                                </p>
                                <button
                                  onClick={() => handleCopy(request.id)}
                                  className="p-3 bg-gray-50 hover:bg-vivo-blue hover:text-white rounded-[16px] transition-all text-gray-400"
                                >
                                  <Copy size={16} />
                                </button>
                                <button
                                  onClick={() => {
                                    if (confirm(`Are you sure you want to permanently delete deposit request ${request.id}? This is irreversible.`)) {
                                      deleteDepositRequest(request.id);
                                    }
                                  }}
                                  title="Delete Deposit Request"
                                  className="p-3 bg-gray-50 hover:bg-rose-600 hover:text-white rounded-[16px] transition-all text-rose-500 border border-rose-50 hover:border-transparent flex items-center justify-center shadow-sm"
                                >
                                  <Trash2 size={16} />
                                </button>
                                <button
                                  onClick={() => exportSingleTransactionToPDF(request, "deposit")}
                                  title="Download PDF Receipt"
                                  className="p-3 bg-blue-50 text-[#0a62ff] hover:bg-blue-600 hover:text-white border border-blue-100 rounded-[16px] transition-all flex items-center justify-center shadow-sm"
                                >
                                  <Download size={16} />
                                </button>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-[9px] font-black tracking-[0.2em] uppercase text-gray-400 mb-2">
                                User
                              </p>
                              <p className="text-base font-serif font-black italic text-gray-900 flex items-center gap-1.5 justify-end">
                                <span>{user?.phone || "Unknown"}</span>
                                {user && (
                                  <span className="text-[10px] bg-amber-50 text-amber-600 px-2 py-0.5 rounded border border-amber-100 font-mono font-black shadow-sm">VIP-{getUserVipLevel(user, allUsers)}</span>
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="bg-vivo-blue/5 p-5 rounded-[24px] border border-vivo-blue/10">
                            <p className="text-[9px] font-black tracking-[0.2em] uppercase text-vivo-blue/60 mb-2">
                              Payment Reference (UTR)
                            </p>
                            <p className="text-lg font-mono font-black tracking-tight text-gray-900">
                              {request.utr}
                            </p>
                          </div>
                        </div>

                        <div className="flex gap-4 pt-4">
                          <button
                            onClick={async () => {
                              const res = await approveDeposit(request.id);
                              if (res && !res.success) {
                                alert(`Error validating deposit: ${res.error}`);
                              } else {
                                alert("Deposit validated successfully!");
                              }
                            }}
                            className="flex-1 bg-emerald-600 text-white py-5 rounded-[24px] text-xs font-black uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-emerald-700 transition-all shadow-xl shadow-emerald-600/20 active:scale-95"
                          >
                            <Check size={18} /> Validate
                          </button>
                          <button
                            onClick={() => {
                              setRejectionRequestId(request.id);
                              setRejectionType("deposit");
                              setRejectionReasonInput("");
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
                  <h3 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-emerald-600">
                    Deposit History
                  </h3>
                  <p className="text-[10px] uppercase font-black tracking-[0.2em] text-gray-400">
                    Already approved deposits
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {successDeposits.length > 0 && (
                  <button
                    onClick={async () => {
                      if (
                        confirm(
                          `Are you sure you want to permanently clear all ${successDeposits.length} approved deposit history records from the database?`
                        )
                      ) {
                        try {
                          for (const req of successDeposits) {
                            await deleteDepositRequest(req.id);
                          }
                          addToast({
                            id: String(Date.now()),
                            type: "success",
                            title: "Deposit History Cleared",
                            message: "Successfully deleted all approved deposit records."
                          });
                        } catch (err) {
                          console.error("Failed to clear deposit history:", err);
                        }
                      }
                    }}
                    className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-100 text-[10px] font-black px-4 py-2 rounded-full shadow-sm transition-all cursor-pointer"
                  >
                    Clear History
                  </button>
                )}
                <span className="bg-emerald-50 text-emerald-600 text-[10px] font-black px-6 py-2 rounded-full border border-emerald-100 shadow-sm">
                  {successDeposits.length} APPROVED
                </span>
              </div>
            </div>

            <div className="bg-white border border-gray-100 rounded-[48px] overflow-hidden flex flex-col shadow-xl">
              <div
                ref={scrollRefDepositsSuccess}
                className="overflow-x-auto overflow-y-auto"
              >
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="px-10 py-8 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">
                        ID
                      </th>
                      <th className="px-10 py-8 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">
                        User
                      </th>
                      <th className="px-10 py-8 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">
                        UTR Proof
                      </th>
                      <th className="px-10 py-8 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">
                        Amount
                      </th>
                      <th className="px-10 py-8 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">
                        Timestamp
                      </th>
                      <th className="px-10 py-8 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">
                        Status
                      </th>
                      <th className="px-10 py-8 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">
                        Receipt
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 px-4">
                    {successDeposits.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-10 py-32 text-center text-gray-300 font-serif font-black italic text-2xl uppercase tracking-widest"
                        >
                          No History
                        </td>
                      </tr>
                    ) : (
                      [...successDeposits].map((req) => {
                        const user = findUserByIdOrAlias(allUsers, req.userId);
                        return (
                          <tr
                            key={req.id}
                            className="hover:bg-gray-50 transition-all group"
                          >
                            <td className="px-10 py-8">
                              <div className="flex items-center gap-3">
                                <span className="text-[12px] font-black font-mono text-gray-900 bg-gray-50 px-4 py-2 rounded-[12px] shadow-inner">
                                  {req.id}
                                </span>
                                <button
                                  onClick={() => handleCopy(req.id)}
                                  className="p-2 opacity-0 group-hover:opacity-100 bg-gray-50 hover:bg-vivo-blue hover:text-white rounded-[12px] transition-all text-gray-400"
                                >
                                  <Copy size={12} />
                                </button>
                                <button
                                  onClick={() => {
                                    if (confirm(`Are you sure you want to permanently delete approved deposit record ${req.id}? This is irreversible.`)) {
                                      deleteDepositRequest(req.id);
                                    }
                                  }}
                                  title="Delete Deposit Record"
                                  className="p-2 opacity-0 group-hover:opacity-100 bg-gray-50 hover:bg-rose-600 hover:text-white rounded-[12px] transition-all text-rose-500 border border-rose-50 hover:border-transparent flex items-center justify-center shadow-sm"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </td>
                            <td className="px-10 py-8">
                              <p className="text-sm font-serif font-black text-gray-900 italic flex items-center gap-1.5">
                                <span>{user?.phone || "ANONYMOUS"}</span>
                                {user && (
                                  <span className="text-[10px] bg-amber-50 text-amber-600 px-2 py-0.5 rounded border border-amber-100 font-mono font-black shadow-sm">VIP-{getUserVipLevel(user, allUsers)}</span>
                                )}
                              </p>
                              <p className="text-[9px] font-black uppercase text-gray-400 tracking-widest mt-1">
                                User ID: {req.userId.substring(0, 10)}
                              </p>
                            </td>
                            <td className="px-10 py-8 text-xs font-mono font-black text-indigo-600">
                              {req.utr}
                            </td>
                            <td className="px-10 py-8">
                              <p className="text-xl font-serif font-black italic text-gray-900">
                                ₹{(req.amount || 0).toLocaleString()}
                              </p>
                            </td>
                            <td className="px-10 py-8">
                              <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest leading-loose">
                                {new Date(getSafeTime(req.date)).toLocaleDateString()}
                                <br />
                                <span className="opacity-40 italic">
                                  {new Date(getSafeTime(req.date)).toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </span>
                              </p>
                            </td>
                            <td className="px-10 py-8">
                              <span className="text-[9px] font-black uppercase bg-emerald-50 text-emerald-600 px-4 py-1.5 rounded-full border border-emerald-100 tracking-widest">
                                Validated
                              </span>
                            </td>
                            <td className="px-10 py-8">
                              <button
                                onClick={() => exportSingleTransactionToPDF(req, "deposit")}
                                className="flex items-center gap-2 bg-blue-50 text-[#0a62ff] hover:bg-[#0a62ff] hover:text-white px-4 py-2 rounded-xl text-xs font-black uppercase tracking-tight duration-200 transition-all border border-blue-100 shadow-sm"
                                title="Download PDF Receipt"
                              >
                                <Download size={12} />
                                PDF
                              </button>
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
                  <h3 className="text-xl font-bold italic">
                    Rejected Protocol Initiatives
                  </h3>
                  <p className="text-[10px] uppercase font-bold opacity-30">
                    Failed or Denied Protocol Injections
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {rejectedDeposits.length > 0 && (
                  <button
                    onClick={async () => {
                      if (
                        confirm(
                          `Are you sure you want to permanently clear all ${rejectedDeposits.length} rejected/failed deposit history records from the database?`
                        )
                      ) {
                        try {
                          for (const req of rejectedDeposits) {
                            await deleteDepositRequest(req.id);
                          }
                          addToast({
                            id: String(Date.now()),
                            type: "success",
                            title: "Deposit History Cleared",
                            message: "Successfully deleted all rejected/failed deposit records."
                          });
                        } catch (err) {
                          console.error("Failed to clear deposit history:", err);
                        }
                      }
                    }}
                    className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-100 text-[10px] font-black px-4 py-2 rounded-full shadow-sm transition-all cursor-pointer"
                  >
                    Clear History
                  </button>
                )}
                <span className="bg-rose-50 text-rose-600 text-[10px] font-black px-4 py-1.5 rounded-full border border-rose-100">
                  {rejectedDeposits.length} REJECTED
                </span>
              </div>
            </div>

            <div className="bg-white border border-[#E5E5E5] rounded-[40px] overflow-hidden flex flex-col shadow-sm">
              <div
                ref={scrollRefDepositsRejected}
                className="overflow-x-auto overflow-y-auto"
              >
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-[#F5F5F5]">
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest opacity-40">
                        ID
                      </th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest opacity-40">
                        User
                      </th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest opacity-40">
                        UTR Number
                      </th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest opacity-40">
                        Amount
                      </th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest opacity-40">
                        Reason
                      </th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest opacity-40">
                        Status
                      </th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest opacity-40">
                        Receipt
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F5F5F5]">
                    {rejectedDeposits.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-8 py-20 text-center opacity-20 italic"
                        >
                          No rejected deposits found
                        </td>
                      </tr>
                    ) : (
                      [...rejectedDeposits].map((req) => {
                        const user = findUserByIdOrAlias(allUsers, req.userId);
                        return (
                          <tr
                            key={req.id}
                            className="hover:bg-[#FAFAFA] transition-all"
                          >
                            <td className="px-4 sm:px-8 py-4">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-black font-mono text-[#141414] bg-[#F5F5F5] px-3 py-1 rounded-lg">
                                  ID: {req.id}
                                </span>
                                <button
                                  onClick={() => handleCopy(req.id)}
                                  className="p-1.5 bg-[#F5F5F5] hover:bg-[#E5E5E5] rounded-lg transition-all text-[#141414]"
                                >
                                  <Copy size={10} />
                                </button>
                                <button
                                  onClick={() => {
                                    if (confirm(`Are you sure you want to permanently delete rejected deposit record ${req.id}? This is irreversible.`)) {
                                      deleteDepositRequest(req.id);
                                    }
                                  }}
                                  title="Delete Deposit Record"
                                  className="p-1.5 bg-[#F5F5F5] hover:bg-rose-600 hover:text-white rounded-lg transition-all text-rose-500 border border-rose-50 hover:border-transparent flex items-center justify-center shadow-sm"
                                >
                                  <Trash2 size={10} />
                                </button>
                              </div>
                            </td>
                            <td className="px-4 sm:px-8 py-4">
                              <p className="text-xs font-bold">
                                {user?.phone || "Unknown"}
                              </p>
                              <p className="text-[8px] opacity-30 font-mono">
                                {req.userId.substring(0, 8)}...
                              </p>
                            </td>
                            <td className="px-4 sm:px-8 py-4 text-xs font-mono font-bold">
                              {req.utr}
                            </td>
                            <td className="px-4 sm:px-8 py-4 text-sm font-black text-rose-300 italic">
                              ₹{(req.amount || 0).toLocaleString()}
                            </td>
                            <td className="px-4 sm:px-8 py-4">
                              <p className="text-[10px] font-bold text-rose-600 uppercase tracking-tight">
                                {req.rejectionReason || "No Reason Provided"}
                              </p>
                              <div className="mt-1">
                                <p className="text-[8px] opacity-40 leading-tight">
                                  {new Date(getSafeTime(req.date)).toLocaleDateString()}
                                </p>
                                <p className="text-[7px] font-black opacity-20 uppercase tracking-tighter">
                                  {new Date(getSafeTime(req.date)).toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </p>
                              </div>
                            </td>
                            <td className="px-4 sm:px-8 py-4">
                              <span className="text-[8px] font-black uppercase bg-rose-100 text-rose-600 px-2 py-1 rounded">
                                Rejected
                              </span>
                            </td>
                            <td className="px-4 sm:px-8 py-4">
                              <button
                                onClick={() => exportSingleTransactionToPDF(req, "deposit")}
                                className="flex items-center gap-1.5 bg-blue-50 text-[#0a62ff] hover:bg-[#0a62ff] hover:text-white px-3 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-tight duration-200 transition-all border border-blue-100"
                                title="Download PDF Receipt"
                              >
                                <Download size={11} />
                                PDF
                              </button>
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
      ) : activeTab === "withdrawals" ? (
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
                onClick={() => setWithdrawalSearch("")}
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
                  <h3 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-amber-600">
                    Withdrawal Requests
                  </h3>
                  <p className="text-[10px] uppercase font-black tracking-[0.2em] text-gray-400">
                    Waiting for processing
                  </p>
                </div>
              </div>
              <span className="bg-amber-50 text-amber-600 text-[10px] font-black px-6 py-2 rounded-full border border-amber-100 shadow-sm">
                {pendingWithdrawals.length} PENDING
              </span>
            </div>

            <div className="bg-white border border-gray-100 rounded-[56px] overflow-hidden shadow-xl">
              <div className="divide-y divide-gray-100">
                {pendingWithdrawals.length === 0 ? (
                  <div className="p-32 text-center text-gray-200 bg-gray-50">
                    <CreditCard size={64} className="mx-auto mb-6 opacity-20" />
                    <p className="text-2xl font-serif font-black italic uppercase tracking-tighter">
                      Queue Empty
                    </p>
                    <p className="text-[10px] font-black uppercase opacity-20 tracking-widest mt-2">
                      All withdrawals are processed
                    </p>
                  </div>
                ) : (
                  [...pendingWithdrawals].map((r) => {
                    const user = findUserByIdOrAlias(allUsers, r.userId);
                    return (
                      <div
                        key={r.id}
                        className="p-10 flex flex-col xl:flex-row xl:items-center justify-between hover:bg-gray-50 transition-all text-gray-900 gap-10 group"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start gap-10 flex-1">
                          <div className="flex items-center gap-6">
                            <div className="w-16 h-16 rounded-[24px] flex items-center justify-center font-serif font-black italic text-xl shrink-0 bg-amber-50 text-amber-600 shadow-inner group-hover:bg-amber-100 transition-colors border border-amber-100">
                              {(user?.phone || "").slice(-3)}
                            </div>
                            <div>
                              <div className="flex flex-col">
                                <p className="text-2xl font-serif font-black italic tracking-tighter text-gray-900 flex items-center gap-2 flex-wrap">
                                  <span>{user?.phone || "HIDDEN_NODE"}</span>
                                  {user && (
                                    <span className="text-xs bg-amber-50 text-amber-600 px-3 py-1 rounded-full border border-amber-100 font-mono font-black shadow-sm flex items-center gap-1">
                                      <Sparkles size={12} className="animate-pulse" /> VIP-{getUserVipLevel(user, allUsers)}
                                    </span>
                                  )}
                                </p>
                                <div className="flex items-center gap-3 mt-2 flex-wrap">
                                  <span className="text-xs font-black font-mono text-[#0a62ff] bg-blue-50 px-4 py-1 rounded-[12px] shadow-inner tracking-tighter flex items-center gap-1.5">
                                    SN {getSerialNumber(r)}
                                    <button
                                      onClick={() => {
                                        navigator.clipboard.writeText(getSerialNumber(r));
                                        alert(`Copied Serial Number: ${getSerialNumber(r)}`);
                                      }}
                                      className="p-1 hover:bg-blue-100 rounded text-[#0a62ff] transition-all"
                                      title="Copy Serial Number"
                                    >
                                      <Copy size={10} />
                                    </button>
                                  </span>
                                  <span className="text-xs font-mono font-bold text-gray-400 bg-gray-50 px-3 py-1 rounded-[12px] flex items-center gap-1.5">
                                    ID: {r.id}
                                    <button
                                      onClick={() => handleCopy(r.id)}
                                      className="p-1 hover:bg-gray-200 rounded text-gray-500 transition-all"
                                      title="Copy System ID"
                                    >
                                      <Copy size={10} />
                                    </button>
                                  </span>
                                  <button
                                    onClick={() => {
                                      if (confirm(`Are you sure you want to permanently delete withdrawal request ${r.id}? This is irreversible.`)) {
                                        deleteWithdrawalRequest(r.id);
                                      }
                                    }}
                                    title="Delete Withdrawal Request"
                                    className="p-2 bg-gray-50 hover:bg-rose-600 hover:text-white rounded-[12px] transition-all text-rose-500 border border-rose-50 hover:border-transparent flex items-center justify-center shadow-sm"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                  <button
                                    onClick={() => exportSingleTransactionToPDF(r, "withdrawal")}
                                    title="Download PDF Receipt"
                                    className="p-2 bg-blue-50 text-[#0a62ff] hover:bg-blue-600 hover:text-white rounded-[12px] border border-blue-100 transition-all flex items-center justify-center shadow-sm"
                                  >
                                    <Download size={12} />
                                  </button>
                                </div>
                              </div>
                              <p className="text-[10px] text-gray-400 font-black uppercase tracking-[0.2em] mt-3">
                                {new Date(getSafeTime(r.date)).toLocaleString([], {
                                  dateStyle: "medium",
                                  timeStyle: "short",
                                })}
                              </p>
                            </div>
                          </div>

                          <div className="bg-gray-50 p-8 rounded-[36px] border border-gray-100 w-full xl:max-w-2xl">
                            <div className="flex items-center justify-between mb-6">
                              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">
                                Bank / UPI Details
                              </p>
                              <button
                                onClick={() => {
                                  setEditingWithdrawalId(r.id);
                                  setEditWithdrawalData({
                                    bankDetails: r.bankDetails,
                                    amount: r.amount,
                                  });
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
                                    <label className="text-[9px] font-black uppercase text-gray-500 ml-2">
                                      Holder Name
                                    </label>
                                    <input
                                      className="w-full bg-white border border-gray-100 rounded-2xl py-3 px-5 text-xs font-bold text-gray-900"
                                      placeholder="Holder Name"
                                      value={
                                        editWithdrawalData.bankDetails
                                          ?.holderName || ""
                                      }
                                      onChange={(e) =>
                                        setEditWithdrawalData({
                                          ...editWithdrawalData,
                                          bankDetails: {
                                            ...editWithdrawalData.bankDetails!,
                                            holderName: e.target.value,
                                          },
                                        })
                                      }
                                    />
                                  </div>
                                  <div className="space-y-2">
                                    <label className="text-[9px] font-black uppercase text-gray-500 ml-2">
                                      Bank Identity
                                    </label>
                                    <input
                                      className="w-full bg-white border border-gray-100 rounded-2xl py-3 px-5 text-xs font-bold text-gray-900"
                                      placeholder="Bank Name"
                                      value={
                                        editWithdrawalData.bankDetails
                                          ?.bankName || ""
                                      }
                                      onChange={(e) =>
                                        setEditWithdrawalData({
                                          ...editWithdrawalData,
                                          bankDetails: {
                                            ...editWithdrawalData.bankDetails!,
                                            bankName: e.target.value,
                                          },
                                        })
                                      }
                                    />
                                  </div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                  <div className="space-y-2">
                                    <label className="text-[9px] font-black uppercase text-gray-500 ml-2">
                                      Account Hash
                                    </label>
                                    <input
                                      className="w-full bg-white border border-gray-100 rounded-2xl py-3 px-5 text-xs font-bold font-mono text-gray-900"
                                      placeholder="Account"
                                      value={
                                        editWithdrawalData.bankDetails
                                          ?.accountNumber || ""
                                      }
                                      onChange={(e) =>
                                        setEditWithdrawalData({
                                          ...editWithdrawalData,
                                          bankDetails: {
                                            ...editWithdrawalData.bankDetails!,
                                            accountNumber: e.target.value,
                                          },
                                        })
                                      }
                                    />
                                  </div>
                                  <div className="space-y-2">
                                    <label className="text-[9px] font-black uppercase text-gray-500 ml-2">
                                      IFSC Protocol
                                    </label>
                                    <input
                                      className="w-full bg-white border border-gray-100 rounded-2xl py-3 px-5 text-xs font-bold uppercase text-gray-900"
                                      placeholder="IFSC"
                                      value={
                                        editWithdrawalData.bankDetails
                                          ?.ifscCode || ""
                                      }
                                      onChange={(e) =>
                                        setEditWithdrawalData({
                                          ...editWithdrawalData,
                                          bankDetails: {
                                            ...editWithdrawalData.bankDetails!,
                                            ifscCode:
                                              e.target.value.toUpperCase(),
                                          },
                                        })
                                      }
                                    />
                                  </div>
                                </div>
                                <div className="flex gap-4 pt-2">
                                  <button
                                    onClick={() => handleUpdateWithdrawal(r.id)}
                                    className="flex-1 bg-vivo-blue text-white py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] shadow-lg shadow-vivo-blue/20 active:scale-95 transition-all"
                                  >
                                    Write Overrides
                                  </button>
                                  <button
                                    onClick={() => setEditingWithdrawalId(null)}
                                    className="flex-1 bg-white border border-gray-100 text-gray-400 py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] active:scale-95 transition-all"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="grid grid-cols-2 sm:grid-cols-3 xl:flex xl:flex-wrap gap-8">
                                <div className="space-y-1">
                                  <p className="text-[9px] text-gray-400 uppercase font-black tracking-widest">
                                    Protocol
                                  </p>
                                  <p
                                    className={`text-sm font-black italic ${r.payoutMethod === "USDT" ? "text-emerald-600" : r.payoutMethod === "UPI" ? "text-indigo-600" : "text-gray-900"}`}
                                  >
                                    {r.payoutMethod || "BANK"}
                                  </p>
                                </div>
                                <div className="space-y-1">
                                  <p className="text-[9px] text-gray-400 uppercase font-black tracking-widest">
                                    Beneficiary
                                  </p>
                                  <p className="text-sm font-serif font-black italic truncate max-w-[140px] text-gray-900">
                                    {r.bankDetails?.holderName || "N/A"}
                                  </p>
                                </div>
                                {r.payoutMethod === "USDT" ? (
                                  <div className="space-y-1">
                                    <p className="text-[9px] text-gray-400 uppercase font-black tracking-widest">
                                      USDT Address (TRC-20)
                                    </p>
                                    <p className="text-sm font-black text-emerald-600 font-mono tracking-tighter">
                                      {r.bankDetails?.usdtAddress || "NOT_FOUND"}
                                    </p>
                                    {r.usdtAmount && (
                                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
                                        Qty: {r.usdtAmount} USDT (Rate: ₹{r.usdtRate})
                                      </p>
                                    )}
                                  </div>
                                ) : r.payoutMethod === "UPI" ? (
                                  <div className="space-y-1">
                                    <p className="text-[9px] text-gray-400 uppercase font-black tracking-widest">
                                      UPI ID
                                    </p>
                                    <p className="text-sm font-black text-indigo-600 font-mono tracking-tighter">
                                      {r.bankDetails?.upiId || "NOT_FOUND"}
                                    </p>
                                  </div>
                                ) : (
                                  <>
                                    <div className="space-y-1">
                                      <p className="text-[9px] text-gray-400 uppercase font-black tracking-widest">
                                        Bank Name
                                      </p>
                                      <p className="text-sm font-black truncate max-w-[140px] text-gray-900">
                                        {r.bankDetails?.bankName}
                                      </p>
                                    </div>
                                    <div className="space-y-1">
                                      <p className="text-[9px] text-gray-400 uppercase font-black tracking-widest">
                                        Account #
                                      </p>
                                      <p className="text-sm font-black font-mono tracking-tighter text-gray-900">
                                        {r.bankDetails?.accountNumber}
                                      </p>
                                    </div>
                                    <div className="space-y-1">
                                      <p className="text-[9px] text-gray-400 uppercase font-black tracking-widest">
                                        IFSC Code
                                      </p>
                                      <p className="text-sm font-black uppercase text-indigo-600">
                                        {r.bankDetails?.ifscCode}
                                      </p>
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
                            <p className="text-[10px] font-black tracking-[0.2em] uppercase text-emerald-600 mb-2 opacity-40">
                              Payout Amount
                            </p>
                            <div className="flex items-center gap-3">
                              <p className="text-4xl font-serif font-black italic text-emerald-600">
                                ₹
                                {(
                                  r.receivedAmount ||
                                  r.amount ||
                                  0
                                ).toLocaleString()}
                              </p>
                              <ShieldCheck
                                size={28}
                                className="text-emerald-600 animate-pulse"
                              />
                            </div>
                            <p className="text-[10px] font-bold text-gray-400 mt-3 uppercase tracking-widest">
                              Total Requested: ₹
                              {(r.amount || 0).toLocaleString()}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-4">
                            {(r.status === WithdrawalStatus.PENDING ||
                              r.status === WithdrawalStatus.PROCESSING ||
                              r.status ===
                                WithdrawalStatus.BANK_PROCESSING) && (
                              <div className="flex flex-col gap-2 relative">
                                <button
                                  onClick={() =>
                                    setPayingWithdrawalId(
                                      payingWithdrawalId === r.id ? null : r.id,
                                    )
                                  }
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
                                    <p className="text-[9px] font-black uppercase text-gray-400 mb-2 px-4">
                                      Redirect to UPI App
                                    </p>
                                    <button
                                      onClick={() => {
                                        window.open(
                                          getUPIUrl(r, "phonepe://"),
                                          "_blank",
                                        );
                                        setPayingWithdrawalId(null);
                                      }}
                                      className="flex items-center gap-4 p-4 hover:bg-gray-50 rounded-2xl transition-all text-xs font-black text-gray-900 group"
                                    >
                                      <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                                        P
                                      </div>
                                      PhonePe
                                    </button>
                                    <button
                                      onClick={() => {
                                        window.open(
                                          getUPIUrl(r, "paytmmp://"),
                                          "_blank",
                                        );
                                        setPayingWithdrawalId(null);
                                      }}
                                      className="flex items-center gap-4 p-4 hover:bg-gray-50 rounded-2xl transition-all text-xs font-black text-gray-900 group"
                                    >
                                      <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center group-hover:bg-blue-600 group-hover:text-white transition-colors">
                                        Pt
                                      </div>
                                      Paytm
                                    </button>
                                    <button
                                      onClick={() => {
                                        window.open(
                                          getUPIUrl(r, "fampay://"),
                                          "_blank",
                                        );
                                        setPayingWithdrawalId(null);
                                      }}
                                      className="flex items-center gap-4 p-4 hover:bg-gray-50 rounded-2xl transition-all text-xs font-black text-gray-900 group"
                                    >
                                      <div className="w-8 h-8 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center group-hover:bg-orange-600 group-hover:text-white transition-colors">
                                        Fm
                                      </div>
                                      FamPay
                                    </button>
                                    <button
                                      onClick={() => {
                                        window.open(
                                          getUPIUrl(r, "gpay://"),
                                          "_blank",
                                        );
                                        setPayingWithdrawalId(null);
                                      }}
                                      className="flex items-center gap-4 p-4 hover:bg-gray-50 rounded-2xl transition-all text-xs font-black text-gray-900 group"
                                    >
                                      <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                                        G
                                      </div>
                                      Google Pay
                                    </button>
                                    <div className="h-px bg-gray-50 my-1" />
                                    <button
                                      onClick={() => {
                                        window.open(getUPIUrl(r), "_blank");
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
                                onClick={() =>
                                  updateWithdrawalStatus(
                                    r.id,
                                    WithdrawalStatus.PROCESSING,
                                  )
                                }
                                className="flex-1 sm:flex-none px-8 py-5 bg-blue-600 text-white rounded-[24px] text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 transition-all flex items-center justify-center gap-3 shadow-xl active:scale-95 border border-blue-500/20"
                              >
                                <RefreshCw size={18} /> Processing
                              </button>
                            )}
                            {r.status === WithdrawalStatus.PROCESSING && (
                              <button
                                onClick={() =>
                                  updateWithdrawalStatus(
                                    r.id,
                                    WithdrawalStatus.BANK_PROCESSING,
                                  )
                                }
                                className="flex-1 sm:flex-none px-8 py-5 bg-indigo-600 text-white rounded-[24px] text-[10px] font-black uppercase tracking-widest hover:bg-indigo-700 transition-all flex items-center justify-center gap-3 shadow-xl active:scale-95 border border-indigo-500/20"
                              >
                                <ExternalLink size={18} /> Bank Processing
                              </button>
                            )}
                            {(r.status === WithdrawalStatus.PENDING ||
                              r.status === WithdrawalStatus.PROCESSING ||
                              r.status ===
                                WithdrawalStatus.BANK_PROCESSING) && (
                              <button
                                onClick={() => setSuccessWithdrawalId(r.id)}
                                className="flex-1 sm:flex-none px-8 py-5 bg-emerald-600 text-white rounded-[24px] text-[10px] font-black uppercase tracking-widest hover:bg-emerald-700 transition-all flex items-center justify-center gap-3 shadow-xl active:scale-95 border border-emerald-500/20"
                              >
                                <Check size={18} /> Approved
                              </button>
                            )}
                            {(r.status === WithdrawalStatus.PENDING ||
                              r.status === WithdrawalStatus.PROCESSING ||
                              r.status ===
                                WithdrawalStatus.BANK_PROCESSING) && (
                              <>
                                <button
                                  onClick={() => {
                                    setRejectionRequestId(r.id);
                                    setRejectionType("withdrawal_failed");
                                    setRejectionReasonInput("");
                                  }}
                                  className="flex-1 sm:flex-none px-8 py-5 bg-amber-500 text-white rounded-[24px] text-[10px] font-black uppercase tracking-widest hover:bg-amber-600 transition-all flex items-center justify-center gap-3 shadow-xl active:scale-95 border border-amber-500/20"
                                >
                                  <Lock size={18} /> Failed
                                </button>
                                <button
                                  onClick={() => {
                                    setRejectionRequestId(r.id);
                                    setRejectionType("withdrawal");
                                    setRejectionReasonInput("");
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
                  <h3 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-emerald-600">
                    Withdrawal History
                  </h3>
                  <p className="text-[10px] uppercase font-black tracking-[0.2em] text-gray-400">
                    Completed withdrawal records
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                {successWithdrawals.length > 0 && (
                  <button
                    onClick={async () => {
                      if (
                        confirm(
                          `Are you sure you want to permanently clear all ${successWithdrawals.length} completed/approved withdrawal records from the database?`
                        )
                      ) {
                        try {
                          for (const req of successWithdrawals) {
                            await deleteWithdrawalRequest(req.id);
                          }
                          addToast({
                            id: String(Date.now()),
                            type: "success",
                            title: "Withdrawal History Cleared",
                            message: "Successfully deleted all completed withdrawal records."
                          });
                        } catch (err) {
                          console.error("Failed to clear withdrawal history:", err);
                        }
                      }
                    }}
                    className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-100 text-[10px] font-black px-4 py-2 rounded-full shadow-sm transition-all cursor-pointer"
                  >
                    Clear History
                  </button>
                )}
                <span className="bg-emerald-50 text-emerald-600 text-[10px] font-black px-6 py-2 rounded-full border border-emerald-100 shadow-sm">
                  {successWithdrawals.length} COMPLETED
                </span>
              </div>
            </div>

            <div className="bg-white border border-gray-100 rounded-[56px] overflow-hidden flex flex-col shadow-xl">
              <div
                ref={scrollRefWithdrawalsSuccess}
                className="overflow-x-auto overflow-y-auto"
              >
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="px-10 py-8 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">
                        ID
                      </th>
                      <th className="px-10 py-8 text-xs font-black uppercase tracking-[0.2em] text-gray-500">
                        User Name
                      </th>
                      <th className="px-10 py-8 text-xs font-black uppercase tracking-[0.2em] text-gray-500">
                        UTR Number
                      </th>
                      <th className="px-10 py-8 text-xs font-black uppercase tracking-[0.2em] text-gray-500">
                        Method
                      </th>
                      <th className="px-10 py-8 text-xs font-black uppercase tracking-[0.2em] text-gray-500">
                        Amount
                      </th>
                      <th className="px-10 py-8 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">
                        Timestamp
                      </th>
                      <th className="px-10 py-8 text-xs font-black uppercase tracking-[0.2em] text-gray-500">
                        Status
                      </th>
                      <th className="px-10 py-8 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">
                        Receipt
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {successWithdrawals.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className="px-10 py-32 text-center text-gray-200 font-serif font-black italic text-2xl uppercase tracking-widest"
                        >
                          Archives Empty
                        </td>
                      </tr>
                    ) : (
                      [...successWithdrawals].map((req) => {
                        const user = findUserByIdOrAlias(allUsers, req.userId);
                        return (
                          <tr
                            key={req.id}
                            className="hover:bg-gray-50 transition-all group"
                          >
                            <td className="px-10 py-8">
                              <div className="flex flex-col gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-[12px] font-black font-mono text-[#0a62ff] bg-blue-50 px-4 py-1.5 rounded-[12px] shadow-inner">
                                    SN {getSerialNumber(req)}
                                  </span>
                                  <button
                                    onClick={() => {
                                      navigator.clipboard.writeText(getSerialNumber(req));
                                      alert(`Copied Serial Number: ${getSerialNumber(req)}`);
                                    }}
                                    className="p-1.5 bg-gray-50 hover:bg-blue-100 hover:text-[#0a62ff] rounded-[10px] transition-all text-gray-400"
                                    title="Copy Serial Number"
                                  >
                                    <Copy size={11} />
                                  </button>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] font-semibold font-mono text-gray-400 bg-gray-50 px-3 py-1 rounded-[10px]">
                                    ID: {req.id}
                                  </span>
                                  <button
                                    onClick={() => handleCopy(req.id)}
                                    className="p-1.5 bg-gray-50 hover:bg-gray-200 rounded-[10px] transition-all text-gray-400"
                                    title="Copy Database ID"
                                  >
                                    <Copy size={11} />
                                  </button>
                                  <button
                                    onClick={() => {
                                      if (confirm(`Are you sure you want to permanently delete completed withdrawal record ${req.id}? This is irreversible.`)) {
                                        deleteWithdrawalRequest(req.id);
                                      }
                                    }}
                                    title="Delete Withdrawal Record"
                                    className="p-1.5 bg-gray-50 hover:bg-rose-600 hover:text-white rounded-[10px] transition-all text-rose-500 border border-rose-50 hover:border-transparent flex items-center justify-center shadow-sm"
                                  >
                                    <Trash2 size={11} />
                                  </button>
                                </div>
                              </div>
                            </td>
                            <td className="px-10 py-8">
                              <p className="text-sm font-serif font-black italic text-gray-900">
                                {req.bankDetails?.holderName || "Unknown"}
                              </p>
                              {user ? (
                                <p className="text-[10px] text-gray-500 font-extrabold mt-1 flex items-center gap-1.5 flex-wrap">
                                  <span>{user.phone}</span>
                                  <span className="text-[9px] bg-amber-50 text-amber-600 px-1.5 py-0.5 rounded border border-amber-100 font-mono font-black shadow-sm">VIP-{getUserVipLevel(user, allUsers)}</span>
                                </p>
                              ) : (
                                <p className="text-[9px] font-black uppercase text-gray-400 tracking-widest mt-1">
                                  UID: {req.userId.substring(0, 10)}
                                </p>
                              )}
                            </td>
                            <td className="px-10 py-8 text-xs font-mono font-black text-rose-600">
                              {req.utr || "INTERNAL_RELEASE"}
                            </td>
                            <td className="px-10 py-8">
                              <span className="text-[9px] font-black uppercase bg-gray-100 text-gray-500 px-3 py-1 rounded-full">
                                {req.payoutMethod || "BANK"}
                              </span>
                            </td>
                            <td className="px-10 py-8">
                              <p className="text-xl font-serif font-black italic text-emerald-600">
                                ₹
                                {(
                                  req.receivedAmount ||
                                  req.amount ||
                                  0
                                ).toLocaleString()}
                              </p>
                            </td>
                            <td className="px-10 py-8">
                              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest leading-loose">
                                {new Date(getSafeTime(req.date)).toLocaleDateString()}
                                <br />
                                <span className="opacity-40 italic">
                                  {new Date(getSafeTime(req.date)).toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </span>
                              </p>
                            </td>
                            <td className="px-10 py-8">
                              <span className="text-[9px] font-black uppercase bg-emerald-50 text-emerald-600 px-4 py-1.5 rounded-full border border-emerald-100 tracking-widest">
                                Disbursed
                              </span>
                            </td>
                            <td className="px-10 py-8">
                              <button
                                onClick={() => exportSingleTransactionToPDF(req, "withdrawal")}
                                className="flex items-center gap-2 bg-blue-50 text-[#0a62ff] hover:bg-[#0a62ff] hover:text-white px-4 py-2 rounded-xl text-xs font-black uppercase tracking-tight duration-200 transition-all border border-blue-100 shadow-sm"
                                title="Download PDF Receipt"
                              >
                                <Download size={12} />
                                PDF
                              </button>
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
                  <h3 className="text-xl font-serif font-black italic uppercase text-slate-900 tracking-tighter">
                    Rejected Withdrawals
                  </h3>
                  <p className="text-[10px] uppercase font-black text-gray-400 tracking-widest">
                    Declined withdrawal requests
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {rejectedWithdrawals.length > 0 && (
                  <button
                    onClick={async () => {
                      if (
                        confirm(
                          `Are you sure you want to permanently clear all ${rejectedWithdrawals.length} rejected/failed withdrawal records from the database?`
                        )
                      ) {
                        try {
                          for (const req of rejectedWithdrawals) {
                            await deleteWithdrawalRequest(req.id);
                          }
                          addToast({
                            id: String(Date.now()),
                            type: "success",
                            title: "Withdrawal History Cleared",
                            message: "Successfully deleted all rejected/failed withdrawal records."
                          });
                        } catch (err) {
                          console.error("Failed to clear withdrawal history:", err);
                        }
                      }
                    }}
                    className="bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-100 text-[10px] font-black px-4 py-2 rounded-full shadow-sm transition-all cursor-pointer"
                  >
                    Clear History
                  </button>
                )}
                <span className="bg-rose-50 text-rose-600 text-[10px] font-black px-4 py-1.5 rounded-full border border-rose-100">
                  {rejectedWithdrawals.length} REJECTED
                </span>
              </div>
            </div>

            <div className="bg-white border border-gray-100 rounded-[40px] overflow-hidden flex flex-col shadow-sm">
              <div
                ref={scrollRefWithdrawalsRejected}
                className="overflow-x-auto overflow-y-auto"
              >
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest text-gray-500">
                        ID
                      </th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest text-gray-500">
                        Beneficiary
                      </th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest text-gray-500">
                        Payout Method
                      </th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest text-gray-500">
                        Amount
                      </th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest text-gray-500">
                        Reason
                      </th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest text-gray-500">
                        Status
                      </th>
                      <th className="px-4 sm:px-8 py-4 text-[10px] font-black uppercase tracking-widest text-gray-500">
                        Receipt
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {rejectedWithdrawals.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-8 py-20 text-center text-gray-400 italic"
                        >
                          No rejected withdrawals found
                        </td>
                      </tr>
                    ) : (
                      [...rejectedWithdrawals].map((req) => {
                        const user = findUserByIdOrAlias(allUsers, req.userId);
                        return (
                          <tr
                            key={req.id}
                            className="hover:bg-gray-50 transition-all"
                          >
                            <td className="px-4 sm:px-8 py-4">
                              <div className="flex flex-col gap-1.5">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[11px] font-black font-mono text-[#0a62ff] bg-blue-50 px-2.5 py-1 rounded-md shadow-inner">
                                    SN {getSerialNumber(req)}
                                  </span>
                                  <button
                                    onClick={() => {
                                      navigator.clipboard.writeText(getSerialNumber(req));
                                      alert(`Copied Serial Number: ${getSerialNumber(req)}`);
                                    }}
                                    className="p-1 bg-gray-50 hover:bg-blue-100 hover:text-[#0a62ff] rounded m-0 text-gray-400"
                                    title="Copy Serial Number"
                                  >
                                    <Copy size={9} />
                                  </button>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10px] font-semibold font-mono text-gray-400 bg-gray-50 px-2 py-0.5 rounded-md">
                                    ID: {req.id}
                                  </span>
                                  <button
                                    onClick={() => handleCopy(req.id)}
                                    className="p-1 bg-gray-50 hover:bg-gray-200 rounded m-0 text-gray-400"
                                    title="Copy Database ID"
                                  >
                                    <Copy size={9} />
                                  </button>
                                  <button
                                    onClick={() => {
                                      if (confirm(`Are you sure you want to permanently delete rejected withdrawal record ${req.id}? This is irreversible.`)) {
                                        deleteWithdrawalRequest(req.id);
                                      }
                                    }}
                                    title="Delete Withdrawal Record"
                                    className="p-1 bg-gray-50 hover:bg-rose-600 hover:text-white rounded m-0 text-rose-500 border border-rose-50 hover:border-transparent flex items-center justify-center shadow-sm"
                                  >
                                    <Trash2 size={9} />
                                  </button>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 sm:px-8 py-4">
                              <p className="text-xs font-bold text-gray-900 flex items-center gap-1.5 flex-wrap">
                                <span>{user?.phone || "Unknown"}</span>
                                {user && (
                                  <span className="text-[8px] bg-amber-50 text-amber-600 px-1 py-0.2 rounded border border-amber-100 font-mono font-bold">VIP-{getUserVipLevel(user, allUsers)}</span>
                                )}
                              </p>
                              <p className="text-[8px] opacity-40 bg-gray-50 px-2 py-0.5 rounded w-fit text-gray-500 mt-0.5">
                                {req.bankDetails?.holderName}
                              </p>
                            </td>
                            <td className="px-4 sm:px-8 py-4">
                              <div className="flex flex-col">
                                <span className="text-[10px] font-bold text-rose-600">
                                  {req.payoutMethod || "BANK"}
                                </span>
                                <span className="text-[8px] font-mono opacity-40 text-gray-400">
                                  {req.bankDetails?.accountNumber ||
                                    req.bankDetails?.upiId}
                                </span>
                              </div>
                            </td>
                            <td className="px-4 sm:px-8 py-4 text-sm font-black text-rose-600 italic">
                              ₹{(req.amount || 0).toLocaleString()}
                            </td>
                            <td className="px-4 sm:px-8 py-4">
                              <p className="text-[10px] font-bold text-rose-600 uppercase tracking-tight">
                                {req.rejectionReason || "No Reason Provided"}
                              </p>
                              <div className="mt-1">
                                <p className="text-[8px] opacity-40 leading-tight text-gray-400">
                                  {new Date(getSafeTime(req.date)).toLocaleDateString()}
                                </p>
                                <p className="text-[7px] font-black opacity-20 uppercase tracking-tighter text-gray-400">
                                  {new Date(getSafeTime(req.date)).toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </p>
                              </div>
                            </td>
                            <td className="px-4 sm:px-8 py-4">
                              <span
                                className={`text-[8px] font-black uppercase px-2 py-1 rounded border shadow-sm ${req.status === WithdrawalStatus.FAILED ? "bg-amber-500 text-white border-amber-600" : "bg-rose-500/10 text-rose-500 border-rose-500/20"}`}
                              >
                                {req.status === WithdrawalStatus.FAILED
                                  ? "Failed"
                                  : "Rejected"}
                              </span>
                            </td>
                            <td className="px-4 sm:px-8 py-4">
                              <button
                                onClick={() => exportSingleTransactionToPDF(req, "withdrawal")}
                                className="flex items-center gap-1.5 bg-blue-50 text-[#0a62ff] hover:bg-[#0a62ff] hover:text-white px-3 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-tight duration-200 transition-all border border-blue-100"
                                title="Download PDF Receipt"
                              >
                                <Download size={11} />
                                PDF
                              </button>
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
      ) : activeTab === "complaints" ? (
        <ComplaintsAdminPanel />
      ) : activeTab === "support" ? (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 text-gray-900">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 bg-white border border-gray-100 p-6 md:p-10 rounded-[32px] md:rounded-[48px] shadow-xl">
            <div>
              <h3 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-gray-900">
                AI Assistant Control
              </h3>
              <p className="text-[10px] uppercase font-black text-gray-400 tracking-[0.2em] mt-1">
                Global AI assistant settings
              </p>
            </div>
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-4 bg-gray-50 px-6 py-4 rounded-[24px] border border-gray-100">
                <p className="text-[10px] font-black uppercase text-gray-500 tracking-widest">
                  AI Status:
                </p>
                <span
                  className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${isAiAssistantEnabled ? "bg-emerald-50 text-emerald-600 border border-emerald-100" : "bg-rose-50 text-rose-600 border border-rose-100"}`}
                >
                  {isAiAssistantEnabled ? "Active" : "Disabled"}
                </span>
              </div>
              <button
                onClick={() => setAiAssistantEnabled(!isAiAssistantEnabled)}
                className={`px-10 py-5 rounded-[24px] text-[10px] font-black uppercase tracking-widest transition-all shadow-xl active:scale-95 ${isAiAssistantEnabled ? "bg-rose-600 text-white shadow-rose-500/20" : "bg-emerald-600 text-white shadow-emerald-500/20"}`}
              >
                {isAiAssistantEnabled
                  ? "Disable AI Assistant"
                  : "Enable AI Assistant"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Ticket List */}
            <div className="lg:col-span-4 space-y-4">
              <div className="flex items-center justify-between px-4">
                <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400">
                  Support Enquiries
                </h4>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                  <p className="text-[10px] font-black uppercase text-indigo-500">
                    Real-time Feed
                  </p>
                </div>
              </div>

              <div className="bg-white border border-gray-100 rounded-[40px] overflow-hidden shadow-xl min-h-[600px] max-h-[800px] overflow-y-auto custom-scrollbar">
                <div className="divide-y divide-gray-50">
                  {(supportTickets || []).length === 0 ? (
                    <div className="p-20 text-center opacity-20">
                      <Package size={48} className="mx-auto mb-4" />
                      <p className="text-sm font-black uppercase">
                        No active tickets
                      </p>
                    </div>
                  ) : (
                    (supportTickets || []).map((ticket) => {
                      const user = findUserByIdOrAlias(allUsers, ticket.userId);
                      const messages = ticket.messages || [];
                      const lastMessage = messages[messages.length - 1];
                      return (
                        <div
                          key={ticket.id}
                          onClick={() => setSelectedTicketId(ticket.id)}
                          className={`p-8 cursor-pointer transition-all hover:bg-gray-50 relative ${selectedTicketId === ticket.id ? "bg-indigo-50/50" : ""}`}
                        >
                          {ticket.humanSupportRequired &&
                            ticket.status !== "CLOSED" && (
                              <div className="absolute top-0 right-0 p-2">
                                <div className="w-2 h-2 rounded-full bg-rose-500 shadow-lg shadow-rose-500/50" />
                              </div>
                            )}
                          <div className="flex items-center justify-between mb-3">
                            <p className="text-xs font-black text-gray-900">
                              {user?.phone || "Unknown User"}
                            </p>
                            <span
                              className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-full ${ticket.status === "CLOSED" ? "bg-gray-100 text-gray-400" : "bg-emerald-50 text-emerald-600"}`}
                            >
                              {ticket.status}
                            </span>
                          </div>
                          <p className="text-[10px] text-gray-400 truncate font-bold">
                            {lastMessage?.text || "No messages yet"}
                          </p>
                          <div className="flex items-center justify-between mt-4">
                            <p className="text-[8px] font-black text-gray-300 uppercase tracking-widest">
                              {new Date(getSafeTime(ticket.updatedAt)).toLocaleTimeString(
                                [],
                                { hour: "2-digit", minute: "2-digit" },
                              )}
                            </p>
                            {ticket.humanSupportRequired && (
                              <span className="text-[8px] font-black text-rose-500 uppercase tracking-widest bg-rose-50 px-2 py-0.5 rounded">
                                Needs Transfer
                              </span>
                            )}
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
                        {(allUsers || [])
                          .find(
                            (u) =>
                              u.id ===
                              (supportTickets || []).find(
                                (t) => t.id === selectedTicketId,
                              )?.userId,
                          )
                          ?.phone?.slice(-3) || "USR"}
                      </div>
                      <div>
                        <p className="text-sm font-black text-gray-900">
                          Conversation with{" "}
                          {(allUsers || []).find(
                            (u) =>
                              u.id ===
                              (supportTickets || []).find(
                                (t) => t.id === selectedTicketId,
                              )?.userId,
                          )?.phone || "Unknown User"}
                        </p>
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                          Ticket ID: {selectedTicketId}
                        </p>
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
                    {(
                      (supportTickets || []).find(
                        (t) => t.id === selectedTicketId,
                      )?.messages || []
                    ).map((m, idx) => (
                      <div
                        key={idx}
                        className={`flex ${m.senderId === "ai" || m.senderId === "admin" ? "justify-start" : "justify-end"}`}
                      >
                        <div
                          className={`max-w-[80%] p-6 rounded-[32px] text-sm font-bold shadow-sm ${
                            m.isAi
                              ? "bg-slate-900 text-white rounded-tl-none"
                              : m.senderId === "ai" || m.senderId === "admin"
                                ? "bg-indigo-600 text-white rounded-tl-none"
                                : "bg-white text-gray-900 border border-gray-100 rounded-tr-none"
                          }`}
                        >
                          <p className="leading-relaxed">{m.text}</p>
                          <p
                            className={`text-[8px] mt-2 opacity-40 text-right uppercase tracking-[0.2em] ${m.isAi || m.senderId === "admin" ? "text-white" : "text-gray-400"}`}
                          >
                            {m.isAi
                              ? "AI Assistant"
                              : m.senderId === "admin"
                                ? "Admin Support"
                                : "User"}{" "}
                            •{" "}
                            {new Date(getSafeTime(m.date)).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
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
                        onKeyDown={(e) =>
                          e.key === "Enter" &&
                          handleSendMessage(selectedTicketId)
                        }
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
                  <h4 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-gray-900 mb-4">
                    No Conversation Selected
                  </h4>
                  <p className="text-sm font-bold text-gray-400 uppercase tracking-widest max-w-sm">
                    Select a support ticket from the left column to begin
                    assisting users or managing AI flows.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : activeTab === "users" ? (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 text-gray-900">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div>
              <h3 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-gray-900">
                User Management
              </h3>
              <div className="flex items-center gap-4 mt-1">
                <p className="text-[10px] uppercase font-black text-gray-400 tracking-[0.2em]">
                  Manage all registered accounts
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative group">
                <input
                  type="text"
                  placeholder="Search by phone, ID, block status or date (YYYY-MM-DD)..."
                  className="pl-14 pr-6 py-4 bg-white border border-gray-100 rounded-[24px] text-[11px] font-black w-full sm:w-80 shadow-inner focus:border-vivo-blue/30 transition-all placeholder:opacity-20 placeholder:font-black tracking-widest text-gray-900"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                <Search
                  size={18}
                  className="absolute left-6 top-1/2 -translate-y-1/2 opacity-20 group-focus-within:opacity-100 group-focus-within:text-vivo-blue transition-all"
                />
              </div>
              <button
                onClick={() => setShowAddUser(!showAddUser)}
                className={`${showAddUser ? "bg-rose-600" : "bg-vivo-blue"} text-white px-10 py-4 rounded-[24px] text-[10px] font-black uppercase tracking-[0.2em] shadow-xl transition-all flex items-center justify-center gap-4 border border-white/5`}
              >
                {showAddUser ? <Trash2 size={18} /> : <Plus size={18} />}
                {showAddUser ? "Cancel" : "Add User"}
              </button>
            </div>
          </div>

          {/* Quick Export Tools Area */}
          <div className="flex flex-col sm:flex-row flex-wrap gap-4 bg-gray-50 border border-gray-100 rounded-[28px] p-4 items-center">
            <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-4">
              Export Utilities:
            </span>
            <button
              onClick={exportUsersToPDF}
              className="px-6 py-3 bg-white border border-rose-200 hover:border-rose-300 text-rose-700 hover:text-rose-900 rounded-[20px] text-[10px] font-bold uppercase tracking-wider flex items-center gap-2 hover:scale-102 active:scale-98 transition-all shadow-sm"
            >
              <Download size={14} className="text-rose-500" />
              Export Registered Users PDF
            </button>
            <button
              onClick={exportTransactionsToPDF}
              className="px-6 py-3 bg-rose-50 border border-rose-100 hover:border-rose-200 text-rose-700 hover:text-rose-900 rounded-[20px] text-[10px] font-bold uppercase tracking-wider flex items-center gap-2 hover:scale-102 active:scale-98 transition-all shadow-sm"
            >
              <Download size={14} className="text-rose-600" />
              Export All Transaction Logs PDF
            </button>
          </div>

          {showAddUser && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              className="bg-white border border-gray-100 rounded-[40px] p-10 shadow-xl overflow-hidden"
            >
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-end">
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-4">
                    Phone Number
                  </label>
                  <div className="bg-gray-50 border border-gray-100 rounded-[24px] overflow-hidden flex items-center h-[62px] shadow-sm">
                    <div className="h-full flex items-center px-6 border-r-2 border-gray-300 bg-gray-200 shrink-0">
                      <span className="text-[16px] font-black text-gray-900">
                        +91
                      </span>
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="Enter 10 digits"
                      className="flex-1 bg-transparent border-none outline-none text-sm font-black text-gray-900 px-6 h-full"
                      maxLength={10}
                      value={newUserForm.phone}
                      onChange={(e) =>
                        setNewUserForm({
                          ...newUserForm,
                          phone: e.target.value.replace(/\D/g, "").slice(0, 10),
                        })
                      }
                    />
                  </div>
                </div>
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-4">
                    Password
                  </label>
                  <input
                    type="text"
                    placeholder="Set Password"
                    className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-5 px-8 text-sm font-black text-gray-900 focus:bg-white transition-all shadow-inner outline-none"
                    value={newUserForm.password}
                    onChange={(e) =>
                      setNewUserForm({
                        ...newUserForm,
                        password: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 ml-4">
                    Withdrawal PIN
                  </label>
                  <input
                    type="text"
                    placeholder="Set 6-digit PIN"
                    className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-5 px-8 text-sm font-black text-gray-900 focus:bg-white transition-all shadow-inner outline-none"
                    maxLength={6}
                    value={newUserForm.pin}
                    onChange={(e) =>
                      setNewUserForm({
                        ...newUserForm,
                        pin: e.target.value.replace(/\D/g, ""),
                      })
                    }
                  />
                </div>
                <button
                  onClick={async () => {
                    if (
                      !newUserForm.phone ||
                      !newUserForm.password ||
                      !newUserForm.pin
                    ) {
                      alert("Please fill all fields.");
                      return;
                    }
                    const res = await register(
                      newUserForm.phone,
                      newUserForm.password,
                      newUserForm.pin,
                      "VIVO-ADMIN",
                    );
                    if (res.success) {
                      setNewUserForm({ phone: "", password: "", pin: "" });
                      setShowAddUser(false);
                      alert("User registered successfully.");
                    } else {
                      alert(res.error || "Registration failed.");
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
            <div
              ref={scrollRefUsers}
              className="divide-y divide-gray-100 overflow-y-auto"
            >
              {(() => {
                const searchLower = searchTerm.toLowerCase().trim();
                const filteredUsers = (allUsers || []).filter((u) => {
                  if (!searchLower) return true;
                  const phone = (u.phone || "").toLowerCase();
                  const id = (u.id || "").toLowerCase();
                  const ref = (u.referralCode || "").toLowerCase();
                  const cleanPhone = phone.replace(/[^0-9]/g, '');
                  const cleanSearch = searchLower.replace(/[^0-9]/g, '');
                  const numericMatch = cleanSearch !== "" && (cleanPhone.includes(cleanSearch) || cleanSearch.includes(cleanPhone));
                  
                  // Date matching
                  const joinedIso = getUserJoinedDate(u);
                  const joinedDateObj = new Date(joinedIso);
                  
                  const formattedYYYYMMDD = joinedDateObj.toISOString().split('T')[0]; // e.g. "2026-06-22"
                  const formattedDDMMYYYY = `${joinedDateObj.getDate().toString().padStart(2, '0')}-${(joinedDateObj.getMonth() + 1).toString().padStart(2, '0')}-${joinedDateObj.getFullYear()}`; // e.g. "22-06-2026"
                  const formattedDDMMYYYYSlash = `${joinedDateObj.getDate().toString().padStart(2, '0')}/${(joinedDateObj.getMonth() + 1).toString().padStart(2, '0')}/${joinedDateObj.getFullYear()}`; // e.g. "22/06/2026"
                  const formattedReadable = joinedDateObj.toLocaleDateString('en-US', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric'
                  }).toLowerCase(); // e.g. "june 22, 2026"
                  const formattedReadableShort = joinedDateObj.toLocaleDateString('en-US', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  }).toLowerCase(); // e.g. "jun 22, 2026"
                  
                  // Specific manual month matching to support precise searches like "jun", "june", "may" etc.
                  const monthIndex = joinedDateObj.getMonth(); // 0-11
                  const monthsFull = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
                  const monthsShort = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
                  const monthNameMatch = 
                    monthsFull[monthIndex].includes(searchLower) ||
                    monthsShort[monthIndex].includes(searchLower);

                  // Specific checks for user blocked/withdrawal limits states
                  const isBlockedStr = u.isBlocked ? "blocked" : "active";
                  const statusMatch = isBlockedStr.includes(searchLower) || (u.isBlocked ? "blocked" : "").includes(searchLower);

                  const dateMatch = 
                    formattedYYYYMMDD.includes(searchLower) ||
                    formattedDDMMYYYY.includes(searchLower) ||
                    formattedDDMMYYYYSlash.includes(searchLower) ||
                    formattedReadable.includes(searchLower) ||
                    formattedReadableShort.includes(searchLower) ||
                    joinedIso.toLowerCase().includes(searchLower) ||
                    monthNameMatch;

                  return (
                    phone.includes(searchLower) ||
                    id.includes(searchLower) ||
                    ref.includes(searchLower) ||
                    numericMatch ||
                    statusMatch ||
                    dateMatch
                  );
                });

                if (filteredUsers.length === 0) {
                  return (
                    <div className="p-20 text-center">
                      <UserX size={48} className="mx-auto text-gray-200 mb-4" />
                      <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest">
                        No users found matching your search
                      </p>
                    </div>
                  );
                }

                return filteredUsers
                  .slice()
                  .reverse()
                  .map((u) => (
                    <div
                      key={u.id}
                      className="p-10 hover:bg-gray-50 transition-all group"
                    >
                      <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-10">
                        <div className="flex items-center gap-8 min-w-0 pr-4">
                          <div className="w-20 h-20 rounded-[28px] bg-gray-50 flex items-center justify-center font-serif text-3xl font-black italic text-gray-900 shadow-inner group-hover:bg-vivo-blue group-hover:text-white transition-all">
                            {(u.phone || "").slice(-3)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-3 mb-2">
                              <h4 className="text-2xl font-serif font-black italic tracking-tighter text-gray-900">
                                {u.phone || "Unknown"}
                              </h4>
                              {u.isAdmin && (
                                <span className="text-[10px] font-black uppercase tracking-[0.2em] bg-emerald-50 text-emerald-600 px-4 py-1 rounded-full border border-emerald-100">
                                  Admin
                                </span>
                              )}
                              {u.investments && u.investments.length > 0 && (
                                <span className="text-[10px] font-black uppercase tracking-[0.2em] bg-blue-50 text-vivo-blue px-4 py-1 rounded-full border border-blue-100">
                                  Investor
                                </span>
                              )}
                              {u.isBlocked && (
                                <span className="text-[10px] font-black uppercase tracking-[0.2em] bg-rose-50 text-rose-500 px-4 py-1 rounded-full border border-rose-100">
                                  Blocked
                                </span>
                              )}
                              {u.isWithdrawalLocked && (
                                <span className="text-[10px] font-black uppercase tracking-[0.2em] bg-orange-50 text-orange-600 px-4 py-1 rounded-full border border-orange-100 flex items-center gap-1">
                                  <Lock size={10} /> Withdrawal Locked
                                </span>
                              )}
                              <span className="text-[10px] font-black uppercase tracking-[0.2em] bg-amber-50 text-amber-600 px-4 py-1 rounded-full border border-amber-100 flex items-center gap-1 shadow-sm">
                                <Sparkles size={10} /> VIP-{getUserVipLevel(u, allUsers)}
                              </span>
                            </div>
                             <div className="flex flex-wrap gap-x-6 gap-y-2 text-[10px] font-black uppercase tracking-widest items-center">
                              <span className="flex items-center gap-2 text-[#0a62ff] bg-blue-50 border border-blue-100/60 px-3 py-1 rounded-[12px] font-black tracking-widest shadow-sm">
                                <div className="w-2 h-2 rounded-full bg-[#0a62ff] animate-pulse" />
                                Joined: {(() => {
                                  const joinedIso = getUserJoinedDate(u);
                                  const d = new Date(joinedIso);
                                  return d.toLocaleDateString('en-US', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric'
                                  }) + " (" + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ")";
                                })()}
                              </span>
                              <span className="flex items-center gap-2 text-gray-900 opacity-20">
                                <div className="w-2 h-2 rounded-full bg-emerald-500" />
                                UID: {u.id}
                              </span>
                              <span className="flex items-center gap-2 text-gray-900 opacity-20">
                                <div className="w-2 h-2 rounded-full bg-indigo-500" />
                                Ref: {u.referralCode}
                              </span>
                              <span className="flex items-center gap-2 text-gray-900 opacity-20">
                                <div className="w-2 h-2 rounded-full bg-amber-500" />
                                Referred By:{" "}
                                {(() => {
                                  const referrer = (allUsers || []).find(
                                    (ref) => ref.id === u.referredBy,
                                  );
                                  return referrer
                                    ? `${referrer.phone} (${referrer.id})`
                                    : u.referredBy || "Organic/Direct";
                                })()}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-6 flex-1 max-w-5xl">
                          <div className="bg-gray-50 p-6 rounded-[32px] border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-gray-400 mb-2">
                              Wallet Balance
                            </p>
                            <p className="text-2xl font-serif font-black italic text-gray-900">
                              ₹{(u.balance || 0).toLocaleString()}
                            </p>
                            <div className="mt-2 pt-2 border-t border-gray-200/50 space-y-1">
                              <p className="text-[9px] font-bold text-emerald-600 uppercase tracking-wider flex justify-between">
                                <span>Earnings:</span>
                                <span>₹{getUserWithdrawableEarnings(u, withdrawalRequests || []).withdrawableEarnings.toLocaleString()}</span>
                              </p>
                              <p className="text-[9px] font-bold text-amber-600 uppercase tracking-wider flex justify-between">
                                <span>Deposit:</span>
                                <span>₹{getUserWithdrawableEarnings(u, withdrawalRequests || []).lockedDeposit.toLocaleString()}</span>
                              </p>
                            </div>
                          </div>
                          <div className="bg-gray-50 p-6 rounded-[32px] border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-gray-400 mb-2">
                              Gift Amount
                            </p>
                            <p className="text-2xl font-serif font-black italic text-indigo-600">
                              ₹{(u.giftBalance || 0).toLocaleString()}
                            </p>
                          </div>
                          <div className="bg-gray-50 p-6 rounded-[32px] border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-gray-400 mb-2">
                              Wheel Spins
                            </p>
                            <p className="text-2xl font-serif font-black italic text-gray-900">
                              {u.spinCount || 0}
                            </p>
                          </div>
                          <div className="bg-gray-50 p-6 rounded-[32px] border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-gray-400 mb-2">
                              Referral Network
                            </p>
                            <p className="text-2xl font-serif font-black italic text-gray-900">
                              {
                                (allUsers || []).filter(
                                  (ref) => ref.referredBy === u.id,
                                ).length
                              }{" "}
                              Referrals
                            </p>
                          </div>
                          <div className="bg-gray-50 p-6 rounded-[32px] border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-gray-400 mb-2">
                              Active Plans
                            </p>
                            <p className="text-2xl font-serif font-black italic text-gray-900">
                              {(u.investments || []).length}
                            </p>
                          </div>
                          <div className="bg-gray-50 p-6 rounded-[32px] border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
                            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-gray-400 mb-2">
                              Transactions
                            </p>
                            <p className="text-2xl font-serif font-black italic text-gray-900">
                              {(u.transactions || []).length}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
                          {u.bankDetails ? (
                            <div className="bg-blue-50/50 border border-blue-100 p-8 rounded-[40px] space-y-4">
                              <div className="flex items-center justify-between">
                                <p className="text-[10px] font-black uppercase tracking-widest text-blue-600/60">
                                  Bank Account Details
                                </p>
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={async () => {
                                      if (confirm(`Are you sure you want to delete bank details for ${u.username || u.phone}?`)) {
                                        await updateUser(u.id, { bankDetails: null });
                                      }
                                    }}
                                    className="text-[8px] px-2.5 py-1 bg-rose-100 hover:bg-rose-200 text-rose-600 rounded-full font-black uppercase transition-all duration-200"
                                  >
                                    Delete
                                  </button>
                                  <span className="text-[8px] px-3 py-1 bg-blue-100 text-blue-600 rounded-full font-black uppercase">
                                    Linked
                                  </span>
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-6">
                                <div>
                                  <p className="text-[8px] font-black uppercase text-gray-400 mb-1">
                                    A/C Holder
                                  </p>
                                  <p className="text-sm font-black text-gray-900">
                                    {u.bankDetails.holderName}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-[8px] font-black uppercase text-gray-400 mb-1">
                                    Bank Name
                                  </p>
                                  <p className="text-sm font-black text-gray-900">
                                    {u.bankDetails.bankName}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-[8px] font-black uppercase text-gray-400 mb-1">
                                    Account Number
                                  </p>
                                  <p className="text-sm font-mono font-black text-gray-900">
                                    {u.bankDetails.accountNumber || "N/A"}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-[8px] font-black uppercase text-gray-400 mb-1">
                                    IFSC Code
                                  </p>
                                  <p className="text-sm font-mono font-black text-gray-900">
                                    {u.bankDetails.ifscCode || "N/A"}
                                  </p>
                                </div>
                                <div className="col-span-2 sm:col-span-1">
                                  <p className="text-[8px] font-black uppercase text-gray-400 mb-1">
                                    UPI ID
                                  </p>
                                  <p className="text-sm font-mono font-black text-gray-900">
                                    {u.bankDetails.upiId || "N/A"}
                                  </p>
                                </div>
                                <div className="col-span-2">
                                  <p className="text-[8px] font-black uppercase text-gray-400 mb-1">
                                    USDT Address (TRC-20)
                                  </p>
                                  <p className="text-xs font-mono font-black text-emerald-600 break-all">
                                    {u.bankDetails.usdtAddress || "N/A"}
                                  </p>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="bg-gray-50 border border-gray-100 p-10 rounded-[40px] border-dashed flex flex-col items-center justify-center text-center opacity-40">
                              <CreditCard
                                size={24}
                                className="text-gray-400 mb-3"
                              />
                              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                                No bank account linked
                              </p>
                            </div>
                          )}

                          <div className="bg-emerald-50/50 border border-emerald-100 p-10 rounded-[40px] space-y-4">
                            <div className="flex items-center justify-between">
                              <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600/60">
                                Security Credentials
                              </p>
                              <Lock size={14} className="text-emerald-400" />
                            </div>
                            <div className="grid grid-cols-2 gap-8">
                              <div>
                                <p className="text-[8px] font-black uppercase text-gray-400 mb-1">
                                  Live Password
                                </p>
                                <p className="text-sm font-mono font-black text-gray-900">
                                  {u.password}
                                </p>
                              </div>
                              <div>
                                <p className="text-[8px] font-black uppercase text-gray-400 mb-1">
                                  Withdrawal PIN
                                </p>
                                <p className="text-sm font-mono font-black text-gray-900">
                                  {u.withdrawalPin || "NOT SET"}
                                </p>
                              </div>

                              {u.securityQuestion1Id && u.securityQuestion1Answer ? (
                                <div className="col-span-2 pt-2 border-t border-emerald-100/40">
                                  <p className="text-[8px] font-black uppercase text-gray-400 mb-1">
                                    Security Question 1
                                  </p>
                                  <p className="text-xs font-black text-slate-800 leading-normal">
                                    {SECURITY_QUESTIONS.find(q => q.id === u.securityQuestion1Id)?.label || u.securityQuestion1Id}
                                  </p>
                                  <p className="text-sm font-mono font-black text-emerald-600 mt-1 uppercase">
                                    Ans: {u.securityQuestion1Answer}
                                  </p>
                                </div>
                              ) : null}

                              {u.securityQuestion2Id && u.securityQuestion2Answer ? (
                                <div className="col-span-2 pt-2 border-t border-emerald-100/40">
                                  <p className="text-[8px] font-black uppercase text-gray-400 mb-1">
                                    Security Question 2
                                  </p>
                                  <p className="text-xs font-black text-slate-800 leading-normal">
                                    {SECURITY_QUESTIONS.find(q => q.id === u.securityQuestion2Id)?.label || u.securityQuestion2Id}
                                  </p>
                                  <p className="text-sm font-mono font-black text-emerald-600 mt-1 uppercase">
                                    Ans: {u.securityQuestion2Answer}
                                  </p>
                                </div>
                              ) : (
                                !(u.securityQuestion1Id && u.securityQuestion1Answer) ? (
                                  <div className="col-span-2 pt-2 border-t border-emerald-100/40">
                                    <p className="text-[8px] font-black uppercase text-rose-400 mb-1">
                                      Security Questions
                                    </p>
                                    <p className="text-xs font-black text-rose-500 uppercase">
                                      Not Bounded
                                    </p>
                                  </div>
                                ) : null
                              )}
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
                          animate={{ height: "auto", opacity: 1 }}
                          className="mt-10 pt-10 border-t border-gray-100 overflow-hidden"
                        >
                          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-8">
                            <div className="space-y-4">
                              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-4 mb-2 block">
                                Withdrawable Balance (INR)
                              </label>
                              <div className="flex gap-3">
                                <input
                                  type="number"
                                  className="w-full bg-gray-50 border border-gray-100 rounded-[20px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all"
                                  value={
                                    editUserData.balance === undefined
                                      ? ""
                                      : editUserData.balance
                                  }
                                  onChange={(e) =>
                                    setEditUserData({
                                      ...editUserData,
                                      balance:
                                        e.target.value === ""
                                          ? 0
                                          : parseFloat(e.target.value),
                                    })
                                  }
                                />
                                <button
                                  onClick={() => {
                                    let newAmount =
                                      typeof editUserData.balance === "number"
                                        ? editUserData.balance
                                        : parseFloat(
                                            String(editUserData.balance),
                                          );
                                    if (isNaN(newAmount)) {
                                      newAmount = 0;
                                    }
                                    const currentBal =
                                      typeof u.balance === "number"
                                        ? u.balance
                                        : parseFloat(String(u.balance || 0)) ||
                                          0;
                                    const diff = newAmount - currentBal;
                                    const newTrans: Transaction = {
                                      id: Math.random()
                                        .toString(36)
                                        .substr(2, 9),
                                      type:
                                        diff >= 0
                                          ? TransactionType.DEPOSIT
                                          : TransactionType.WITHDRAWAL,
                                      amount: isNaN(Math.abs(diff))
                                        ? 0
                                        : Math.abs(diff),
                                      category: "Admin Adjustment",
                                      description: `System balance adjustment by administrator`,
                                      date: new Date().toISOString(),
                                    };
                                    const existingTx = Array.isArray(
                                      u.transactions,
                                    )
                                      ? u.transactions
                                      : [];
                                    const cleanTx = [newTrans, ...existingTx]
                                      .filter(
                                        (t) =>
                                          t &&
                                          t.id &&
                                          typeof t.amount === "number",
                                      )
                                      .slice(0, 100); // Prevents bloated arrays which crash Firestore

                                    updateUser(u.id, {
                                      balance: newAmount,
                                      transactions: cleanTx,
                                      isAdminOverridden: true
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
                              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-4 mb-2 block">
                                Gift Balance (INR)
                              </label>
                              <div className="flex gap-3">
                                <input
                                  type="number"
                                  className="w-full bg-gray-50 border border-gray-100 rounded-[20px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all"
                                  value={
                                    editUserData.giftBalance === undefined
                                      ? ""
                                      : editUserData.giftBalance
                                  }
                                  onChange={(e) =>
                                    setEditUserData({
                                      ...editUserData,
                                      giftBalance:
                                        e.target.value === ""
                                          ? 0
                                          : parseFloat(e.target.value),
                                    })
                                  }
                                />
                                <button
                                  onClick={() => {
                                    let newAmount =
                                      typeof editUserData.giftBalance ===
                                      "number"
                                        ? editUserData.giftBalance
                                        : parseFloat(
                                            String(editUserData.giftBalance),
                                          );
                                    if (isNaN(newAmount)) {
                                      newAmount = 0;
                                    }
                                    updateUser(u.id, {
                                      giftBalance: newAmount,
                                    });
                                    setEditingUserId(null);
                                  }}
                                  className="bg-indigo-600 text-white px-6 rounded-[20px] shadow-lg shadow-indigo-500/20 active:scale-95 transition-all"
                                >
                                  <Gift size={18} />
                                </button>
                              </div>
                            </div>

                            <div className="space-y-4">
                              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-4 mb-2 block">
                                Set Wheel Spins
                              </label>
                              <div className="flex gap-3">
                                <input
                                  type="number"
                                  className="w-full bg-gray-50 border border-gray-100 rounded-[20px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all"
                                  value={
                                    editUserData.spinCount === undefined
                                      ? ""
                                      : editUserData.spinCount
                                  }
                                  onChange={(e) =>
                                    setEditUserData({
                                      ...editUserData,
                                      spinCount:
                                        e.target.value === ""
                                          ? 0
                                          : parseInt(e.target.value),
                                    })
                                  }
                                />
                                <button
                                  onClick={() => {
                                    const newSpins =
                                      editUserData.spinCount ??
                                      u.spinCount ??
                                      0;
                                    updateUser(u.id, { spinCount: newSpins });
                                    setEditingUserId(null);
                                  }}
                                  className="bg-amber-600 text-white px-6 rounded-[20px] shadow-lg shadow-amber-500/20 active:scale-95 transition-all"
                                >
                                  <RotateCcw size={18} />
                                </button>
                              </div>
                            </div>

                            <div className="md:col-span-2 xl:col-span-1 space-y-4">
                              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-4 mb-2 block">
                                Referral Network
                              </label>
                              <div className="bg-gray-50 border border-gray-100 rounded-[32px] p-6 space-y-3 max-h-[200px] overflow-y-auto shadow-inner">
                                {(() => {
                                  const directRefs = (allUsers || []).filter(
                                    (ref) => ref.referredBy === u.id,
                                  );
                                  if (directRefs.length === 0)
                                    return (
                                      <p className="text-[10px] font-black uppercase text-gray-300">
                                        No direct referrals yet
                                      </p>
                                    );
                                  return directRefs.map((dr) => (
                                    <div
                                      key={dr.id}
                                      className="flex items-center justify-between bg-white px-4 py-3 rounded-2xl shadow-sm border border-gray-100"
                                    >
                                      <span className="text-[10px] font-black text-gray-900">
                                        {dr.phone}
                                      </span>
                                      <span className="text-[8px] font-black text-emerald-500 bg-emerald-50 px-2 py-0.5 rounded-full uppercase">
                                        L1
                                      </span>
                                    </div>
                                  ));
                                })()}
                              </div>
                            </div>

                            <div className="space-y-4">
                              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-4 mb-2 block">
                                Reset User Password
                              </label>
                              <div className="flex gap-3">
                                <input
                                  type="text"
                                  placeholder="SECRET STRING..."
                                  className="w-full bg-gray-50 border border-gray-100 rounded-[20px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all placeholder:opacity-30 placeholder:tracking-tighter"
                                  value={editUserData.password ?? ""}
                                  onChange={(e) =>
                                    setEditUserData({
                                      ...editUserData,
                                      password: e.target.value,
                                    })
                                  }
                                />
                                <button
                                  onClick={() => {
                                    if (editUserData.password) {
                                      updateUser(u.id, {
                                        password: editUserData.password,
                                      });
                                      setEditingUserId(null);
                                      alert(
                                        "User security credentials updated.",
                                      );
                                    }
                                  }}
                                  className="bg-indigo-600 text-white px-6 rounded-[20px] shadow-lg shadow-indigo-500/20 active:scale-95 transition-all"
                                >
                                  <Lock size={18} />
                                </button>
                              </div>
                            </div>

                            <div className="space-y-4">
                              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-4 mb-2 block">
                                Transfer Deposit to Withdrawal Wallet
                              </label>
                              <div className="flex gap-3">
                                <input
                                  type="number"
                                  placeholder={`Max: ₹${getUserWithdrawableEarnings(u, withdrawalRequests || []).lockedDeposit.toLocaleString()}`}
                                  className="w-full bg-gray-50 border border-gray-100 rounded-[20px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all placeholder:opacity-35"
                                  value={depositTransferAmount}
                                  onChange={(e) => setDepositTransferAmount(e.target.value)}
                                />
                                <button
                                  onClick={() => {
                                    const amt = parseFloat(depositTransferAmount);
                                    const maxTransfer = getUserWithdrawableEarnings(u, withdrawalRequests || []).lockedDeposit;
                                    if (isNaN(amt) || amt <= 0) {
                                      alert("Please enter a valid amount greater than 0.");
                                      return;
                                    }
                                    if (amt > maxTransfer) {
                                      alert(`Cannot transfer more than the available locked deposit of ₹${maxTransfer.toLocaleString()}`);
                                      return;
                                    }
                                    const newTx: Transaction = {
                                      id: Math.random().toString(36).substr(2, 9),
                                      type: TransactionType.ADMIN_ADJUSTMENT,
                                      amount: amt,
                                      category: "Admin Adjustment",
                                      description: `Deposit amount transferred to withdrawal wallet by administrator`,
                                      date: new Date().toISOString(),
                                    };
                                    const existingTx = Array.isArray(u.transactions) ? u.transactions : [];
                                    const cleanTx = [newTx, ...existingTx]
                                      .filter((t) => t && t.id && typeof t.amount === "number")
                                      .slice(0, 100);

                                    const nextBalance = Math.round(((u.balance || 0) + amt) * 100) / 100;
                                    updateUser(u.id, {
                                      balance: nextBalance,
                                      transactions: cleanTx,
                                      isAdminOverridden: true
                                    });
                                    setDepositTransferAmount("");
                                    setEditingUserId(null);
                                    alert(`Successfully transferred ₹${amt.toLocaleString()} from locked deposit to withdrawal wallet!`);
                                  }}
                                  className="bg-emerald-600 text-white px-6 rounded-[20px] shadow-lg shadow-emerald-500/20 active:scale-95 transition-all flex items-center justify-center gap-1 shrink-0"
                                  title="Transfer Deposit to Withdrawal"
                                >
                                  <ArrowUpRight size={18} />
                                </button>
                              </div>
                              <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider block ml-4 leading-none">
                                Available Deposit: ₹{getUserWithdrawableEarnings(u, withdrawalRequests || []).lockedDeposit.toLocaleString()}
                              </span>
                            </div>

                            <div className="flex flex-col gap-4">
                              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-4 block">
                                Account Access & Controls
                              </label>
                              
                              {/* Account Lock/Unlock */}
                              <div className="bg-gray-50/50 p-4 rounded-[24px] border border-gray-100 flex flex-col gap-3">
                                <div className="flex items-center justify-between px-3">
                                  <span className="text-[9px] font-black uppercase tracking-wider text-gray-400">Account status:</span>
                                  {u.isBlocked ? (
                                    <span className="text-[9px] font-black uppercase tracking-wider bg-rose-50 text-rose-600 px-3 py-1 rounded-full border border-rose-100 flex items-center gap-1">
                                      <Lock size={10} /> Blocked
                                    </span>
                                  ) : (
                                    <span className="text-[9px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-600 px-3 py-1 rounded-full border border-emerald-100 flex items-center gap-1">
                                      <Unlock size={10} /> Active
                                    </span>
                                  )}
                                </div>
                                <button
                                  onClick={async () => {
                                    const isBlocked = !u.isBlocked;
                                    await updateUser(u.id, { isBlocked });
                                    setEditUserData(prev => ({ ...prev, isBlocked }));
                                    alert(
                                      `User account is now: ${isBlocked ? "BLOCKED" : "UNBLOCKED"}`
                                    );
                                  }}
                                  className={`w-full flex items-center justify-center gap-3 py-3 rounded-[20px] text-[10px] font-black uppercase tracking-widest transition-all shadow-sm ${
                                    u.isBlocked
                                      ? "bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-500/10"
                                      : "bg-rose-600 text-white hover:bg-rose-700 shadow-rose-500/10"
                                  }`}
                                >
                                  {u.isBlocked ? (
                                    <>
                                      <Unlock size={14} />
                                      Unlock Account
                                    </>
                                  ) : (
                                    <>
                                      <UserX size={14} />
                                      Lock/Block Account
                                    </>
                                  )}
                                </button>
                              </div>

                              {/* Withdrawal Lock/Unlock */}
                              <div className="bg-gray-50/50 p-4 rounded-[24px] border border-gray-100 flex flex-col gap-3">
                                <div className="flex items-center justify-between px-3">
                                  <span className="text-[9px] font-black uppercase tracking-wider text-gray-400">Withdrawals:</span>
                                  {u.isWithdrawalLocked ? (
                                    <span className="text-[9px] font-black uppercase tracking-wider bg-rose-50 text-rose-600 px-3 py-1 rounded-full border border-rose-100 flex items-center gap-1">
                                      <Lock size={10} /> Locked
                                    </span>
                                  ) : (
                                    <span className="text-[9px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-600 px-3 py-1 rounded-full border border-emerald-100 flex items-center gap-1">
                                      <Unlock size={10} /> Unlocked
                                    </span>
                                  )}
                                </div>
                                <button
                                  onClick={async () => {
                                    const isWithdrawalLocked = !u.isWithdrawalLocked;
                                    await updateUser(u.id, { isWithdrawalLocked });
                                    setEditUserData(prev => ({ ...prev, isWithdrawalLocked }));
                                    alert(
                                      `User withdrawals are now: ${isWithdrawalLocked ? "LOCKED" : "UNLOCKED"}`
                                    );
                                  }}
                                  className={`w-full flex items-center justify-center gap-3 py-3 rounded-[20px] text-[10px] font-black uppercase tracking-widest transition-all shadow-sm ${
                                    u.isWithdrawalLocked
                                      ? "bg-emerald-600 text-white hover:bg-emerald-700 shadow-emerald-500/10"
                                      : "bg-rose-600 text-white hover:bg-rose-700 shadow-rose-500/10"
                                  }`}
                                >
                                  {u.isWithdrawalLocked ? (
                                    <>
                                      <Unlock size={14} />
                                      Unlock Withdrawals
                                    </>
                                  ) : (
                                    <>
                                      <Lock size={14} />
                                      Lock Withdrawals
                                    </>
                                  )}
                                </button>
                              </div>

                              {/* Admin Status Toggle */}
                              <div className="bg-gray-50/50 p-4 rounded-[24px] border border-gray-100 flex flex-col gap-3">
                                <div className="flex items-center justify-between px-3">
                                  <span className="text-[9px] font-black uppercase tracking-wider text-gray-400">Role:</span>
                                  {u.isAdmin ? (
                                    <span className="text-[9px] font-black uppercase tracking-wider bg-amber-50 text-amber-600 px-3 py-1 rounded-full border border-amber-100">
                                      Administrator
                                    </span>
                                  ) : (
                                    <span className="text-[9px] font-black uppercase tracking-wider bg-blue-50 text-blue-600 px-3 py-1 rounded-full border border-blue-100">
                                      Standard Member
                                    </span>
                                  )}
                                </div>
                                <button
                                  onClick={async () => {
                                    const newAdminStatus = !u.isAdmin;
                                    await updateUser(u.id, { isAdmin: newAdminStatus });
                                    setEditUserData(prev => ({ ...prev, isAdmin: newAdminStatus }));
                                    alert(
                                      `User Admin status is now set to: ${newAdminStatus ? "ADMIN" : "MEMBER"}`
                                    );
                                  }}
                                  className={`w-full flex items-center justify-center gap-3 py-3 rounded-[20px] text-[10px] font-black uppercase tracking-widest transition-all shadow-sm ${
                                    u.isAdmin
                                      ? "bg-amber-600 text-white hover:bg-amber-700 shadow-amber-500/10"
                                      : "bg-blue-600 text-white hover:bg-blue-700 shadow-blue-500/10"
                                  }`}
                                >
                                  <ShieldCheck size={14} />
                                  {u.isAdmin ? "Demote to Member" : "Promote to Admin"}
                                </button>
                              </div>

                              <button
                                onClick={() => setEditingUserId(null)}
                                className="w-full bg-white border border-gray-100 py-4 rounded-[20px] text-[9px] font-black uppercase tracking-widest text-gray-400 active:scale-95 transition-all shadow-sm mt-2"
                              >
                                Discard Changes
                              </button>
                            </div>
                          </div>

                          <div className="md:col-span-2 xl:col-span-5 bg-emerald-50/20 p-8 rounded-[40px] border border-emerald-100/60 mt-8 relative overflow-hidden text-left">
                            <div className="absolute top-0 right-0 p-8 opacity-5">
                              <ShieldCheck size={80} className="text-emerald-900" />
                            </div>
                            <h5 className="text-xs font-black uppercase tracking-widest text-emerald-600 mb-6 flex items-center gap-3 relative z-10 flex-row">
                              <ShieldCheck size={18} /> Edit User Security Questions & Answers
                            </h5>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 relative z-10">
                              {/* Question 1 Block */}
                              <div className="space-y-4 bg-white p-6 rounded-[28px] border border-gray-100/80 shadow-sm">
                                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-2 block">
                                  Security Question 1
                                </label>
                                <select
                                  className="w-full bg-gray-50 border border-gray-100 rounded-[20px] py-4 px-6 text-xs font-black text-gray-900 focus:bg-white transition-all outline-none"
                                  value={editUserData.securityQuestion1Id === undefined ? u.securityQuestion1Id || "" : editUserData.securityQuestion1Id}
                                  onChange={(e) =>
                                    setEditUserData({
                                      ...editUserData,
                                      securityQuestion1Id: e.target.value,
                                    })
                                  }
                                >
                                  <option value="">-- NOT BOUNDED --</option>
                                  {SECURITY_QUESTIONS.map((q) => (
                                    <option key={q.id} value={q.id}>
                                      {q.label}
                                    </option>
                                  ))}
                                </select>
                                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-2 block mt-3">
                                  Answer 1
                                </label>
                                <input
                                  type="text"
                                  placeholder="ENTER ANSWER 1..."
                                  className="w-full bg-gray-50 border border-gray-100 rounded-[20px] py-4 px-6 text-xs font-black text-gray-900 focus:bg-white transition-all placeholder:text-gray-300"
                                  value={editUserData.securityQuestion1Answer === undefined ? u.securityQuestion1Answer || "" : editUserData.securityQuestion1Answer}
                                  onChange={(e) =>
                                    setEditUserData({
                                      ...editUserData,
                                      securityQuestion1Answer: e.target.value,
                                    })
                                  }
                                />
                              </div>

                              {/* Question 2 Block */}
                              <div className="space-y-4 bg-white p-6 rounded-[28px] border border-gray-100/80 shadow-sm">
                                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-2 block">
                                  Security Question 2
                                </label>
                                <select
                                  className="w-full bg-gray-50 border border-gray-100 rounded-[20px] py-4 px-6 text-xs font-black text-gray-900 focus:bg-white transition-all outline-none"
                                  value={editUserData.securityQuestion2Id === undefined ? u.securityQuestion2Id || "" : editUserData.securityQuestion2Id}
                                  onChange={(e) =>
                                    setEditUserData({
                                      ...editUserData,
                                      securityQuestion2Id: e.target.value,
                                    })
                                  }
                                >
                                  <option value="">-- NOT BOUNDED --</option>
                                  {SECURITY_QUESTIONS.map((q) => (
                                    <option key={q.id} value={q.id}>
                                      {q.label}
                                    </option>
                                  ))}
                                </select>
                                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-2 block mt-3">
                                  Answer 2
                                </label>
                                <input
                                  type="text"
                                  placeholder="ENTER ANSWER 2..."
                                  className="w-full bg-gray-50 border border-gray-100 rounded-[20px] py-4 px-6 text-xs font-black text-gray-900 focus:bg-white transition-all placeholder:text-gray-300"
                                  value={editUserData.securityQuestion2Answer === undefined ? u.securityQuestion2Answer || "" : editUserData.securityQuestion2Answer}
                                  onChange={(e) =>
                                    setEditUserData({
                                      ...editUserData,
                                      securityQuestion2Answer: e.target.value,
                                    })
                                  }
                                />
                              </div>
                            </div>

                            <div className="flex justify-end mt-6">
                              <button
                                onClick={async () => {
                                  const sQ1Id = editUserData.securityQuestion1Id === undefined ? u.securityQuestion1Id || "" : editUserData.securityQuestion1Id;
                                  const sQ1Ans = (editUserData.securityQuestion1Answer === undefined ? u.securityQuestion1Answer || "" : editUserData.securityQuestion1Answer).trim();
                                  const sQ2Id = editUserData.securityQuestion2Id === undefined ? u.securityQuestion2Id || "" : editUserData.securityQuestion2Id;
                                  const sQ2Ans = (editUserData.securityQuestion2Answer === undefined ? u.securityQuestion2Answer || "" : editUserData.securityQuestion2Answer).trim();

                                  if ((sQ1Id && !sQ1Ans) || (!sQ1Id && sQ1Ans)) {
                                    alert("Please provide both Question 1 ID and answer, or leave both empty.");
                                    return;
                                  }
                                  if ((sQ2Id && !sQ2Ans) || (!sQ2Id && sQ2Ans)) {
                                    alert("Please provide both Question 2 ID and answer, or leave both empty.");
                                    return;
                                  }
                                  if (sQ1Id && sQ2Id && sQ1Id === sQ2Id) {
                                    alert("Please pick two distinct security questions.");
                                    return;
                                  }

                                  await updateUser(u.id, {
                                    securityQuestion1Id: sQ1Id || "",
                                    securityQuestion1Answer: sQ1Ans || "",
                                    securityQuestion2Id: sQ2Id || "",
                                    securityQuestion2Answer: sQ2Ans || "",
                                  });
                                  setEditingUserId(null);
                                  alert("User security questions updated successfully.");
                                }}
                                className="bg-emerald-600 text-white px-8 py-4 rounded-[20px] text-[10px] font-black uppercase tracking-wider flex items-center gap-2 hover:scale-[1.02] transition-all shadow-md shadow-emerald-500/25 cursor-pointer"
                              >
                                <Check size={14} /> Save Security Questions
                              </button>
                            </div>
                          </div>

                          <div className="md:col-span-2 xl:col-span-5 bg-indigo-50/50 p-8 rounded-[40px] border border-indigo-100 mt-8 relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-8 opacity-5">
                              <Gift size={80} className="text-indigo-900" />
                            </div>
                            <h5 className="text-xs font-black uppercase tracking-widest text-indigo-600 mb-6 flex items-center gap-3 relative z-10">
                              <ArrowUpRight size={18} /> Forced Gift to Wallet
                              Transfer (With Admin Tax)
                            </h5>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
                              <div className="space-y-4">
                                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-4 block">
                                  Amount to Transfer
                                </label>
                                <input
                                  type="number"
                                  className="w-full bg-white border border-indigo-100 rounded-[20px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:ring-2 focus:ring-indigo-500/20"
                                  value={transferAmount || ""}
                                  onChange={(e) =>
                                    setTransferAmount(
                                      e.target.value === ""
                                        ? 0
                                        : parseFloat(e.target.value),
                                    )
                                  }
                                  placeholder="0.00"
                                />
                              </div>
                              <div className="space-y-4">
                                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-4 block">
                                  Tax Percentage (%)
                                </label>
                                <input
                                  type="number"
                                  className="w-full bg-white border border-indigo-100 rounded-[20px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:ring-2 focus:ring-indigo-500/20"
                                  value={taxPercent || ""}
                                  onChange={(e) =>
                                    setTaxPercent(
                                      e.target.value === ""
                                        ? 0
                                        : parseFloat(e.target.value),
                                    )
                                  }
                                />
                              </div>
                              <div className="flex items-end">
                                <button
                                  onClick={() => {
                                    if (transferAmount <= 0)
                                      return alert("Enter valid amount");
                                    const res = transferGiftToBalance(
                                      u.id,
                                      transferAmount,
                                      taxPercent,
                                    );
                                    if (res.success) {
                                      alert(
                                        "Transfer successful! Funds moved to withdrawable balance.",
                                      );
                                      setTransferAmount(0);
                                      // We keep panel open so admin can see the new Withdrawable Balance above
                                    } else {
                                      alert(res.error || "Transfer failed");
                                    }
                                  }}
                                  className="w-full bg-indigo-600 text-white py-4 rounded-[20px] text-xs font-black uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-500/20 flex items-center justify-center gap-3"
                                >
                                  <Save size={18} /> Confirm & Process Transfer
                                </button>
                              </div>
                            </div>
                            <div className="mt-6 flex flex-wrap items-center gap-4 text-[9px] font-black text-gray-400 uppercase tracking-widest relative z-10">
                              <span className="bg-white px-3 py-1 rounded-lg border border-indigo-50 shadow-sm">
                                Current Gift: ₹
                                {(u.giftBalance || 0).toLocaleString()}
                              </span>
                              <ArrowRight
                                size={12}
                                className="text-indigo-300"
                              />
                              <span className="text-indigo-600 bg-white px-3 py-1 rounded-lg border border-indigo-50 shadow-sm">
                                Net Addition: ₹
                                {(
                                  transferAmount *
                                  (1 - taxPercent / 100)
                                ).toFixed(2)}
                              </span>
                            </div>
                          </div>

                          <div className="md:col-span-2 xl:col-span-5 bg-emerald-50/50 p-8 rounded-[40px] border border-emerald-100 mt-8 relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-8 opacity-5">
                              <CreditCard
                                size={80}
                                className="text-emerald-900"
                              />
                            </div>
                            <h5 className="text-xs font-black uppercase tracking-widest text-emerald-600 mb-6 flex items-center gap-3 relative z-10">
                              <Plus size={18} /> Add System Credit (Direct
                              Adjustment)
                            </h5>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
                              <div className="space-y-4">
                                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-4 block">
                                  Amount to Add (₹)
                                </label>
                                <input
                                  type="number"
                                  className="w-full bg-white border border-emerald-100 rounded-[20px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:ring-2 focus:ring-emerald-500/20"
                                  value={adminAddAmount || ""}
                                  onChange={(e) =>
                                    setAdminAddAmount(
                                      e.target.value === ""
                                        ? 0
                                        : parseFloat(e.target.value),
                                    )
                                  }
                                  placeholder="0.00"
                                />
                              </div>
                              <div className="space-y-4">
                                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 ml-4 block">
                                  Reason / Description
                                </label>
                                <input
                                  type="text"
                                  className="w-full bg-white border border-emerald-100 rounded-[20px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:ring-2 focus:ring-emerald-500/20"
                                  value={adminAddReason}
                                  onChange={(e) =>
                                    setAdminAddReason(e.target.value)
                                  }
                                  placeholder="e.g. Compensation, Bonus, Correction"
                                />
                              </div>
                              <div className="flex items-end">
                                <button
                                  onClick={() => {
                                    if (adminAddAmount <= 0)
                                      return alert("Enter valid amount");
                                    if (!adminAddReason.trim())
                                      return alert("Reason is required");
                                    const res = adminAddFunds(
                                      u.id,
                                      adminAddAmount,
                                      adminAddReason,
                                    );
                                    if (res.success) {
                                      alert("Funds added successfully!");
                                      setAdminAddAmount(0);
                                      setAdminAddReason("");
                                    } else {
                                      alert(res.error || "Failed to add funds");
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
                                <Sparkles
                                  size={16}
                                  className="text-indigo-500"
                                />{" "}
                                Recent Activity Log
                              </h5>
                            </div>

                            <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                              {!u.transactions ||
                              u.transactions.length === 0 ? (
                                <div className="bg-white p-10 rounded-[32px] text-center border border-gray-100 border-dashed">
                                  <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest">
                                    No recent transactions recorded
                                  </p>
                                </div>
                              ) : (
                                (u.transactions || []).map((t) => (
                                  <div
                                    key={t.id}
                                    className="bg-white p-6 rounded-[28px] border border-gray-50 flex items-center justify-between shadow-sm hover:shadow-md transition-all"
                                  >
                                    <div className="flex items-center gap-5">
                                      <div
                                        className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-inner
                                    ${
                                      t.type === TransactionType.DEPOSIT ||
                                      t.type === TransactionType.INCOME ||
                                      t.type ===
                                        TransactionType.REFERRAL_COMMISSION ||
                                      t.type ===
                                        TransactionType.GIFT_TRANSFER ||
                                      t.type === TransactionType.REDEEM_GIFT ||
                                      t.type ===
                                        TransactionType.ADMIN_ADJUSTMENT
                                        ? "bg-emerald-50 text-emerald-600"
                                        : "bg-rose-50 text-rose-600"
                                    }`}
                                      >
                                        {t.type === TransactionType.DEPOSIT ||
                                        t.type ===
                                          TransactionType.ADMIN_ADJUSTMENT ? (
                                          <ArrowUpRight size={18} />
                                        ) : t.type ===
                                          TransactionType.WITHDRAWAL ? (
                                          <ArrowDownRight size={18} />
                                        ) : t.type ===
                                            TransactionType.GIFT_TRANSFER ||
                                          t.type ===
                                            TransactionType.WHEEL_SPIN ? (
                                          <Gift size={18} />
                                        ) : (
                                          <Sparkles size={18} />
                                        )}
                                      </div>
                                      <div>
                                        <p className="text-xs font-black text-gray-900">
                                          {t.category}
                                        </p>
                                        <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mt-0.5 opacity-60 leading-tight">
                                          {t.description}
                                        </p>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-4">
                                      <div className="text-right">
                                        <p
                                          className={`text-sm font-serif font-black italic ${
                                            t.type === TransactionType.DEPOSIT ||
                                            t.type === TransactionType.INCOME ||
                                            t.type ===
                                              TransactionType.REFERRAL_COMMISSION ||
                                            t.type ===
                                              TransactionType.GIFT_TRANSFER ||
                                            t.type ===
                                              TransactionType.REDEEM_GIFT ||
                                            t.type ===
                                              TransactionType.WHEEL_SPIN ||
                                            t.type ===
                                              TransactionType.ADMIN_ADJUSTMENT
                                              ? "text-emerald-600"
                                              : "text-rose-600"
                                          }`}
                                        >
                                          {t.type === TransactionType.DEPOSIT ||
                                          t.type === TransactionType.INCOME ||
                                          t.type ===
                                            TransactionType.REFERRAL_COMMISSION ||
                                          t.type ===
                                            TransactionType.GIFT_TRANSFER ||
                                          t.type ===
                                            TransactionType.REDEEM_GIFT ||
                                          t.type === TransactionType.WHEEL_SPIN ||
                                          t.type ===
                                            TransactionType.ADMIN_ADJUSTMENT
                                            ? "+"
                                            : "-"}
                                          ₹{(t.amount || 0).toLocaleString()}
                                        </p>
                                        <p className="text-[8px] font-black text-gray-300 uppercase mt-1">
                                          {new Date(getSafeTime(t.date)).toLocaleDateString()}{" "}
                                          •{" "}
                                          {new Date(getSafeTime(t.date)).toLocaleTimeString(
                                            [],
                                            {
                                              hour: "2-digit",
                                              minute: "2-digit",
                                            },
                                          )}
                                        </p>
                                      </div>
                                      <button
                                        onClick={() => {
                                          if (
                                            confirm(
                                              `Are you sure you want to delete this transaction for ₹${(t.amount || 0).toLocaleString()} (${t.category})? This is irreversible.`
                                            )
                                          ) {
                                            const updatedTransactions = (
                                              u.transactions || []
                                            ).filter((tx) => tx.id !== t.id);
                                            updateUser(u.id, {
                                              transactions: updatedTransactions,
                                            });
                                            alert("Transaction deleted successfully.");
                                          }
                                        }}
                                        title="Delete Transaction"
                                        className="p-2 ml-1 text-rose-500 hover:text-white hover:bg-rose-500 rounded-xl transition-all border border-rose-100 hover:border-transparent cursor-pointer flex items-center justify-center shadow-sm"
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>

                          <div className="mt-12 grid grid-cols-1 lg:grid-cols-2 gap-10">
                            <div className="bg-gray-50 p-6 md:p-10 rounded-[32px] md:rounded-[48px] border border-gray-100 shadow-inner">
                              <div className="flex items-center justify-between mb-8">
                                <h5 className="text-[11px] font-black uppercase tracking-[0.3em] text-gray-400">
                                  User Bank Details
                                </h5>
                                <button
                                  onClick={() => {
                                    if (editUserData.bankDetails) {
                                      updateUser(u.id, {
                                        bankDetails: editUserData.bankDetails,
                                      });
                                      alert(
                                        "User bank details updated successfully.",
                                      );
                                    } else {
                                      alert(
                                        "Please ensure bank details are filled.",
                                      );
                                    }
                                  }}
                                  className="text-[10px] font-black uppercase text-emerald-600 hover:scale-105 transition-transform flex items-center gap-2 bg-emerald-50 px-4 py-2 rounded-full border border-emerald-100"
                                >
                                  <Save size={14} /> Commit Changes
                                </button>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                  <p className="text-[11px] text-gray-500 uppercase font-black ml-4">
                                    Holder Name
                                  </p>
                                  <input
                                    className="w-full text-xs font-black bg-white border border-gray-100 rounded-2xl py-4 px-6 shadow-sm text-gray-900 focus:border-vivo-blue/30 transition-all"
                                    value={
                                      editUserData.bankDetails?.holderName || ""
                                    }
                                    onChange={(e) =>
                                      setEditUserData({
                                        ...editUserData,
                                        bankDetails: {
                                          ...(editUserData.bankDetails || {
                                            accountNumber: "",
                                            bankName: "",
                                            ifscCode: "",
                                            holderName: "",
                                          }),
                                          holderName: e.target.value,
                                        },
                                      })
                                    }
                                  />
                                </div>
                                <div className="space-y-2">
                                  <p className="text-[11px] text-gray-500 uppercase font-black ml-4">
                                    Account #
                                  </p>
                                  <input
                                    className="w-full text-xs font-black bg-white border border-gray-100 rounded-2xl py-4 px-6 shadow-sm font-mono tracking-widest text-gray-900 focus:border-vivo-blue/30 transition-all"
                                    value={
                                      editUserData.bankDetails?.accountNumber ||
                                      ""
                                    }
                                    onChange={(e) =>
                                      setEditUserData({
                                        ...editUserData,
                                        bankDetails: {
                                          ...(editUserData.bankDetails || {
                                            accountNumber: "",
                                            bankName: "",
                                            ifscCode: "",
                                            holderName: "",
                                          }),
                                          accountNumber: e.target.value,
                                        },
                                      })
                                    }
                                  />
                                </div>
                                <div className="space-y-2">
                                  <p className="text-[11px] text-gray-500 uppercase font-black ml-4">
                                    IFSC Code {isFetchingBank && "(!)"}
                                  </p>
                                  <input
                                    className="w-full text-xs font-black bg-white border border-gray-100 rounded-2xl py-4 px-6 shadow-sm uppercase font-mono text-gray-900 focus:border-vivo-blue/30 transition-all"
                                    value={
                                      editUserData.bankDetails?.ifscCode || ""
                                    }
                                    maxLength={11}
                                    onChange={(e) => {
                                      const val = e.target.value
                                        .toUpperCase()
                                        .slice(0, 11);
                                      setEditUserData({
                                        ...editUserData,
                                        bankDetails: {
                                          ...(editUserData.bankDetails || {
                                            accountNumber: "",
                                            bankName: "",
                                            ifscCode: "",
                                            holderName: "",
                                          }),
                                          ifscCode: val,
                                        },
                                      });
                                      if (val.length === 11) {
                                        fetchBankData(val, (data) => {
                                          setEditUserData((prev) => ({
                                            ...prev,
                                            bankDetails: {
                                              ...(prev.bankDetails || {
                                                accountNumber: "",
                                                bankName: "",
                                                ifscCode: "",
                                                holderName: "",
                                              }),
                                              bankName: data.bank,
                                              branchName: data.branch,
                                            },
                                          }));
                                        });
                                      }
                                    }}
                                  />
                                </div>
                                <div className="space-y-2">
                                  <p className="text-[11px] text-gray-500 uppercase font-black ml-4">
                                    Bank Name
                                  </p>
                                  <input
                                    className="w-full text-xs font-black bg-white border border-gray-100 rounded-2xl py-4 px-6 shadow-sm text-gray-900 focus:border-vivo-blue/30 transition-all"
                                    value={
                                      editUserData.bankDetails?.bankName || ""
                                    }
                                    onChange={(e) =>
                                      setEditUserData({
                                        ...editUserData,
                                        bankDetails: {
                                          ...(editUserData.bankDetails || {
                                            accountNumber: "",
                                            bankName: "",
                                            ifscCode: "",
                                            holderName: "",
                                          }),
                                          bankName: e.target.value,
                                        },
                                      })
                                    }
                                  />
                                </div>
                                <div className="space-y-2">
                                  <p className="text-[11px] text-gray-500 uppercase font-black ml-4">
                                    Branch Name
                                  </p>
                                  <input
                                    className="w-full text-xs font-black bg-white border border-gray-100 rounded-2xl py-4 px-6 shadow-sm text-gray-900 focus:border-vivo-blue/30 transition-all"
                                    value={
                                      editUserData.bankDetails?.branchName || ""
                                    }
                                    onChange={(e) =>
                                      setEditUserData({
                                        ...editUserData,
                                        bankDetails: {
                                          ...(editUserData.bankDetails || {
                                            accountNumber: "",
                                            bankName: "",
                                            ifscCode: "",
                                            holderName: "",
                                          }),
                                          branchName: e.target.value,
                                        },
                                      })
                                    }
                                  />
                                </div>
                                <div className="space-y-2">
                                  <p className="text-[11px] text-gray-500 uppercase font-black ml-4">
                                    UPI ID
                                  </p>
                                  <input
                                    className="w-full text-xs font-black bg-white border border-gray-100 rounded-2xl py-4 px-6 shadow-sm text-vivo-blue font-mono focus:border-vivo-blue/30 transition-all"
                                    value={
                                      editUserData.bankDetails?.upiId || ""
                                    }
                                    onChange={(e) =>
                                      setEditUserData({
                                        ...editUserData,
                                        bankDetails: {
                                          ...(editUserData.bankDetails || {
                                            accountNumber: "",
                                            bankName: "",
                                            ifscCode: "",
                                            holderName: "",
                                          }),
                                          upiId: e.target.value,
                                        },
                                      })
                                    }
                                  />
                                </div>
                                <div className="space-y-2">
                                  <p className="text-[11px] text-gray-500 uppercase font-black ml-4">
                                    USDT Address (TRC-20)
                                  </p>
                                  <input
                                    className="w-full text-xs font-black bg-white border border-gray-100 rounded-2xl py-4 px-6 shadow-sm text-emerald-600 font-mono focus:border-vivo-blue/30 transition-all"
                                    value={
                                      editUserData.bankDetails?.usdtAddress || ""
                                    }
                                    onChange={(e) =>
                                      setEditUserData({
                                        ...editUserData,
                                        bankDetails: {
                                          ...(editUserData.bankDetails || {
                                            accountNumber: "",
                                            bankName: "",
                                            ifscCode: "",
                                            holderName: "",
                                          }),
                                          usdtAddress: e.target.value,
                                        },
                                      })
                                    }
                                    placeholder="T..."
                                  />
                                </div>
                              </div>
                            </div>

                            <div className="space-y-8">
                              <div className="bg-gray-50 p-6 md:p-10 rounded-[32px] md:rounded-[48px] border border-gray-100 shadow-inner h-fit">
                                <h5 className="text-[11px] font-black uppercase tracking-[0.3em] text-gray-400 mb-6 md:mb-8">
                                  Security & Referrer
                                </h5>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 md:gap-8">
                                  <div className="p-6 bg-white rounded-3xl border border-gray-100 shadow-sm relative overflow-hidden group/pin">
                                    <div className="absolute top-0 right-0 w-16 h-16 bg-vivo-blue/5 rounded-full -mr-8 -mt-8 group-hover/pin:scale-150 transition-transform"></div>
                                    <p className="text-[11px] text-gray-400 uppercase font-black mb-3">
                                      User PIN
                                    </p>
                                    <div className="flex items-center gap-3 md:gap-4">
                                      <p className="text-xl md:text-2xl font-mono font-black tracking-[0.2em] md:tracking-[0.3em] text-gray-900">
                                        {u.withdrawalPin || "NONE"}
                                      </p>
                                      {u.withdrawalPin && !u.isAdmin && (
                                        <button
                                          onClick={() => {
                                            if (
                                              confirm(
                                                "Are you sure you want to clear this user's security PIN?",
                                              )
                                            ) {
                                              updateUser(u.id, {
                                                withdrawalPin: "",
                                              });
                                              alert(
                                                "Security PIN reset successfully.",
                                              );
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
                                    <p className="text-[11px] text-gray-400 uppercase font-black mb-3">
                                      Referral Code
                                    </p>
                                    <p className="text-lg md:text-xl font-mono font-black uppercase text-vivo-blue tracking-tighter break-all">
                                      {u.referralCode}
                                    </p>
                                  </div>
                                  <div className="sm:col-span-2 p-5 md:p-6 bg-white rounded-3xl border border-gray-100 shadow-sm relative overflow-hidden">
                                    <p className="text-[11px] text-gray-400 uppercase font-black mb-3">
                                      Referred By (User ID)
                                    </p>
                                    <p className="text-sm font-black font-mono uppercase tracking-tighter truncate text-gray-400 bg-gray-50 px-4 py-2 rounded-xl border border-gray-100">
                                      {u.referredBy || "DIRECT_REGISTRATION"}
                                    </p>
                                  </div>
                                </div>
                              </div>

                              <div className="bg-rose-50 p-6 md:p-10 rounded-[32px] md:rounded-[48px] border border-rose-100 shadow-xl shadow-rose-500/5">
                                <h5 className="text-[11px] font-black uppercase text-rose-600 mb-6 md:mb-8 tracking-[0.3em]">
                                  Delete Account (Danger Zone)
                                </h5>
                                <div className="flex flex-col gap-5 md:gap-6">
                                  <div>
                                    <p className="text-sm font-black text-rose-900 mb-2">
                                      Remove User Account
                                    </p>
                                    <p className="text-[10px] text-rose-500 font-bold leading-relaxed uppercase tracking-wider">
                                      Irreversible removal of all funds,
                                      rewards, and personal data. Account will
                                      be deleted permanently.
                                    </p>
                                  </div>
                                  <button
                                    onClick={() =>
                                      handleRemoveUser(u.id, u.phone)
                                    }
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
                                <h5 className="text-xl font-serif font-black italic tracking-tighter text-gray-900">
                                  Active Plan Subscriptions
                                </h5>
                              </div>
                              <span className="text-[10px] font-black bg-white text-gray-500 px-6 py-2 rounded-full border border-gray-100 shadow-sm uppercase tracking-widest">
                                {(u.investments || []).length} Active Plans
                              </span>
                            </div>

                            {(u.investments || []).length === 0 ? (
                              <div className="text-center py-24 border-2 border-dashed border-gray-200 rounded-[40px] opacity-20 bg-gray-50">
                                <p className="text-2xl font-serif font-black italic text-gray-500 uppercase tracking-widest">
                                  No Active Plans
                                </p>
                                <p className="text-[10px] font-black uppercase tracking-[0.2em] mt-3 text-gray-400">
                                  User has no active investment plans
                                </p>
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                                {(u.investments || []).map((inv, idx) => (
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
                                          <p className="text-base font-serif font-black italic text-gray-900 tracking-tight">
                                            {inv.name}
                                          </p>
                                          <p className="text-[9px] font-black uppercase tracking-[0.2em] text-vivo-blue opacity-60">
                                            Plan: {inv.symbol}
                                          </p>
                                        </div>
                                      </div>
                                      <div className="bg-emerald-50 text-emerald-600 px-3 py-1.5 rounded-xl text-[10px] font-black italic shadow-sm border border-emerald-100">
                                        x{inv.shares}
                                      </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4 mb-8 relative z-10">
                                      <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 shadow-inner">
                                        <p className="text-[8px] font-black uppercase opacity-30 mb-1 tracking-widest text-gray-900">
                                          Yield/24h
                                        </p>
                                        <p className="text-base font-serif font-black italic text-emerald-600">
                                          ₹{inv.dailyIncome}
                                        </p>
                                      </div>
                                      <div className="bg-gray-50 p-4 rounded-2xl border border-gray-100 shadow-inner">
                                        <p className="text-[8px] font-black uppercase opacity-30 mb-1 tracking-widest text-gray-900">
                                          Horizon
                                        </p>
                                        <p className="text-base font-serif font-black italic text-gray-900">
                                          {inv.validityDays}{" "}
                                          <span className="text-[10px]">d</span>
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-widest text-gray-400 relative z-10">
                                      <span>
                                        LOGGED:{" "}
                                        {new Date(
                                          getSafeTime(inv.startDate),
                                        ).toLocaleDateString()}
                                      </span>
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
                  ));
              })()}
            </div>
          </div>
        </div>
      ) : activeTab === "redeems" ? (
        <div className="grid grid-cols-12 gap-10 text-gray-900 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="col-span-12 lg:col-span-4 space-y-6">
            <div className="bg-white border border-gray-100 p-10 rounded-[48px] sticky top-10 shadow-xl">
              <h3 className="text-2xl font-serif font-black italic tracking-tighter mb-8 uppercase text-gray-900">
                Mint Redeem Code
              </h3>
              <p className="text-[10px] text-gray-400 font-bold uppercase mb-6 tracking-widest leading-relaxed">
                Redeem codes provide gift balance that can ONLY be used for
                buying plans. These funds cannot be withdrawn.
              </p>
              <form onSubmit={handleCreateRedeem} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">
                    Redeem Code
                  </label>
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
                    <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                      Random Amount
                    </span>
                    <button
                      type="button"
                      onClick={() => setRIsRandom(!rIsRandom)}
                      className={`w-12 h-6 rounded-full transition-all duration-300 relative ${rIsRandom ? "bg-indigo-600" : "bg-gray-200"}`}
                    >
                      <div
                        className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all duration-300 ${rIsRandom ? "left-7" : "left-1"}`}
                      />
                    </button>
                  </div>
                </div>

                {!rIsRandom ? (
                  <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-300">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">
                      Gift Amount (₹)
                    </label>
                    <input
                      type="number"
                      placeholder="1000"
                      className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                      value={rAmount || ""}
                      onChange={(e) => setRAmount(parseFloat(e.target.value))}
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-4 animate-in fade-in slide-in-from-top-2 duration-300">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">
                        Min (₹)
                      </label>
                      <input
                        type="number"
                        placeholder="100"
                        className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                        value={rMinAmount || ""}
                        onChange={(e) =>
                          setRMinAmount(parseFloat(e.target.value))
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">
                        Max (₹)
                      </label>
                      <input
                        type="number"
                        placeholder="500"
                        className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                        value={rMaxAmount || ""}
                        onChange={(e) =>
                          setRMaxAmount(parseFloat(e.target.value))
                        }
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">
                      Max Users
                    </label>
                    <input
                      type="number"
                      placeholder="100"
                      className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                      value={rMaxClaims || ""}
                      onChange={(e) => setRMaxClaims(parseInt(e.target.value))}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">
                      Min VIP Level
                    </label>
                    <select
                      className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm appearance-none"
                      value={rMinVipLevel}
                      onChange={(e) =>
                        setRMinVipLevel(parseInt(e.target.value))
                      }
                    >
                      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((l) => (
                        <option key={l} value={l}>
                          VIP {l}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">
                    Expiration Date (UTC)
                  </label>
                  <input
                    type="datetime-local"
                    className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                    value={rExpiresAt}
                    onChange={(e) => setRExpiresAt(e.target.value)}
                  />
                </div>

                {rError && (
                  <p className="text-rose-600 text-[10px] font-black uppercase tracking-widest bg-rose-50 p-4 rounded-2xl border border-rose-100">
                    {rError}
                  </p>
                )}
                {rSuccess && (
                  <p className="text-emerald-600 text-[10px] font-black uppercase tracking-widest bg-emerald-50 p-4 rounded-2xl border border-emerald-100">
                    {rSuccess}
                  </p>
                )}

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
              <h3 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-gray-900">
                Redeem Code Ledger
              </h3>
              <div className="flex items-center gap-3 bg-gray-50 px-5 py-2 rounded-full border border-gray-100">
                <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                <p className="text-[9px] font-black uppercase tracking-[0.2em] text-gray-400">
                  Gift System Verified
                </p>
              </div>
            </div>

            <div className="bg-white border border-gray-100 rounded-[56px] overflow-hidden shadow-xl">
              <div className="divide-y divide-gray-100">
                {(redeemCodes || []).length === 0 ? (
                  <div className="p-32 text-center opacity-10">
                    <Gift size={64} className="mx-auto mb-6 text-gray-900" />
                    <p className="text-xl font-serif font-black italic uppercase tracking-widest text-gray-900">
                      No Codes Minted
                    </p>
                  </div>
                ) : (
                  [...(redeemCodes || [])].reverse().map((code) => (
                    <div
                      key={code.id}
                      className="p-10 flex items-center justify-between hover:bg-gray-50 transition-all group"
                    >
                      <div className="flex items-center gap-8">
                        <div
                          className={`w-20 h-20 rounded-[28px] flex items-center justify-center shadow-inner transition-all ${code.currentClaims >= code.maxClaims ? "bg-gray-100 text-gray-400" : "bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white"}`}
                        >
                          <Gift size={32} />
                        </div>
                        <div>
                          <div className="flex items-center gap-4 mb-2">
                            <h4
                              className={`text-2xl font-serif font-black italic tracking-tighter uppercase ${code.currentClaims >= code.maxClaims ? "text-gray-400 line-through" : "text-gray-900"}`}
                            >
                              {code.code}
                            </h4>
                            <span
                              className={`text-[10px] font-black uppercase tracking-[0.3em] px-4 py-1 rounded-full border tracking-widest ${code.currentClaims >= code.maxClaims ? "bg-gray-50 text-gray-400 border-gray-200" : "bg-emerald-50 text-emerald-600 border-emerald-100"}`}
                            >
                              {code.currentClaims >= code.maxClaims
                                ? "FULLY REDEEMED"
                                : `${code.maxClaims - code.currentClaims} LEFT`}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.1em]">
                            <span className="flex items-center gap-2">
                              <div
                                className={`w-1.5 h-1.5 rounded-full ${code.currentClaims >= code.maxClaims ? "bg-gray-300" : "bg-emerald-500"}`}
                              />
                              Value:{" "}
                              {code.isRandom
                                ? `₹${code.minAmount}-₹${code.maxAmount}`
                                : `₹${(code.amount || 0).toLocaleString()}`}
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
                                Exp: {new Date(getSafeTime(code.expiresAt)).toLocaleString()}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-6">
                        <button
                          onClick={() => {
                            if (confirm("Delete this redeem code?")) {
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
      ) : activeTab === "promos" ? (
        <div className="grid grid-cols-12 gap-10 text-gray-900 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="col-span-12 lg:col-span-4 space-y-6">
            <div className="bg-white border border-gray-100 p-10 rounded-[48px] sticky top-10 shadow-xl">
              <h3 className="text-2xl font-serif font-black italic tracking-tighter mb-8 uppercase text-gray-900">
                Mint Promo Code
              </h3>
              <form onSubmit={handleCreatePromo} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">
                    Promo Code
                  </label>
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
                      <p className="text-[10px] font-black uppercase tracking-widest text-gray-900">
                        Random Amount
                      </p>
                      <p className="text-[8px] text-gray-400 font-bold uppercase mt-0.5">
                        Generate a random reward range
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPIsRandom(!pIsRandom)}
                      className={`w-12 h-6 rounded-full transition-all relative ${pIsRandom ? "bg-vivo-blue" : "bg-gray-200"}`}
                    >
                      <div
                        className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-all ${pIsRandom ? "translate-x-6" : "translate-x-0"}`}
                      />
                    </button>
                  </div>

                  {!pIsRandom ? (
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">
                        Fixed Amount (₹)
                      </label>
                      <input
                        type="number"
                        placeholder="500"
                        className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                        value={pAmount || ""}
                        onChange={(e) => setPAmount(parseFloat(e.target.value))}
                      />
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">
                          Min (₹)
                        </label>
                        <input
                          type="number"
                          placeholder="100"
                          className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                          value={pMinAmount || ""}
                          onChange={(e) =>
                            setPMinAmount(parseFloat(e.target.value))
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">
                          Max (₹)
                        </label>
                        <input
                          type="number"
                          placeholder="1000"
                          className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                          value={pMaxAmount || ""}
                          onChange={(e) =>
                            setPMaxAmount(parseFloat(e.target.value))
                          }
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">
                      Minimum VIP Level Required
                    </label>
                    <select
                      className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm appearance-none cursor-pointer"
                      value={pMinVipLevel}
                      onChange={(e) =>
                        setPMinVipLevel(parseInt(e.target.value))
                      }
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
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">
                    Maximum Valid Redemptions
                  </label>
                  <input
                    type="number"
                    placeholder="100"
                    className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                    value={pMaxClaims || ""}
                    onChange={(e) => setPMaxClaims(parseInt(e.target.value))}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">
                    Expiration Date (UTC)
                  </label>
                  <input
                    type="datetime-local"
                    className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                    value={pExpiresAt}
                    onChange={(e) => setPExpiresAt(e.target.value)}
                  />
                </div>

                {pError && (
                  <p className="text-rose-600 text-[10px] font-black uppercase tracking-widest bg-rose-50 p-4 rounded-2xl border border-rose-100">
                    {pError}
                  </p>
                )}
                {pSuccess && (
                  <p className="text-emerald-600 text-[10px] font-black uppercase tracking-widest bg-emerald-50 p-4 rounded-2xl border border-emerald-100">
                    {pSuccess}
                  </p>
                )}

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
              <h3 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-gray-900">
                Distribution Ledger
              </h3>
              <div className="flex items-center gap-3 bg-gray-50 px-5 py-2 rounded-full border border-gray-100">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <p className="text-[9px] font-black uppercase tracking-[0.2em] text-gray-400">
                  Secure Sync Verified
                </p>
              </div>
            </div>

            <div className="bg-white border border-gray-100 rounded-[56px] overflow-hidden shadow-xl">
              <div className="divide-y divide-gray-100">
                {(promoCodes || []).length === 0 ? (
                  <div className="p-32 text-center opacity-10">
                    <Gift size={64} className="mx-auto mb-6 text-gray-900" />
                    <p className="text-xl font-serif font-black italic uppercase tracking-widest text-gray-900">
                      Vault Empty
                    </p>
                  </div>
                ) : (
                  (promoCodes || []).map((promo) => (
                    <div
                      key={promo.id}
                      className="p-10 flex items-center justify-between hover:bg-gray-50 transition-all group"
                    >
                      <div className="flex items-center gap-8">
                        <div className="w-20 h-20 bg-gray-50 text-vivo-blue rounded-[28px] flex items-center justify-center shadow-inner group-hover:bg-vivo-blue group-hover:text-white transition-all">
                          <Gift size={32} />
                        </div>
                        <div>
                          <div className="flex items-center gap-4 mb-2">
                            <h4 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-gray-900">
                              {promo.code}
                            </h4>
                            <span className="text-[10px] font-black uppercase tracking-[0.3em] bg-emerald-50 text-emerald-600 px-4 py-1 rounded-full border border-emerald-100">
                              Valid
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-4 text-[10px] font-black text-gray-400 uppercase tracking-[0.1em]">
                            <span className="flex items-center gap-2">
                              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              {promo.isRandom
                                ? `₹${promo.minAmount} - ₹${promo.maxAmount} (Random)`
                                : `₹${(promo.amount || 0).toLocaleString()} Fixed`}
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
                                Exp:{" "}
                                {new Date(getSafeTime(promo.expiresAt)).toLocaleString()}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-12">
                        <div className="text-right hidden sm:block">
                          <p className="text-[9px] font-black uppercase text-gray-400 mb-3 tracking-[0.2em]">
                            Usage Saturation
                          </p>
                          <div className="flex items-center gap-4">
                            <div className="w-40 h-2.5 bg-gray-100 rounded-full overflow-hidden shadow-inner p-0.5">
                              <div
                                className="h-full bg-vivo-blue rounded-full transition-all duration-1000"
                                style={{
                                  width: `${(promo.currentClaims / promo.maxClaims) * 100}%`,
                                }}
                              />
                            </div>
                            <span className="text-xs font-black font-serif italic text-gray-900">
                              {promo.currentClaims}
                              <span className="opacity-20 mx-1">/</span>
                              {promo.maxClaims}
                            </span>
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
      ) : activeTab === "notifications" ? (
        <AdminNotificationPanel
          allUsers={allUsers}
          promoCodes={promoCodes}
          redeemCodes={redeemCodes}
          updateUser={updateUser}
        />
      ) : activeTab === "captcha" ? (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 text-gray-900">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h2 className="text-3xl font-serif font-black italic uppercase tracking-tighter text-gray-900">
                Captcha Job Management
              </h2>
              <p className="text-xs text-gray-400 uppercase tracking-wider font-extrabold mt-1">
                Configure part-time typing jobs and view solver engagement
              </p>
            </div>
          </div>

          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white border border-gray-100 p-6 rounded-[28px] shadow-sm flex items-center gap-5">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-500">
                <Users size={28} />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-gray-400">Total Joined Users</span>
                <h4 className="text-2xl font-serif font-black italic text-gray-900 mt-1">
                  {(allUsers || []).filter((u) => (u.captchaCount || 0) > 0).length} <span className="text-xs text-gray-400 font-sans font-bold">Typers</span>
                </h4>
              </div>
            </div>

            <div className="bg-white border border-gray-100 p-6 rounded-[28px] shadow-sm flex items-center gap-5">
              <div className="w-14 h-14 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-500">
                <Zap size={28} />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-gray-400">Total Captchas Solved</span>
                <h4 className="text-2xl font-serif font-black italic text-gray-900 mt-1">
                  {(allUsers || []).reduce((sum, u) => sum + (u.captchaCount || 0), 0).toLocaleString()} <span className="text-xs text-gray-400 font-sans font-bold">Solved</span>
                </h4>
              </div>
            </div>

            <div className="bg-white border border-gray-100 p-6 rounded-[28px] shadow-sm flex items-center gap-5">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-500">
                <CreditCard size={28} />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-gray-400">Total Capital Distributed</span>
                <h4 className="text-2xl font-serif font-black italic text-emerald-600 mt-1">
                  ₹{(allUsers || []).reduce((sum, u) => sum + (u.captchaEarnings || 0), 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </h4>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Setting Configuration Card */}
            <div className="bg-white border border-gray-100 p-8 rounded-[36px] shadow-md space-y-6">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-slate-900 text-white rounded-2xl">
                  <Save size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-serif font-black italic uppercase tracking-tight text-gray-900">Job Pricing</h3>
                  <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Per Captcha Payout Amount</p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-black uppercase tracking-wider text-gray-400 block mb-2">Payout rate (INR / ₹)</label>
                  <div className="flex bg-gray-50 border border-gray-100 p-1 rounded-2xl items-center focus-within:border-gray-200 transition-all">
                    <span className="pl-4 text-sm font-black text-gray-400">₹</span>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      className="flex-1 bg-transparent border-none outline-none p-3 text-sm font-black text-gray-900 placeholder:text-gray-300"
                      placeholder="e.g. 2.50"
                      value={captchaRewardRate}
                      onChange={(e) => setCaptchaRewardRate(e.target.value)}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    const parsed = parseFloat(captchaRewardRate);
                    if (isNaN(parsed) || parsed <= 0) {
                      addToast({
                        id: String(Date.now()),
                        type: "error",
                        title: "Invalid Pricing Rate",
                        message: "Please specify a numeric payout rate greater than zero."
                      });
                      return;
                    }
                    try {
                      await updateAppSetting("captchaReward", parsed);
                      addToast({
                        id: String(Date.now()),
                        type: "success",
                        title: "Pricing Updated",
                        message: `Successfully set part-time captcha payout rate to ₹${parsed.toFixed(2)} per capture.`
                      });
                    } catch (err) {
                      addToast({
                        id: String(Date.now()),
                        type: "error",
                        title: "Update Failed",
                        message: "Could not save captcha pricing parameter."
                      });
                    }
                  }}
                  className="w-full py-4 bg-slate-900 text-white rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-slate-800 hover:scale-[1.02] transition-all shadow-md flex items-center justify-center gap-2"
                >
                  <Check size={16} /> Save Rate Configuration
                </button>
              </div>

              <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4 text-[11px] text-amber-800 space-y-2 leading-relaxed">
                <p className="font-extrabold uppercase tracking-wide flex items-center gap-1"><Sparkles size={12} className="shrink-0"/> Admin Notice</p>
                <p>Establishing higher CAPTCHA payouts accelerates user capital buildup. Current baseline setting is <strong>₹{appSettings?.captchaReward || "2.50"}</strong>.</p>
                <p>Eligible users with VIP Level 1+ can participate in the typing job on their dashboard.</p>
              </div>
            </div>

            {/* Engagement list */}
            <div className="bg-white border border-gray-100 p-8 rounded-[36px] shadow-md lg:col-span-2 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-slate-100 text-gray-700 rounded-2xl">
                    <Users size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg font-serif font-black italic uppercase tracking-tight text-gray-900">Solver Roll Call</h3>
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Typer statistics & progress</p>
                  </div>
                </div>

                <div className="bg-gray-50 border border-gray-100 px-4 py-2 rounded-2xl flex items-center gap-2 max-w-xs shrink-0 self-start sm:self-auto">
                  <Search size={14} className="text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search by name/phone..."
                    className="bg-transparent border-none outline-none text-xs font-bold text-gray-900 placeholder:text-gray-300 w-full"
                    value={captchaSearch}
                    onChange={(e) => setCaptchaSearch(e.target.value)}
                  />
                  {captchaSearch && (
                    <button onClick={() => setCaptchaSearch("")} className="text-[10px] font-extrabold uppercase text-gray-400 hover:text-gray-900">Clear</button>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto border border-gray-100 rounded-3xl">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100 text-gray-400">
                      <th className="p-4 text-[10px] font-black uppercase tracking-wider">Typer Profile</th>
                      <th className="p-4 text-[10px] font-black uppercase tracking-wider">VIP Level</th>
                      <th className="p-4 text-[10px] font-black uppercase tracking-wider">Captchas Typed</th>
                      <th className="p-4 text-[10px] font-black uppercase tracking-wider">Total Earnings</th>
                      <th className="p-4 text-[10px] font-black uppercase tracking-wider text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 text-xs">
                    {(allUsers || [])
                      .filter((u) => {
                        if (captchaSearch.trim()) {
                          const q = captchaSearch.toLowerCase().trim();
                          const matchesPhone = u.phone && u.phone.toLowerCase().includes(q);
                          const matchesName = u.name && u.name.toLowerCase().includes(q);
                          const matchesId = u.id && u.id.toLowerCase().includes(q);
                          if (!matchesPhone && !matchesName && !matchesId) return false;
                        }
                        return (u.captchaCount || 0) > 0 || (u.vipLevel || 0) >= 1;
                      })
                      .map((u) => {
                        return (
                          <tr key={u.id} className="hover:bg-gray-50/50 transition-colors">
                            <td className="p-4">
                              <div className="font-extrabold text-gray-900">{u.name || "Anonymous Solver"}</div>
                              <div className="text-[10px] text-gray-400 font-mono mt-0.5">{u.phone || u.id}</div>
                            </td>
                            <td className="p-4">
                              <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider ${
                                (u.vipLevel || 0) >= 1
                                  ? "bg-indigo-100 text-indigo-700"
                                  : "bg-gray-100 text-gray-600"
                              }`}>
                                VIP {u.vipLevel || 0}
                              </span>
                            </td>
                            <td className="p-4 font-mono font-bold text-gray-900">
                              {(u.captchaCount || 0).toLocaleString()}
                            </td>
                            <td className="p-4 font-mono font-extrabold text-emerald-600">
                              ₹{(u.captchaEarnings || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="p-4 text-right">
                              <button
                                onClick={() => {
                                  const countStr = prompt(`Set new CAPTCHA count solved for user ${u.phone}:`, String(u.captchaCount || 0));
                                  if (countStr === null) return;
                                  const countNum = parseInt(countStr);
                                  if (isNaN(countNum) || countNum < 0) {
                                    alert("Oops! Invalid non-negative count specified.");
                                    return;
                                  }

                                  const earningsStr = prompt(`Set total CAPTCHA earnings (INR ₹) for user ${u.phone}:`, String(u.captchaEarnings || 0));
                                  if (earningsStr === null) return;
                                  const earningsNum = parseFloat(earningsStr);
                                  if (isNaN(earningsNum) || earningsNum < 0) {
                                    alert("Oops! Invalid non-negative earnings specified.");
                                    return;
                                  }

                                  updateUser(u.id, {
                                    captchaCount: countNum,
                                    captchaEarnings: earningsNum
                                  });
                                  addToast({
                                    id: String(Date.now()),
                                    type: "success",
                                    title: "Solver Adjusted",
                                    message: `Successfully set CAPTCHA count to ${countNum} and CAPTCHA earnings to ₹${earningsNum.toFixed(2)} for ${u.phone}.`
                                  });
                                }}
                                className="px-3 py-1.5 bg-gray-50 hover:bg-slate-900 border border-gray-100 hover:text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all"
                              >
                                Edit stats
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    {(allUsers || []).filter((u) => (u.captchaCount || 0) > 0 || (u.vipLevel || 0) >= 1).length === 0 && (
                      <tr>
                        <td colSpan={5} className="p-8 text-center text-gray-400 font-bold uppercase tracking-wider">
                          No users have joined or are eligible for the CAPTCHA Typing Job yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : activeTab === "settings" ? (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 text-gray-900">
          <div className="bg-white border border-gray-100 p-6 md:p-10 rounded-[32px] md:rounded-[48px] shadow-xl relative overflow-hidden">
            {/* Real-time Save Status Badge */}
            {saveStatus && (
              <div className="absolute top-6 right-6 md:top-10 md:right-10 flex items-center gap-2 bg-slate-900 text-white px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest shadow-md animate-bounce">
                <span className="w-2.5 h-2.5 bg-green-400 rounded-full animate-ping" />
                {saveStatus}
              </div>
            )}

            <div className="mb-8">
              <h3 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-gray-900">
                System Configuration
              </h3>
              <p className="text-[10px] uppercase font-black text-gray-400 tracking-[0.2em] mt-1">
                Manage global app settings • Synchronized in Real-Time
              </p>
            </div>

            <div className="space-y-6">
              <div>
                <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-2 block">
                  Invite Link Domain
                </label>
                <input
                  type="text"
                  value={localSettings?.inviteDomain ?? appSettings?.inviteDomain ?? ""}
                  onChange={(e) =>
                    handleUpdateSettingDraft("inviteDomain", e.target.value)
                  }
                  placeholder="https://vivo-india.co.in"
                  className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-sm font-bold text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm focus:outline-none focus:border-vivo-blue"
                />
                <p className="text-[10px] text-gray-400 ml-4 mt-2 font-bold uppercase">
                  This base URL will be used when generating referral/invite links.
                </p>
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-2 block">
                  Deposit UPI ID
                </label>
                <input
                  type="text"
                  value={localSettings?.depositUpi ?? appSettings?.depositUpi ?? ""}
                  onChange={(e) =>
                    handleUpdateSettingDraft("depositUpi", e.target.value)
                  }
                  placeholder="vivoofficial@ybl"
                  className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-sm font-bold text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm focus:outline-none focus:border-vivo-blue"
                />
                <p className="text-[10px] text-gray-400 ml-4 mt-2 font-bold uppercase">
                  This UPI ID will be copied by users when they submit deposit requests.
                </p>
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-2 block">
                  Deposit Bank Account Holder Name
                </label>
                <input
                  type="text"
                  value={localSettings?.depositBankHolder ?? appSettings?.depositBankHolder ?? ""}
                  onChange={(e) =>
                    handleUpdateSettingDraft("depositBankHolder", e.target.value)
                  }
                  placeholder="Manoj N K"
                  className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-sm font-bold text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm focus:outline-none focus:border-vivo-blue"
                />
                <p className="text-[10px] text-gray-400 ml-4 mt-2 font-bold uppercase">
                  The beneficiary name for manual bank deposits.
                </p>
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-2 block">
                  Deposit Bank Name
                </label>
                <input
                  type="text"
                  value={localSettings?.depositBankName ?? appSettings?.depositBankName ?? ""}
                  onChange={(e) =>
                    handleUpdateSettingDraft("depositBankName", e.target.value)
                  }
                  placeholder="Fino payment bank"
                  className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-sm font-bold text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm focus:outline-none focus:border-vivo-blue"
                />
                <p className="text-[10px] text-gray-400 ml-4 mt-2 font-bold uppercase">
                  The bank name for manual bank deposits.
                </p>
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-2 block">
                  Deposit Bank Account Number
                </label>
                <input
                  type="text"
                  value={localSettings?.depositBankAccountNumber ?? appSettings?.depositBankAccountNumber ?? ""}
                  onChange={(e) =>
                    handleUpdateSettingDraft("depositBankAccountNumber", e.target.value)
                  }
                  placeholder="30001453608"
                  className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-sm font-bold text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm focus:outline-none focus:border-vivo-blue"
                />
                <p className="text-[10px] text-gray-400 ml-4 mt-2 font-bold uppercase">
                  The account number for manual bank deposits.
                </p>
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-2 block">
                  Deposit Bank IFSC Code
                </label>
                <input
                  type="text"
                  value={localSettings?.depositBankIfsc ?? appSettings?.depositBankIfsc ?? ""}
                  onChange={(e) =>
                    handleUpdateSettingDraft("depositBankIfsc", e.target.value)
                  }
                  placeholder="FINO0009001"
                  className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-sm font-bold text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm focus:outline-none focus:border-vivo-blue"
                />
                <p className="text-[10px] text-gray-400 ml-4 mt-2 font-bold uppercase">
                  The bank branch IFSC code for manual bank deposits.
                </p>
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-2 block">
                  Minimum Deposit amount
                </label>
                <input
                  type="number"
                  value={localSettings?.minDeposit ?? appSettings?.minDeposit ?? 599}
                  onChange={(e) =>
                    handleUpdateSettingDraft("minDeposit", e.target.value)
                  }
                  placeholder="599"
                  className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-sm font-bold text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm focus:outline-none focus:border-vivo-blue"
                />
                <p className="text-[10px] text-gray-400 ml-4 mt-2 font-bold uppercase">
                  The minimum deposit required to submit a recharge request.
                </p>
              </div>

              <div>
                <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-2 block">
                  Minimum Withdrawal amount
                </label>
                <input
                  type="number"
                  value={localSettings?.minWithdrawal ?? appSettings?.minWithdrawal ?? 280}
                  onChange={(e) =>
                    handleUpdateSettingDraft("minWithdrawal", e.target.value)
                  }
                  placeholder="280"
                  className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-sm font-bold text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm focus:outline-none focus:border-vivo-blue"
                />
                <p className="text-[10px] text-gray-400 ml-4 mt-2 font-bold uppercase">
                  The minimum balance required to submit a withdrawal request.
                </p>
              </div>

              {/* Support & Welcome Customization */}
              <div className="border-t border-gray-100 pt-8 mt-4 space-y-6">
                <div>
                  <h4 className="text-normal font-serif font-black italic tracking-tighter uppercase text-gray-900 mb-1">
                    Support & Announcement Customizer
                  </h4>
                  <p className="text-[9px] text-gray-400 font-bold uppercase">
                    Dynamically customize customer service links, telegram channels, and welcome page announcement text.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-2 block">
                      App Download Link (APK URL)
                    </label>
                    <input
                      type="text"
                      value={localSettings?.appDownloadUrl ?? appSettings?.appDownloadUrl ?? ""}
                      onChange={(e) =>
                        handleUpdateSettingDraft("appDownloadUrl", e.target.value)
                      }
                      placeholder="e.g. https://your-domain.com/Vivo_Elite.apk"
                      className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-sm font-bold text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm focus:outline-none focus:border-vivo-blue"
                    />
                    <p className="text-[10px] text-gray-400 ml-4 mt-2 font-bold uppercase text-blue-600">
                      The direct URL to download the real Android APK file.
                    </p>
                  </div>

                  <div>
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-2 block">
                      Telegram Support Link
                    </label>
                    <input
                      type="text"
                      value={localSettings?.supportTelegram ?? appSettings?.supportTelegram ?? "https://t.me/Radika_Raman"}
                      onChange={(e) =>
                        handleUpdateSettingDraft("supportTelegram", e.target.value)
                      }
                      placeholder="https://t.me/Radika_Raman"
                      className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-sm font-bold text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm focus:outline-none focus:border-vivo-blue"
                    />
                    <p className="text-[10px] text-gray-400 ml-4 mt-2 font-bold uppercase">
                      The Telegram URL for the customer service agent.
                    </p>
                  </div>

                  <div>
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-2 block">
                      WhatsApp Support Link
                    </label>
                    <input
                      type="text"
                      value={localSettings?.supportWhatsapp ?? appSettings?.supportWhatsapp ?? "https://wa.me/+918050802275"}
                      onChange={(e) =>
                        handleUpdateSettingDraft("supportWhatsapp", e.target.value)
                      }
                      placeholder="https://wa.me/+918050802275"
                      className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-sm font-bold text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm focus:outline-none focus:border-vivo-blue"
                    />
                    <p className="text-[10px] text-gray-400 ml-4 mt-2 font-bold uppercase">
                      The WhatsApp URL for customer service (must be wa.me link without showing phone number inside the application text).
                    </p>
                  </div>

                  <div>
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-2 block">
                      Telegram Channel Link
                    </label>
                    <input
                      type="text"
                      value={localSettings?.channelTelegram ?? appSettings?.channelTelegram ?? "https://t.me/Vivo_no1"}
                      onChange={(e) =>
                        handleUpdateSettingDraft("channelTelegram", e.target.value)
                      }
                      placeholder="https://t.me/Vivo_no1"
                      className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-sm font-bold text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm focus:outline-none focus:border-vivo-blue"
                    />
                    <p className="text-[10px] text-gray-400 ml-4 mt-2 font-bold uppercase">
                      The official Telegram channel URL.
                    </p>
                  </div>

                  <div>
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-2 block">
                      Welcome Dialog Title
                    </label>
                    <input
                      type="text"
                      value={localSettings?.welcomeTitle ?? appSettings?.welcomeTitle ?? "★ OFFICIAL PLATFORM RELEASES ★"}
                      onChange={(e) =>
                        handleUpdateSettingDraft("welcomeTitle", e.target.value)
                      }
                      placeholder="★ OFFICIAL PLATFORM RELEASES ★"
                      className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-sm font-bold text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm focus:outline-none focus:border-vivo-blue"
                    />
                    <p className="text-[10px] text-gray-400 ml-4 mt-2 font-bold uppercase">
                      Bold header displayed on the welcome page under the launch image.
                    </p>
                  </div>

                  <div>
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-2 block">
                      Welcome Launch Subtitle
                    </label>
                    <input
                      type="text"
                      value={localSettings?.welcomeSubtitle ?? appSettings?.welcomeSubtitle ?? "Launching Worldwide on July 22nd"}
                      onChange={(e) =>
                        handleUpdateSettingDraft("welcomeSubtitle", e.target.value)
                      }
                      placeholder="Launching Worldwide on July 22nd"
                      className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-sm font-bold text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm focus:outline-none focus:border-vivo-blue"
                    />
                    <p className="text-[10px] text-gray-400 ml-4 mt-2 font-bold uppercase">
                      Supporting subtitle displayed on the welcome page.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-2 block">
                    Welcome Banner Text Announcement
                  </label>
                  <textarea
                    value={localSettings?.welcomeAnnouncement ?? appSettings?.welcomeAnnouncement ?? "We are thrilled to announce that our official vivo platform will be available to download from the Google Play Store and Apple App Store on July 22nd."}
                    onChange={(e) =>
                      handleUpdateSettingDraft("welcomeAnnouncement", e.target.value)
                    }
                    placeholder="We are thrilled to announce..."
                    rows={3}
                    className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-sm font-bold text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm focus:outline-none focus:border-vivo-blue font-sans"
                  />
                  <p className="text-[10px] text-gray-400 ml-4 mt-2 font-bold uppercase">
                    Description text displayed in the flyer card at the bottom.
                  </p>
                </div>
              </div>

              {/* Lucky Spin Configurations */}
              <div className="border-t border-gray-100 pt-8 mt-4 space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h4 className="text-normal font-serif font-black italic tracking-tighter uppercase text-gray-900 mb-1">
                      Lucky Spin Winning Setup
                    </h4>
                    <p className="text-[9px] text-gray-400 font-bold uppercase">
                      Configure spin combinations, odds, and payouts.
                    </p>
                  </div>
                  
                  {/* Mode badge indicator */}
                  <div className="bg-blue-50 text-vivo-blue rounded-xl py-2 px-4 inline-block font-sans text-[9px] font-black tracking-widest uppercase self-start">
                    ACTIVE: {localSettings?.luckySpinMode || appSettings?.luckySpinMode || "restricted"}
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-2 block">
                    Spin Mode / Restriction
                  </label>
                  <select
                    value={localSettings?.luckySpinMode || appSettings?.luckySpinMode || "restricted"}
                    onChange={(e) =>
                      handleUpdateSettingDraft("luckySpinMode", e.target.value)
                    }
                    className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-sm font-bold text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm focus:outline-none focus:border-vivo-blue"
                  >
                    <option value="restricted">Option 1: Restricted to ₹5 & ₹10 (High Safety)</option>
                    <option value="all">Option 2: Classic / Enable All Prizes (₹5 - ₹1000)</option>
                    <option value="only_five">Option 3: Always Win ₹5 Only</option>
                    <option value="only_ten">Option 4: Always Win ₹10 Only</option>
                  </select>
                  <p className="text-[10px] text-gray-400 ml-4 mt-2 font-bold uppercase">
                    Select the winning pattern you wish to enforce on all dynamic spin operations.
                  </p>
                </div>

                {/* Live Real-time Probability Dashboard Card */}
                <div className="bg-slate-50 border border-slate-100 rounded-[32px] p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-black text-slate-800 uppercase tracking-widest">
                      Live Calculated Odds
                    </p>
                    <p className="text-[9px] text-emerald-500 font-black uppercase tracking-widest">
                      Calculated active probability
                    </p>
                  </div>

                  <div className="space-y-3">
                    {getSpinProbabilities().map((stat) => (
                       <div key={stat.prize} className="space-y-1">
                        <div className="flex justify-between text-[10px] font-black uppercase">
                          <span className="text-slate-500">Prize Segment: ₹{stat.prize}</span>
                          <span className={stat.prob > 0 ? "text-vivo-blue" : "text-slate-300"}>{stat.prob}% Chance</span>
                        </div>
                        <div className="w-full bg-slate-200/50 rounded-full h-2 overflow-hidden">
                          <div 
                            className="bg-vivo-gradient h-full transition-all duration-500"
                            style={{ width: `${stat.prob}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {((localSettings?.luckySpinMode || appSettings?.luckySpinMode) === "all" || (localSettings?.luckySpinMode || appSettings?.luckySpinMode) === "restricted" || !(localSettings?.luckySpinMode || appSettings?.luckySpinMode)) && (
                  <div className="bg-gray-50 border border-gray-100 rounded-[32px] p-6 space-y-4">
                    <p className="text-[10px] font-black text-indigo-500 uppercase tracking-widest ml-1">
                      Probability Weight Customization
                    </p>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-2 mb-1 block">
                          ₹5 Weight
                        </label>
                        <input
                          type="number"
                          value={localSettings?.spinWeight5 ?? appSettings?.spinWeight5 ?? 500}
                          onChange={(e) =>
                            handleUpdateSettingDraft("spinWeight5", e.target.value)
                          }
                          className="w-full bg-white border border-gray-200 rounded-[18px] py-3 px-4 text-xs font-bold text-gray-900 focus:outline-none focus:border-vivo-blue"
                        />
                      </div>

                      <div>
                        <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-2 mb-1 block">
                          ₹10 Weight
                        </label>
                        <input
                          type="number"
                          value={localSettings?.spinWeight10 ?? appSettings?.spinWeight10 ?? 500}
                          onChange={(e) =>
                            handleUpdateSettingDraft("spinWeight10", e.target.value)
                          }
                          className="w-full bg-white border border-gray-200 rounded-[18px] py-3 px-4 text-xs font-bold text-gray-900 focus:outline-none focus:border-vivo-blue"
                        />
                      </div>

                      {((localSettings?.luckySpinMode || appSettings?.luckySpinMode) === "all") && (
                        <>
                          <div>
                            <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-2 mb-1 block">
                              ₹50 Weight
                            </label>
                            <input
                              type="number"
                              value={localSettings?.spinWeight50 ?? appSettings?.spinWeight50 ?? 120}
                              onChange={(e) =>
                                handleUpdateSettingDraft("spinWeight50", e.target.value)
                              }
                              className="w-full bg-white border border-gray-200 rounded-[18px] py-3 px-4 text-xs font-bold text-gray-900 focus:outline-none focus:border-vivo-blue"
                            />
                          </div>

                          <div>
                            <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-2 mb-1 block">
                              ₹200 Weight
                            </label>
                            <input
                              type="number"
                              value={localSettings?.spinWeight200 ?? appSettings?.spinWeight200 ?? 25}
                              onChange={(e) =>
                                handleUpdateSettingDraft("spinWeight200", e.target.value)
                              }
                              className="w-full bg-white border border-gray-200 rounded-[18px] py-3 px-4 text-xs font-bold text-gray-900 focus:outline-none focus:border-vivo-blue"
                            />
                          </div>

                          <div className="col-span-2">
                            <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-2 mb-1 block">
                              ₹1000 Weight
                            </label>
                            <input
                              type="number"
                              value={localSettings?.spinWeight1000 ?? appSettings?.spinWeight1000 ?? 5}
                              onChange={(e) =>
                                handleUpdateSettingDraft("spinWeight1000", e.target.value)
                              }
                              className="w-full bg-white border border-gray-200 rounded-[18px] py-3 px-4 text-xs font-bold text-gray-900 focus:outline-none focus:border-vivo-blue"
                            />
                          </div>
                        </>
                      )}
                    </div>
                    <p className="text-[9px] text-gray-400 leading-relaxed font-bold uppercase ml-1">
                      Note: A higher weight value increases the probability of landing on that prize segment relatively.
                    </p>
                  </div>
                )}

                {((localSettings?.luckySpinMode || appSettings?.luckySpinMode) === "all" || (localSettings?.luckySpinMode || appSettings?.luckySpinMode) === "restricted" || !(localSettings?.luckySpinMode || appSettings?.luckySpinMode)) && (
                  <div className="bg-gray-50 border border-gray-100 rounded-[32px] p-6 space-y-4">
                    <p className="text-[10px] font-black text-indigo-500 uppercase tracking-widest ml-1">
                      Lucky Spin Prize Amounts Customization
                    </p>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-2 mb-1 block">
                          Segment 1 Prize (₹)
                        </label>
                        <input
                          type="number"
                          value={localSettings?.spinPrize5 ?? appSettings?.spinPrize5 ?? 5}
                          onChange={(e) =>
                            handleUpdateSettingDraft("spinPrize5", parseFloat(e.target.value) || 0)
                          }
                          className="w-full bg-white border border-gray-200 rounded-[18px] py-3 px-4 text-xs font-bold text-gray-900 focus:outline-none focus:border-vivo-blue"
                        />
                      </div>

                      <div>
                        <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-2 mb-1 block">
                          Segment 2 Prize (₹)
                        </label>
                        <input
                          type="number"
                          value={localSettings?.spinPrize10 ?? appSettings?.spinPrize10 ?? 10}
                          onChange={(e) =>
                            handleUpdateSettingDraft("spinPrize10", parseFloat(e.target.value) || 0)
                          }
                          className="w-full bg-white border border-gray-200 rounded-[18px] py-3 px-4 text-xs font-bold text-gray-900 focus:outline-none focus:border-vivo-blue"
                        />
                      </div>

                      {((localSettings?.luckySpinMode || appSettings?.luckySpinMode) === "all") && (
                        <>
                          <div>
                            <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-2 mb-1 block">
                              Segment 3 Prize (₹)
                            </label>
                            <input
                              type="number"
                              value={localSettings?.spinPrize50 ?? appSettings?.spinPrize50 ?? 50}
                              onChange={(e) =>
                                handleUpdateSettingDraft("spinPrize50", parseFloat(e.target.value) || 0)
                              }
                              className="w-full bg-white border border-gray-200 rounded-[18px] py-3 px-4 text-xs font-bold text-gray-900 focus:outline-none focus:border-vivo-blue"
                            />
                          </div>

                          <div>
                            <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-2 mb-1 block">
                              Segment 4 Prize (₹)
                            </label>
                            <input
                              type="number"
                              value={localSettings?.spinPrize200 ?? appSettings?.spinPrize200 ?? 200}
                              onChange={(e) =>
                                handleUpdateSettingDraft("spinPrize200", parseFloat(e.target.value) || 0)
                              }
                              className="w-full bg-white border border-gray-200 rounded-[18px] py-3 px-4 text-xs font-bold text-gray-900 focus:outline-none focus:border-vivo-blue"
                            />
                          </div>

                          <div className="col-span-2">
                            <label className="text-[9px] font-black text-gray-400 uppercase tracking-widest ml-2 mb-1 block">
                              Segment 5 Prize (₹)
                            </label>
                            <input
                              type="number"
                              value={localSettings?.spinPrize1000 ?? appSettings?.spinPrize1000 ?? 1000}
                              onChange={(e) =>
                                handleUpdateSettingDraft("spinPrize1000", parseFloat(e.target.value) || 0)
                              }
                              className="w-full bg-white border border-gray-200 rounded-[18px] py-3 px-4 text-xs font-bold text-gray-900 focus:outline-none focus:border-vivo-blue"
                            />
                          </div>
                        </>
                      )}
                    </div>
                    <p className="text-[9px] text-gray-400 leading-relaxed font-bold uppercase ml-1">
                      Note: Customize the cash reward value a user wins when landing on these segments respectively.
                    </p>
                  </div>
                )}
              </div>

              {/* Save Settings Action Bar */}
              <div className="border-t border-slate-100 pt-8 mt-8 flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="text-left">
                  <h4 className="text-sm font-serif font-black italic tracking-tighter uppercase text-slate-900">
                    Unsaved Configuration Changes
                  </h4>
                  <p className="text-[9px] text-slate-400 font-bold uppercase mt-1">
                    Click "Save Settings" to write all new attributes directly to the live system database.
                  </p>
                </div>
                
                <div className="flex gap-4 w-full md:w-auto">
                  <button
                    type="button"
                    onClick={() => setLocalSettings(appSettings)}
                    className="flex-1 md:flex-initial bg-slate-100 hover:bg-slate-200 text-slate-800 py-4 px-8 rounded-full font-black uppercase tracking-widest text-[10px] active:scale-95 transition-all text-center"
                    disabled={isSaving}
                  >
                    Reset Changes
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAllSettings}
                    className="flex-1 md:flex-initial bg-slate-900 hover:bg-black text-white py-4 px-10 rounded-full font-black uppercase tracking-[0.2em] text-[10px] shadow-xl shadow-slate-900/10 flex items-center justify-center gap-2 active:scale-95 transition-all"
                    disabled={isSaving}
                  >
                    {isSaving ? "Saving..." : "Save Settings"}
                  </button>
                </div>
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
                  {editingAssetSymbol ? "Update Plan" : "Create New Plan"}
                </h3>
                {editingAssetSymbol && (
                  <button
                    onClick={() => {
                      setEditingAssetSymbol(null);
                      setNewAsset({
                        symbol: "",
                        name: "",
                        price: 0,
                        dailyIncome: 0,
                        maxQuantity: 1,
                        change24h: 0,
                        type: "Growth",
                      });
                    }}
                    className="text-[10px] font-black uppercase text-rose-500 hover:text-rose-600 transition-colors"
                  >
                    Cancel
                  </button>
                )}
              </div>
              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">
                    Protocol Name & Symbol
                  </label>
                  <div className="flex gap-3">
                    <input
                      type="text"
                      placeholder="Protocol Name..."
                      className="flex-1 bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                      value={newAsset.name}
                      onChange={(e) =>
                        setNewAsset({ ...newAsset, name: e.target.value })
                      }
                    />
                    <input
                      type="text"
                      placeholder="SYM"
                      className="w-24 bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-4 text-xs font-black text-vivo-blue uppercase tracking-widest text-center shadow-inner focus:bg-white transition-all shadow-sm"
                      value={newAsset.symbol}
                      onChange={(e) =>
                        setNewAsset({
                          ...newAsset,
                          symbol: e.target.value?.toUpperCase() || "",
                        })
                      }
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">
                      Cost (INR)
                    </label>
                    <input
                      type="number"
                      placeholder="500"
                      className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                      value={newAsset.price || ""}
                      onChange={(e) =>
                        setNewAsset({
                          ...newAsset,
                          price: parseFloat(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">
                      24h Yield
                    </label>
                    <input
                      type="number"
                      placeholder="110"
                      className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                      value={newAsset.dailyIncome || ""}
                      onChange={(e) =>
                        setNewAsset({
                          ...newAsset,
                          dailyIncome: parseFloat(e.target.value),
                        })
                      }
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">
                    Saturation Limit (Max Qty)
                  </label>
                  <input
                    type="number"
                    placeholder="3"
                    className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-xs font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm"
                    value={newAsset.maxQuantity || ""}
                    onChange={(e) =>
                      setNewAsset({
                        ...newAsset,
                        maxQuantity: parseInt(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 ml-4 mb-1 block">
                    Plan Image URL
                  </label>
                  <input
                    type="text"
                    placeholder="IMAGE_LINK..."
                    className="w-full bg-gray-50 border border-gray-100 rounded-[24px] py-4 px-6 text-[10px] font-black text-gray-900 shadow-inner focus:bg-white transition-all shadow-sm font-mono truncate"
                    value={newAsset.imageUrl || ""}
                    onChange={(e) =>
                      setNewAsset({ ...newAsset, imageUrl: e.target.value })
                    }
                  />
                </div>
                <button
                  onClick={handleAddAsset}
                  className={`w-full ${editingAssetSymbol ? "bg-emerald-600 shadow-emerald-500/20" : "bg-vivo-blue shadow-vivo-blue/20"} text-white py-5 rounded-[24px] font-black uppercase tracking-[0.2em] shadow-xl hover:scale-[1.03] active:scale-[0.98] transition-all mt-4 flex items-center justify-center gap-3`}
                >
                  {editingAssetSymbol ? (
                    <Save size={18} />
                  ) : (
                    <PackagePlus size={18} />
                  )}
                  {editingAssetSymbol ? "Save Changes" : "Add Plan Account"}
                </button>
              </div>
            </div>
          </div>

          <div className="col-span-12 xl:col-span-8">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-gray-900">
                Market Inventory
              </h3>
              <div className="bg-gray-50 px-5 py-2 rounded-full border border-gray-100">
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                  {(marketAssets || []).length} Active SKUs
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {(marketAssets || []).map((asset) => (
                <div
                  key={asset.symbol}
                  className="bg-white border border-gray-100 p-8 rounded-[48px] group hover:border-vivo-blue/30 transition-all text-gray-900 shadow-xl relative overflow-hidden"
                >
                  <div className="absolute top-0 right-0 w-32 h-32 bg-vivo-blue/5 rounded-full -mr-16 -mt-16 blur-3xl opacity-0 group-hover:opacity-100 transition-opacity"></div>

                  <div className="flex items-center justify-between mb-8 relative z-10">
                    <div className="flex items-center gap-5">
                      <div className="w-16 h-16 rounded-[24px] bg-gray-50 overflow-hidden border border-gray-100 shadow-inner p-1">
                        <img
                          src={asset.imageUrl}
                          alt={asset.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover rounded-[18px]"
                        />
                      </div>
                      <div>
                        <p className="text-xl font-serif font-black italic tracking-tighter leading-tight text-gray-900">
                          {asset.name}
                        </p>
                        <p className="text-[10px] font-black uppercase text-vivo-blue tracking-[0.3em] font-mono">
                          {asset.symbol}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setEditingAssetSymbol(asset.symbol);
                          setNewAsset(asset);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className="p-3 text-indigo-500 bg-indigo-50 hover:bg-indigo-600 hover:text-white transition-all border border-indigo-100 rounded-2xl shadow-sm"
                        title="Edit Plan"
                      >
                        <Edit size={20} />
                      </button>
                      <button
                        onClick={() => removeAsset(asset.symbol)}
                        className="p-3 text-rose-500 bg-rose-50 hover:bg-rose-600 hover:text-white transition-all border border-rose-100 rounded-2xl shadow-sm"
                        title="Delete Plan"
                      >
                        <Trash2 size={20} />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 relative z-10">
                    <div className="bg-gray-50 p-5 rounded-[28px] border border-gray-100 shadow-sm backdrop-blur-sm">
                      <p className="text-[9px] font-black uppercase text-gray-400 mb-2 tracking-[0.2em]">
                        Plan Price
                      </p>
                      <p className="text-xl font-serif font-black italic text-gray-900 font-mono">
                        ₹{(asset.price || 0).toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="bg-emerald-50 p-5 rounded-[28px] border border-emerald-100 shadow-sm backdrop-blur-sm">
                      <p className="text-[9px] font-black uppercase text-emerald-600 mb-2 tracking-[0.2em]">
                        Daily Profit
                      </p>
                      <p className="text-xl font-serif font-black italic text-emerald-600 font-mono">
                        ₹{asset.dailyIncome}
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 flex items-center justify-between px-2 text-gray-400">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span className="text-[9px] font-black uppercase tracking-widest">
                        Active Market State
                      </span>
                    </div>
                    <p className="text-[9px] font-black uppercase">
                      Max Qty: {asset.maxQuantity}
                    </p>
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
            onClick={(e) => e.stopPropagation()}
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
                  onClick={async () => {
                    const res = await approveDeposit(selectedDepositRequest.id);
                    if (res && !res.success) {
                      alert(`Error approving deposit: ${res.error}`);
                    } else {
                      alert("Deposit approved successfully!");
                    }
                    setSelectedDepositRequest(null);
                  }}
                  className="bg-emerald-600 text-white px-6 py-2 rounded-full text-xs font-black uppercase tracking-widest flex items-center gap-2 shadow-xl shadow-emerald-900/40"
                >
                  <Check size={14} /> Approve Now
                </button>
                <button
                  onClick={async () => {
                    const res = await rejectDeposit(selectedDepositRequest.id);
                    if (res && !res.success) {
                      alert(`Error rejecting deposit: ${res.error}`);
                    } else {
                      alert("Deposit rejected successfully!");
                    }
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
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-50">
                      UTR Number
                    </p>
                    <p className="text-xl font-mono font-bold">
                      {selectedDepositRequest.utr}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-50">
                      Amount
                    </p>
                    <p className="text-3xl font-black italic">
                      ₹
                      {(selectedDepositRequest.amount || 0).toLocaleString(
                        "en-IN",
                      )}
                    </p>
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
              <h3 className={`text-3xl font-serif italic font-black tracking-tighter ${
                rejectionType === "withdrawal_failed" ? "text-amber-500" : "text-rose-500"
              }`}>
                {rejectionType === "withdrawal_failed" ? "Mark as Failed" : "Reject Request"}
              </h3>
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 leading-relaxed">
                {rejectionType === "withdrawal_failed"
                  ? "Specify the reason for failure. This will be shown to the user."
                  : "Specify the reason for rejection. This will be shown to the user."}
              </p>
            </div>

            <div className="space-y-6">
              <textarea
                className={`w-full h-40 bg-gray-50 border border-gray-100 rounded-[32px] p-8 text-xs font-black text-gray-900 focus:bg-white focus:ring-4 transition-all placeholder:opacity-20 placeholder:font-black tracking-widest leading-loose ${
                  rejectionType === "withdrawal_failed"
                    ? "focus:ring-amber-500/10"
                    : "focus:ring-rose-500/10"
                }`}
                placeholder={
                  rejectionType === "withdrawal_failed"
                    ? "FAILURE REASON (E.G. BANK SERVER DOWN)..."
                    : "REJECTION REASON (E.G. INVALID UTR)..."
                }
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
                  className={`flex-[2] py-5 rounded-[24px] text-[10px] font-black uppercase tracking-widest text-white shadow-2xl transition-all disabled:opacity-50 disabled:grayscale active:scale-95 ${
                    rejectionType === "withdrawal_failed"
                      ? "bg-amber-500 shadow-amber-500/20 hover:bg-amber-600"
                      : "bg-rose-600 shadow-rose-500/20 hover:bg-rose-700"
                  }`}
                >
                  {rejectionType === "withdrawal_failed" ? "Confirm Failure" : "Confirm Rejection"}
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
              <h3 className="text-3xl font-serif italic font-black text-emerald-600 tracking-tighter">
                Confirm Payment
              </h3>
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 leading-relaxed">
                Enter the transaction UTR number, Reference ID, or USDT TXID from your payment app.
              </p>
            </div>

            <div className="space-y-6">
              <div>
                <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-300 ml-4 mb-2 block">
                  TRANSACTION ID / UTR / TXID
                </label>
                <input
                  type="text"
                  maxLength={64}
                  className="w-full bg-gray-50 border border-gray-100 rounded-[32px] p-6 text-xl font-black font-mono text-gray-900 tracking-wider text-center focus:bg-white focus:ring-4 focus:ring-emerald-500/10 transition-all placeholder:opacity-15 shadow-inner"
                  placeholder="ENTER UTR / TXID"
                  value={successUTR}
                  onChange={(e) => {
                    // Allow uppercase alphanumeric character input
                    const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 64);
                    setSuccessUTR(val);
                  }}
                  autoFocus
                />
                <div className="flex justify-between items-center mt-4 px-6 gap-2 text-left">
                  <div className="flex flex-col gap-1 items-start">
                    {(() => {
                      const foundObj = (withdrawalRequests || []).find((req) => req.id === successWithdrawalId);
                      return foundObj ? (
                        <p className="text-[9px] font-black text-[#0a62ff] tracking-tight uppercase">
                          SN: {getSerialNumber(foundObj)}
                        </p>
                      ) : null;
                    })()}
                    <p className="text-[8px] font-bold text-gray-400 tracking-wider uppercase leading-none">
                      ID: {successWithdrawalId}
                    </p>
                  </div>
                  <p
                    className={`text-[9px] font-black ${successUTR.trim().length >= 4 ? "text-emerald-600" : "text-rose-500"} uppercase tracking-[0.2em] whitespace-nowrap`}
                  >
                    {successUTR.length} CHARS
                  </p>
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
                  disabled={successUTR.trim().length < 4}
                  className="flex-[2] py-5 rounded-[24px] text-[10px] font-black uppercase tracking-widest bg-emerald-600 text-white shadow-2xl shadow-emerald-500/20 hover:bg-emerald-700 transition-all disabled:opacity-50 disabled:grayscale active:scale-95"
                >
                  Finalize Disbursal
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
        </div> {/* Closes Main Content Area */}
      </div> {/* Closes Flex Row */}
    </motion.div>
  );
}
