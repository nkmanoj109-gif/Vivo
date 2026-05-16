import React, { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import * as htmlToImage from 'html-to-image';
import { TrendingUp, TrendingDown, Clock, ShieldCheck, History, ArrowUpRight, ChevronLeft, Download, Sparkles, Package } from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from 'recharts';
import { useApp } from '../lib/store';
import { Asset } from '../types';
import { useTranslation } from '../lib/translations';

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
  const { balance, invest, investments, marketAssets, currentUser, language } = useApp();
  const navigate = useNavigate();
  const t = useTranslation(language);
  const [selectedAsset, setSelectedAsset] = React.useState<Asset | null>(null);
  const [showDetails, setShowDetails] = React.useState(false);
  const [buyAmount, setBuyAmount] = React.useState('');
  const [showConfirm, setShowConfirm] = React.useState(false);
  const [showSuccess, setShowSuccess] = React.useState(false);
  const [showCertificate, setShowCertificate] = React.useState(false);
  const [activeFilter, setActiveFilter] = React.useState('Low price plan');
  const [downloading, setDownloading] = useState(false);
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

  const filteredAssets = activeFilter === 'Low price plan' 
    ? marketAssets.filter(a => a.type === 'Low')
    : activeFilter === 'medium price plan'
    ? marketAssets.filter(a => a.type === 'Medium')
    : marketAssets.filter(a => a.type === 'High');

  const currentPortfolioValue = investments.reduce((acc, inv) => {
    const asset = marketAssets.find(a => a.symbol === inv.symbol);
    return acc + (inv.shares * (asset?.price || inv.averagePrice));
  }, 0);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="pb-20 lg:pb-10"
    >
      {/* Top Header */}
      <div className="bg-vivo-blue text-white py-4 px-6 text-center shadow-md mb-6 sticky top-0 z-40">
        <h1 className="text-xl font-bold tracking-tight">Products</h1>
      </div>

      <div className="max-w-4xl mx-auto px-4 space-y-6">
        {/* Tabs */}
        <div className="bg-white p-1 rounded-[24px] border border-slate-100 shadow-sm flex">
          {['Low price plan', 'medium price plan', 'High price plan'].map(f => (
            <button 
              key={f} 
              onClick={() => setActiveFilter(f)}
              className={`flex-1 py-3 px-2 rounded-[20px] text-[10px] font-black uppercase tracking-tighter transition-all leading-tight ${
                activeFilter === f ? 'bg-vivo-blue text-white shadow-lg' : 'text-slate-400'
              }`}
            >
              <div className="flex flex-col items-center">
                <span>{f.split(' ')[0]} {f.split(' ')[1]}</span>
                <span>{f.split(' ')[2]}</span>
              </div>
            </button>
          ))}
        </div>

        {/* Product List */}
        <div className="space-y-6">
          {filteredAssets.map(asset => (
            <motion.div 
              key={asset.symbol}
              whileHover={{ y: -2 }}
              className="bg-white rounded-[40px] shadow-lg border border-slate-50 overflow-hidden relative"
            >
              {/* Card Header Label */}
              <div className="absolute top-0 left-0">
                <div className="bg-vivo-blue text-white px-10 py-3 rounded-br-[40px] font-bold text-lg italic">
                  {asset.name}
                </div>
              </div>

              <div className="p-8 pt-16 flex justify-between items-start">
                {/* Details Table */}
                <div className="space-y-4 w-1/2">
                  <div className="flex justify-between items-center group">
                    <div className="flex flex-col">
                      <span className="text-sm font-bold text-slate-900">Price</span>
                      {asset.price >= 660 && (
                        <div className="flex items-center gap-1 mt-1">
                          <Sparkles size={10} className="text-amber-500" />
                          <span className="text-[10px] font-black text-amber-600 uppercase tracking-tighter">
                            VIP-{asset.price >= 25000 ? 7 : asset.price >= 18000 ? 6 : asset.price >= 7000 ? 5 : asset.price >= 3800 ? 4 : asset.price >= 2350 ? 3 : asset.price >= 1050 ? 2 : 1}
                          </span>
                        </div>
                      )}
                    </div>
                    <span className="text-lg font-black text-emerald-500">₹{asset.price}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-bold text-slate-900">Daily Income</span>
                    <span className="text-lg font-black text-slate-900">₹{asset.dailyIncome}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-bold text-slate-900">Total Income</span>
                    <span className="text-lg font-black text-slate-900">₹{(asset.dailyIncome * (asset.validityDays || 0)).toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-bold text-slate-900">Cycle Days</span>
                    <span className="text-lg font-black text-slate-900">{asset.validityDays} days</span>
                  </div>
                  <div className="flex justify-between items-center bg-rose-50 px-4 py-2 rounded-2xl border border-rose-100">
                    <span className="text-sm font-bold text-rose-900">Max Quantity</span>
                    <span className="text-lg font-black text-rose-600">{asset.maxQuantity} Sets</span>
                  </div>
                </div>

                {/* Product Image */}
                <motion.div 
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    setSelectedAsset(asset);
                    setShowDetails(true);
                  }}
                  className="w-40 h-40 flex items-center justify-center p-2 cursor-pointer group/img relative"
                >
                  <div className="absolute inset-0 bg-vivo-blue/5 rounded-3xl opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                    <Sparkles className="text-vivo-blue animate-pulse" size={24} />
                  </div>
                  <img 
                    src={asset.imageUrl || 'https://via.placeholder.com/150'} 
                    alt={asset.name} 
                    className="max-w-full max-h-full object-contain transition-transform group-hover/img:scale-110"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute -bottom-2 right-0 bg-white/80 backdrop-blur-sm p-1 rounded-lg border border-slate-100 shadow-sm opacity-0 group-hover/img:opacity-100 transition-opacity">
                    <TrendingUp size={12} className="text-emerald-500" />
                  </div>
                </motion.div>
              </div>

              {/* Buy Button */}
              <div className="px-8 pb-8 flex justify-end">
                <button 
                  onClick={() => {
                    setSelectedAsset(asset);
                    setBuyAmount('1');
                    setShowConfirm(true);
                  }}
                  className="bg-vivo-blue text-white px-12 py-3 rounded-full text-lg font-black shadow-lg shadow-blue-500/20 hover:scale-105 active:scale-95 transition-all"
                >
                  Buy Now
                </button>
              </div>
            </motion.div>
          ))}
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
                    <h3 className="text-2xl font-black text-white italic tracking-tight">{selectedAsset.name}</h3>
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
                        <p className="text-lg font-black text-amber-700 italic">{selectedAsset.validityDays} Days</p>
                      </div>
                      <div className="bg-purple-50 p-4 rounded-[24px] border border-purple-100">
                        <p className="text-[9px] font-black text-purple-600 uppercase tracking-widest mb-1">Max Limit</p>
                        <p className="text-lg font-black text-purple-700 italic">{selectedAsset.maxQuantity} Sets</p>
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
                      setShowDetails(false);
                      setBuyAmount('1');
                      setShowConfirm(true);
                    }}
                    className="flex-1 py-4 bg-vivo-blue text-white rounded-[24px] font-black uppercase text-[10px] tracking-widest shadow-lg shadow-blue-500/20 hover:scale-[1.02] active:scale-95 transition-all"
                  >
                    Invest Now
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
                      navigate('/wallet?tab=deposit');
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
                  <div className="flex justify-center mb-4">
                    <img src="https://upload.wikimedia.org/wikipedia/commons/3/39/Vivo_logo_2019.svg" alt="Vivo" className="h-6 sm:h-8" />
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
    </motion.div>
  );
}
