import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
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
  ChevronLeft,
  Zap,
  ExternalLink,
  Smartphone,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useApp, getUserWithdrawableEarnings } from "../lib/store";
import { useTranslation } from "../lib/translations";
import { TransactionType } from "../types";
import { EarningsBreakdownCard } from "./EarningsBreakdownCard";
import { DepositGatewayView } from "./DepositGateway";

export function WalletView() {
  const navigate = useNavigate();
  const { language } = useApp();
  const t = useTranslation(language || "English");
  const {
    balance,
    depositRequests: deposits,
    withdrawalRequests: withdrawals,
    submitDepositRequest: requestDeposit,
    submitWithdrawalRequest: requestWithdrawal,
    currentUser,
    bindBankDetails: updateBankDetails,
    getVipInfo,
    appSettings,
  } = useApp();

  const { withdrawableEarnings, lockedDeposit } = getUserWithdrawableEarnings(currentUser, withdrawals || []);

  const minDepositLimit = appSettings?.minDeposit ?? 599;
  const minWithdrawalLimit = appSettings?.minWithdrawal ?? 280;

  const [searchParams] = useSearchParams();
  const initialMode =
    (searchParams.get("tab") as "deposit" | "withdraw" | "bank") || "deposit";
  const [mode, setMode] = useState<"deposit" | "withdraw" | "bank">(
    initialMode,
  );
  const [amount, setAmount] = useState("");
  const [utr, setUtr] = useState("");
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rechargeStep, setRechargeStep] = useState(1);
  const [isUpiCopied, setIsUpiCopied] = useState(false);
  const [showRedirectModal, setShowRedirectModal] = useState(false);
  const [isRazorpayLoading, setIsRazorpayLoading] = useState(false);

  const handleRazorpayCheckout = async () => {
    const amtVal = parseFloat(amount);
    if (!amount || isNaN(amtVal) || amtVal < minDepositLimit) {
      alert(`Minimum deposit is ₹${minDepositLimit}`);
      return;
    }

    if (!(window as any).Razorpay) {
      alert("Razorpay SDK failed to load. Please check your internet connection.");
      return;
    }

    setIsRazorpayLoading(true);

    try {
      // 1. Create order on backend (amount in paise)
      const paiseAmount = Math.round(amtVal * 100);
      const res = await fetch("/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: paiseAmount, currency: "INR" })
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to create Razorpay order");
      }

      const orderData = await res.json();
      const { order_id } = orderData;

      // 2. Configure Razorpay Standard Checkout options
      const keyId = (import.meta as any).env.VITE_RAZORPAY_KEY_ID || "rzp_test_T7J3iXLzy3oGih";
      
      const options = {
        key: keyId,
        amount: paiseAmount,
        currency: "INR",
        name: "VIVO India",
        description: `Deposit for ID: ${currentUser?.username || "Guest"}`,
        image: "https://www.vivo.com/favicon.ico",
        order_id: order_id,
        handler: async function (response: any) {
          setIsRazorpayLoading(true);
          try {
            const verifyRes = await fetch("/api/verify-payment", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
                userId: currentUser?.id,
                amount: amtVal
              })
            });

            const verifyData = await verifyRes.json();
            if (verifyRes.ok && verifyData.success) {
              alert(`Payment of ₹${amtVal} successful and credited!`);
              window.location.reload();
            } else {
              alert(`Verification failed: ${verifyData.error || "Please contact support."}`);
            }
          } catch (verifyErr: any) {
            console.error("Payment verification error:", verifyErr);
            alert("Error verifying payment signature. Please contact support.");
          } finally {
            setIsRazorpayLoading(false);
          }
        },
        prefill: {
          name: currentUser?.bankDetails?.holderName || currentUser?.username || "",
          contact: currentUser?.phone || ""
        },
        theme: {
          color: "#1d6eed"
        },
        modal: {
          ondismiss: function () {
            setIsRazorpayLoading(false);
          }
        }
      };

      const rzp = new (window as any).Razorpay(options);
      
      rzp.on("payment.failed", function (response: any) {
        setIsRazorpayLoading(false);
        alert(`Payment Failed: ${response.error.description}`);
      });

      rzp.open();

    } catch (err: any) {
      console.error("Razorpay Checkout Error:", err);
      alert(err.message || "Something went wrong during Razorpay checkout.");
      setIsRazorpayLoading(false);
    }
  };

  // Bank logic
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [holderName, setHolderName] = useState("");
  const [upiID, setUpiID] = useState("");
  const [usdtAddress, setUsdtAddress] = useState("");
  const [branchName, setBranchName] = useState("");
  const [isIfscLoading, setIsIfscLoading] = useState(false);
  const [bankError, setBankError] = useState("");
  const [bankEditPin, setBankEditPin] = useState("");
  const [withdrawalTab, setWithdrawalTab] = useState<"bank" | "upi" | "usdt" | "both">("both");

  // Withdrawal PIN
  const [withdrawalPin, setWithdrawalPinInput] = useState("");
  const [showPinDialog, setShowPinDialog] = useState(false);
  const [payoutMethod, setPayoutMethod] = useState<"BANK" | "UPI" | "USDT">("BANK");
  const [paymentChannel, setPaymentChannel] = useState("P-Jwpay");

  const [usdtRate, setUsdtRate] = useState<number>(88.5);
  const [isRateLoading, setIsRateLoading] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    const fetchUsdtRate = async () => {
      try {
        const res = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=inr");
        if (res.ok) {
          const data = await res.json();
          if (data && data.tether && typeof data.tether.inr === "number") {
            const liveRate = data.tether.inr;
            if (active) {
              setUsdtRate(liveRate);
              setIsRateLoading(false);
            }
          }
        }
      } catch (err) {
        console.warn("Failed to fetch live USDT rate, using fallback:", err);
        try {
          const altRes = await fetch("https://min-api.cryptocompare.com/data/price?fsym=USDT&tsyms=INR");
          if (altRes.ok) {
            const altData = await altRes.json();
            if (altData && typeof altData.INR === "number") {
              if (active) {
                setUsdtRate(altData.INR);
                setIsRateLoading(false);
              }
              return;
            }
          }
        } catch (_) {}
        if (active) {
          setIsRateLoading(false);
        }
      }
    };
    fetchUsdtRate();
    const interval = setInterval(fetchUsdtRate, 60000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const vipLevels = [
    { level: 1, deposit: 660, fee: 0.2 },
    { level: 2, deposit: 1050, fee: 0.15 },
    { level: 3, deposit: 2350, fee: 0.12 },
    { level: 4, deposit: 3800, fee: 0.1 },
    { level: 5, deposit: 7000, fee: 0.05 },
    { level: 6, deposit: 25000, fee: 0 },
    { level: 7, deposit: 50000, fee: 0 },
    { level: 8, deposit: 100000, fee: 0 },
  ];

  const currentUserVip = getVipInfo();
  const vipLevel = currentUserVip.level;

  // For UI highlighting, find the corresponding level in our local array
  const activeVip = vipLevels.find((v) => v.level === vipLevel) || vipLevels[0];

  useEffect(() => {
    if (ifscCode.length === 11) {
      validateIFSC();
    } else {
      setBranchName("");
      setBankName("");
    }
  }, [ifscCode]);

  useEffect(() => {
    if (currentUser?.bankDetails) {
      if (!currentUser.bankDetails.accountNumber && currentUser.bankDetails.upiId) {
        setPayoutMethod("UPI");
      } else if (currentUser.bankDetails.accountNumber && !currentUser.bankDetails.upiId) {
        setPayoutMethod("BANK");
      } else if (!currentUser.bankDetails.accountNumber && !currentUser.bankDetails.upiId && currentUser.bankDetails.usdtAddress) {
        setPayoutMethod("USDT");
      }
    }
  }, [currentUser?.bankDetails]);

  const validateIFSC = async () => {
    setIsIfscLoading(true);
    setBankError("");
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

  const handleCopyDepositUpi = (upi: string) => {
    navigator.clipboard.writeText(upi);
    setIsUpiCopied(true);
    setTimeout(() => setIsUpiCopied(false), 2000);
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
    if (mode === "deposit") {
      if (!amount || parseFloat(amount) < minDepositLimit) {
        alert(`Minimum Deposit amount: ₹${minDepositLimit}`);
        return;
      }
      if (!utr || utr.length !== 12 || !screenshot) {
        alert(
          "Transaction Incomplete: 12-Digit UTR and Payment Screenshot required.",
        );
        return;
      }
      setIsSubmitting(true);
      try {
        await requestDeposit(parseFloat(amount), utr, screenshot);
        setMode("withdraw");
        setAmount("");
        setUtr("");
        setScreenshot(null);
        alert("Deposit Request Submitted. Verification in progress.");
      } finally {
        setIsSubmitting(false);
      }
    } else {
      // Check withdrawal timings: 12:45 PM to 12:00 AM (midnight) IST
      const now = new Date();
      const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
      const istDate = new Date(utc + (3600000 * 5.5));
      const hours = istDate.getHours();
      const minutes = istDate.getMinutes();
      const currentMinutes = hours * 60 + minutes;
      if (currentMinutes < 765) {
        alert("Withdrawals are only open between 12:45 PM and 12:00 AM (midnight) Indian Standard Time (IST). Please submit your request during these hours.");
        return;
      }

      let withdrawAmount = parseFloat(amount);
      if (payoutMethod === "USDT") {
        if (!amount || parseFloat(amount) < 3) {
          alert(`Minimum USDT Withdrawal: 3 USDT`);
          return;
        }
        withdrawAmount = parseFloat(amount) * usdtRate;
      } else {
        if (!amount || withdrawAmount < minWithdrawalLimit) {
          alert(`Minimum Withdrawal amount: ₹${minWithdrawalLimit}`);
          return;
        }
      }

      if (withdrawAmount > balance) {
        alert("Insufficient total balance for this withdrawal.");
        return;
      }

      if (withdrawAmount > withdrawableEarnings) {
        alert(`Only earnings can be withdrawn directly. Your maximum withdrawable earnings is ₹${withdrawableEarnings}. Please invest your deposit balance to earn returns.`);
        return;
      }
      setShowPinDialog(true);
    }
  };

  const handleWithdrawalRequestSubmit = async () => {
    if (withdrawalPin !== currentUser?.withdrawalPin) {
      alert("Security PIN mismatch.");
      return;
    }
    setIsSubmitting(true);
    try {
      let finalAmountInInr = parseFloat(amount);
      let passedUsdtAmount = undefined;
      let passedUsdtRate = undefined;

      if (payoutMethod === "USDT") {
        passedUsdtAmount = parseFloat(amount);
        passedUsdtRate = usdtRate;
        finalAmountInInr = passedUsdtAmount * usdtRate;
      }

      const res = await requestWithdrawal(
        finalAmountInInr,
        withdrawalPin,
        payoutMethod,
        passedUsdtAmount,
        passedUsdtRate
      );
      if (res.success) {
        setAmount("");
        setWithdrawalPinInput("");
        setShowPinDialog(false);
        alert("Withdrawal submitted successfully.");
      } else {
        alert(res.error || "Withdrawal failed. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBankSubmit = async () => {
    setBankError("");
    if (bankEditPin !== currentUser?.withdrawalPin) {
      setBankError("Security PIN mismatch.");
      return;
    }

    if (!holderName) {
      setBankError("Please enter your Holder Name.");
      return;
    }

    const payload: {
      holderName: string;
      accountNumber: string;
      bankName: string;
      ifscCode: string;
      upiId: string;
      branchName?: string;
      usdtAddress?: string;
    } = {
      holderName,
      accountNumber: "",
      bankName: "",
      ifscCode: "",
      upiId: "",
      branchName: "",
      usdtAddress: "",
    };

    if (withdrawalTab === "bank") {
      if (!accountNumber || !ifscCode || !bankName) {
        setBankError("Please fill all Bank Card details (Account, IFSC, Bank Name).");
        return;
      }
      payload.accountNumber = accountNumber;
      payload.bankName = bankName;
      payload.ifscCode = ifscCode;
      payload.branchName = branchName;
    } else if (withdrawalTab === "upi") {
      if (!upiID) {
        setBankError("Please fill your UPI ID.");
        return;
      }
      payload.upiId = upiID;
    } else if (withdrawalTab === "usdt") {
      if (!usdtAddress) {
        setBankError("Please enter your USDT Address.");
        return;
      }
      if (!usdtAddress.startsWith("T") || usdtAddress.length < 30) {
        setBankError("Invalid USDT TRC20 Address. TRC20 starts with T and is min 30 chars.");
        return;
      }
      payload.usdtAddress = usdtAddress;
    } else {
      if (!accountNumber || !ifscCode || !bankName || !upiID) {
        setBankError("Please fill all details (Account, IFSC, Bank Name, UPI ID).");
        return;
      }
      payload.accountNumber = accountNumber;
      payload.bankName = bankName;
      payload.ifscCode = ifscCode;
      payload.upiId = upiID;
      payload.branchName = branchName;
    }

    // Optional USDT address if provided in other tabs (bank, upi, both)
    if (withdrawalTab !== "usdt" && usdtAddress.trim()) {
      const cleanUsdt = usdtAddress.trim();
      if (!cleanUsdt.startsWith("T") || cleanUsdt.length < 30) {
        setBankError("Invalid USDT TRC20 Address. TRC20 starts with T and is min 30 characters.");
        return;
      }
      payload.usdtAddress = cleanUsdt;
    }

    setIsSubmitting(true);
    try {
      const res = await updateBankDetails(payload, bankEditPin);

      if (res.success) {
        setMode("withdraw");
        alert("Withdrawal details updated and locked successfully!");
      } else {
        setBankError(res.error || "Failed to update bank details.");
      }
    } catch (err) {
      setBankError("Failed to update withdrawal details.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (mode === "deposit") {
    return <DepositGatewayView />;
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen pb-24 bg-[#F6FBFF]"
    >
      <div className="max-w-5xl xl:max-w-6xl mx-auto px-6 pt-10">
        <div className="space-y-8">

          {/* Balance Card (Only for Withdraw) */}
          {mode === "withdraw" && false && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-10 bg-white border border-slate-100 rounded-[32px] shadow-sm text-center relative overflow-hidden"
            >
              <div className="relative z-10 flex flex-col items-center w-full">
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400 mb-2">
                  Total Wallet Balance
                </p>
                <div className="text-5xl font-serif italic font-black text-slate-900">
                  ₹{(balance || 0).toLocaleString()}
                </div>

                {/* Balance Breakdown Grid */}
                <div className="grid grid-cols-2 gap-4 mt-6 w-full pt-6 border-t border-slate-100/80">
                  <div className="text-center sm:text-left sm:pl-4">
                    <p className="text-[8px] font-black uppercase tracking-[0.2em] text-emerald-600 mb-0.5">
                      Withdrawal Earnings
                    </p>
                    <div className="text-xl font-serif italic font-black text-slate-900">
                      ₹{withdrawableEarnings.toLocaleString()}
                    </div>
                  </div>
                  <div className="text-center sm:text-left sm:pl-6 border-l border-slate-100">
                    <p className="text-[8px] font-black uppercase tracking-[0.2em] text-amber-600 mb-0.5">
                      Locked Deposit
                    </p>
                    <div className="text-xl font-serif italic font-black text-slate-900/60">
                      ₹{lockedDeposit.toLocaleString()}
                    </div>
                  </div>
                </div>

                {currentUser?.giftBalance && currentUser.giftBalance > 0 && (
                  <div className="mt-5 flex items-center gap-2 bg-amber-50 px-4 py-2 rounded-xl border border-amber-100">
                    <span className="text-[9px] font-black text-amber-600 uppercase tracking-widest leading-none">
                      Gift: ₹{currentUser.giftBalance.toLocaleString()}
                    </span>
                  </div>
                )}
              </div>
              {/* Background Accent */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-slate-50 rounded-full -mr-16 -mt-16 z-0" />
            </motion.div>
          )}

          {/* Content Areas */}
          <div className="space-y-6">
            {mode === "deposit" ? (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                {/* Custom Header in Vibrant blue with back arrow */}
                <div className="relative bg-gradient-to-r from-[#0081f9] via-[#0560ef] to-[#0151fe] text-white pt-6 pb-20 px-6 rounded-b-[40px] -mx-6 -mt-10 mb-[-40px] shadow-lg shadow-blue-500/10">
                  <div className="flex items-center gap-3">
                    <button onClick={() => navigate(-1)} className="p-2 hover:bg-white/10 rounded-full transition-colors cursor-pointer">
                      <ChevronLeft size={24} className="text-white" />
                    </button>
                    <h1 className="text-xl font-bold tracking-tight font-sans">Recharge</h1>
                  </div>
                </div>

                {/* Overlapping Balance & Channel Selector Card */}
                <div className="bg-white rounded-[24px] p-6 shadow-md border border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-6 relative z-10 mx-2 -translate-y-8">
                  <div className="flex flex-col gap-1 justify-center">
                    <span className="text-xs text-slate-400 font-medium font-sans">Balance</span>
                    <div className="flex items-center gap-3 text-[#1d6eed] font-black text-4xl">
                      {/* Water Bottle SVG exact replication */}
                      <svg className="w-12 h-10 text-[#008cd3] shrink-0 select-none pb-1" viewBox="0 0 40 32" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <rect x="6" y="10" width="10" height="15" rx="2" fill="#E0F2FE" stroke="#008cd3" strokeWidth="2" />
                        <rect x="8" y="6" width="6" height="4" rx="1" fill="#BAE6FD" stroke="#008cd3" strokeWidth="2" />
                        <line x1="6" y1="14" x2="16" y2="14" stroke="#008cd3" strokeWidth="1.5" />
                        <line x1="6" y1="18" x2="16" y2="18" stroke="#008cd3" strokeWidth="1.5" />
                        <rect x="15" y="12" width="10" height="15" rx="2" fill="#E0F2FE" stroke="#008cd3" strokeWidth="2" />
                        <rect x="17" y="8" width="6" height="4" rx="1" fill="#BAE6FD" stroke="#008cd3" strokeWidth="2" />
                        <line x1="15" y1="16" x2="25" y2="16" stroke="#008cd3" strokeWidth="1.5" />
                        <line x1="15" y1="20" x2="25" y2="20" stroke="#008cd3" strokeWidth="1.5" />
                        <rect x="24" y="14" width="10" height="15" rx="2" fill="#E0F2FE" stroke="#008cd3" strokeWidth="2" />
                        <rect x="26" y="10" width="6" height="4" rx="1" fill="#BAE6FD" stroke="#008cd3" strokeWidth="2" />
                        <line x1="24" y1="18" x2="34" y2="18" stroke="#008cd3" strokeWidth="1.5" />
                        <line x1="24" y1="22" x2="34" y2="22" stroke="#008cd3" strokeWidth="1.5" />
                      </svg>
                      <span className="font-sans font-black tracking-tight text-3xl sm:text-4xl text-[#008cd3]">
                        ×{(balance || 0).toFixed(2)}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {["P-Jwpay", "P-2o", "P-Paytm Only", "P-TomPay"].map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => setPaymentChannel(ch)}
                        className={`py-3 px-2 text-center rounded-[12px] text-[11px] sm:text-xs font-bold transition-all border ${
                          paymentChannel === ch
                            ? "bg-[#1d6eed] text-white border-transparent shadow-md shadow-[#1d6eed]/15"
                            : "bg-slate-50 text-slate-500 border-slate-100 hover:bg-slate-100 hover:text-slate-700"
                        }`}
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                </div>

                {rechargeStep === 1 ? (
                  <div className="space-y-6 px-2 -translate-y-4">
                    {/* User ID & VIP Badge Bar */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-base font-bold text-slate-800 font-sans">
                          ID: {currentUser?.username || "Guest"}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-400 text-white font-sans text-[11px] font-bold flex items-center gap-1">
                          👑 VIP{currentUserVip.level}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setMode("bank")}
                        className="p-2 bg-blue-50 text-[#1d6eed] rounded-lg transition-all cursor-pointer"
                        title="Linked Bank Information"
                      >
                        <Building size={18} />
                      </button>
                    </div>

                    {/* Numeric Input Block */}
                    <div className="bg-white rounded-[16px] border-2 border-blue-500 overflow-hidden focus-within:ring-2 focus-within:ring-blue-600/35 transition-all">
                      <input
                        type="number"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder="Enter"
                        className="w-full bg-transparent border-none py-5 px-6 text-2xl font-black focus:ring-0 text-slate-800 placeholder:text-slate-300"
                      />
                    </div>

                    {/* Quick Deposit Preset Amount Grid */}
                    <div className="grid grid-cols-3 gap-3">
                      {[600, 1000, 2000, 3500, 9000, 25000, 50000, 70000, 100000].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setAmount(preset.toString())}
                          className={`flex flex-col items-center justify-center py-4 px-2 rounded-2xl border transition-all cursor-pointer ${
                            amount === preset.toString()
                              ? "bg-[#1d6eed] border-transparent text-white shadow-md shadow-[#1d6eed]/15"
                              : "bg-slate-50 border-slate-100 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          <div className="flex items-center justify-center gap-1 mb-1">
                            {/* Cute Miniature water bottle icon */}
                            <svg className={`w-4 h-5 shrink-0 ${amount === preset.toString() ? "text-white" : "text-[#1d6eed]"}`} viewBox="0 0 40 32" fill="none" stroke="currentColor" strokeWidth="2">
                              <rect x="15" y="12" width="10" height="15" rx="2" fill="none" stroke="currentColor" strokeWidth="2.5" />
                              <rect x="17" y="8" width="6" height="4" rx="1" fill="none" stroke="currentColor" strokeWidth="2.5" />
                              <line x1="15" y1="16" x2="25" y2="16" stroke="currentColor" strokeWidth="2" />
                              <line x1="15" y1="20" x2="25" y2="20" stroke="currentColor" strokeWidth="2" />
                            </svg>
                            <span className="text-[16px] sm:text-[18px] font-sans font-black tracking-tight flex items-center">
                              ×{preset}
                            </span>
                          </div>
                          <span className={`text-[9px] font-medium tracking-wide ${amount === preset.toString() ? "text-blue-100" : "text-slate-400"}`}>
                            Priced at Rs {preset}
                          </span>
                        </button>
                      ))}
                    </div>

                    {/* Action buttons */}
                    <div className="pt-2 space-y-3">
                      <button
                        type="button"
                        onClick={handleRazorpayCheckout}
                        disabled={isRazorpayLoading}
                        className="w-full bg-[#1c5eed] text-white py-4 bg-gradient-to-r from-[#1c7bfd] to-[#1d5eed] rounded-full font-bold text-lg shadow-md hover:scale-[1.01] active:scale-[0.98] transition-all text-center select-none cursor-pointer flex items-center justify-center gap-2"
                      >
                        {isRazorpayLoading ? (
                          <>
                            <RefreshCw className="animate-spin text-white" size={20} />
                            <span>Processing Online Payment...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles size={20} className="text-yellow-300 animate-pulse" />
                            <span>Pay via Razorpay (Instant)</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const amtVal = parseFloat(amount);
                          if (!amount || isNaN(amtVal) || amtVal < minDepositLimit) {
                            alert(`Minimum deposit is ₹${minDepositLimit}`);
                            return;
                          }
                          setRechargeStep(2);
                        }}
                        className="w-full bg-slate-100 text-slate-700 py-4 hover:bg-slate-200 rounded-full font-bold text-base transition-all text-center select-none cursor-pointer flex items-center justify-center gap-2"
                      >
                        <CreditCard size={18} className="text-slate-500" />
                        <span>Manual UPI & Upload UTR</span>
                      </button>
                    </div>

                    {/* Custom Tips & Guidelines matching image */}
                    <div className="border-t border-slate-100 pt-6 space-y-4">
                      <div className="flex items-center gap-2 text-amber-500 font-sans font-bold">
                        <span className="w-5 h-5 bg-amber-500 text-white rounded-full flex items-center justify-center text-xs font-bold font-sans">!</span>
                        <span className="text-sm font-bold">Tips</span>
                      </div>
                      <div className="space-y-3.5 text-xs sm:text-sm text-slate-500 leading-relaxed font-sans font-medium">
                        <p>
                          If the payment is not credited to the APP account within 10 minutes after successful payment, please contact customer service.
                        </p>
                        <p>
                          Recharge time: <span className="text-amber-500 font-semibold">7×24 hours</span>
                        </p>
                        <p>
                          The minimum recharge amount is <span className="font-bold text-slate-700">₹{minDepositLimit}</span>
                        </p>
                        <p>
                          Your amount is completely safe, and there is no risk of loss
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 border-t border-slate-100 pt-6">
                      <EarningsBreakdownCard currentUser={currentUser} />
                    </div>
                  </div>
                ) : rechargeStep === 2 ? (
                  <div className="space-y-6 px-2 -translate-y-4">
                    {/* Step 2 Back Edit Link */}
                    <button
                      onClick={() => setRechargeStep(1)}
                      className="flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors"
                    >
                      <ChevronLeft size={18} />
                      Edit Amount
                    </button>

                    {/* Manual Payment Option Custom Card */}
                    <div className="bg-white border border-slate-100 p-6 rounded-[24px] shadow-sm flex flex-col items-center justify-center text-center space-y-5">
                      <div className="space-y-1">
                        <p className="text-xs text-slate-400 font-medium font-sans">
                          Total Recharge Amount
                        </p>
                        <h3 className="text-3xl font-black text-[#1d6eed]">
                          ₹{parseFloat(amount || "0").toLocaleString()}
                        </h3>
                      </div>

                      {/* Payment instruction steps styled beautifully with the shiny blue details */}
                      <div className="w-full text-left space-y-3 p-4 bg-blue-50/50 rounded-2xl border border-blue-100 font-sans">
                        <h4 className="text-xs font-bold text-[#1d6eed] flex items-center gap-1.5">
                          <Check size={14} className="text-blue-600" />
                          Payment Instructions:
                        </h4>
                        <ol className="list-decimal list-inside text-xs text-slate-600 space-y-2 leading-relaxed">
                          <li>
                            Click the{" "}
                            <span className="text-slate-900 font-bold font-sans">
                              Pay & Redirect
                            </span>{" "}
                            button below.
                          </li>
                          <li>
                            Open any UPI App on redirect (
                            <span className="text-slate-900 font-bold font-sans">
                              PhonePe, Google Pay, Paytm, or BHIM
                            </span>
                            ).
                          </li>
                          <li>
                            Pay the exact amount of{" "}
                            <span className="text-slate-900 font-bold font-sans">
                              ₹{parseFloat(amount || "0").toLocaleString()}
                            </span>
                            .
                          </li>
                          <li>
                            Copy the{" "}
                            <span className="text-slate-900 font-bold font-sans">
                              12-Digit Ref No. / UTR ID
                            </span>{" "}
                            from your completed transaction.
                          </li>
                        </ol>
                      </div>

                      {/* Pay & Redirect Action Button */}
                      <button
                        type="button"
                        onClick={() => {
                          const upiId = appSettings?.depositUpi || "manoj129@fam";
                          const cleanAmt = parseFloat(amount || "0").toFixed(2);
                          const upiUrl = `upi://pay?pa=${upiId}&pn=VIVO&am=${cleanAmt}&cu=INR`;
                          
                          // Launch scheme
                          window.open(upiUrl, "_self");
                          
                          // Open redirect panel/modal that shows the UPI ID and options
                          setShowRedirectModal(true);
                        }}
                        className="w-full bg-[#1c5eed] text-white py-4 bg-gradient-to-r from-[#1c7bfd] to-[#1d5eed] rounded-full font-bold text-base shadow-md hover:scale-[1.01] active:scale-[0.98] transition-all text-center flex items-center justify-center gap-2 select-none cursor-pointer"
                      >
                        <Zap size={16} className="text-white fill-white animate-pulse" />
                        <span>Pay & Redirect</span>
                      </button>

                      <div className="w-full pt-4 border-t border-slate-100">
                        <button
                          onClick={() => setRechargeStep(3)}
                          className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 py-3.5 rounded-full font-bold text-xs flex items-center justify-center gap-2 active:scale-95 transition-all text-center cursor-pointer"
                        >
                          <span>I paid, go to upload receipt</span>
                          <ArrowRight size={14} className="text-[#1d6eed]" />
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6 px-2 -translate-y-4">
                    {/* Step 3 Back Link */}
                    <button
                      onClick={() => setRechargeStep(2)}
                      className="flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors"
                    >
                      <ChevronLeft size={18} />
                      Back to Payment details
                    </button>

                    <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-100 flex items-center gap-3">
                      <ShieldCheck
                        size={20}
                        className="text-[#1d6eed] shrink-0"
                      />
                      <div className="text-xs font-bold text-[#1d6eed] uppercase tracking-wide">
                        Paid amount:{" "}
                        <span className="text-sm font-black text-[#1d6eed]">
                          ₹{parseFloat(amount).toLocaleString()}
                        </span>
                        . Please input verification details below.
                      </div>
                    </div>

                    {/* UTR Input */}
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-600 block pl-1">
                        12-Digit Reference/UTR Number
                      </label>
                      <div className="bg-slate-50 rounded-2xl border border-slate-200/50 px-5 py-4 focus-within:ring-2 focus-within:ring-blue-600/10 transition-all font-sans">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={12}
                          value={utr}
                          onChange={(e) => setUtr(e.target.value.replace(/\D/g, ""))}
                          placeholder="Enter 12 digit UTR"
                          className="w-full bg-transparent border-none focus:ring-0 text-sm font-bold text-slate-800 placeholder:text-slate-400 tracking-wider font-mono"
                        />
                      </div>
                    </div>

                    {/* Screenshot Upload */}
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-600 block pl-1">
                        Payment Receipt Screenshot
                      </label>
                      <label className="relative flex flex-col items-center justify-center w-full h-44 border-2 border-dashed border-slate-200 rounded-[20px] cursor-pointer hover:bg-slate-50 transition-all overflow-hidden group bg-white">
                        {screenshot ? (
                          <div className="absolute inset-0 w-full h-full">
                            <img
                              src={screenshot}
                              alt="Payment"
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                              <RefreshCw
                                size={24}
                                className="text-white animate-spin-slow"
                              />
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center gap-3">
                            <div className="p-3 bg-slate-50 rounded-full text-slate-400 group-hover:text-blue-600 transition-colors">
                              <Upload size={24} />
                            </div>
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                              Upload screenshot
                            </p>
                          </div>
                        )}
                        <input
                          type="file"
                          className="hidden"
                          accept="image/*"
                          onChange={handleFileChange}
                        />
                      </label>
                    </div>

                    {/* Submit Screenshot & Verification */}
                    <div className="pt-2 font-sans">
                      <button
                        onClick={handleAction}
                        disabled={isSubmitting || !utr || utr.length !== 12 || !screenshot}
                        className="w-full bg-[#1c5eed] text-white py-4 bg-gradient-to-r from-[#1c7bfd] to-[#1d5eed] rounded-full font-bold text-lg shadow-md disabled:opacity-50 disabled:grayscale transition-all text-center select-none cursor-pointer"
                      >
                        {isSubmitting ? "Processing..." : "Submit Deposit"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : mode === "withdraw" ? (
              currentUser?.isWithdrawalLocked ? (
                <div className="p-10 bg-white border border-slate-100 rounded-[44px] shadow-sm text-center relative overflow-hidden space-y-6">
                  <div className="relative w-16 h-16 bg-rose-500 rounded-full flex items-center justify-center mx-auto text-white shadow-lg shadow-rose-500/20">
                    <Lock size={28} />
                  </div>
                  <div>
                    <h3 className="text-xl font-serif italic font-black text-slate-900 uppercase tracking-tighter col-span-full">
                      Withdrawal Account Locked
                    </h3>
                    <p className="text-[9px] font-black uppercase tracking-[0.2em] text-rose-500 italic mt-3">
                      Withdrawals are temporarily restricted
                    </p>
                  </div>
                  <p className="text-xs font-semibold text-slate-500 leading-relaxed max-w-sm mx-auto">
                    Your withdrawals have been suspended by the administrator. Please contact our 24/7 client services department online to verify your identity and restore access.
                  </p>
                  <div className="pt-4">
                    <a
                      href={appSettings?.supportTelegram ?? "https://t.me/Radika_Raman"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-3 bg-rose-600 text-white px-8 py-4 rounded-[24px] text-[10px] font-black uppercase tracking-widest hover:scale-[1.02] active:scale-95 transition-all shadow-md shadow-rose-500/20"
                    >
                      <MessageCircle size={16} /> Contact Support
                    </a>
                  </div>
                </div>
              ) : (
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                  {/* Custom Header in Vibrant blue with back arrow */}
                  <div className="relative bg-gradient-to-r from-[#0081f9] via-[#0560ef] to-[#0151fe] text-white pt-6 pb-20 px-6 rounded-b-[40px] -mx-6 -mt-10 mb-[-40px] shadow-lg shadow-blue-500/10">
                    <div className="flex items-center gap-3">
                      <button onClick={() => navigate(-1)} className="p-2 hover:bg-white/10 rounded-full transition-colors cursor-pointer">
                        <ChevronLeft size={24} className="text-white" />
                      </button>
                      <h1 className="text-xl font-bold tracking-tight font-sans">Withdraw</h1>
                    </div>
                  </div>

                  {/* Overlapping Balance Card */}
                  <div className="bg-white rounded-[24px] p-6 shadow-md border border-slate-100 flex flex-col gap-1 relative z-10 mx-2 -translate-y-8">
                    <span className="text-xs text-slate-400 font-medium font-sans">Balance</span>
                    <div className="flex items-center gap-3 text-[#1d6eed] font-black text-4xl">
                      {/* Water Bottle SVG exact replication */}
                      <svg className="w-12 h-10 text-[#008cd3] shrink-0 select-none pb-1" viewBox="0 0 40 32" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <rect x="6" y="10" width="10" height="15" rx="2" fill="#E0F2FE" stroke="#008cd3" strokeWidth="2" />
                        <rect x="8" y="6" width="6" height="4" rx="1" fill="#BAE6FD" stroke="#008cd3" strokeWidth="2" />
                        <line x1="6" y1="14" x2="16" y2="14" stroke="#008cd3" strokeWidth="1.5" />
                        <line x1="6" y1="18" x2="16" y2="18" stroke="#008cd3" strokeWidth="1.5" />
                        <rect x="15" y="12" width="10" height="15" rx="2" fill="#E0F2FE" stroke="#008cd3" strokeWidth="2" />
                        <rect x="17" y="8" width="6" height="4" rx="1" fill="#BAE6FD" stroke="#008cd3" strokeWidth="2" />
                        <line x1="15" y1="16" x2="25" y2="16" stroke="#008cd3" strokeWidth="1.5" />
                        <line x1="15" y1="20" x2="25" y2="20" stroke="#008cd3" strokeWidth="1.5" />
                        <rect x="24" y="14" width="10" height="15" rx="2" fill="#E0F2FE" stroke="#008cd3" strokeWidth="2" />
                        <rect x="26" y="10" width="6" height="4" rx="1" fill="#BAE6FD" stroke="#008cd3" strokeWidth="2" />
                        <line x1="24" y1="18" x2="34" y2="18" stroke="#008cd3" strokeWidth="1.5" />
                        <line x1="24" y1="22" x2="34" y2="22" stroke="#008cd3" strokeWidth="1.5" />
                      </svg>
                      <span className="font-sans font-black tracking-tight text-3xl sm:text-4xl text-[#008cd3]">
                        ×{(withdrawableEarnings || 0).toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Input Block */}
                  <div className="space-y-4 px-2 -translate-y-4">
                    {/* Small Layout Payout Switcher */}
                    {(currentUser?.bankDetails?.accountNumber || currentUser?.bankDetails?.upiId || currentUser?.bankDetails?.usdtAddress) && (
                      <div className="flex justify-start mb-1">
                        <div className="inline-flex bg-slate-100 p-1 rounded-xl gap-1">
                          {currentUser?.bankDetails?.accountNumber && (
                            <button
                              type="button"
                              onClick={() => setPayoutMethod("BANK")}
                              className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${payoutMethod === "BANK" ? "bg-[#1d6eed] text-white shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
                            >
                              Bank Card
                            </button>
                          )}
                          {currentUser?.bankDetails?.upiId && (
                            <button
                              type="button"
                              onClick={() => setPayoutMethod("UPI")}
                              className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${payoutMethod === "UPI" ? "bg-[#1d6eed] text-white shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
                            >
                              UPI
                            </button>
                          )}
                          {currentUser?.bankDetails?.usdtAddress && (
                            <button
                              type="button"
                              onClick={() => setPayoutMethod("USDT")}
                              className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${payoutMethod === "USDT" ? "bg-[#1d6eed] text-white shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
                            >
                              USDT
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="bg-white rounded-[16px] border-2 border-blue-500 overflow-hidden focus-within:ring-2 focus-within:ring-blue-600/35 transition-all">
                      <input
                        type="number"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder="Enter"
                        className="w-full bg-transparent border-none py-5 px-6 text-xl font-medium focus:ring-0 text-slate-800 placeholder:text-slate-300"
                      />
                    </div>

                    {amount && !isNaN(parseFloat(amount)) && parseFloat(amount) > 0 && (
                      <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="bg-slate-50 border border-slate-200/60 rounded-[20px] p-5 space-y-3"
                      >
                        <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-slate-500">
                          <span>Requested Payout</span>
                          <span className="font-sans">
                            {payoutMethod === "USDT"
                              ? `${parseFloat(amount).toLocaleString(undefined, { minimumFractionDigits: 2 })} USDT`
                              : `₹${parseFloat(amount).toLocaleString()}`}
                          </span>
                        </div>
                        
                        <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-rose-500 bg-rose-50 border border-rose-100/50 p-2.5 rounded-xl">
                          <span className="flex items-center gap-1">
                            <span>VIP-{currentUserVip.level} Fee ({currentUserVip.fee * 100}%)</span>
                          </span>
                          <span className="font-sans">
                            {payoutMethod === "USDT"
                              ? `${(parseFloat(amount) * currentUserVip.fee).toLocaleString(undefined, { minimumFractionDigits: 2 })} USDT`
                              : `₹${(parseFloat(amount) * currentUserVip.fee).toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
                          </span>
                        </div>

                        <div className="border-t border-dashed border-slate-200 pt-3 flex justify-between items-center">
                          <div>
                            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 block">
                              Actual Received Amount
                            </span>
                            <span className="text-[8px] font-black uppercase text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md mt-1 inline-block">
                              Net Settlement
                            </span>
                          </div>
                          <span className="text-2xl font-serif italic font-black text-emerald-600">
                            {payoutMethod === "USDT"
                              ? `${(parseFloat(amount) * (1 - currentUserVip.fee)).toLocaleString(undefined, { minimumFractionDigits: 2 })} USDT`
                              : `₹${(parseFloat(amount) * (1 - currentUserVip.fee)).toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
                          </span>
                        </div>
                      </motion.div>
                    )}

                    {/* Bank Account Info Header & Container (Solid Rich blue Card) */}
                    <div className="space-y-3 pt-2">
                      <h3 className="text-[18px] font-bold text-slate-800 font-sans tracking-tight">
                        Bank Account Info:
                      </h3>
                      {payoutMethod === "BANK" ? (
                        <div className="bg-[#1d6eed] text-white rounded-[24px] p-6 shadow-md shadow-[#1d6eed]/15 space-y-4 font-sans border border-blue-600/25">
                          <div className="flex flex-row items-center justify-between border-b border-white/10 pb-3">
                            <span className="font-medium opacity-90 text-[14px]">Fullname:</span>
                            <span className="font-bold text-[15px]">{currentUser?.bankDetails?.holderName || "Not Linked"}</span>
                          </div>
                          <div className="flex flex-row items-center justify-between border-b border-white/10 pb-3">
                            <span className="font-medium opacity-90 text-[14px]">Bank Account:</span>
                            <span className="font-bold text-[15px] tracking-wide">{currentUser?.bankDetails?.accountNumber || "Not Linked"}</span>
                          </div>
                          <div className="flex flex-row items-center justify-between">
                            <span className="font-medium opacity-90 text-[14px]">IFSC:</span>
                            <span className="font-semibold text-[15px] font-mono tracking-wider">{currentUser?.bankDetails?.ifscCode || "Not Linked"}</span>
                          </div>
                        </div>
                      ) : payoutMethod === "UPI" ? (
                        <div className="bg-[#1d6eed] text-white rounded-[24px] p-6 shadow-md shadow-[#1d6eed]/15 space-y-4 font-sans border border-blue-600/25">
                          <div className="flex flex-row items-center justify-between border-b border-white/10 pb-3">
                            <span className="font-medium opacity-90 text-[14px]">Fullname:</span>
                            <span className="font-bold text-[15px]">{currentUser?.bankDetails?.holderName || "Not Linked"}</span>
                          </div>
                          <div className="flex flex-row items-center justify-between">
                            <span className="font-medium opacity-90 text-[14px]">UPI ID:</span>
                            <span className="font-bold text-[15px] tracking-wide">{currentUser?.bankDetails?.upiId || "Not Linked"}</span>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-[#1d6eed] text-white rounded-[24px] p-6 shadow-md shadow-[#1d6eed]/15 space-y-4 font-sans border border-blue-600/25">
                          <div className="flex flex-row items-center justify-between">
                            <span className="font-medium opacity-90 text-[14px]">USDT (TRC-20):</span>
                            <span className="font-bold text-[13px] font-mono tracking-wide break-all max-w-[200px] text-right">{currentUser?.bankDetails?.usdtAddress || "Not Linked"}</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Submit Button & Optional PIN Prompt */}
                    <div className="pt-4">
                      {showPinDialog ? (
                        <div className="space-y-4 animate-in fade-in duration-300">
                          <div className="bg-blue-50 border border-blue-100 p-5 rounded-[20px]">
                            <label className="text-[10px] font-black uppercase tracking-[0.4em] text-blue-600 mb-2 block text-center">
                              Verify 6-Digit PIN
                            </label>
                            <input
                              type="password"
                              inputMode="numeric"
                              maxLength={6}
                              value={withdrawalPin}
                              onChange={(e) => setWithdrawalPinInput(e.target.value.replace(/\D/g, ""))}
                              placeholder="••••••"
                              className="w-full bg-white border-none rounded-[12px] py-4 text-center text-3xl font-black text-slate-900 tracking-[0.8em] focus:ring-2 focus:ring-blue-600/25"
                            />
                          </div>
                          <div className="flex gap-3">
                            <button
                              onClick={() => setShowPinDialog(false)}
                              className="flex-1 bg-white border border-slate-200 py-4 rounded-full font-bold text-sm text-slate-500 hover:bg-slate-50 transition-all cursor-pointer"
                            >
                              Back
                            </button>
                            <button
                              onClick={handleWithdrawalRequestSubmit}
                              disabled={isSubmitting || withdrawalPin.length !== 6}
                              className="flex-[2] bg-[#1d5eed] text-white py-4 rounded-full font-bold text-sm shadow-md disabled:opacity-50 transition-all cursor-pointer"
                            >
                              {isSubmitting ? "Processing..." : "Confirm"}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={handleAction}
                          className="w-full bg-[#1c5eed] text-white py-4 bg-gradient-to-r from-[#1c7bfd] to-[#1d5eed] rounded-full font-bold text-lg shadow-md hover:scale-[1.01] active:scale-[0.98] transition-all text-center select-none cursor-pointer"
                        >
                          Submit
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Rules & Guidelines */}
                  <div className="bg-white border border-slate-100 rounded-[32px] p-6 space-y-4 mt-6">
                    <h3 className="text-xl font-bold text-slate-900 font-sans tracking-tight">
                      Rule
                    </h3>
                    <div className="space-y-4 text-xs sm:text-sm text-slate-500 leading-relaxed font-sans font-medium">
                      <p className="text-[#f39c12] font-semibold">
                        Time 12:45 PM - 12:00 AM (IST)
                      </p>
                      <p>
                        The minimum withdrawal amount is{" "}
                        <span className="text-[#2ecc71] font-bold">
                          {minWithdrawalLimit} rupees
                        </span>
                        .
                      </p>
                      <p>
                        Maximum of <span className="font-bold text-slate-800">1</span> withdrawal per day.
                      </p>
                      <p>
                        Withdrawal time is{" "}
                        <span className="text-[#f39c12] font-semibold">
                          12:45 PM to 12:00 AM daily
                        </span>{" "}
                        Indian Standard Time (IST).
                      </p>
                      <p>
                        The government imposes an{" "}
                        <span className="text-[#f39c12] font-semibold">
                          18% tax
                        </span>{" "}
                        on withdrawals.
                      </p>
                      <p>
                        Withdrawals from{" "}
                        <span className="text-[#f39c12] font-semibold">
                          Monday to Friday
                        </span>{" "}
                        are normally received within{" "}
                        <span className="text-[#f39c12] font-semibold">
                          24 hours
                        </span>
                        .
                      </p>
                      <p>
                        Withdrawals on{" "}
                        <span className="text-[#f39c12] font-semibold">
                          Saturdays and Sundays
                        </span>{" "}
                        are slower in small banks and will arrive within{" "}
                        <span className="text-[#f39c12] font-semibold">
                          48 hours
                        </span>
                        .
                      </p>
                      <p>
                        If the payment has not been received within the specified time, it is likely that the bank has conducted a random check on the order. Please contact the platform customer service as soon as possible to help you.
                      </p>
                      <p className="leading-relaxed">
                        <span className="font-bold text-slate-800">Vivo Finance</span>{" "}
                        is regulated by{" "}
                        <span className="bg-[#fef9c3] px-1 rounded font-semibold text-slate-800 border border-amber-200">
                          the State Bank of India
                        </span>{" "}
                        , ensuring that user funds are quickly credited within 24 hours.
                      </p>
                      <p>
                        Please make sure your account information is correct.
                      </p>
                      <p>
                        If there is an error message, please contact customer service.
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 border-t border-slate-100 pt-6">
                    <EarningsBreakdownCard currentUser={currentUser} />
                  </div>
                </div>
            )
            ) : (
              <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                {/* Custom Header in Vibrant blue with back arrow */}
                <div className="relative bg-gradient-to-r from-[#0081f9] via-[#0560ef] to-[#0151fe] text-white pt-6 pb-20 px-6 rounded-b-[40px] -mx-6 -mt-10 mb-[-40px] shadow-lg shadow-blue-500/10">
                  <div className="flex items-center gap-3">
                    <button onClick={() => setMode("deposit")} className="p-2 hover:bg-white/10 rounded-full transition-colors cursor-pointer">
                      <ChevronLeft size={24} className="text-white" />
                    </button>
                    <h1 className="text-xl font-bold tracking-tight font-sans block">Bank Card Detail</h1>
                  </div>
                </div>

                {currentUser?.bankDetails?.accountNumber ||
                currentUser?.bankDetails?.upiId ||
                currentUser?.bankDetails?.usdtAddress ? (
                  <div className="bg-white rounded-[24px] p-6 shadow-md border border-slate-100 relative z-10 mx-2 -translate-y-8 space-y-6 text-center">
                    <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto shadow-sm">
                      <Lock size={24} />
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight">
                        Financial Profile Locked
                      </h3>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] leading-relaxed italic px-4">
                        Your banking & withdrawal details are secured. To modify, please
                        contact official support for identity verification.
                      </p>
                    </div>
                    <div className="pt-4 divide-y divide-slate-50">
                      {currentUser?.bankDetails?.holderName && (
                        <div className="py-4 flex items-center justify-between">
                          <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest">
                            Payout Identity
                          </span>
                          <span className="text-xs font-black text-slate-900 uppercase tracking-widest leading-none truncate max-w-[150px]">
                            {currentUser.bankDetails.holderName}
                          </span>
                        </div>
                      )}
                      {currentUser?.bankDetails?.accountNumber ? (
                        <div className="py-4 flex flex-col gap-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest text-left">
                              Bank Name
                            </span>
                            <span className="text-xs font-black text-blue-600 uppercase tracking-widest text-right">
                              {currentUser.bankDetails.bankName || "Linked Bank"}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest text-left">
                              A/C Number
                            </span>
                            <span className="text-xs font-black text-slate-900 uppercase tracking-widest text-right">
                              ••••{" "}
                              {currentUser.bankDetails.accountNumber.length > 4
                                ? currentUser.bankDetails.accountNumber.slice(-4)
                                : currentUser.bankDetails.accountNumber}
                            </span>
                          </div>
                          {currentUser.bankDetails.ifscCode && (
                            <div className="flex items-center justify-between">
                              <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest text-left">
                                IFSC Code
                              </span>
                              <span className="text-xs font-black text-slate-900 uppercase tracking-widest text-right">
                                {currentUser.bankDetails.ifscCode}
                              </span>
                            </div>
                          )}
                        </div>
                      ) : null}
                      {currentUser?.bankDetails?.upiId ? (
                        <div className="py-4 flex items-center justify-between">
                          <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest text-left">
                            UPI ID
                          </span>
                          <span className="text-xs font-black text-slate-900 tracking-tight text-right italic font-mono">
                            {currentUser.bankDetails.upiId}
                          </span>
                        </div>
                      ) : null}
                      {currentUser?.bankDetails?.usdtAddress ? (
                        <div className="py-4 flex items-center justify-between">
                          <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest text-left">
                            USDT Address (TRC-20)
                          </span>
                          <span className="text-xs font-black text-slate-900 tracking-tight text-right italic font-mono break-all pl-4">
                            {currentUser.bankDetails.usdtAddress}
                          </span>
                        </div>
                      ) : null}
                    </div>
                    <a
                      href={appSettings?.supportTelegram ?? "https://t.me/Radika_Raman"}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full bg-slate-900 text-white py-5 rounded-2xl font-black uppercase text-[10px] tracking-[0.3em] shadow-lg flex items-center justify-center gap-2"
                    >
                      <MessageCircle size={14} />
                      Request Modification
                    </a>
                  </div>
                ) : (
                  <div className="bg-white rounded-[24px] p-6 shadow-md border border-slate-100 relative z-10 mx-2 -translate-y-8 space-y-6">
                    <div className="space-y-1 text-center">
                      <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight">
                        Configure Withdrawal
                      </h3>
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] leading-relaxed italic">
                        Select payout channels and details for payout processing.
                      </p>
                    </div>

                    {/* Segmented type switcher */}
                    <div className="flex bg-slate-50 border border-slate-100 p-1.5 rounded-2xl flex-wrap gap-1">
                      {(["both", "bank", "upi", "usdt"] as const).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setWithdrawalTab(tab)}
                          className={`px-3 py-3 text-[9px] font-black uppercase tracking-widest rounded-xl transition-all cursor-pointer flex-1 min-w-[70px] text-center ${
                            withdrawalTab === tab
                              ? "bg-slate-900 text-white shadow-sm"
                              : "text-slate-400 hover:text-slate-600"
                          }`}
                        >
                          {tab === "both"
                            ? "Bank & UPI"
                            : tab === "bank"
                            ? "Bank"
                            : tab === "upi"
                            ? "UPI"
                            : "USDT"}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-5">
                      <div>
                        <label className="text-[9px] font-black uppercase text-slate-400 ml-2 mb-2 block">
                          Holder Name
                        </label>
                        <input
                          type="text"
                          value={holderName}
                          onChange={(e) => setHolderName(e.target.value)}
                          placeholder="FULL NAME"
                          className="w-full bg-[#F8F9FA] border-none rounded-2xl py-4 px-6 text-xs font-black text-slate-900 uppercase tracking-widest focus:ring-2 focus:ring-blue-600/10"
                        />
                      </div>

                      {(withdrawalTab === "both" || withdrawalTab === "bank") && (
                        <>
                          <div>
                            <label className="text-[9px] font-black uppercase text-slate-400 ml-2 mb-2 block">
                              Account Number
                            </label>
                            <input
                              type="text"
                              value={accountNumber}
                              onChange={(e) =>
                                setAccountNumber(e.target.value.replace(/\D/g, ""))
                              }
                              placeholder="AC NO"
                              className="w-full bg-[#F8F9FA] border-none rounded-2xl py-4 px-6 text-xs font-black text-slate-900 uppercase tracking-widest focus:ring-2 focus:ring-blue-600/10"
                            />
                          </div>

                          <div>
                            <label className="text-[9px] font-black uppercase text-slate-400 ml-2 mb-2 block">
                              IFSC Code
                            </label>
                            <div className="relative">
                              <input
                                type="text"
                                value={ifscCode}
                                onChange={(e) =>
                                  setIfscCode(
                                    e.target.value.toUpperCase().slice(0, 11),
                                  )
                                }
                                placeholder="IFSC"
                                className="w-full bg-[#F8F9FA] border-none rounded-2xl py-4 px-6 text-xs font-black text-slate-900 uppercase tracking-widest focus:ring-2 focus:ring-blue-600/10"
                              />
                              {isIfscLoading && (
                                <div className="absolute right-4 top-1/2 -translate-y-1/2">
                                  <RefreshCw
                                    size={14}
                                    className="animate-spin opacity-40 text-blue-600"
                                  />
                                </div>
                              )}
                            </div>
                          </div>

                          {branchName && (
                            <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-100/50 flex justify-between gap-4">
                              <div>
                                <p className="text-[8px] font-black uppercase text-blue-400 tracking-widest">
                                  Branch
                                </p>
                                <p className="text-[10px] font-black text-slate-900 uppercase">
                                  {branchName}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="text-[8px] font-black uppercase text-blue-400 tracking-widest">
                                  Bank
                                </p>
                                <p className="text-[10px] font-black text-blue-600 uppercase">
                                  {bankName}
                                </p>
                              </div>
                            </div>
                          )}

                          <div>
                            <label className="text-[9px] font-black uppercase text-slate-400 ml-2 mb-2 block">
                              Bank Name
                            </label>
                            <input
                              type="text"
                              value={bankName}
                              onChange={(e) => setBankName(e.target.value)}
                              placeholder="BANK NAME"
                              readOnly={!!bankName && ifscCode.length === 11}
                              className={`w-full bg-[#F8F9FA] border-none rounded-2xl py-4 px-6 text-xs font-black text-slate-900 uppercase tracking-widest focus:ring-2 focus:ring-blue-600/10 ${!!bankName && ifscCode.length === 11 ? "opacity-50 cursor-not-allowed" : ""}`}
                            />
                          </div>
                        </>
                      )}

                      {(withdrawalTab === "both" || withdrawalTab === "upi") && (
                        <div>
                          <label className="text-[9px] font-black uppercase text-slate-400 ml-2 mb-2 block">
                            UPI ID
                          </label>
                          <input
                            type="text"
                            value={upiID}
                            onChange={(e) => setUpiID(e.target.value)}
                            placeholder="username@bank"
                            className="w-full bg-[#F8F9FA] border-none rounded-2xl py-4 px-6 text-xs font-black text-slate-900 uppercase tracking-widest focus:ring-2 focus:ring-blue-600/10"
                          />
                        </div>
                      )}

                      {withdrawalTab === "usdt" && (
                        <div>
                          <label className="text-[9px] font-black uppercase text-slate-400 ml-2 mb-2 block">
                            USDT Address (TRC-20)
                          </label>
                          <input
                            type="text"
                            value={usdtAddress}
                            onChange={(e) => setUsdtAddress(e.target.value)}
                            placeholder="T..."
                            className="w-full bg-[#F8F9FA] border-none rounded-2xl py-4 px-6 text-xs font-black text-slate-900 uppercase tracking-widest focus:ring-2 focus:ring-blue-600/10"
                          />
                        </div>
                      )}

                      {withdrawalTab !== "usdt" && (
                        <div>
                          <label className="text-[9px] font-black uppercase text-slate-400 ml-2 mb-2 block flex items-center justify-between">
                            <span>USDT Address (TRC-20)</span>
                            <span className="text-[8px] font-black uppercase bg-amber-50 text-amber-600 border border-amber-200/40 px-2 py-0.5 rounded-md tracking-normal">
                              Optional - Not Required
                            </span>
                          </label>
                          <input
                            type="text"
                            value={usdtAddress}
                            onChange={(e) => setUsdtAddress(e.target.value)}
                            placeholder="USDT ADDRESS (OPTIONAL)"
                            className="w-full bg-[#F8F9FA] border-none rounded-2xl py-4 px-6 text-xs font-black text-slate-900 uppercase tracking-widest focus:ring-2 focus:ring-blue-600/10"
                          />
                        </div>
                      )}

                      <div className="pt-4 border-t border-slate-50">
                        <label className="text-[9px] font-black uppercase text-slate-400 ml-2 mb-2 block">
                          Confirm PIN
                        </label>
                        <input
                          type="password"
                          maxLength={6}
                          value={bankEditPin}
                          onChange={(e) => setBankEditPin(e.target.value)}
                          placeholder="••••••"
                          className="w-full bg-[#F8F9FA] border-none rounded-2xl py-4 text-center text-xl font-black text-slate-900 tracking-[0.5em] focus:ring-2 focus:ring-blue-600/10"
                        />
                      </div>

                      {bankError && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="bg-rose-50 border border-rose-100 p-4 rounded-2xl"
                        >
                          <p className="text-[10px] font-black text-rose-500 uppercase tracking-widest text-center italic">
                            {bankError}
                          </p>
                        </motion.div>
                      )}

                      <button
                        onClick={handleBankSubmit}
                        disabled={isSubmitting}
                        className="w-full bg-slate-900 text-white py-5 rounded-2xl font-black uppercase text-[10px] tracking-widest shadow-xl disabled:opacity-50"
                      >
                        {isSubmitting ? "Verifying..." : "Bind Details"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showRedirectModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/85 backdrop-blur-md z-50 flex items-center justify-center p-4 text-slate-900"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white max-w-md w-full rounded-[36px] overflow-hidden p-8 shadow-2xl relative border border-slate-100 flex flex-col space-y-6"
            >
              <div className="text-center space-y-2">
                <span className="text-[10px] font-mono font-black uppercase tracking-[0.3em] text-blue-600 bg-blue-50 px-3 py-1.5 rounded-full inline-block">
                  UPI Payment Redirect
                </span>
                <h3 className="text-xl font-serif italic font-black text-slate-900">
                  Launching Payment App...
                </h3>
                <p className="text-xs text-slate-500 font-semibold leading-relaxed">
                  Please complete the payment in your UPI app and submit your 12-digit UTR below.
                </p>
              </div>

              {/* Amount Display */}
              <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100 text-center">
                <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">
                  Amount To Pay
                </p>
                <p className="text-3xl font-serif italic font-black text-slate-900 mt-1">
                  ₹{parseFloat(amount || "0").toLocaleString()}
                </p>
              </div>



              {/* Direct UPI Apps options */}
              <div className="space-y-2.5">
                <p className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 text-center">
                  Having trouble? Choose app manually:
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { name: "PhonePe", scheme: "phonepe://" },
                    { name: "GPay", scheme: "gpay://" },
                    { name: "Paytm", scheme: "paytmmp://" },
                    { name: "UPI Pay", scheme: "" },
                  ].map((app) => {
                    const cleanAmt = parseFloat(amount || "0").toFixed(2);
                    const upiId = appSettings?.depositUpi || "manoj129@fam";
                    let payUrl = `upi://pay?pa=${upiId}&pn=VIVO&am=${cleanAmt}&cu=INR`;
                    if (app.scheme === "phonepe://") {
                      payUrl = `phonepe://pay?pa=${upiId}&pn=VIVO&am=${cleanAmt}&cu=INR`;
                    } else if (app.scheme === "paytmmp://") {
                      payUrl = `paytmmp://pay?pa=${upiId}&pn=VIVO&am=${cleanAmt}&cu=INR`;
                    } else if (app.scheme === "gpay://") {
                      payUrl = `gpay://upi/pay?pa=${upiId}&pn=VIVO&am=${cleanAmt}&cu=INR`;
                    }
                    return (
                      <a
                        key={app.name}
                        href={payUrl}
                        target="_self"
                        className="py-2.5 rounded-xl border border-slate-100 bg-slate-50 hover:bg-slate-100 font-bold text-[9px] text-slate-600 uppercase text-center active:scale-95 transition-all flex flex-col items-center justify-center font-semibold"
                      >
                        {app.name}
                      </a>
                    );
                  })}
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowRedirectModal(false);
                  }}
                  className="flex-1 bg-slate-100 text-slate-700 py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] active:scale-95 transition-all text-center"
                >
                  Go Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowRedirectModal(false);
                    setRechargeStep(3);
                  }}
                  className="flex-1 bg-slate-900 text-white hover:bg-black py-4 rounded-2xl font-black uppercase tracking-widest text-[10px] active:scale-95 transition-all text-center flex items-center justify-center gap-1.5"
                >
                  <span>I've paid</span>
                  <ArrowRight size={12} className="text-vivo-yellow" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
