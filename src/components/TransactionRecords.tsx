import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ChevronLeft, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Trophy,
  History,
  TrendingUp,
  CreditCard,
  Copy,
  Sparkles
} from 'lucide-react';
import { useApp } from '../lib/store';
import { WithdrawalStatus, DepositStatus } from '../types';

interface TransactionRecordsProps {
  onBack: () => void;
  initialTab?: 'all' | 'recharge' | 'withdraw';
}

export function TransactionRecords({ onBack, initialTab = 'all' }: TransactionRecordsProps) {
  const { withdrawalRequests, depositRequests, currentUser, getVipInfo } = useApp();
  const [activeTab, setActiveTab] = useState<'all' | 'recharge' | 'withdraw'>(initialTab);
  
  const currentVip = getVipInfo();

  const filteredWithdrawals = (withdrawalRequests || []).filter(r => r.userId === currentUser?.id);
  const filteredDeposits = (depositRequests || []).filter(r => r.userId === currentUser?.id);
  const filteredIncome = (currentUser?.transactions || []).filter(t => 
    t.type === 'INCOME' || 
    t.type === 'GIFT_TRANSFER' ||
    t.category === 'Promo' || 
    t.category === 'Weekly Bonus' || 
    t.category === 'Monthly Bonus' || 
    t.category === 'Income' ||
    t.category === 'Bonus' ||
    t.category === 'Adjustment'
  );

  const allRecords = [
    ...filteredWithdrawals.map(r => ({ ...r, type: 'WITHDRAWAL' })),
    ...filteredDeposits.map(r => ({ ...r, type: 'DEPOSIT' })),
    ...filteredIncome.map(t => ({ ...t, type: t.type === 'GIFT_TRANSFER' ? 'GIFT_TRANSFER' : 'INCOME_BONUS', status: 'SUCCESS' }))
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const recordsToShow = activeTab === 'all' 
    ? allRecords 
    : activeTab === 'recharge'
      ? filteredDeposits.map(r => ({ ...r, type: 'DEPOSIT' }))
      : filteredWithdrawals.map(r => ({ ...r, type: 'WITHDRAWAL' }));

  return (
    <div className="flex flex-col h-full bg-[#FCFCFC]">
      {/* Header */}
      <div className="flex items-center gap-6 px-6 py-8">
        <button 
          onClick={onBack}
          className="p-3 bg-white border border-slate-100 rounded-[20px] shadow-sm text-slate-900"
        >
          <ChevronLeft size={20} />
        </button>
        <h2 className="text-xl font-black text-slate-900 tracking-tight">Transaction Records</h2>
      </div>

      {/* Tabs */}
      <div className="px-6 mb-8">
        <div className="bg-[#F4F4F4] p-1.5 rounded-[24px] flex items-center shadow-inner overflow-x-auto no-scrollbar">
          <button 
            onClick={() => setActiveTab('all')}
            className={`flex-1 min-w-[70px] py-3 rounded-[20px] text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'all' ? 'bg-[#5B21B6] text-white shadow-lg' : 'text-slate-400'}`}
          >
            All
          </button>
          <button 
            onClick={() => setActiveTab('recharge')}
            className={`flex-1 min-w-[70px] py-3 rounded-[20px] text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'recharge' ? 'bg-[#5B21B6] text-white shadow-lg' : 'text-slate-400'}`}
          >
            Recharge
          </button>
          <button 
            onClick={() => setActiveTab('withdraw')}
            className={`flex-1 min-w-[70px] py-3 rounded-[20px] text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === 'withdraw' ? 'bg-[#5B21B6] text-white shadow-lg' : 'text-slate-400'}`}
          >
            Withdraw
          </button>
        </div>
      </div>

      {/* Records List */}
      <div className="flex-1 overflow-y-auto px-6 space-y-4 pb-24">
        {recordsToShow.length === 0 ? (
          <div className="text-center py-20 px-10">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto text-slate-200 mb-4">
              <History size={32} />
            </div>
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-300 italic">No records found</p>
          </div>
        ) : (
          recordsToShow.map((item: any) => (
            <div key={item.id} className="bg-white rounded-[32px] p-6 shadow-sm border border-slate-50 relative overflow-hidden group">
              <div className="flex items-start gap-4 mb-6">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                  item.type === 'WITHDRAWAL' ? 'bg-rose-500 text-white' : 
                  item.type === 'DEPOSIT' ? 'bg-emerald-500 text-white' : 
                  item.type === 'GIFT_TRANSFER' ? 'bg-amber-500 text-white' :
                  'bg-[#5B21B6] text-white'
                }`}>
                  {item.type === 'WITHDRAWAL' ? <ArrowUpRight size={20} /> : 
                   item.type === 'DEPOSIT' ? <ArrowDownLeft size={20} /> : 
                   item.type === 'GIFT_TRANSFER' ? <Sparkles size={20} /> :
                   <TrendingUp size={20} />}
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-black text-[#5B21B6] tracking-tight flex items-center gap-2">
                    {item.type === 'WITHDRAWAL' ? 'Withdrawal' : 
                     item.type === 'DEPOSIT' ? 'Recharge' : 
                     item.type === 'GIFT_TRANSFER' ? 'Gift Transfer' :
                     (item.category === 'Adjustment' ? 'System Credit' : (item.category || 'Income'))}
                    {item.type === 'WITHDRAWAL' && (
                      <span className="bg-emerald-50 text-emerald-600 text-[10px] px-2 py-0.5 rounded-md border border-emerald-100">VIP-{currentVip.level}</span>
                    )}
                  </h3>
                  {item.description && (
                    <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">{item.description}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-300 mb-2">AMOUNT</p>
                  <p className={`text-2xl font-serif font-black italic shadow-sm ${item.type === 'WITHDRAWAL' ? 'text-rose-500' : 'text-emerald-600'}`}>
                    {item.type === 'WITHDRAWAL' ? '-' : '+'}₹{item.amount.toLocaleString()}.00
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-300 mb-2">DATE</p>
                  <p className="text-[10px] font-black text-slate-900 uppercase tracking-tight">
                    {new Date(item.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} {new Date(item.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
                  </p>
                </div>
              </div>

              {item.type !== 'INCOME_BONUS' && item.type !== 'GIFT_TRANSFER' ? (
                <div className="mt-8 pt-6 border-t border-slate-50 flex items-center justify-between">
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center gap-2">
                         <p className="text-[10px] font-mono text-slate-300 tracking-widest font-black uppercase">Order: {(item.type === 'WITHDRAWAL' ? 'W' : 'D')}{item.id.replace(/\D/g, '').slice(0, 10)}</p>
                         <button 
                           onClick={() => {
                             navigator.clipboard.writeText(`${(item.type === 'WITHDRAWAL' ? 'W' : 'D')}${item.id.replace(/\D/g, '').slice(0, 10)}`);
                             alert('Order ID copied!');
                           }}
                           className="p-1.5 bg-slate-50 rounded-lg text-slate-400 hover:text-slate-900 transition-colors"
                         >
                           <Copy size={12} />
                         </button>
                      </div>
                      {item.type === 'WITHDRAWAL' && (
                        <p className="text-[9px] font-black uppercase tracking-widest text-[#5B21B6]">Actual Received: ₹{(item.receivedAmount || item.amount)?.toLocaleString() || 0}.00</p>
                      )}
                    </div>
                  </div>
                  <span className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] shadow-sm ${
                    (item.status === 'SUCCESS' || item.status === DepositStatus.SUCCESS || item.status === WithdrawalStatus.SUCCESS)
                      ? 'bg-emerald-500 text-white' 
                      : (item.status === WithdrawalStatus.BANK_PROCESSING)
                        ? 'bg-indigo-600 text-white'
                        : (item.status === 'REJECTED' || item.status === 'FAILED' || item.status === WithdrawalStatus.REJECTED || item.status === WithdrawalStatus.FAILED) 
                          ? 'bg-rose-500 text-white' 
                          : 'bg-[#F4F4F4] text-slate-400'
                  }`}>
                    {item.status === WithdrawalStatus.BANK_PROCESSING ? 'Bank Processing' : item.status}
                  </span>
                </div>
              ) : (
                <div className="mt-8 pt-6 border-t border-slate-50 flex items-center justify-between">
                  <span className="text-[10px] font-black text-slate-300 uppercase tracking-[0.2em]">Transaction ID: {item.id.slice(0, 8)}</span>
                  <span className="px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] shadow-sm bg-emerald-500 text-white">
                    COMPLETED
                  </span>
                </div>
              )}

              {item.type === 'WITHDRAWAL' && (
                <div className="mt-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest leading-relaxed italic">
                    {item.status === WithdrawalStatus.PENDING && "Waiting for admin review."}
                    {item.status === WithdrawalStatus.PROCESSING && "Your request is currently being processed."}
                    {item.status === WithdrawalStatus.BANK_PROCESSING && "Note: Withdraw has been approved, the bank is processing."}
                    {item.status === WithdrawalStatus.SUCCESS && "Your withdrawal request successfully approved please check your bank balance."}
                    {item.status === WithdrawalStatus.FAILED && "Maybe your bank information is incorrect please check submit again."}
                    {item.status === WithdrawalStatus.REJECTED && item.rejectionReason && `Reason: ${item.rejectionReason}`}
                    {item.status === WithdrawalStatus.REJECTED && !item.rejectionReason && "Request rejected. Amount not returned."}
                  </p>
                </div>
              )}

              <div className="absolute bottom-0 right-0 w-32 h-1.5 bg-rose-500/20 translate-x-8 -translate-y-4 rotate-45"></div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
