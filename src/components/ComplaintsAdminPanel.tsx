import React from "react";
import { 
  useApp 
} from "../lib/store";
import { 
  Search, 
  Filter, 
  Trash2, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Sparkles, 
  Smartphone, 
  Eye, 
  User, 
  AlertCircle,
  FileText,
  MessageSquare,
  ChevronRight
} from "lucide-react";
import { useNotifications } from "./NotificationCenter";

export function ComplaintsAdminPanel() {
  const { 
    complaints = [], 
    updateComplaintStatus, 
    deleteComplaint,
    allUsers = [] 
  } = useApp();

  const { addToast } = useNotifications();

  // Search & Filter State
  const [searchTerm, setSearchTerm] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"ALL" | "PENDING" | "RESOLVED" | "REJECTED">("ALL");
  const [typeFilter, setTypeFilter] = React.useState<"ALL" | "DEPOSIT" | "WITHDRAWAL" | "BONUS" | "APP">("ALL");
  
  // Selected complaint for action / modal
  const [activeComplaintId, setActiveComplaintId] = React.useState<string | null>(null);
  const [adminRemarks, setAdminRemarks] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  
  // Image viewer modal state
  const [zoomedImage, setZoomedImage] = React.useState<string | null>(null);

  // Statistics
  const totalCount = complaints.length;
  const pendingCount = complaints.filter(c => c.status === "PENDING").length;
  const resolvedCount = complaints.filter(c => c.status === "RESOLVED").length;
  const rejectedCount = complaints.filter(c => c.status === "REJECTED").length;

  // Filtered list
  const filteredComplaints = complaints.filter(c => {
    const matchesSearch = 
      c.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.userPhone?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.depositUtr && c.depositUtr.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (c.withdrawalOrderId && c.withdrawalOrderId.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesStatus = statusFilter === "ALL" || c.status === statusFilter;
    const matchesType = typeFilter === "ALL" || c.type === typeFilter;

    return matchesSearch && matchesStatus && matchesType;
  });

  const selectedComplaint = complaints.find(c => c.id === activeComplaintId);

  const handleAction = async (status: "RESOLVED" | "REJECTED") => {
    if (!activeComplaintId) return;
    setIsSubmitting(true);
    try {
      const res = await updateComplaintStatus(activeComplaintId, status, adminRemarks.trim() || undefined);
      if (res.success) {
        addToast({
          id: Math.random().toString(),
          title: "Complaint Updated",
          message: `Complaint #${activeComplaintId} has been successfully marked as ${status}.`,
          type: "success",
          duration: 4000
        });
        // Reset action states
        setActiveComplaintId(null);
        setAdminRemarks("");
      } else {
        addToast({
          id: Math.random().toString(),
          title: "Update Failed",
          message: res.error || "Failed to update complaint status.",
          type: "error",
          duration: 4000
        });
      }
    } catch (err: any) {
      addToast({
        id: Math.random().toString(),
        title: "System Error",
        message: err?.message || "An unexpected error occurred.",
        type: "error",
        duration: 4000
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(`Are you sure you want to permanently delete complaint #${id}?`)) return;
    try {
      await deleteComplaint(id);
      addToast({
        id: Math.random().toString(),
        title: "Complaint Deleted",
        message: `Complaint #${id} was deleted from database.`,
        type: "success",
        duration: 3000
      });
      if (activeComplaintId === id) {
        setActiveComplaintId(null);
      }
    } catch (err: any) {
      addToast({
        id: Math.random().toString(),
        title: "Delete Failed",
        message: err?.message || "Could not delete complaint.",
        type: "error",
        duration: 3000
      });
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 text-gray-900" id="complaints-admin-panel">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <AlertCircle className="text-rose-500" size={24} />
            User Complaints Manager
          </h1>
          <p className="text-xs text-slate-400 font-semibold mt-1 uppercase tracking-wider">
            Real-time feed of dispute claims, bonus queries, and app feedback
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-100/50">
            Live Feed Active
          </span>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total */}
        <div className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm space-y-1">
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Total Complaints</p>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-black text-slate-800">{totalCount}</span>
            <span className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-slate-50 border border-slate-100 text-slate-500">All Time</span>
          </div>
        </div>

        {/* Pending */}
        <div className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm space-y-1">
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Pending Action</p>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-black text-amber-600">{pendingCount}</span>
            <span className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-amber-50 border border-amber-100 text-amber-700 animate-pulse">Needs Review</span>
          </div>
        </div>

        {/* Resolved */}
        <div className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm space-y-1">
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Resolved</p>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-black text-emerald-600">{resolvedCount}</span>
            <span className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-emerald-50 border border-emerald-100 text-emerald-700">Settled</span>
          </div>
        </div>

        {/* Rejected */}
        <div className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm space-y-1">
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Rejected</p>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-black text-rose-600">{rejectedCount}</span>
            <span className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-rose-50 border border-rose-100 text-rose-700">Declined</span>
          </div>
        </div>
      </div>

      {/* Main Workspace Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left Side: Search & Filter controls + List */}
        <div className="xl:col-span-8 space-y-4">
          <div className="bg-white border border-slate-100 rounded-3xl p-5 shadow-[0_2px_12px_rgba(0,0,0,0.015)] space-y-4">
            
            {/* Filtering Controls */}
            <div className="flex flex-col lg:flex-row gap-3.5">
              {/* Search Bar */}
              <div className="flex-1 relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  type="text"
                  placeholder="Search by Complaint ID, Phone, UTR, or Order ID..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full text-xs pl-10 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-xl focus:border-blue-300 outline-none font-medium text-slate-800"
                />
              </div>

              {/* Status Filter */}
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-100 p-1.5 rounded-xl">
                <Filter size={14} className="text-slate-400 ml-2" />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="bg-transparent border-none text-xs font-bold text-slate-600 outline-none pr-4 cursor-pointer"
                >
                  <option value="ALL">All Status</option>
                  <option value="PENDING">Pending</option>
                  <option value="RESOLVED">Resolved</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>

              {/* Type Filter */}
              <div className="flex items-center gap-2 bg-slate-50 border border-slate-100 p-1.5 rounded-xl">
                <Filter size={14} className="text-slate-400 ml-2" />
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as any)}
                  className="bg-transparent border-none text-xs font-bold text-slate-600 outline-none pr-4 cursor-pointer"
                >
                  <option value="ALL">All Types</option>
                  <option value="DEPOSIT">Deposit Claims</option>
                  <option value="WITHDRAWAL">Withdrawals</option>
                  <option value="BONUS">Bonus Claims</option>
                  <option value="APP">App Issues</option>
                </select>
              </div>
            </div>

            {/* Complaints List Table Container */}
            <div className="overflow-x-auto rounded-xl border border-slate-100">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100 text-slate-400 font-bold uppercase tracking-wider text-[9px]">
                    <th className="p-4">Complaint Info</th>
                    <th className="p-4">User Details</th>
                    <th className="p-4">Type</th>
                    <th className="p-4">Reference/Details</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredComplaints.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-16 text-center text-slate-400 font-medium">
                        <AlertCircle className="mx-auto mb-2 text-slate-300" size={32} />
                        No complaints match your search filters.
                      </td>
                    </tr>
                  ) : (
                    filteredComplaints.map((item) => {
                      const userObj = allUsers.find(u => u.id === item.userId);
                      return (
                        <tr 
                          key={item.id} 
                          onClick={() => {
                            setActiveComplaintId(item.id);
                            setAdminRemarks(item.adminRemarks || "");
                          }}
                          className={`hover:bg-slate-50/70 transition-all cursor-pointer ${
                            activeComplaintId === item.id ? "bg-blue-50/30 font-medium" : ""
                          }`}
                        >
                          {/* ID & Date */}
                          <td className="p-4 space-y-1">
                            <span className="font-bold text-slate-800 font-mono">#{item.id}</span>
                            <span className="text-[9px] text-slate-400 block font-semibold">
                              {new Date(item.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
                            </span>
                          </td>

                          {/* User details */}
                          <td className="p-4 space-y-0.5">
                            <p className="font-bold text-slate-800">{item.userPhone || "No Phone"}</p>
                            <p className="text-[9px] text-slate-400 truncate max-w-[120px] font-semibold">{userObj?.name || "No name"}</p>
                          </td>

                          {/* Type */}
                          <td className="p-4">
                            <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider flex items-center gap-1.5 w-fit ${
                              item.type === "DEPOSIT" ? "bg-emerald-50 text-emerald-600 border border-emerald-100/60" :
                              item.type === "WITHDRAWAL" ? "bg-blue-50 text-blue-600 border border-blue-100/60" :
                              item.type === "BONUS" ? "bg-purple-50 text-purple-600 border border-purple-100/60" :
                              "bg-rose-50 text-rose-600 border border-rose-100/60"
                            }`}>
                              {item.type === "DEPOSIT" && <ArrowDownLeft size={10} />}
                              {item.type === "WITHDRAWAL" && <ArrowUpRight size={10} />}
                              {item.type === "BONUS" && <Sparkles size={10} />}
                              {item.type === "APP" && <Smartphone size={10} />}
                              {item.type}
                            </span>
                          </td>

                          {/* Detail summary */}
                          <td className="p-4 text-[11px] max-w-[200px]">
                            {item.type === "DEPOSIT" && (
                              <div className="space-y-0.5">
                                <p className="font-bold text-slate-700">₹{item.depositAmount?.toLocaleString()}</p>
                                <p className="text-[10px] text-indigo-600 font-mono font-bold truncate">UTR: {item.depositUtr}</p>
                              </div>
                            )}
                            {item.type === "WITHDRAWAL" && (
                              <div className="space-y-0.5">
                                <p className="font-bold text-slate-700">₹{item.withdrawalAmount?.toLocaleString()}</p>
                                <p className="text-[10px] text-slate-400 truncate">OrderID: {item.withdrawalOrderId}</p>
                              </div>
                            )}
                            {item.type === "BONUS" && (
                              <p className="truncate text-slate-600">{item.bonusType?.replace("_", " ")} claim</p>
                            )}
                            {item.type === "APP" && (
                              <p className="truncate text-slate-600 font-bold text-[10px] text-rose-500 bg-rose-50 px-1.5 py-0.5 rounded w-fit">{item.appErrorType}</p>
                            )}
                          </td>

                          {/* Status */}
                          <td className="p-4">
                            <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${
                              item.status === "PENDING" ? "bg-amber-100 text-amber-800 border border-amber-200" :
                              item.status === "RESOLVED" ? "bg-emerald-100 text-emerald-800 border border-emerald-200" :
                              "bg-rose-100 text-rose-800 border border-rose-200"
                            }`}>
                              {item.status}
                            </span>
                          </td>

                          {/* Trash / Action trigger */}
                          <td className="p-4 text-right">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(item.id);
                              }}
                              className="p-1.5 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-lg transition-all active:scale-90"
                              title="Delete Complaint Log"
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Side: Interactive Action Workspace Panel */}
        <div className="xl:col-span-4">
          <div className="bg-white border border-slate-100 rounded-3xl p-5 shadow-[0_2px_12px_rgba(0,0,0,0.015)] sticky top-6 space-y-5">
            <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider pb-2.5 border-b border-slate-100 flex items-center gap-2">
              <FileText size={16} className="text-blue-500" />
              Complaint Action Workspace
            </h3>

            {!selectedComplaint ? (
              <div className="py-24 text-center text-slate-400 space-y-3">
                <div className="w-12 h-12 rounded-full bg-slate-50 border border-slate-100/50 flex items-center justify-center mx-auto text-slate-300">
                  <ChevronRight size={20} />
                </div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Select a Complaint</p>
                <p className="text-[10px] text-slate-400 max-w-[200px] mx-auto leading-relaxed">
                  Click any complaint row on the left to load its full details, files, and take actions.
                </p>
              </div>
            ) : (
              <div className="space-y-4 animate-in fade-in duration-300">
                {/* ID Card details */}
                <div className="p-4 bg-slate-50/50 border border-slate-100 rounded-2xl space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold block uppercase">Complaint ID</span>
                      <span className="font-mono font-bold text-slate-800">#{selectedComplaint.id}</span>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest ${
                      selectedComplaint.status === "PENDING" ? "bg-amber-100 text-amber-800" :
                      selectedComplaint.status === "RESOLVED" ? "bg-emerald-100 text-emerald-800" :
                      "bg-rose-100 text-rose-800"
                    }`}>
                      {selectedComplaint.status}
                    </span>
                  </div>

                  {/* General rows */}
                  <div className="grid grid-cols-2 gap-3.5">
                    <div>
                      <span className="text-[9px] text-slate-400 font-bold block uppercase">User Phone</span>
                      <span className="font-bold text-slate-800">{selectedComplaint.userPhone}</span>
                    </div>
                    <div>
                      <span className="text-[9px] text-slate-400 font-bold block uppercase">Date Created</span>
                      <span className="font-semibold text-slate-600">
                        {new Date(selectedComplaint.createdAt).toLocaleDateString("en-IN")}
                      </span>
                    </div>
                  </div>

                  {/* Specific category renders */}
                  {/* DEPOSIT */}
                  {selectedComplaint.type === "DEPOSIT" && (
                    <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="text-[9px] text-slate-400 font-bold block uppercase">Deposit Amount</span>
                          <span className="font-bold text-emerald-600">₹{selectedComplaint.depositAmount?.toLocaleString()}</span>
                        </div>
                        <div>
                          <span className="text-[9px] text-slate-400 font-bold block uppercase">Original Request ID</span>
                          <span className="font-mono text-slate-600 truncate block text-[10px]" title={selectedComplaint.depositOrderId}>
                            {selectedComplaint.depositOrderId || "N/A"}
                          </span>
                        </div>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-400 font-bold block uppercase">UTR Reference Number</span>
                        <span className="font-mono font-bold text-indigo-600 select-all tracking-wider block bg-indigo-50 border border-indigo-100/50 p-1.5 rounded text-center">
                          {selectedComplaint.depositUtr}
                        </span>
                      </div>
                      
                      {/* Deposit Voucher screen */}
                      {selectedComplaint.depositVoucherUrl && (
                        <div className="space-y-1.5 pt-1">
                          <span className="text-[9px] text-slate-400 font-bold block uppercase">Payment Voucher (Screen)</span>
                          <div className="relative group overflow-hidden rounded-xl border border-slate-100 bg-slate-100 flex items-center justify-center max-h-36">
                            <img 
                              src={selectedComplaint.depositVoucherUrl} 
                              alt="Voucher Receipt" 
                              className="object-contain max-h-36 hover:scale-105 transition-all duration-300" 
                            />
                            <button
                              onClick={() => setZoomedImage(selectedComplaint.depositVoucherUrl || null)}
                              className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-1 text-white font-bold text-[10px] uppercase tracking-wider transition-all"
                            >
                              <Eye size={12} /> Click to zoom
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* WITHDRAWAL */}
                  {selectedComplaint.type === "WITHDRAWAL" && (
                    <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="text-[9px] text-slate-400 font-bold block uppercase">Withdrawal Amount</span>
                          <span className="font-bold text-rose-600">₹{selectedComplaint.withdrawalAmount?.toLocaleString()}</span>
                        </div>
                        <div>
                          <span className="text-[9px] text-slate-400 font-bold block uppercase">Withdrawal Order ID</span>
                          <span className="font-mono text-slate-700 tracking-tight block text-[10px]" title={selectedComplaint.withdrawalOrderId}>
                            {selectedComplaint.withdrawalOrderId}
                          </span>
                        </div>
                      </div>
                      <div>
                        <span className="text-[9px] text-slate-400 font-bold block uppercase">User's Message / Issue</span>
                        <p className="p-2.5 bg-slate-50 border border-slate-100 rounded-lg text-slate-700 font-medium leading-relaxed italic text-[11px]">
                          "{selectedComplaint.withdrawalMessage}"
                        </p>
                      </div>
                    </div>
                  )}

                  {/* BONUS */}
                  {selectedComplaint.type === "BONUS" && (
                    <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
                      <div>
                        <span className="text-[9px] text-slate-400 font-bold block uppercase">Bonus Category Type</span>
                        <span className="font-bold text-purple-600 capitalize">{selectedComplaint.bonusType?.replace("_", " ")}</span>
                      </div>
                      {selectedComplaint.bonusOtherDetails && (
                        <div>
                          <span className="text-[9px] text-slate-400 font-bold block uppercase">Details / Remarks</span>
                          <p className="p-2.5 bg-slate-50 border border-slate-100 rounded-lg text-slate-700 font-medium">
                            {selectedComplaint.bonusOtherDetails}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* APP */}
                  {selectedComplaint.type === "APP" && (
                    <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
                      <div>
                        <span className="text-[9px] text-slate-400 font-bold block uppercase">Error Classification</span>
                        <span className="font-bold text-rose-500 uppercase font-mono">{selectedComplaint.appErrorType}</span>
                      </div>
                      {selectedComplaint.appMessage && (
                        <div>
                          <span className="text-[9px] text-slate-400 font-bold block uppercase">Technical Message</span>
                          <p className="p-2 bg-slate-50 border border-slate-100 rounded-lg font-mono text-[10px] text-slate-700 whitespace-pre-wrap">
                            {selectedComplaint.appMessage}
                          </p>
                        </div>
                      )}
                      {selectedComplaint.appScreenshotUrl && (
                        <div className="space-y-1.5 pt-1">
                          <span className="text-[9px] text-slate-400 font-bold block uppercase">Bug Screenshot</span>
                          <div className="relative group overflow-hidden rounded-xl border border-slate-100 bg-slate-100 flex items-center justify-center max-h-36">
                            <img 
                              src={selectedComplaint.appScreenshotUrl} 
                              alt="Error Screenshot" 
                              className="object-contain max-h-36 hover:scale-105 transition-all duration-300" 
                            />
                            <button
                              onClick={() => setZoomedImage(selectedComplaint.appScreenshotUrl || null)}
                              className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-1 text-white font-bold text-[10px] uppercase tracking-wider transition-all"
                            >
                              <Eye size={12} /> Click to zoom
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Status Updater Box */}
                <div className="space-y-3 pt-3 border-t border-slate-100">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                      <MessageSquare size={13} className="text-slate-400" />
                      Add Response / Remarks
                    </label>
                    <textarea
                      rows={3}
                      value={adminRemarks}
                      onChange={(e) => setAdminRemarks(e.target.value)}
                      placeholder="Type your official remarks (this will be instantly visible to the user on their dashboard)..."
                      className="w-full text-[11px] p-3 border border-slate-100 rounded-xl focus:border-blue-300 outline-none resize-none font-medium text-slate-800 bg-slate-50/20"
                    />
                  </div>

                  {/* Actions buttons */}
                  {selectedComplaint.status === "PENDING" ? (
                    <div className="flex gap-2.5">
                      <button
                        onClick={() => handleAction("REJECTED")}
                        disabled={isSubmitting}
                        className="flex-1 py-3 border border-rose-200 text-rose-600 hover:bg-rose-50 font-bold uppercase tracking-wider text-[10px] rounded-xl active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                      >
                        Reject Dispute
                      </button>
                      <button
                        onClick={() => handleAction("RESOLVED")}
                        disabled={isSubmitting}
                        className="flex-1 py-3 bg-emerald-600 text-white hover:bg-emerald-700 font-black uppercase tracking-wider text-[10px] rounded-xl shadow-md active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                      >
                        Resolve Dispute
                      </button>
                    </div>
                  ) : (
                    <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl text-center">
                      <p className="text-[10px] text-slate-400 font-bold uppercase mb-1">Update Status Response</p>
                      <p className="text-[11px] text-slate-500 font-medium mb-3">
                        This complaint was already marked as <span className="font-bold uppercase text-slate-700">{selectedComplaint.status}</span>.
                      </p>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleAction("PENDING" as any)}
                          disabled={isSubmitting}
                          className="w-full py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold uppercase tracking-wider text-[9px] rounded-lg transition-all"
                        >
                          Reopen Complaint
                        </button>
                        <button
                          onClick={() => handleAction(selectedComplaint.status)}
                          disabled={isSubmitting}
                          className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold uppercase tracking-wider text-[9px] rounded-lg transition-all"
                        >
                          Update Remarks
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Image zoom modal */}
      {zoomedImage && (
        <div 
          onClick={() => setZoomedImage(null)} 
          className="fixed inset-0 bg-black/80 z-[9999] flex items-center justify-center p-4 cursor-zoom-out animate-in fade-in duration-200"
        >
          <div className="relative max-w-4xl max-h-[90vh] overflow-hidden rounded-2xl bg-white p-2">
            <img 
              src={zoomedImage} 
              alt="Zoomed Reference" 
              className="max-w-full max-h-[85vh] object-contain rounded-lg"
              referrerPolicy="no-referrer"
            />
            <p className="text-[9px] text-center text-slate-500 font-bold uppercase mt-2 tracking-wider">
              Click anywhere outside or inside to close
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
