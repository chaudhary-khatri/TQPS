'use client';

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "@/lib/firebaseConfig";
import { 
  ArrowLeft, 
  FileText, 
  StickyNote, 
  Search, 
  X, 
  ChevronDown, 
  ChevronUp, 
  Library,
  Filter,
  ArrowUpRight,
  Sparkles
} from "lucide-react";
import { toast } from "react-hot-toast";
import { motion, AnimatePresence } from "framer-motion";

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

interface SavedItem {
  id: string;
  title: string;
  date: Date;
  type: "Saved Paper" | "Saved Note" | "AI Note";
}

export default function CombinedCollectionPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [savedPapers, setSavedPapers] = useState<SavedItem[]>([]);
  const [savedNotes, setSavedNotes] = useState<SavedItem[]>([]);
  const [savedAINotes, setSavedAINotes] = useState<SavedItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [filter, setFilter] = useState<"All" | "Papers" | "Notes" | "AI Notes">("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [error, setError] = useState<string | null>(null);
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const itemsPerPage = 8;

  // --- Fetch Logic ---
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        router.replace("/login");
      } else {
        setUser(currentUser);
        const userDocRef = doc(db, "users", currentUser.uid);
        
        const unsubscribeSnapshot = onSnapshot(
          userDocRef,
          (docSnap) => {
            try {
              if (docSnap.exists()) {
                const data = docSnap.data();
                
                // Helper to deduplicate items by ID
                const getUniqueItems = (items: any[], type: SavedItem["type"]): SavedItem[] => {
                    const seen = new Set();
                    return (items || []).reduce((acc: SavedItem[], item: any) => {
                        // Ensure item has an ID and we haven't seen it before
                        if (item.id && !seen.has(item.id)) {
                            seen.add(item.id);
                            acc.push({
                                id: item.id,
                                title: item.title,
                                date: new Date(item.date),
                                type: type,
                            });
                        }
                        return acc;
                    }, []);
                };
                
                // Process and deduplicate each category
                setSavedPapers(getUniqueItems(data.savedPapers, "Saved Paper"));
                setSavedNotes(getUniqueItems(data.savedNotes, "Saved Note"));
                setSavedAINotes(getUniqueItems(data.savedAINotes, "AI Note"));
                
                setError(null);
              }
            } catch (err) {
              console.error("Error processing data:", err);
              setError("Failed to process your collection data");
            } finally {
              setLoading(false);
            }
          },
          (error) => {
            console.error("Error fetching collection data:", error);
            setError("Failed to load your collection");
            setLoading(false);
          }
        );
        
        return () => unsubscribeSnapshot();
      }
    });
    
    return () => unsubscribeAuth();
  }, [router]);

  // --- Data Processing ---
  const combinedItems: SavedItem[] = useMemo(() => {
    return [...savedPapers, ...savedNotes, ...savedAINotes];
  }, [savedPapers, savedNotes, savedAINotes]);

  const filteredItems: SavedItem[] = useMemo(() => {
    return combinedItems
      .filter(item => {
        const matchesType = filter === "All" || 
          (filter === "Papers" && item.type === "Saved Paper") || 
          (filter === "Notes" && item.type === "Saved Note") ||
          (filter === "AI Notes" && item.type === "AI Note");
        
        const matchesSearch = !searchQuery || 
          item.title.toLowerCase().includes(searchQuery.toLowerCase());
        
        return matchesType && matchesSearch;
      })
      .sort((a, b) => {
        return sortOrder === "newest" 
          ? b.date.getTime() - a.date.getTime() 
          : a.date.getTime() - b.date.getTime();
      });
  }, [combinedItems, filter, searchQuery, sortOrder]);

  const totalPages = Math.ceil(filteredItems.length / itemsPerPage);
  const paginatedItems = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredItems.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredItems, currentPage, itemsPerPage]);

  useEffect(() => setCurrentPage(1), [filter, searchQuery, sortOrder]);

  const navigateToItem = useCallback((item: SavedItem) => {
    if (item.type === "Saved Paper") {
      router.push(`/question-papers/${item.id}`);
    } else if (item.type === "Saved Note") {
      router.push(`/notes/${item.id}`);
    } else if (item.type === "AI Note") {
        router.push(`/ai-notes/${item.id}`);
    }
  }, [router]);

  const clearSearch = useCallback(() => setSearchQuery(""), []);

  // --- Loading State ---
  if (loading) {
    return (
      <div className="min-h-screen py-6 mt-20 md:mt-0 bg-[#F5F7FA]">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
            <div className="animate-pulse space-y-8">
              <div className="h-8 w-32 bg-slate-200 rounded-full"></div>
              <div className="h-12 w-64 bg-slate-200 rounded-xl mx-auto"></div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[...Array(6)].map((_, i) => (
                   <div key={i} className="h-24 bg-white/50 rounded-3xl border border-white/40"></div>
                ))}
              </div>
            </div>
        </div>
      </div>
    );
  }

  // --- Error State ---
  if (error) {
    return (
      <div className="min-h-screen py-6 mt-20 md:mt-0 bg-[#F5F7FA] flex items-center justify-center">
        <GlassCard className="max-w-md text-center border-red-100">
          <div className="bg-red-50 text-red-600 p-4 rounded-2xl mb-4 inline-flex">
            <X className="h-8 w-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-800">Unable to Load Collection</h2>
          <p className="mt-2 text-slate-500 text-sm mb-6">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="bg-slate-900 text-white px-6 py-2.5 rounded-xl hover:bg-slate-800 transition-colors text-sm font-medium shadow-lg shadow-slate-900/20"
          >
            Try Again
          </button>
        </GlassCard>
      </div>
    );
  }

  return (
    <>
      {/* --- Ambient Background --- */}
      <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
        <div className="absolute top-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-blue-300/20 blur-[120px]" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-purple-300/20 blur-[120px]" />
      </div>

      <div className="min-h-screen py-8 mt-20 md:mt-0 transition-colors duration-300 font-sans text-slate-800">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
          
          {/* Header Section */}
          <div className="mb-10">
            <button
              onClick={() => router.back()}
              className="group flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-colors mb-6"
            >
              <div className="p-2 rounded-full bg-white/60 border border-slate-200 shadow-sm group-hover:shadow-md transition-all backdrop-blur-sm">
                <ArrowLeft className="h-4 w-4" />
              </div>
              <span className="font-medium text-sm">Back</span>
            </button>

            <div className="text-center space-y-2">
              <motion.div 
                 initial={{ opacity: 0, scale: 0.9 }}
                 animate={{ opacity: 1, scale: 1 }}
                 className="inline-flex p-3 bg-white/40 border border-white/60 rounded-2xl shadow-sm backdrop-blur-md mb-2"
              >
                  <Library className="h-8 w-8 text-indigo-500" />
              </motion.div>
              <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
                Your Collection
              </h1>
              <p className="text-slate-500 text-sm font-medium">
                 {filteredItems.length} {filteredItems.length === 1 ? "saved item" : "saved items"} in your library
              </p>
            </div>
          </div>

          {/* Controls: Search, Sort, Filter */}
          <GlassCard className="mb-8 !p-4">
              <div className="flex flex-col lg:flex-row gap-4 justify-between items-center">
                
                {/* Search Bar */}
                <div className="relative w-full lg:max-w-md group">
                  <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                    <Search className="h-4 w-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                  </div>
                  <input
                    type="text"
                    placeholder="Search titles..."
                    className="w-full pl-10 pr-10 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 transition-all outline-none"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  {searchQuery && (
                    <button
                      onClick={clearSearch}
                      className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 transition-colors"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {/* Filters & Sort */}
                <div className="flex flex-wrap gap-3 w-full lg:w-auto justify-center lg:justify-end">
                  
                  {/* Filter Pills */}
                  <div className="flex bg-slate-100/80 p-1 rounded-xl">
                    {(["All", "Papers", "Notes", "AI Notes"] as const).map((option) => (
                      <button
                        key={option}
                        onClick={() => setFilter(option)}
                        className={`
                          flex items-center px-4 py-1.5 rounded-lg text-xs font-bold transition-all
                          ${filter === option
                            ? "bg-white text-indigo-600 shadow-sm"
                            : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
                          }
                        `}
                      >
                          {option}
                      </button>
                    ))}
                  </div>

                  {/* Sort Dropdown */}
                  <div className="relative">
                    <button
                      onClick={() => setShowSortDropdown(!showSortDropdown)}
                      className="flex items-center px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors shadow-sm"
                    >
                      <Filter className="mr-2 h-3 w-3" />
                      {sortOrder === "newest" ? "Newest First" : "Oldest First"}
                      {showSortDropdown ? <ChevronUp className="ml-2 h-3 w-3" /> : <ChevronDown className="ml-2 h-3 w-3" />}
                    </button>
                    
                    <AnimatePresence>
                      {showSortDropdown && (
                        <motion.div 
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 10 }}
                          className="absolute right-0 z-20 mt-2 w-40 bg-white/90 backdrop-blur-xl border border-white/40 rounded-xl shadow-xl overflow-hidden p-1"
                        >
                          <button
                            onClick={() => { setSortOrder("newest"); setShowSortDropdown(false); }}
                            className={`w-full text-left px-3 py-2 text-xs font-medium rounded-lg transition-colors ${sortOrder === "newest" ? "bg-indigo-50 text-indigo-600" : "hover:bg-slate-100 text-slate-600"}`}
                          >
                            Newest First
                          </button>
                          <button
                            onClick={() => { setSortOrder("oldest"); setShowSortDropdown(false); }}
                            className={`w-full text-left px-3 py-2 text-xs font-medium rounded-lg transition-colors ${sortOrder === "oldest" ? "bg-indigo-50 text-indigo-600" : "hover:bg-slate-100 text-slate-600"}`}
                          >
                            Oldest First
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                </div>
             </div>
          </GlassCard>

          {/* List Content */}
          {filteredItems.length === 0 ? (
            <GlassCard className="text-center py-16">
              <div className="mx-auto bg-slate-50 rounded-full p-6 w-24 h-24 flex items-center justify-center mb-6 border border-slate-100">
                <Search className="h-10 w-10 text-slate-300" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">
                {searchQuery ? "No matches found" : "Your collection is empty"}
              </h3>
              <p className="text-slate-500 text-sm max-w-sm mx-auto mb-6">
                {searchQuery
                  ? "Try adjusting your search terms or filters."
                  : "Saved papers and study notes will appear here for quick access."}
              </p>
              {searchQuery && (
                <button
                  onClick={clearSearch}
                  className="text-indigo-600 hover:text-indigo-700 font-semibold text-sm flex items-center justify-center gap-1"
                >
                  <X className="h-3 w-3" /> Clear filters
                </button>
              )}
            </GlassCard>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <AnimatePresence mode='popLayout'>
                  {paginatedItems.map((item, index) => (
                    <motion.div
                      layout
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.2, delay: index * 0.05 }}
                      // Unique key fix: Ensuring ID is unique via deduplication in useEffect
                      key={`${item.type}-${item.id}`}
                      onClick={() => navigateToItem(item)}
                      className="group cursor-pointer"
                    >
                      <div className="relative overflow-hidden bg-white/70 backdrop-blur-md border border-white/50 hover:border-indigo-200/50 shadow-sm hover:shadow-[0_8px_30px_rgb(0,0,0,0.06)] rounded-2xl p-5 transition-all duration-300 hover:-translate-y-1">
                        
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-start gap-4">
                            {/* Icon Box */}
                            <div className={`
                              p-3 rounded-xl flex-shrink-0
                              ${item.type === "Saved Paper" 
                                ? "bg-blue-50 text-blue-600" 
                                : item.type === "AI Note" 
                                    ? "bg-emerald-50 text-emerald-600"
                                    : "bg-amber-50 text-amber-600"}
                            `}>
                              {item.type === "Saved Paper" ? <FileText className="h-6 w-6" /> : item.type === "AI Note" ? <Sparkles className="h-6 w-6" /> : <StickyNote className="h-6 w-6" />}
                            </div>

                            <div className="min-w-0">
                                <h5 className="font-bold text-slate-800 text-base leading-tight truncate pr-4 group-hover:text-indigo-600 transition-colors">
                                  {item.title}
                                </h5>
                                <div className="flex items-center gap-2 mt-2">
                                    <span className={`
                                      px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide border
                                      ${item.type === "Saved Paper" 
                                        ? "bg-blue-100/50 text-blue-700 border-blue-100" 
                                        : item.type === "AI Note"
                                            ? "bg-emerald-100/50 text-emerald-700 border-emerald-100"
                                            : "bg-amber-100/50 text-amber-700 border-amber-100"}
                                    `}>
                                      {item.type === "Saved Paper" ? "Paper" : item.type === "AI Note" ? "AI Note" : "Note"}
                                    </span>
                                    <span className="text-xs text-slate-400 font-medium">
                                      {item.date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                                    </span>
                                </div>
                            </div>
                          </div>
                          
                          <ArrowUpRight className="h-4 w-4 text-slate-300 group-hover:text-indigo-500 transition-colors opacity-0 group-hover:opacity-100" />
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="mt-10 flex flex-col sm:flex-row justify-between items-center gap-4 bg-white/40 backdrop-blur-sm border border-white/40 rounded-2xl p-4">
                  <div className="text-slate-500 text-xs font-medium">
                    Showing <span className="text-slate-900 font-bold">{Math.min(paginatedItems.length, itemsPerPage)}</span> of <span className="text-slate-900 font-bold">{filteredItems.length}</span>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                      disabled={currentPage === 1}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                        currentPage === 1 
                          ? "border-transparent text-slate-300 cursor-not-allowed" 
                          : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:shadow-sm"
                      }`}
                    >
                      Previous
                    </button>
                    
                    <div className="flex items-center gap-1">
                      {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                        const page = currentPage <= 3 
                          ? i + 1 
                          : currentPage >= totalPages - 2 
                            ? totalPages - 4 + i 
                            : currentPage - 2 + i;
                        
                        return page > 0 && page <= totalPages ? (
                          <button
                            key={page}
                            onClick={() => setCurrentPage(page)}
                            className={`w-8 h-8 rounded-lg text-xs font-bold transition-all ${
                              currentPage === page
                                ? "bg-slate-900 text-white shadow-md shadow-slate-900/20"
                                : "text-slate-500 hover:bg-white/60 hover:text-slate-900"
                            }`}
                          >
                            {page}
                          </button>
                        ) : null;
                      })}
                    </div>
                    
                    <button
                      onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                      disabled={currentPage === totalPages}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                        currentPage === totalPages 
                          ? "border-transparent text-slate-300 cursor-not-allowed" 
                          : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:shadow-sm"
                      }`}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}