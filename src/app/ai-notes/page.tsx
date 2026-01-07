'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Sparkles, Search, BookOpen, 
  Loader2, Zap, GraduationCap,
  Library, Filter, ArrowUp,
  Calendar, AlertCircle, FileText,
  BrainCircuit, Lightbulb, Eye, Star, 
  WifiOff, RefreshCw
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-hot-toast';
import { 
  collection, query, orderBy, limit, getDocs, 
  where, startAfter 
} from 'firebase/firestore';
import { db, auth } from '@/lib/firebaseConfig';
import { onAuthStateChanged } from 'firebase/auth';
import { debounce } from 'lodash';

// --- COMPONENTS ---

const GlassCard = ({ children, className = "", onClick }: { children: React.ReactNode; className?: string; onClick?: () => void }) => (
  <div onClick={onClick} className={`bg-white/80 backdrop-blur-md border border-white/60 shadow-sm rounded-2xl md:rounded-3xl overflow-hidden ${className}`}>
    {children}
  </div>
);

const FilterBadge = ({ active, label, onClick, icon: Icon }: any) => (
  <button 
    onClick={onClick}
    className={`
      flex items-center gap-2 px-3 py-2 md:px-4 md:py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap
      ${active 
        ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 scale-105' 
        : 'bg-white border border-indigo-50 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600'}
    `}
  >
    {Icon && <Icon className="w-3 h-3" />}
    {label}
  </button>
);

const GuidingTip = ({ text }: { text: string }) => (
  <motion.div 
    initial={{ opacity: 0, y: 5 }}
    animate={{ opacity: 1, y: 0 }}
    className="flex items-start gap-2 mt-2 text-[11px] text-indigo-500 font-medium bg-indigo-50/50 p-2 rounded-lg border border-indigo-100/50"
  >
    <Lightbulb className="w-3 h-3 flex-shrink-0 mt-0.5" />
    <span>{text}</span>
  </motion.div>
);

const DuplicateModal = ({ isOpen, onClose, onForce, existingNote }: any) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        // Added mx-auto and width constraints for mobile
        className="bg-white rounded-2xl md:rounded-3xl p-5 md:p-6 max-w-md w-full shadow-2xl border border-indigo-100 mx-4"
      >
        <div className="flex items-center gap-3 mb-4 text-amber-600 bg-amber-50 p-3 rounded-2xl">
          <AlertCircle className="w-6 h-6" />
          <h3 className="font-bold text-lg">Note Already Exists!</h3>
        </div>
        
        <p className="text-slate-600 mb-6 leading-relaxed text-sm md:text-base">
          We found an existing note for <strong>{existingNote?.title}</strong>. 
          Use the existing one to save AI credits.
        </p>

        <div className="flex flex-col gap-3">
          <button 
            onClick={onClose} 
            className="w-full py-3 md:py-3.5 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all flex items-center justify-center gap-2"
          >
            <FileText className="w-4 h-4" /> View Existing Note
          </button>
          
          <button 
            onClick={onForce}
            className="w-full py-3 md:py-3.5 bg-white border border-slate-200 text-slate-500 rounded-xl font-bold hover:bg-slate-50 hover:text-red-500 transition-all text-sm"
          >
            Re-generate anyway
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default function AINotesPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  
  // State
  const [genLoading, setGenLoading] = useState(false);
  const [formData, setFormData] = useState({ subject: '', topic: '' });
  
  // Library State
  const [notes, setNotes] = useState<any[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(true);
  const [lastDoc, setLastDoc] = useState<any>(null);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [fetchError, setFetchError] = useState(false); // ✅ Added Fetch Error State
  
  // Filters
  const [sortBy, setSortBy] = useState<'newest' | 'oldest'>('newest');
  const [isSearching, setIsSearching] = useState(false);
  const [exactMatch, setExactMatch] = useState<any>(null);
  const [showModal, setShowModal] = useState(false);
  
  const lastFetchTime = useRef<number>(0);

  // --- 1. FETCH LOGIC ---
  const fetchNotes = useCallback(async (isLoadMore = false, search = "", sortMode = 'newest') => {
    const now = Date.now();
    // Cache check to prevent spamming
    if (!isLoadMore && !search && now - lastFetchTime.current < 2000 && notes.length > 0) {
        setLoadingNotes(false);
        return; 
    }
    lastFetchTime.current = now;

    try {
      setFetchError(false); // Reset error state on new attempt

      if (!isLoadMore) {
        setLoadingNotes(true);
        if(!search) setNotes([]); 
      } else {
        setLoadingMore(true);
      }

      const notesRef = collection(db, 'ai_notes');
      let q;

      if (search.trim()) {
         q = query(
            notesRef, 
            orderBy('topic_normalized'), 
            where('topic_normalized', '>=', search.toLowerCase()), 
            where('topic_normalized', '<=', search.toLowerCase() + '\uf8ff'),
            limit(9)
          );
      } else {
         const direction = sortMode === 'newest' ? 'desc' : 'asc';
         if (isLoadMore && lastDoc) {
            q = query(notesRef, orderBy('createdAt', direction), startAfter(lastDoc), limit(9));
         } else {
            q = query(notesRef, orderBy('createdAt', direction), limit(9));
         }
      }

      const snapshot = await getDocs(q);
      const fetchedNotes = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));

      if (isLoadMore) {
        setNotes(prev => [...prev, ...fetchedNotes]);
      } else {
        setNotes(fetchedNotes);
      }

      setLastDoc(snapshot.docs[snapshot.docs.length - 1]);
      setHasMore(snapshot.docs.length === 9);

    } catch (e: any) {
      console.error("Error fetching notes:", e);
      // Only set UI error if it's the initial fetch, not load more
      if (!isLoadMore) {
        setFetchError(true);
      } else {
        toast.error("Could not load more notes. Please check connection.");
      }
    } finally {
      setLoadingNotes(false);
      setLoadingMore(false);
    }
  }, [lastDoc, notes.length]);

  // Smart Query
  const runSmartQuery = useCallback(
    debounce(async (subject: string, topic: string) => {
        if (!subject && !topic) { fetchNotes(false); return; }

        setIsSearching(true);
        
        try {
            const notesRef = collection(db, 'ai_notes');
            let q;

            if (topic.length > 2) {
                const term = topic.toLowerCase();
                q = query(notesRef, orderBy('topic_normalized'), where('topic_normalized', '>=', term), where('topic_normalized', '<=', term + '\uf8ff'), limit(10));
            } else if (subject.length > 2) {
                q = query(notesRef, where('subject', '==', subject), limit(10));
            } else {
                setIsSearching(false); return;
            }

            const snapshot = await getDocs(q);
            const results = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
            
            setNotes(results);
            
            const match = results.find((n: any) => 
                n.topic_normalized === topic.toLowerCase().trim() &&
                n.subject.toLowerCase() === subject.toLowerCase().trim()
            );
            setExactMatch(match || null);

        } catch (e) { 
          // Silent failure for search is better UX, but log it
          console.error("Smart query error:", e); 
        } finally { 
          setIsSearching(false); 
        }
    }, 500), 
    []
  );

  useEffect(() => {
    setLastDoc(null);
    fetchNotes(false, "", sortBy);
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, [sortBy]); 

  useEffect(() => {
      runSmartQuery(formData.subject, formData.topic);
  }, [formData.subject, formData.topic]);

  const handleGenerateClick = (e: React.FormEvent) => {
      e.preventDefault();
      if (!user) { toast.error("Please log in to generate notes"); router.push('/auth'); return; }
      if (!formData.topic.trim() || !formData.subject.trim()) { toast.error("Please fill in both Subject and Topic"); return; }
      if (exactMatch) { setShowModal(true); } 
      else { performGeneration(false); }
  };

  // ✅ IMPROVED: Robust Error Handling in Generation
  const performGeneration = async (force: boolean) => {
      setShowModal(false);
      setGenLoading(true);
      
      try {
        const res = await fetch('/api/ai/generate-note', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...formData, userId: user.uid, forceRegenerate: force })
        });
        
        const data = await res.json();
        
        if (!res.ok) {
            // Handle specific status codes
            if (res.status === 429) {
                throw new Error(data.error || "Daily limit reached. Please check your credits.");
            }
            throw new Error(data.error || "Failed to generate note.");
        }

        if (data.noteId) {
            toast.success(force ? "Note Updated Successfully!" : "Note Generated Successfully!");
            router.push(`/ai-notes/${data.noteId}`);
        } else { 
            throw new Error("Invalid response from server. Please try again."); 
        }

      } catch (err: any) { 
        console.error("Generation Error:", err);
        // Display the actual error message from the server or catch block
        toast.error(err.message || "An unexpected error occurred."); 
      } finally { 
        setGenLoading(false); 
      }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 relative font-sans selection:bg-indigo-100 selection:text-indigo-900 overflow-x-hidden">
      
      {/* Background Decor */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10">
         <div className="absolute top-0 right-0 w-[300px] md:w-[600px] h-[300px] md:h-[600px] bg-indigo-100/40 rounded-full blur-[80px] md:blur-[120px] opacity-60" />
         <div className="absolute bottom-0 left-0 w-[250px] md:w-[500px] h-[250px] md:h-[500px] bg-purple-100/40 rounded-full blur-[80px] md:blur-[120px] opacity-60" />
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6 md:py-12">
        
        {/* --- HEADER --- */}
        <div className="text-center mb-6 md:mb-10">
           <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-indigo-100 text-indigo-600 text-[10px] font-bold uppercase tracking-widest mb-3 md:mb-4 shadow-sm">
              <Sparkles className="w-3 h-3" /> Smart Knowledge Engine
           </div>
           <h1 className="text-2xl md:text-5xl font-black tracking-tight text-slate-900 mb-2 md:mb-4">
             AI Notes <span className="text-indigo-600">Generator</span>
           </h1>
           <p className="text-slate-500 max-w-xl mx-auto text-sm md:text-base font-medium leading-relaxed px-2">
             Start typing your topic below. Our <strong>Smart System</strong> will check the library first 
             to save you time.
           </p>
        </div>

        {/* --- SMART FORM --- */}
        <div className="relative max-w-4xl mx-auto mb-10 md:mb-16 z-20">
            <div className="absolute inset-0 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-3xl blur-2xl opacity-10 transform scale-95 translate-y-4" />
            
            {/* Optimized GlassCard padding for Mobile */}
            <GlassCard className="p-5 md:p-10 border-indigo-50 shadow-2xl shadow-indigo-100/50 relative z-10">
                <form onSubmit={handleGenerateClick} className="flex flex-col md:flex-row gap-4 md:gap-6 items-start">
                    
                    {/* Subject */}
                    <div className="flex-1 w-full space-y-1.5 md:space-y-2">
                        <label className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                            <BookOpen className="w-3.5 h-3.5" /> Subject
                        </label>
                        <input 
                            value={formData.subject}
                            onChange={(e) => setFormData({...formData, subject: e.target.value})}
                            placeholder="e.g. Physics"
                            // Text-base prevents iOS zoom
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 md:py-4 focus:ring-2 focus:ring-indigo-500 focus:bg-white outline-none transition-all font-bold text-slate-800 text-base"
                        />
                        {!formData.subject && <GuidingTip text="Start with a broad subject like 'Biology'." />}
                    </div>
                    
                    {/* Topic */}
                    <div className="flex-[2] w-full space-y-1.5 md:space-y-2">
                        <label className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                            <GraduationCap className="w-3.5 h-3.5" /> Topic
                        </label>
                        <div className="relative">
                            <input 
                                value={formData.topic}
                                onChange={(e) => setFormData({...formData, topic: e.target.value})}
                                placeholder="e.g. Quantum Entanglement"
                                // Text-base prevents iOS zoom
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 md:py-4 focus:ring-2 focus:ring-indigo-500 focus:bg-white outline-none transition-all font-bold text-slate-800 text-base"
                            />
                            {isSearching && (
                                <div className="absolute right-4 top-1/2 -translate-y-1/2">
                                    <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
                                </div>
                            )}
                        </div>
                        {!formData.topic ? (
                            <GuidingTip text="Be specific! Try 'Newton's Second Law'." />
                        ) : (
                            isSearching ? (
                                <p className="text-[11px] text-indigo-500 font-bold mt-1 animate-pulse">Searching existing notes...</p>
                            ) : exactMatch ? (
                                <p className="text-[11px] text-emerald-600 font-bold mt-1 flex items-center gap-1">
                                    <Sparkles className="w-3 h-3" /> Exact match found!
                                </p>
                            ) : notes.length === 0 && !fetchError ? (
                                <p className="text-[11px] text-slate-400 font-medium mt-1">No duplicates found. Ready to generate.</p>
                            ) : null
                        )}
                    </div>

                    {/* Button */}
                    <div className="w-full md:w-auto mt-2 md:mt-auto md:pt-2">
                          <button 
                            disabled={genLoading}
                            type="submit"
                            className={`
                                w-full px-8 py-3.5 md:py-4 rounded-xl font-bold text-base transition-all flex items-center justify-center gap-2 whitespace-nowrap min-w-[200px] md:h-[58px]
                                ${exactMatch 
                                ? "bg-emerald-500 text-white hover:bg-emerald-600 shadow-lg shadow-emerald-200" 
                                : "bg-slate-900 text-white hover:bg-slate-800 shadow-xl"}
                                disabled:opacity-70 disabled:cursor-not-allowed
                            `}
                        >
                            {genLoading ? (
                                <><Loader2 className="w-5 h-5 animate-spin" /> Generating...</>
                            ) : exactMatch ? (
                                <><FileText className="w-5 h-5" /> View Note</>
                            ) : (
                                <><Zap className="w-5 h-5 text-yellow-300 fill-yellow-300" /> Generate</>
                            )}
                        </button>
                    </div>
                </form>
            </GlassCard>
        </div>

        {/* --- LIBRARY SECTION --- */}
        <div className="max-w-7xl mx-auto">
            
            {/* Toolbar */}
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 md:gap-6 mb-6 md:mb-8">
                <div className="flex items-center gap-2">
                    <h3 className="font-bold text-lg text-slate-700 flex items-center gap-2">
                        <Library className="w-5 h-5 text-indigo-500" />
                        {formData.topic ? "Live Matches" : "Community Library"}
                    </h3>
                </div>

                {/* Horizontal scroll enabled for mobile filters */}
                <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0 w-full md:w-auto no-scrollbar">
                    <span className="text-xs font-bold text-slate-400 uppercase mr-2 hidden md:block">Sort By:</span>
                    <FilterBadge active={sortBy === 'newest'} label="Newest" icon={Calendar} onClick={() => setSortBy('newest')} />
                    <FilterBadge active={sortBy === 'oldest'} label="Oldest" icon={Calendar} onClick={() => setSortBy('oldest')} />
                </div>
            </div>

            {/* Content Grid */}
            <div className="min-h-[300px]">
                {fetchError ? (
                    // ✅ NEW: Specific Error UI for Fetch Failures
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                        <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mb-4">
                            <WifiOff className="w-8 h-8" />
                        </div>
                        <h3 className="text-lg font-bold text-slate-700 mb-2">Connection Error</h3>
                        <p className="text-slate-500 max-w-sm mb-6">We couldn't load the notes library. Please check your internet connection and try again.</p>
                        <button 
                            onClick={() => fetchNotes(false, "", sortBy)}
                            className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all flex items-center gap-2 shadow-lg shadow-indigo-200"
                        >
                            <RefreshCw className="w-4 h-4" /> Retry
                        </button>
                    </div>
                ) : loadingNotes ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                        {[1,2,3].map(i => <div key={i} className="h-48 bg-white border border-slate-100 rounded-3xl animate-pulse shadow-sm" />)}
                    </div>
                ) : notes.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                        {notes.map((note, i) => (
                            <motion.div 
                                key={note.id || i}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.2 }}
                            >
                                <GlassCard 
                                    onClick={() => router.push(`/ai-notes/${note.id}`)}
                                    className={`
                                        p-5 md:p-6 h-full flex flex-col cursor-pointer group transition-all relative
                                        ${note.id === exactMatch?.id ? 'ring-2 ring-emerald-400 bg-emerald-50/30' : 'hover:border-indigo-300 hover:-translate-y-1 bg-white'}
                                    `}
                                >
                                    {note.id === exactMatch?.id && (
                                        <div className="absolute top-3 right-3 px-2 py-0.5 bg-emerald-100 text-emerald-600 text-[9px] font-bold uppercase rounded-full">
                                            Exact Match
                                        </div>
                                    )}

                                    <div className="flex justify-between items-start mb-3">
                                        <span className="text-2xl">{note.emoji || '📄'}</span>
                                        <span className="text-[10px] font-bold px-2 py-1 bg-slate-100 rounded text-slate-500 uppercase group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors">
                                            {note.subject}
                                        </span>
                                    </div>
                                    <h4 className="font-bold text-slate-800 mb-2 line-clamp-1">{note.title}</h4>
                                    <p className="text-xs text-slate-500 line-clamp-2 mb-4 leading-relaxed">
                                        {note.summary}
                                    </p>
                                    
                                    <div className="mt-auto pt-3 border-t border-slate-100 flex justify-between items-center gap-2">
                                        <span className="text-[10px] font-bold text-slate-400">
                                            {new Date(note.createdAt?.seconds * 1000 || Date.now()).toLocaleDateString()}
                                        </span>
                                        <div className="flex items-center gap-3">
                                            <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400" title="Total Views">
                                                <Eye className="w-3 h-3" />
                                                <span>{note.views || 0}</span>
                                            </div>
                                            <div className="flex items-center gap-1 text-[10px] font-bold text-slate-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-100">
                                                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                                <span>
                                                    {note.ratingCount > 0 
                                                        ? (note.ratingSum / note.ratingCount).toFixed(1) 
                                                        : 'New'}
                                                </span>
                                            </div>
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    const params = new URLSearchParams({ subject: note.subject, topic: note.title });
                                                    router.push(`/mock-test?${params.toString()}`);
                                                }}
                                                className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-600 hover:text-white transition-colors"
                                                title="Take Quiz"
                                            >
                                                <BrainCircuit className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                </GlassCard>
                            </motion.div>
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-20 bg-white/40 rounded-3xl border border-dashed border-slate-300">
                        <Search className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                        <h3 className="text-lg font-bold text-slate-600">No matching notes found</h3>
                        <p className="text-slate-400 text-sm mb-6">You'll be the first to generate this topic!</p>
                    </div>
                )}
            </div>
            
            {/* Load More */}
            {!formData.topic && hasMore && !loadingNotes && !fetchError && notes.length > 0 && (
                <div className="mt-12 text-center pb-12">
                    <button 
                        onClick={() => fetchNotes(true, "", sortBy)}
                        disabled={loadingMore}
                        className="px-6 py-2 bg-white border border-slate-200 rounded-full text-xs font-bold text-slate-500 hover:bg-slate-50 disabled:opacity-50"
                    >
                        {loadingMore ? "Loading..." : "Load More Activity"}
                    </button>
                </div>
            )}
        </div>

        <button 
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="fixed bottom-8 right-8 p-3 bg-white text-slate-800 border border-slate-200 rounded-full shadow-xl hover:bg-slate-50 transition-colors z-50 md:block hidden"
        >
            <ArrowUp className="w-5 h-5" />
        </button>

      </div>

      <DuplicateModal 
         isOpen={showModal} 
         existingNote={exactMatch}
         onClose={() => router.push(`/ai-notes/${exactMatch?.id}`)} 
         onForce={() => performGeneration(true)} 
      />
    </div>
  );
}