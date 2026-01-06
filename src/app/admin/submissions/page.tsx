'use client';

import { useState, useEffect, useCallback, useMemo } from "react";
import { auth, db, storage } from "@/lib/firebaseConfig"; // Added storage
import {
  collection, getDocs, query, deleteDoc, updateDoc, doc, Timestamp, orderBy
} from "firebase/firestore";
import { ref, deleteObject } from "firebase/storage"; // Added deleteObject
import {
  Check, X, Trash2, Download, Edit2, XCircle, Search,
  BookOpen, FileText, LayoutDashboard, ArrowUpDown,
  AlertCircle, Loader2, IndianRupee, CreditCard
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { User } from "firebase/auth";
import toast from "react-hot-toast";
// Import the unified modal
import { DeleteConfirmationModal } from "@/app/admin/components/DeleteModal";

// --- Interfaces and Enums ---
interface Submission {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  type: "question-paper" | "study-note";
  title: string;
  fileName: string;
  fileUrl: string;
  description: string;
  upiId: string;
  status: "pending" | "approved" | "rejected";
  amount?: number;
  createdAt: Timestamp;
  rejectionReason?: string;
}

enum SubmissionStatus {
  ALL = "all",
  PENDING = "pending",
  APPROVED = "approved",
  REJECTED = "rejected"
}

// --- Design Component: Glass Card ---
const GlassCard = ({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string, delay?: number }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay: delay, ease: "easeOut" }}
    className={`
      relative overflow-hidden
      bg-white/70 backdrop-blur-xl 
      border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)]
      rounded-3xl p-6
      ${className}
    `}
  >
    {children}
  </motion.div>
);

// --- Reusable UI Components ---

const StatusBadge = ({ status }: { status: Submission["status"] }) => {
  const statusConfig = {
    approved: { class: "bg-emerald-100 text-emerald-700 border-emerald-200", label: "Approved" },
    rejected: { class: "bg-rose-100 text-rose-700 border-rose-200", label: "Rejected" },
    pending: { class: "bg-amber-100 text-amber-700 border-amber-200", label: "Pending" }
  };
  const config = statusConfig[status] || { class: "bg-slate-100 text-slate-800 border-slate-200", label: "Unknown" };
  
  return (
    <span className={`px-2.5 py-1 inline-flex text-[10px] font-bold uppercase tracking-wide rounded-full border ${config.class}`}>
      {config.label}
    </span>
  );
};

// FIXED: Changed icon type from JSX.Element to React.ReactNode
const ActionButton = ({ label, icon, color, onClick, loading, disabled = false }: { label: string; icon: React.ReactNode; color: string; onClick: () => void; loading?: boolean; disabled?: boolean; }) => (
  <button 
    onClick={onClick} 
    disabled={loading || disabled} 
    className={`
      inline-flex items-center justify-center px-3 py-1.5 text-xs font-semibold text-white rounded-lg shadow-sm transition-all duration-200 select-none 
      ${color} disabled:opacity-60 disabled:cursor-not-allowed hover:shadow-md active:scale-95
    `}
  >
    {loading ? (
      <Loader2 className="animate-spin h-3.5 w-3.5" />
    ) : (
      <>
        {icon}
        <span className="ml-1.5 hidden sm:inline">{label}</span>
      </>
    )}
  </button>
);

const StatCard = ({ title, value, colorClass, bgClass, delay }: { title: string; value: string; colorClass: string; bgClass: string; delay: number }) => (
  <GlassCard delay={delay} className="flex flex-col items-center justify-center text-center !p-4 hover:shadow-md transition-all">
    <div className={`text-2xl sm:text-3xl font-bold mb-1 ${colorClass}`}>{value}</div>
    <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</div>
  </GlassCard>
);

// --- Submission Card ---
const SubmissionCard = ({ 
    submission, 
    handleAdminAction, 
    adminActionLoading, 
    editingId, 
    setEditingId,
    onDeleteClick // New prop
}: { 
    submission: Submission; 
    handleAdminAction: Function; 
    adminActionLoading: string | null; 
    editingId: string | null; 
    setEditingId: (id: string | null) => void; 
    onDeleteClick: (id: string, title: string, fileUrl: string) => void;
}) => {
  const [amount, setAmount] = useState(submission.amount || (submission.type === 'question-paper' ? 10 : 20));
  const isEditing = editingId === submission.id;

  const typeConfig = { 
    'study-note': { icon: <BookOpen className="text-blue-500 h-4 w-4" />, label: 'Study Note', color: "bg-blue-50 border-blue-100 text-blue-700" }, 
    'question-paper': { icon: <FileText className="text-purple-500 h-4 w-4" />, label: 'Question Paper', color: "bg-purple-50 border-purple-100 text-purple-700" } 
  };
  const currentType = typeConfig[submission.type] || { icon: <FileText className="h-4 w-4" />, label: 'Submission', color: "bg-slate-50" };

  const onApprove = () => { 
    if (amount <= 0) { toast.error("Please set a valid amount."); return; } 
    handleAdminAction(submission.id, "approve", { amount }); 
  };

  const onReject = () => {
    const reason = window.prompt("Reason for rejection:");
    if (reason !== null) { handleAdminAction(submission.id, "reject", { rejectionReason: reason || "No reason provided." }); }
  };

  return (
    <GlassCard className="flex flex-col h-full !p-0 overflow-hidden hover:shadow-lg transition-all duration-300 border-white/60">
      <div className="p-5 flex-grow flex flex-col">
        <div className="flex justify-between items-start mb-3">
          <div className={`flex items-center gap-2 px-2.5 py-1 rounded-lg border text-xs font-semibold ${currentType.color}`}>
            {currentType.icon}
            <span>{currentType.label}</span>
          </div>
          <StatusBadge status={submission.status} />
        </div>
        
        <h3 className="font-bold text-base text-slate-800 mb-2 line-clamp-2 leading-tight" title={submission.title}>
          {submission.title}
        </h3>
        
        <div className="flex items-center gap-2 text-xs text-slate-500 mb-4">
           <div className="w-5 h-5 rounded-full bg-slate-200 flex items-center justify-center text-[10px] font-bold text-slate-600">
             {submission.userName.charAt(0).toUpperCase()}
           </div>
           <span>{submission.userName}</span>
        </div>

        <div className="mt-auto pt-4 border-t border-slate-100/60">
          <AnimatePresence mode="wait">
            {isEditing ? (
              <motion.div 
                key="edit-view" 
                initial={{ opacity: 0, height: 0 }} 
                animate={{ opacity: 1, height: "auto" }} 
                exit={{ opacity: 0, height: 0 }}
                className="space-y-3"
              >
                <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-lg border border-slate-200">
                  <IndianRupee className="h-4 w-4 text-slate-400" />
                  <span className="text-xs font-semibold text-slate-600">Amount:</span>
                  <input 
                    type="number" 
                    value={amount} 
                    onChange={(e) => setAmount(Number(e.target.value))} 
                    className="w-20 px-2 py-1 bg-white border border-slate-300 rounded text-xs font-medium focus:ring-2 focus:ring-indigo-500 outline-none" 
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <ActionButton label="Approve" icon={<Check className="h-3 w-3" />} color="bg-emerald-600 hover:bg-emerald-700" onClick={onApprove} loading={adminActionLoading === `${submission.id}-approve`} />
                  <ActionButton label="Reject" icon={<X className="h-3 w-3" />} color="bg-rose-600 hover:bg-rose-700" onClick={onReject} loading={adminActionLoading === `${submission.id}-reject`} />
                  <ActionButton label="Cancel" icon={<XCircle className="h-3 w-3" />} color="bg-slate-500 hover:bg-slate-600" onClick={() => setEditingId(null)} />
                  {/* Updated Delete Button to use Prop */}
                  <ActionButton 
                    label="Delete" 
                    icon={<Trash2 className="h-3 w-3" />} 
                    color="bg-slate-800 hover:bg-slate-900" 
                    onClick={() => onDeleteClick(submission.id, submission.title, submission.fileUrl)} 
                    loading={adminActionLoading === `${submission.id}-delete`} 
                  />
                </div>
              </motion.div>
            ) : (
              <motion.div 
                key="action-view" 
                initial={{ opacity: 0 }} 
                animate={{ opacity: 1 }} 
                exit={{ opacity: 0 }}
                className="flex justify-between items-center"
              >
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 bg-slate-50 px-2 py-1 rounded border border-slate-200">
                   <CreditCard className="h-3 w-3 text-slate-400" />
                   <span className="font-mono">{submission.upiId}</span>
                </div>
                <div className="flex items-center gap-2">
                  <a 
                    href={submission.fileUrl} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="p-2 bg-white border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 hover:text-indigo-600 transition-colors shadow-sm" 
                    title="Download File"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </a>
                  <button 
                    onClick={() => setEditingId(submission.id)} 
                    className="p-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors shadow-md shadow-indigo-200" 
                    title="Manage Submission"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </GlassCard>
  );
};

// --- Main Page Component ---
export default function AdminPanelPage({ onDeleteRequest }: { onDeleteRequest: (id: string, type: string, title?: string) => void }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [allSubmissions, setAllSubmissions] = useState<Submission[]>([]);
  const [filter, setFilter] = useState<SubmissionStatus>(SubmissionStatus.PENDING);
  const [sortBy, setSortBy] = useState('newest');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingSubmissionId, setEditingSubmissionId] = useState<string | null>(null);

  // --- Delete Modal State ---
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    id: "",
    title: "",
    fileUrl: "",
    isDeleting: false
  });

  // --- Auth & Admin Check ---
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (authUser) => {
      if (authUser) {
        setUser(authUser);
        try {
          const idTokenResult = await authUser.getIdTokenResult(true);
          setIsAdmin(idTokenResult.claims.admin === true);
        } catch (err) {
          setIsAdmin(false);
          console.error("Token error:", err);
        }
      } else {
        setUser(null);
        setIsAdmin(false);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // --- Fetch Submissions ---
  const fetchAllSubmissions = useCallback(async () => {
    if (!isAdmin) return;
    try {
      setError(null);
      const q = query(collection(db, "submissions"), orderBy("createdAt", "desc"));
      const querySnapshot = await getDocs(q);
      const submissionsData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Submission[];
      setAllSubmissions(submissionsData);
    } catch (err) {
      console.error("Fetch error:", err);
      setError("Failed to load submissions.");
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) fetchAllSubmissions();
  }, [isAdmin, fetchAllSubmissions]);

  // --- Admin Action Handler (Approve/Reject) ---
  const handleAdminAction = async (submissionId: string, action: "approve" | "reject", details: { amount?: number; rejectionReason?: string } = {}) => {
    if (!isAdmin) return;
    setActionLoading(`${submissionId}-${action}`);
    setError(null);
    
    try {
      const newStatus = action === "approve" ? "approved" : "rejected";
      let updateData: any = { status: newStatus };

      if (action === "approve") {
        if (!details.amount || details.amount <= 0) { 
          toast.error("Valid amount required"); 
          setActionLoading(null); 
          return; 
        }
        updateData.amount = details.amount;
        updateData.rejectionReason = "";
      }
      if (action === "reject") {
        updateData.rejectionReason = details.rejectionReason || "No reason provided.";
        updateData.amount = 0;
      }
      
      await updateDoc(doc(db, "submissions", submissionId), updateData);
      setAllSubmissions(prev => prev.map(s => s.id === submissionId ? { ...s, ...updateData } : s));
      toast.success(`Submission ${newStatus}`);
      setEditingSubmissionId(null);
    } catch (err) {
      console.error("Action error:", err);
      toast.error("Action failed");
      await fetchAllSubmissions();
    } finally {
      setActionLoading(null);
    }
  };

  // --- Unified Delete Logic ---
  const handleDeleteRequest = (id: string, title: string, fileUrl: string) => {
    setDeleteModal({
      isOpen: true,
      id,
      title,
      fileUrl,
      isDeleting: false
    });
  };

  const confirmDelete = async () => {
    if (!deleteModal.id) return;
    setDeleteModal(prev => ({ ...prev, isDeleting: true }));

    try {
      // 1. Delete Firestore Document
      await deleteDoc(doc(db, "submissions", deleteModal.id));
      
      // 2. Delete File from Storage (Cleanup)
      if (deleteModal.fileUrl) {
          try {
             const storageRef = ref(storage, deleteModal.fileUrl);
             await deleteObject(storageRef).catch(err => console.warn("File delete skipped:", err));
          } catch (e) {
             console.warn("Storage ref error");
          }
      }

      setAllSubmissions(prev => prev.filter(s => s.id !== deleteModal.id));
      toast.success("Submission deleted successfully");
      setDeleteModal(prev => ({ ...prev, isOpen: false, isDeleting: false }));
    } catch (err) {
      console.error("Delete error:", err);
      toast.error("Failed to delete submission");
      setDeleteModal(prev => ({ ...prev, isDeleting: false }));
    }
  };

  // --- Filtering & Sorting ---
  const sortedAndFilteredSubmissions = useMemo(() => {
    let result = (filter === SubmissionStatus.ALL) ? [...allSubmissions] : allSubmissions.filter(s => s.status === filter);
    
    switch (sortBy) {
      case 'oldest': result.sort((a, b) => a.createdAt.toMillis() - b.createdAt.toMillis()); break;
      case 'title-asc': result.sort((a, b) => a.title.localeCompare(b.title)); break;
      case 'title-desc': result.sort((a, b) => b.title.localeCompare(a.title)); break;
      case 'newest': default: result.sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis()); break;
    }
    return result;
  }, [allSubmissions, filter, sortBy]);

  const stats = useMemo(() => ({
    total: allSubmissions.length,
    pending: allSubmissions.filter(s => s.status === 'pending').length,
    approved: allSubmissions.filter(s => s.status === 'approved').length,
    rejected: allSubmissions.filter(s => s.status === 'rejected').length
  }), [allSubmissions]);

  // --- Conditional Renders ---
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA]">
        <div className="flex flex-col items-center">
           <Loader2 className="h-8 w-8 text-indigo-600 animate-spin mb-2" />
           <p className="text-slate-500 text-sm font-medium">Verifying Access...</p>
        </div>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA] p-4">
        <GlassCard className="max-w-md w-full text-center border-red-100">
           <div className="bg-red-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
             <AlertCircle className="h-8 w-8 text-red-500" />
           </div>
           <h2 className="text-xl font-bold text-slate-800 mb-2">Access Denied</h2>
           <p className="text-slate-500 mb-6 text-sm">You do not have permission to view this page.</p>
        </GlassCard>
      </div>
    );
  }

  return (
    <>
      {/* --- Ambient Background --- */}
      <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
        <div className="absolute top-[-10%] left-[20%] w-[30%] h-[30%] rounded-full bg-blue-300/20 blur-[120px]" />
        <div className="absolute bottom-[20%] right-[10%] w-[40%] h-[40%] rounded-full bg-purple-300/20 blur-[120px]" />
      </div>

      <div className="min-h-screen py-8 mt-20 md:mt-0 font-sans text-slate-800">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
          
          {/* Header */}
          <div className="text-center mb-10">
             <motion.div 
               initial={{ opacity: 0, scale: 0.9 }}
               animate={{ opacity: 1, scale: 1 }}
               className="inline-flex p-3 bg-white/40 border border-white/60 rounded-2xl shadow-sm backdrop-blur-md mb-4"
             >
                <LayoutDashboard className="h-8 w-8 text-indigo-500" />
             </motion.div>
             <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight mb-2">
               Admin Panel
             </h1>
             <p className="text-slate-500 text-sm md:text-base">
               Manage resource submissions and approvals
             </p>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <StatCard title="Total" value={stats.total.toLocaleString()} colorClass="text-indigo-600" bgClass="bg-white" delay={0.1} />
            <StatCard title="Pending" value={stats.pending.toLocaleString()} colorClass="text-amber-600" bgClass="bg-white" delay={0.2} />
            <StatCard title="Approved" value={stats.approved.toLocaleString()} colorClass="text-emerald-600" bgClass="bg-white" delay={0.3} />
            <StatCard title="Rejected" value={stats.rejected.toLocaleString()} colorClass="text-rose-600" bgClass="bg-white" delay={0.4} />
          </div>

          {/* Filter & Sort Bar */}
          <GlassCard className="mb-8 !p-3">
             <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="flex p-1 bg-slate-100 rounded-xl w-full sm:w-auto overflow-x-auto no-scrollbar">
                   {Object.values(SubmissionStatus).map(status => (
                      <button 
                        key={status} 
                        onClick={() => setFilter(status)}
                        className={`
                          px-4 py-2 rounded-lg text-xs font-bold capitalize transition-all whitespace-nowrap
                          ${filter === status 
                             ? "bg-white text-indigo-600 shadow-sm" 
                             : "text-slate-500 hover:text-slate-700"}
                        `}
                      >
                        {status}
                      </button>
                   ))}
                </div>

                <div className="relative w-full sm:w-auto min-w-[200px]">
                   <select 
                     value={sortBy} 
                     onChange={(e) => setSortBy(e.target.value)}
                     className="w-full pl-4 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-100 appearance-none cursor-pointer"
                   >
                      <option value="newest">Newest First</option>
                      <option value="oldest">Oldest First</option>
                      <option value="title-asc">Title (A-Z)</option>
                      <option value="title-desc">Title (Z-A)</option>
                   </select>
                   <ArrowUpDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                </div>
             </div>
          </GlassCard>

          {/* Submissions Grid */}
          <div className="mb-6">
             <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
               {filter === 'all' ? 'All Submissions' : `${filter.charAt(0).toUpperCase() + filter.slice(1)} Submissions`}
               <span className="bg-slate-200 text-slate-600 text-xs px-2 py-0.5 rounded-full">{sortedAndFilteredSubmissions.length}</span>
             </h2>
             
             {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                   {[...Array(8)].map((_, i) => <div key={i} className="h-64 bg-slate-200 rounded-3xl animate-pulse"></div>)}
                </div>
             ) : sortedAndFilteredSubmissions.length > 0 ? (
                <motion.div layout className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                   <AnimatePresence>
                      {sortedAndFilteredSubmissions.map(s => (
                         <SubmissionCard 
                           key={s.id} 
                           submission={s} 
                           handleAdminAction={handleAdminAction} 
                           adminActionLoading={actionLoading} 
                           editingId={editingSubmissionId} 
                           setEditingId={setEditingSubmissionId}
                           onDeleteClick={handleDeleteRequest} // Pass the handler
                         />
                      ))}
                   </AnimatePresence>
                </motion.div>
             ) : (
                <GlassCard className="text-center py-20">
                   <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Search className="h-6 w-6 text-slate-300" />
                   </div>
                   <h3 className="text-lg font-bold text-slate-800">No Submissions Found</h3>
                   <p className="text-slate-500 text-sm">There are no submissions matching the current filter.</p>
                </GlassCard>
             )}
          </div>

        </div>
      </div>

      {/* Unified Delete Modal */}
      <DeleteConfirmationModal
        isOpen={deleteModal.isOpen}
        onCancel={() => setDeleteModal(prev => ({ ...prev, isOpen: false }))}
        onConfirm={confirmDelete}
        title={deleteModal.title}
        itemType="Submission"
        isDeleting={deleteModal.isDeleting}
      />
    </>
  );
}