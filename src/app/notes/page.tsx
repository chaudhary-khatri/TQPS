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
    className={`relative overflow-hidden bg-white/80 backdrop-blur-xl border border-white/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-[2rem] ${className}`}
  >
    {children}
  </motion.div>
);

// New Premium Recommendation Card (iOS Style)
const RecommendationCard = ({ note }: { note: any }) => (
  <Link href={`/notes/${note.id}`} className="block min-w-[260px] md:min-w-[300px] snap-center">
    <motion.div 
      whileHover={{ y: -4, scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      className="group relative h-full bg-white/60 backdrop-blur-2xl border border-white/50 p-5 rounded-[24px] shadow-sm hover:shadow-xl hover:shadow-indigo-500/10 transition-all duration-300"
    >
      {/* Decorative Gradient Blob */}
      <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-indigo-500/10 to-purple-500/10 rounded-bl-[100px] -mr-4 -mt-4 transition-all group-hover:scale-110" />
      
      <div className="relative z-10">
        <div className="flex justify-between items-start mb-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/30">
             <Book className="w-5 h-5" />
          </div>
          <span className="px-2.5 py-1 bg-white/80 backdrop-blur-md border border-slate-100 rounded-full text-[10px] font-bold text-slate-500 uppercase tracking-wider">
            {note.year}
          </span>
        </div>

        <h3 className="text-base md:text-lg font-bold text-slate-800 leading-snug mb-1 line-clamp-2 group-hover:text-indigo-600 transition-colors">
          {note.title}
        </h3>
        
        <p className="text-xs font-medium text-slate-500 mb-4 line-clamp-1">
          {note.subject} • {note.course}
        </p>

        <div className="flex items-center text-xs font-semibold text-indigo-600 group-hover:translate-x-1 transition-transform">
          View Note <ArrowRight className="w-3 h-3 ml-1" />
        </div>
      </div>
    </motion.div>
  </Link>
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
      layout
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="group relative flex flex-col h-full bg-white/70 backdrop-blur-md border border-white/60 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.05)] rounded-[24px] overflow-hidden hover:shadow-[0_10px_30px_-10px_rgba(79,70,229,0.15)] transition-all duration-300 hover:-translate-y-1"
    >
      <div className="p-6 flex-1 flex flex-col">
        <div className="flex justify-between items-start mb-4">
          <span className="flex items-center gap-1.5 px-3 py-1 bg-slate-100/80 border border-slate-200 text-slate-600 rounded-full text-[11px] font-bold uppercase tracking-wider">
             <Calendar className="h-3 w-3" /> {note.year}
          </span>
          <button 
            onClick={handleToggle} 
            className="p-2 rounded-full hover:bg-indigo-50 transition-colors text-slate-400 hover:text-indigo-500"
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
        <h3 className="font-bold text-lg text-slate-800 mb-4 line-clamp-2 leading-snug flex-grow group-hover:text-indigo-700 transition-colors" title={note.title}>{note.title}</h3>
        <div className="space-y-2.5 text-xs font-medium text-slate-500">
          <div className="flex items-center gap-2"><School className="h-3.5 w-3.5 text-slate-400" /><span className="truncate">{note.university}</span></div>
          <div className="flex items-center gap-2"><GraduationCap className="h-3.5 w-3.5 text-slate-400" /><span className="truncate">{note.course}</span></div>
          <div className="flex items-center gap-2"><BookOpen className="h-3.5 w-3.5 text-slate-400" /><span className="truncate">{note.subject}</span></div>
        </div>
      </div>
      <div className="p-4 bg-white/40 border-t border-white/60 flex justify-between items-center gap-2 backdrop-blur-sm">
        <Link href={`/notes/${note.id}`} className="flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-bold text-slate-600 hover:text-indigo-600 transition-colors group/link bg-white/50 rounded-xl hover:bg-white">
            Details <ArrowRight className="h-4 w-4 transition-transform group-hover/link:translate-x-1" />
        </Link>
        <div className="w-px h-6 bg-slate-200" />
        <a href={note.fileUrl} target="_blank" rel="noopener noreferrer" onClick={handleDownload} className="flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-bold text-indigo-600 hover:text-indigo-700 bg-indigo-50/50 hover:bg-indigo-100/50 rounded-xl transition-colors cursor-pointer">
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
          
          <div className="mb-3">
            <button onClick={() => router.back()} className="group flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-colors pl-2">
                <div className="p-2 rounded-full bg-white border border-slate-200 shadow-sm"><ArrowLeft className="h-4 w-4" /></div>
                <span className="font-medium text-sm">Back</span>
            </button>
          </div>

          <header className="text-center mb-8 md:mb-10">
              <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="text-2xl md:text-5xl font-bold text-slate-900 mb-3 tracking-tight">
                  Notes <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-blue-800">Repository</span>
              </motion.h1>
          </header>
          
          {/* Quick Stats Grid */}
    <div className="grid grid-cols-4 lg:grid-cols-4 gap-2 md:gap-4 mb-4 bg-blue-100/30 border border-blue-100 p-1 rounded-4xl">
            {[
              { label: 'Notes', value: uniqueValues.totalCount || '-', icon: Book, color: 'text-indigo-600', bg: 'bg-indigo-50' },
              { label: 'Universities', value: uniqueValues.universities.length || '-', icon: School, color: 'text-purple-600', bg: 'bg-purple-50' },
              { label: 'Courses', value: uniqueValues.courses.length || '-', icon: GraduationCap, color: 'text-blue-600', bg: 'bg-blue-50' },
              { label: 'Subjects', value: uniqueValues.subjects.length || '-', icon: Layers, color: 'text-emerald-600', bg: 'bg-emerald-50' },
            ].map((stat, i) => (
              <GlassCard key={i} delay={i * 0.1} className="flex flex-col items-center justify-center py-2 px-2">
                <div className={`p-2.5 rounded-xl ${stat.bg} ${stat.color} mb-1`}><stat.icon className="h-4.5 w-4.5" /></div>
                <p className="text-xl md:text-2xl font-bold text-slate-800">{stat.value}</p>
                <p className="text-[10px] md:text-xs font-bold text-slate-400 uppercase tracking-wide">{stat.label}</p>
              </GlassCard>
            ))}
          </div>

          {/* --- SMART RECOMMENDATIONS SECTION (iOS Widget Style) --- */}
          {currentUser && userProfile && !searchQuery && activeFilterCount === 0 && (
            <div className="mb-1 relative">
              {/* Premium Gradient Background for Section */}
              <div className="absolute inset-0 bg-gradient-to-r from-blue-100/50 via-indigo-100/50 to-purple-100/50 rounded-[2.5rem] blur-xl -z-10" />
              
              <div className="p-4 md:p-6 rounded-[2.5rem] border border-white/40 bg-white/30 backdrop-blur-md">
                
                {/* Personalized Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 px-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-indigo-600 fill-indigo-600" />
                      <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">Picked specially for you</span>
                    </div>
                    <h2 className="text-xl md:text-2xl font-bold text-slate-800">
                      Top Notes for <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600">{userProfile.university || "Students"}</span>
                    </h2>
                  </div>
                  
                  {userProfile.course && (
                    <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/60 rounded-full border border-white shadow-sm text-xs font-semibold text-slate-600">
                      <GraduationCap className="w-4 h-4 text-indigo-500" />
                      {userProfile.course}
                    </div>
                  )}
                </div>

                {/* Horizontal Scroll Container */}
                <div className="relative">
                  {recLoading ? (
                    <div className="flex gap-4 overflow-hidden pb-4">
                      {[...Array(3)].map((_, i) => (
                        <div key={i} className="min-w-[260px] md:min-w-[300px] h-48 bg-white/50 rounded-[24px] animate-pulse border border-white/50" />
                      ))}
                    </div>
                  ) : recommendations.length > 0 ? (
                    // Scrollable Area
                    <div className="flex gap-4 overflow-x-auto pb-6 snap-x snap-mandatory no-scrollbar px-2 -mx-2">
                      {recommendations.map((rec) => (
                        <RecommendationCard key={rec.id} note={rec} />
                      ))}
                      
                      {/* "See All" Card at the end */}
                      <Link href={`/?university=${userProfile.university}`} className="block min-w-[150px] snap-center">
                         <div className="h-full flex flex-col items-center justify-center bg-white/40 border border-white/50 rounded-[24px] hover:bg-white/60 transition-colors group cursor-pointer">
                            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 group-hover:bg-indigo-100 group-hover:text-indigo-600 transition-colors mb-2">
                               <ArrowRight className="w-6 h-6" />
                            </div>
                            <span className="text-xs font-bold text-slate-500 group-hover:text-indigo-600">View All</span>
                         </div>
                      </Link>
                    </div>
                  ) : (
                    <div className="text-center py-10 bg-white/40 rounded-[24px]">
                       <p className="text-slate-500 text-sm">No personalized recommendations yet. Start exploring!</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
          
          {/* UPDATED: Search Section - Slimmer, Expandable Input, Side Filter */}
          <GlassCard className="mb-6 md:mb-8 overflow-visible z-20 p-2 md:p-3 sticky top-4">
            <div className="flex flex-row gap-2 md:gap-4 items-center">
                <div className={`relative transition-all duration-300 ease-in-out ${isSearchFocused ? 'w-full' : 'flex-1'} group`}>
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                    <input 
                        type="text" 
                        placeholder="Search notes by title..." 
                        value={searchQuery} 
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onFocus={() => setIsSearchFocused(true)}
                        onBlur={() => setTimeout(() => setIsSearchFocused(false), 200)}
                        className="w-full pl-10 pr-10 py-3 bg-slate-50/50 hover:bg-slate-50 border-none rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:bg-white transition-all text-slate-700 text-sm font-medium placeholder:text-slate-400" 
                    />
                    {searchQuery && (<button onClick={() => setSearchQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-full transition-all"><X className="h-3 w-3" /></button>)}
                </div>
                
                {/* Mobile: Filter button hides when search is focused */}
                <div className={`flex gap-2 transition-all duration-300 ${isSearchFocused ? 'w-0 opacity-0 overflow-hidden md:w-auto md:opacity-100 md:overflow-visible' : 'w-auto opacity-100'}`}>
                      <button onClick={() => setShowDesktopFilters(prev => !prev)} className={`hidden md:flex items-center justify-center gap-2 px-5 py-3 rounded-2xl font-semibold transition-all border ${showDesktopFilters ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'}`}>
                        <Filter className="h-4 w-4" /> <span>Filter</span>
                        {activeFilterCount > 0 && (<span className="bg-indigo-600 text-white text-[10px] font-bold rounded-full h-5 w-5 flex items-center justify-center ml-1">{activeFilterCount}</span>)}
                      </button>
                      <button onClick={() => setShowMobileFilters(true)} className="md:hidden flex-shrink-0 flex items-center justify-center gap-2 px-4 py-3 bg-white border border-slate-200 text-slate-700 rounded-2xl relative shadow-sm">
                        <Filter className="h-4 w-4" />
                        {activeFilterCount > 0 && (<span className="absolute -top-1 -right-1 bg-indigo-600 text-white text-[9px] font-bold rounded-full h-4 w-4 flex items-center justify-center border-2 border-white">{activeFilterCount}</span>)}
                      </button>
                </div>
            </div>
            
            <AnimatePresence>
              {showDesktopFilters && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="pt-4 px-2 pb-2 mt-2 border-t border-slate-100 grid grid-cols-4 gap-4">
                    {['university', 'course', 'subject', 'year'].map(key => (
                      <div key={key}>
                        <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5 ml-1">{key}</label>
                        <div className="relative">
                            <select name={key} value={filters[key as keyof Filters]} onChange={(e) => setFilters(prev => ({ ...prev, [e.target.name]: e.target.value }))} className="w-full p-2.5 bg-slate-50/80 border border-slate-200 rounded-xl appearance-none focus:ring-2 focus:ring-indigo-500 focus:outline-none text-slate-700 text-sm font-medium cursor-pointer hover:bg-white transition-colors">
                                <option value="">All {key}s</option>
                                {(
                                    key === 'university' ? uniqueValues.universities :
                                    key === 'course' ? uniqueValues.courses :
                                    key === 'subject' ? uniqueValues.subjects :
                                    uniqueValues.years
                                    || []).map((opt) => (<option key={opt} value={opt}>{opt}</option>))}
                            </select>
                            <ChevronUp className="absolute right-3 top-1/2 -translate-y-1/2 h-3 w-3 text-slate-400 rotate-180 pointer-events-none" />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-end px-2 pb-2"><button onClick={resetFilters} className="text-xs font-semibold text-rose-500 hover:text-rose-600 hover:underline">Clear all filters</button></div>
                </motion.div>
              )}
            </AnimatePresence>
          </GlassCard>

          {/* Results Heading */}
          <div className="mb-3 flex items-center justify-between px-2">
              <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  {loading ? 'Searching...' : searchQuery ? 'Search Results' : 'All Notes'} 
                  <span className="px-2 py-0.5 bg-slate-100 text-slate-500 rounded-full text-xs font-medium">{notes.length}</span>
              </h2>
              {activeFilterCount > 0 && (
                  <div className="flex flex-wrap gap-2 justify-end">
                      {(Object.keys(filters) as Array<keyof Filters>).map(key => filters[key] && (
                          <span key={key} className="pl-2.5 pr-1 py-0.5 bg-white border border-indigo-100 text-indigo-700 rounded-full text-[10px] font-bold flex items-center gap-1 capitalize shadow-sm">
                              {filters[key]} <button onClick={() => removeFilter(key)} className="p-0.5 rounded-full hover:bg-indigo-50 text-indigo-400 hover:text-indigo-600"><X className="h-3 w-3" /></button>
                          </span>
                      ))}
                  </div>
              )}
          </div>

          {/* Main Grid */}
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
                              <span className="text-xs font-medium text-slate-400">Loading more...</span>
                          </>
                        ) : hasMore ? (
                          <span className="text-xs font-medium text-slate-300 mt-4 opacity-50">Scroll to load more</span>
                        ) : (
                          <div className="flex items-center gap-2 px-4 py-2 bg-slate-100/50 rounded-full mt-4">
                            <div className="w-2 h-2 rounded-full bg-slate-300" />
                            <span className="text-xs font-semibold text-slate-400">End of list</span>
                          </div>
                        )}
                  </div>
            </div>
          ) : (
              <div className="py-20 text-center">
                  <div className="max-w-md mx-auto flex flex-col items-center">
                      <div className="h-24 w-24 bg-white border border-slate-100 rounded-[2rem] flex items-center justify-center mb-6 shadow-xl shadow-slate-100"><Search className="h-10 w-10 text-slate-300" /></div>
                      <h3 className="text-xl font-bold text-slate-800 mb-2">No Notes Found</h3>
                      <p className="text-slate-500 text-sm mb-8 max-w-xs mx-auto leading-relaxed">
                          We couldn't find matches for your search. Try adjusting filters or keywords.
                      </p>
                      <button onClick={resetFilters} className="px-8 py-3.5 bg-slate-900 text-white font-bold rounded-2xl hover:bg-slate-800 shadow-lg shadow-slate-900/20 transition-all hover:-translate-y-1">Clear All Filters</button>
                  </div>
              </div>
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