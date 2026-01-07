"use client";

import React, { useEffect, useState, useCallback, useRef, Suspense } from "react";
import {
  collection,
  query,
  getDocs,
  doc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  orderBy,
  getDoc,
  limit,
  startAfter,
  where,
  addDoc,
  serverTimestamp,
  DocumentData,
  QueryDocumentSnapshot
} from "firebase/firestore";
import { auth, db } from "@/lib/firebaseConfig";
import Link from "next/link";
import { toast } from "react-hot-toast";
import {
  Search, X, ArrowRight, Bookmark, Filter, Download,
  ChevronUp, ArrowLeft, School, BookOpen, Layers,
  GraduationCap, Calendar, Book, Loader2, Info, Lightbulb, Sparkles
} from "lucide-react";
import { onAuthStateChanged, User } from "firebase/auth";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useRecommendations } from '@/hooks/useRecommendations';

// --- REUSABLE COMPONENTS ---

const GlassCard = ({ children, className = "", delay = 0, onClick }: { children: React.ReactNode; className?: string, delay?: number, onClick?: () => void }) => (
  <motion.div
    onClick={onClick}
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.3, delay: delay, ease: "easeOut" }}
    className={`relative overflow-hidden bg-white/90 backdrop-blur-md border border-white/40 shadow-sm rounded-3xl ${className}`}
  >
    {children}
  </motion.div>
);

const SkeletonCard = () => (
    <div className="bg-white/60 backdrop-blur-md rounded-3xl p-6 border border-white/40 h-64 flex flex-col justify-between animate-pulse">
      <div className="flex justify-between items-center"><div className="h-6 w-16 bg-slate-200 rounded-full"></div><div className="h-8 w-8 bg-slate-200 rounded-full"></div></div>
      <div className="space-y-3"><div className="h-6 w-full bg-slate-200 rounded-lg"></div><div className="h-6 w-2/3 bg-slate-200 rounded-lg"></div></div>
      <div className="space-y-2 mt-4"><div className="h-4 w-full bg-slate-200 rounded-md"></div><div className="h-4 w-5/6 bg-slate-200 rounded-md"></div></div>
    </div>
);

// --- HELPER HOOK ---
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  useEffect(() => {
    const handler = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  return debouncedValue;
}

// --- TYPES ---
interface Note {
  id: string;
  title: string;
  university: string;
  course: string;
  subject: string;
  year: number;
  fileUrl: string;
}

interface Filters {
  university: string;
  course: string;
  subject: string;
  year: string;
}

interface UniqueValues {
  universities: string[];
  courses: string[];
  subjects: string[];
  years: number[];
  totalCount?: number;
}

// --- SUB-COMPONENTS ---

// Updated NoteCard with Animation and Local State
const NoteCard = React.memo(({ note, isSaved, onToggleSave, currentUserId }: { note: Note; isSaved: boolean; onToggleSave: (note: Note) => void; currentUserId?: string }) => {
  const [optimisticSaved, setOptimisticSaved] = useState(isSaved);

  useEffect(() => {
    setOptimisticSaved(isSaved);
  }, [isSaved]);

  const handleToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setOptimisticSaved(!optimisticSaved); 
    onToggleSave(note);
  };
  
  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    addDoc(collection(db, `notes/${note.id}/downloads`), {
        userId: currentUserId || 'guest',
        downloadedAt: serverTimestamp(),
        noteTitle: note.title
    }).catch(err => console.error("Tracking error", err));
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="group relative flex flex-col h-full bg-white/80 backdrop-blur-sm border border-white/50 shadow-sm rounded-3xl overflow-hidden hover:shadow-md transition-shadow duration-200"
    >
      <div className="p-6 flex-1 flex flex-col">
        <div className="flex justify-between items-start mb-4">
          <span className="flex items-center gap-1.5 px-3 py-1 bg-amber-50 border border-amber-100 text-amber-700 rounded-full text-xs font-bold uppercase tracking-wider">
             <Calendar className="h-3 w-3" /> {note.year}
          </span>
          <button 
            onClick={handleToggle} 
            className="p-2 rounded-full hover:bg-slate-100 transition-colors text-slate-400 hover:text-indigo-500"
          >
            <motion.div
              key={optimisticSaved ? "saved" : "unsaved"}
              initial={{ scale: 0.6 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 400, damping: 15 }}
            >
              <Bookmark className={`h-5 w-5 transition-colors ${optimisticSaved ? "fill-indigo-500 text-indigo-500" : ""}`} />
            </motion.div>
          </button>
        </div>
        <h3 className="font-bold text-lg text-slate-800 mb-4 line-clamp-2 leading-tight flex-grow" title={note.title}>{note.title}</h3>
        <div className="space-y-2.5 text-xs font-medium text-slate-500">
          <div className="flex items-center gap-2"><School className="h-3.5 w-3.5 text-slate-400" /><span className="truncate">{note.university}</span></div>
          <div className="flex items-center gap-2"><GraduationCap className="h-3.5 w-3.5 text-slate-400" /><span className="truncate">{note.course}</span></div>
          <div className="flex items-center gap-2"><BookOpen className="h-3.5 w-3.5 text-slate-400" /><span className="truncate">{note.subject}</span></div>
        </div>
      </div>
      <div className="p-4 bg-white/50 border-t border-white/50 flex justify-between items-center gap-2">
        <Link href={`/notes/${note.id}`} className="flex-1 flex items-center justify-center gap-2 py-2 text-sm font-semibold text-slate-600 hover:text-indigo-600 transition-colors group/link">Details <ArrowRight className="h-4 w-4 transition-transform group-hover/link:translate-x-1" /></Link>
        <div className="w-px h-6 bg-slate-200" />
        <a href={note.fileUrl} target="_blank" rel="noopener noreferrer" onClick={handleDownload} className="flex-1 flex items-center justify-center gap-2 py-2 text-sm font-semibold text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50/50 rounded-xl transition-colors cursor-pointer">
          <Download className="h-4 w-4" /> PDF
        </a>
      </div>
    </motion.div>
  );
});
NoteCard.displayName = "NoteCard";

const FilterSheet = ({ isOpen, onClose, filters, setFilters, uniqueValues, resetFilters }: any) => {
  const handleFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => { setFilters((prev: any) => ({ ...prev, [e.target.name]: e.target.value })); };
  
  const getOptions = (key: string) => {
      if (key === 'university') return uniqueValues.universities || [];
      if (key === 'course') return uniqueValues.courses || [];
      if (key === 'subject') return uniqueValues.subjects || [];
      if (key === 'year') return uniqueValues.years || [];
      return [];
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-40 mb-24">
            <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", stiffness: 300, damping: 30 }} onClick={(e) => e.stopPropagation()} className="fixed bottom-0 left-0 right-0 bg-white rounded-t-[2rem] p-6 shadow-2xl z-50 max-h-[85vh] overflow-y-auto">
                <div className="flex justify-between items-center mb-6"><h2 className="text-xl font-bold text-slate-800 flex items-center gap-2"><Filter className="h-5 w-5 text-indigo-500"/> Filters</h2><button onClick={onClose} className="p-2 bg-slate-100 rounded-full text-slate-500 hover:text-slate-800"><X className="h-5 w-5" /></button></div>
                <div className="mb-6 p-4 bg-indigo-50 rounded-2xl flex items-start gap-3">
                   <Lightbulb className="h-5 w-5 text-indigo-600 flex-shrink-0 mt-0.5" />
                   <p className="text-sm text-indigo-900 leading-relaxed">Select a <strong>University</strong> first to see relevant courses and subjects.</p>
                </div>
                <div className="space-y-5">
                    {['university', 'course', 'subject', 'year'].map(key => (
                        <div key={key}>
                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{key}</label>
                            <div className="relative">
                                <select name={key} value={filters[key]} onChange={handleFilterChange} className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl appearance-none focus:ring-2 focus:ring-indigo-500 focus:outline-none text-slate-700 font-medium">
                                    <option value="">All {key}s</option>
                                    {getOptions(key).map((opt: any) => (<option key={opt} value={opt}>{opt}</option>))}
                                </select>
                                <ChevronUp className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none rotate-180" />
                            </div>
                        </div>
                    ))}
                </div>
                <div className="mt-8 grid grid-cols-2 gap-4"><button onClick={() => { resetFilters(); onClose(); }} className="w-full py-3.5 bg-slate-100 text-slate-700 font-bold rounded-2xl hover:bg-slate-200 transition-colors">Reset</button><button onClick={onClose} className="w-full py-3.5 bg-indigo-600 text-white font-bold rounded-2xl hover:bg-indigo-700 shadow-lg shadow-indigo-500/20 transition-all">Apply</button></div>
            </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

// --- CONTENT COMPONENT ---
function NotesContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // --- STATE ---
  const [filters, setFilters] = useState<Filters>({ 
    university: searchParams.get('university') || "", 
    course: searchParams.get('course') || "", 
    subject: searchParams.get('subject') || "", 
    year: searchParams.get('year') || "" 
  });
  
  const [notes, setNotes] = useState<Note[]>([]);
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || "");
  const [isSearchFocused, setIsSearchFocused] = useState(false); // Mobile Focus State
  const debouncedSearchQuery = useDebounce(searchQuery, 400);

  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [savedNoteIds, setSavedNoteIds] = useState<Set<string>>(new Set());
  const [showDesktopFilters, setShowDesktopFilters] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [uniqueValues, setUniqueValues] = useState<UniqueValues>({ universities: [], courses: [], subjects: [], years: [] });
  const [showScrollTop, setShowScrollTop] = useState(false);
  const loaderRef = useRef<HTMLDivElement>(null);

  // --- NEW: USER PROFILE FOR RECOMMENDATIONS ---
  const [userProfile, setUserProfile] = useState<{university?: string, course?: string, year?: number} | null>(null);
  const [isProfileLoading, setIsProfileLoading] = useState(true);

  // --- URL SYNC ---
  useEffect(() => {
    const params = new URLSearchParams();
    if (filters.university) params.set('university', filters.university);
    if (filters.course) params.set('course', filters.course);
    if (filters.subject) params.set('subject', filters.subject);
    if (filters.year) params.set('year', filters.year);
    if (debouncedSearchQuery) params.set('q', debouncedSearchQuery);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }, [filters, debouncedSearchQuery, pathname, router]);

  // --- METADATA FETCH ---
  useEffect(() => {
    const getMetadata = async () => {
        try {
            const cached = sessionStorage.getItem('notes_metadata');
            if(cached) {
                setUniqueValues(JSON.parse(cached));
            }

            const metaDoc = await getDoc(doc(db, "staticData", "notes_metadata"));
            if (metaDoc.exists()) {
                const data = metaDoc.data() as UniqueValues;
                const newData = {
                    universities: data.universities || [],
                    courses: data.courses || [],
                    subjects: data.subjects || [],
                    years: data.years || [],
                    totalCount: data.totalCount
                };
                setUniqueValues(newData);
                sessionStorage.setItem('notes_metadata', JSON.stringify(newData));
            }
        } catch (e) { console.error("Meta fetch error", e); }
    };
    getMetadata();
  }, []);

  // --- 2. FETCH RECOMMENDATIONS (Smart Logic) ---
  const { recommendations, loading: recLoading } = useRecommendations('notes', null, userProfile, isProfileLoading);

  // --- FETCH NOTES ---
  const fetchNotes = useCallback(async (isNextPage = false) => {
    if (!isNextPage) setLoading(true);
    else setLoadingMore(true);

    try {
        let qRef = collection(db, "notes");
        let queryConstraints: any[] = [];

        if (filters.university) queryConstraints.push(where("university", "==", filters.university));
        if (filters.course) queryConstraints.push(where("course", "==", filters.course));
        if (filters.subject) queryConstraints.push(where("subject", "==", filters.subject));
        if (filters.year) queryConstraints.push(where("year", "==", parseInt(filters.year)));

        const dynamicLimit = debouncedSearchQuery ? 30 : 12;

        if (debouncedSearchQuery) {
            const searchTerms = debouncedSearchQuery.toLowerCase().trim().split(/\s+/);
            if (searchTerms.length > 0) {
               queryConstraints.push(where("keywords", "array-contains", searchTerms[0]));
            }
        } else {
             queryConstraints.push(orderBy("year", "desc"));
             queryConstraints.push(orderBy("title", "asc"));
        }

        queryConstraints.push(limit(dynamicLimit));
        
        if (isNextPage && lastVisible) {
            queryConstraints.push(startAfter(lastVisible));
        }

        const finalQuery = query(qRef, ...queryConstraints);
        const snapshot = await getDocs(finalQuery);
        const fetchedNotes = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Note));
        
        let finalResults = fetchedNotes;
        if (debouncedSearchQuery) {
            const lowerQuery = debouncedSearchQuery.toLowerCase();
            finalResults = fetchedNotes.filter(item => 
                item.title.toLowerCase().includes(lowerQuery)
            );
        }

        setLastVisible(snapshot.docs[snapshot.docs.length - 1] || null);
        setHasMore(snapshot.docs.length === dynamicLimit);

        if (isNextPage) setNotes(prev => [...prev, ...finalResults]);
        else setNotes(finalResults);

    } catch (error: any) {
        console.error("Fetch error:", error);
        if (error?.message?.includes("index")) toast.error("Missing Index. Check Console.");
        else toast.error("Failed to load notes");
    } finally {
        setLoading(false);
        setLoadingMore(false);
    }
  }, [filters, debouncedSearchQuery, lastVisible]);

  // --- TRIGGERS ---
  useEffect(() => {
    setLastVisible(null);
    setHasMore(true);
    fetchNotes(false);
  }, [filters, debouncedSearchQuery]); 

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && hasMore && !loading && !loadingMore) fetchNotes(true);
    }, { threshold: 0.1, rootMargin: '200px' });
    if (loaderRef.current) observer.observe(loaderRef.current);
    return () => { if (loaderRef.current) observer.unobserve(loaderRef.current); };
  }, [hasMore, loading, loadingMore, fetchNotes]);

  // --- AUTH & LISTENERS ---
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        // Fetch User Profile for Recommendations
        const userDocRef = doc(db, "users", user.uid);
        const userSnap = await getDoc(userDocRef);
        if(userSnap.exists()) {
            const d = userSnap.data();
            if (d.academic) {
                setUserProfile({ 
                    university: d.academic.university, 
                    course: d.academic.course, 
                    year: d.academic.year 
                });
            }
            if (d.savedNotes) setSavedNoteIds(new Set(d.savedNotes.map((n:any)=>n.id)));
        }
        setIsProfileLoading(false);
      } else {
          setSavedNoteIds(new Set());
          setUserProfile(null);
          setIsProfileLoading(false);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const handleScroll = () => setShowScrollTop(window.scrollY > 500);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleToggleSaveNote = useCallback(async (note: Note) => {
    if (!currentUser) { toast.error("Please log in."); router.push("/auth"); return; }
    const ref = doc(db, "users", currentUser.uid);
    try {
        if (savedNoteIds.has(note.id)) {
            setSavedNoteIds(prev => {
                const next = new Set(prev);
                next.delete(note.id);
                return next;
            });
            const userDoc = await getDoc(ref);
            const savedItem = userDoc.data()?.savedNotes?.find((n:any) => n.id === note.id);
            if (savedItem) await updateDoc(ref, { savedNotes: arrayRemove(savedItem) });
            toast.success("Removed from bookmarks");
        } else {
            setSavedNoteIds(prev => new Set(prev).add(note.id));
            await updateDoc(ref, { savedNotes: arrayUnion({ id: note.id, title: note.title, date: new Date().toISOString() }) });
            toast.success("Saved to bookmarks");
        }
    } catch(e) { 
        toast.error("Error updating collection"); 
    }
  }, [currentUser, savedNoteIds, router]);

  const resetFilters = useCallback(() => { 
      setFilters({ university: "", course: "", subject: "", year: "" }); 
      setSearchQuery("");
      setShowDesktopFilters(false); 
  }, []);

  const removeFilter = (key: keyof Filters) => setFilters(prev => ({ ...prev, [key]: "" }));
  const scrollToTop = () => window.scrollTo({ top: 0, behavior: "smooth" });
  const activeFilterCount = Object.values(filters).filter(Boolean).length;

  return (
    <>
      <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-blue-200/20 blur-[80px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-purple-200/20 blur-[80px]" />
      </div>

      <div className="min-h-screen pt-4 pb-12 sm:pt-8 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">
          
          <div className="mb-6">
            <button onClick={() => router.back()} className="group flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-colors pl-2">
                <div className="p-2 rounded-full bg-white border border-slate-200 shadow-sm"><ArrowLeft className="h-4 w-4" /></div>
                <span className="font-medium text-sm">Back</span>
            </button>
          </div>

          <header className="text-center mb-8 md:mb-10">
              <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="text-2xl md:text-5xl font-bold text-slate-900 mb-3 tracking-tight">
                  Notes <span className="text-indigo-600">Repository</span>
              </motion.h1>
          </header>
          
          {/* UPDATED: 4x4 Grid style on mobile (2 cols, 2 rows) - smaller padding/text */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-4 mb-6 md:mb-8">
            <GlassCard delay={0.0} className="flex flex-col items-center justify-center text-center py-3 md:py-5 p-0">
              <div className="p-2 md:p-3 bg-indigo-100 rounded-full text-indigo-600 mb-1.5 md:mb-2"><Book className="h-5 w-5 md:h-6 md:w-6"/></div>
              <p className="text-lg md:text-2xl font-bold text-slate-800">{uniqueValues.totalCount || '-'}</p>
              <p className="text-[10px] md:text-xs font-semibold text-slate-400 uppercase">Notes</p>
            </GlassCard>
            <GlassCard delay={0.1} className="flex flex-col items-center justify-center text-center py-3 md:py-5 p-0">
              <div className="p-2 md:p-3 bg-purple-100 rounded-full text-purple-600 mb-1.5 md:mb-2"><School className="h-5 w-5 md:h-6 md:w-6"/></div>
              <p className="text-lg md:text-2xl font-bold text-slate-800">{uniqueValues.universities.length || '-'}</p>
              <p className="text-[10px] md:text-xs font-semibold text-slate-400 uppercase">Universities</p>
            </GlassCard>
            <GlassCard delay={0.2} className="flex flex-col items-center justify-center text-center py-3 md:py-5 p-0">
              <div className="p-2 md:p-3 bg-blue-100 rounded-full text-blue-600 mb-1.5 md:mb-2"><GraduationCap className="h-5 w-5 md:h-6 md:w-6"/></div>
              <p className="text-lg md:text-2xl font-bold text-slate-800">{uniqueValues.courses.length || '-'}</p>
              <p className="text-[10px] md:text-xs font-semibold text-slate-400 uppercase">Courses</p>
            </GlassCard>
            <GlassCard delay={0.3} className="flex flex-col items-center justify-center text-center py-3 md:py-5 p-0">
              <div className="p-2 md:p-3 bg-emerald-100 rounded-full text-emerald-600 mb-1.5 md:mb-2"><Layers className="h-5 w-5 md:h-6 md:w-6"/></div>
              <p className="text-lg md:text-2xl font-bold text-slate-800">{uniqueValues.subjects.length || '-'}</p>
              <p className="text-[10px] md:text-xs font-semibold text-slate-400 uppercase">Subjects</p>
            </GlassCard>
          </div>
          
          {/* UPDATED: Search Section - Slimmer, Expandable Input, Side Filter */}
          <GlassCard className="mb-4 md:mb-6 overflow-visible z-10 p-3 md:p-6">
            <div className="flex flex-row md:flex-row gap-2 md:gap-4 items-center">
                <div className={`relative transition-all duration-300 ease-in-out ${isSearchFocused ? 'w-full' : 'flex-1'} group`}>
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                    <input 
                        type="text" 
                        placeholder="Search notes..." 
                        value={searchQuery} 
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onFocus={() => setIsSearchFocused(true)}
                        onBlur={() => setTimeout(() => setIsSearchFocused(false), 200)}
                        className="w-full pl-9 pr-8 py-2.5 md:py-3.5 bg-slate-50/50 border border-slate-200 rounded-xl md:rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:bg-white transition-all text-slate-700 text-sm" 
                    />
                    {searchQuery && (<button onClick={() => setSearchQuery("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-full transition-all"><X className="h-3 w-3" /></button>)}
                </div>
                
                {/* Mobile: Filter button hides when search is focused */}
                <div className={`flex gap-2 transition-all duration-300 ${isSearchFocused ? 'w-0 opacity-0 overflow-hidden md:w-auto md:opacity-100 md:overflow-visible' : 'w-auto opacity-100'}`}>
                      <button onClick={() => setShowDesktopFilters(prev => !prev)} className={`hidden md:flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-semibold transition-all border ${showDesktopFilters ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 border-slate-200'}`}>
                        <Filter className="h-4 w-4" /> <span>Filters</span>
                        {activeFilterCount > 0 && (<span className="bg-white text-indigo-600 border border-indigo-100 text-[10px] font-bold rounded-full h-5 w-5 flex items-center justify-center ml-1">{activeFilterCount}</span>)}
                      </button>
                      <button onClick={() => setShowMobileFilters(true)} className="md:hidden flex-shrink-0 flex items-center justify-center gap-2 px-3 py-2.5 bg-white border border-slate-200 text-slate-700 rounded-xl relative">
                        <Filter className="h-4 w-4" />
                        {activeFilterCount > 0 && (<span className="absolute -top-1 -right-1 bg-indigo-600 text-white text-[9px] font-bold rounded-full h-4 w-4 flex items-center justify-center border-2 border-white">{activeFilterCount}</span>)}
                      </button>
                </div>
            </div>
            
            {/* UPDATED: Pro Tip - Smaller Text & Margins */}
            <div className={`mt-2 flex items-start gap-1.5 text-[10px] md:text-xs text-slate-400 px-1 max-w-2xl transition-opacity duration-200 ${isSearchFocused ? 'opacity-0 md:opacity-100' : 'opacity-100'}`}>
               <Info className="h-3 w-3 mt-0.5 flex-shrink-0 text-slate-300" />
               <p>
                 <strong>Pro Tip:</strong> Search matches titles. Use <span className="font-semibold text-indigo-500">Filters</span> for University/Year.
               </p>
            </div>

            <AnimatePresence>
              {showDesktopFilters && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="pt-6 border-t border-slate-100 mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {['university', 'course', 'subject', 'year'].map(key => (
                      <div key={key}>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 ml-1">{key}</label>
                        <div className="relative">
                            <select name={key} value={filters[key as keyof Filters]} onChange={(e) => setFilters(prev => ({ ...prev, [e.target.name]: e.target.value }))} className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl appearance-none focus:ring-2 focus:ring-indigo-500 focus:outline-none text-slate-700 text-sm font-medium">
                                <option value="">All {key}s</option>
                                {(
                                   key === 'university' ? uniqueValues.universities :
                                   key === 'course' ? uniqueValues.courses :
                                   key === 'subject' ? uniqueValues.subjects :
                                   uniqueValues.years
                                || []).map((opt) => (<option key={opt} value={opt}>{opt}</option>))}
                            </select>
                            <ChevronUp className="absolute right-3 top-1/2 -translate-y-1/2 h-3 w-3 text-slate-400 rotate-180" />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-end mt-4"><button onClick={resetFilters} className="text-xs font-semibold text-red-500 hover:underline">Clear filters</button></div>
                </motion.div>
              )}
            </AnimatePresence>
          </GlassCard>

          {/* --- SMART RECOMMENDATIONS SECTION --- */}
          {currentUser && userProfile && !searchQuery && activeFilterCount === 0 && (
             <div className="mb-10 animate-in fade-in slide-in-from-bottom-4 duration-700  bg-amber-100 rounded-2xl pt-2">
                <div className="flex items-center gap-2 mb-4 px-1">
                   <Sparkles className="w-5 h-5 text-amber-500 fill-amber-500 bg-amber-100 rounded-lg" />
                   <h2 className="text-md relative bg-amber-50 text-amber-500 px-3 py-1 rounded-2xl border border-rose-100/10 shadow-[0_0_10px_rgba(244,63,94,0.35)] before:absolute before:inset-0 before:rounded-lg before:rounded-r-2xl before:shadow-[0_0_20px_rgba(244,63,94,0.45)] before:opacity-60 before:-z-10">
                      {userProfile.university ? `Picked for ${userProfile.university} Students` : "Trending Now"}
                   </h2>
                </div>
                
                {recLoading ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                         {[...Array(3)].map((_, i) => <SkeletonCard key={i} />)}
                    </div>
                ) : recommendations.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                       {recommendations.map((rec) => (
                          <Link href={`/notes/${rec.id}`} key={rec.id}>
                             <motion.div 
                               whileHover={{ y: -5 }}
                               className="bg-white/80 p-4 rounded-2xl shadow-sm border border-slate-100 hover:shadow-md transition-all relative overflow-hidden"
                             >
                                <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-bl from-indigo-100/50 to-transparent rounded-bl-full -mr-8 -mt-8" />
                                
                                <div className="flex justify-between items-start mb-2">
                                    <span className="text-[10px] font-bold px-2 py-0.5 bg-slate-100 text-slate-600 rounded">
                                        {rec.course}
                                    </span>
                                </div>
                                <h3 className="font-bold text-slate-800 mb-1 line-clamp-1">{rec.title}</h3>
                                <p className="text-xs text-slate-500 mb-3">{rec.subject} • {rec.year} Year</p>
                             </motion.div>
                          </Link>
                       ))}
                    </div>
                ) : null}
             </div>
          )}

          <div className="mb-6 flex flex-col md:flex-row justify-between md:items-center gap-4">
              <h2 className="text-lg font-bold text-slate-800">
                  {loading ? 'Searching...' : searchQuery ? 'Search Results' : 'All Notes'} <span className="text-sm font-normal text-slate-400 ml-1">({notes.length})</span>
              </h2>
              {activeFilterCount > 0 && (
                  <div className="flex flex-wrap gap-2 items-center">
                      {(Object.keys(filters) as Array<keyof Filters>).map(key => filters[key] && (
                          <span key={key} className="pl-3 pr-2 py-1 bg-indigo-50 border border-indigo-100 text-indigo-700 rounded-full text-xs font-semibold flex items-center gap-1.5 capitalize hover:bg-indigo-100">
                              {key}: {filters[key]} <button onClick={() => removeFilter(key)} className="p-0.5 rounded-full hover:bg-indigo-200/50 text-indigo-500"><X className="h-3 w-3" /></button>
                          </span>
                      ))}
                  </div>
              )}
          </div>

          {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {[...Array(8)].map((_, i) => <SkeletonCard key={i} />)}
              </div>
          ) : notes.length > 0 ? (
              <div className="flex flex-col gap-6 pb-12">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                      <AnimatePresence mode="popLayout">
                          {notes.map((note) => (
                              <NoteCard key={note.id} note={note} isSaved={savedNoteIds.has(note.id)} onToggleSave={handleToggleSaveNote} currentUserId={currentUser?.uid} />
                          ))}
                      </AnimatePresence>
                    </div>
                    
                    <div ref={loaderRef} className="w-full flex flex-col items-center justify-center py-8 gap-3">
                          {loadingMore ? (
                             <>
                                <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
                                <span className="text-xs font-medium text-slate-400">Fetching more notes...</span>
                             </>
                          ) : hasMore ? (
                             <span className="text-xs font-medium text-slate-300 animate-pulse mt-4">Scroll for more</span>
                          ) : (
                             <span className="px-4 py-2 bg-slate-100/50 border border-slate-100 text-slate-400 rounded-full text-xs font-semibold mt-4">
                                You've reached the end of the list
                             </span>
                          )}
                    </div>
              </div>
          ) : (
              <GlassCard className="py-16 text-center">
                  <div className="max-w-md mx-auto flex flex-col items-center">
                      <div className="h-20 w-20 bg-slate-50 border border-slate-200 rounded-full flex items-center justify-center mb-6 shadow-sm"><Search className="h-8 w-8 text-slate-400" /></div>
                      <h3 className="text-xl font-bold text-slate-800 mb-2">No Notes Found</h3>
                      <p className="text-slate-500 text-sm mb-6 max-w-xs mx-auto leading-relaxed">
                          We couldn't find any matches. Try checking your spelling or removing some filters to see more results.
                      </p>
                      <button onClick={resetFilters} className="px-6 py-3 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 shadow-lg transition-all">Clear Filters</button>
                  </div>
              </GlassCard>
          )}
        </div>
      </div>

      <FilterSheet isOpen={showMobileFilters} onClose={() => setShowMobileFilters(false)} filters={filters} setFilters={setFilters} uniqueValues={uniqueValues} resetFilters={resetFilters} />
      
      <AnimatePresence>
          {showScrollTop && (
              <motion.button initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} onClick={scrollToTop} className="fixed bottom-6 right-6 bg-slate-900 text-white p-3 rounded-full shadow-xl hover:bg-slate-800 transition-all z-30">
                  <ChevronUp className="h-5 w-5" />
              </motion.button>
          )}
      </AnimatePresence>
    </>
  );
}

export default function NotesRepository() {
  return (
    <Suspense fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA]">
            <Loader2 className="h-8 w-8 text-indigo-500 animate-spin" />
        </div>
    }>
        <NotesContent />
    </Suspense>
  );
}