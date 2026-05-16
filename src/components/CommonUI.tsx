import React from 'react';

export const renderHistoryStatus = (status: string) => {
  switch (status.toUpperCase()) {
    case 'PENDING': return <span className="px-5 py-2 bg-slate-50 text-vivo-blue/60 rounded-full text-[9px] font-black uppercase tracking-[0.3em] border border-slate-100 shadow-sm italic">Pending Review</span>;
    case 'PROCESSING': return <span className="px-5 py-2 bg-blue-50 text-vivo-blue rounded-full text-[9px] font-black uppercase tracking-[0.3em] border border-blue-100 shadow-sm animate-pulse">Syncing...</span>;
    case 'SUCCESS': return <span className="px-5 py-2 bg-vivo-gradient text-white rounded-full text-[9px] font-black uppercase tracking-[0.3em] border-transparent shadow-lg shadow-blue-500/20 animate-soft-pulse">Settled</span>;
    case 'REJECTED': 
    case 'FAILED': return <span className="px-5 py-2 bg-rose-50 text-rose-500 rounded-full text-[9px] font-black uppercase tracking-[0.3em] border border-rose-100 shadow-sm italic">Rejected</span>;
    default: return <span className="px-5 py-2 bg-slate-50 text-slate-400 rounded-full text-[9px] font-black uppercase tracking-[0.3em] border border-slate-100">{status}</span>;
  }
};
