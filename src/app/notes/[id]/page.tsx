"use client";

import Link from "next/link";
import React, { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  doc,
  onSnapshot,
  updateDoc,
  increment,
  arrayUnion,
  arrayRemove,
  Timestamp,
  collection,
  addDoc,
  serverTimestamp
} from "firebase/firestore";
import { db, auth } from "@/lib/firebaseConfig";
import { toast } from "react-hot-toast";
import {
  Bookmark,
  Share2,
  Download,
  FileText,
  Star,
  ArrowLeft,
  Maximize2,
  Minimize2,
  Eye,
  Check,
  School,
  BookOpen,
  Layers,
  Calendar,
  Clock,
  AlertTriangle,
  ArrowUp,
  Sparkles
} from "lucide-react";
import { onAuthStateChanged } from "firebase/auth";
import { motion, AnimatePresence } from "framer-motion";
import Skeleton from "react-loading-skeleton";
import "react-loading-skeleton/dist/skeleton.css";
import { useRecommendations } from '@/hooks/useRecommendations';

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

interface Note {
  id?: string;
  title: string;
  university: string;
  course: string;
  subject: string;
  year: number;
  set?: string;
  fileUrl: string;
  uploadedAt?: Timestamp;
  downloads?: number;
  views?: number; 
  rating?: number;
  description?: string;
}

const NoteDetail: React.FC = () => {
  const { id } = useParams();
  const router = useRouter();
  const [note, setNote] = useState<Note | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>("");
  const [showPdfReview, setShowPdfReview] = useState(true);
  const [currentUserData, setCurrentUserData] = useState<any>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // View Count Ref to prevent duplicate counts in same session
  const hasIncrementedView = useRef(false);

  // --- NEW: USER PROFILE FOR RECOMMENDATIONS ---
  const [userProfile, setUserProfile] = useState<{university?: string, course?: string, year?: number} | null>(null);

  // --- 2. FETCH RECOMMENDATIONS (Smart Logic) ---
  // This hook automatically fetches related content based on the current note AND the user profile
  const { recommendations: relatedNotes, loading: relatedLoading } = useRecommendations('notes', note, userProfile);

  // --- Auth & Data Fetching ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const userDocRef = doc(db, "users", user.uid);
        const unsubscribeSnapshot = onSnapshot(userDocRef, (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            setCurrentUserData(data);
            
            // ✅ FIX: Correctly access nested academic data
            if (data.academic) {
                setUserProfile({ 
                    university: data.academic.university, 
                    course: data.academic.course, 
                    year: data.academic.year 
                });
            }
          }
        });
        return () => unsubscribeSnapshot();
      } else {
        setCurrentUserData(null);
        setUserProfile(null);
      }
    });
    return () => unsubscribe();
  }, []);

  const isNoteSaved = currentUserData?.savedNotes?.some(
    (sn: any) => sn.id === id
  );

  // --- Actions ---
  const trackDownload = async (noteId: string) => {
    try {
      const noteRef = doc(db, "notes", noteId);
      await updateDoc(noteRef, { downloads: increment(1) });
      
      // Optional: Add to download history collection if needed
      addDoc(collection(db, `notes/${noteId}/downloads`), {
         userId: auth.currentUser?.uid || 'guest',
         downloadedAt: serverTimestamp(),
         title: note?.title
      }).catch(e => console.error(e));

    } catch (err) {
      console.error("Error tracking download:", err);
    }
  };

  const handleToggleSaveNote = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      toast.error("You must be logged in to save a note");
      return;
    }
    try {
      const userDocRef = doc(db, "users", currentUser.uid);
      if (isNoteSaved) {
        const savedNote = currentUserData?.savedNotes?.find(
          (sn: any) => sn.id === id
        );
        await updateDoc(userDocRef, { savedNotes: arrayRemove(savedNote) });
        toast.success("Removed from collection");
      } else {
        const newSavedNote = {
          id: id,
          title: note?.title,
          date: new Date().toISOString(),
        };
        await updateDoc(userDocRef, { savedNotes: arrayUnion(newSavedNote) });
        toast.success("Saved to collection");
      }
    } catch (error) {
      toast.error("Failed to update status");
    }
  };

  const copyLink = async () => {
    const link = window.location.href;
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied!");
    } catch (error) {
      toast.error("Failed to copy link");
    }
  };

  const shareNote = () => {
    if (navigator.share && note) {
      navigator
        .share({
          title: note.title,
          text: `Check out this study note: ${note.title}`,
          url: window.location.href,
        })
        .then(() => toast.success("Shared successfully!"))
        .catch(() => toast.error("Failed to share"));
    } else {
      copyLink();
    }
  };

  useEffect(() => {
    if (!id) {
      setError("No note ID provided");
      setLoading(false);
      return;
    }
    const noteRef = doc(db, "notes", id as string);

    // --- ✅ OPTIMIZED VIEW COUNT LOGIC ---
    const storageKey = `viewed_note_${id}`;
    const sessionView = sessionStorage.getItem(storageKey);

    if (!sessionView && !hasIncrementedView.current) {
        hasIncrementedView.current = true;
        updateDoc(noteRef, { views: increment(1) })
            .then(() => sessionStorage.setItem(storageKey, "true"))
            .catch(e => console.warn("View increment error:", e));
    }
    // ------------------------------------

    const unsubscribe = onSnapshot(
      noteRef,
      (docSnap) => {
        if (docSnap.exists()) {
          const noteData = docSnap.data() as Note;
          setNote({ id: docSnap.id, ...noteData } as Note);
        } else {
          setError("Note not found");
        }
        setLoading(false);
      },
      (error) => {
        setError("Failed to load note");
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, [id]);

  const toggleFullscreen = () => setIsFullscreen(!isFullscreen);

  // --- Loading State ---
  if (loading) {
    return (
      <div className="min-h-screen py-6 mt-20 md:mt-0 bg-[#F5F7FA]">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl space-y-6">
          <Skeleton width={120} height={40} borderRadius={20} />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
             <div className="lg:col-span-2 space-y-6">
                <div className="h-64 bg-white/50 rounded-3xl border border-white/40"></div>
                <div className="h-96 bg-white/50 rounded-3xl border border-white/40"></div>
             </div>
             <div className="lg:col-span-1 space-y-6">
                <div className="h-40 bg-white/50 rounded-3xl border border-white/40"></div>
                <div className="h-80 bg-white/50 rounded-3xl border border-white/40"></div>
             </div>
          </div>
        </div>
      </div>
    );
  }

  // --- Error State ---
  if (error || !note) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA] p-4">
        <GlassCard className="max-w-md w-full text-center border-red-100">
           <div className="bg-red-50 text-red-500 p-4 rounded-full w-16 h-16 mx-auto flex items-center justify-center mb-4">
             <AlertTriangle className="h-8 w-8" />
           </div>
           <h2 className="text-xl font-bold text-slate-800 mb-2">Note Not Found</h2>
           <p className="text-slate-500 mb-6 text-sm">{error || "The requested resource could not be located."}</p>
           <button
             onClick={() => router.push("/notes")}
             className="px-6 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-medium hover:bg-slate-800 transition shadow-lg"
           >
             Return to Library
           </button>
        </GlassCard>
      </div>
    );
  }

  return (
    <>
    {/* --- Ambient Background --- */}
    <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
        <div className="absolute top-[10%] left-[20%] w-[30%] h-[30%] rounded-full bg-blue-300/20 blur-[120px]" />
        <div className="absolute bottom-[20%] right-[10%] w-[40%] h-[40%] rounded-full bg-amber-300/20 blur-[120px]" />
    </div>

    <div className="min-h-screen py-8 mt-20 md:mt-0 font-sans text-slate-800">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
        
        {/* Navigation */}
        <div className="mb-8">
          <button
            onClick={() => router.back()}
            className="group flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-colors"
          >
            <div className="p-2 rounded-full bg-white/60 border border-slate-200 shadow-sm group-hover:shadow-md transition-all backdrop-blur-sm">
              <ArrowLeft className="h-4 w-4" />
            </div>
            <span className="font-medium text-sm">Back to Repository</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* --- Left Column: Details & Preview --- */}
          <div className="lg:col-span-2 space-y-8">
            
            {/* Header Card */}
            <GlassCard>
               <div className="flex flex-col gap-6">
                  {/* Title & Rating */}
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                        <span className="px-2.5 py-1 rounded-lg bg-amber-100/50 text-amber-700 text-[10px] font-bold uppercase tracking-wider border border-amber-100">
                            Study Note
                        </span>
                        <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-100/50 text-indigo-700 text-[10px] font-bold uppercase tracking-wider border border-indigo-100">
                            <Star className="h-3 w-3 fill-indigo-500 text-indigo-500" />
                            <span>4.8</span>
                        </div>
                        {/* VIEW COUNT DISPLAY (Optional) */}
                        <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100/50 text-slate-600 text-[10px] font-bold uppercase tracking-wider border border-slate-100">
                            <Eye className="h-3 w-3" />
                            <span>{note.views || 0}</span>
                        </div>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-tight">
                        {note.title}
                    </h1>
                  </div>

                  {/* Metadata Pills */}
                  <div className="flex flex-wrap gap-3">
                      <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-lg text-xs font-medium text-slate-600">
                        <School className="h-3.5 w-3.5 text-slate-400" />
                        {note.university}
                      </div>
                      <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-lg text-xs font-medium text-slate-600">
                        <BookOpen className="h-3.5 w-3.5 text-slate-400" />
                        {note.course}
                      </div>
                      <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-lg text-xs font-medium text-slate-600">
                        <Layers className="h-3.5 w-3.5 text-slate-400" />
                        {note.subject}
                      </div>
                  </div>

                  <hr className="border-slate-100" />

                  {/* Actions */}
                  <div className="flex flex-wrap gap-3">
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={handleToggleSaveNote}
                      className={`
                        flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-sm
                        ${isNoteSaved 
                            ? "bg-emerald-100 text-emerald-700 border border-emerald-200" 
                            : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"}
                      `}
                    >
                      {isNoteSaved ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                      {isNoteSaved ? "Saved" : "Save"}
                    </motion.button>

                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={shareNote}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-all shadow-sm"
                    >
                      <Share2 className="h-4 w-4" />
                      Share
                    </motion.button>

                    <motion.a
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      href={note.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackDownload(id as string)}
                      className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200"
                    >
                      <Download className="h-4 w-4" />
                      Download PDF
                    </motion.a>
                  </div>
               </div>
            </GlassCard>

            {/* PDF Preview */}
            <GlassCard>
                <div className="flex justify-between items-center mb-6">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                        <FileText className="h-5 w-5 text-indigo-500" />
                        Preview
                    </h3>
                    <div className="flex gap-2">
                         <button 
                           onClick={() => setShowPdfReview(!showPdfReview)}
                           className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors"
                           title={showPdfReview ? "Hide" : "Show"}
                         >
                           <Eye className="h-4 w-4" />
                         </button>
                         <button 
                           onClick={toggleFullscreen}
                           className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors"
                           title="Fullscreen"
                         >
                           <Maximize2 className="h-4 w-4" />
                         </button>
                    </div>
                </div>

                <AnimatePresence>
                    {showPdfReview && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className={`rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 relative ${isFullscreen ? "fixed inset-0 z-50 bg-white" : ""}`}
                        >
                            {isFullscreen && (
                                <div className="absolute top-4 right-4 z-10">
                                    <button 
                                        onClick={toggleFullscreen}
                                        className="p-3 bg-white/80 backdrop-blur rounded-full shadow-lg text-slate-800 hover:bg-white"
                                    >
                                        <Minimize2 className="h-5 w-5" />
                                    </button>
                                </div>
                            )}
                            <iframe
                                src={note.fileUrl}
                                title="PDF Preview"
                                className={`w-full ${isFullscreen ? "h-screen" : "h-[500px]"}`}
                            />
                        </motion.div>
                    )}
                </AnimatePresence>
            </GlassCard>
          </div>

          {/* --- Right Column: Info & Related --- */}
          <div className="space-y-6">
            
             {/* Info Panel */}
             <GlassCard className="bg-gradient-to-br from-indigo-50/50 to-white/50">
                <h3 className="font-bold text-slate-800 mb-4 text-sm uppercase tracking-wide">Note Details</h3>
                <div className="space-y-4">
                    <div className="flex justify-between items-center pb-3 border-b border-slate-200/50">
                        <div className="flex items-center gap-2 text-slate-500 text-sm">
                            <Calendar className="h-4 w-4" /> Year
                        </div>
                        <span className="font-semibold text-slate-800">{note.year}</span>
                    </div>
                    {note.set && (
                        <div className="flex justify-between items-center pb-3 border-b border-slate-200/50">
                            <div className="flex items-center gap-2 text-slate-500 text-sm">
                                <Layers className="h-4 w-4" /> Set
                            </div>
                            <span className="font-semibold text-slate-800">{note.set}</span>
                        </div>
                    )}
                    <div className="flex justify-between items-center pb-3 border-b border-slate-200/50">
                        <div className="flex items-center gap-2 text-slate-500 text-sm">
                            <Download className="h-4 w-4" /> Downloads
                        </div>
                        <span className="font-semibold text-slate-800">{note.downloads || 0}</span>
                    </div>
                    {note.uploadedAt && (
                        <div className="flex justify-between items-center">
                            <div className="flex items-center gap-2 text-slate-500 text-sm">
                                <Clock className="h-4 w-4" /> Uploaded
                            </div>
                            <span className="font-semibold text-slate-800 text-sm">
                                {new Date(note.uploadedAt.seconds * 1000).toLocaleDateString()}
                            </span>
                        </div>
                    )}
                </div>
             </GlassCard>

             {/* Description Card */}
             <GlassCard>
                <h3 className="font-bold text-slate-800 mb-3 text-sm uppercase tracking-wide">Summary</h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                   {note.description || "Comprehensive notes covering all key topics for this subject. Includes detailed explanations, diagrams, and exam-focused content."}
                </p>
             </GlassCard>

             {/* Report Issue */}
             <GlassCard className="border-red-100 bg-red-50/30">
                 <div className="flex items-start gap-3">
                    <AlertTriangle className="h-5 w-5 text-red-500 mt-0.5" />
                    <div>
                        <h4 className="font-semibold text-slate-800 text-sm mb-1">Spot an issue?</h4>
                        <p className="text-xs text-slate-500 mb-3 leading-relaxed">
                            If this note has missing content or formatting errors, please let us know.
                        </p>
                        <button 
                            onClick={() => router.push("/contact")}
                            className="text-xs font-bold text-red-600 hover:text-red-700 underline"
                        >
                            Report Problem
                        </button>
                    </div>
                 </div>
             </GlassCard>

             {/* Related Notes */}
             {relatedNotes.length > 0 && (
                <div className="space-y-3">
                    <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wide px-1 flex items-center justify-between">
                        <span>Related Notes</span>
                        {/* Show label if recommendations are personalized */}
                        {userProfile && <span className="text-[10px] text-indigo-500 bg-indigo-50 px-2 py-0.5 rounded-full lowercase flex items-center gap-1"><Sparkles className="w-3 h-3" /> picked for you</span>}
                    </h3>
                    {relatedNotes.map((relNote: any) => (
                        <Link href={`/notes/${relNote.id}`} key={relNote.id}>
                            <motion.div 
                                whileHover={{ y: -2 }}
                                className="group p-4 bg-white/60 hover:bg-white backdrop-blur-md border border-white/60 hover:border-indigo-100 rounded-2xl shadow-sm transition-all mb-3 cursor-pointer"
                            >
                                <div className="flex justify-between items-start mb-2">
                                    <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-50 text-amber-600 rounded">
                                        {relNote.year}
                                    </span>
                                </div>
                                <h4 className="text-sm font-bold text-slate-800 line-clamp-2 group-hover:text-indigo-600 transition-colors mb-1">
                                    {relNote.title}
                                </h4>
                                <div className="flex items-center gap-2 text-xs text-slate-400">
                                    <Download className="h-3 w-3" /> {relNote.downloads || 0}
                                    <span>•</span>
                                    <span className="truncate max-w-[100px]">{relNote.subject}</span>
                                </div>
                            </motion.div>
                        </Link>
                    ))}
                </div>
             )}
             
             {/* Fallback skeleton for related notes */}
             {!loading && relatedLoading && (
                 <div className="space-y-3 mt-4">
                    {[1,2,3].map(i => <Skeleton key={i} height={80} borderRadius={16} />)}
                 </div>
             )}

          </div>
        </div>

        {/* Scroll Top FAB */}
        <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="fixed bottom-8 right-8 p-3 bg-slate-900 text-white rounded-full shadow-xl shadow-slate-900/30 hover:bg-slate-800 transition-colors z-40"
        >
            <ArrowUp className="h-5 w-5" />
        </motion.button>
      </div>
    </div>
    </>
  );
};

export default NoteDetail;