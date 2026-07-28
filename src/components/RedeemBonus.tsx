
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ChevronLeft, Gift } from 'lucide-react';
import { useApp } from '../lib/store';
import { useTranslation } from '../lib/translations';

export function RedeemBonus() {
  const navigate = useNavigate();
  const { 
    claimPromoCode,
    claimRedeemCode, // Added this
    transactions, 
    language 
  } = useApp();
  const t = useTranslation(language);
  
  const [code, setCode] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [status, setStatus] = React.useState<{ message?: string; error?: string }>({});

  const handleRedeem = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!code.trim()) return;
    
    setLoading(true);
    setStatus({});
    
    // First try Promo Code
    let res = claimPromoCode(code);
    
    // If promo failed, try Redeem Code
    if (!res.success) {
      const redeemRes = claimRedeemCode(code);
      if (redeemRes.success) {
        res = redeemRes;
      }
    }

    if (res.success) {
      if (res.isGift) {
        setStatus({ message: `Congratulations! You received ₹${res.amount} Gift Balance 🎉 (Use for plans)` });
      } else {
        setStatus({ message: `Congratulations! You have claimed ₹${res.amount} rs 🎉` });
      }
      setCode('');
    } else {
      setStatus({ error: res.error });
    }
    setLoading(false);
  };

  // Filter transactions for promo and gift redemptions
  const promoRecords = (transactions || [])
    .filter(t => t.description.toLowerCase().includes('promo') || t.description.toLowerCase().includes('gift'))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .map(t => {
      const description = t.description;
      const promoMatch = description.match(/Promo Redemption: (.*)/);
      const giftMatch = description.match(/Gift Redeem: (.*)/);
      return {
        id: t.id,
        code: (promoMatch ? promoMatch[1] : (giftMatch ? giftMatch[1] : 'CODE')),
        amount: t.amount,
        type: giftMatch ? 'GIFT' : 'CASH',
        time: new Date(t.date).toLocaleString(),
        status: 'Success'
      };
    });

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen bg-[#F6FBFF]"
    >
      {/* Background Gradient Header */}
      <div className="relative pt-12 pb-48 px-4 bg-[#3b8cff] overflow-hidden">
        {/* Navigation */}
        <div className="absolute top-4 left-4 z-20">
          <button onClick={() => navigate(-1)} className="text-white p-2">
            <ChevronLeft size={28} />
          </button>
        </div>
        <div className="absolute top-6 left-0 right-0 z-10 flex justify-center">
          <h1 className="text-white font-bold text-xl uppercase tracking-widest">Redeem bonus</h1>
        </div>

        {/* Decorative elements */}
        <div className="absolute top-[-10%] right-[-10%] w-64 h-64 bg-blue-400/20 rounded-full blur-3xl"></div>
        <div className="absolute bottom-[-20%] left-[-10%] w-64 h-64 bg-white/10 rounded-full blur-3xl"></div>

        {/* The Card - Red Envelope Style */}
        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="relative z-10 max-w-sm mx-auto mt-8 bg-[#ff4d4d] rounded-[40px] overflow-hidden shadow-2xl border-4 border-orange-200/30 flex flex-col items-center"
        >
          {/* Top beige notch shape (Yellow Seal) */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-10 bg-[#fdf2d0] rounded-b-[30px] border-x-4 border-b-4 border-amber-200 shadow-sm flex items-center justify-center">
             <div className="w-16 h-1 bg-amber-200/50 rounded-full"></div>
          </div>
          
          <div className="px-8 pt-16 pb-10 w-full bg-gradient-to-b from-[#ff4d4d] to-[#e63946]">
            <h2 className="text-3xl font-black text-[#fff200] text-center mb-10 leading-tight drop-shadow-md">
              Enter Bonus Code<br />To Receive Cash
            </h2>

            <div className="space-y-6">
              <div className="relative">
                <input 
                  type="text"
                  value={code}
                  onChange={e => setCode(e.target.value.toUpperCase())}
                  placeholder="Enter bonus code"
                  className="w-full h-16 bg-[#fff7e6] rounded-3xl px-6 text-center text-xl font-black text-gray-800 placeholder:text-gray-300 focus:ring-4 focus:ring-[#fff200]/30 transition-all shadow-inner border-2 border-amber-100"
                />
                <Gift className="absolute left-6 top-1/2 -translate-y-1/2 text-amber-300" size={20} />
              </div>

              {status.message && (
                <motion.div 
                  initial={{ scale: 0.9 }}
                  animate={{ scale: 1 }}
                  className="bg-emerald-500/20 border border-emerald-400/50 p-4 rounded-2xl"
                >
                  <p className="text-center text-xs font-black text-[#00ff88] uppercase tracking-wider">{status.message}</p>
                </motion.div>
              )}
              {status.error && (
                <motion.div 
                  initial={{ scale: 0.9 }}
                  animate={{ scale: 1 }}
                  className="bg-black/20 border border-white/20 p-4 rounded-2xl"
                >
                  <p className="text-center text-xs font-black text-[#ffcccc] uppercase tracking-wider">{status.error}</p>
                </motion.div>
              )}

              <button 
                onClick={handleRedeem}
                disabled={loading || !code.trim()}
                className="w-full h-16 bg-gradient-to-r from-[#ffd700] to-[#ffaa00] text-[#8b4513] font-black text-xl rounded-3xl shadow-xl shadow-black/20 active:scale-95 transition-all disabled:opacity-50 disabled:grayscale uppercase tracking-tighter"
              >
                {loading ? 'Opening...' : 'Redeem Now'}
              </button>
            </div>
          </div>
          
          {/* Bottom Decoration (Pocket shape) */}
          <div className="w-full h-12 bg-[#cc3333] flex items-center justify-center relative">
             <div className="absolute top-[-30px] left-0 right-0 h-40 bg-[#ff4d4d] rounded-b-[100%] border-b-4 border-orange-200/20 translate-y-[-10px]"></div>
             <p className="relative z-10 text-[10px] font-black text-[#ffd700]/40 uppercase tracking-[0.5em]">vivo official</p>
          </div>
        </motion.div>
      </div>

      {/* Records Section */}
      <div className="px-6 -mt-16 pb-20 relative z-20">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-2xl font-black text-gray-900 italic tracking-tighter uppercase">Bonus Records</h3>
          <span className="text-[10px] font-black bg-white text-gray-400 px-4 py-1 rounded-full border border-gray-100 shadow-sm uppercase tracking-widest">{promoRecords.length} items</span>
        </div>
        
        <div className="bg-white rounded-[40px] shadow-2xl overflow-hidden border border-gray-100">
          {/* Header */}
          <div className="grid grid-cols-4 bg-gray-50 border-b border-gray-100 py-6 px-4">
            <span className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Code</span>
            <span className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] text-center">Amount</span>
            <span className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] text-center">Date</span>
            <span className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] text-right">State</span>
          </div>

          <div className="divide-y divide-gray-50 max-h-[400px] overflow-y-auto">
            {promoRecords.length > 0 ? (
              promoRecords.map((item) => (
                <div key={item.id} className="grid grid-cols-4 py-6 px-4 items-center hover:bg-gray-50 transition-colors">
                  <span className="text-xs font-black text-gray-800 truncate uppercase tracking-tighter">{item.code}</span>
                  <span className="text-base font-black text-[#e45d19] text-center italic">₹{item.amount.toLocaleString()}</span>
                  <div className="text-center">
                    <p className="text-[10px] font-black text-gray-400 leading-tight uppercase">
                      {new Date(item.time).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                    </p>
                    <p className="text-[8px] font-bold text-gray-300 uppercase tracking-tighter">
                      {new Date(item.time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <div className="flex justify-end">
                    <span className="text-[9px] font-black text-emerald-500 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100 uppercase tracking-widest">Received</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-24 text-center opacity-20">
                <Gift size={48} className="mx-auto mb-4 text-gray-300" />
                <p className="text-sm font-black text-gray-400 uppercase tracking-[0.4em] italic leading-tight">No successful<br />redemptions yet</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
