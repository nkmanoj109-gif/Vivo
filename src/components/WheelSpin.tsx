import React from 'react';
import { motion, useAnimation } from 'motion/react';
import { Sparkles, Trophy, Gift, ArrowLeft } from 'lucide-react';
import { useApp } from '../lib/store';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from '../lib/translations';

const PRIZES = [
  { val: 5, color: 'bg-[#15803D]' }, // Green
  { val: 10, color: 'bg-[#1D4ED8]' }, // Blue
  { val: 50, color: 'bg-[#E11D48]' }, // Red
  { val: 10, color: 'bg-[#EA580C]' }, // Orange
  { val: 5, color: 'bg-[#7C3AED]' }, // Purple
  { val: 200, color: 'bg-[#15803D]' }, // Green
  { val: 5, color: 'bg-[#1D4ED8]' }, // Blue
  { val: 10, color: 'bg-[#E11D48]' }, // Red
  { val: 50, color: 'bg-[#EA580C]' }, // Orange
  { val: 1000, color: 'bg-[#7C3AED]' }, // Purple
  { val: 5, color: 'bg-[#15803D]' }, // Green
  { val: 10, color: 'bg-[#1D4ED8]' }, // Blue
  { val: 50, color: 'bg-[#E11D48]' }, // Red
  { val: 200, color: 'bg-[#EA580C]' }, // Orange
  { val: 5, color: 'bg-[#7C3AED]' }, // Purple
  { val: 10, color: 'bg-[#15803D]' }, // Green
  { val: 50, color: 'bg-[#1D4ED8]' }, // Blue
  { val: 5, color: 'bg-[#E11D48]' }, // Red
];

export function WheelSpin() {
  const { currentUser, spinWheel, buySpins, language } = useApp();
  const t = useTranslation(language);
  const controls = useAnimation();
  const [spinning, setSpinning] = React.useState(false);
  const [result, setResult] = React.useState<number | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const navigate = useNavigate();

  const [spinSuccess, setSpinSuccess] = React.useState<{count: number} | null>(null);

  const handleBuySpins = (opt: {count: number, price: number}) => {
    if (window.confirm(`Confirm to buy ${opt.count} spin?`)) {
      const res = buySpins(opt.count);
      if (!res.success) {
        setError(res.error || 'Failed to buy spins');
      } else {
        setError(null);
        setSpinSuccess({ count: opt.count });
        setTimeout(() => setSpinSuccess(null), 5000);
      }
    }
  };

  const handleSpin = async () => {
    if (spinning) return;
    setError(null);
    setResult(null);
    setSpinSuccess(null);

    const res = spinWheel();
    if (!res.success) {
      setError(res.error || 'Failed to spin');
      return;
    }

    setSpinning(true);
    
    // Find a random matching slot index for the prize value
    const matchingIndices = PRIZES.map((p, i) => p.val === res.prize ? i : -1).filter(i => i !== -1);
    const prizeIndex = matchingIndices[Math.floor(Math.random() * matchingIndices.length)];
    
    // Calculate rotation
    // 360 / 18 = 20 degrees per segment
    const fullSpins = 6 + Math.floor(Math.random() * 4);
    const segmentAngle = 20;
    const targetAngle = 360 - (prizeIndex * segmentAngle) - (segmentAngle / 2);
    const rotation = (fullSpins * 360) + targetAngle;

    await controls.start({
      rotate: rotation,
      transition: { duration: 5, ease: [0.12, 0, 0.1, 1] }
    });

    setResult(res.prize || null);
    setSpinning(false);
  };

  return (
    <div className="min-h-screen bg-vivo-light text-slate-900 p-6 lg:p-12 font-sans overflow-x-hidden relative">
      {/* Background decorations */}
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-vivo-blue/5 rounded-full blur-[120px] -mr-40 -mt-40 pointer-events-none"></div>
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-vivo-blue/5 rounded-full blur-[100px] -ml-20 -mb-20 pointer-events-none"></div>
      
      <div className="max-w-2xl mx-auto space-y-12 relative z-10">
        <button 
          onClick={() => navigate('/')}
          className="flex items-center gap-3 text-[10px] font-black uppercase tracking-[0.4em] text-slate-300 hover:text-vivo-blue transition-all group"
        >
          <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" /> {t('backToDashboard')}
        </button>

        <div className="text-center space-y-6">
          <motion.div 
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="inline-block p-6 bg-vivo-gradient text-white rounded-[28px] mb-2 shadow-lg shadow-blue-500/20"
          >
            <Sparkles size={40} />
          </motion.div>
          <h1 className="text-5xl font-serif italic font-black tracking-tighter uppercase leading-none text-slate-900">
            {t('luckySpin')}
          </h1>
          <p className="text-[10px] font-black text-vivo-blue uppercase tracking-[0.8em] italic">
            Institutional Rewards • {t('realCashPrizes')} • {t('winInstantly')}
          </p>
        </div>

        {/* Wheel Container */}
        <div className="relative flex justify-center py-12">
          {/* Static Pointer - Styled like the image stand pointer */}
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50">
            <div className="relative">
              <div className="w-12 h-12 bg-white rounded-full border-4 border-vivo-blue flex items-center justify-center shadow-lg">
                 <div className="w-2 h-8 bg-vivo-gradient rounded-full mt-6 shadow-sm shadow-blue-500/50" />
              </div>
            </div>
          </div>

          <div className="relative group">
            {/* Outer Rim with Pegs */}
            <div className="absolute inset-[-28px] border-[28px] border-slate-50 rounded-full shadow-lg shadow-slate-200/50 z-0" />
            
            <motion.div 
              animate={controls}
              onClick={handleSpin}
              className={`w-[340px] h-[340px] sm:w-[500px] sm:h-[500px] rounded-full border-[8px] border-blue-100 relative overflow-hidden shadow-2xl bg-white z-10 ${!spinning && (currentUser?.spinCount || 0) > 0 ? 'cursor-pointer hover:scale-[1.01] transition-transform' : ''}`}
              style={{ rotate: 0 }}
            >
              {PRIZES.map((prize, i) => (
                <React.Fragment key={i}>
                  {/* Wedge */}
                  <div 
                    className={`absolute top-0 left-1/2 w-1/2 h-full origin-left ${i % 2 === 0 ? 'bg-slate-50' : 'bg-white'} border-l border-slate-100`}
                    style={{ 
                      transform: `rotate(${i * 20}deg) skewY(-70deg)`
                    }}
                  />
                  
                  {/* LED Lights on Dividers */}
                  <div 
                    className="absolute left-1/2 top-1/2 w-[110%] h-[1px] origin-left z-20 flex justify-end px-6 gap-2 pointer-events-none"
                    style={{ transform: `rotate(${i * 20}deg) translateX(-5%)` }}
                  >
                     {[1,2,3,4,5,6,7,8].map(dot => (
                       <div key={dot} className="w-[4px] h-[4px] bg-vivo-blue/20 rounded-full shadow-sm opacity-100" />
                     ))}
                  </div>

                  {/* Label - Center of wedge */}
                  <div 
                    className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-vivo-blue font-serif italic font-black text-[12px] sm:text-[32px] z-30 pointer-events-none tracking-tighter"
                    style={{ 
                      transform: `rotate(${i * 20 + 10}deg) translateY(var(--prize-offset)) rotate(90deg)`,
                      textShadow: '0px 2px 4px rgba(59,130,246,0.1)',
                    } as React.CSSProperties}
                  >
                    ₹{prize.val}
                  </div>
                </React.Fragment>
              ))}

              {/* Outer Rim Pegs */}
              {Array.from({ length: 36 }).map((_, i) => (
                <div 
                  key={i}
                  className="absolute left-1/2 top-0 -translate-x-1/2 w-2 h-4 bg-vivo-gradient rounded-full border border-white/20 z-40 shadow-sm"
                  style={{ transform: `rotate(${i * 10}deg) translateY(6px)` }}
                />
              ))}

              {/* Center Circle Hub */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 bg-white rounded-full border-4 border-slate-50 z-40 flex items-center justify-center shadow-lg">
                 <div className="w-14 h-14 bg-slate-50 rounded-full border-2 border-blue-50 flex items-center justify-center">
                    <div className="w-6 h-6 bg-vivo-gradient rounded-full animate-pulse shadow-lg shadow-blue-500/50" />
                 </div>
              </div>
            </motion.div>

            {/* Stand Base Design */}
            <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 w-40 h-16 bg-slate-50 z-0 rounded-t-[32px] shadow-sm border-x border-t border-slate-100" />
          </div>
        </div>

        <div className="bg-white p-16 rounded-[64px] border border-slate-100 text-center space-y-12 shadow-xl relative z-20">
          <div className="flex flex-col items-center">
            <p className="text-[10px] font-black uppercase text-slate-300 tracking-[0.6em] mb-6 italic">Personnel Allocation Available</p>
            <div className="text-8xl font-serif font-black italic text-vivo-blue flex items-center gap-6 drop-shadow-sm transition-all hover:scale-110">
              <Gift size={64} className="text-vivo-blue opacity-10" />
              {currentUser?.spinCount || 0}
            </div>
          </div>

          {!result ? (
            <button
              onClick={handleSpin}
              disabled={spinning || (currentUser?.spinCount || 0) <= 0}
              className={`w-full py-10 rounded-[40px] text-xs font-black uppercase tracking-[0.5em] transition-all shadow-lg active:scale-95 ${
                spinning || (currentUser?.spinCount || 0) <= 0
                  ? 'bg-slate-50 text-slate-300 cursor-not-allowed shadow-none border border-slate-100'
                  : 'bg-vivo-gradient text-white hover:scale-[1.02] shadow-blue-500/20'
              }`}
            >
              {spinning ? 'Synchronizing RNG...' : (currentUser?.spinCount || 0) > 0 ? 'Initialize High-Stakes Spin' : 'Insufficient Authorization'}
            </button>
          ) : (
            <motion.div 
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="space-y-8"
            >
              <div className="bg-vivo-gradient p-10 rounded-[40px] shadow-lg shadow-blue-500/20 animate-pulse">
                <Trophy size={64} className="mx-auto text-white mb-6" />
                <h3 className="text-3xl font-serif italic font-black text-white uppercase tracking-tighter">Liquidated ₹{result}!</h3>
                <p className="text-[9px] font-black text-white/60 uppercase tracking-[0.3em] mt-3">Credited to Primary Reserve</p>
              </div>
              <button 
                onClick={() => setResult(null)}
                className={`w-full py-8 bg-white text-vivo-blue rounded-[32px] text-xs font-black uppercase tracking-[0.4em] transition-all border border-slate-100 hover:bg-slate-50 shadow-sm`}
              >
                Sequester Next Prize
              </button>
            </motion.div>
          )}

          {spinSuccess && (
            <div className="p-6 bg-blue-50 border border-blue-100 rounded-[32px] animate-bounce">
              <p className="text-[10px] font-black text-vivo-blue uppercase tracking-[0.2em] leading-loose italic">
                Strategic Success: {spinSuccess.count} Allocation Units successfully deployed to your profile.
              </p>
            </div>
          )}

          {error && (
            <div className="p-6 bg-rose-50 border border-rose-100 rounded-[32px]">
              <p className="text-[9px] font-black uppercase text-rose-500 tracking-[0.4em] mb-2 italic">Protocol Violation</p>
              <p className="text-[10px] font-black text-rose-400 uppercase tracking-widest leading-loose">{error}</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6">
            <div className="bg-slate-50 p-8 rounded-[32px] border border-slate-100 text-left group hover:border-blue-200 transition-all shadow-sm">
              <div className="flex items-center gap-3 text-vivo-blue mb-4">
                <Gift size={20} className="group-hover:scale-110 transition-transform" />
                <p className="text-[10px] font-black uppercase tracking-[0.4em]">Primary Acquisition</p>
              </div>
              <p className="text-[10px] font-black text-slate-400 leading-loose uppercase tracking-widest italic leading-relaxed">
                Liquidate any device plan to secure <span className="text-vivo-blue">+1 ELITE SPIN</span> instantly.
              </p>
            </div>
            <div className="bg-slate-50 p-8 rounded-[32px] border border-slate-100 text-left group hover:border-blue-200 transition-all shadow-sm">
              <div className="flex items-center gap-3 text-vivo-blue mb-4">
                <Gift size={20} className="group-hover:scale-110 transition-transform" />
                <p className="text-[10px] font-black uppercase tracking-[0.4em]">Network Synergy</p>
              </div>
              <p className="text-[10px] font-black text-slate-400 leading-loose uppercase tracking-widest italic leading-relaxed">
                Expand your domain. Referral plan activations yield <span className="text-vivo-blue">+1 ELITE SPIN</span>.
              </p>
            </div>
          </div>

          {/* New Buy Spins Option */}
          <div className="space-y-8 pt-8 border-t border-slate-100">
            <div className="flex items-center justify-between px-4">
              <p className="text-[9px] font-black uppercase text-slate-300 tracking-[0.5em] italic">Institutional Credit Liquidation</p>
              <p className="text-[7px] font-black text-white uppercase bg-vivo-gradient px-3 py-1.5 rounded-full italic tracking-[0.2em] shadow-lg shadow-blue-500/20">Limited Tier</p>
            </div>
            <div className="grid grid-cols-3 gap-8">
              {[
                { count: 1, price: 30 },
                { count: 5, price: 140 },
                { count: 10, price: 250 }
              ].map((opt) => (
                <button
                  key={opt.count}
                  onClick={() => handleBuySpins(opt)}
                  id={`buy-spin-${opt.count}`}
                  className="bg-white border border-slate-100 hover:border-blue-200 p-8 rounded-[48px] px-auto shadow-sm group active:scale-95 text-center relative overflow-hidden transition-all"
                >
                  <p className="text-4xl font-serif font-black text-slate-900 leading-none mb-3 group-hover:text-vivo-blue transition-colors">{opt.count}</p>
                  <p className="text-[8px] font-black uppercase tracking-[0.4em] text-slate-300 group-hover:text-vivo-blue/60 mb-6">Units</p>
                  <div className="py-2.5 bg-slate-50 border border-slate-100 rounded-2xl text-vivo-blue text-[9px] font-black uppercase tracking-[0.3em] group-hover:bg-vivo-gradient group-hover:text-white transition-all">
                    ₹{opt.price}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Winning History Section */}
        <div className="space-y-8">
          <div className="flex items-center justify-between px-6">
            <h2 className="text-2xl font-serif italic font-black uppercase tracking-tighter text-slate-900">Reward Audit Log</h2>
            <div className="px-4 py-2 bg-vivo-gradient text-white rounded-full text-[8px] font-black uppercase tracking-[0.3em] shadow-lg shadow-blue-500/20">
              Last 10 Yields
            </div>
          </div>
          
          <div className="space-y-4">
            {currentUser?.transactions?.filter(t => t.type === 'WHEEL_SPIN').length === 0 ? (
              <div className="bg-white border border-slate-100 p-16 rounded-[48px] text-center shadow-sm">
                 <Trophy size={48} className="mx-auto text-slate-100 mb-6" />
                 <p className="text-[10px] font-black text-slate-200 uppercase tracking-[0.6em] italic">{t('noWinningsYet')}</p>
              </div>
            ) : (
              currentUser?.transactions
                ?.filter(t => t.type === 'WHEEL_SPIN')
                .slice(0, 10)
                .map((win, idx) => (
                  <motion.div 
                    initial={{ x: -20, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ delay: idx * 0.05 }}
                    key={win.id}
                    className="bg-white p-8 rounded-[36px] border border-slate-100 flex items-center justify-between group hover:border-blue-200 transition-all shadow-sm"
                  >
                    <div className="flex items-center gap-6">
                      <div className="p-4 bg-blue-50 text-vivo-blue rounded-2xl group-hover:bg-vivo-gradient group-hover:text-white transition-all shadow-sm">
                        <Sparkles size={24} />
                      </div>
                      <div>
                        <p className="text-xs font-black text-slate-900 uppercase tracking-widest">{t('luckySpinWin')}</p>
                        <p className="text-[9px] font-black text-slate-300 uppercase tracking-[0.4em] italic mt-2">
                          {new Date(win.date).toLocaleDateString()} • {new Date(win.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-serif italic font-black text-vivo-blue">+₹{win.amount}</p>
                      <p className="text-[8px] font-black uppercase text-vivo-blue/40 tracking-[0.2em] italic">Authorized</p>
                    </div>
                  </motion.div>
                ))
            )}
          </div>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        :root {
          --prize-offset: -110px;
        }
        @media (min-width: 640px) {
          :root {
            --prize-offset: -180px;
          }
        }
      `}} />
    </div>

  );
}
