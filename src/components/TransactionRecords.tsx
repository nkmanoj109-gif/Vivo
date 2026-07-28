import React, { useState } from 'react';
import { 
  ArrowLeft,
  History,
  Copy
} from 'lucide-react';
import { useApp } from '../lib/store';

interface TransactionRecordsProps {
  onBack: () => void;
  initialTab?: 'all' | 'recharge' | 'withdraw';
}

export function TransactionRecords({ onBack, initialTab = 'all' }: TransactionRecordsProps) {
  const { withdrawalRequests, depositRequests, currentUser } = useApp();
  const [activeTab, setActiveTab] = useState<'all' | 'recharge' | 'withdraw'>(initialTab);

  const getSafeTime = (date: any): number => {
    if (!date) return 0;
    if (typeof date === 'object') {
      if (typeof date.seconds === 'number') return date.seconds * 1000;
      if (typeof date.toDate === 'function') {
        try {
          return date.toDate().getTime();
        } catch (e) {}
      }
    }
    const val = new Date(date).getTime();
    return isNaN(val) ? 0 : val;
  };

  const formatCustomDate = (dateVal: any) => {
    const d = new Date(getSafeTime(dateVal));
    if (isNaN(d.getTime())) return '';
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const seconds = String(d.getSeconds()).padStart(2, '0');
    return `${day}-${month}-${year} ${hours}:${minutes}:${seconds}`;
  };

  const getSerialNumber = (item: any) => {
    if (item.id && (item.id.startsWith('W-') || item.type === 'WITHDRAWAL')) {
      return item.id;
    }
    if (item.serialNumber) return item.serialNumber;
    // Generate a stable long numeric serial number starting with 112 from item id and date block
    const hash = item.id ? item.id.split('').reduce((acc: number, char: string) => acc + char.charCodeAt(0), 112) : 112;
    const time = getSafeTime(item.date) || 1716911167790;
    const baseNum = `${hash}${time}`.replace(/[^0-9]/g, '');
    return '112' + baseNum.padEnd(15, '1').slice(0, 15);
  };

  // Only real withdrawals are shown now
  const filteredWithdrawals: any[] = (withdrawalRequests || [])
    .filter(r => r.userId === currentUser?.id)
    .map(r => ({ ...r, type: 'WITHDRAWAL' }))
    .sort((a: any, b: any) => getSafeTime(b.date) - getSafeTime(a.date));

  const filteredDeposits: any[] = Array.from(
    new Map(
      (depositRequests || [])
        .filter(r => r.userId === currentUser?.id)
        .map(r => [r.id, r])
    ).values()
  ).sort((a: any, b: any) => getSafeTime(b.date) - getSafeTime(a.date));

  const filteredIncome: any[] = (currentUser?.transactions || [])
    .filter(t => 
      t.type === 'INCOME' || 
      t.type === 'GIFT_TRANSFER' ||
      t.type === 'REDEEM_GIFT' ||
      t.type === 'WHEEL_SPIN' ||
      t.type === 'REFERRAL_COMMISSION' ||
      t.type === 'ADMIN_ADJUSTMENT' ||
      [
        'Promo', 'Weekly Bonus', 'Monthly Bonus', 'Income', 'Bonus', 
        'Adjustment', 'Referral', 'Game', 'System', 'System Credit', 
        'Notification', 'Notification Income', 'Notification Claim'
      ].includes(t.category) ||
      (t.amount > 0 && t.type !== 'INVESTMENT' && t.type !== 'SPIN_PURCHASE' && t.type !== 'BUDGET_SPEND')
    )
    .sort((a, b) => getSafeTime(b.date) - getSafeTime(a.date));

  const allRecords: any[] = [
    ...filteredWithdrawals.map((r: any) => ({ ...r, type: 'WITHDRAWAL' })),
    ...filteredDeposits.map((r: any) => ({ ...r, type: 'DEPOSIT' })),
    ...filteredIncome.map((t: any) => ({ 
      ...t, 
      type: t.type === 'GIFT_TRANSFER' ? 'GIFT_TRANSFER' : 'INCOME_BONUS', 
      status: 'SUCCESS' 
    }))
  ].sort((a: any, b: any) => getSafeTime(b.date) - getSafeTime(a.date));

  const recordsToShow: any[] = activeTab === 'all' 
    ? allRecords 
    : activeTab === 'recharge'
      ? filteredDeposits.map((r: any) => ({ ...r, type: 'DEPOSIT' }))
      : filteredWithdrawals.map((r: any) => ({ ...r, type: 'WITHDRAWAL' }));

  return (
    <div className="fixed inset-0 z-[100] bg-[#F8F9FB] flex flex-col">
      {/* Header matching screenshot design exactly */}
      <div className="flex items-center gap-4 px-4 py-4.5 bg-white border-b border-gray-100">
        <button 
          onClick={onBack}
          className="p-1.5 hover:bg-slate-50 active:scale-95 rounded-full transition-all text-gray-800"
          title="Back"
        >
          <ArrowLeft size={22} strokeWidth={2.5} />
        </button>
        <h2 className="text-[17px] font-bold text-gray-900 tracking-tight leading-none">
          {activeTab === 'withdraw' ? 'Withdraw Record' : activeTab === 'recharge' ? 'Recharge Record' : 'Transaction Records'}
        </h2>
      </div>

      {/* Tabs list (only shown if initialTab is 'all' to ensure specialized pages match screenshot exactly) */}
      {initialTab === 'all' && (
        <div className="px-6 mb-6 mt-4">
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
      )}

      {/* Records List container */}
      <div className="flex-1 overflow-y-auto px-4.5 py-5.5 space-y-4 pb-24">
        {recordsToShow.length === 0 ? (
          <div className="text-center py-20 px-10">
            <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto text-slate-200 mb-4 shadow-sm border border-slate-100">
              <History size={32} />
            </div>
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-slate-400">No records found</p>
          </div>
        ) : (
          recordsToShow.map((item: any, idx: number) => {
            const isWithdrawal = item.type === 'WITHDRAWAL';
            const isDeposit = item.type === 'DEPOSIT';
            const isIncome = !isWithdrawal && !isDeposit;

            // Calculate actual received USDT
            const actualReceivedUsdt = (isWithdrawal && item.payoutMethod === 'USDT' && item.usdtAmount && item.amount && item.receivedAmount)
              ? (item.usdtAmount * (item.receivedAmount / item.amount))
              : (isWithdrawal && item.payoutMethod === 'USDT' ? item.usdtAmount : undefined);

            const formattedReceivedUsdt = typeof actualReceivedUsdt === 'number' && !isNaN(actualReceivedUsdt)
              ? actualReceivedUsdt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
              : (item.usdtAmount ? item.usdtAmount.toFixed(2) : '');

            // Determine status text and background color
            let statusText = 'Success';
            let statusBg = 'bg-[#10C872]'; // Beautiful vibrant green

            const rawStatus = (item.status || '').toUpperCase();
            if (rawStatus === 'SUCCESS' || rawStatus === 'APPROVED' || rawStatus === 'VALIDATED') {
              statusText = 'Success';
              statusBg = 'bg-[#10C872]';
            } else if (rawStatus === 'BANK_PROCESSING' || rawStatus === 'PROCESSING') {
              statusText = 'Processing';
              statusBg = 'bg-blue-600';
            } else if (rawStatus === 'REJECTED' || rawStatus === 'DECLINED') {
              statusText = 'Rejected';
              statusBg = 'bg-red-600';
            } else if (rawStatus === 'FAILED') {
              statusText = 'Failed';
              statusBg = 'bg-rose-500';
            } else if (rawStatus === 'PENDING') {
              statusText = 'Pending';
              statusBg = 'bg-amber-500';
            } else if (isIncome) {
              statusText = 'Success';
              statusBg = 'bg-[#10C872]';
            } else {
              statusText = item.status ? (item.status.charAt(0).toUpperCase() + item.status.slice(1).toLowerCase()) : 'Pending';
              statusBg = 'bg-amber-500';
            }

            // Get printable serial number
            const serialNum = getSerialNumber(item);
            const amountVal = isWithdrawal ? (item.receivedAmount ?? item.amount) : item.amount;

            return (
              <div 
                key={`${item.type}-${item.id || idx}`} 
                className="bg-white rounded-[20px] p-5 shadow-[0_2px_12px_rgba(0,0,0,0.015)] border border-slate-100/70 flex items-center justify-between"
              >
                {/* Left Side: Order details */}
                <div className="space-y-1.5 text-left">
                  <div className="text-[14.5px] font-bold text-gray-900 tracking-tight">
                    SN {serialNum}
                  </div>
                  
                  {isWithdrawal && item.payoutMethod === 'USDT' && item.usdtAmount ? (
                    <div className="space-y-1">
                      <div className="text-[13px] text-slate-400">
                        Amount: <span className="text-[#1070F7] font-bold text-[15px] ml-1.5">{formattedReceivedUsdt} USDT</span>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Applied USDT: {item.usdtAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </div>
                    </div>
                  ) : (
                    <div className="text-[13.5px] text-slate-400 font-medium">
                      Amount: <span className="text-[#1070F7] font-bold text-[16px] ml-1.5">
                        {/* No currency symbol for withdrawals, strictly matching screenshot */}
                        {isWithdrawal ? amountVal.toLocaleString() : `₹${amountVal.toLocaleString()}`}
                      </span>
                    </div>
                  )}

                  <div className="text-[11px] text-slate-400 font-normal mt-1 tracking-tight">
                    {formatCustomDate(item.date)}
                  </div>
                </div>

                {/* Right Side: Centered Status Pill Badge */}
                <div>
                  <span className={`inline-block px-4 py-1.5 rounded-full text-[12px] font-medium text-white shadow-sm tracking-wide ${statusBg}`}>
                    {statusText}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
