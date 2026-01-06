"use client";

import React, { useState, useEffect, useMemo, memo } from "react";
import { auth, db, storage } from "@/lib/firebaseConfig";
import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from "firebase/storage";
import {
  collection, addDoc, onSnapshot, query, where, serverTimestamp, Timestamp,
  deleteDoc, doc, orderBy
} from "firebase/firestore";
import {
  UploadCloud, FileText, IndianRupee, Download, ChevronDown,
  Trash2, AlertCircle, CheckCircle2, XCircle, Info,
  LayoutGrid, List, Loader2, LogIn, Send
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { GoogleAuthProvider, signInWithPopup, User } from "firebase/auth";

// ======== Interfaces and Enums ========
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

enum ActiveTab { SUBMIT = "submit", MY_SUBMISSIONS = "my-submissions" }
enum SubmissionStatus { PENDING = "pending", APPROVED = "approved", REJECTED = "rejected" }
enum ResourceType { QUESTION_PAPER = "question-paper", STUDY_NOTE = "study-note" }

const MAX_FILE_SIZE_MB = 5;
const VALID_FILE_TYPE = "application/pdf";

// ======== Design Components ========

const GlassCard = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    className={`bg-white/70 backdrop-blur-xl border border-white/50 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-3xl p-6 md:p-8 ${className}`}
  >
    {children}
  </motion.div>
);

const StatCard = ({ title, value, colorClass, bgClass }: { title: string; value: string; colorClass: string; bgClass: string; }) => (
  <div className={`text-center p-4 rounded-2xl ${bgClass} border border-white/50 shadow-sm flex flex-col justify-center min-h-[100px]`}>
    <p className={`text-2xl sm:text-3xl font-extrabold ${colorClass}`}>{value}</p>
    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mt-1">{title}</p>
  </div>
);

const ProgressBar = ({ progress }: { progress: number }) => (
  <div className="w-full bg-slate-100 rounded-full h-2 mt-2 overflow-hidden">
    <div className="bg-indigo-600 h-2 rounded-full transition-all duration-300 ease-out" style={{ width: `${progress}%` }}></div>
  </div>
);

const StatusBadge = ({ status }: { status: SubmissionStatus }) => {
  const statusConfig = {
    [SubmissionStatus.APPROVED]: { class: "bg-green-100 text-green-700 border-green-200", label: "Approved" },
    [SubmissionStatus.REJECTED]: { class: "bg-red-100 text-red-700 border-red-200", label: "Rejected" },
    [SubmissionStatus.PENDING]: { class: "bg-amber-100 text-amber-700 border-amber-200", label: "Pending" }
  };
  return <span className={`px-3 py-1 inline-flex text-xs font-bold uppercase tracking-wide rounded-lg border ${statusConfig[status].class}`}>{statusConfig[status].label}</span>;
};

// FIXED: Changed icon type from JSX.Element to React.ReactNode
const GuidelineInfo = ({ icon, title, description }: { icon: React.ReactNode; title: string; description: string; }) => (
  <div className="flex items-start gap-3 p-3 rounded-xl bg-white/50 border border-slate-100">
    <div className="flex-shrink-0 mt-0.5">
      {icon}
    </div>
    <div>
      <p className="text-sm font-bold text-slate-800">{title}</p>
      <p className="text-xs text-slate-500 leading-relaxed">{description}</p>
    </div>
  </div>
);

const PaymentRateCard = ({ title, rate, bgColorClass, textColorClass }: { title: string; rate: string; bgColorClass: string; textColorClass: string; }) => (
  <div className={`p-4 rounded-2xl text-center border border-white/50 ${bgColorClass}`}>
    <p className="text-xs text-slate-600 font-bold uppercase tracking-wider">{title}</p>
    <p className={`mt-1 text-lg font-extrabold ${textColorClass}`}>{rate}</p>
  </div>
);

const AccordionItem = ({ title, children }: { title: string; children: React.ReactNode }) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="border-b border-slate-100 last:border-b-0">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex justify-between items-center w-full py-4 text-left group"
      >
        <h4 className="font-bold text-slate-700 group-hover:text-indigo-600 transition-colors text-sm sm:text-base">{title}</h4>
        <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="pb-4 text-slate-500 text-sm leading-relaxed">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const SubmissionCard = memo(function SubmissionCard({
  submission,
  formatDate,
  onDelete
}: {
  submission: Submission;
  formatDate: (ts: Timestamp) => string;
  onDelete: (submissionId: string, fileUrl: string) => void;
}) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="bg-white/80 backdrop-blur-sm rounded-2xl border border-white/50 shadow-sm hover:shadow-md transition-all p-5 flex flex-col h-full"
    >
      <div className="flex justify-between items-start mb-3">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="flex-shrink-0 h-10 w-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
            <FileText className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-800 truncate" title={submission.title}>{submission.title}</h3>
            <p className="text-xs text-slate-500 font-medium">{submission.type === ResourceType.QUESTION_PAPER ? "Question Paper" : "Study Note"}</p>
          </div>
        </div>
        <StatusBadge status={submission.status as SubmissionStatus} />
      </div>

      {submission.status === 'rejected' && submission.rejectionReason && (
        <div className="bg-red-50 text-red-600 text-xs p-3 rounded-xl flex items-start gap-2 mb-3 border border-red-100">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <p><span className="font-bold">Reason:</span> {submission.rejectionReason}</p>
        </div>
      )}

      <div className="mt-auto pt-3 border-t border-slate-100 flex flex-col gap-3">
        <div className="flex justify-between items-center text-xs text-slate-500">
           <span>{formatDate(submission.createdAt)}</span>
           {submission.amount && submission.status === 'approved' && (
             <span className="font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded-md">Paid: ₹{submission.amount}</span>
           )}
        </div>

        <div className="flex items-center gap-2">
           <a
             href={submission.fileUrl}
             target="_blank"
             rel="noopener noreferrer"
             className="flex-1 flex items-center justify-center gap-2 py-2 bg-indigo-50 text-indigo-700 rounded-xl text-xs font-bold hover:bg-indigo-100 transition-colors"
           >
             <Download className="h-3.5 w-3.5" /> Download
           </a>
           {submission.status === 'pending' && (
             <button
               onClick={() => onDelete(submission.id, submission.fileUrl)}
               className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-colors"
               title="Delete Submission"
             >
               <Trash2 className="h-4 w-4" />
             </button>
           )}
        </div>
      </div>
    </motion.div>
  )
});

// ======== Main Page Component ========
export default function ResourceSubmissionPage() {
  const [user, setUser] = useState<User | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [upiId, setUpiId] = useState("");
  const [resourceType, setResourceType] = useState<ResourceType>(ResourceType.QUESTION_PAPER);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submissionSuccess, setSubmissionSuccess] = useState(false);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [activeTab, setActiveTab] = useState<ActiveTab>(ActiveTab.SUBMIT);
  const [loading, setLoading] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(authUser => {
      setUser(authUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) { setSubmissions([]); return; }
    const q = query(collection(db, "submissions"), where("userId", "==", user.uid), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const submissionsData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Submission[];
      setSubmissions(submissionsData);
      setFetchError(null);
    }, (err) => { console.error("Real-time fetch error:", err); setFetchError("Could not sync live updates."); });
    return () => unsubscribe();
  }, [user]);

  const userStats = useMemo(() => {
    const approved = submissions.filter(s => s.status === 'approved');
    const totalEarnings = approved.reduce((acc, curr) => acc + (curr.amount || 0), 0);
    return {
      total: submissions.length,
      approved: approved.length,
      rejected: submissions.filter(s => s.status === 'rejected').length,
      totalEarnings
    };
  }, [submissions]);

  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (err) {
      console.error("Sign-in error:", err);
      setFormError("Failed to sign in.");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;
    setFormError(null);
    if (selectedFile.type !== VALID_FILE_TYPE) {
      setFormError("Invalid file type. Please upload a PDF.");
      return;
    }
    if (selectedFile.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      setFormError(`File size exceeds ${MAX_FILE_SIZE_MB}MB.`);
      return;
    }
    setFile(selectedFile);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const isUpiValid = /[\w.-]+@[\w.-]+/.test(upiId);
    if (!user || !file || !title || !upiId || !isUpiValid) {
      setFormError("Please fill all required fields validly.");
      return;
    }

    setIsSubmitting(true);
    setUploadProgress(0);
    setFormError(null);

    const storageRef = ref(storage, `submissions/${user.uid}/${Date.now()}_${file.name}`);
    const uploadTask = uploadBytesResumable(storageRef, file);

    uploadTask.on('state_changed',
      (snapshot) => {
        setUploadProgress((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
      },
      (error) => {
        console.error("Upload error:", error);
        setFormError("File upload failed.");
        setIsSubmitting(false);
      },
      async () => {
        try {
          const fileUrl = await getDownloadURL(uploadTask.snapshot.ref);
          await addDoc(collection(db, "submissions"), {
            userId: user.uid,
            userName: user.displayName || "Anonymous",
            userEmail: user.email,
            type: resourceType,
            title,
            fileName: file.name,
            fileUrl,
            description,
            upiId,
            status: SubmissionStatus.PENDING,
            createdAt: serverTimestamp(),
          });
          setSubmissionSuccess(true);
          setFile(null);
          setTitle("");
          setDescription("");
          setUpiId("");
          setActiveTab(ActiveTab.MY_SUBMISSIONS);
        } catch (dbError) {
          console.error("Database error:", dbError);
          setFormError("Submission failed.");
        } finally {
          setIsSubmitting(false);
        }
      }
    );
  };

  const handleDeleteSubmission = async (submissionId: string, fileUrl: string) => {
    if (!window.confirm("Are you sure? This cannot be undone.")) return;
    try {
      await deleteDoc(doc(db, "submissions", submissionId));
      const fileRef = ref(storage, fileUrl);
      await deleteObject(fileRef);
    } catch (err) {
      console.error("Error deleting:", err);
      setFormError("Failed to delete.");
    }
  };

  const isFormValid = useMemo(() => {
    return title.trim() !== "" && file !== null && /[\w.-]+@[\w.-]+/.test(upiId);
  }, [title, file, upiId]);

  const formatDate = (timestamp: Timestamp) =>
    timestamp?.toDate().toLocaleDateString("en-IN", {
      year: "numeric", month: "short", day: "numeric"
    }) || 'N/A';

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA]">
        <Loader2 className="h-10 w-10 text-indigo-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-12 pb-12 px-4 sm:px-6 bg-[#F5F7FA]">
      
      {/* Background Ambience */}
      <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
        <div className="absolute top-[10%] left-[20%] w-[400px] h-[400px] rounded-full bg-blue-200/20 blur-[120px]" />
        <div className="absolute bottom-[20%] right-[10%] w-[500px] h-[500px] rounded-full bg-indigo-200/20 blur-[120px]" />
      </div>

      <div className="max-w-6xl mx-auto">
        
        {/* Header */}
        <div className="text-center mb-10">
           <motion.div 
             initial={{ opacity: 0, y: -20 }}
             animate={{ opacity: 1, y: 0 }}
           >
             <h1 className="text-3xl md:text-5xl font-extrabold text-slate-900 mb-3 tracking-tight">
               Earn With <span className="text-indigo-600">Us</span>
             </h1>
             <p className="text-slate-500 max-w-xl mx-auto text-sm">
               Share quality resources and get paid directly to your UPI.
             </p>
           </motion.div>
        </div>

        {formError && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-2xl max-w-3xl mx-auto text-sm flex items-center gap-2">
            <AlertCircle className="h-5 w-5" /> {formError}
          </div>
        )}

        {!user ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-md mx-auto"
          >
            <GlassCard className="text-center">
              <div className="bg-indigo-50 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                 <LogIn className="h-8 w-8 text-indigo-600" />
              </div>
              <h2 className="font-bold text-slate-800 mb-2 text-xl">Welcome Partner</h2>
              <p className="text-slate-600 mb-6">
                Please sign in to submit resources and track your earnings.
              </p>
              <button
                onClick={signInWithGoogle}
                className="inline-flex items-center justify-center px-6 py-3 text-sm font-bold text-white rounded-xl shadow-lg shadow-indigo-200 transition-all bg-indigo-600 hover:bg-indigo-700 w-full"
              >
                Sign in with Google
              </button>
            </GlassCard>
          </motion.div>
        ) : (
          <>
            {/* Stats Row */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8"
            >
              <StatCard title="Total" value={userStats.total.toLocaleString()} colorClass="text-indigo-600" bgClass="bg-white/60" />
              <StatCard title="Approved" value={userStats.approved.toLocaleString()} colorClass="text-green-600" bgClass="bg-green-50/60" />
              <StatCard title="Rejected" value={userStats.rejected.toLocaleString()} colorClass="text-red-600" bgClass="bg-red-50/60" />
              <StatCard title="Earnings" value={`₹${userStats.totalEarnings.toLocaleString()}`} colorClass="text-violet-600" bgClass="bg-violet-50/60" />
            </motion.div>

            {/* Tabs */}
            <div className="flex justify-center mb-8">
              <div className="bg-white/60 backdrop-blur-md p-1.5 rounded-2xl border border-white/50 shadow-sm inline-flex">
                {[
                  { v: ActiveTab.SUBMIT, l: "Submit Resource", i: <UploadCloud className="h-4 w-4" /> },
                  { v: ActiveTab.MY_SUBMISSIONS, l: "My Submissions", i: <List className="h-4 w-4" /> }
                ].map(tab => (
                  <button
                    key={tab.v}
                    onClick={() => setActiveTab(tab.v)}
                    className={`
                      flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold transition-all
                      ${activeTab === tab.v ? "bg-indigo-600 text-white shadow-md" : "text-slate-600 hover:bg-white/50"}
                    `}
                  >
                    {tab.i} {tab.l}
                  </button>
                ))}
              </div>
            </div>

            <AnimatePresence mode="wait">
              {activeTab === ActiveTab.SUBMIT && (
                <motion.div
                  key="submit-tab"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
                >
                  {/* LEFT COLUMN: Form */}
                  <div className="lg:col-span-8">
                    <GlassCard>
                       <h2 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-2">
                         <FileText className="h-6 w-6 text-indigo-500" /> New Submission
                       </h2>

                       {submissionSuccess && (
                        <div className="mb-6 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-xl relative">
                          <p className="text-sm font-bold flex items-center gap-2">
                            <CheckCircle2 className="h-5 w-5" /> Submitted Successfully!
                          </p>
                          <p className="text-xs mt-1 ml-7">Check "My Submissions" for status updates.</p>
                          <button onClick={() => setSubmissionSuccess(false)} className="absolute top-3 right-3 text-green-600 hover:text-green-800">
                            <XCircle className="h-5 w-5" />
                          </button>
                        </div>
                      )}

                      <form onSubmit={handleSubmit} className="space-y-6">
                        
                        {/* Resource Type */}
                        <div>
                          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Resource Type</label>
                          <div className="flex gap-4">
                            {[ResourceType.QUESTION_PAPER, ResourceType.STUDY_NOTE].map((type) => (
                              <label key={type} className={`
                                flex-1 cursor-pointer border rounded-xl p-3 flex items-center justify-center gap-2 transition-all
                                ${resourceType === type 
                                  ? "bg-indigo-50 border-indigo-500 text-indigo-700 ring-1 ring-indigo-500" 
                                  : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-white hover:border-indigo-300"}
                              `}>
                                <input type="radio" className="hidden" checked={resourceType === type} onChange={() => setResourceType(type)} />
                                <span className="font-bold text-sm">{type === ResourceType.QUESTION_PAPER ? "Question Paper" : "Study Note"}</span>
                              </label>
                            ))}
                          </div>
                        </div>

                        {/* Title */}
                        <div>
                          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Title <span className="text-red-500">*</span></label>
                          <input 
                            value={title} onChange={(e) => setTitle(e.target.value)} 
                            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none text-slate-700 font-medium placeholder:font-normal"
                            placeholder="e.g. Physics Mid-Term 2024" required 
                          />
                        </div>

                        {/* File Upload */}
                        <div>
                           <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Upload PDF <span className="text-red-500">*</span></label>
                           {!file ? (
                             <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-slate-300 rounded-2xl cursor-pointer hover:bg-indigo-50/50 hover:border-indigo-400 transition-all group">
                               <UploadCloud className="w-8 h-8 text-slate-400 group-hover:text-indigo-500 mb-2 transition-colors" />
                               <p className="text-sm text-slate-500 font-medium">Click to upload PDF</p>
                               <p className="text-xs text-slate-400 mt-1">Max 5MB</p>
                               <input type="file" className="hidden" onChange={handleFileChange} accept=".pdf" required />
                             </label>
                           ) : (
                             <div className="flex items-center justify-between p-4 bg-indigo-50 border border-indigo-100 rounded-2xl">
                               <div className="flex items-center gap-3 overflow-hidden">
                                 <div className="bg-white p-2 rounded-lg text-red-500"><FileText className="h-6 w-6" /></div>
                                 <span className="text-sm font-bold text-indigo-900 truncate">{file.name}</span>
                               </div>
                               <button type="button" onClick={() => setFile(null)} className="text-indigo-400 hover:text-red-500 p-1"><XCircle className="h-5 w-5" /></button>
                             </div>
                           )}
                        </div>

                        {/* Description */}
                        <div>
                          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Description</label>
                          <textarea 
                            value={description} onChange={(e) => setDescription(e.target.value)} rows={3}
                            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none text-slate-700 text-sm"
                            placeholder="Optional details..."
                          />
                        </div>

                        {/* UPI ID */}
                        <div>
                           <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">UPI ID <span className="text-red-500">*</span></label>
                           <div className="relative">
                             <div className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none"><IndianRupee className="h-4 w-4 text-slate-400" /></div>
                             <input 
                               value={upiId} onChange={(e) => setUpiId(e.target.value)} 
                               className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none text-slate-700 font-mono text-sm"
                               placeholder="username@upi" required 
                             />
                           </div>
                           <p className="mt-2 text-xs text-slate-500 flex items-center gap-1"><Info className="h-3 w-3" /> Valid UPI required for payment.</p>
                        </div>

                        {isSubmitting && <ProgressBar progress={uploadProgress} />}

                        <button 
                          type="submit" disabled={!isFormValid || isSubmitting} 
                          className="w-full py-4 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                        >
                          {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <><Send className="h-4 w-4" /> Submit Resource</>}
                        </button>

                      </form>
                    </GlassCard>
                  </div>

                  {/* RIGHT COLUMN: Sidebar (Sticky) */}
                  <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-6">
                    
                    <GlassCard>
                      <h3 className="text-lg font-bold text-slate-800 mb-4">Guidelines</h3>
                      <div className="space-y-3">
                        <GuidelineInfo icon={<CheckCircle2 className="h-5 w-5 text-green-500" />} title="Quality First" description="Clear, legible PDFs earn more." />
                        <GuidelineInfo icon={<FileText className="h-5 w-5 text-red-500" />} title="PDF Format" description="Images must be converted to PDF." />
                        <GuidelineInfo icon={<IndianRupee className="h-5 w-5 text-indigo-500" />} title="Payouts" description="Processed within 7 days." />
                      </div>
                    </GlassCard>

                    <div className="grid grid-cols-2 gap-3">
                       <PaymentRateCard title="Question Paper" rate="₹10 - ₹100" bgColorClass="bg-indigo-50" textColorClass="text-indigo-600" />
                       <PaymentRateCard title="Study Notes" rate="₹20 - ₹200" bgColorClass="bg-violet-50" textColorClass="text-violet-600" />
                    </div>

                    <GlassCard className="!p-5">
                       <h3 className="text-md font-bold text-slate-800 mb-2">FAQ</h3>
                       <AccordionItem title="Verification time?">Usually 3-5 business days.</AccordionItem>
                       <AccordionItem title="Payment method?">Direct UPI transfer.</AccordionItem>
                    </GlassCard>

                  </div>
                </motion.div>
              )}

              {activeTab === ActiveTab.MY_SUBMISSIONS && (
                <motion.div
                  key="submissions-tab"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                >
                  <div className="flex items-center justify-between mb-6">
                      <h2 className="text-xl font-bold text-slate-800">Your Submissions</h2>
                      {fetchError && (<span className="text-xs bg-red-100 text-red-600 px-2 py-1 rounded">Offline</span>)}
                  </div>

                  {submissions.length === 0 && !fetchError ? (
                    <GlassCard className="text-center py-16">
                      <LayoutGrid className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                      <h3 className="text-lg font-bold text-slate-700">No submissions yet</h3>
                      <p className="text-slate-500">Upload your first resource to start earning.</p>
                    </GlassCard>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                       <AnimatePresence>
                         {submissions.map(s => (
                           <SubmissionCard key={s.id} submission={s} formatDate={formatDate} onDelete={handleDeleteSubmission} />
                         ))}
                       </AnimatePresence>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </div>
    </div>
  );
}