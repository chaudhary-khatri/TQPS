"use client";

import React, { useEffect, useState, useMemo, Profiler } from "react";
import { db, auth } from "@/lib/firebaseConfig";
import { collection, query, onSnapshot, orderBy } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import Link from "next/link";
import { 
  Plus, Search, MessageCircle, Heart, 
  Filter, User, Clock, Users2,
  PersonStanding,
  LucidePersonStanding
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";

// --- Types ---
interface ForumPost {
  id: string;
  title: string;
  content: string;
  category?: string; 
  author: {
    name: string;
    photoURL?: string;
  };
  timestamp: any;
  likes: string[];
  replies: any[];
}

// --- Constants ---
const CORE_CATEGORIES = ["All", "General", "Q&A", "Showcase", "News"];

// --- Components ---

const GlassCard = ({ children, className = "", delay = 0, onClick }: { children: React.ReactNode; className?: string, delay?: number, onClick?: () => void }) => (
  <motion.div
    layout
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, scale: 0.95 }}
    transition={{ duration: 0.3, delay: delay, ease: "easeOut" }}
    onClick={onClick}
    className={`relative overflow-hidden bg-white/70 backdrop-blur-xl border border-white/50 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-3xl p-5 sm:p-6 hover:shadow-indigo-500/10 hover:border-indigo-300/50 transition-all duration-300 ${className}`}
  >
    {children}
  </motion.div>
);

const PostSkeleton = () => (
  <div className="bg-white/40 backdrop-blur-md border border-white/30 rounded-3xl p-5 sm:p-6 w-full mb-4">
    <div className="flex flex-col sm:flex-row gap-4">
      <div className="flex-1 space-y-3">
        {/* Header Skeleton */}
        <div className="flex items-center gap-2 mb-2">
          <div className="h-5 w-16 bg-slate-200/50 rounded-md animate-pulse" />
          <div className="h-3 w-20 bg-slate-200/50 rounded animate-pulse" />
        </div>
        {/* Title & Content Skeleton */}
        <div className="h-6 bg-slate-200/50 rounded-lg w-3/4 animate-pulse" />
        <div className="space-y-2">
          <div className="h-4 bg-slate-200/50 rounded-lg w-full animate-pulse" />
          <div className="h-4 bg-slate-200/50 rounded-lg w-5/6 animate-pulse" />
        </div>
        {/* Footer Skeleton */}
        <div className="flex items-center justify-between mt-4">
          <div className="flex items-center gap-2">
             <div className="h-6 w-6 rounded-full bg-slate-200/50 animate-pulse" />
             <div className="h-3 w-24 bg-slate-200/50 rounded animate-pulse" />
          </div>
          <div className="h-4 w-16 bg-slate-200/50 rounded animate-pulse" />
        </div>
      </div>
    </div>
  </div>
);

export default function CommunityFeed() {
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [user, setUser] = useState<any>(null);
  
  // Preference State
  const [activeCategory, setActiveCategory] = useState("All");

  // 1. Load User Preference
  useEffect(() => {
    const savedPref = localStorage.getItem("forum_category_preference");
    if (savedPref) setActiveCategory(savedPref);
  }, []);

  // 2. Save Preference
  const handleCategoryChange = (category: string) => {
    setActiveCategory(category);
    localStorage.setItem("forum_category_preference", category);
  };

  // 3. Data Fetching
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, setUser);
    const q = query(collection(db, "forumPosts"), orderBy("timestamp", "desc"));
    
    const unsubPosts = onSnapshot(q, (snapshot) => {
      setPosts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ForumPost)));
      setTimeout(() => setLoading(false), 800);
    });
    return () => { unsubAuth(); unsubPosts(); };
  }, []);

  // 4. Dynamic Categories
  const availableCategories = useMemo(() => {
    const uniqueFromPosts = new Set(posts.map(p => p.category?.trim() || "General"));
    const merged = Array.from(new Set([...CORE_CATEGORIES, ...uniqueFromPosts]));
    return ["All", ...merged.filter(c => c !== "All").sort()];
  }, [posts]);

  // 5. Filtering Logic
  const filteredPosts = useMemo(() => {
    return posts.filter(post => {
      const matchesSearch = 
        post.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
        post.content.toLowerCase().includes(searchTerm.toLowerCase());
      
      const postCategory = post.category || "General"; 
      const matchesCategory = activeCategory === "All" || postCategory === activeCategory;

      return matchesSearch && matchesCategory;
    });
  }, [posts, searchTerm, activeCategory]);

  return (
    <>
      {/* Background Ambience */}
      <div className="fixed inset-0 -z-10 bg-[#F5F7FA] overflow-hidden">
        <div className="absolute top-[-10%] right-[20%] w-[500px] h-[500px] rounded-full bg-purple-200/30 blur-[120px] animate-pulse" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[600px] h-[600px] rounded-full bg-blue-200/30 blur-[120px]" />
      </div>

      <div className="min-h-screen pt-12 pb-12 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          
          {/* Header Section */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-6">
            <div>
              <motion.div 
                initial={{ opacity: 0, x: -20 }} 
                animate={{ opacity: 1, x: 0 }}
                className="flex items-center gap-3 mb-2"
              >
                <div className="p-2.5 bg-indigo-600 rounded-xl text-white shadow-lg shadow-indigo-200">
                  <Users2 className="h-6 w-6" />
                </div>
                <h1 className="text-2xl md:text-4xl font-extrabold text-slate-900 tracking-tight">
                  Community <span className="text-indigo-600">Hub</span>
                </h1>
              </motion.div>
              <p className="text-slate-500 font-medium text-sm md:text-base">Join the conversation and share your ideas.</p>
            </div>

            <Link href="/forum/create" className="w-full md:w-auto">
              <motion.button 
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="w-full md:w-auto px-6 py-3.5 bg-slate-900 text-white font-bold rounded-2xl shadow-xl hover:shadow-2xl hover:bg-slate-800 transition-all flex items-center justify-center gap-2 ring-4 ring-white/50"
              >
                <Plus className="h-5 w-5" /> 
                <span>New Discussion</span>
              </motion.button>
            </Link>
          </div>

          {/* Controls Bar (Static - No Longer Sticky) */}
          <div className="mb-8 space-y-4">
            
            {/* Search Input */}
            <GlassCard className="!p-2 flex items-center gap-2 !rounded-2xl shadow-sm border-white/60">
              <Search className="h-5 w-5 text-slate-400 ml-3 shrink-0" />
              <input 
                type="text" 
                placeholder="Search topics..." 
                className="flex-1 bg-transparent border-none focus:ring-0 text-slate-700 placeholder:text-slate-400 h-10 text-base min-w-0"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </GlassCard>

            {/* Swipeable Category Filters */}
            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
              {availableCategories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => handleCategoryChange(cat)}
                  className={`
                    px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all duration-200 border flex-shrink-0
                    ${activeCategory === cat 
                      ? "bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-200 transform scale-105" 
                      : "bg-white/60 text-slate-600 border-white/40 hover:bg-white hover:scale-105"
                    }
                  `}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Feed Content */}
          <div className="min-h-[400px]">
            {loading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((n) => <PostSkeleton key={n} />)}
              </div>
            ) : filteredPosts.length === 0 ? (
              <GlassCard className="text-center py-16 sm:py-20">
                <div className="mb-6 inline-flex p-6 bg-slate-50 rounded-full border border-slate-100">
                  <Filter className="h-8 w-8 sm:h-10 sm:w-10 text-slate-300" />
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-slate-700 mb-2">No posts found in "{activeCategory}"</h3>
                <p className="text-slate-500 max-w-xs mx-auto mb-6 text-sm sm:text-base">
                  Be the first to post in this category or check your search terms.
                </p>
                <button 
                  onClick={() => { setSearchTerm(""); handleCategoryChange("All"); }}
                  className="text-indigo-600 font-bold hover:underline text-sm"
                >
                  Clear all filters
                </button>
              </GlassCard>
            ) : (
              <motion.div layout className="grid gap-4">
                <AnimatePresence mode="popLayout">
                  {filteredPosts.map((post, i) => (
                    <Link key={post.id} href={`/forum/${post.id}`} className="block">
                      <GlassCard 
                        delay={i * 0.05} 
                        className="group hover:!border-indigo-400/30 cursor-pointer !p-5 sm:!p-6"
                      >
                        <div className="flex flex-col sm:flex-row gap-4">
                          
                          {/* Content Column */}
                          <div className="flex-1 min-w-0">
                            {/* Meta Header */}
                            <div className="flex items-center gap-2 mb-3">
                              <span className={`
                                px-2.5 py-1 rounded-lg text-[10px] sm:text-xs font-bold uppercase tracking-wider
                                ${post.category === 'News' ? 'bg-red-100 text-red-600' : 
                                  post.category === 'Q&A' ? 'bg-amber-100 text-amber-600' : 
                                  post.category === 'Showcase' ? 'bg-purple-100 text-purple-600' :
                                  'bg-indigo-50 text-indigo-600'}
                              `}>
                                {post.category || "General"}
                              </span>
                              <span className="text-xs text-slate-400 flex items-center gap-1">
                                <Clock className="h-3 w-3" /> 
                                {post.timestamp ? new Date(post.timestamp.seconds * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Just now'}
                              </span>
                            </div>

                            <h2 className="text-lg sm:text-xl font-bold text-slate-900 mb-2 group-hover:text-indigo-600 transition-colors line-clamp-2 leading-tight">
                              {post.title}
                            </h2>
                            <p className="text-slate-500 text-sm line-clamp-2 leading-relaxed mb-4">
                              {post.content}
                            </p>
                            
                            {/* Mobile: Footer row with Author and Stats combined */}
                            <div className="flex items-center justify-between sm:justify-start gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 sm:border-none mt-2 sm:mt-0">
                               <div className="flex items-center gap-2">
                                {post.author.photoURL ? (
                                  <Image src={post.author.photoURL} alt="" width={24} height={24} className="rounded-full ring-2 ring-white" />
                                ) : (
                                  <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center ring-2 ring-white">
                                    <User className="h-3 w-3 text-slate-400" />
                                  </div>
                                )}
                                <span className="text-xs font-bold text-slate-600 max-w-[500px]">{post.author.name}</span>
                              </div>

                              {/* Mobile Stats */}
                              <div className="flex sm:hidden items-center gap-4">
                                <div className="flex items-center gap-1.5 text-slate-400">
                                  <Heart className="h-3.5 w-3.5" />
                                  <span className="text-xs font-bold">{post.likes?.length || 0}</span>
                                </div>
                                <div className="flex items-center gap-1.5 text-slate-400">
                                  <MessageCircle className="h-3.5 w-3.5" />
                                  <span className="text-xs font-bold">{post.replies?.length || 0}</span>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Desktop Stats Column */}
                          <div className="hidden sm:flex flex-col items-end justify-center gap-2 pl-4 border-l border-slate-100 min-w-[80px]">
                            <div className="flex items-center gap-1.5 text-slate-500 group-hover:text-pink-500 transition-colors bg-slate-50 px-2 py-1 rounded-lg w-full justify-end">
                              <Heart className="h-4 w-4" />
                              <span className="text-xs font-bold">{post.likes?.length || 0}</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-slate-500 group-hover:text-indigo-600 transition-colors bg-slate-50 px-2 py-1 rounded-lg w-full justify-end">
                              <MessageCircle className="h-4 w-4" />
                              <span className="text-xs font-bold">{post.replies?.length || 0}</span>
                            </div>
                          </div>

                        </div>
                      </GlassCard>
                    </Link>
                  ))}
                </AnimatePresence>
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}