"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  doc,
  onSnapshot,
  updateDoc,
  increment,
  arrayUnion,
  arrayRemove,
  addDoc,
  collection,
  serverTimestamp
} from "firebase/firestore";
import { db, auth } from "@/lib/firebaseConfig";
import { toast } from "react-hot-toast";
import {
  Bookmark, Share2, Download, FileText, Star, School, ArrowLeft, BookOpen, Calendar,
  Layers, Clock, ArrowUp, AlertTriangle, Check, Maximize2, Minimize2, Eye, Sparkles
} from "lucide-react";
import { onAuthStateChanged } from "firebase/auth";
import { motion, AnimatePresence } from "framer-motion";
import Skeleton from "react-loading-skeleton";
import 'react-loading-skeleton/dist/skeleton.css';
import { useRecommendations } from "@/hooks/useRecommendations";

// --- Design Component: Glass Card ---
const GlassCard = ({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string, delay?: number }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay: delay, ease: "easeOut" }}
    className={`relative overflow-hidden bg-white/70 backdrop-blur-xl border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-3xl p-6 ${className}`}
  >
    {children}
  </motion.div>
);

interface QuestionPaper {
  id?: string;
  title: string;
  university: string;
  course: string;
  subject: string;
  year: number;
  set?: string;
  fileUrl: string;
  uploadedAt?: any; // Can be Timestamp (client) or number (server)
  downloads?: number;
  views?: number; 
}

// Updated to accept initial props
export default function PaperClient({ id, initialData }: { id: string, initialData: QuestionPaper | null }) {
  const router = useRouter();
  
  // Initialize with server data if available
  const [paper, setPaper] = useState<QuestionPaper | null>(initialData);
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState<string>("");
  const [showPdfReview, setShowPdfReview] = useState(true);
  const [currentUserData, setCurrentUserData] = useState<any>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  
  const hasIncrementedView = useRef(false);
  const [userProfile, setUserProfile] = useState<{university?: string, course?: string, year?: number} | null>(null);

  const { recommendations: relatedPapers, loading: relatedLoading } = useRecommendations('questionPapers', paper, userProfile);

  // --- Helper for Dates (Handles Server Number vs Client Timestamp) ---
  const formatDate = (dateVal: any) => {
    if (!dateVal) return "Unknown";
    // If from Server (milliseconds number)
    if (typeof dateVal === 'number') return new Date(dateVal).toLocaleDateString();
    // If from Client (Firestore Timestamp)
    if (dateVal.seconds) return new Date(dateVal.seconds * 1000).toLocaleDateString();
    return "Unknown";
  };

  // --- Auth & Data Fetching ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        const userDocRef = doc(db, "users", user.uid);
        const unsubUser = onSnapshot(userDocRef, (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            setCurrentUserData(data);
            if (data.academic) {
                setUserProfile({
                    university: data.academic.university,
                    course: data.academic.course,
                    year: data.academic.year
                });
            }
          }
        });
        return () => unsubUser();
      } else {
        setCurrentUserData(null);
        setUserProfile(null);
      }
    });
    return () => unsubscribe();
  }, []);

  const isPaperSaved = currentUserData?.savedPapers?.some((sp: any) => sp.id === id);

  const trackDownload = async () => {
    if (!paper) return;
    try {
      const paperRef = doc(db, "questionPapers", id);
      await updateDoc(paperRef, { downloads: increment(1) });
      
      addDoc(collection(db, `questionPapers/${id}/downloads`), {
         userId: auth.currentUser?.uid || 'guest',
         downloadedAt: serverTimestamp(),
         title: paper.title
      }).catch(e => console.error(e));

    } catch (err) { console.error("Error tracking download:", err); }
  };

  const handleToggleSavePaper = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) { toast.error("You must be logged in to save a paper"); return; }
    try {
      const userDocRef = doc(db, "users", currentUser.uid);
      if (isPaperSaved) {
        const savedPaper = currentUserData?.savedPapers?.find((sp: any) => sp.id === id);
        await updateDoc(userDocRef, { savedPapers: arrayRemove(savedPaper) });
        toast.success("Removed from collection");
      } else {
        await updateDoc(userDocRef, { savedPapers: arrayUnion({ id: id, title: paper?.title, date: new Date().toISOString() }) });
        toast.success("Saved to collection");
      }
    } catch (error) { toast.error("Failed to update status"); }
  };

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(window.location.href); toast.success("Link copied!"); } catch (error) { toast.error("Failed to copy link"); }
  };

  const sharePaper = () => {
    if (navigator.share && paper) {
      navigator.share({ title: paper.title, text: `Check out this question paper: ${paper.title}`, url: window.location.href })
        .then(() => toast.success("Shared successfully!")).catch(() => toast.error("Failed to share"));
    } else { copyLink(); }
  };

  useEffect(() => {
    if (!id) return;
    const paperRef = doc(db, "questionPapers", id);
    
    // View Count Logic
    const storageKey = `viewed_paper_${id}`;
    if (typeof window !== 'undefined') {
        const sessionView = sessionStorage.getItem(storageKey);
        if (!sessionView && !hasIncrementedView.current) {
            hasIncrementedView.current = true;
            updateDoc(paperRef, { views: increment(1) }).then(() => sessionStorage.setItem(storageKey, "true")).catch(e => console.warn(e));
        }
    }

    // Real-time listener (updates view/download counts live)
    const unsubscribe = onSnapshot(paperRef, (docSnap) => {
        if (docSnap.exists()) {
          setPaper({ id: docSnap.id, ...docSnap.data() } as QuestionPaper);
          setLoading(false);
        } else { 
            if (!initialData) setError("Question paper not found");
            setLoading(false); 
        }
      }, (error) => { 
          if (!initialData) setError("Failed to load question paper");
          setLoading(false); 
      }
    );
    return () => unsubscribe();
  }, [id, initialData]);

  const toggleFullscreen = () => setIsFullscreen(!isFullscreen);

  if (loading) {
    return (
      <div className="min-h-screen py-6 mt-20 md:mt-0 bg-[#F5F7FA]">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl space-y-6">
          <Skeleton width={120} height={40} borderRadius={20} />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
             <div className="lg:col-span-2 space-y-6"><div className="h-64 bg-white/50 rounded-3xl border border-white/40"></div><div className="h-96 bg-white/50 rounded-3xl border border-white/40"></div></div>
             <div className="lg:col-span-1 space-y-6"><div className="h-40 bg-white/50 rounded-3xl border border-white/40"></div><div className="h-80 bg-white/50 rounded-3xl border border-white/40"></div></div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !paper) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA] p-4">
        <GlassCard className="max-w-md w-full text-center border-red-100">
           <div className="bg-red-50 text-red-500 p-4 rounded-full w-16 h-16 mx-auto flex items-center justify-center mb-4"><AlertTriangle className="h-8 w-8" /></div>
           <h2 className="text-xl font-bold text-slate-800 mb-2">Paper Not Found</h2>
           <p className="text-slate-500 mb-6 text-sm">{error || "The requested resource could not be located."}</p>
           <button onClick={() => router.push("/question-papers")} className="px-6 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-medium hover:bg-slate-800 transition shadow-lg">Return to Library</button>
        </GlassCard>
      </div>
    );
  }

  return (
    <>
    <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
        <div className="absolute top-[10%] left-[20%] w-[30%] h-[30%] rounded-full bg-blue-300/20 blur-[120px]" />
        <div className="absolute bottom-[20%] right-[10%] w-[40%] h-[40%] rounded-full bg-indigo-300/20 blur-[120px]" />
    </div>

    <div className="min-h-screen py-8 md:mt-0 font-sans text-slate-800">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
        
        {/* Navigation */}
        <div className="mb-8">
          <button onClick={() => router.back()} className="group flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-colors">
            <div className="p-2 rounded-full bg-white/60 border border-slate-200 shadow-sm group-hover:shadow-md transition-all backdrop-blur-sm"><ArrowLeft className="h-4 w-4" /></div>
            <span className="font-medium text-sm">Back to Repository</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <GlassCard>
               <div className="flex flex-col gap-6">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                        <span className="px-2.5 py-1 rounded-lg bg-blue-100/50 text-blue-700 text-[10px] font-bold uppercase tracking-wider border border-blue-100">Question Paper</span>
                        <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100/50 text-amber-700 text-[10px] font-bold uppercase tracking-wider border border-amber-100"><Star className="h-3 w-3 fill-amber-500 text-amber-500" /><span>4.7</span></div>
                        <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100/50 text-slate-600 text-[10px] font-bold uppercase tracking-wider border border-slate-100"><Eye className="h-3 w-3" /><span>{paper.views || 0}</span></div>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-tight">{paper.title}</h1>
                  </div>
                  <div className="flex flex-wrap gap-3">
                      <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-lg text-xs font-medium text-slate-600"><School className="h-3.5 w-3.5 text-slate-400" />{paper.university}</div>
                      <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-lg text-xs font-medium text-slate-600"><BookOpen className="h-3.5 w-3.5 text-slate-400" />{paper.course}</div>
                      <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-lg text-xs font-medium text-slate-600"><Layers className="h-3.5 w-3.5 text-slate-400" />{paper.subject}</div>
                  </div>
                  <hr className="border-slate-100" />
                  <div className="flex flex-wrap gap-3">
                    <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={handleToggleSavePaper} className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-sm ${isPaperSaved ? "bg-emerald-100 text-emerald-700 border border-emerald-200" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"}`}>{isPaperSaved ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}{isPaperSaved ? "Saved" : "Save"}</motion.button>
                    <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={sharePaper} className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-all shadow-sm"><Share2 className="h-4 w-4" />Share</motion.button>
                    <motion.a whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} href={paper.fileUrl} target="_blank" rel="noopener noreferrer" onClick={trackDownload} className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200"><Download className="h-4 w-4" />Download PDF</motion.a>
                  </div>
               </div>
            </GlassCard>

            <GlassCard>
                <div className="flex justify-between items-center mb-6"><h3 className="font-bold text-slate-800 flex items-center gap-2"><FileText className="h-5 w-5 text-indigo-500" />Preview</h3><div className="flex gap-2"><button onClick={() => setShowPdfReview(!showPdfReview)} className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors" title={showPdfReview ? "Hide" : "Show"}><Eye className="h-4 w-4" /></button><button onClick={toggleFullscreen} className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors" title="Fullscreen"><Maximize2 className="h-4 w-4" /></button></div></div>
                <AnimatePresence>
                    {showPdfReview && (
                        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className={`rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 relative ${isFullscreen ? "fixed inset-0 z-50 bg-white" : ""}`}>
                            {isFullscreen && (<div className="absolute top-4 right-4 z-10"><button onClick={toggleFullscreen} className="p-3 bg-white/80 backdrop-blur rounded-full shadow-lg text-slate-800 hover:bg-white"><Minimize2 className="h-5 w-5" /></button></div>)}
                            <iframe src={paper.fileUrl} title="PDF Preview" className={`w-full ${isFullscreen ? "h-screen" : "h-[500px]"}`} />
                        </motion.div>
                    )}
                </AnimatePresence>
            </GlassCard>
          </div>

          <div className="space-y-6">
             <GlassCard className="bg-gradient-to-br from-indigo-50/50 to-white/50">
                <h3 className="font-bold text-slate-800 mb-4 text-sm uppercase tracking-wide">Paper Details</h3>
                <div className="space-y-4">
                    <div className="flex justify-between items-center pb-3 border-b border-slate-200/50"><div className="flex items-center gap-2 text-slate-500 text-sm"><Calendar className="h-4 w-4" /> Year</div><span className="font-semibold text-slate-800">{paper.year}</span></div>
                    {paper.set && (<div className="flex justify-between items-center pb-3 border-b border-slate-200/50"><div className="flex items-center gap-2 text-slate-500 text-sm"><Layers className="h-4 w-4" /> Set</div><span className="font-semibold text-slate-800">{paper.set}</span></div>)}
                    <div className="flex justify-between items-center pb-3 border-b border-slate-200/50"><div className="flex items-center gap-2 text-slate-500 text-sm"><Download className="h-4 w-4" /> Downloads</div><span className="font-semibold text-slate-800">{paper.downloads || 0}</span></div>
                    {paper.uploadedAt && (<div className="flex justify-between items-center"><div className="flex items-center gap-2 text-slate-500 text-sm"><Clock className="h-4 w-4" /> Uploaded</div><span className="font-semibold text-slate-800 text-sm">{formatDate(paper.uploadedAt)}</span></div>)}
                </div>
             </GlassCard>

             <GlassCard className="border-red-100 bg-red-50/30">
                 <div className="flex items-start gap-3"><AlertTriangle className="h-5 w-5 text-red-500 mt-0.5" /><div><h4 className="font-semibold text-slate-800 text-sm mb-1">Spot an issue?</h4><p className="text-xs text-slate-500 mb-3 leading-relaxed">If this paper has missing pages or poor quality, please let us know.</p><button onClick={() => router.push("/contact")} className="text-xs font-bold text-red-600 hover:text-red-700 underline">Report Problem</button></div></div>
             </GlassCard>

             {/* DYNAMIC RELATED PAPERS */}
             {relatedPapers.length > 0 && (
                <div className="space-y-3">
                     <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wide px-1 flex items-center justify-between">
                         {/* Dynamic Title */}
                        <span>
                            {paper.university ? `More from ${paper.university.split(' ')[0]}` : 'Related Papers'}
                        </span>
                        {/* Similar Subject Badge */}
                        {relatedPapers[0].subject === paper.subject && (
                             <span className="text-[10px] text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full lowercase flex items-center gap-1">
                                <Sparkles className="w-3 h-3" /> similar subject
                            </span>
                        )}
                    </h3>

                    {relatedPapers.map((relPaper) => (
                        <Link href={`/question-papers/${relPaper.id}`} key={relPaper.id}>
                            <motion.div 
                                whileHover={{ y: -2 }} 
                                className="group p-4 bg-white/60 hover:bg-white backdrop-blur-md border border-white/60 hover:border-indigo-100 rounded-2xl shadow-sm transition-all mb-3 cursor-pointer"
                            >
                                <div className="flex justify-between items-start mb-2">
                                    <span className="text-[10px] font-bold px-2 py-0.5 bg-indigo-50 text-indigo-600 rounded">
                                        {relPaper.year}
                                    </span>
                                    {/* Same Subject Badge */}
                                    {relPaper.subject === paper.subject && (
                                         <span className="text-[9px] font-bold px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded border border-blue-100 uppercase tracking-tight">
                                            Same Subject
                                        </span>
                                    )}
                                </div>
                                <h4 className="text-sm font-bold text-slate-800 line-clamp-2 group-hover:text-indigo-600 transition-colors mb-1">
                                    {relPaper.title}
                                </h4>
                                <div className="flex items-center gap-2 text-xs text-slate-400">
                                    <Download className="h-3 w-3" /> {relPaper.downloads || 0}
                                    <span>•</span>
                                    <span className="truncate max-w-[100px]">{relPaper.subject}</span>
                                </div>
                            </motion.div>
                        </Link>
                    ))}
                </div>
             )}

             {!loading && relatedLoading && (
                 <div className="space-y-3 mt-4">{[1,2,3].map(i => <Skeleton key={i} height={80} borderRadius={16} />)}</div>
             )}
          </div>
        </div>

        <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }} onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="fixed bottom-8 right-8 p-3 bg-slate-900 text-white rounded-full shadow-xl shadow-slate-900/30 hover:bg-slate-800 transition-colors z-40"><ArrowUp className="h-5 w-5" /></motion.button>
      </div>
    </div>
    </>
  );
};