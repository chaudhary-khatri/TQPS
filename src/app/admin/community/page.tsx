'use client';

import React, { useState, useEffect, useMemo } from "react";
import { 
  collection, 
  query, 
  onSnapshot, 
  deleteDoc, 
  doc, 
  orderBy, 
  Timestamp 
} from "firebase/firestore";
import { db } from "@/lib/firebaseConfig";
import { toast } from "react-hot-toast";
import { 
  Users, MessageSquare, Trash2, Search, 
  MoreHorizontal, Loader2, ArrowUpRight, 
  ArrowDownRight, X, AlertCircle, MessageCircle,
  ChevronDown, Filter, Eye, Heart
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { DeleteConfirmationModal } from "@/app/admin/components/DeleteModal";
import { clsx } from "clsx";

// --- Components ---

const GlassCard = ({ children, className = "", delay = 0, onClick }: { children: React.ReactNode; className?: string, delay?: number, onClick?: () => void }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay: delay, ease: "easeOut" }}
    onClick={onClick}
    className={`
      relative overflow-hidden
      bg-white/70 backdrop-blur-xl 
      border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)]
      rounded-2xl md:rounded-3xl p-4 md:p-6
      ${className}
    `}
  >
    {children}
  </motion.div>
);

const StatsCard = ({
  title,
  value,
  icon,
  change,
  changeType,
  loading = false,
  colorClass = "bg-blue-50 text-blue-600"
}: {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  change?: string;
  changeType?: "increase" | "decrease";
  loading?: boolean;
  colorClass?: string;
}) => {
  if (loading) {
    return <div className="h-[120px] md:h-[140px] w-full animate-pulse rounded-2xl md:rounded-3xl bg-white/50 border border-white/40"></div>;
  }

  return (
    <GlassCard className="flex flex-col justify-between group hover:shadow-md transition-all duration-300 !p-4 md:!p-6 h-full">
      <div className="flex justify-between items-start mb-3 md:mb-4">
        <div className={`p-2 md:p-3 rounded-xl md:rounded-2xl ${colorClass}`}>
          {/* ✅ FIX: Cast to ReactElement<any> to allow 'size' prop */}
          {React.cloneElement(icon as React.ReactElement<any>, { size: 18, className: "md:w-6 md:h-6" })}
        </div>
        {change && changeType && (
            <span
              className={clsx("flex items-center text-[10px] md:text-xs font-bold px-1.5 py-0.5 md:px-2 md:py-1 rounded-full", {
                "bg-emerald-100 text-emerald-700": changeType === "increase",
                "bg-rose-100 text-rose-700": changeType === "decrease",
              })}
            >
              {changeType === "increase" ? <ArrowUpRight size={10} className="mr-0.5 md:mr-1" /> : <ArrowDownRight size={10} className="mr-0.5 md:mr-1" />}
              {change}
            </span>
        )}
      </div>
      <div>
        <h4 className="text-slate-500 font-medium text-xs md:text-sm mb-0.5 md:mb-1 truncate">{title}</h4>
        <h3 className="text-xl md:text-3xl font-bold text-slate-800 tracking-tight">{value}</h3>
      </div>
    </GlassCard>
  );
};

// --- Types ---
interface ForumPost {
  id: string;
  title: string;
  content: string;
  author: {
    name: string;
    email: string;
    uid: string;
    photoURL?: string;
  };
  likes: string[]; // Array of user UIDs
  replies?: any[]; // Array of replies
  views: number;
  timestamp: Timestamp;
  category?: string;
}

export default function CommunityManager() {
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [sortOption, setSortOption] = useState("latest"); // 'latest' | 'oldest' | 'most_liked' | 'most_commented' | 'most_viewed'
  
  // Delete Modal State
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    id: "",
    title: "",
    isDeleting: false
  });

  // Fetch Posts
  useEffect(() => {
    const q = query(collection(db, "forumPosts"), orderBy("timestamp", "desc"));
    const unsubscribe = onSnapshot(q, 
      (snapshot) => {
        const fetchedPosts = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as ForumPost));
        setPosts(fetchedPosts);
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching posts:", error);
        toast.error("Failed to load community posts");
        setLoading(false);
      }
    );
    return () => unsubscribe();
  }, []);

  // Filter & Sort Posts
  const processedPosts = useMemo(() => {
    let result = [...posts];

    // 1. Filter by Search
    if (searchTerm.trim()) {
      const lowerTerm = searchTerm.toLowerCase();
      result = result.filter(post => 
        post.title.toLowerCase().includes(lowerTerm) || 
        post.author?.name.toLowerCase().includes(lowerTerm) ||
        post.content.toLowerCase().includes(lowerTerm)
      );
    }

    // 2. Sort Logic
    result.sort((a, b) => {
      switch (sortOption) {
        case "latest":
          return (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0);
        case "oldest":
          return (a.timestamp?.seconds || 0) - (b.timestamp?.seconds || 0);
        case "most_liked":
          return (b.likes?.length || 0) - (a.likes?.length || 0);
        case "most_commented":
          return (b.replies?.length || 0) - (a.replies?.length || 0);
        case "most_viewed":
          return (b.views || 0) - (a.views || 0);
        default:
          return 0;
      }
    });

    return result;
  }, [posts, searchTerm, sortOption]);

  // Stats Calculation
  const stats = useMemo(() => {
    const totalPosts = posts.length;
    const totalViews = posts.reduce((acc, curr) => acc + (curr.views || 0), 0);
    const totalLikes = posts.reduce((acc, curr) => acc + (curr.likes?.length || 0), 0);
    const totalComments = posts.reduce((acc, curr) => acc + (curr.replies?.length || 0), 0);
    
    // Simple "Today" metric
    const today = new Date();
    const postsToday = posts.filter(p => {
        const date = p.timestamp?.toDate();
        return date && date.getDate() === today.getDate() && date.getMonth() === today.getMonth() && date.getFullYear() === today.getFullYear();
    }).length;

    return { totalPosts, totalViews, totalLikes, totalComments, postsToday };
  }, [posts]);

  // Delete Handlers
  const handleDeleteRequest = (post: ForumPost) => {
    setDeleteModal({
      isOpen: true,
      id: post.id,
      title: post.title,
      isDeleting: false
    });
  };

  const confirmDelete = async () => {
    if (!deleteModal.id) return;
    setDeleteModal(prev => ({ ...prev, isDeleting: true }));
    
    try {
      await deleteDoc(doc(db, "forumPosts", deleteModal.id));
      toast.success("Post deleted successfully");
      setDeleteModal(prev => ({ ...prev, isOpen: false, isDeleting: false }));
    } catch (error) {
      console.error("Delete error:", error);
      toast.error("Failed to delete post");
      setDeleteModal(prev => ({ ...prev, isDeleting: false }));
    }
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return "-";
    const date = timestamp.toDate();
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
  };

  return (
    <div className="min-h-screen p-4 sm:p-6 lg:p-8 font-sans text-slate-800">
      <div className="max-w-7xl mx-auto">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
           <div>
              <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                 <Users className="h-6 w-6 md:h-8 md:w-8 text-indigo-600" />
                 Community Manager
              </h1>
              <p className="text-slate-500 text-xs md:text-sm mt-1">Moderate discussions and user interactions.</p>
           </div>
        </div>

        {/* Stats Grid - 2x2 on Mobile */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6 md:mb-8">
            <StatsCard 
                title="Total Posts" 
                value={stats.totalPosts} 
                icon={<MessageCircle />} 
                loading={loading}
                colorClass="bg-indigo-50 text-indigo-600" 
            />
            <StatsCard 
                title="Total Comments" 
                value={stats.totalComments} 
                icon={<MessageSquare />} 
                loading={loading}
                colorClass="bg-pink-50 text-pink-600" 
            />
            <StatsCard 
                title="Total Likes" 
                value={stats.totalLikes} 
                icon={<Heart />} 
                loading={loading}
                colorClass="bg-rose-50 text-rose-600" 
            />
            <StatsCard 
                title="Total Views" 
                value={stats.totalViews.toLocaleString()} 
                icon={<Eye />} 
                loading={loading}
                colorClass="bg-amber-50 text-amber-600" 
            />
        </div>

        {/* Main Content Area */}
        <GlassCard className="!p-0 overflow-hidden min-h-[500px]">
            {/* Toolbar: Search + Sort */}
            <div className="px-4 md:px-6 py-4 md:py-5 border-b border-white/40 flex flex-col md:flex-row md:items-center md:justify-between gap-3 md:gap-4 bg-white/30 backdrop-blur-sm">
                <div className="flex items-center justify-between w-full md:w-auto gap-4">
                    <h3 className="text-base md:text-lg font-bold text-slate-900 shrink-0 flex items-center gap-2">
                        Discussions
                        <span className="px-2 py-0.5 rounded-full bg-slate-200/50 text-slate-600 text-[10px] md:text-xs font-semibold">
                            {processedPosts.length}
                        </span>
                    </h3>
                    
                    {/* Mobile Only: Sort Button (Icon) */}
                    <div className="md:hidden relative">
                        <select 
                            value={sortOption}
                            onChange={(e) => setSortOption(e.target.value)}
                            className="appearance-none bg-white/50 border border-white/60 pl-3 pr-8 py-2 rounded-xl text-xs font-bold text-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-100 w-full"
                        >
                            <option value="latest">Latest</option>
                            <option value="oldest">Oldest</option>
                            <option value="most_liked">Most Liked</option>
                            <option value="most_commented">Most Commented</option>
                            <option value="most_viewed">Most Viewed</option>
                        </select>
                        <Filter size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-indigo-500 pointer-events-none" />
                    </div>
                </div>
                
                <div className="flex items-center gap-3 w-full md:w-auto">
                    {/* Desktop: Sort Dropdown */}
                    <div className="hidden md:block relative min-w-[160px]">
                        <select
                            value={sortOption}
                            onChange={(e) => setSortOption(e.target.value)}
                            className="appearance-none w-full bg-white/50 border border-white/60 pl-3 pr-8 py-2 rounded-xl text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-100 cursor-pointer hover:bg-white/80 transition-colors"
                        >
                            <option value="latest">Sort: Latest</option>
                            <option value="oldest">Sort: Oldest</option>
                            <option value="most_liked">Sort: Most Liked</option>
                            <option value="most_commented">Sort: Most Commented</option>
                            <option value="most_viewed">Sort: Most Viewed</option>
                        </select>
                        <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    </div>

                    {/* Smart Expandable Search Input */}
                    <div className={`relative w-full md:max-w-xs group transition-all duration-300`}>
                        <input 
                            type="text" 
                            placeholder="Search posts..." 
                            value={searchTerm} 
                            onChange={e => setSearchTerm(e.target.value)} 
                            onFocus={() => setIsSearchFocused(true)}
                            onBlur={() => setTimeout(() => setIsSearchFocused(false), 200)}
                            className="w-full pl-9 pr-8 py-2 bg-white/50 border border-white/60 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 transition-all outline-none placeholder:text-slate-400" 
                        />
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                        {searchTerm && (
                            <button onClick={() => setSearchTerm('')} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600">
                                <X size={14} />
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Content List */}
            {loading ? (
                <div className="p-10 flex justify-center">
                    <Loader2 className="h-8 w-8 text-indigo-500 animate-spin" />
                </div>
            ) : processedPosts.length === 0 ? (
                <div className="text-center py-20 px-6">
                    <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
                        <MessageSquare size={24} className="text-slate-300" />
                    </div>
                    <h4 className="text-lg font-bold text-slate-800">No Posts Found</h4>
                    <p className="mt-1 text-sm text-slate-500">
                        {searchTerm ? "No results match your search." : "The community is currently quiet."}
                    </p>
                </div>
            ) : (
                <>
                    {/* Mobile Card View */}
                    <div className="md:hidden p-3 grid grid-cols-1 gap-3">
                        {processedPosts.map(post => (
                            <div key={post.id} className="p-4 bg-white/40 border border-white/50 rounded-2xl hover:bg-white transition-colors space-y-3 shadow-sm">
                                <div className="flex justify-between items-start gap-3">
                                    <div className="min-w-0">
                                        <h4 className="text-sm font-bold text-slate-800 truncate leading-tight mb-1">{post.title}</h4>
                                        <div className="flex items-center gap-1.5">
                                            <div className="w-4 h-4 rounded-full bg-indigo-100 flex items-center justify-center text-[8px] font-bold text-indigo-700">
                                                {post.author?.name?.[0]?.toUpperCase() || 'A'}
                                            </div>
                                            <p className="text-xs text-slate-500 truncate">{post.author?.name || 'Anonymous'}</p>
                                        </div>
                                    </div>
                                    <button 
                                        onClick={() => handleDeleteRequest(post)}
                                        className="p-2 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-100 transition-colors shrink-0"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                                
                                <div className="flex items-center justify-between text-xs text-slate-500 border-t border-slate-100 pt-2">
                                    <div className="flex gap-3">
                                        <span className="flex items-center gap-1"><Eye size={12} className="text-slate-400"/> {post.views}</span>
                                        <span className="flex items-center gap-1"><Heart size={12} className="text-rose-400"/> {post.likes?.length || 0}</span>
                                        <span className="flex items-center gap-1"><MessageSquare size={12} className="text-indigo-400"/> {post.replies?.length || 0}</span>
                                    </div>
                                    <span className="font-medium text-slate-400">{formatDate(post.timestamp)}</span>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Desktop Table View */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="min-w-full divide-y divide-white/40">
                            <thead className="bg-slate-50/50">
                                <tr>
                                    <th className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wide">Discussion Topic</th>
                                    <th className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wide">Author</th>
                                    <th className="px-6 py-3.5 text-center text-xs font-bold text-slate-500 uppercase tracking-wide">Date</th>
                                    <th className="px-6 py-3.5 text-right text-xs font-bold text-slate-500 uppercase tracking-wide">Engagement</th>
                                    <th className="px-6 py-3.5 text-right text-xs font-bold text-slate-500 uppercase tracking-wide">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/40 bg-white/20">
                                {processedPosts.map(post => (
                                    <tr key={post.id} className="hover:bg-indigo-50/30 transition-colors group">
                                        <td className="px-6 py-4">
                                            <div className="max-w-md">
                                                <p className="text-sm font-bold text-slate-800 truncate" title={post.title}>{post.title}</p>
                                                <p className="text-xs text-slate-500 truncate mt-0.5 max-w-xs opacity-70">{post.content}</p>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-2">
                                                <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 text-xs font-bold">
                                                    {post.author?.name?.[0]?.toUpperCase() || 'A'}
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className="text-sm font-medium text-slate-700">{post.author?.name || 'Anonymous'}</span>
                                                    <span className="text-[10px] text-slate-400">{post.author?.email}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2 py-1 rounded-full">
                                                {formatDate(post.timestamp)}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex items-center justify-end gap-3 text-xs font-medium text-slate-600">
                                                <span className="flex items-center gap-1" title="Views"><Eye size={14} className="text-slate-400" /> {post.views}</span>
                                                <span className="flex items-center gap-1" title="Likes"><Heart size={14} className="text-rose-500" /> {post.likes?.length || 0}</span>
                                                <span className="flex items-center gap-1" title="Comments"><MessageSquare size={14} className="text-indigo-500" /> {post.replies?.length || 0}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <button 
                                                onClick={() => handleDeleteRequest(post)}
                                                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                                                title="Delete Post"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
        </GlassCard>

        {/* Delete Confirmation Modal */}
        <DeleteConfirmationModal
            isOpen={deleteModal.isOpen}
            onCancel={() => setDeleteModal(prev => ({ ...prev, isOpen: false }))}
            onConfirm={confirmDelete}
            title={deleteModal.title}
            itemType="Community Post"
            isDeleting={deleteModal.isDeleting}
        />

      </div>
    </div>
  );
}