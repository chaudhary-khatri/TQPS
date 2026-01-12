'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Sparkles, Search, BookOpen, 
  Loader2, Zap, GraduationCap,
  Library, Filter, ArrowUp,
  Calendar, AlertCircle, FileText,
  BrainCircuit, Lightbulb, Eye, Star, 
  WifiOff, RefreshCw, ArrowRight, CheckCircle,
  Info, ArrowLeft // Added ArrowLeft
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
  <div onClick={onClick} className={`bg-white/80 backdrop-blur-xl border border-white/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-[2rem] overflow-hidden ${className}`}>
    {children}
  </div>
);

const GuidingTip = ({ text }: { text: string }) => (
  <motion.div 
    initial={{ opacity: 0, y: -5 }}
    animate={{ opacity: 1, y: 0 }}
    className="flex items-center gap-2 mt-2 px-3 py-2 bg-indigo-50/50 rounded-xl border border-indigo-100/50 text-[11px] font-semibold text-indigo-600"
  >
    <Lightbulb className="w-3.5 h-3.5 flex-shrink-0" />
    <span>{text}</span>
  </motion.div>
);

const DuplicateModal = ({ isOpen, onClose, onForce, existingNote }: any) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md">
      <motion.div 
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white rounded-[2rem] p-6 max-w-md w-full shadow-2xl border border-white/50"
      >
        <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center mb-4 mx-auto">
            <CheckCircle className="w-6 h-6 text-emerald-600" />
        </div>
        
        <h3 className="font-bold text-xl text-center text-slate-800 mb-2">Note Already Exists</h3>
        <p className="text-slate-500 text-center mb-6 text-sm leading-relaxed">
          Great news! A note for <strong>{existingNote?.title}</strong> is already in our library. You can open it instantly or regenerate a new version.
        </p>

        <div className="flex flex-col gap-3">
          <button 
            onClick={onClose} 
            className="w-full py-3.5 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200 flex items-center justify-center gap-2"
          >
            <FileText className="w-4 h-4" /> Open Existing Note
          </button>
          
          <button 
            onClick={onForce}
            className="w-full py-3.5 bg-white border border-slate-200 text-slate-500 rounded-xl font-bold hover:bg-slate-50 hover:text-slate-700 transition-all text-sm"
          >
            Generate New Version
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
  const [fetchError, setFetchError] = useState(false);
  
  // Filters
  const [isSearching, setIsSearching] = useState(false);
  const [exactMatch, setExactMatch] = useState<any>(null);
  const [showModal, setShowModal] = useState(false);
  
  const lastFetchTime = useRef<number>(0);

  // --- FETCH LOGIC ---
  const fetchNotes = useCallback(async (isLoadMore = false, search = "") => {
    const now = Date.now();
    if (!isLoadMore && !search && now - lastFetchTime.current < 2000 && notes.length > 0) {
        setLoadingNotes(false);
        return; 
    }
    lastFetchTime.current = now;

    try {
      setFetchError(false);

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
            limit(6)
          );
      } else {
         if (isLoadMore && lastDoc) {
            q = query(notesRef, orderBy('createdAt', 'desc'), startAfter(lastDoc), limit(6));
         } else {
            q = query(notesRef, orderBy('createdAt', 'desc'), limit(6));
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
      setHasMore(snapshot.docs.length === 6);

    } catch (e: any) {
      console.error("Error fetching notes:", e);
      if (!isLoadMore) setFetchError(true);
      else toast.error("Connection error");
    } finally {
      setLoadingNotes(false);
      setLoadingMore(false);
    }
  }, [lastDoc, notes.length]);

  // Smart Query Debounce
  const runSmartQuery = useCallback(
    debounce(async (subject: string, topic: string) => {
        if (!subject && !topic) { fetchNotes(false); return; }

        setIsSearching(true);
        try {
            const notesRef = collection(db, 'ai_notes');
            let q;

            // Prioritize Topic Search
            if (topic.length > 2) {
                const term = topic.toLowerCase();
                q = query(notesRef, orderBy('topic_normalized'), where('topic_normalized', '>=', term), where('topic_normalized', '<=', term + '\uf8ff'), limit(6));
            } else if (subject.length > 2) {
                q = query(notesRef, where('subject', '==', subject), limit(6));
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
          console.error(e); 
        } finally { 
          setIsSearching(false); 
        }
    }, 500), 
    []
  );

  useEffect(() => {
    setLastDoc(null);
    fetchNotes(false);
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []); 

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
        
        if (!res.ok) throw new Error(data.error || "Failed to generate note.");

        if (data.noteId) {
            toast.success(force ? "Note Updated!" : "Note Generated!");
            router.push(`/ai-notes/${data.noteId}`);
        } else { 
            throw new Error("Invalid response."); 
        }

      } catch (err: any) { 
        toast.error(err.message || "An error occurred."); 
      } finally { 
        setGenLoading(false); 
      }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 relative font-sans overflow-x-hidden">
      
      {/* Background Ambience */}
      <div className="fixed inset-0 pointer-events-none -z-10">
         <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-100/50 rounded-full blur-[120px] opacity-70" />
         <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-purple-100/50 rounded-full blur-[120px] opacity-70" />
      </div>

      <div className="max-w-3xl mx-auto px-4 py-8 md:py-16">
        
        {/* --- BACK BUTTON --- */}
        <div className="mb-6">
            <button 
                onClick={() => router.back()} 
                className="group flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-colors pl-2"
            >
                <div className="p-2 rounded-full bg-white border border-slate-200 shadow-sm group-hover:border-indigo-200 transition-colors">
                    <ArrowLeft className="h-4 w-4" />
                </div>
                <span className="font-medium text-sm">Back</span>
            </button>
        </div>

        {/* --- HERO SECTION --- */}
        <div className="text-center mb-10">
           <div className="inline-flex items-center gap-2 px-3 py-1 bg-white border border-indigo-100 rounded-full text-[10px] font-bold text-indigo-600 uppercase tracking-widest mb-4 shadow-sm">
              <Sparkles className="w-3 h-3 fill-indigo-600" /> AI Powered
           </div>
           <h1 className="text-3xl md:text-5xl font-black tracking-tight text-slate-900 mb-4 leading-tight">
             What do you want to <br className="hidden md:block"/> <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-violet-600">master today?</span>
           </h1>
           <p className="text-slate-500 text-xs md:text-base max-w-lg mx-auto">
             Enter a topic, & our AI will instantly generate study notes, summaries, and key points for you.
           </p>
        </div>

        {/* --- MAIN GENERATOR CARD --- */}
        <div className="relative z-20 mb-10">
            <GlassCard className="p-2 md:p-3 relative z-10 !rounded-[2.5rem] shadow-2xl shadow-indigo-100/80 border-white/80">
                <form onSubmit={handleGenerateClick}>
                    <div className="flex flex-col gap-2 bg-slate-50/50 rounded-[2rem] p-2 border border-slate-100">
                        
                        {/* Subject Input */}
                        <div className="relative group bg-white rounded-[1.5rem] shadow-sm border border-slate-100 focus-within:border-indigo-300 focus-within:ring-4 focus-within:ring-indigo-100 transition-all">
                            <div className="absolute left-5 top-1/2 -translate-y-1/2 flex items-center justify-center w-8 h-8 rounded-full bg-indigo-50 text-indigo-600">
                                <BookOpen className="w-4 h-4" />
                            </div>
                            <input 
                                value={formData.subject}
                                onChange={(e) => setFormData({...formData, subject: e.target.value})}
                                placeholder="Subject (e.g. Physics)"
                                className="w-full pl-16 pr-6 py-5 bg-transparent outline-none font-bold text-slate-800 placeholder:text-slate-400 text-base"
                            />
                        </div>

                        {/* Topic Input */}
                        <div className="relative group bg-white rounded-[1.5rem] shadow-sm border border-slate-100 focus-within:border-purple-300 focus-within:ring-4 focus-within:ring-purple-100 transition-all">
                            <div className="absolute left-5 top-1/2 -translate-y-1/2 flex items-center justify-center w-8 h-8 rounded-full bg-purple-50 text-purple-600">
                                <BrainCircuit className="w-4 h-4" />
                            </div>
                            <input 
                                value={formData.topic}
                                onChange={(e) => setFormData({...formData, topic: e.target.value})}
                                placeholder="Topic (e.g. Thermodynamics)"
                                className="w-full pl-16 pr-12 py-5 bg-transparent outline-none font-bold text-slate-800 placeholder:text-slate-400 text-base"
                            />
                            {isSearching && (
                                <div className="absolute right-5 top-1/2 -translate-y-1/2">
                                    <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Dynamic Action Button */}
                    <div className="mt-2">
                        <button 
                            disabled={genLoading}
                            type="submit"
                            className={`
                                w-full py-5 rounded-[2rem] font-bold text-lg transition-all flex items-center justify-center gap-2 shadow-xl hover:shadow-2xl hover:-translate-y-1
                                ${exactMatch 
                                ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-emerald-200" 
                                : "bg-slate-900 text-white shadow-slate-200"}
                                disabled:opacity-80 disabled:cursor-not-allowed disabled:transform-none
                            `}
                        >
                            {genLoading ? (
                                <><Loader2 className="w-5 h-5 animate-spin" /> Working on it...</>
                            ) : exactMatch ? (
                                <><FileText className="w-5 h-5" /> Open Existing Note</>
                            ) : (
                                <><Zap className="w-5 h-5 text-yellow-300 fill-yellow-300" /> Generate Notes</>
                            )}
                        </button>
                    </div>
                </form>
            </GlassCard>

            {/* Smart Tips */}
            <div className="flex justify-center mt-6">
                {!formData.topic ? (
                    <p className="text-xs text-slate-400 font-medium flex items-center gap-2">
                        <Info className="w-3 h-3" /> Try specific topics like "Cell Division" or "Ohm's Law"
                    </p>
                ) : exactMatch ? (
                    <p className="text-xs text-emerald-600 font-bold flex items-center gap-2 animate-in fade-in slide-in-from-top-1">
                        <CheckCircle className="w-3 h-3" /> Found in library! Save your credits.
                    </p>
                ) : (
                    <p className="text-xs text-slate-400 font-medium flex items-center gap-2">
                        <Sparkles className="w-3 h-3 text-indigo-500" /> AI will generate fresh content for this topic.
                    </p>
                )}
            </div>
        </div>

        {/* --- LIBRARY SECTION (Secondary Focus) --- */}
        <div className="relative">
            <div className="flex items-center gap-4 mb-6">
                <div className="h-px bg-slate-200 flex-1" />
                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider">
                    {formData.topic ? "Relevant Notes" : "Recent Creations"}
                </h3>
                <div className="h-px bg-slate-200 flex-1" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {fetchError ? (
                    <div className="col-span-full py-10 text-center">
                        <WifiOff className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                        <p className="text-sm text-slate-500">Library unavailable</p>
                        <button onClick={() => fetchNotes(false)} className="text-xs text-indigo-600 font-bold mt-2">Retry</button>
                    </div>
                ) : loadingNotes ? (
                    [1,2].map(i => <div key={i} className="h-24 bg-white rounded-3xl animate-pulse" />)
                ) : notes.length > 0 ? (
                    notes.map((note, i) => (
                        <motion.div 
                            key={note.id || i}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.05 }}
                        >
                            <GlassCard 
                                onClick={() => router.push(`/ai-notes/${note.id}`)}
                                className={`p-5 flex items-start gap-4 cursor-pointer hover:bg-white transition-colors group ${note.id === exactMatch?.id ? 'ring-2 ring-emerald-400 bg-emerald-50/50' : 'bg-white/60'}`}
                            >
                                {/* Icon container: Top aligned to support multiline title */}
                                <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-xl shadow-sm group-hover:scale-110 transition-transform shrink-0">
                                    {note.emoji || '📝'}
                                </div>
                                
                                <div className="flex-1 min-w-0">
                                    {/* Full Title: No truncate, allows wrapping */}
                                    <h4 className="font-bold text-slate-800 text-sm md:text-base leading-snug break-words mb-1.5">
                                        {note.title}
                                    </h4>
                                    
                                    {/* Brief Summary: Truncated to 2 lines for tidiness */}
                                    {note.summary && (
                                        <p className="text-xs text-slate-500 line-clamp-2 mb-2 leading-relaxed">
                                            {note.summary}
                                        </p>
                                    )}

                                    {/* Metadata Footer */}
                                    <div className="flex flex-wrap items-center gap-2 text-[10px] md:text-xs text-slate-400 mt-auto">
                                        <span className="font-medium bg-slate-100 px-2 py-0.5 rounded text-slate-600 line-clamp-1 max-w-[120px]">
                                            {note.subject}
                                        </span>
                                        <span>•</span>
                                        <span className="flex items-center gap-1">
                                            <Eye className="w-3 h-3" /> {note.views || 0}
                                        </span>
                                    </div>
                                </div>

                                <div className="self-center w-8 h-8 rounded-full border border-slate-100 flex items-center justify-center text-slate-300 group-hover:bg-indigo-600 group-hover:text-white transition-all shrink-0">
                                    <ArrowRight className="w-4 h-4" />
                                </div>
                            </GlassCard>
                        </motion.div>
                    ))
                ) : (
                    <div className="col-span-full py-10 text-center text-slate-400 text-sm">
                        Start typing to find or create notes.
                    </div>
                )}
            </div>
            
            {hasMore && notes.length > 0 && !loadingNotes && (
                <div className="mt-8 text-center">
                    <button 
                        onClick={() => fetchNotes(true)}
                        disabled={loadingMore}
                        className="text-xs font-bold text-slate-400 hover:text-indigo-600 transition-colors"
                    >
                        {loadingMore ? "Loading..." : "Load older notes"}
                    </button>
                </div>
            )}
        </div>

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