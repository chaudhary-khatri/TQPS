'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import { db } from '@/lib/firebaseConfig';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  getDocs,
} from 'firebase/firestore';
import { toast } from 'react-hot-toast';
import { 
  Search, 
  Calendar, 
  Heart, 
  MessageCircle, 
  ChevronDown, 
  BookOpen, 
  User,
  ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';

// --- Design Component: Glass Card ---
const GlassCard = ({ children, className = "", delay = 0, hoverEffect = false }: { children: React.ReactNode; className?: string, delay?: number, hoverEffect?: boolean }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay: delay, ease: "easeOut" }}
    className={`
      relative overflow-hidden
      bg-white/70 backdrop-blur-xl 
      border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)]
      rounded-3xl p-6
      ${hoverEffect ? 'hover:shadow-[0_8px_30px_rgb(0,0,0,0.08)] hover:-translate-y-1 transition-all duration-300' : ''}
      ${className}
    `}
  >
    {children}
  </motion.div>
);

interface Blog {
  id: string;
  title: string;
  content: string;
  author: string;
  timestamp: any;
  imageUrl?: string | null;
  tags?: string[];
  likes?: number;
  commentsCount?: number;
}

const formatTimestamp = (
  timestamp: any,
  options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }
) => {
  return timestamp ? new Date(timestamp.seconds * 1000).toLocaleDateString('en-US', options) : 'N/A';
};

const stripHtml = (html: string) => {
  return html.replace(/<[^>]*>/g, '');
};

type SortOption = 'newest' | 'oldest' | 'mostLiked' | 'mostCommented';

const BlogsPage: React.FC = () => {
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOption>('newest');

  // --- Data Fetching ---
  useEffect(() => {
    const fetchBlogsWithCounts = async () => {
      setLoading(true);
      try {
        const blogsCollectionRef = collection(db, 'blogs');
        const q = query(blogsCollectionRef, orderBy('timestamp', 'desc'));

        const unsubscribe = onSnapshot(q, async (snapshot) => {
          const blogsData: Blog[] = [];
          for (const doc of snapshot.docs) {
            const blog = {
              id: doc.id,
              ...(doc.data() as Omit<Blog, 'id' | 'likes' | 'commentsCount'>),
            } as Blog;

            // Fetch likes count
            const likesQuery = query(collection(db, 'blogs', doc.id, 'likes'));
            const likesSnapshot = await getDocs(likesQuery);
            blog.likes = likesSnapshot.size;

            // Fetch comments count
            const commentsQuery = query(collection(db, 'blogs', doc.id, 'comments'));
            const commentsSnapshot = await getDocs(commentsQuery);
            blog.commentsCount = commentsSnapshot.size;

            blogsData.push(blog);
          }
          setBlogs(blogsData);
          setLoading(false);
        }, (error) => {
          console.error('Error fetching blogs:', error);
          toast.error('Failed to load blogs.');
          setLoading(false);
        });

        return () => unsubscribe();
      } catch (error) {
        console.error("Failed to set up snapshot listener:", error);
        toast.error("An error occurred during initial blog load.");
        setLoading(false);
      }
    };

    fetchBlogsWithCounts();
  }, []);

  // --- Filtering & Sorting ---
  const displayedBlogs = useMemo(() => {
    let currentBlogs = [...blogs];

    if (searchQuery) {
      const lowerQuery = searchQuery.toLowerCase();
      currentBlogs = currentBlogs.filter(
        (blog) =>
          blog.title.toLowerCase().includes(lowerQuery) ||
          stripHtml(blog.content).toLowerCase().includes(lowerQuery) ||
          (blog.author && blog.author.toLowerCase().includes(lowerQuery)) ||
          (blog.tags && blog.tags.join(' ').toLowerCase().includes(lowerQuery))
      );
    }

    switch (sortOrder) {
      case 'newest':
        currentBlogs.sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0));
        break;
      case 'oldest':
        currentBlogs.sort((a, b) => (a.timestamp?.seconds || 0) - (b.timestamp?.seconds || 0));
        break;
      case 'mostLiked':
        currentBlogs.sort((a, b) => (b.likes || 0) - (a.likes || 0));
        break;
      case 'mostCommented':
        currentBlogs.sort((a, b) => (b.commentsCount || 0) - (a.commentsCount || 0));
        break;
      default:
        currentBlogs.sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0));
        break;
    }

    return currentBlogs;
  }, [blogs, searchQuery, sortOrder]);

  // --- Loading State ---
  if (loading) {
    return (
      <div className="min-h-screen py-12 px-4 bg-[#F5F7FA]">
         <div className="container mx-auto max-w-6xl space-y-8">
            <div className="text-center space-y-4 mb-12">
               <Skeleton height={40} width={300} />
               <Skeleton height={20} width={200} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
               {[...Array(6)].map((_, i) => (
                  <div key={i} className="rounded-3xl overflow-hidden h-96">
                     <Skeleton height="100%" />
                  </div>
               ))}
            </div>
         </div>
      </div>
    );
  }

  return (
    <>
      <Head>
        <title>Blogs - TQPs Blog Posts</title>
        <meta
          name="description"
          content="Read the latest blog posts on TQPs. Stay updated with industry insights, tutorials, and more."
        />
      </Head>

      {/* --- Ambient Background --- */}
      <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
        <div className="absolute top-[5%] left-[10%] w-[40%] h-[40%] rounded-full bg-blue-300/20 blur-[120px]" />
        <div className="absolute bottom-[10%] right-[10%] w-[40%] h-[40%] rounded-full bg-indigo-300/20 blur-[120px]" />
      </div>

      <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 font-sans text-slate-800">
        <div className="container mx-auto max-w-6xl">
          
          {/* Header */}
          <div className="flex items-center justify-center gap-4 mb-8">
            <motion.div 
               initial={{ opacity: 0, scale: 0.8 }}
               animate={{ opacity: 1, scale: 1 }}
               className="p-3 bg-white/40 backdrop-blur-md border border-white/50 rounded-2xl shadow-sm"
            >
               <BookOpen className="h-8 w-8 text-indigo-500" />
            </motion.div>
            <h1 className="text-4xl md:text-5xl font-extrabold text-slate-900 tracking-tight">
              Blogs
            </h1>
          </div>

          {/* Search & Sort Controls */}
          <GlassCard className="mb-12 !p-4 !rounded-2xl">
             <div className="flex flex-col md:flex-row gap-4 justify-between items-center">
                
                {/* Search Bar */}
                <div className="relative w-full md:max-w-md group">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Search className="h-5 w-5 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                  </div>
                  <input
                    type="text"
                    placeholder="Search blogs, authors, or tags..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="block w-full pl-11 pr-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 transition-all outline-none text-slate-800 placeholder:text-slate-400"
                  />
                </div>

                {/* Sort Dropdown */}
                <div className="relative w-full md:w-auto min-w-[200px]">
                  <div className="relative">
                    <select
                      value={sortOrder}
                      onChange={(e) => setSortOrder(e.target.value as SortOption)}
                      className="block w-full py-3 pl-4 pr-10 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 appearance-none cursor-pointer hover:bg-slate-50 transition-colors"
                    >
                      <option value="newest">Newest First</option>
                      <option value="oldest">Oldest First</option>
                      <option value="mostLiked">Most Liked</option>
                      <option value="mostCommented">Most Commented</option>
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400">
                      <ChevronDown className="h-4 w-4" />
                    </div>
                  </div>
                </div>
             </div>
          </GlassCard>

          {/* Blog Grid */}
          <AnimatePresence>
            {displayedBlogs.length === 0 ? (
              <GlassCard className="text-center py-20">
                <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6">
                   <Search className="h-8 w-8 text-slate-300" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-2">No blogs found</h3>
                <p className="text-slate-500 max-w-sm mx-auto">
                  {searchQuery ? "Try adjusting your search terms or filters to find what you're looking for." : "We're currently writing new content. Check back soon!"}
                </p>
              </GlassCard>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {displayedBlogs.map((blog, index) => (
                  <Link
                    key={blog.id}
                    href={`/blogs/${blog.id}`}
                    className="block h-full"
                  >
                    <GlassCard 
                        delay={index * 0.1} 
                        hoverEffect={true} 
                        className="h-full flex flex-col !p-0 border-white/60"
                    >
                      {/* Image Section */}
                      <div className="relative w-full aspect-[16/9] bg-slate-100 overflow-hidden group">
                        {blog.imageUrl ? (
                          <Image
                            src={blog.imageUrl}
                            alt={blog.title}
                            fill
                            className="object-cover transition-transform duration-500 group-hover:scale-105"
                            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                          />
                        ) : (
                           <div className="w-full h-full flex items-center justify-center bg-indigo-50">
                              <BookOpen className="h-12 w-12 text-indigo-200" />
                           </div>
                        )}
                        
                        {/* Tags Overlay */}
                        {blog.tags && blog.tags.length > 0 && (
                            <div className="absolute bottom-3 left-3 flex flex-wrap gap-2 z-10">
                                {blog.tags.slice(0, 2).map((tag, i) => (
                                    <span key={i} className="px-2 py-1 bg-white/90 backdrop-blur-sm text-[10px] font-bold uppercase tracking-wider text-slate-700 rounded-lg shadow-sm">
                                        {tag}
                                    </span>
                                ))}
                            </div>
                        )}
                      </div>

                      {/* Content Section */}
                      <div className="p-6 flex flex-col flex-grow">
                        
                        {/* Meta Top */}
                        <div className="flex items-center gap-2 text-xs font-medium text-slate-400 mb-3">
                           <Calendar className="h-3.5 w-3.5" />
                           {blog.timestamp ? formatTimestamp(blog.timestamp) : 'N/A'}
                        </div>

                        <h2 className="text-xl font-bold text-slate-900 mb-3 line-clamp-2 group-hover:text-indigo-600 transition-colors leading-tight">
                          {blog.title}
                        </h2>

                        <p className="text-slate-500 text-sm line-clamp-3 mb-6 flex-grow leading-relaxed">
                          {stripHtml(blog.content)}
                        </p>

                        {/* Footer Meta */}
                        <div className="pt-4 border-t border-slate-100 flex items-center justify-between mt-auto">
                           <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center">
                                 <User className="h-3.5 w-3.5 text-slate-400" />
                              </div>
                              <span className="text-xs font-semibold text-slate-600 truncate max-w-[100px]">{blog.author}</span>
                           </div>

                           <div className="flex items-center gap-4 text-xs text-slate-400 font-medium">
                              <div className="flex items-center gap-1">
                                 <Heart className="h-3.5 w-3.5" /> {blog.likes || 0}
                              </div>
                              <div className="flex items-center gap-1">
                                 <MessageCircle className="h-3.5 w-3.5" /> {blog.commentsCount || 0}
                              </div>
                           </div>
                        </div>
                      </div>
                    </GlassCard>
                  </Link>
                ))}
              </div>
            )}
          </AnimatePresence>

        </div>
      </div>
    </>
  );
};

export default BlogsPage;