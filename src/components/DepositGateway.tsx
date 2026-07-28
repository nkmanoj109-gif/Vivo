import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building,
  CreditCard,
  Plus,
  ShieldCheck,
  RefreshCw,
  Copy,
  Check,
  Upload,
  AlertCircle,
  HelpCircle,
  Clock,
  ArrowRight,
  Sparkles,
  ChevronLeft,
  Zap,
  ExternalLink,
  Smartphone,
  Coins,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useApp } from "../lib/store";
import { useTranslation } from "../lib/translations";

export function DepositGatewayView() {
  const navigate = useNavigate();
  const {
    balance,
    depositRequests: deposits,
    submitDepositRequest: requestDeposit,
    currentUser,
    appSettings,
    language,
  } = useApp();

  const t = useTranslation(language || "English");

  const minDepositLimit = appSettings?.minDeposit ?? 599;
  const adminUpi = appSettings?.depositUpi || "manoj129@fam";
  const adminBankHolder = appSettings?.depositBankHolder || "Manoj N K";
  const adminBankName = appSettings?.depositBankName || "Fino payment bank";
  const adminBankAccountNumber = appSettings?.depositBankAccountNumber || "30001453608";
  const adminBankIfsc = appSettings?.depositBankIfsc || "FINO0009001";
  const supportTelegram = appSettings?.supportTelegram || "https://t.me/Radika_Raman";

  // Gateway parameters
  const [amount, setAmount] = useState<string>("599");
  const [channel, setChannel] = useState<"UPI" | "BANK" | "USDT">("UPI");
  const [utr, setUtr] = useState<string>("");
  const [screenshot, setScreenshot] = useState<string | null>(null);
  
  // Timers and copystates
  const [timeLeft, setTimeLeft] = useState<number>(600); // 10 minutes
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isSavingQr, setIsSavingQr] = useState<boolean>(false);
  const [step, setStep] = useState<number>(1); // 1: Choose channel, 2: Make payment, 3: Success Redirection

  // Live USDT Rate estimation
  const [usdtRate, setUsdtRate] = useState<number>(88.5);
  const [isRateLoading, setIsRateLoading] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Quick Recharge Amount Chips matching our exact VIP tiers & device costs
  const quickAmounts = [599, 660, 1050, 2350, 3800, 7000, 15000, 25000, 50000];

  // Fetch live tether rates on load
  useEffect(() => {
    let active = true;
    setIsRateLoading(true);
    fetch("https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=inr")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.tether?.inr && active) {
          setUsdtRate(data.tether.inr);
        }
        setIsRateLoading(false);
      })
      .catch(() => {
        setIsRateLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Timer Countdown Effect
  useEffect(() => {
    if (timeLeft <= 0) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    setIsCopied(true);
    setTimeout(() => {
      setIsCopied(false);
      setCopiedField(null);
    }, 2000);
  };

  // Drag and Drop files
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const handleDragLeave = () => {
    setIsDragging(false);
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const processFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      alert("Please upload a valid receipt image file.");
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setScreenshot(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleQuickAmount = (val: number) => {
    setAmount(val.toString());
  };

  const handleDepositSubmit = async () => {
    const cleanAmt = parseFloat(amount);
    if (isNaN(cleanAmt) || cleanAmt < minDepositLimit) {
      alert(`Minimum recharge limit is ₹${minDepositLimit}. Please try again.`);
      return;
    }

    if (!utr || utr.trim().length !== 12 || isNaN(Number(utr))) {
      alert("Strict Policy Error: Please input your exact 12-digit numeric UPI/UTR Reference Number.");
      return;
    }

    if (!screenshot) {
      alert("Strict Policy Error: Proof of Payment screenshot is required for immediate automatic clearance.");
      return;
    }

    setIsSubmitting(true);
    try {
      await requestDeposit(cleanAmt, utr, screenshot);
      setStep(3); // Go to Success Redirection page
    } catch (err: any) {
      alert(err.message || "Failed to submit request.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDirectUpiRedirect = (app: string) => {
    const cleanAmt = parseFloat(amount);
    if (isNaN(cleanAmt) || cleanAmt < minDepositLimit) {
      alert(`Please enter a valid amount (Min: ₹${minDepositLimit}) first.`);
      return;
    }

    let upiUrl = `upi://pay?pa=${adminUpi}&pn=VIVO&am=${cleanAmt}&cu=INR`;
    if (app === "phonepe") {
      upiUrl = `phonepe://pay?pa=${adminUpi}&pn=VIVO&am=${cleanAmt}&cu=INR`;
    } else if (app === "paytm") {
      upiUrl = `paytmmp://pay?pa=${adminUpi}&pn=VIVO&am=${cleanAmt}&cu=INR`;
    } else if (app === "gpay") {
      upiUrl = `gpay://upi/pay?pa=${adminUpi}&pn=VIVO&am=${cleanAmt}&cu=INR`;
    }

    // Attempt trigger
    window.location.href = upiUrl;
  };

  const downloadQRCode = () => {
    setIsSavingQr(true);
    const canvas = document.createElement("canvas");
    canvas.width = 500;
    canvas.height = 500;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setIsSavingQr(false);
      return;
    }

    // Draw white background
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, 500, 500);

    const qrImg = new Image();
    qrImg.crossOrigin = "anonymous";
    qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encodeURIComponent(
      `upi://pay?pa=${adminUpi}&pn=Manoj%20Kumar&am=${amount}&cu=INR`
    )}`;

    qrImg.onload = () => {
      try {
        // Draw QR Code
        ctx.drawImage(qrImg, 0, 0, 500, 500);

        // Draw center logo (FamPay circular badge)
        const centerX = 250;
        const centerY = 250;
        const radius = 50; // Size of the badge

        // Draw dark brown circular background
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
        ctx.fillStyle = "#22170C";
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = "#FFFFFF";
        ctx.stroke();

        // Draw gold/orange soaring bird inside
        ctx.fillStyle = "#FF9F1C";
        ctx.beginPath();
        
        ctx.save();
        ctx.translate(centerX - 35, centerY - 35);
        ctx.scale(2.9, 2.9);
        
        // Soaring bird path
        const path = new Path2D("M19 6s-4 1-7 4c-1.5 1.5-2.5 3.5-3 5.5l-1-1.5c-1-1.5-2.5-2.5-4.5-3 2.5.5 4.5 2 5.5 4l1 2s.5-3 2.5-5c2.5-2.5 6.5-4 6.5-4z");
        ctx.fill(path);
        ctx.restore();

        // Trigger download
        const dataUrl = canvas.toDataURL("image/png");
        const link = document.createElement("a");
        link.href = dataUrl;
        link.download = `VIVO_Recharge_QR_₹${amount}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } catch (err) {
        console.error("Canvas render error:", err);
        // Fallback: open raw QR code in a new window
        window.open(qrImg.src, "_blank");
      } finally {
        setIsSavingQr(false);
      }
    };

    qrImg.onerror = () => {
      setIsSavingQr(false);
      // Fallback: open raw QR code in a new window
      window.open(qrImg.src, "_blank");
    };
  };

  // Filter our own deposit list to show user's recharges
  const userDeposits = (deposits || []).filter((d) => d.userId === currentUser?.id);
  const pendingDeposit = userDeposits.find((r) => r.status === "PENDING");

  return (
    <div className="max-w-4xl mx-auto py-4 px-2 sm:px-6" id="deposit-gateway-portal">
      {/* Back to Wallet Header */}
      <div className="flex items-center justify-between mb-8">
        <button
          onClick={() => navigate("/wallet")}
          className="flex items-center gap-2 text-gray-500 hover:text-slate-950 transition-colors text-xs font-black uppercase tracking-widest bg-white border border-gray-100 px-5 py-3 rounded-2xl shadow-sm"
        >
          <ChevronLeft size={16} />
          <span>Back to Wallet</span>
        </button>

        <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-600 rounded-full border border-emerald-100 text-[10px] font-black uppercase tracking-widest">
          <ShieldCheck size={14} className="animate-pulse" />
          <span>Secured Encrypted Channel</span>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {pendingDeposit ? (
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="max-w-2xl mx-auto bg-white border border-rose-100 rounded-[48px] p-8 sm:p-12 text-center space-y-8 shadow-2xl relative overflow-hidden"
          >
            {/* Top red warning light */}
            <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-amber-500 via-rose-500 to-amber-500"></div>

            <div className="w-24 h-24 bg-amber-50 text-amber-500 border border-amber-100 rounded-[32px] flex items-center justify-center mx-auto shadow-lg">
              <Clock size={48} className="animate-pulse" />
            </div>

            <div className="space-y-3">
              <p className="text-[10px] font-black text-amber-600 uppercase tracking-[0.3em]">Transaction Queue Locked</p>
              <h2 className="text-3xl font-serif italic font-black text-slate-900 uppercase tracking-tight leading-none">
                Deposit Under Verification
              </h2>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 border border-amber-200 rounded-full text-[10px] font-black uppercase text-amber-600 tracking-wider">
                <span>LOCKED</span>
              </div>
              <p className="text-xs text-gray-500 leading-relaxed font-bold uppercase tracking-widest max-w-lg mx-auto">
                You already have an active pending deposit request of <span className="text-[#1070F7] bg-blue-50 border border-blue-100 px-2.5 py-1 rounded-xl font-mono text-sm">₹{pendingDeposit.amount.toLocaleString()}</span> currently undergoing background ledger validation.
              </p>
            </div>

            <div className="bg-slate-50 rounded-3xl p-6 border border-slate-100 text-left space-y-4 text-xs text-gray-500 font-sans">
              <p className="font-bold text-slate-800 uppercase tracking-wider text-[10px]">Active Transaction Details:</p>
              <div className="grid grid-cols-2 gap-4 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <div>
                  <span className="text-[9px] text-slate-400 block font-black">Deposit ID</span>
                  <span className="text-slate-800 font-mono text-xs">{pendingDeposit.id}</span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-400 block font-black">UTR / Reference No</span>
                  <span className="text-[#1070F7] font-mono text-xs">{pendingDeposit.utr}</span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-400 block font-black">Date Submitted</span>
                  <span className="text-slate-800 text-xs">
                    {pendingDeposit.date ? new Date(pendingDeposit.date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : 'N/A'}
                  </span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-400 block font-black">Verification Status</span>
                  <span className="text-amber-500 text-xs">PENDING APPROVAL</span>
                </div>
              </div>

              <div className="border-t border-slate-200/60 pt-3">
                <p className="text-[10px] text-slate-400 leading-relaxed uppercase tracking-wide">
                  * To preserve system resources and prevent duplicate charges, further deposit submissions are locked until this transaction is processed. If you need assistance or want to raise a complaint, go to <span className="font-bold text-slate-700">Settings &gt; Dispute / Raise Complaint</span>.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={() => navigate("/wallet")}
                className="py-4 px-6 bg-slate-900 hover:bg-slate-800 text-white font-black rounded-2xl text-xs uppercase tracking-widest transition-all shadow-lg active:scale-95"
              >
                Go to Wallet
              </button>
              <button
                onClick={() => navigate("/settings?tab=complaints")}
                className="py-4 px-6 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-black rounded-2xl text-xs uppercase tracking-widest transition-all active:scale-95"
              >
                Dispute / Raise Complaint
              </button>
            </div>
          </motion.div>
        ) : step < 3 ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* LEFT 2 COLUMNS: Main Gateway Interactive Box */}
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-white rounded-[40px] border border-gray-100 p-6 sm:p-8 shadow-xl relative overflow-hidden">
                {/* Gateway Branding */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-100">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-[#1070F7] rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
                      <Zap size={24} className="fill-current text-white" />
                    </div>
                    <div>
                      <h1 className="text-xl font-serif italic font-black text-slate-900 leading-tight">VIVO-PAY</h1>
                      <p className="text-[9px] font-black uppercase text-gray-400 tracking-widest">Global Instant Recharge Gateway</p>
                    </div>
                  </div>

                  {timeLeft > 0 ? (
                    <div className="flex items-center gap-3 bg-rose-50 border border-rose-100 px-4 py-2.5 rounded-2xl">
                      <Clock size={16} className="text-rose-500 animate-spin-slow" />
                      <div>
                        <p className="text-[8px] font-black text-rose-400 uppercase tracking-widest leading-none">Complete Within</p>
                        <p className="text-sm font-mono font-bold text-rose-600">{formatTime(timeLeft)}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 bg-red-100 border border-red-200 px-4 py-2.5 rounded-2xl">
                      <AlertCircle size={16} className="text-red-600" />
                      <span className="text-xs font-bold text-red-600 uppercase tracking-wider">Session Expired</span>
                    </div>
                  )}
                </div>

                {/* STEP TRACKER */}
                <div className="grid grid-cols-2 gap-4 my-6">
                  <button
                    onClick={() => setStep(1)}
                    className={`text-left p-3 rounded-2xl border transition-all ${
                      step === 1
                        ? "bg-slate-900 border-transparent text-white shadow-lg"
                        : "bg-gray-50 border-gray-100 text-gray-500 hover:bg-gray-100"
                    }`}
                  >
                    <p className="text-[9px] font-black uppercase opacity-60 leading-none">Step 1</p>
                    <p className="text-xs font-bold mt-1">Configure Amount</p>
                  </button>
                  <button
                    onClick={() => {
                      const cleanAmt = parseFloat(amount);
                      if (!isNaN(cleanAmt) && cleanAmt >= minDepositLimit) {
                        setStep(2);
                      } else {
                        alert(`Please specify a valid amount of at least ₹${minDepositLimit}`);
                      }
                    }}
                    className={`text-left p-3 rounded-2xl border transition-all ${
                      step === 2
                        ? "bg-slate-900 border-transparent text-white shadow-lg"
                        : "bg-gray-50 border-gray-100 text-gray-500 hover:bg-gray-100"
                    }`}
                  >
                    <p className="text-[9px] font-black uppercase opacity-60 leading-none">Step 2</p>
                    <p className="text-xs font-bold mt-1">Transfer & Upload Ref</p>
                  </button>
                </div>

                {/* GATEWAY FORMS */}
                {step === 1 ? (
                  /* STEP 1: CONFIGURE AMOUNT & CHANNEL */
                  <div className="space-y-6">
                    {/* Amount Input */}
                    <div>
                      <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 block mb-3">
                        Enter Recharge Amount (INR / ₹)
                      </label>
                      <div className="relative">
                        <span className="absolute left-6 top-1/2 -translate-y-1/2 text-3xl font-black text-slate-900">₹</span>
                        <input
                          type="number"
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          placeholder={`Min ₹${minDepositLimit}`}
                          className="w-full pl-14 pr-6 py-5 bg-gray-50 border border-gray-100 focus:border-[#1070F7]/40 focus:ring-0 rounded-[24px] text-2xl font-black text-slate-900 placeholder:text-gray-300 shadow-inner"
                        />
                      </div>
                      <p className="text-[10px] text-gray-400 mt-2 font-medium">
                        * Guaranteed clearance within 5-15 minutes after correct UTR submission.
                      </p>
                    </div>

                    {/* Quick Selection Grid */}
                    <div className="space-y-3">
                      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">
                        Popular Quick Selections (VIP Levels)
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        {quickAmounts.map((val) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => handleQuickAmount(val)}
                            className={`py-3.5 px-3 rounded-[16px] text-xs font-black transition-all border ${
                              amount === val.toString()
                                ? "bg-[#1070F7] border-transparent text-white shadow-md shadow-blue-500/10"
                                : "bg-white border-gray-100 hover:border-gray-300 text-slate-700"
                            }`}
                          >
                            ₹{val.toLocaleString("en-IN")}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Channel Selector */}
                    <div className="space-y-3 pt-2">
                      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">
                        Select Payment Protocol Channel
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <button
                          type="button"
                          onClick={() => setChannel("UPI")}
                          className={`p-4 rounded-[20px] text-left border flex flex-col justify-between h-24 transition-all ${
                            channel === "UPI"
                              ? "bg-slate-900 border-transparent text-white shadow-xl"
                              : "bg-white border-gray-100 hover:border-gray-200 text-slate-800"
                          }`}
                        >
                          <Smartphone size={20} className={channel === "UPI" ? "text-white" : "text-blue-500"} />
                          <div>
                            <p className="text-xs font-black uppercase tracking-wider">UPI FAST PAY</p>
                            <p className="text-[9px] opacity-70">GPay, PhonePe, Paytm</p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setChannel("BANK")}
                          className={`p-4 rounded-[20px] text-left border flex flex-col justify-between h-24 transition-all ${
                            channel === "BANK"
                              ? "bg-slate-900 border-transparent text-white shadow-xl"
                              : "bg-white border-gray-100 hover:border-gray-200 text-slate-800"
                          }`}
                        >
                          <Building size={20} className={channel === "BANK" ? "text-white" : "text-amber-500"} />
                          <div>
                            <p className="text-xs font-black uppercase tracking-wider">BANK TRANSFER</p>
                            <p className="text-[9px] opacity-70">IMPS, NEFT Automatic</p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setChannel("USDT")}
                          className={`p-4 rounded-[20px] text-left border flex flex-col justify-between h-24 transition-all ${
                            channel === "USDT"
                              ? "bg-slate-900 border-transparent text-white shadow-xl"
                              : "bg-white border-gray-100 hover:border-gray-200 text-slate-800"
                          }`}
                        >
                          <Coins size={20} className={channel === "USDT" ? "text-white" : "text-emerald-500"} />
                          <div>
                            <p className="text-xs font-black uppercase tracking-wider">USDT COIN</p>
                            <p className="text-[9px] opacity-70">Tether TRC-20 Crypto</p>
                          </div>
                        </button>
                      </div>
                    </div>

                    {/* Next step button */}
                    <button
                      onClick={() => {
                        const cleanAmt = parseFloat(amount);
                        if (!amount || isNaN(cleanAmt) || cleanAmt < minDepositLimit) {
                          alert(`Please choose a valid amount of at least ₹${minDepositLimit}`);
                          return;
                        }
                        setStep(2);
                      }}
                      className="w-full py-5 bg-[#1070F7] text-white rounded-[24px] font-black uppercase tracking-widest text-xs flex items-center justify-center gap-3 hover:scale-[1.02] active:scale-[0.98] transition-all shadow-lg shadow-blue-500/10"
                    >
                      <span>Proceed to Payment</span>
                      <ArrowRight size={16} />
                    </button>
                  </div>
                ) : (
                  /* STEP 2: MAKE PAYMENT & VERIFY */
                  <div className="space-y-6">
                    {/* Selected Amount Summary Pill */}
                    <div className="flex items-center justify-between p-4 bg-gray-50 border border-gray-100 rounded-2xl">
                      <div>
                        <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Gateway Invoice Amount</p>
                        <p className="text-xl font-black text-slate-900 mt-0.5">₹{parseFloat(amount).toLocaleString("en-IN")}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Method</p>
                        <div className="mt-1 flex items-center gap-1.5 justify-end">
                          <span className="w-2 h-2 rounded-full bg-[#1070F7]" />
                          <span className="text-xs font-black uppercase tracking-wider">{channel} Pay</span>
                        </div>
                      </div>
                    </div>

                    {/* CHANNEL SPECIFIC WORKFLOWS */}
                    {channel === "UPI" && (
                      <div className="space-y-6">
                        {/* QR Code and Scan block */}
                        <div className="flex flex-col md:flex-row items-center gap-6 p-6 bg-slate-900 rounded-3xl text-white">
                          <div className="relative w-40 h-40 bg-white p-3 rounded-2xl flex items-center justify-center shadow-inner overflow-hidden shrink-0">
                            {/* Standard dynamic mock QR image representing UPI pay */}
                            <img
                              src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(
                                `upi://pay?pa=${adminUpi}&pn=Manoj%20Kumar&am=${amount}&cu=INR`
                              )}`}
                              alt="Scan to Pay"
                              className="w-full h-full object-contain"
                              referrerPolicy="no-referrer"
                            />
                            {/* Centered FamPay bird logo overlay */}
                            <div className="absolute w-8 h-8 rounded-full border-2 border-white bg-[#22170C] flex items-center justify-center shadow-md">
                              <svg viewBox="0 0 24 24" className="w-5 h-5 text-[#FF9E1B] fill-current">
                                <path d="M19 6s-4 1-7 4c-1.5 1.5-2.5 3.5-3 5.5l-1-1.5c-1-1.5-2.5-2.5-4.5-3 2.5.5 4.5 2 5.5 4l1 2s.5-3 2.5-5c2.5-2.5 6.5-4 6.5-4z" />
                              </svg>
                            </div>
                          </div>

                          <div className="space-y-3 flex-1 text-center md:text-left">
                            <p className="text-[10px] font-black text-amber-400 uppercase tracking-widest flex items-center justify-center md:justify-start gap-1">
                              <Sparkles size={12} />
                              <span>Instant UPI Gateway Scanner</span>
                            </p>
                            <h3 className="text-md font-bold leading-tight">Scan QR with any UPI App</h3>
                            <p className="text-[11px] opacity-70 leading-relaxed">
                              Open PhonePe, GPay, Paytm, or BHIM, point your scanner at this QR code, complete the transaction, then paste your UTR code below.
                            </p>
                            
                            {/* Save QR Code Button */}
                            <div className="pt-1">
                              <button
                                type="button"
                                onClick={downloadQRCode}
                                disabled={isSavingQr}
                                className="w-full md:w-auto px-5 py-2.5 bg-white/10 hover:bg-white/15 disabled:bg-white/5 disabled:text-gray-400 border border-white/10 hover:border-white/20 active:scale-95 text-xs font-bold uppercase tracking-wider text-amber-400 hover:text-amber-300 rounded-xl transition-all inline-flex items-center justify-center gap-2"
                              >
                                {isSavingQr ? (
                                  <>
                                    <RefreshCw size={14} className="animate-spin" />
                                    <span>Saving QR Code...</span>
                                  </>
                                ) : (
                                  <>
                                    <Upload size={14} className="rotate-180" />
                                    <span>Save QR Code to Gallery</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Direct Deep link app buttons */}
                        <div className="space-y-3">
                          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                            Or open directly in Mobile App:
                          </p>
                          <div className="grid grid-cols-3 gap-2">
                            <button
                              onClick={() => handleDirectUpiRedirect("phonepe")}
                              className="p-3 bg-indigo-50 border border-indigo-100 rounded-2xl flex flex-col items-center justify-center hover:bg-indigo-100 transition-colors text-indigo-700"
                            >
                              <span className="text-xs font-bold uppercase tracking-wider">PhonePe</span>
                            </button>
                            <button
                              onClick={() => handleDirectUpiRedirect("gpay")}
                              className="p-3 bg-teal-50 border border-teal-100 rounded-2xl flex flex-col items-center justify-center hover:bg-teal-100 transition-colors text-teal-700"
                            >
                              <span className="text-xs font-bold uppercase tracking-wider">GPay</span>
                            </button>
                            <button
                              onClick={() => handleDirectUpiRedirect("paytm")}
                              className="p-3 bg-blue-50 border border-blue-100 rounded-2xl flex flex-col items-center justify-center hover:bg-blue-100 transition-colors text-blue-700"
                            >
                              <span className="text-xs font-bold uppercase tracking-wider">Paytm</span>
                            </button>
                          </div>
                        </div>

                        {/* UPI ID Copy Line */}
                        <div className="p-4 bg-gray-50 border border-gray-100 rounded-2xl flex items-center justify-between gap-4">
                          <div className="overflow-hidden">
                            <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Manual UPI ID Address</p>
                            <p className="text-sm font-black text-slate-800 truncate select-all">{adminUpi}</p>
                          </div>
                          <button
                            onClick={() => copyToClipboard(adminUpi, "upi")}
                            className="p-3 bg-white hover:bg-gray-100 border border-gray-200 text-slate-900 rounded-xl transition-all shadow-sm shrink-0 flex items-center gap-1 text-[10px] font-bold"
                          >
                            {copiedField === "upi" ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
                            <span>{copiedField === "upi" ? "Copied" : "Copy"}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {channel === "BANK" && (
                      <div className="space-y-4">
                        <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                          Transfer to Company Bank details below:
                        </p>

                        <div className="bg-gray-50 border border-gray-100 rounded-3xl p-5 space-y-4 text-xs">
                          {/* Holder Name */}
                          <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                            <span className="text-gray-500 font-medium">Beneficiary Name</span>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-800">{adminBankHolder}</span>
                              <button
                                onClick={() => copyToClipboard(adminBankHolder, "holder")}
                                className="text-blue-500 hover:text-blue-600"
                              >
                                {copiedField === "holder" ? <Check size={12} className="text-green-500" /> : <Copy size={12} />}
                              </button>
                            </div>
                          </div>

                          {/* Account Number */}
                          <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                            <span className="text-gray-500 font-medium">Account Number</span>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-slate-800 tracking-wider">{adminBankAccountNumber}</span>
                              <button
                                onClick={() => copyToClipboard(adminBankAccountNumber, "account")}
                                className="text-blue-500 hover:text-blue-600"
                              >
                                {copiedField === "account" ? <Check size={12} className="text-green-500" /> : <Copy size={12} />}
                              </button>
                            </div>
                          </div>

                          {/* Bank Name */}
                          <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                            <span className="text-gray-500 font-medium">Bank Name</span>
                            <span className="font-bold text-slate-800">{adminBankName}</span>
                          </div>

                          {/* IFSC */}
                          <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                            <span className="text-gray-500 font-medium">IFSC Code</span>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-slate-800">{adminBankIfsc}</span>
                              <button
                                onClick={() => copyToClipboard(adminBankIfsc, "ifsc")}
                                className="text-blue-500 hover:text-blue-600"
                              >
                                {copiedField === "ifsc" ? <Check size={12} className="text-green-500" /> : <Copy size={12} />}
                              </button>
                            </div>
                          </div>

                          {/* Branch Name */}
                          <div className="flex items-center justify-between">
                            <span className="text-gray-500 font-medium">Branch Location</span>
                            <span className="font-bold text-slate-800">Digital Branch</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {channel === "USDT" && (
                      <div className="space-y-4">
                        <div className="bg-slate-900 rounded-3xl p-6 text-white space-y-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-emerald-400">
                              <Coins size={20} />
                              <span className="text-[10px] font-black uppercase tracking-widest">Tether TRC-20</span>
                            </div>
                            <div className="text-right">
                              <p className="text-[8px] text-gray-400 uppercase tracking-widest leading-none">USDT-INR rate</p>
                              <p className="text-sm font-black mt-0.5">₹{usdtRate.toFixed(1)} / USDT</p>
                            </div>
                          </div>

                          {/* USDT Equivalent block */}
                          <div className="p-4 bg-white/5 border border-white/10 rounded-2xl text-center">
                            <p className="text-[9px] text-gray-400 uppercase tracking-widest">Calculated TRC-20 amount</p>
                            <p className="text-2xl font-black text-emerald-400 mt-1">
                              {(parseFloat(amount) / usdtRate).toFixed(4)} USDT
                            </p>
                          </div>

                          {/* USDT Wallet address QR */}
                          <div className="flex flex-col items-center gap-4 pt-2">
                            <div className="w-32 h-32 bg-white p-2 rounded-2xl flex items-center justify-center">
                              <img
                                src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=TY7A9358y289HshW28Hsk928Hsh28JsHw9`}
                                alt="USDT Scan Address"
                                className="w-full h-full object-contain"
                                referrerPolicy="no-referrer"
                              />
                            </div>
                            <div className="w-full text-center">
                              <p className="text-[8px] text-gray-400 uppercase tracking-widest mb-1.5">USDT TRC20 Wallet Address</p>
                              <div className="flex items-center justify-between gap-3 p-3 bg-white/5 border border-white/10 rounded-xl overflow-hidden">
                                <span className="font-mono text-xs text-slate-300 truncate select-all flex-1 text-left">
                                  TY7A9358y289HshW28Hsk928Hsh28JsHw9
                                </span>
                                <button
                                  onClick={() => copyToClipboard("TY7A9358y289HshW28Hsk928Hsh28JsHw9", "usdt")}
                                  className="p-2.5 bg-white text-slate-900 rounded-lg text-xs"
                                >
                                  {copiedField === "usdt" ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* UTR & SCREENSHOT UPLOADER */}
                    <div className="pt-4 border-t border-gray-100 space-y-4">
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 block">
                            Enter 12-Digit Transaction UTR No.
                          </label>
                          <span className="text-[10px] font-black text-rose-500 uppercase tracking-widest">Required</span>
                        </div>
                        <input
                          type="text"
                          value={utr}
                          onChange={(e) => setUtr(e.target.value.replace(/\D/g, "").slice(0, 12))}
                          placeholder="e.g. 470933553255"
                          className="w-full px-6 py-4 bg-gray-50 border border-gray-100 focus:border-[#1070F7]/40 focus:ring-0 rounded-[20px] text-lg font-bold text-slate-900 placeholder:text-gray-300 shadow-inner tracking-wider"
                        />
                        <p className="text-[10px] text-gray-400 mt-1.5 font-medium">
                          * Double check UTR! Entering an incorrect or dummy UTR will block verification queue.
                        </p>
                      </div>

                      {/* Screen Shot uploader */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 block">
                            Upload Proof Receipt Screenshot
                          </label>
                          <span className="text-[10px] font-black text-rose-500 uppercase tracking-widest">Required</span>
                        </div>

                        {screenshot ? (
                          <div className="border border-gray-100 rounded-3xl p-4 bg-gray-50 flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3 overflow-hidden">
                              <div className="w-16 h-16 rounded-xl bg-white border border-gray-200 overflow-hidden shrink-0">
                                <img src={screenshot} alt="Receipt proof" className="w-full h-full object-cover" />
                              </div>
                              <div className="overflow-hidden">
                                <p className="text-xs font-bold text-slate-900 truncate">Payment_Receipt_Proof.jpg</p>
                                <p className="text-[9px] text-gray-400 uppercase tracking-widest mt-0.5">Ready to transmit</p>
                              </div>
                            </div>
                            <button
                              onClick={() => setScreenshot(null)}
                              className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                            >
                              Remove
                            </button>
                          </div>
                        ) : (
                          <div
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={handleDrop}
                            onClick={() => fileInputRef.current?.click()}
                            className={`border-2 border-dashed rounded-3xl p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-3 ${
                              isDragging
                                ? "border-[#1070F7] bg-blue-50/40"
                                : "border-gray-200 hover:border-[#1070F7]/30 hover:bg-gray-50/40"
                            }`}
                          >
                            <div className="w-12 h-12 bg-gray-50 border border-gray-100 rounded-2xl flex items-center justify-center text-gray-400">
                              <Upload size={20} />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-slate-800">Drag & Drop Receipt or Click to Browse</p>
                              <p className="text-[9px] text-gray-400 uppercase tracking-widest mt-1">Supports JPG, PNG formats</p>
                            </div>
                            <input
                              type="file"
                              ref={fileInputRef}
                              onChange={handleFileChange}
                              accept="image/*"
                              className="hidden"
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="grid grid-cols-2 gap-3 pt-4">
                      <button
                        onClick={() => setStep(1)}
                        className="py-4 bg-gray-100 hover:bg-gray-200 text-slate-800 font-bold rounded-2xl text-xs uppercase tracking-widest transition-all"
                      >
                        Back to step 1
                      </button>
                      <button
                        onClick={handleDepositSubmit}
                        disabled={isSubmitting || timeLeft <= 0}
                        className={`py-4 font-black rounded-2xl text-xs uppercase tracking-widest text-white transition-all shadow-lg flex items-center justify-center gap-2 ${
                          isSubmitting || timeLeft <= 0
                            ? "bg-gray-400 cursor-not-allowed shadow-none"
                            : "bg-[#1070F7] hover:scale-[1.02] active:scale-[0.98] shadow-blue-500/10"
                        }`}
                      >
                        {isSubmitting ? (
                          <>
                            <RefreshCw size={14} className="animate-spin" />
                            <span>Transmitting...</span>
                          </>
                        ) : (
                          <>
                            <ShieldCheck size={16} />
                            <span>Submit Recharge</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT SIDEBAR: Helpdesk / Gateway Specs */}
            <div className="space-y-6">
              {/* Security Shield badge */}
              <div className="bg-slate-900 rounded-[32px] p-6 text-white text-center space-y-4">
                <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center text-blue-400 mx-auto">
                  <ShieldCheck size={32} />
                </div>
                <div className="space-y-1">
                  <p className="font-serif italic font-black text-lg tracking-wide">VIVO ESCROW SECURITY</p>
                  <p className="text-[9px] font-black text-gray-400 uppercase tracking-[0.2em]">Verified Escrow Network</p>
                </div>
                <p className="text-xs text-gray-400 leading-relaxed font-medium">
                  Capital processing operations are monitored by automated UPI ledger matching systems. Payments are secured and held under Escrow protocol guarantees.
                </p>
                <div className="pt-2 flex justify-center gap-4">
                  <span className="text-[10px] font-bold text-gray-400 bg-white/5 border border-white/10 px-3 py-1 rounded-full">
                    PCI-DSS 3.2
                  </span>
                  <span className="text-[10px] font-bold text-gray-400 bg-white/5 border border-white/10 px-3 py-1 rounded-full">
                    SSL 256-BIT
                  </span>
                </div>
              </div>

              {/* Deposit Rules / FAQ card */}
              <div className="bg-white rounded-[32px] border border-gray-100 p-6 space-y-4">
                <h3 className="text-xs font-black uppercase tracking-[0.2em] text-slate-900 flex items-center gap-2">
                  <HelpCircle size={16} className="text-blue-500" />
                  <span>Important Instructions</span>
                </h3>
                <ul className="space-y-3 text-xs text-gray-500">
                  <li className="flex gap-2 leading-relaxed">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0 mt-1.5" />
                    <span>Always ensure the 12-digit UPI reference (UTR) is completely correct. Double-check before submitting.</span>
                  </li>
                  <li className="flex gap-2 leading-relaxed">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0 mt-1.5" />
                    <span>Upload a clear screenshot of your transaction confirmation page from GPay, PhonePe or Paytm.</span>
                  </li>
                  <li className="flex gap-2 leading-relaxed">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0 mt-1.5" />
                    <span>Minimum deposit limit is ₹{minDepositLimit}. Amount lower than the minimum limit will be rejected automatically.</span>
                  </li>
                </ul>

                {supportTelegram && (
                  <a
                    href={supportTelegram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full mt-2 py-3 bg-blue-50 border border-blue-100 text-blue-600 rounded-[18px] font-black uppercase text-[10px] tracking-widest flex items-center justify-center gap-2 transition-all hover:bg-blue-100"
                  >
                    <span>Need Instant Deposit Help? Contact Support</span>
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* STEP 3: SUCCESS REDIRECTION COMPONENT */
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="max-w-xl mx-auto bg-white border border-gray-100 rounded-[48px] p-8 sm:p-12 text-center space-y-8 shadow-2xl"
          >
            <div className="w-24 h-24 bg-emerald-50 text-emerald-500 border border-emerald-100 rounded-[32px] flex items-center justify-center mx-auto shadow-lg">
              <ShieldCheck size={48} className="animate-bounce" />
            </div>

            <div className="space-y-3">
              <p className="text-[10px] font-black text-emerald-500 uppercase tracking-[0.3em]">Transmission successful</p>
              <h2 className="text-3xl font-serif italic font-black text-slate-900 uppercase tracking-tight leading-none">
                Recharge Submitted
              </h2>
              <p className="text-xs text-gray-500 leading-relaxed font-bold uppercase tracking-widest">
                Our automatic ledger scanning engine has received your UTR: <span className="font-mono text-slate-900 bg-gray-100 px-3 py-1.5 rounded-xl ml-1">{utr}</span>
              </p>
            </div>

            <div className="bg-gray-50 rounded-3xl p-6 border border-gray-100 text-left space-y-3 text-xs text-gray-500">
              <p className="font-bold text-slate-800 uppercase tracking-wider text-[10px]">What happens next?</p>
              <p>1. Our background validation queues are analyzing your UPI UTR with regional bank servers.</p>
              <p>2. Once verified, the sum of ₹{parseFloat(amount).toLocaleString("en-IN")} will be instantly credited to your active wallet balance.</p>
              <p>3. This process typically takes between 3 to 15 minutes.</p>
            </div>

            <button
              onClick={() => navigate("/wallet")}
              className="w-full py-5 bg-slate-900 text-white rounded-[24px] font-black uppercase tracking-widest text-xs hover:scale-[1.02] active:scale-[0.98] transition-all shadow-xl"
            >
              Back to Wallet View
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* RECHARGE TRANSACTION HISTORY IN THIS GATEWAY COMPONENT */}
      <div className="mt-12 bg-white rounded-[40px] border border-gray-100 p-6 sm:p-8 shadow-lg">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-md font-serif italic font-black text-slate-900 uppercase tracking-tight">Recharge Records</h2>
            <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mt-0.5">Your past deposit transmissions</p>
          </div>
          <span className="text-[9px] font-black text-blue-500 bg-blue-50 border border-blue-100 px-3 py-1.5 rounded-full uppercase tracking-wider">
            {userDeposits.length} Records found
          </span>
        </div>

        {userDeposits.length === 0 ? (
          <div className="py-12 text-center text-gray-300 font-serif italic text-xl uppercase tracking-widest border-2 border-dashed border-gray-100 rounded-3xl">
            No deposits processed
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-gray-100 text-[9px] font-black uppercase text-gray-400 tracking-wider">
                  <th className="py-4 font-bold">Transaction ID</th>
                  <th className="py-4 font-bold">Date & Time</th>
                  <th className="py-4 font-bold">Amount</th>
                  <th className="py-4 font-bold">12-Digit UTR</th>
                  <th className="py-4 font-bold text-right">Verification Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 text-slate-800">
                {userDeposits.map((dep) => (
                  <tr key={dep.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="py-4 font-mono font-medium text-gray-500">{dep.id}</td>
                    <td className="py-4 font-medium">
                      {new Date(dep.date).toLocaleString("en-IN", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })}
                    </td>
                    <td className="py-4 font-bold text-slate-900">₹{dep.amount.toLocaleString("en-IN")}</td>
                    <td className="py-4 font-mono text-gray-600 font-bold tracking-wide">{dep.utr}</td>
                    <td className="py-4 text-right">
                      {dep.status === "SUCCESS" ? (
                        <span className="inline-block px-3 py-1 rounded-full text-[9px] font-black bg-emerald-50 text-emerald-600 border border-emerald-100 uppercase tracking-wider">
                          Verified & Credited
                        </span>
                      ) : dep.status === "FAILED" || dep.status === "REJECTED" ? (
                        <div className="inline-block text-right">
                          <span className="inline-block px-3 py-1 rounded-full text-[9px] font-black bg-rose-50 text-rose-600 border border-rose-100 uppercase tracking-wider">
                            Rejected
                          </span>
                          {dep.rejectionReason && (
                            <p className="text-[9px] text-rose-500 mt-1 font-medium">{dep.rejectionReason}</p>
                          )}
                        </div>
                      ) : (
                        <span className="inline-block px-3 py-1 rounded-full text-[9px] font-black bg-amber-50 text-amber-600 border border-amber-100 uppercase tracking-wider animate-pulse">
                          Awaiting Ledger Match
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
