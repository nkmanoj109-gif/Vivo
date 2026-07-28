import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ChevronLeft, 
  Sparkles, 
  TrendingUp, 
  Wallet, 
  Award, 
  Check, 
  ShoppingCart,
  Clock,
  ThumbsUp,
  Droplet
} from 'lucide-react';
import { useApp } from '../lib/store';
import { useTranslation } from '../lib/translations';
import { VivoLogo } from './VivoLogo';

// Helper to format date identical to user's screenshot format: DD-MM-YYYY HH:mm:ss
const formatDate = (dateObj: Date) => {
  const pad = (n: number) => n.toString().padStart(2, '0');
  const d = pad(dateObj.getDate());
  const m = pad(dateObj.getMonth() + 1);
  const y = dateObj.getFullYear();
  const h = pad(dateObj.getHours());
  const min = pad(dateObj.getMinutes());
  const s = pad(dateObj.getSeconds());
  return `${d}-${m}-${y} ${h}:${min}:${s}`;
};

export function MyPlanView() {
  const navigate = useNavigate();
  const { 
    currentUser, 
    investments = [], 
    marketAssets = [], 
    language,
    deposit,
    invest,
    getSyncedNow
  } = useApp();
  const t = useTranslation(language);

  // Top tabs state
  const [activeTab, setActiveTab] = useState<'orders' | 'purchase'>('orders');

  // Clean, persistent date calculations & claimable amounts for active orders
  const activeOrders = (investments || []).map((inv, idx) => {
    const asset = marketAssets.find(a => a.symbol === inv.symbol);
    const baseDailyIncome = asset?.dailyIncome || 0;
    const dailyIncome = baseDailyIncome * (inv.shares || 1);
    
    // Calculate validity range
    let parsedStartDate = new Date(inv.startDate || inv.date || '');
    if (isNaN(parsedStartDate.getTime())) {
      parsedStartDate = new Date();
    }
    const validityDays = inv.validityDays || asset?.validityDays || 100;
    const endDate = new Date(parsedStartDate.getTime() + validityDays * 24 * 60 * 60 * 1000);

    // Total already settled previous credits
    const totalSettledEarnings = (inv.incomeCredits?.length || 0) * dailyIncome;

    return {
      index: idx,
      itemKey: `${inv.symbol}-${idx}`,
      inv,
      asset,
      startDate: parsedStartDate,
      endDate,
      totalSettledEarnings,
      price: inv.averagePrice || asset?.price || 0,
      dailyIncome
    };
  });

  // Direct purchase overlay support for the Investment Tab
  const [purchaseAsset, setPurchaseAsset] = useState<any | null>(null);
  const [buyingStatus, setBuyingStatus] = useState<string | null>(null);

  const handlePurchaseDevice = (asset: any) => {
    setPurchaseAsset(asset);
  };

  const confirmPurchase = () => {
    if (!purchaseAsset) return;
    
    // Trigger store invest
    const res = invest(purchaseAsset.symbol, purchaseAsset.price, purchaseAsset.price);
    if (res && res.success) {
      setBuyingStatus('success');
      setTimeout(() => {
        setBuyingStatus(null);
        setPurchaseAsset(null);
        setActiveTab('orders'); // Jump straight back to see the new device running!
      }, 2000);
    } else {
      alert(res?.error || "Unable to complete purchase. Check pocket balance.");
      setPurchaseAsset(null);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="min-h-screen pb-24 bg-[#F6FBFF] -mx-6 -mt-12 overflow-x-hidden relative"
    >
      {/* 1. Styled Android-Style Header Area */}
      <div className="bg-white border-b border-gray-100 px-6 py-5 flex items-center sticky top-0 z-40 shadow-sm">
        <button 
          onClick={() => navigate('/settings')}
          className="p-2 -ml-2 text-slate-800 hover:text-vivo-blue hover:bg-slate-50 rounded-full transition-all"
        >
          <ChevronLeft size={28} />
        </button>
        <span className="text-xl font-bold text-slate-900 ml-3">Income</span>
      </div>

      {/* 2. Horizontal Double Navigation Tabs */}
      <div className="bg-white px-2 shadow-sm flex items-center justify-between border-b border-slate-100">
        <button
          onClick={() => setActiveTab('orders')}
          className={`flex-1 py-4 text-center text-sm font-black transition-all relative ${
            activeTab === 'orders' ? 'text-vivo-blue font-bold' : 'text-gray-500'
          }`}
        >
          Device order list
          {activeTab === 'orders' && (
            <div className="absolute bottom-0 left-12 right-12 h-[3px] bg-vivo-blue rounded-t-full" />
          )}
        </button>
        
        <button
          onClick={() => setActiveTab('purchase')}
          className={`flex-1 py-4 text-center text-sm font-black transition-all relative ${
            activeTab === 'purchase' ? 'text-vivo-blue font-bold' : 'text-gray-500'
          }`}
        >
          Investment
          {activeTab === 'purchase' && (
            <div className="absolute bottom-0 left-12 right-12 h-[3px] bg-vivo-blue rounded-t-full" />
          )}
        </button>
      </div>

      {/* Main Working Tabs Context */}
      <div className="px-5 pt-4 space-y-4">
        {activeTab === 'orders' ? (
          <>
            {/* 3. Profits Settlement Information Banner */}
            <p className="text-xs text-slate-400 font-bold tracking-tight uppercase py-2">
              Profits are automatically credited every day at 12:00 AM (Midnight)
            </p>

            {/* List of Active Device Cycles */}
            {activeOrders.length === 0 ? (
              <div className="bg-white rounded-[40px] border border-slate-100 p-12 text-center shadow-sm py-16">
                <div className="w-16 h-16 bg-blue-50 text-vivo-blue rounded-full flex items-center justify-center mx-auto mb-4 animate-bounce">
                  <Award size={32} />
                </div>
                <h3 className="text-sm font-serif italic font-black text-slate-800 uppercase tracking-widest">No Active Devices</h3>
                <p className="text-xs text-slate-400 mt-2 max-w-xs mx-auto">
                  You haven't bought any purification assets yet. Visit the Investment tab at the top to explore high-dividend hardware modules!
                </p>
                <button
                  onClick={() => setActiveTab('purchase')}
                  className="mt-6 px-6 py-3 bg-vivo-blue hover:bg-blue-600 font-black tracking-widest text-[10px] text-white rounded-[20px] uppercase shadow-md active:scale-95 transition-all"
                >
                  Invest Now
                </button>
              </div>
            ) : (
              <div className="space-y-4 pb-48">
                {activeOrders.map((item) => {
                  return (
                    <div 
                      key={item.itemKey} 
                      className="flex items-center gap-3 group"
                    >
                      {/* Main Device Container Card */}
                      <div className="flex-1 bg-white rounded-[32px] border border-slate-150 p-5 shadow-sm relative overflow-hidden">
                        
                        {/* Device Header Name */}
                        <div className="mb-4">
                          <h4 className="text-base font-bold text-slate-900 leading-tight">
                            {item.asset?.name || item.inv.symbol}
                          </h4>
                        </div>

                        {/* Middle Horizontal Content layout */}
                        <div className="flex gap-4 items-center">
                          {/* Left Thumb Frame */}
                          <div className="w-[100px] h-[100px] bg-slate-50 rounded-2xl flex items-center justify-center border border-slate-100 p-2 shrink-0">
                            <img 
                              src={item.asset?.imageUrl || 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?q=80&w=800'} 
                              alt="Purifier module"
                              className="max-h-full max-w-full object-contain"
                              referrerPolicy="no-referrer"
                            />
                          </div>

                          {/* Right Timestamps and status */}
                          <div className="flex-1 space-y-1 text-left min-w-0">
                            <div>
                              <span className="text-slate-400 text-[11px] font-bold">Income End: </span>
                              <span className="text-slate-700 text-[11px] font-bold">{formatDate(item.endDate)}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 text-[11px] font-bold">Income Start: </span>
                              <span className="text-slate-700 text-[11px] font-bold">{formatDate(item.startDate)}</span>
                            </div>
                            <div className="flex items-center gap-1.5 pt-1">
                              <span className="p-1 bg-emerald-50 text-emerald-600 rounded-full shrink-0">
                                <Check size={12} className="stroke-[3]" />
                              </span>
                              <span className="text-emerald-600 font-bold text-[12px] uppercase tracking-wider">
                                Auto-Settling Daily
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Bottom Data Grid showing detailed device metrics */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-4 gap-x-2 border-t border-slate-100 mt-5 pt-4 text-left">
                          <div>
                            <p className="text-[10px] text-slate-400 font-bold uppercase leading-none">Price Per Unit</p>
                            <div className="flex items-center gap-1 mt-1 text-slate-800 font-bold text-[13px]">
                              <Droplet size={11} className="text-blue-500 shrink-0" />
                              <span>₹{item.price.toFixed(0)}</span>
                            </div>
                          </div>
                          <div>
                            <p className="text-[10px] text-slate-400 font-bold uppercase leading-none">Validity</p>
                            <div className="flex items-center gap-1 mt-1 text-slate-800 font-bold text-[13px]">
                              <Droplet size={11} className="text-blue-500 shrink-0" />
                              <span>{item.inv.validityDays || item.asset?.validityDays || 100} Days</span>
                            </div>
                          </div>
                          <div>
                            <p className="text-[10px] text-slate-400 font-bold uppercase leading-none text-emerald-600">Quantity Owned</p>
                            <div className="flex items-center gap-1 mt-1 text-emerald-600 font-bold text-[13px]">
                              <Droplet size={11} className="text-emerald-500 shrink-0" />
                              <span>{item.inv.shares || 1} Units</span>
                            </div>
                          </div>
                          <div>
                            <p className="text-[10px] text-slate-400 font-bold uppercase leading-none">Base Daily Income</p>
                            <div className="flex items-center gap-1 mt-1 text-slate-800 font-bold text-[13px]">
                              <Droplet size={11} className="text-blue-500 shrink-0" />
                              <span>₹{(item.asset?.dailyIncome || 0).toFixed(0)}/day</span>
                            </div>
                          </div>
                          <div>
                            <p className="text-[10px] text-slate-400 font-bold uppercase leading-none text-blue-600">Total Daily Yield</p>
                            <div className="flex items-center gap-1 mt-1 text-blue-600 font-bold text-[13px]">
                              <Droplet size={11} className="text-blue-500 shrink-0" />
                              <span>₹{item.dailyIncome.toFixed(0)}/day</span>
                            </div>
                          </div>
                          <div>
                            <p className="text-[10px] text-slate-400 font-bold uppercase leading-none">Total Earnings</p>
                            <div className="flex items-center gap-1 mt-1 text-slate-805 font-bold text-[13px]">
                              <Droplet size={11} className="text-blue-500 shrink-0" />
                              <span>₹{(item.totalSettledEarnings).toFixed(1)}</span>
                            </div>
                          </div>
                        </div>

                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          /* 5. In-tab direct device market shopping component */
          <div className="space-y-4 pb-[200px]">
            <div className="bg-gradient-to-r from-teal-500 to-indigo-600 text-white p-5 rounded-[28px] shadow-sm flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">Invest & Secure Passive Wealth</h3>
                <p className="text-xs text-white/80 mt-1">Acquire state-of-the-art purification technology with guaranteed hourly dividends!</p>
              </div>
              <Wallet size={24} className="text-teal-200 shrink-0" />
            </div>

            <div className="flex flex-col gap-5 max-w-2xl mx-auto pb-48">
              {marketAssets.map(asset => {
                const totalInvestmentsOfThis = investments.filter(i => i.symbol === asset.symbol).length;
                const isMax = totalInvestmentsOfThis >= (asset.maxQuantity || 5);
                
                return (
                  <div 
                    key={asset.symbol} 
                    className="bg-white rounded-[32px] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.03)] border border-slate-100/90 flex flex-col justify-between"
                  >
                    <div className="text-left">
                      {/* Name Header */}
                      <h4 className="text-xl font-bold text-slate-900 tracking-tight leading-tight flex items-center gap-2">
                        {asset.symbol === 'V500V' && (
                          <span className="text-vivo-blue shrink-0">
                            <VivoLogo size={18} />
                          </span>
                        )}
                        <span>{asset.name}</span>
                      </h4>
                       {/* Tier Tag/Badge */}
                      <div className="flex flex-wrap items-center gap-2 mt-1.5 mb-4">
                        <span className="inline-block bg-[#E0F2FE] text-[#0369A1] text-[10px] font-black uppercase px-3 py-1 rounded-[6px] tracking-wider">
                          {asset.type} tier
                        </span>
                        {asset.price === 500 ? (
                          <span className="inline-block bg-rose-50 text-rose-600 text-[10px] font-black uppercase px-3 py-1 rounded-[6px] tracking-wider border border-rose-100 animate-pulse">
                            Sold Out
                          </span>
                        ) : totalInvestmentsOfThis > 0 && (
                          <span className="inline-block bg-emerald-50 text-emerald-700 text-[10px] font-black uppercase px-3 py-1 rounded-[6px] tracking-wider">
                            {totalInvestmentsOfThis} Owned
                          </span>
                        )}
                      </div>

                      {/* Middle Two Columns Area */}
                      <div className="flex gap-5 items-center my-4">
                        {/* Left column Device image */}
                        <div className="w-24 h-28 flex items-center justify-center bg-slate-50/50 rounded-2xl p-1.5 shrink-0 border border-slate-100/50">
                          <img 
                            src={asset.imageUrl || 'https://via.placeholder.com/150'} 
                            alt={asset.name} 
                            className="max-h-full max-w-full object-contain filter drop-shadow-sm transition-transform duration-300 hover:scale-105"
                            referrerPolicy="no-referrer"
                          />
                        </div>

                        {/* Right column details */}
                        <div className="flex-1 space-y-3 min-w-0">
                          <div>
                            <span className="text-[#94A3B8] font-bold text-[10px] tracking-wider uppercase block leading-none mb-1">
                              DAILY EARNINGS
                            </span>
                            <span className="text-slate-850 font-black text-base sm:text-lg leading-tight block">
                              ₹{asset.dailyIncome}/day
                            </span>
                          </div>
                          <div>
                            <span className="text-[#94A3B8] font-bold text-[10px] tracking-wider uppercase block leading-none mb-1">
                              VALIDITY
                            </span>
                            <span className="text-slate-700 font-extrabold text-[13px] block">
                              {asset.validityDays} Days
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Action Area with divider */}
                    <div className="border-t border-slate-100 pt-4 mt-2 flex items-center justify-between">
                      <div className="text-left">
                        <span className="text-[#94A3B8] font-bold text-[10px] tracking-wider uppercase block leading-none mb-1.5">
                          PLAN PRICE
                        </span>
                        <span className="text-xl sm:text-2xl font-black text-slate-950 block">
                          ₹{asset.price}
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          if (asset.price === 500) return;
                          handlePurchaseDevice(asset);
                        }}
                        disabled={isMax || asset.price === 500}
                        className={`px-8 py-3.5 rounded-full font-black text-xs uppercase tracking-widest transition-all shadow-md flex items-center gap-2 ${
                          asset.price === 500
                            ? 'bg-rose-100/60 text-rose-500 border border-rose-200 cursor-not-allowed shadow-none'
                            : isMax 
                              ? 'bg-slate-100 text-slate-400 cursor-not-allowed shadow-none' 
                              : 'bg-[#1070F7] text-white hover:bg-blue-600 active:scale-95 cursor-pointer hover:shadow-blue-500/20 shadow-lg'
                        }`}
                      >
                        {asset.price !== 500 && <ShoppingCart size={15} />}
                        <span>{asset.price === 500 ? 'Sold Out' : isMax ? 'Limit' : 'Buy'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>



      {/* 7. Purchase Confirmation Modal inside tab */}
      <AnimatePresence>
        {purchaseAsset && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-6 z-50">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-[32px] p-6 max-w-sm w-full border border-slate-100 shadow-2xl space-y-6"
            >
              <div className="text-center space-y-2">
                <div className="w-16 h-16 bg-blue-50 text-vivo-blue rounded-full flex items-center justify-center mx-auto mb-2 animate-pulse">
                  <ShoppingCart size={32} />
                </div>
                <h3 className="text-xl font-bold text-slate-900">Confirm Order</h3>
                <p className="text-xs text-slate-400">Would you like to deploy unit of {purchaseAsset.name}?</p>
              </div>

              <div className="bg-slate-50 rounded-xl p-4 text-left space-y-2 text-xs border border-slate-100">
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold">Product:</span>
                  <span className="text-slate-800 font-medium">{purchaseAsset.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold">Price:</span>
                  <span className="text-slate-800 font-black">₹{purchaseAsset.price}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold">Daily Settlement:</span>
                  <span className="text-slate-800 font-bold">₹{purchaseAsset.dailyIncome}/day</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400 font-bold">Expected Validity:</span>
                  <span className="text-[#1070F7] font-bold">{purchaseAsset.validityDays} Days</span>
                </div>
              </div>

              {buyingStatus === 'success' ? (
                <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center gap-2 text-xs font-bold font-serif italic">
                  <Sparkles size={16} /> Asset deployed successfully!
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  <button
                    onClick={() => setPurchaseAsset(null)}
                    className="py-3 bg-slate-100 rounded-full font-bold text-slate-600 text-xs uppercase tracking-widest hover:bg-slate-150 transition-all active:scale-95"
                  >
                    Discard
                  </button>
                  <button
                    onClick={confirmPurchase}
                    className="py-3 bg-vivo-blue text-white rounded-full font-bold text-xs uppercase tracking-widest hover:bg-blue-600 transition-all active:scale-95 shadow-md flex items-center justify-center gap-1.5"
                  >
                    Confirm
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
