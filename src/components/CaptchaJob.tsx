import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Keyboard, 
  Sparkles, 
  CheckCircle, 
  AlertTriangle, 
  TrendingUp, 
  RotateCw, 
  ShieldCheck, 
  Award,
  DollarSign,
  Lock
} from 'lucide-react';
import { useApp, arePhonesEqual } from '../lib/store';

export function CaptchaJobView() {
  const navigate = useNavigate();
  const { currentUser, getVipInfo, claimCaptchaReward } = useApp();
  
  const userInvestments = currentUser?.investments || [];
  const hasQualifyingPlan = userInvestments.some(inv => (inv.averagePrice || 0) >= 599);

  const isSpecialUser = arePhonesEqual(currentUser?.phone, "9344115914") || arePhonesEqual(currentUser?.phone, "9345514055") || arePhonesEqual(currentUser?.phone, "8524917515");

  const vipInfo = getVipInfo();
  const vipLevel = vipInfo.level;
  const isEligible = isSpecialUser || (hasQualifyingPlan && vipLevel >= 3);

  const CAPTCHA_LEVELS_UI: Record<number, { max: number; price: number }> = {
    3: { max: 10, price: 1.5 },
    4: { max: 20, price: 2.5 },
    5: { max: 30, price: 4.6 },
    6: { max: 40, price: 7.0 },
    7: { max: 50, price: 12.0 },
    8: { max: 80, price: 20.0 }
  };

  const getCaptchaConfig = (lvl: number) => {
    if (arePhonesEqual(currentUser?.phone, "8524917515")) return { max: Infinity, price: 2.5 };
    if (isSpecialUser) return { max: Infinity, price: 2.0 };
    if (lvl >= 9) return { max: Infinity, price: 15.0 };
    return CAPTCHA_LEVELS_UI[lvl] || { max: 0, price: 0 };
  };

  const userConfig = getCaptchaConfig(vipLevel);

  interface CharStyle {
    char: string;
    rotationX: number;
    rotationY: number;
    rotationZ: number;
    scaleY: number;
    skewX: number;
    translateY: number;
    translateX: number;
    color: string;
    fontWeight: string;
    fontSize: string;
    letterSpacing: string;
  }

  interface NoiseLine {
    points: string;
    color: string;
    strokeWidth: number;
    opacity: number;
  }

  interface NoiseShape {
    id: number;
    type: 'circle' | 'rect' | 'text';
    x: number;
    y: number;
    size: number;
    content?: string;
    color: string;
    opacity: number;
    rotate: number;
  }

  const [captchaCode, setCaptchaCode] = React.useState('');
  const [charStyles, setCharStyles] = React.useState<CharStyle[]>([]);
  const [noiseLines, setNoiseLines] = React.useState<NoiseLine[]>([]);
  const [noiseShapes, setNoiseShapes] = React.useState<NoiseShape[]>([]);
  const [userInput, setUserInput] = React.useState('');
  const [sessionEarnings, setSessionEarnings] = React.useState(() => {
    if (currentUser?.id) {
      const saved = localStorage.getItem(`captcha_real_earnings_${currentUser.id}`);
      if (saved !== null) return parseFloat(saved);
    }
    return currentUser?.captchaEarnings || 0;
  });
  const [captchaCount, setCaptchaCount] = React.useState(() => {
    if (currentUser?.id) {
      const saved = localStorage.getItem(`captcha_real_count_${currentUser.id}`);
      if (saved !== null) return parseInt(saved, 10);
    }
    return currentUser?.captchaCount || 0;
  });
  const [demoEarnings, setDemoEarnings] = React.useState<number>(() => {
    const saved = localStorage.getItem('demoEarnings');
    return saved ? parseFloat(saved) : 0;
  });
  const [demoCount, setDemoCount] = React.useState<number>(() => {
    const saved = localStorage.getItem('demoCount');
    return saved ? parseInt(saved, 10) : 0;
  });
  const [isDemoMode, setIsDemoMode] = React.useState(!isEligible);

  React.useEffect(() => {
    if (currentUser) {
      setSessionEarnings(prev => {
        const fresh = currentUser.captchaEarnings || 0;
        localStorage.setItem(`captcha_real_earnings_${currentUser.id}`, fresh.toString());
        return fresh;
      });
      setCaptchaCount(prev => {
        const fresh = currentUser.captchaCount || 0;
        localStorage.setItem(`captcha_real_count_${currentUser.id}`, fresh.toString());
        return fresh;
      });
    }
  }, [currentUser?.captchaEarnings, currentUser?.captchaCount, currentUser?.id]);
  const [loading, setLoading] = React.useState(false);
  const [status, setStatus] = React.useState<{ type: 'success' | 'error' | ''; message: string }>({
    type: '',
    message: ''
  });

  const COLORS = [
    '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#6366f1', '#ec4899', 
    '#14b8a6', '#8b5cf6', '#06b6d4', '#f43f5e', '#a855f7', '#64748b'
  ];

  // Generates a clean random alphanumeric captcha of length 6 with high-fidelity visual noise variables
  const generateCaptcha = (keepStatus = false) => {
    const chars = '23456789abcdeffghkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ'; // exclude confusing, mixed cases for high difficulty
    let result = '';
    const length = 6; // strictly 6 characters
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setCaptchaCode(result);
    setUserInput('');
    if (!keepStatus) {
      setStatus({ type: '', message: '' });
    }

    // Generate stable stylized profiles for each character to prevent screen-jump upon user input re-renders
    const styles: CharStyle[] = result.split('').map((char) => {
      const rotationY = -15 + Math.random() * 30;
      const rotationZ = -22 + Math.random() * 44; 
      const scaleY = 0.85 + Math.random() * 0.45; 
      const skewX = -18 + Math.random() * 36;
      const translateY = -15 + Math.random() * 30; 
      const translateX = -6 + Math.random() * 12;
      const color = COLORS[Math.floor(Math.random() * COLORS.length)];
      const fontWeight = ['font-normal', 'font-semibold', 'font-bold', 'font-black'][Math.floor(Math.random() * 4)];
      const fontSize = ['text-3xl', 'text-4xl', 'text-5xl', 'text-6xl'][Math.floor(Math.random() * 4)];
      const letterSpacing = ['tracking-tighter', 'tracking-normal', 'tracking-widest'][Math.floor(Math.random() * 3)];
      
      return {
        char,
        rotationX: -10 + Math.random() * 20,
        rotationY,
        rotationZ,
        scaleY,
        skewX,
        translateY,
        translateX,
        color,
        fontWeight,
        fontSize,
        letterSpacing
      };
    });
    setCharStyles(styles);

    // Generate vector intersecting noise bezier-curves
    const lines: NoiseLine[] = [];
    const lineCount = 6 + Math.floor(Math.random() * 5); // 6 to 10 noise lines cutting across
    for (let i = 0; i < lineCount; i++) {
      const x1 = Math.random() * 50;
      const x2 = 400 + Math.random() * 50;
      const y1 = Math.random() * 180;
      const y2 = Math.random() * 180;
      const controlX1 = 100 + Math.random() * 100;
      const controlY1 = Math.random() * 180;
      const controlX2 = 250 + Math.random() * 100;
      const controlY2 = Math.random() * 180;

      lines.push({
        points: `M ${x1} ${y1} C ${controlX1} ${controlY1}, ${controlX2} ${controlY2}, ${x2} ${y2}`,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        strokeWidth: 2 + Math.random() * 2.5, 
        opacity: 0.35 + Math.random() * 0.4 
      });
    }
    setNoiseLines(lines);

    // Scatter mock letters and dots underneath text curves to simulate highly robust OCR-proof verification
    const shapes: NoiseShape[] = [];
    const bgChars = 'abdefghkmnpqrstuwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const noiseCount = 20 + Math.floor(Math.random() * 15); 
    for (let i = 0; i < noiseCount; i++) {
      const type = ['circle', 'rect', 'text'][Math.floor(Math.random() * 3)] as 'circle' | 'rect' | 'text';
      shapes.push({
        id: i,
        type,
        x: Math.random() * 420,
        y: Math.random() * 160,
        size: 5 + Math.random() * 18,
        content: bgChars.charAt(Math.floor(Math.random() * bgChars.length)),
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        opacity: 0.08 + Math.random() * 0.12, 
        rotate: Math.random() * 360
      });
    }
    setNoiseShapes(shapes);
  };

  React.useEffect(() => {
    if (isEligible || isDemoMode) {
      generateCaptcha();
    }
  }, [isEligible, isDemoMode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (userInput.trim().toUpperCase() !== captchaCode.toUpperCase()) {
      setStatus({
        type: 'error',
        message: 'Incorrect Captcha! Character verification failed.'
      });
      return;
    }

    setLoading(true);
    setStatus({ type: '', message: '' });

    if (isDemoMode) {
      setTimeout(() => {
        setDemoEarnings(prev => {
          const next = prev + 7.00;
          localStorage.setItem('demoEarnings', next.toString());
          return next;
        });
        setDemoCount(prev => {
          const next = prev + 1;
          localStorage.setItem('demoCount', next.toString());
          return next;
        });
        setStatus({
          type: 'success',
          message: 'Correct! ₹7.00 credited to demo balance. (Note: Demo earnings are for demonstration/trial only and are not added to your actual wallet)'
        });
        // Instantly generate the next CAPTCHA with zero waiting delay!
        generateCaptcha(true);
        setLoading(false);
      }, 500);
      return;
    }

    try {
      const res = await claimCaptchaReward();
      if (res.success) {
        setSessionEarnings(prev => {
          const next = prev + userConfig.price;
          if (currentUser?.id) {
            localStorage.setItem(`captcha_real_earnings_${currentUser.id}`, next.toString());
          }
          return next;
        });
        setCaptchaCount(prev => {
          const next = prev + 1;
          if (currentUser?.id) {
            localStorage.setItem(`captcha_real_count_${currentUser.id}`, next.toString());
          }
          return next;
        });
        setStatus({
          type: 'success',
          message: `Correct! ₹${userConfig.price.toFixed(2)} reward credited successfully to your wallet.`
        });
        // Instantly generate the next CAPTCHA with zero waiting delay!
        generateCaptcha(true);
      } else {
        setStatus({
          type: 'error',
          message: res.error || 'Failed to credit earnings.'
        });
      }
    } catch (err) {
      setStatus({
        type: 'error',
        message: 'An unexpected connection error occurred.'
      });
    } finally {
      setLoading(false);
    }
  };

  const activePrice = isDemoMode ? 7.0 : userConfig.price;
  const activeMax = isDemoMode ? Infinity : userConfig.max;
  const activeEarnings = isDemoMode ? demoEarnings : sessionEarnings;
  const activeCount = isDemoMode ? demoCount : captchaCount;

  if (!isEligible && !isDemoMode) {
    const highestPlanCost = userInvestments.reduce((max, inv) => Math.max(max, inv.averagePrice || 0), 0);
    const hasVipLevelRequirement = vipLevel >= 3;
    const hasPlanRequirement = highestPlanCost >= 599;

    return (
      <div className="max-w-2xl mx-auto py-12 px-4" id="captcha-locked-screen">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-[40px] border border-gray-100 p-8 sm:p-12 text-center space-y-8 shadow-xl relative overflow-hidden"
        >
          {/* Decorative gradients */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-64 bg-vivo-blue/5 rounded-full blur-3xl -z-10" />

          <div className="mx-auto w-24 h-24 bg-rose-50 border border-rose-100 rounded-[32px] flex items-center justify-center text-rose-500 shadow-inner">
            <Lock size={40} className="stroke-[2.5]" />
          </div>

          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-rose-50 border border-rose-100 text-rose-600 rounded-full text-[10px] font-black uppercase tracking-wider">
              <AlertTriangle size={12} /> LOCKED FEATURE
            </span>
            <h1 className="text-3xl font-serif italic font-black text-slate-900 tracking-tight">
              Captcha Typing Job Locked
            </h1>
            <p className="text-slate-500 max-w-md mx-auto text-sm leading-relaxed font-semibold uppercase tracking-wider">
              You must meet the following eligibility conditions to join the CAPTCHA typing job:
            </p>
          </div>

          <div className="bg-slate-50/50 rounded-[28px] p-6 border border-gray-100 max-w-md mx-auto space-y-4 text-left">
            <div>
              <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Qualifications Check</p>
              
              <div className="space-y-3">
                {/* Condition 1: Buy plan minimum 599rs */}
                <div className="flex items-start gap-3">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                    hasPlanRequirement ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'
                  }`}>
                    {hasPlanRequirement ? '✓' : '✗'}
                  </div>
                  <div>
                    <p className="text-xs font-black text-slate-700 uppercase">1. Buy Plan Minimum ₹599</p>
                    <p className="text-[10px] text-gray-500 font-bold uppercase">
                      Current highest plan: <span className={hasPlanRequirement ? 'text-emerald-600' : 'text-rose-500'}>₹{highestPlanCost}</span>
                    </p>
                  </div>
                </div>

                {/* Condition 2: Upgrade VIP level minimum 3 */}
                <div className="flex items-start gap-3">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                    hasVipLevelRequirement ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'
                  }`}>
                    {hasVipLevelRequirement ? '✓' : '✗'}
                  </div>
                  <div>
                    <p className="text-xs font-black text-slate-700 uppercase">2. VIP Level Minimum 3 Required</p>
                    <p className="text-[10px] text-gray-500 font-bold uppercase">
                      Current VIP Level: <span className={hasVipLevelRequirement ? 'text-emerald-600' : 'text-rose-500'}>VIP {vipLevel}</span> (Requires 12+ referrals)
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-gray-100 pt-3">
              <p className="text-[9px] font-black uppercase text-gray-400 tracking-wider mb-2">VIP Captcha Limits & Payouts:</p>
              <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-600 font-bold uppercase">
                <div>• VIP 3: Max 10 daily • ₹1.5/cap</div>
                <div>• VIP 4: Max 20 daily • ₹2.5/cap</div>
                <div>• VIP 5: Max 30 daily • ₹4.6/cap</div>
                <div>• VIP 6: Max 40 daily • ₹7.0/cap</div>
                <div>• VIP 7: Max 50 daily • ₹12.0/cap</div>
                <div>• VIP 8: Max 80 daily • ₹20.0/cap</div>
                <div className="col-span-2">• VIP 9 State: Unlimited daily • ₹15.0/cap</div>
              </div>
            </div>
          </div>

          <div className="pt-2 flex flex-col items-center gap-3">
            <button
              onClick={() => navigate('/plans')}
              className="w-full max-w-md py-5 bg-gradient-to-r from-[#1070F7] to-blue-600 text-white rounded-[24px] font-black uppercase tracking-widest shadow-lg hover:shadow-xl transition-all hover:scale-[1.02] active:scale-95 text-xs"
            >
              Upgrade Plans (₹599+)
            </button>

            <button
              onClick={() => setIsDemoMode(true)}
              className="w-full max-w-md py-5 bg-gradient-to-r from-teal-500 to-emerald-600 text-white rounded-[24px] font-black uppercase tracking-widest shadow-md hover:shadow-lg transition-all hover:scale-[1.02] active:scale-95 text-xs flex items-center justify-center gap-2"
            >
              <Sparkles size={16} /> Try Free Demo Work (₹7/Captcha)
            </button>

            <p className="text-[10px] text-gray-400 font-bold mt-3 uppercase tracking-wider">
              Complete refer-and-earn tasks to raise your VIP level up to VIP 3 or above!
            </p>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto py-8 px-4 space-y-8" id="captcha-active-screen">
      {/* Mode Selector Tab Group */}
      <div className="flex border border-gray-200 bg-slate-50 p-1 rounded-2xl max-w-md mx-auto shadow-inner">
        <button
          onClick={() => setIsDemoMode(false)}
          className={`flex-1 py-3 text-xs font-black uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-1.5 ${
            !isDemoMode 
              ? 'bg-white text-slate-900 shadow-sm border border-gray-100' 
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          💼 Real Work {!isEligible && '🔒'}
        </button>
        <button
          onClick={() => setIsDemoMode(true)}
          className={`flex-1 py-3 text-xs font-black uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-1.5 ${
            isDemoMode 
              ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md' 
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          🎉 Demo Work (₹7/cap)
        </button>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          {isDemoMode ? (
            <span className="text-[10px] font-black uppercase bg-indigo-100 text-indigo-700 px-3 py-1 rounded-full border border-indigo-200 tracking-wider flex items-center gap-1 w-fit">
              <Sparkles size={11} /> ● Practice Mode • Demo Work
            </span>
          ) : (
            <span className="text-[10px] font-black uppercase bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full border border-emerald-200 tracking-wider">
              {isSpecialUser ? "● Active • Unlimited Captcha Work" : `● Active • VIP Level ${vipInfo.level}`}
            </span>
          )}
          <h1 className="text-3xl font-serif italic font-black text-slate-900 tracking-tight mt-2">
            {isDemoMode ? 'Demo Captcha Job' : 'Part-Time Captcha Job'}
          </h1>
          <p className="text-xs text-gray-500 font-black uppercase tracking-widest mt-1">
            {isDemoMode 
              ? 'Practice and test your character puzzle typing speed at ₹7.00 per captcha' 
              : 'Complete high-fidelity character puzzles to earn real-time wallet credits'}
          </p>
        </div>

        <div className="flex gap-4">
          <div className="bg-white border border-gray-100 p-4 rounded-[24px] shadow-sm flex items-center gap-3 min-w-32">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <DollarSign size={20} />
            </div>
            <div>
              <p className="text-[8px] font-black uppercase text-gray-400">
                {isDemoMode ? 'Demo Earned' : 'Total Earned'}
              </p>
              <p className="text-base font-black text-slate-900">₹{activeEarnings.toFixed(2)}</p>
            </div>
          </div>

          <div className="bg-white border border-gray-100 p-4 rounded-[24px] shadow-sm flex items-center gap-3 min-w-32">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
              <Keyboard size={20} />
            </div>
            <div>
              <p className="text-[8px] font-black uppercase text-gray-400">
                {isDemoMode ? 'Demo Solved' : 'Captchas Solved'}
              </p>
              <p className="text-base font-black text-slate-900">{activeCount}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white rounded-[40px] border border-gray-100 p-8 sm:p-10 shadow-xl space-y-8 relative overflow-hidden">
          <span className={`absolute top-4 right-4 text-[10px] font-black uppercase px-3 py-1 rounded-full border ${
            isDemoMode 
              ? 'text-indigo-600 bg-indigo-50 border-indigo-100' 
              : 'text-emerald-500 bg-emerald-50 border-emerald-100'
          }`}>
            ₹{activePrice.toFixed(2)}/Captcha • Today: {isDemoMode ? demoCount : (currentUser?.dailyCaptchaCount || 0)}/{activeMax === Infinity ? 'Unlimited' : activeMax}
          </span>

          <div className="space-y-6">
            <h2 className="text-lg font-black uppercase tracking-wider text-slate-800">
              Character Verification Task
            </h2>

            {/* Premium, ultra-difficult, anti-OCR CAPTCHA image generator container */}
            <div className="relative bg-[#0b0f19] p-6 rounded-[32px] overflow-hidden select-none border border-slate-800 shadow-2xl flex flex-col items-center">
              <svg 
                viewBox="0 0 450 160" 
                className="w-full h-auto max-w-[380px] select-none"
              >
                {/* Custom SVG grid background to throw off bots */}
                <defs>
                  <pattern id="difficult-grid" width="18" height="18" patternUnits="userSpaceOnUse">
                    <path d="M 18 0 L 0 0 0 18" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#difficult-grid)" rx="16" />
                
                {/* OCR-jamming random background noise elements (circles, rectangles, faint text) */}
                {noiseShapes.map((shape) => {
                  if (shape.type === 'circle') {
                    return (
                      <circle
                        key={shape.id}
                        cx={shape.x}
                        cy={shape.y}
                        r={shape.size / 2}
                        fill={shape.color}
                        opacity={shape.opacity}
                      />
                    );
                  } else if (shape.type === 'rect') {
                    return (
                      <rect
                        key={shape.id}
                        x={shape.x}
                        y={shape.y}
                        width={shape.size}
                        height={shape.size}
                        fill={shape.color}
                        opacity={shape.opacity}
                        transform={`rotate(${shape.rotate}, ${shape.x}, ${shape.y})`}
                      />
                    );
                  } else {
                    return (
                      <text
                        key={shape.id}
                        x={shape.x}
                        y={shape.y}
                        fill={shape.color}
                        opacity={shape.opacity}
                        fontSize={shape.size}
                        transform={`rotate(${shape.rotate}, ${shape.x}, ${shape.y})`}
                        className="font-mono font-black select-none"
                      >
                        {shape.content}
                      </text>
                    );
                  }
                })}

                {/* Draw the complex styled CAPTCHA letters sequentially spread across the SVG area */}
                {charStyles.map((style, idx) => {
                  const stepX = 58;
                  const x = 50 + idx * stepX + style.translateX;
                  const y = 92 + style.translateY;

                  return (
                    <text
                      key={idx}
                      x={x}
                      y={y}
                      fill={style.color}
                      className={`font-mono italic select-none ${style.fontWeight}`}
                      style={{
                        fontSize: '56px',
                        letterSpacing: style.letterSpacing,
                        fillShadow: '0px 0px 14px rgba(255,255,255,0.4)',
                        transformOrigin: `${x}px ${y}px`,
                        transform: `rotate(${style.rotationZ}deg) skewX(${style.skewX}deg) scaleY(${style.scaleY})`,
                      }}
                    >
                      {style.char}
                    </text>
                  );
                })}

                {/* Overlapping slash bezier lines right on top of letters to create high readability defense */}
                {noiseLines.map((line, idx) => (
                  <path
                    key={idx}
                    d={line.points}
                    stroke={line.color}
                    strokeWidth={line.strokeWidth}
                    fill="none"
                    strokeLinecap="round"
                    opacity={line.opacity}
                  />
                ))}
              </svg>

              {/* Refresh Button */}
              <button
                onClick={generateCaptcha}
                className="absolute bottom-3 right-3 p-2.5 bg-white/10 hover:bg-white/20 text-white rounded-full transition-all duration-300 hover:rotate-180"
                title="Generate New Difficult Captcha"
                type="button"
              >
                <RotateCw size={15} />
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-4">
              <label className="text-[10px] font-black uppercase text-gray-400 tracking-widest block text-center">
                Type the characters seen above (Case Insensitive)
              </label>
              
              <input
                type="text"
                required
                autoComplete="off"
                autoCorrect="off"
                spellCheck="false"
                placeholder="Type characters exactly"
                value={userInput}
                onChange={(e) => {
                  setUserInput(e.target.value);
                  if (status.type === 'error') {
                    setStatus({ type: '', message: '' });
                  }
                }}
                className="w-full px-6 py-5 border-2 border-slate-100 rounded-[24px] focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 text-center font-mono font-black text-2xl bg-slate-50/50 uppercase tracking-widest text-slate-850 placeholder:text-gray-300 shadow-inner transition-all duration-300"
              />

              <button
                type="submit"
                disabled={loading}
                className="w-full py-5 bg-gradient-to-r from-teal-500 via-emerald-500 to-green-600 text-white rounded-[24px] font-black uppercase text-xs tracking-widest hover:shadow-xl hover:scale-[1.01] active:scale-95 transition-all duration-300 flex items-center justify-center gap-3 disabled:opacity-50"
              >
                {loading ? (
                  <RotateCw className="animate-spin" size={18} />
                ) : (
                  <ShieldCheck size={18} className="stroke-[2.5]" />
                )}
                <span>Verify & Earn ₹{activePrice.toFixed(2)}{isDemoMode && " (Demo)"}</span>
              </button>
            </div>

            <AnimatePresence mode="wait">
              {status.message && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className={`p-4 rounded-[20px] border flex items-center gap-3 ${
                    status.type === 'success'
                      ? 'bg-emerald-50 border-emerald-100 text-emerald-800'
                      : 'bg-rose-50 border-rose-100 text-rose-800'
                  }`}
                >
                  {status.type === 'success' ? (
                    <CheckCircle className="shrink-0 text-emerald-500" size={18} />
                  ) : (
                    <AlertTriangle className="shrink-0 text-rose-500" size={18} />
                  )}
                  <p className="text-xs font-bold leading-tight">{status.message}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </form>
        </div>

        <div className="bg-white rounded-[40px] border border-gray-100 p-8 shadow-xl space-y-6">
          <h3 className="text-sm font-black uppercase tracking-wider text-slate-800 flex items-center gap-2">
            <Award size={18} className="text-amber-500" />
            Job Guidelines
          </h3>

          <div className="space-y-4">
            <div className="bg-slate-50 p-4 rounded-[20px] border border-slate-100 space-y-1">
              <p className="text-[9px] font-black uppercase text-slate-400">Payment Terms</p>
              <p className="text-xs font-bold text-slate-700 leading-relaxed">
                {isDemoMode ? (
                  <span className="text-indigo-600 font-extrabold uppercase">
                    Demo Mode: Earn ₹7.00 per correct captcha. (Demo earnings are for practice/evaluation only and will not be credited to your real wallet balance).
                  </span>
                ) : isSpecialUser ? (
                  `Receive ₹${userConfig.price.toFixed(2)} INR directly credited to your dashboard balance for each correct captcha submission.`
                ) : (
                  `Receive ₹${userConfig.price.toFixed(2)} INR directly credited to your dashboard balance for each correct captcha submission based on VIP ${vipLevel}.`
                )}
              </p>
            </div>

            <div className="bg-slate-50 p-4 rounded-[20px] border border-slate-100 space-y-1">
              <p className="text-[9px] font-black uppercase text-slate-400">Characters & Format</p>
              <p className="text-xs font-bold text-slate-700 leading-relaxed">
                Captchas are alphanumeric and strictly case-insensitive. All alphabetic characters must be entered cleanly.
              </p>
            </div>

            <div className="bg-slate-50 p-4 rounded-[20px] border border-slate-100 space-y-1">
              <p className="text-[9px] font-black uppercase text-slate-400">Daily Session Limit</p>
              <p className="text-xs font-bold text-slate-700 leading-relaxed">
                {isDemoMode ? (
                  "Demo Mode offers unlimited sessions. Feel free to practice your typing accuracy and speed!"
                ) : isSpecialUser ? (
                  "Your daily volume limit is Unlimited."
                ) : (
                  `Your daily volume limit is ${userConfig.max === Infinity ? 'Unlimited' : `${userConfig.max} session submissions`} according to VIP Level ${vipLevel}.`
                )}
              </p>
            </div>
          </div>

          {isDemoMode ? (
            <div className="bg-indigo-50 border border-indigo-100 p-5 rounded-[24px] space-y-2">
              <p className="text-[10px] font-black text-indigo-700 uppercase flex items-center gap-1.5">
                <Sparkles size={12} /> Practice Session Active
              </p>
              <p className="text-[10px] text-indigo-600/90 font-bold leading-relaxed uppercase">
                You are playing in Demo Mode! Earn simulated ₹7.00 INR per correct solve. To start earning real withdrawable money, buy a plan with a minimum price of ₹599.
              </p>
            </div>
          ) : isSpecialUser ? (
            <div className="bg-emerald-50 border border-emerald-100 p-5 rounded-[24px] space-y-2">
              <p className="text-[10px] font-black text-emerald-700 uppercase flex items-center gap-1.5">
                <Sparkles size={12} /> Unlimited Captcha Job Activated
              </p>
              <p className="text-[10px] text-emerald-600/90 font-bold leading-relaxed uppercase">
                Your account is activated for the Part-Time Captcha Job, qualifying for ₹{userConfig.price.toFixed(2)} rewards per solve with unlimited daily volume!
              </p>
            </div>
          ) : (
            <div className="bg-blue-50 border border-blue-100 p-5 rounded-[24px] space-y-2">
              <p className="text-[10px] font-black text-blue-700 uppercase flex items-center gap-1.5">
                <Sparkles size={12} /> Active VIP {vipLevel} Status
              </p>
              <p className="text-[10px] text-blue-600/90 font-bold leading-relaxed uppercase">
                You are currently registered as a VIP {vipLevel} active typist, qualifying for ₹{userConfig.price.toFixed(2)} rewards per solve!
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
