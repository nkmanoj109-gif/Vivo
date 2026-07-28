import React, { useState } from 'react';
import { 
  TrendingUp, 
  ShieldCheck, 
  Users, 
  Gift, 
  Sparkles, 
  Lock, 
  ChevronDown, 
  ChevronUp, 
  Clock, 
  ArrowUpRight,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { User, Transaction, TransactionType } from '../types';

interface EarningsBreakdownCardProps {
  currentUser: User | null;
}

export function EarningsBreakdownCard({ currentUser }: EarningsBreakdownCardProps) {
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  if (!currentUser) return null;

  const txs = currentUser.transactions || [];

  let capEarn = 0;
  let refEarn = 0;
  let devEarn = 0;
  let bonEarn = 0;

  const capList: Transaction[] = [];
  const refList: Transaction[] = [];
  const devList: Transaction[] = [];
  const bonList: Transaction[] = [];

  txs.forEach(t => {
    if (t.amount <= 0) return; // Only process actual balance gains
    if (t.type === TransactionType.DEPOSIT) return; // Ignore deposit additions (self-funded)

    const catLower = t.category?.toLowerCase() || '';
    const descLower = t.description?.toLowerCase() || '';
    const typeStr = t.type;

    // 1. Captcha Typing Job
    if (catLower === 'captcha job' || descLower.includes('captcha')) {
      capEarn += t.amount;
      capList.push(t);
    }
    // 2. Referral & Team Commission
    else if (
      typeStr === TransactionType.REFERRAL_COMMISSION || 
      catLower === 'referral' || 
      descLower.includes('referral') || 
      descLower.includes('commission')
    ) {
      refEarn += t.amount;
      refList.push(t);
    }
    // 3. Bonuses, Promo Codes, Wheel Spins, Admin Adjustments, Gifts
    else if (
      catLower === 'bonus' || 
      catLower === 'weekly bonus' || 
      catLower === 'monthly bonus' || 
      catLower === 'promo' || 
      typeStr === TransactionType.WHEEL_SPIN || 
      typeStr === TransactionType.REDEEM_GIFT ||
      typeStr === TransactionType.GIFT_TRANSFER ||
      typeStr === TransactionType.ADMIN_ADJUSTMENT ||
      descLower.includes('check-in') ||
      descLower.includes('bonus') ||
      descLower.includes('gift') ||
      descLower.includes('promo') ||
      descLower.includes('lucky') ||
      descLower.includes('wheel')
    ) {
      bonEarn += t.amount;
      bonList.push(t);
    }
    // 4. Device Yield / Investment Returns
    else if (
      typeStr === TransactionType.INCOME || 
      catLower === 'income' || 
      descLower.includes('yield') || 
      descLower.includes('device') || 
      descLower.includes('purifier')
    ) {
      devEarn += t.amount;
      devList.push(t);
    }
    // Catch any other positive income as bonus/adjustment
    else {
      bonEarn += t.amount;
      bonList.push(t);
    }
  });

  const captchaTotal = Math.round(capEarn * 100) / 100;
  const referralTotal = Math.round(refEarn * 100) / 100;
  const bonusTotal = Math.round(bonEarn * 100) / 100;
  const deviceTotal = Math.round(devEarn * 100) / 100;

  const totalCombined = Math.round((captchaTotal + referralTotal + bonusTotal + deviceTotal) * 100) / 100;

  // Percentage calculations
  const pctDevice = totalCombined > 0 ? (deviceTotal / totalCombined) * 100 : 0;
  const pctCaptcha = totalCombined > 0 ? (captchaTotal / totalCombined) * 100 : 0;
  const pctReferral = totalCombined > 0 ? (referralTotal / totalCombined) * 100 : 0;
  const pctBonus = totalCombined > 0 ? (bonusTotal / totalCombined) * 100 : 0;

  const categories = [
    {
      id: 'device',
      name: 'Plan Yield / Device Cashflow',
      total: deviceTotal,
      percentage: pctDevice,
      icon: <TrendingUp size={16} className="text-emerald-600" />,
      bgIcon: 'bg-emerald-50 border-emerald-100/50 text-emerald-600',
      progressBarColor: 'bg-emerald-500',
      badgeColor: 'bg-emerald-50 text-emerald-600 border border-emerald-100',
      list: devList,
      description: 'Earnings produced hourly by water purifier units & premium investment devices.'
    },
    {
      id: 'captcha',
      name: 'Captcha Typing Job',
      total: captchaTotal,
      percentage: pctCaptcha,
      icon: <ShieldCheck size={16} className="text-sky-600" />,
      bgIcon: 'bg-sky-50 border-sky-100/50 text-sky-600',
      progressBarColor: 'bg-sky-500',
      badgeColor: 'bg-sky-50 text-sky-600 border border-sky-100',
      list: capList,
      description: 'Income credited directly for typing correct Captchas in part-time jobs.'
    },
    {
      id: 'referral',
      name: 'Referral & Commission',
      total: referralTotal,
      percentage: pctReferral,
      icon: <Users size={16} className="text-indigo-600" />,
      bgIcon: 'bg-indigo-50 border-indigo-100/50 text-indigo-600',
      progressBarColor: 'bg-indigo-500',
      badgeColor: 'bg-indigo-50 text-indigo-600 border border-indigo-100',
      list: refList,
      description: 'L1, L2, and L3 agency team commissions and recursive invite rewards.'
    },
    {
      id: 'bonus',
      name: 'Bonuses, Spins & Promos',
      total: bonusTotal,
      percentage: pctBonus,
      icon: <Gift size={16} className="text-amber-600" />,
      bgIcon: 'bg-amber-50 border-amber-100/50 text-amber-600',
      progressBarColor: 'bg-amber-500',
      badgeColor: 'bg-amber-50 text-amber-600 border border-amber-100',
      list: bonList,
      description: 'Rewards from daily sign-ins, VIP weekly/monthly bonuses, lucky wheel spins, and special codes.'
    }
  ];

  const handleToggleCategory = (catId: string) => {
    if (expandedCategory === catId) {
      setExpandedCategory(null);
    } else {
      setExpandedCategory(catId);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      id="earnings-breakdown-card"
      className="bg-white border border-slate-100 rounded-[32px] p-6 sm:p-7 shadow-md overflow-hidden relative"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Sparkles size={18} className="text-blue-500 shrink-0" />
          <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider font-sans">
            Earnings Stream Monitor
          </h3>
        </div>
        <span className="text-[10px] font-black uppercase text-emerald-500 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100/50">
          Live Audit
        </span>
      </div>

      <p className="text-xs text-slate-400 font-semibold mb-6 uppercase tracking-wider leading-relaxed">
        Total cumulative earnings categorized dynamically by financial origin.
      </p>

      {/* Modern High-End Highlight display */}
      <div className="bg-slate-50/50 border border-slate-100 rounded-[24px] p-5 mb-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <p className="text-[9px] font-black uppercase text-slate-400 tracking-widest gap-1 flex items-center">
            Cumulative Income
          </p>
          <p className="text-3xl font-black text-slate-900 tracking-tight mt-1 font-sans">
            ₹{totalCombined.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
        <div className="flex sm:justify-end items-center">
          <div className="text-left sm:text-right">
            <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest block mb-1">Audit status</span>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black text-emerald-600 bg-emerald-100/30 px-2.5 py-1 rounded-md border border-emerald-200/20 uppercase tracking-widest">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Verified Secure
            </span>
          </div>
        </div>
      </div>

      {/* Multi-layered segment bar representing allocation percent share */}
      <div className="space-y-2 mb-6">
        <div className="flex justify-between text-[10px] font-black uppercase text-slate-400 tracking-wider">
          <span>Allocation Weight</span>
          <span>% Share</span>
        </div>
        {totalCombined > 0 ? (
          <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden flex">
            {pctDevice > 0 && (
              <div 
                className="h-full bg-emerald-500 transition-all duration-500" 
                style={{ width: `${pctDevice}%` }} 
                title={`Device Yield: ${pctDevice.toFixed(1)}%`}
              />
            )}
            {pctCaptcha > 0 && (
              <div 
                className="h-full bg-sky-500 transition-all duration-500 border-l border-white/20" 
                style={{ width: `${pctCaptcha}%` }} 
                title={`Captcha Job: ${pctCaptcha.toFixed(1)}%`}
              />
            )}
            {pctReferral > 0 && (
              <div 
                className="h-full bg-indigo-500 transition-all duration-500 border-l border-white/20" 
                style={{ width: `${pctReferral}%` }} 
                title={`Referral: ${pctReferral.toFixed(1)}%`}
              />
            )}
            {pctBonus > 0 && (
              <div 
                className="h-full bg-amber-500 transition-all duration-500 border-l border-white/20" 
                style={{ width: `${pctBonus}%` }} 
                title={`Bonuses: ${pctBonus.toFixed(1)}%`}
              />
            )}
          </div>
        ) : (
          <div className="w-full h-2.5 rounded-full bg-slate-100" />
        )}
      </div>

      {/* Accordion Categorized Rows */}
      <div className="space-y-3 font-sans">
        {categories.map((cat) => {
          const isExpanded = expandedCategory === cat.id;

          return (
            <div 
              key={cat.id} 
              className={`rounded-[20px] border transition-all overflow-hidden ${
                isExpanded 
                  ? 'bg-slate-50/50 border-slate-200 shadow-sm' 
                  : 'bg-white border-slate-100 hover:border-slate-200/50'
              }`}
            >
              {/* Category selector row */}
              <button
                type="button"
                onClick={() => handleToggleCategory(cat.id)}
                className="w-full p-4 flex items-center justify-between text-left focus:outline-none transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center border shrink-0 ${cat.bgIcon}`}>
                    {cat.icon}
                  </div>
                  <div className="min-w-0 pr-2">
                    <p className="text-xs font-black text-slate-800 leading-none uppercase tracking-wide truncate">
                      {cat.name}
                    </p>
                    <p className="text-[10px] text-slate-400 font-bold uppercase mt-1 leading-none tracking-wider">
                      {cat.percentage.toFixed(1)}% weight allocation
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <p className="text-sm font-black text-slate-900 tracking-tight">
                      ₹{cat.total.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                  <div>
                    {isExpanded ? (
                      <ChevronUp size={16} className="text-slate-400" />
                    ) : (
                      <ChevronDown size={16} className="text-slate-400" />
                    )}
                  </div>
                </div>
              </button>

              {/* Sub-Panel for details */}
              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <div className="border-t border-slate-200/60 p-4 bg-white/75 space-y-3">
                      <p className="text-[11px] text-slate-500 font-semibold leading-relaxed uppercase flex gap-1 items-start bg-slate-50 px-3 py-2 rounded-lg border border-slate-100/50">
                        <Info size={11} className="text-slate-400 shrink-0 mt-0.5" />
                        <span>{cat.description}</span>
                      </p>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-[9px] font-black uppercase text-slate-400 tracking-widest">
                          <span>Recent Activity History</span>
                          <span>Value</span>
                        </div>

                        {cat.list.length > 0 ? (
                          <div className="divide-y divide-slate-50 max-h-44 overflow-y-auto pr-1">
                            {cat.list.slice(0, 5).map((item, idx) => (
                              <div key={item.id || idx} className="py-2.5 flex items-center justify-between gap-4 text-xs font-sans">
                                <div className="min-w-0">
                                  <p className="font-bold text-slate-800 leading-tight uppercase truncate">
                                    {item.description || item.category}
                                  </p>
                                  <p className="text-[9px] text-slate-400 font-bold uppercase mt-1 flex items-center gap-1.5 leading-none">
                                    <Clock size={10} className="text-slate-300" />
                                    {new Date(item.date).toLocaleDateString(undefined, {
                                      month: 'short',
                                      day: 'numeric',
                                      hour: '2-digit',
                                      minute: '2-digit'
                                    })}
                                  </p>
                                </div>
                                <span className="font-bold text-emerald-600 shrink-0 text-right leading-none">
                                  +₹{item.amount.toLocaleString(undefined, { minimumFractionDigits: 1 })}
                                </span>
                              </div>
                            ))}
                            {cat.list.length > 5 && (
                              <div className="py-2 text-center">
                                <span className="text-[10px] font-black text-[#1d6eed] uppercase tracking-wider">
                                  + {cat.list.length - 5} More Transactions
                                </span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="text-center py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest border border-dashed border-slate-100 rounded-xl leading-none">
                            No ledger recordings yet
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
