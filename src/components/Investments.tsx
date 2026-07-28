import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import * as htmlToImage from 'html-to-image';
import { TrendingUp, TrendingDown, Clock, ShieldCheck, History, ArrowUpRight, ChevronLeft, Download, Sparkles, Package, ShoppingCart } from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from 'recharts';
import { useApp, getRequiredVipLevel } from '../lib/store';
import { Asset } from '../types';
import { useTranslation } from '../lib/translations';
import { VivoLogo } from './VivoLogo';
import { Lock } from 'lucide-react';

// Mock historical data generator
const generateHistory = (currentPrice: number) => {
  const data = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    data.push({
      date: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      price: currentPrice * (0.95 + Math.random() * 0.1)
    });
  }
  return data;
};

export function InvestmentsView() {
  const { balance, invest, investments, marketAssets, currentUser, language, getVipInfo } = useApp();
  const navigate = useNavigate();
  const t = useTranslation(language);
  const [selectedAsset, setSelectedAsset] = React.useState<Asset | null>(null);
  const [showDetails, setShowDetails] = React.useState(false);
  const [buyAmount, setBuyAmount] = React.useState('');
  const [showConfirm, setShowConfirm] = React.useState(false);
  const [showSuccess, setShowSuccess] = React.useState(false);
  const [showCertificate, setShowCertificate] = React.useState(false);
  const [downloading, setDownloading] = useState(false);
  const [showVipAlert, setShowVipAlert] = useState(false);
  const [requiredVipLevelState, setRequiredVipLevelState] = useState(0);
  const [activePlanTab, setActivePlanTab] = React.useState<'long' | 'short'>('long');
  const certificateRef = useRef<HTMLDivElement>(null);

  const handleDownloadImage = async () => {
    if (!certificateRef.current) return;
    
    setDownloading(true);
    try {
      const dataUrl = await htmlToImage.toPng(certificateRef.current, {
        quality: 1.0,
        pixelRatio: 2, // 2 is usually enough for mobile and more stable
        cacheBust: true,
        backgroundColor: '#ffffff',
      });
      
      const link = document.createElement('a');
      link.download = `VIVO-Certificate-${currentUser?.phone || 'User'}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Failed to download certificate:', err);
      alert('Failed to generate image. This can happen on some mobile browsers. Please try again or take a screenshot.');
    } finally {
      setDownloading(false);
    }
  };

  const filteredAssets = [...marketAssets]
    .filter(asset => {
      if (activePlanTab === 'short') {
        return asset.category === 'short';
      } else {
        return asset.category !== 'short';
      }
    })
    .sort((a, b) => {
      // Free plan (price === 0) always first
      if (a.price === 0 && b.price !== 0) return -1;
      if (b.price === 0 && a.price !== 0) return 1;

      const vA = getRequiredVipLevel(a.symbol);
      const vB = getRequiredVipLevel(b.symbol);
      if (vA !== vB) {
        return vA - vB;
      }
      return a.price - b.price;
    });

  const currentPortfolioValue = investments.reduce((acc, inv) => {
    const asset = marketAssets.find(a => a.symbol === inv.symbol);
    return acc + (inv.shares * (asset?.price || inv.averagePrice));
  }, 0);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen bg-[#F6FBFF]"
    >
      {/* Top Header */}
      <div className="bg-vivo-blue text-white py-4 px-6 text-center shadow-md mb-6 sticky top-0 z-40">
        <h1 className="text-xl font-bold tracking-tight">Products</h1>
      </div>

      <div className="max-w-4xl mx-auto px-4 space-y-6">
         {/* Plan Type Tabs */}
         <div className="flex bg-slate-200/60 p-1.5 rounded-2xl max-w-sm mx-auto shadow-inner border border-slate-100 mb-2">
           <button
             onClick={() => setActivePlanTab('long')}
             className={`flex-1 py-3 text-center text-xs font-black uppercase tracking-wider rounded-xl transition-all duration-200 flex items-center justify-center gap-2 ${
               activePlanTab === 'long'
                 ? 'bg-white text-vivo-blue shadow-sm font-black'
                 : 'text-slate-500 hover:text-slate-800 font-bold'
             }`}
           >
             <Package size={14} />
             Long-Term
           </button>
           <button
             onClick={() => setActivePlanTab('short')}
             className={`flex-1 py-3 text-center text-xs font-black uppercase tracking-wider rounded-xl transition-all duration-200 flex items-center justify-center gap-2 relative ${
               activePlanTab === 'short'
                 ? 'bg-white text-vivo-blue shadow-sm font-black'
                 : 'text-slate-500 hover:text-slate-800 font-bold'
             }`}
           >
             <Sparkles size={14} className="text-amber-500" />
             Short-Term
             <span className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full animate-bounce">
               HOT
             </span>
           </button>
         </div>

         {/* Product List */}
         <div className="flex flex-col gap-5 max-w-2xl mx-auto">
           {filteredAssets.map(asset => {
             const totalInvestmentsOfThis = investments
               .filter(i => i.symbol === asset.symbol)
               .reduce((acc, inv) => acc + (inv.shares || 1), 0);
             const isMax = totalInvestmentsOfThis >= (asset.maxQuantity || 5);
             const vipLevel = getRequiredVipLevel(asset.symbol);
             const userVip = getVipInfo ? getVipInfo() : { level: 0 };
             const userVipLevel = userVip?.level ?? 0;
             const isLocked = userVipLevel < vipLevel;
             
             return (
               <motion.div 
                 key={asset.symbol}
                 whileHover={{ y: -2 }}
                 className="bg-white rounded-[32px] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.03)] border border-slate-100/90 flex flex-col justify-between overflow-hidden relative"
               >
                 <div className="text-left">
                   {/* Name Header */}
                   <div className="flex justify-between items-start gap-2">
                     <h4 
                       className="text-xl font-bold text-slate-900 tracking-tight leading-tight cursor-pointer hover:text-vivo-blue flex items-center gap-2"
                       onClick={() => {
                         setSelectedAsset(asset);
                         setShowDetails(true);
                       }}
                     >
                       {asset.symbol === 'V500V' && (
                         <span className="text-vivo-blue shrink-0">
                           <VivoLogo size={18} />
                         </span>
                       )}
                       <span>{asset.name}</span>
                     </h4>
                     <span className={`text-[10px] font-black px-2.5 py-1 rounded-[6px] uppercase shrink-0 flex items-center gap-1 border ${
                       isLocked 
                         ? 'bg-slate-50 text-slate-400 border-slate-200 shadow-sm' 
                         : 'bg-amber-50 text-[#F59E0B] border-amber-200 shadow-sm'
                     }`}>
                       {isLocked ? <Lock size={10} className="text-slate-400" /> : <Sparkles size={10} />} 
                       VIP-{vipLevel}
                     </span>
                   </div>
 
                   {/* Tier Tag/Badge */}
                   <div className="flex flex-wrap items-center gap-2 mt-1.5 mb-4">
                     <span className="inline-block bg-[#E0F2FE] text-[#0369A1] text-[10px] font-black uppercase px-3 py-1 rounded-[6px] tracking-wider">
                       {asset.type} tier
                     </span>
                     {asset.symbol === 'V500V' ? (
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
                     <div 
                       onClick={() => {
                         setSelectedAsset(asset);
                         setShowDetails(true);
                       }}
                       className="w-24 h-28 flex items-center justify-center bg-slate-50/50 rounded-2xl p-1.5 shrink-0 border border-slate-100/50 cursor-pointer hover:bg-slate-100/50 transition-colors"
                     >
                       <img 
                         src={asset.imageUrl || 'https://via.placeholder.com/150'} 
                         alt={asset.name} 
                         className="max-h-full max-w-full object-contain filter drop-shadow-sm transition-transform duration-300 hover:scale-105"
                         referrerPolicy="no-referrer"
                       />
                     </div>
 
                     {/* Right column details */}
                     <div className="flex-1 grid grid-cols-2 gap-x-2 gap-y-3 min-w-0">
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
                           {asset.validityDays} {asset.validityDays === 1 ? 'Day' : 'Days'}
                         </span>
                       </div>
                       <div>
                         <span className="text-[#94A3B8] font-bold text-[10px] tracking-wider uppercase block leading-none mb-1">
                           TOTAL INCOME
                         </span>
                         <span className="text-emerald-600 font-black text-sm sm:text-base leading-tight block">
                           ₹{(asset.dailyIncome || 0) * (asset.validityDays || 0)}
                         </span>
                       </div>
                       <div className="col-span-2 mt-1 border-t border-dashed border-slate-100/80 pt-2 flex justify-between items-center">
                         <span className="text-[#94A3B8] font-bold text-[10px] tracking-wider uppercase block leading-none">
                           TOTAL PROFIT
                         </span>
                         <span className="text-blue-600 font-black text-sm sm:text-base leading-none block">
                           ₹{((asset.dailyIncome || 0) * (asset.validityDays || 0)) - asset.price}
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
                       if (asset.symbol === 'V500V') return;
                       if (isLocked) {
                         setSelectedAsset(asset);
                         setRequiredVipLevelState(vipLevel);
                         setShowVipAlert(true);
                         return;
                       }
                       setSelectedAsset(asset);
                       setBuyAmount('1');
                       setShowConfirm(true);
                     }}
                     disabled={asset.symbol === 'V500V'}
                     className={`px-8 py-3.5 rounded-full font-black text-xs uppercase tracking-widest transition-all shadow-md flex items-center gap-2 ${
                       asset.symbol === 'V500V'
                         ? 'bg-rose-100/60 text-rose-500 border border-rose-200 cursor-not-allowed shadow-none'
                         : isMax 
                           ? 'bg-slate-100 text-[#94A3B8] cursor-not-allowed shadow-none' 
                           : isLocked
                             ? 'bg-slate-100 text-slate-400 hover:bg-slate-200/80 cursor-pointer shadow-none border border-slate-250'
                             : 'bg-[#1070F7] text-white hover:bg-blue-600 active:scale-95 cursor-pointer hover:shadow-blue-500/20 shadow-lg'
                     }`}
                   >
                     {asset.symbol !== 'V500V' && (isLocked ? <Lock size={14} /> : <ShoppingCart size={15} />)}
                     <span>{asset.symbol === 'V500V' ? 'Sold Out' : isMax ? 'Limit' : isLocked ? 'Locked' : 'Buy Now'}</span>
                   </button>
                 </div>
               </motion.div>
             );
           })}
         </div>
      </div>

      {/* Product Details Modal */}
      <AnimatePresence>
        {showDetails && selectedAsset && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md overflow-y-auto">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white rounded-[40px] w-full max-w-xl shadow-2xl relative overflow-hidden my-8"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="bg-vivo-blue p-8 pb-12 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-10">
                  <TrendingUp size={120} className="text-white" />
                </div>
                <div className="relative z-10 flex justify-between items-start">
                  <div className="space-y-1">
                    <h3 className="text-2xl font-black text-white italic tracking-tight flex items-center gap-2">
                      {selectedAsset.symbol === 'V500V' && (
                        <span className="text-white shrink-0">
                          <VivoLogo size={20} />
                        </span>
                      )}
                      <span>{selectedAsset.name}</span>
                    </h3>
                    <p className="text-blue-100 text-[10px] font-black uppercase tracking-[0.3em]">Growth Opportunity</p>
                  </div>
                  <button 
                    onClick={() => setShowDetails(false)}
                    className="p-2 bg-white/20 hover:bg-white/30 rounded-full text-white transition-colors"
                  >
                    <ChevronLeft size={24} />
                  </button>
                </div>
              </div>

              {/* Modal Content */}
              <div className="-mt-6 bg-white rounded-t-[40px] px-8 pt-8 pb-10 space-y-8 relative z-10">
                <div className="flex flex-col md:flex-row gap-8 items-center">
                  <div className="w-48 h-48 bg-slate-50 rounded-[40px] p-6 flex items-center justify-center border border-slate-100 shadow-inner">
                    <img 
                      src={selectedAsset.imageUrl || 'https://via.placeholder.com/150'} 
                      alt={selectedAsset.name} 
                      className="max-w-full max-h-full object-contain"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="flex-1 space-y-4 w-full">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-emerald-50 p-4 rounded-[24px] border border-emerald-100">
                        <p className="text-[9px] font-black text-emerald-600 uppercase tracking-widest mb-1">Daily Return</p>
                        <p className="text-xl font-black text-emerald-700 italic">₹{selectedAsset.dailyIncome}</p>
                      </div>
                      <div className="bg-blue-50 p-4 rounded-[24px] border border-blue-100">
                        <p className="text-[9px] font-black text-blue-600 uppercase tracking-widest mb-1">Price</p>
                        <p className="text-xl font-black text-blue-700 italic">₹{selectedAsset.price}</p>
                      </div>
                      <div className="bg-amber-50 p-4 rounded-[24px] border border-amber-100">
                        <p className="text-[9px] font-black text-amber-600 uppercase tracking-widest mb-1">Validity</p>
                        <p className="text-lg font-black text-amber-700 italic">{selectedAsset.validityDays} {selectedAsset.validityDays === 1 ? 'Day' : 'Days'}</p>
                      </div>
                      <div className="bg-purple-50 p-4 rounded-[24px] border border-purple-100">
                        <p className="text-[9px] font-black text-purple-600 uppercase tracking-widest mb-1">Max Limit</p>
                        <p className="text-lg font-black text-purple-700 italic">{selectedAsset.maxQuantity} Sets</p>
                      </div>
                      <div className="bg-emerald-50/50 p-4 rounded-[24px] border border-emerald-100/70">
                        <p className="text-[9px] font-black text-emerald-600 uppercase tracking-widest mb-1">Total Income</p>
                        <p className="text-lg font-black text-emerald-700 italic">₹{(selectedAsset.dailyIncome || 0) * (selectedAsset.validityDays || 0)}</p>
                      </div>
                      <div className="bg-blue-50/50 p-4 rounded-[24px] border border-blue-100/70">
                        <p className="text-[9px] font-black text-blue-600 uppercase tracking-widest mb-1">Total Profit</p>
                        <p className="text-lg font-black text-blue-700 italic">₹{((selectedAsset.dailyIncome || 0) * (selectedAsset.validityDays || 0)) - selectedAsset.price}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Growth Chart */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-black text-slate-900 uppercase italic tracking-tight flex items-center gap-2">
                       <TrendingUp size={16} className="text-emerald-500" />
                       Performance Projection
                    </h4>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Last 7 Days (Est)</span>
                  </div>
                  <div className="h-48 w-full bg-slate-50 rounded-[32px] p-4 border border-slate-100">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={generateHistory(selectedAsset.price)}>
                        <defs>
                          <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#1e3a8a" stopOpacity={0.1}/>
                            <stop offset="95%" stopColor="#1e3a8a" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <XAxis 
                          dataKey="date" 
                          axisLine={false} 
                          tickLine={false} 
                          tick={{ fontSize: 9, fontWeight: 700, fill: '#94a3b8' }}
                        />
                        <YAxis hide domain={['auto', 'auto']} />
                        <Tooltip 
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              return (
                                <div className="bg-white p-3 rounded-2xl shadow-xl border border-slate-50">
                                  <p className="text-[10px] font-black text-slate-900">₹{payload[0].value?.toLocaleString()}</p>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Area 
                          type="monotone" 
                          dataKey="price" 
                          stroke="#1e3a8a" 
                          strokeWidth={3}
                          fillOpacity={1} 
                          fill="url(#colorPrice)" 
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="space-y-4">
                   <h4 className="text-sm font-black text-slate-900 uppercase italic tracking-tight">Investment Summary</h4>
                   <p className="text-xs text-slate-500 leading-relaxed font-medium">
                     The <span className="font-bold text-slate-900">{selectedAsset.name}</span> growth plan is designed for investors looking for steady <span className="text-emerald-600 font-bold">daily returns of ₹{selectedAsset.dailyIncome}</span>. 
                     Over a <span className="text-blue-600 font-bold">{selectedAsset.validityDays}-day cycle</span>, this investment provides a total expected wealth generation of <span className="text-emerald-600 font-bold">₹{(selectedAsset.dailyIncome * (selectedAsset.validityDays || 0)).toLocaleString('en-IN')}</span>. 
                     This plan is backed by Vivo's diversified asset portfolio ensuring high reliability and consistent yield across all market conditions.
                   </p>
                </div>

                <div className="pt-4 flex gap-4">
                   <button 
                    onClick={() => setShowDetails(false)}
                    className="flex-1 py-4 bg-slate-100 text-slate-500 rounded-[24px] font-black uppercase text-[10px] tracking-widest hover:bg-slate-200 transition-colors"
                  >
                    Close
                  </button>
                  <button 
                    onClick={() => {
                      if (selectedAsset.symbol === 'V500V') return;
                      const vipReq = getRequiredVipLevel(selectedAsset.symbol);
                      const userVip = getVipInfo ? getVipInfo() : { level: 0 };
                      const userVipLevel = userVip?.level ?? 0;
                      if (userVipLevel < vipReq) {
                        setRequiredVipLevelState(vipReq);
                        setShowVipAlert(true);
                        setShowDetails(false);
                        return;
                      }
                      setShowDetails(false);
                      setBuyAmount('1');
                      setShowConfirm(true);
                    }}
                    disabled={selectedAsset.symbol === 'V500V'}
                    className={`flex-1 py-4 rounded-[24px] font-black uppercase text-[10px] tracking-widest transition-all ${
                      selectedAsset.symbol === 'V500V'
                        ? 'bg-rose-100/60 text-rose-500 border border-rose-200 cursor-not-allowed'
                        : 'bg-vivo-blue text-white shadow-lg shadow-blue-500/20 hover:scale-[1.02] active:scale-95'
                    }`}
                  >
                    {selectedAsset.symbol === 'V500V' ? 'Sold Out' : 'Invest Now'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Confirmation Modal */}
      <AnimatePresence>
        {showConfirm && selectedAsset && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-[40px] p-8 w-full max-w-sm shadow-2xl space-y-6"
            >
              <div className="text-center space-y-2">
                <h3 className="text-xl font-black text-slate-900 uppercase italic">Confirm Purchase</h3>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Plan: {selectedAsset.name}</p>
              </div>

              <div className="bg-slate-50 p-6 rounded-[32px] space-y-4">
                <div className="flex justify-between text-sm">
                  <span className="font-bold text-slate-400">PRICE</span>
                  <span className="font-black text-slate-900">₹{selectedAsset.price}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="font-bold text-slate-400">DAILY YIELD</span>
                  <span className="font-black text-emerald-500">₹{selectedAsset.dailyIncome}</span>
                </div>
              </div>

              <div className="flex gap-4">
                <button 
                  onClick={() => setShowConfirm(false)}
                  className="flex-1 py-4 bg-slate-100 text-slate-500 rounded-[24px] font-black uppercase text-[10px] tracking-widest"
                >
                  Cancel
                </button>
                <button 
                  onClick={() => {
                    const res = invest(selectedAsset.symbol, selectedAsset.price, selectedAsset.price);
                    if (res.success) {
                      setShowConfirm(false);
                      setShowSuccess(true);
                      setTimeout(() => setShowSuccess(false), 2000);
                    } else if (res.error === 'INSUFFICIENT_BALANCE') {
                      navigate('/deposit');
                    } else if (res.error) {
                      alert(res.error);
                    }
                  }}
                  className="flex-1 py-4 bg-vivo-blue text-white rounded-[24px] font-black uppercase text-[10px] tracking-widest shadow-lg shadow-blue-500/20"
                >
                  Confirm
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Success Notification */}
      <AnimatePresence>
        {showSuccess && (
          <motion.div 
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 50, opacity: 0 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 bg-emerald-500 text-white px-8 py-4 rounded-full font-black uppercase text-[10px] tracking-widest shadow-lg flex items-center gap-3"
          >
            <ShieldCheck size={20} /> Purchase Successful!
          </motion.div>
        )}
      </AnimatePresence>

      
      {/* Certificate Modal */}
      <AnimatePresence>
        {showCertificate && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowCertificate(false)}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white rounded-[40px] w-full max-w-xl overflow-hidden relative shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div ref={certificateRef} className="p-4 sm:p-10 border-8 border-amber-100 m-2 sm:m-4 rounded-[32px] relative bg-white">
                {/* Certificate Content */}
                <div className="absolute top-0 right-0 p-8 opacity-10">
                  <ShieldCheck size={120} className="text-amber-600" />
                </div>
                
                <div className="text-center space-y-4 sm:space-y-6 relative z-10">
                  <div className="flex justify-center mb-4 text-[#1070F7]">
                    <VivoLogo size={32} />
                  </div>
                  
                  <h2 className="text-[8px] sm:text-[10px] font-black uppercase tracking-[0.4em] text-amber-600">Digital Asset Possession</h2>
                  <h3 className="text-2xl sm:text-4xl font-serif font-bold tracking-tighter text-[#141414]">Certificate of Investment</h3>
                  
                  <div className="py-4 sm:py-8 space-y-2 sm:space-y-4">
                    <p className="text-[10px] sm:text-xs text-gray-500 font-medium italic">This is to certify that</p>
                    <p className="text-xl sm:text-2xl font-bold tracking-tight text-[#141414] border-b-2 border-gray-100 pb-2 inline-block px-4 sm:px-8">{currentUser?.phone || 'Valued User'}</p>
                    <p className="text-[10px] sm:text-xs text-gray-500 font-medium leading-relaxed max-w-[320px] mx-auto">
                      Holds a verified share in the Strategic Growth Portfolio consisting of 
                      <span className="font-bold text-[#141414]"> {investments.length} Active Market Asset(s)</span>.
                    </p>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 sm:gap-8 text-left py-4 sm:py-6 border-y border-gray-100">
                    <div>
                      <p className="text-[7px] sm:text-[8px] uppercase font-black opacity-30 tracking-widest mb-1">Portfolio Evaluation</p>
                      <p className="text-lg sm:text-xl font-bold">₹{currentPortfolioValue.toLocaleString('en-IN')}</p>
                    </div>
                    <div>
                      <p className="text-[7px] sm:text-[8px] uppercase font-black opacity-30 tracking-widest mb-1">Issuance Date</p>
                      <p className="text-lg sm:text-xl font-bold">{new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                    </div>
                  </div>
                  
                  <div className="flex justify-between items-end pt-4 sm:pt-6">
                    <div className="space-y-1 text-left">
                      <p className="text-[8px] sm:text-[9px] font-bold text-[#141414]">Authorized by Vivo India</p>
                      <p className="text-[7px] sm:text-[8px] opacity-40 font-medium whitespace-nowrap">Digital Signature: VIVO-{Math.random().toString(36).substr(2, 9).toUpperCase()}</p>
                    </div>
                    <ShieldCheck className="text-emerald-500" size={32} />
                  </div>
                </div>
              </div>
              
              <div className="p-4 sm:p-6 bg-gray-50 flex gap-4">
                <button 
                  onClick={handleDownloadImage}
                  disabled={downloading}
                  className="flex-1 py-4 bg-[#141414] text-white rounded-2xl text-[10px] sm:text-xs font-black uppercase tracking-widest shadow-xl shadow-black/10 flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Download size={14} />
                  {downloading ? 'Generating Image...' : 'Download Certificate'}
                </button>
                <button 
                  onClick={() => setShowCertificate(false)}
                  className="px-6 sm:px-8 py-4 bg-gray-200 text-gray-600 rounded-2xl text-[10px] sm:text-xs font-black uppercase tracking-widest disabled:opacity-50"
                  disabled={downloading}
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* VIP Locked Alert Modal */}
      <AnimatePresence>
        {showVipAlert && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-[40px] p-8 w-full max-w-sm shadow-2xl relative overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Decorative top accent */}
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500" />
              
              <div className="text-center space-y-4 my-2">
                <div className="mx-auto w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center text-[#F59E0B] border border-amber-200 shadow-sm">
                  <Lock size={26} />
                </div>
                
                <h3 className="text-xl font-black text-slate-900 uppercase italic tracking-tight">VIP Level Upgrade Required</h3>
                
                <p className="text-xs text-slate-500 leading-relaxed font-semibold">
                  To purchase the high-yield <span className="font-bold text-slate-800">"{selectedAsset?.name}"</span> plan, you must have an active status of <span className="text-amber-600 font-extrabold">VIP-{requiredVipLevelState}</span> or higher.
                </p>

                <div className="bg-slate-50 p-5 rounded-3xl space-y-3 text-left">
                  <div className="flex justify-between items-center text-[11px] font-bold">
                    <span className="text-slate-400">YOUR LEVEL</span>
                    <span className="text-slate-700 bg-slate-200/60 px-3 py-1 rounded-full">VIP-{(getVipInfo ? getVipInfo() : { level: 0 }).level}</span>
                  </div>
                  <div className="flex justify-between items-center text-[11px] font-bold">
                    <span className="text-slate-400">REQUIRED LEVEL</span>
                    <span className="text-amber-600 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">VIP-{requiredVipLevelState}</span>
                  </div>
                  <div className="border-t border-slate-200/60 my-2 pt-2 text-[10px] text-slate-400 text-center font-bold uppercase tracking-wide leading-normal">
                    Tip: Invite subordinates or build your team to elevate your VIP credentials!
                  </div>
                </div>
              </div>

              <div className="flex gap-4 pt-2">
                <button 
                  onClick={() => setShowVipAlert(false)}
                  className="flex-1 py-4 bg-slate-100 text-slate-500 rounded-[24px] font-black uppercase text-[10px] tracking-widest hover:bg-slate-200 transition-colors"
                >
                  Close
                </button>
                <button 
                  onClick={() => {
                    setShowVipAlert(false);
                    navigate('/vip');
                  }}
                  className="flex-1 py-4 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-[24px] font-black uppercase text-[10px] tracking-widest shadow-lg shadow-orange-500/20 active:scale-95 transition-all flex items-center justify-center gap-1.5"
                >
                  <Sparkles size={12} /> Team & VIP
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
