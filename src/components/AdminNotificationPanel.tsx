import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Check, 
  Search, 
  Gift, 
  Sparkles, 
  Users, 
  Info, 
  AlertTriangle, 
  Bell, 
  Tag, 
  Plus, 
  Trash2,
  X,
  Send,
  UserCheck
} from "lucide-react";
import { User, AppNotification } from "../types";

interface AdminNotificationPanelProps {
  allUsers: User[];
  promoCodes: any[];
  redeemCodes: any[];
  updateUser: (userId: string, data: Partial<User>) => Promise<any>;
}

export function AdminNotificationPanel({
  allUsers = [],
  promoCodes = [],
  redeemCodes = [],
  updateUser,
}: AdminNotificationPanelProps) {
  const [title, setTitle] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [type, setType] = React.useState<'system' | 'gift' | 'promo' | 'alert'>("system");
  const [amount, setAmount] = React.useState("");
  const [attachedCode, setAttachedCode] = React.useState("");
  const [targetType, setTargetType] = React.useState<"all" | "specific">("all");
  const [selectedUserIds, setSelectedUserIds] = React.useState<string[]>([]);
  const [userSearchText, setUserSearchText] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [sentStatus, setSentStatus] = React.useState<string | null>(null);

  // Custom dropdown open states for absolute safety on all mobile browsers
  const [typeDropdownOpen, setTypeDropdownOpen] = React.useState(false);
  const [codeDropdownOpen, setCodeDropdownOpen] = React.useState(false);

  // Default presets for speed administration
  const presets = [
    {
      name: "🎁 Welcome Gift",
      title: "🎉 Festival Welcome Bonus!",
      message: "Welcome to VIVO India! Your account has been registered successfully. As a festival gratitude reward, ₹500 VIP capital has been credited directly to your assets. Start running node plans or spin the lucky wheel to unlock higher yields!",
      type: "gift" as const,
      amount: "500",
    },
    {
      name: "⚡ Gateway Bonus",
      title: "🛡️ UPI & Banking Compensation Credit",
      message: "An active loyalty bonus of ₹200 has been added to your asset ledger due to network route speed optimization. Thank you for your continued trust in VIVO India.",
      type: "gift" as const,
      amount: "200",
    },
    {
      name: "⚠️ Security Notice",
      title: "⚠️ Mandatory Security Account Update",
      message: "Keep your login passwords and 6-digit withdrawal PINs highly private. Official VIVO team members or support coordinates will never ask for keys. Withdrawals clear automatically.",
      type: "alert" as const,
      amount: "",
    },
    {
      name: "💎 VIP Interest Code",
      title: "🔮 VIP Special Promo Release",
      message: "Congratulations! An exclusive VIP multiplier code is unlocked. Use this inside the Code Redemption panel to claim up to 15% promotional yield boosts on devices.",
      type: "promo" as const,
      amount: "",
    }
  ];

  const applyPreset = (p: typeof presets[0]) => {
    setTitle(p.title);
    setMessage(p.message);
    setType(p.type);
    setAmount(p.amount);
  };

  const handleToggleUser = (userId: string) => {
    setSelectedUserIds(prev => 
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const handleSelectAllFiltered = (filtered: User[]) => {
    const filteredIds = filtered.map(u => u.id);
    const allAlreadySelected = filteredIds.every(id => selectedUserIds.includes(id));
    if (allAlreadySelected) {
      setSelectedUserIds(prev => prev.filter(id => !filteredIds.includes(id)));
    } else {
      setSelectedUserIds(prev => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const filteredUsers = allUsers.filter(u => {
    if (!u) return false;
    const term = userSearchText.toLowerCase().trim();
    if (!term) return true;
    const phone = (u.phone || "").toLowerCase();
    const username = (u.username || "").toLowerCase();
    const ref = (u.referralCode || "").toLowerCase();
    return phone.includes(term) || username.includes(term) || ref.includes(term);
  });

  const handleSend = async () => {
    if (!title.trim() || !message.trim()) {
      alert("Please enter a Title and Message first.");
      return;
    }

    setSending(true);
    setSentStatus("Initiating secure transfer pipeline...");

    const targets = targetType === "all" 
      ? allUsers 
      : allUsers.filter(u => selectedUserIds.includes(u.id));

    if (targets.length === 0) {
      alert("Please select at least one recipient user.");
      setSending(false);
      setSentStatus(null);
      return;
    }

    const giftAmount = parseFloat(amount) || 0;
    let successCount = 0;

    try {
      for (let i = 0; i < targets.length; i++) {
        const target = targets[i];
        const uId = target.id;
        if (!uId) continue;

        setSentStatus(`Routing payload to user [${i + 1}/${targets.length}]: ${target.phone}...`);

        // Construct fresh Notification item with claim states
        const notif: AppNotification = {
          id: `admin_notif_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
          userId: uId,
          title: title.trim(),
          message: message.trim() + (attachedCode ? `\n\n🎁 Included Activation Code: ${attachedCode}` : ""),
          type: type,
          status: 'SUCCESS' as any,
          amount: giftAmount,
          date: new Date().toISOString(),
          read: false,
        };

        if (giftAmount > 0) {
          notif.claimed = false;
        }
        if (attachedCode) {
          notif.attachedCode = attachedCode;
        }

        // Append notification element to target after full sanitization
        const currentNotifs = target.notifications || [];
        const combinedNotifs = [notif, ...currentNotifs];
        
        const sanitizedNotifs = combinedNotifs.map(n => {
          const clean = { ...n };
          Object.keys(clean).forEach(key => {
            if ((clean as any)[key] === undefined) {
              delete (clean as any)[key];
            }
          });
          return clean;
        }).slice(0, 50);

        const updates: Partial<User> = {};
        updates.notifications = sanitizedNotifs;

        await updateUser(uId, updates);
        successCount++;
      }

      setSentStatus(`🎉 SUCCESS! Successfully sent and credited ${successCount} users in real-time!`);
      
      // Auto reset fields on success
      setTimeout(() => {
        setSentStatus(null);
        setTitle("");
        setMessage("");
        setAmount("");
        setAttachedCode("");
        setSelectedUserIds([]);
      }, 4000);

    } catch (e: any) {
      console.error(e);
      const errMsg = e instanceof Error ? e.message : String(e);
      setSentStatus(`Failed processing: ${errMsg}`);
      setTimeout(() => setSentStatus(null), 8000);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 text-gray-900">
      <div className="bg-white border border-gray-100 p-6 md:p-10 rounded-[32px] md:rounded-[48px] shadow-xl relative overflow-hidden">
        
        {/* Sync Overlay State */}
        {sentStatus && (
          <div className="absolute inset-0 bg-white/95 backdrop-blur-md z-50 flex flex-col items-center justify-center p-10 text-center animate-in fade-in duration-300">
            <div className="h-16 w-16 bg-vivo-blue/10 rounded-full flex items-center justify-center mb-6 animate-bounce">
              <Sparkles className="text-vivo-blue animate-spin" size={32} />
            </div>
            <p className="font-serif font-black italic text-2xl uppercase tracking-tighter text-slate-800 mb-2">
              Broadcast System Processing
            </p>
            <p className="text-xs font-black uppercase tracking-widest text-vivo-blue max-w-lg mb-4 animate-pulse">
              {sentStatus}
            </p>
            <div className="w-full max-w-xs bg-gray-100 rounded-full h-1.5 overflow-hidden">
              <div className="bg-gradient-to-r from-vivo-blue to-purple-600 h-1.5 rounded-full animate-pulse w-full"></div>
            </div>
          </div>
        )}

        <div className="mb-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="text-2xl font-serif font-black italic tracking-tighter uppercase text-gray-900">
                Vivo Dispatch Control
              </h3>
              <p className="text-[10px] uppercase font-black text-gray-400 tracking-[0.2em] mt-1">
                Distribute messages, promotional alerts, or direct wallet reward payments globally
              </p>
            </div>
            
            {/* Quick Stats Badge */}
            <div className="flex gap-4">
              <div className="px-4 py-2 bg-slate-50 border border-slate-100 rounded-2xl text-center">
                <span className="text-[9px] font-black text-gray-400 uppercase tracking-wider block">Total Active Nodes</span>
                <span className="font-mono text-xs font-black text-slate-800">{allUsers.length} Users</span>
              </div>
            </div>
          </div>
        </div>

        {/* Templates Presets bar */}
        <div className="p-5 bg-gradient-to-r from-gray-50 to-slate-50 border border-gray-100 rounded-3xl mb-8">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="text-amber-500" size={14} />
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-700">
              Administrative Quick Templates Presets
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {presets.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => applyPreset(p)}
                className="px-4 py-2.5 bg-white border border-gray-200/80 hover:border-vivo-blue rounded-xl text-xs font-bold text-gray-700 hover:text-vivo-blue transition-all duration-200 shadow-xs hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        {/* Form Grid Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Main Editing Block (8 Cols) */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Title */}
            <div>
              <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 mb-2 block ml-2">
                Notification Headline Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. 🎉 Special VIP Gift Appreciated"
                className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-5 py-4 text-xs font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-vivo-blue focus:bg-white transition-all shadow-inner"
              />
            </div>

            {/* Message Body */}
            <div>
              <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 mb-2 block ml-2">
                Detailed Message Content
              </label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Compose clear message. Be honest, professional, and specific on rewards or notices."
                rows={4}
                className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-5 py-4 text-xs font-medium text-slate-700 placeholder-slate-400 focus:outline-none focus:border-vivo-blue focus:bg-white transition-all shadow-inner resize-none"
              />
            </div>

            {/* Grid of properties (Type / attached Code / Wallet cash) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              
              {/* Alert Type */}
              <div className="relative">
                <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 mb-2 block ml-2">
                  System Logo Type
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setTypeDropdownOpen(!typeDropdownOpen);
                    setCodeDropdownOpen(false);
                  }}
                  className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 text-xs font-bold text-slate-800 flex items-center justify-between hover:bg-slate-100/30 transition-all cursor-pointer text-left h-[48px]"
                >
                  <span className="truncate">
                    {type === "system" && "🔔 System Upgrade"}
                    {type === "gift" && "🎁 Gift Reward"}
                    {type === "promo" && "💎 Promo Code Alert"}
                    {type === "alert" && "⚠️ Warning/Alert"}
                  </span>
                  <span className="text-[9px] font-sans font-black text-gray-400 select-none">
                    {typeDropdownOpen ? "▲" : "▼"}
                  </span>
                </button>

                <AnimatePresence>
                  {typeDropdownOpen && (
                    <>
                      <div className="fixed inset-0 z-40 bg-transparent" onClick={() => setTypeDropdownOpen(false)} />
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 4 }}
                        className="absolute left-0 right-0 mt-2 bg-white border border-gray-150 rounded-2xl shadow-2xl z-50 overflow-hidden"
                      >
                        {[
                          { val: "system", label: "🔔 System Upgrade" },
                          { val: "gift", label: "🎁 Gift Reward" },
                          { val: "promo", label: "💎 Promo Code Alert" },
                          { val: "alert", label: "⚠️ Warning/Alert" }
                        ].map((opt) => (
                          <button
                            key={opt.val}
                            type="button"
                            onClick={() => {
                              setType(opt.val as any);
                              setTypeDropdownOpen(false);
                            }}
                            className={`w-full text-left px-5 py-3 text-xs font-bold transition-colors cursor-pointer block hover:bg-slate-50 border-b border-gray-50 last:border-0 ${
                              type === opt.val ? "bg-blue-50 text-vivo-blue font-black" : "text-slate-750"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>

              {/* Gift Cash amount */}
              <div>
                <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 mb-2 block ml-1.5">
                  Deposit Cash Payout (₹)
                </label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="e.g. 100, 500 (Empty for ₹0)"
                  className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 text-xs font-bold text-slate-800 focus:outline-none focus:border-vivo-blue focus:bg-white transition-all shadow-inner h-[48px]"
                />
                <span className="text-[8px] font-black text-emerald-500 uppercase tracking-tighter mt-1 block ml-2 leading-none">
                  {amount && Number(amount) > 0 ? `✨ Direct Wallet Payout: Yes` : `No direct cash attached`}
                </span>
              </div>

              {/* Optional Code selector */}
              <div className="relative">
                <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 mb-2 block ml-1.5">
                  Link Redeem / Promo Code
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setCodeDropdownOpen(!codeDropdownOpen);
                    setTypeDropdownOpen(false);
                  }}
                  className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 text-xs font-bold text-slate-800 flex items-center justify-between hover:bg-slate-100/30 transition-all cursor-pointer text-left h-[48px]"
                >
                  <span className="truncate">
                    {attachedCode ? (
                      <span className="text-vivo-blue font-black">💎 {attachedCode}</span>
                    ) : (
                      <span className="text-slate-400">No code attached</span>
                    )}
                  </span>
                  <span className="text-[9px] font-sans font-black text-gray-400 select-none">
                    {codeDropdownOpen ? "▲" : "▼"}
                  </span>
                </button>

                <AnimatePresence>
                  {codeDropdownOpen && (
                    <>
                      <div className="fixed inset-0 z-40 bg-transparent" onClick={() => setCodeDropdownOpen(false)} />
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 4 }}
                        className="absolute left-0 right-0 mt-2 bg-white border border-gray-150 rounded-2xl shadow-2xl z-50 overflow-hidden max-h-[220px] overflow-y-auto custom-scrollbar"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setAttachedCode("");
                            setCodeDropdownOpen(false);
                          }}
                          className={`w-full text-left px-5 py-3 text-xs font-black uppercase tracking-wider transition-colors cursor-pointer border-b border-gray-100 ${
                            attachedCode === "" ? "bg-slate-50 text-slate-500" : "text-gray-400 hover:bg-slate-50"
                          }`}
                        >
                          No code attached
                        </button>

                        {/* Gift Redeems Category */}
                        {redeemCodes && redeemCodes.length > 0 && (
                          <div>
                            <div className="bg-gray-50/80 px-5 py-1.5 text-[8px] font-black uppercase tracking-[0.15em] text-gray-400 border-b border-gray-100">
                              Gift Redeems
                            </div>
                            {redeemCodes.map((rc) => (
                              <button
                                key={rc.id}
                                type="button"
                                onClick={() => {
                                  setAttachedCode(rc.code);
                                  setCodeDropdownOpen(false);
                                }}
                                className={`w-full text-left px-5 py-3.5 text-xs font-bold transition-colors cursor-pointer flex items-center justify-between border-b border-gray-100 ${
                                  attachedCode === rc.code ? "bg-blue-50 text-vivo-blue font-black" : "text-gray-750 hover:bg-slate-50"
                                }`}
                              >
                                <span>{rc.code}</span>
                                <span className="text-[10px] font-black text-rose-500 bg-rose-50 px-2 py-0.5 rounded-full">
                                  ₹{rc.amount}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Promos Codes Category */}
                        {promoCodes && promoCodes.length > 0 && (
                          <div>
                            <div className="bg-gray-50/80 px-5 py-1.5 text-[8px] font-black uppercase tracking-[0.15em] text-gray-400 border-b border-gray-100">
                              Promos Codes
                            </div>
                            {promoCodes.map((pc) => (
                              <button
                                key={pc.id}
                                type="button"
                                onClick={() => {
                                  setAttachedCode(pc.code);
                                  setCodeDropdownOpen(false);
                                }}
                                className={`w-full text-left px-5 py-3.5 text-xs font-bold transition-colors cursor-pointer flex items-center justify-between border-b border-gray-100 ${
                                  attachedCode === pc.code ? "bg-blue-50 text-vivo-blue font-black" : "text-gray-750 hover:bg-slate-50"
                                }`}
                              >
                                <span>{pc.code}</span>
                                <span className="text-[10px] font-black text-emerald-500 bg-emerald-50 px-2 py-0.5 rounded-full">
                                  {pc.rewardPercent}% rate
                                </span>
                              </button>
                            ))}
                          </div>
                        )}

                        {(!redeemCodes || redeemCodes.length === 0) && (!promoCodes || promoCodes.length === 0) && (
                          <div className="p-5 text-center text-[10px] font-black uppercase tracking-widest text-gray-400">
                            No active codes configured
                          </div>
                        )}
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>

            </div>

            {/* Target selection category */}
            <div className="pt-2">
              <label className="text-[10px] font-black uppercase tracking-[0.25em] text-gray-400 mb-3 block ml-2">
                Choose Recipient Group
              </label>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setTargetType("all")}
                  className={`flex-1 max-w-[200px] h-14 border rounded-3xl flex items-center justify-center gap-3 text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                    targetType === "all"
                      ? "bg-slate-900 border-slate-950 text-white shadow-md scale-102"
                      : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50"
                  }`}
                >
                  <Users size={16} />
                  All Registered
                </button>
                <button
                  type="button"
                  onClick={() => setTargetType("specific")}
                  className={`flex-1 max-w-[200px] h-14 border rounded-3xl flex items-center justify-center gap-3 text-xs font-black uppercase tracking-wider transition-all cursor-pointer ${
                    targetType === "specific"
                      ? "bg-slate-900 border-slate-950 text-white shadow-md scale-102"
                      : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50"
                  }`}
                >
                  <UserCheck size={16} />
                  Selected Users
                </button>
              </div>
            </div>

          </div>

          {/* Right Preview & Selectors Block (5 Cols) */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* Live mockup notification centre preview card */}
            <div className="border border-indigo-50/70 rounded-[32px] overflow-hidden bg-slate-900 text-white shadow-xl relative p-5">
              <div className="absolute top-4 right-4 text-[7px] font-indigo px-2 py-0.5 rounded-full bg-vivo-blue/30 text-vivo-blue font-black uppercase tracking-widest">
                LIVE COMPOSER PREVIEW
              </div>
              
              <div className="flex items-center gap-2 mb-4">
                <div className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
                <span className="text-[8px] font-black text-white/50 tracking-widest uppercase">
                  Operation Center Interface
                </span>
              </div>

              {/* Notification card mock layout */}
              <div className="bg-slate-800/80 rounded-2xl border border-white/5 p-4 flex gap-3 text-left">
                <div className="p-2 h-9 w-9 bg-vivo-blue/10 rounded-full text-vivo-blue flex items-center justify-center flex-shrink-0">
                  {type === 'alert' ? <AlertTriangle size={18} className="text-amber-500" /> : 
                   type === 'gift' ? <Gift size={18} className="text-rose-500 animate-bounce" /> :
                   type === 'promo' ? <Tag size={18} className="text-cyan-500" /> :
                   <Bell size={18} className="text-indigo-400" />}
                </div>
                
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <h4 className="text-[11px] font-black text-white uppercase tracking-tight truncate leading-none">
                      {title.trim() || "(Compose Headline Title)"}
                    </h4>
                    <span className="text-[8px] font-mono text-white/40 whitespace-nowrap">
                      12:00 PM
                    </span>
                  </div>
                  
                  <p className="text-[10px] font-medium text-white/70 leading-relaxed pr-2 break-all line-clamp-3">
                    {message.trim() || "(Notification message content will look like this...)"}
                    {attachedCode && `\n\nIncluded Activation Code: ${attachedCode}`}
                  </p>

                  {/* Attachment indicators */}
                  {(Number(amount) > 0 || attachedCode) && (
                    <div className="flex flex-wrap gap-1.5 pt-1.5">
                      {Number(amount) > 0 && (
                        <span className="text-[7px] font-sans font-black uppercase bg-emerald-500/20 text-emerald-400 px-2 py-1.5 rounded-md leading-none flex items-center gap-1">
                          <Gift size={8} /> Wallet Cash Payout attached: ₹{Number(amount).toLocaleString()}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 border-t border-white/5 pt-3 flex items-center justify-between text-[8px] font-black text-white/30 uppercase tracking-[0.1em]">
                <span>Status Tracker: Active</span>
                <span className="text-vivo-blue">Vivo India Ledgers</span>
              </div>
            </div>

            {/* Targeted User choosing section */}
            {targetType === "specific" && (
              <div className="border border-slate-100 rounded-[32px] p-5 space-y-4 bg-slate-50/50">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-700 block">
                      Target Check-List ({selectedUserIds.length} Selected)
                    </span>
                    <span className="text-[8px] font-black uppercase text-gray-400 tracking-tighter">
                      Click to choose recipient accounts
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectAllFiltered(filteredUsers)}
                    className="text-[9px] font-bold text-vivo-blue bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-full transition-all cursor-pointer"
                  >
                    Select/Deselect All ({filteredUsers.length} in search)
                  </button>
                </div>

                {/* User query search input */}
                <div className="relative">
                  <Search size={14} className="absolute left-3.5 top-3.5 text-gray-400" />
                  <input
                    type="text"
                    value={userSearchText}
                    onChange={(e) => setUserSearchText(e.target.value)}
                    placeholder="Search phone, username, referral code..."
                    className="w-full bg-white border border-gray-100 rounded-xl pl-9 pr-4 py-3 text-xs font-bold text-slate-800 placeholder-gray-400 focus:outline-none focus:border-vivo-blue"
                  />
                  {userSearchText && (
                    <button
                      type="button"
                      onClick={() => setUserSearchText("")}
                      className="absolute right-3 top-3.5 text-gray-400 hover:text-gray-800"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {/* Grid checklist list */}
                <div className="max-h-[170px] overflow-y-auto pr-1 space-y-1.5 custom-scrollbar">
                  {filteredUsers.length === 0 ? (
                    <div className="text-center py-6 text-[10px] font-black uppercase tracking-widest text-gray-400">
                      No accounts matched search queries
                    </div>
                  ) : (
                    filteredUsers.map((u) => {
                      const isSelected = selectedUserIds.includes(u.id);
                      return (
                        <div
                          key={u.id}
                          onClick={() => handleToggleUser(u.id)}
                          className={`flex items-center justify-between p-3 rounded-2xl border transition-all cursor-pointer ${
                            isSelected
                              ? "bg-blue-50/50 border-vivo-blue/30 text-slate-900"
                              : "bg-white border-gray-100 hover:border-gray-200 text-gray-600"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`h-4 w-4 rounded-md border flex items-center justify-center transition-colors ${
                              isSelected ? "bg-vivo-blue border-vivo-blue text-white" : "border-gray-300 bg-white"
                            }`}>
                              {isSelected && <Check size={10} strokeWidth={4} />}
                            </div>
                            <div className="text-left leading-tight">
                              <p className="text-[11px] font-black tracking-tight flex items-center gap-1.5">
                                {u.username || "Investor Account"} 
                                {u.isAdmin && <span className="text-[8px] bg-red-100 text-red-700 px-1.5 py-0.5 rounded-full font-black uppercase">ADMIN</span>}
                              </p>
                              <p className="text-[9px] font-mono font-medium text-gray-400">
                                {u.phone} • Bal: ₹{Number(u.balance || 0).toLocaleString()}
                              </p>
                            </div>
                          </div>
                          
                          <span className="text-[8px] font-mono font-black uppercase tracking-wider text-vivo-blue">
                            Ref: {u.referralCode}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Total Estimated Cost summary */}
            {Number(amount) > 0 && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-900 space-y-1 text-left">
                <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-emerald-800">
                  <Gift size={14} className="text-emerald-600" />
                  Estimated financial outflow ledger:
                </div>
                <p className="text-xs font-medium text-emerald-700">
                  You are gifting ₹{Number(amount).toLocaleString()} per account.
                </p>
                <p className="text-[11px] font-bold text-emerald-800/90 mt-1">
                  Estimated Total Allocation: ₹{(Number(amount) * (targetType === "all" ? allUsers.length : selectedUserIds.length)).toLocaleString()}
                </p>
              </div>
            )}

          </div>

        </div>

        {/* Complete broadcast action */}
        <div className="mt-10 border-t border-gray-100 pt-8 flex items-center justify-end gap-4">
          <div className="text-right">
            <span className="text-[10px] font-black uppercase text-gray-400 block tracking-wider">
              {targetType === "all" ? "Broadcast Target: ALL USERS" : `Selected Recipient Target: ${selectedUserIds.length} Accounts`}
            </span>
            <span className="text-[8px] font-black uppercase text-red-500 tracking-tighter block mt-0.5 animate-pulse">
              Irreversible direct credit database transaction
            </span>
          </div>
          
          <button
            type="button"
            onClick={handleSend}
            disabled={sending}
            className="px-8 h-14 bg-gradient-to-r from-vivo-blue to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white rounded-[24px] text-xs font-black uppercase tracking-widest hover:scale-[1.03] active:scale-[0.97] disabled:opacity-50 transition-all flex items-center justify-center gap-3 shadow-lg shadow-blue-500/20 cursor-pointer"
          >
            <Send size={15} />
            {sending ? "Routing Dispatch..." : "Deploy Broadcast Notification"}
          </button>
        </div>

      </div>
    </div>
  );
}
