import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Trophy, Gift, ArrowLeft, Lock, ShoppingCart } from 'lucide-react';
import { useApp } from '../lib/store';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from '../lib/translations';

// Water Bottle Custom SVG
function WaterBottleSvg() {
  return (
    <svg viewBox="0 0 100 200" className="w-8 h-14 object-contain filter drop-shadow-sm transition-transform duration-300 group-hover:scale-105" xmlns="http://www.w3.org/2000/svg">
      {/* Cap */}
      <rect x="36" y="8" width="28" height="15" rx="3" fill="#3B82F6" stroke="#2563EB" strokeWidth="1" />
      <line x1="36" y1="16" x2="64" y2="16" stroke="#1E40AF" strokeWidth="2" />
      
      {/* Neck */}
      <path d="M 40 23 C 40 23, 40 38, 40 38 L 30 52 C 30 52, 28 65, 28 80 L 28 178 C 28 184, 34 190, 40 190 L 60 190 C 66 190, 72 184, 72 178 L 72 80 C 72 65, 70 52, 70 52 L 60 38 C 60 38, 60 23, 60 23 Z" fill="#93C5FD" opacity="0.85" />
      
      {/* Liquid reflections & contours */}
      <path d="M 32 60 Q 50 55 68 60 L 68 175 Q 50 182 32 175 Z" fill="#BFDBFE" opacity="0.6" />
      <path d="M 30 90 L 70 90 L 70 140 L 30 140 Z" fill="#3B82F6" opacity="0.9" />
      
      {/* Label Text */}
      <text x="50" y="115" fill="#FFFFFF" fontSize="11" fontWeight="900" textAnchor="middle" fontStyle="italic" letterSpacing="0.5">
        VIVO
      </text>
      <text x="50" y="128" fill="#93C5FD" fontSize="8" fontWeight="bold" textAnchor="middle">
        WATER
      </text>
      
      {/* Highlight Shine Line */}
      <path d="M 34 65 Q 40 110 34 165" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" opacity="0.75" fill="none" />
    </svg>
  );
}

// Household Water Purifier Custom SVG
function PurifierSvg() {
  return (
    <svg viewBox="0 0 100 120" className="w-11 h-12 object-contain" xmlns="http://www.w3.org/2500/svg">
      {/* Main casing */}
      <rect x="18" y="10" width="64" height="92" rx="12" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="2" />
      
      {/* Top control head panel */}
      <path d="M 18 22 C 18 15, 82 15, 82 22 L 82 40 L 18 40 Z" fill="#3B82F6" />
      
      {/* Digital touch panel screen */}
      <rect x="34" y="48" width="32" height="16" rx="4" fill="#0F172A" stroke="#475569" strokeWidth="1" />
      {/* Display graphic indicator */}
      <circle cx="42" cy="56" r="2.5" fill="#22C55E" className="animate-pulse" />
      {/* Simulated digital temperature digits */}
      <path d="M 50 53 L 53 53 L 53 58 L 50 58 Z" fill="none" stroke="#22D3EE" strokeWidth="1.5" />
      <circle cx="58" cy="53" r="1" fill="#22D3EE" />
      
      {/* Body panel line */}
      <line x1="18" y1="78" x2="82" y2="78" stroke="#E2E8F0" strokeWidth="1.5" />
      
      {/* Dispenser spout */}
      <rect x="46" y="98" width="8" height="12" rx="2" fill="#64748B" />
      <circle cx="50" cy="107" r="1.5" fill="#38BDF8" />
    </svg>
  );
}

// Falling / Floating Gold Coin decor
function FloatingCoin({ className, delay = 0 }: { className: string; delay?: number }) {
  return (
    <motion.div
      initial={{ y: 0, rotate: 0 }}
      animate={{ 
        y: [0, -12, 0],
        rotate: [0, 8, -8, 0]
      }}
      transition={{
        duration: 4.5,
        repeat: Infinity,
        ease: "easeInOut",
        delay
      }}
      className={`absolute w-11 h-11 select-none pointer-events-none drop-shadow-md z-12 ${className}`}
    >
      <svg viewBox="0 0 40 40" className="w-full h-full">
        <circle cx="20" cy="20" r="18" fill="url(#goldGrad)" stroke="#F59E0B" strokeWidth="2.5" />
        <circle cx="20" cy="20" r="13" fill="none" stroke="#FBBF24" strokeWidth="1.5" strokeDasharray="3 2" />
        <text x="20" y="26" fill="#C2410C" fontSize="16" fontWeight="950" textAnchor="middle">₹</text>
        <defs>
          <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FDE047" />
            <stop offset="60%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
        </defs>
      </svg>
    </motion.div>
  );
}

interface Particle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  rotation: number;
  rotationSpeed: number;
  opacity: number;
}

function ConfettiCanvas({ active }: { active: boolean }) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const colors = ['#3B82F6', '#FBBF24', '#EF4444', '#10B981', '#8B5CF6', '#F472B6'];
    const particles: Particle[] = [];

    // Burst particles
    for (let i = 0; i < 150; i++) {
      particles.push({
        id: i,
        x: width / 2,
        y: height / 2 - 50,
        vx: (Math.random() - 0.5) * 14,
        vy: (Math.random() - 0.75) * 14 - 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: Math.random() * 8 + 5,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.2,
        opacity: 1
      });
    }

    const run = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.22; // gravity effect
        p.vx *= 0.98; // atmospheric friction
        p.rotation += p.rotationSpeed;

        if (p.y > height) {
          p.opacity -= 0.05;
          if (p.opacity <= 0) {
            particles.splice(i, 1);
            continue;
          }
        }

        ctx.save();
        ctx.globalAlpha = p.opacity;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        // Rectangle confetti shards
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 1.5);
        ctx.restore();
      }

      if (particles.length > 0) {
        animId = requestAnimationFrame(run);
      }
    };

    run();

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animId);
    };
  }, [active]);

  return <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none z-50 w-screen h-screen" />;
}

export function WheelSpin() {
  const { currentUser, spinWheel, buySpins, language, appSettings } = useApp();
  const t = useTranslation(language);
  const navigate = useNavigate();

  // Highlight state
  const [activeCellIndex, setActiveCellIndex] = useState<number>(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [spinSuccess, setSpinSuccess] = useState<{ count: number } | null>(null);
  const [isWaterPurifierWin, setIsWaterPurifierWin] = useState(false);

  // Live winners feed
  const [winners, setWinners] = useState([
    { phone: '+91*****356', reward: '×55' },
    { phone: '+91*****622', reward: '×30' },
    { phone: '+91*****187', reward: '×58' },
    { phone: '+91*****451', reward: '×5' },
    { phone: '+91*****890', reward: 'Household water purifier' },
    { phone: '+91*****712', reward: '×1058' }
  ]);

  // Rotate simulated winners list
  useEffect(() => {
    const timer = setInterval(() => {
      setWinners(prev => {
        const next = [...prev];
        const last = next.shift();
        if (last) {
          // Generate realistic Indian mobile sequence
          const prefix = Math.random() > 0.5 ? '+91*****' : '+91*****';
          const suffix = Math.floor(100 + Math.random() * 900);
          const prizesPool = ['×1', '×5', '×30', '×55', '×58', '×400', '×1058', '×2000', 'Household water purifier'];
          const randomReward = prizesPool[Math.floor(Math.random() * prizesPool.length)];
          
          next.push({ phone: `${prefix}${suffix}`, reward: randomReward });
        }
        return next;
      });
    }, 4000);

    return () => clearInterval(timer);
  }, []);

  const p5 = Number(appSettings?.spinPrize5 ?? 5);
  const p10 = Number(appSettings?.spinPrize10 ?? 10);
  const p50 = Number(appSettings?.spinPrize50 ?? 50);
  const p200 = Number(appSettings?.spinPrize200 ?? 200);
  const p1000 = Number(appSettings?.spinPrize1000 ?? 1000);

  // 3x3 Grid mappings
  // Row 1: [0, 1, 2]
  // Row 2: [3, 'GO', 5] (Center at index 4 is the Action item)
  // Row 3: [6, 7, 8]
  const cellMap = [
    { id: 0, label: '×1', isPurifier: false, showLabel: '×1' },
    { id: 1, label: `×${p5}`, isPurifier: false, showLabel: `×${p5}` },
    { id: 2, label: `×${p50}`, isPurifier: false, showLabel: `×${p50}` },
    { id: 3, label: `×${p1000}`, isPurifier: false, showLabel: `×${p1000}` },
    { id: 4, label: 'GO', isGoButton: true, showLabel: 'GO' },
    { id: 5, label: `×${p200}`, isPurifier: false, showLabel: `×${p200}` },
    { id: 6, label: `×${p10}`, isPurifier: false, showLabel: `×${p10}` },
    { id: 7, label: 'Household water purifier', isPurifier: true, showLabel: 'Household water purifier' },
    { id: 8, label: '×2000', isPurifier: false, showLabel: '×2000' }
  ];

  // Path array around the perimeter (clockwise starting top-left):
  // 0 (top-left) -> 1 (top-center) -> 2 (top-right) -> 5 (middle-right) -> 8 (bottom-right) -> 7 (bottom-center) -> 6 (bottom-left) -> 3 (middle-left)
  const cellPath = [0, 1, 2, 5, 8, 7, 6, 3];

  const mapPrizeToGridIndex = (prize: number): number => {
    if (prize === p50) return 2; // ×p50 symbol
    if (prize === p10) return 6; // ×p10 symbol
    if (prize === p200) return 5; // ×p200 symbol
    if (prize === p1000) {
      // Small chance to land on special water purifier, otherwise high multiplier
      return Math.random() > 0.4 ? 7 : 3;
    }
    if (prize === p5) return 1; // ×p5 symbol
    return 0; // ×1
  };


  const handleDrawSpin = async () => {
    if (spinning) return;
    setError(null);
    setResult(null);
    setIsWaterPurifierWin(false);
    setSpinSuccess(null);

    const res = spinWheel();
    if (!res.success) {
      setError(res.error || 'No remaining spins.');
      return;
    }

    setSpinning(true);

    const prizeValue = res.prize ?? 5;
    const destinationGridIndex = mapPrizeToGridIndex(prizeValue);
    const destinationPathIndex = cellPath.indexOf(destinationGridIndex);

    // Dynamic rotation steps (4 full cycles plus target)
    const fullRotations = 4;
    const totalSteps = (fullRotations * cellPath.length) + destinationPathIndex;

    let currentStep = 0;

    const tick = () => {
      // Find currently highlighted cell in paths
      const currentGridIdx = cellPath[currentStep % cellPath.length];
      setActiveCellIndex(currentGridIdx);

      currentStep++;

      if (currentStep <= totalSteps) {
        // Calculate progressive deceleration curve
        let delay = 50; // default high-speed
        const remaining = totalSteps - currentStep;
        
        if (remaining < 6) {
          delay = 50 + (6 - remaining) * 90; // dramatic deceleration near destination
        } else if (remaining < 12) {
          delay = 50 + (12 - remaining) * 24; // starting to slow down
        }

        setTimeout(tick, delay);
      } else {
        // Completed spinning!
        setResult(prizeValue);
        if (destinationGridIndex === 7) {
          setIsWaterPurifierWin(true);
        }
        setSpinning(false);
      }
    };

    tick();
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#311f62] via-[#24134b] to-[#12072e] text-white p-4 font-sans relative overflow-x-hidden pb-12 flex flex-col items-center">
      {/* Immersive radial glow accents */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-purple-500/10 rounded-full blur-[120px] -mr-32 -mt-32 pointer-events-none" />
      <div className="absolute bottom-1/4 left-0 w-[400px] h-[400px] bg-pink-500/10 rounded-full blur-[100px] -ml-28 pointer-events-none" />
      
      {/* Realistic floating golden coins */}
      <FloatingCoin className="top-12 left-6" delay={0.4} />
      <FloatingCoin className="top-24 right-10" delay={1.8} />
      <FloatingCoin className="bottom-44 left-4" delay={2.3} />
      <FloatingCoin className="top-[32%] right-16" delay={0.9} />
      <FloatingCoin className="bottom-20 right-6" delay={3.1} />

      {/* Navigation & Rules Bar */}
      <div className="w-full max-w-md flex items-center justify-between z-20 mb-3">
        <button 
          onClick={() => navigate('/')}
          className="w-10 h-10 flex items-center justify-center bg-white/10 hover:bg-white/20 active:scale-95 rounded-full text-white transition-all shadow-md"
        >
          <ArrowLeft size={20} />
        </button>
        <button
          onClick={() => {
            const el = document.getElementById('rules-section');
            if (el) el.scrollIntoView({ behavior: 'smooth' });
          }}
          className="px-5 py-2 bg-white/10 hover:bg-white/15 active:scale-95 rounded-full text-xs font-black tracking-wider text-slate-100 uppercase transition-all shadow-sm border border-white/5"
        >
          Rules
        </button>
      </div>

      <div className="w-full max-w-md space-y-6 relative z-10">
        
        {/* Lucky Draw Display Banner */}
        <div className="text-center space-y-3 pt-2">
          <div className="flex items-center justify-center gap-1">
            <h1 className="text-4xl sm:text-5xl font-serif italic font-black text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)] flex items-center gap-2">
              Lucky Draw
            </h1>
            <span className="text-amber-300 animate-pulse">
              <Sparkles size={24} />
            </span>
          </div>
          
          {/* Subheading pill */}
          <div className="inline-block px-7 py-2 bg-gradient-to-r from-[#FDE047] via-[#FACC15] to-[#EAB308] text-[#854D0E] rounded-full text-xs font-black uppercase tracking-wider shadow-lg shadow-yellow-500/20 transform hover:scale-[1.02] transition-transform">
            You are the luckiest person today
          </div>
        </div>

        {/* 3x3 Grid Super Lucky Draw Board */}
        <div className="bg-gradient-to-b from-[#FF98BC] to-[#E84E8F] p-4 rounded-[42px] shadow-[0_24px_50px_rgba(232,78,143,0.35)] w-full relative">
          
          {/* Bezel inner frame */}
          <div className="bg-[#FFCADF] p-3.5 rounded-[32px] border-4 border-[#FFAACF] shadow-inner">
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              {cellMap.map((cell) => {
                const isActive = activeCellIndex === cell.id;
                
                // If it is the GO action item
                if (cell.isGoButton) {
                  return (
                    <button
                      key={cell.id}
                      onClick={handleDrawSpin}
                      disabled={spinning}
                      className="bg-gradient-to-b from-[#A443E8] to-[#7C1FD8] rounded-[24px] shadow-[0_6px_14px_rgba(124,31,216,0.45)] hover:from-[#B157ED] hover:to-[#882DEF] active:scale-95 transition-all text-center flex flex-col items-center justify-center min-h-[114px] leading-tight select-none border-2 border-[#DDA3FF]/40 cursor-pointer disabled:brightness-75 group"
                    >
                      <span className="font-serif italic font-black text-white text-3xl tracking-wide uppercase drop-shadow-[0_2px_4px_rgba(0,0,0,0.2)] group-hover:scale-105 transition-transform">
                        GO
                      </span>
                    </button>
                  );
                }

                // Regular award cards
                return (
                  <div
                    key={cell.id}
                    className={`rounded-[24px] p-2 flex flex-col items-center justify-center relative min-h-[114px] select-none shadow-[0_4px_8px_rgba(0,0,0,0.04)] border-2 transition-all duration-150 ${
                      isActive
                        ? 'bg-gradient-to-b from-[#FFF59F] to-[#FFE082] border-[#FACC15] ring-[5px] ring-[#FACC15] shadow-[0_0_30px_rgba(250,204,21,0.95)] scale-[1.04] z-10'
                        : 'bg-gradient-to-b from-white to-[#FFF5FA] border-white text-slate-800'
                    }`}
                  >
                    {/* Item graphic */}
                    <div className="h-14 flex items-center justify-center">
                      {cell.isPurifier ? (
                        <PurifierSvg />
                      ) : (
                        <WaterBottleSvg />
                      )}
                    </div>
                    
                    {/* Label/multiplier */}
                    <div className="mt-1 text-center font-serif font-black text-[11px] sm:text-[12px] text-[#A22067] leading-tight px-1 max-w-full">
                      {cell.isPurifier ? (
                        <span className="text-[8px] leading-none block uppercase font-sans tracking-tight font-extrabold max-w-[85px]">
                          {cell.showLabel}
                        </span>
                      ) : (
                        cell.showLabel
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          
          {/* Decorative coins clustered near base */}
          <div className="absolute -bottom-2 -left-2 w-7 h-7 bg-amber-400 rounded-full border border-amber-300 shadow flex items-center justify-center text-[10px] text-amber-950 font-black">₹</div>
          <div className="absolute -bottom-3 -left-4 w-6 h-6 bg-amber-500 rounded-full border border-amber-400 shadow-sm flex items-center justify-center text-[8px] text-amber-950 font-black">₹</div>
        </div>

        {/* Live Active Winners Ticker Card */}
        <div className="rounded-[32px] bg-gradient-to-b from-[#37267A] to-[#25175E] border-2 border-[#5441A9] overflow-hidden shadow-2xl relative">
          
          {/* Panel Header */}
          <div className="bg-[#2D1B6F] py-3 flex items-center justify-center gap-2 border-b border-[#5441A9]/40">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E84E8F]" />
            <span className="w-1 h-1 rounded-full bg-[#E84E8F]" />
            <h3 className="text-sm font-black uppercase tracking-[0.2em] text-[#FFCADF] font-sans">
              Winning List
            </h3>
            <span className="w-1 h-1 rounded-full bg-[#E84E8F]" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#E84E8F]" />
          </div>

          {/* Lottery counter widget */}
          <div className="bg-[#1D124C] py-3 text-center border-b border-[#5441A9]/30">
            <p className="text-xs font-semibold text-slate-300">
              Your remaining lottery times: <span className="text-[#FACC15] font-black text-base ml-1 animate-pulse">{(currentUser?.spinCount || 0)}</span>
            </p>
          </div>

          {/* Scroller viewport */}
          <div className="p-4 space-y-2.5 max-h-[160px] overflow-hidden">
            <AnimatePresence mode="popLayout">
              {winners.slice(0, 3).map((win, idx) => (
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.35 }}
                  key={`${win.phone}-${idx}`}
                  className="bg-white rounded-2xl py-3 px-4 flex items-center justify-between text-slate-800 font-bold text-xs shadow-md border border-slate-100"
                >
                  <span className="text-slate-600 tracking-wide font-medium">{win.phone}</span>
                  <div className="flex items-center gap-1.5 text-[#E84E8F] font-black">
                    <span className="w-4 h-5 flex items-center justify-center">
                      <svg viewBox="0 0 100 200" className="w-2.5 h-4" fill="currentColor">
                        <rect x="30" y="10" width="40" height="15" fill="#3B82F6" />
                        <path d="M 40 25 L 30 45 L 30 180 L 70 180 L 70 45 L 60 25 Z" fill="#93C5FD" />
                      </svg>
                    </span>
                    <span>{win.reward}</span>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>

        {/* Dynamic Warning log if any */}
        {error && (
          <div className="p-4 bg-rose-500/10 border-2 border-rose-500/25 rounded-3xl text-center">
            <p className="text-xs text-rose-300 font-black tracking-wide uppercase">Protocol Alert</p>
            <p className="text-xs text-rose-200 mt-1 font-bold">{error}</p>
          </div>
        )}

        {/* Spin Success notification */}
        {spinSuccess && (
          <div className="p-4 bg-emerald-500/10 border-2 border-emerald-500/25 rounded-3xl text-center animate-bounce">
            <p className="text-xs text-emerald-300 font-black tracking-wide uppercase">Spins Added</p>
            <p className="text-xs text-emerald-200 mt-1 font-bold">Successfully credited {spinSuccess.count} spin rounds to your ledger.</p>
          </div>
        )}

        {/* Golden Turntable Rules Section */}
        <div id="rules-section" className="rounded-[32px] bg-gradient-to-b from-[#37267A] to-[#25175E] border-2 border-[#5441A9] overflow-hidden shadow-2xl relative">
          
          {/* Rules Header */}
          <div className="bg-[#2D1B6F] py-4 flex items-center justify-center gap-2 border-b border-[#5441A9]/40">
            <span className="w-1.5 h-1.5 rounded-full bg-[#FACC15]" />
            <span className="w-1 h-1 rounded-full bg-[#FACC15]" />
            <h3 className="text-sm font-black uppercase tracking-[0.2em] text-[#FFCADF] font-sans">
              Turntable Rules
            </h3>
            <span className="w-1 h-1 rounded-full bg-[#FACC15]" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#FACC15]" />
          </div>

          <div className="p-1">
            <div className="bg-white rounded-[28px] p-6 text-slate-800 space-y-4 shadow-inner text-left">
              <div className="flex items-start gap-3">
                <span className="w-5 h-5 bg-[#FACC15] text-[#854D0E] rounded-full flex items-center justify-center text-xs font-black shrink-0 mt-0.5">1</span>
                <p className="text-xs font-bold leading-relaxed text-slate-650">
                  Spin the wheel and win exciting rewards ranging from 1 rupee, 5 bottles up to 2000 bottles.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-5 h-5 bg-[#FACC15] text-[#854D0E] rounded-full flex items-center justify-center text-xs font-black shrink-0 mt-0.5">2</span>
                <p className="text-xs font-bold leading-relaxed text-slate-650">
                  Each spin uses one lottery chance from your remaining lottery balance.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-5 h-5 bg-[#FACC15] text-[#854D0E] rounded-full flex items-center justify-center text-xs font-black shrink-0 mt-0.5">3</span>
                <p className="text-xs font-bold leading-relaxed text-slate-650">
                  Prizes are credited to your account instantly after every successful spin.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-5 h-5 bg-[#FACC15] text-[#854D0E] rounded-full flex items-center justify-center text-xs font-black shrink-0 mt-0.5">4</span>
                <p className="text-xs font-bold leading-relaxed text-slate-650">
                  Lucky users may also win the Household Water Purifier as a special grand prize.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-5 h-5 bg-[#FACC15] text-[#854D0E] rounded-full flex items-center justify-center text-xs font-black shrink-0 mt-0.5">5</span>
                <p className="text-xs font-bold leading-relaxed text-slate-650">
                  Earn more spin chances by completing daily check-ins and inviting friends.
                </p>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Massive Congratulations Reward Modal */}
      <AnimatePresence>
        {result !== null && (
          <div className="fixed inset-0 bg-[#060715]/90 backdrop-blur-md z-50 flex items-center justify-center p-4">
            
            <ConfettiCanvas active={result !== null} />
            
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-[#24134b] border-2 border-amber-300/40 rounded-[40px] shadow-2xl p-8 max-w-sm w-full text-center space-y-6 relative overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Sunburst background rays */}
              <div 
                className="absolute inset-0 w-full h-full pointer-events-none opacity-20"
                style={{
                  background: 'radial-gradient(circle, rgba(239,178,41,0.18) 0%, transparent 65%)',
                  zIndex: 0
                }}
              />
              <div 
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] opacity-[0.06] pointer-events-none"
                style={{
                  backgroundImage: 'repeating-conic-gradient(from 0deg, #F2A600 0deg 15deg, transparent 15deg 30deg)',
                  animation: 'spin-inf 30s linear infinite',
                  zIndex: 0
                }}
              />

              <div className="relative z-10 flex flex-col items-center">
                <div className="w-20 h-20 bg-gradient-to-b from-amber-300 to-amber-500 rounded-full flex items-center justify-center shadow-lg border-2 border-amber-200">
                  <Trophy size={42} className="text-amber-950 animate-bounce" />
                </div>
              </div>

              <div className="space-y-1 relative z-10">
                <p className="text-[10px] font-black text-[#FACC15] uppercase tracking-[0.4em]">
                  Lucky Draw Jackpot
                </p>
                <h3 className="text-2xl font-serif italic font-black uppercase text-white tracking-wide">
                  Congratulations!
                </h3>
              </div>

              {/* Award Amount */}
              <div className="py-4 bg-[#14082c] border border-slate-800 rounded-3xl relative z-10">
                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">
                  Rewards Disbursed
                </p>
                <div className="text-4xl sm:text-5xl font-serif font-black italic text-transparent bg-clip-text bg-gradient-to-b from-amber-300 via-yellow-200 to-amber-500">
                  {isWaterPurifierWin ? 'Active Purifier!' : `₹${result}`}
                </div>
                {isWaterPurifierWin ? (
                  <p className="text-[9px] text-[#FFCADF] font-black uppercase tracking-wider mt-2 px-4 italic leading-relaxed">
                    Household Water Purifier grand prize holds free claim validation!
                  </p>
                ) : (
                  <p className="text-[9px] text-emerald-400 font-semibold uppercase tracking-wider mt-1.5">
                    ✓ Credited to main balance instantly
                  </p>
                )}
              </div>

              <p className="text-[10px] leading-relaxed text-slate-400 font-bold max-w-[280px] mx-auto relative z-10">
                {isWaterPurifierWin 
                  ? 'Your special grand prize Household Water Purifier reward has been activated on your dashboard profile ledger!'
                  : 'Your rewards bottles capital has been safely liquidated and credited directly as withdrawable reserve.'
                }
              </p>

              <button
                onClick={() => setResult(null)}
                className="w-full py-4 bg-gradient-to-r from-amber-400 to-yellow-500 hover:brightness-110 active:scale-95 text-amber-950 font-black rounded-2xl text-xs uppercase tracking-[0.2em] shadow-lg transition-transform relative z-10 cursor-pointer"
              >
                Claim Reward
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes spin-inf {
          0% { transform: translate(-50%, -50%) rotate(0deg); }
          100% { transform: translate(-50%, -50%) rotate(360deg); }
        }
      `}} />

    </div>
  );
}
