'use client';

import React, { useEffect, useState, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { db, auth } from '@/lib/firebaseConfig';
import {
  doc,
  getDoc,
  collection,
  query,
  orderBy,
  onSnapshot,
  addDoc,
  deleteDoc,
  setDoc,
  serverTimestamp,
  updateDoc,
  increment 
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { toast } from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, Calendar, User, Heart, Share2, MessageCircle,
  MoreVertical, Trash2, Edit2, Copy, Send, LogIn, AlertTriangle,
  Loader2, X, Eye 
} from 'lucide-react';

// --- Design Component ---
const GlassCard = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    className={`
      bg-white/70 backdrop-blur-xl 
      border border-white/50 shadow-[0_8px_30px_rgb(0,0,0,0.04)]
      rounded-3xl p-6 md:p-8
      ${className}
    `}
  >
    {children}
  </motion.div>
);

// --- Helpers ---
const formatRelativeTime = (timestamp: any) => {
  if (!timestamp) return '';
  const date = new Date(timestamp.seconds * 1000);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  let interval = Math.floor(seconds / 31536000);
  if (interval >= 1) return `${interval}y`;
  interval = Math.floor(seconds / 2592000);
  if (interval >= 1) return `${interval}mo`;
  interval = Math.floor(seconds / 86400);
  if (interval >= 1) return `${interval}d`;
  interval = Math.floor(seconds / 3600);
  if (interval >= 1) return `${interval}h`;
  interval = Math.floor(seconds / 60);
  if (interval >= 1) return `${interval}m`;
  return 'now';
};

// --- Types ---
interface Blog {
  id: string;
  title: string;
  content: string;
  author: string;
  timestamp: any;
  imageUrl?: string | null;
  tags?: string[];
  views?: number; 
}

interface Comment {
  id: string;
  text: string;
  authorName: string;
  authorPhoto: string;
  authorUID: string;
  timestamp: any;
  likes?: string[];
}

// --- Component: Single Comment Item ---
const CommentItem: React.FC<{
  comment: Comment;
  blogId: string;
  user: any;
  isAdmin: boolean;
  onDeleteComment: (commentId: string) => void;
}> = ({ comment, blogId, user, isAdmin, onDeleteComment }) => {
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);

  useEffect(() => {
    if (!comment.likes) return;
    setLikeCount(comment.likes.length);
    if (user) {
      setLiked(comment.likes.includes(user.uid));
    }
  }, [comment.likes, user]);

  const handleLikeComment = async () => {
    if (!user) {
      toast.error('Sign in to like');
      return;
    }
    const commentRef = doc(db, 'blogs', blogId, 'comments', comment.id);
    const newLikes = [...(comment.likes || [])];

    if (liked) {
      const index = newLikes.indexOf(user.uid);
      if (index > -1) newLikes.splice(index, 1);
    } else {
      newLikes.push(user.uid);
    }

    try {
      await setDoc(commentRef, { likes: newLikes }, { merge: true });
    } catch (error) {
      console.error('Error updating comment likes:', error);
    }
  };

  return (
    <motion.div
      className="bg-white/60 p-4 rounded-2xl border border-white shadow-sm hover:shadow-md transition-shadow"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
    >
      <div className="flex gap-3">
        {/* Avatar */}
        <div className="flex-shrink-0 mt-1">
          <div className="relative h-8 w-8 rounded-full overflow-hidden bg-slate-100 border border-slate-200">
            <Image
              src={comment.authorPhoto || '/default-avatar.png'}
              alt={comment.authorName}
              fill
              className="object-cover"
            />
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex justify-between items-start mb-1">
            <div>
              <span className="font-bold text-sm text-slate-900 block leading-tight">{comment.authorName}</span>
              <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wide">
                {formatRelativeTime(comment.timestamp)}
              </span>
            </div>

            {(user?.uid === comment.authorUID || isAdmin) && (
              <button
                onClick={() => onDeleteComment(comment.id)}
                className="text-slate-300 hover:text-red-500 transition-colors p-1"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            )}
          </div>

          <p className="text-slate-700 text-sm mt-1 leading-relaxed break-words">{comment.text}</p>

          <button
            onClick={handleLikeComment}
            className={`flex items-center gap-1 mt-2 text-xs font-bold transition-colors ${liked ? 'text-rose-500' : 'text-slate-400 hover:text-rose-500'}`}
          >
            <Heart className={`h-3 w-3 ${liked ? 'fill-rose-500' : ''}`} />
            {likeCount > 0 && likeCount}
          </button>
        </div>
      </div>
    </motion.div>
  );
};

// --- Component: Comment List (Scrollable) ---
const CommentList: React.FC<{
  blogId: string;
  user: any;
  isAdmin: boolean;
  onDeleteComment: (commentId: string) => void;
  // FIXED: Updated type to allow null, matching useRef initialization
  scrollRef: React.RefObject<HTMLDivElement | null>;
}> = ({ blogId, user, isAdmin, onDeleteComment, scrollRef }) => {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const commentsQuery = query(
      collection(db, 'blogs', blogId, 'comments'),
      orderBy('timestamp', 'desc')
    );

    const unsubscribe = onSnapshot(commentsQuery, (snapshot) => {
      const commentsData = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<Comment, 'id'>),
      }));
      setComments(commentsData);
      setLoading(false);
    }
    );
    return () => unsubscribe();
  }, [blogId]);

  if (loading) return <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-indigo-500" /></div>;

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex items-center justify-between mb-3 px-1">
        <h3 className="font-bold text-slate-900 text-base">
          Comments <span className="text-slate-400 text-xs ml-1">({comments.length})</span>
        </h3>
      </div>

      <div
        ref={scrollRef}
        className="space-y-3 lg:overflow-y-auto lg:pr-1 lg:max-h-[calc(100vh-350px)] scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent pb-10"
      >
        <AnimatePresence mode="popLayout">
          {comments.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              blogId={blogId}
              user={user}
              isAdmin={isAdmin}
              onDeleteComment={onDeleteComment}
            />
          ))}
          {comments.length === 0 && (
            <div className="text-center py-8 text-slate-400 text-sm italic">
              No comments yet.
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

// --- Main Page ---
const BlogPostPage: React.FC = () => {
  const { id } = useParams();
  const router = useRouter();
  const scrollRef = useRef<HTMLDivElement>(null);

  const [blog, setBlog] = useState<Blog | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [commentText, setCommentText] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  // Likes
  const [likeCount, setLikeCount] = useState<number>(0);
  const [likedByUser, setLikedByUser] = useState<boolean>(false);

  // View Count Ref
  const hasIncrementedView = useRef(false);

  // --- Auth & Admin Check ---
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const tokenResult = await currentUser.getIdTokenResult();
          setIsAdmin(!!tokenResult.claims.admin);
        } catch (error) { console.error(error); }
      } else { setIsAdmin(false); }
    });
    return () => unsubscribeAuth();
  }, []);

  // --- Fetch Data & View Count (Optimized) ---
  useEffect(() => {
    const fetchBlogPost = async () => {
      try {
        const blogRef = doc(db, 'blogs', id as string);
        
        // --- 1. OPTIMIZED VIEW COUNT LOGIC ---
        // Check Session Storage: Has the user seen this blog in this session?
        const storageKey = `viewed_blog_${id}`;
        const sessionView = sessionStorage.getItem(storageKey);

        if (!sessionView && !hasIncrementedView.current) {
            // Mark as handled immediately to prevent double-fire in Strict Mode
            hasIncrementedView.current = true;

            // Increment in Database
            updateDoc(blogRef, { views: increment(1) })
                .then(() => {
                    // Save to Session Storage (Persists until tab is closed)
                    sessionStorage.setItem(storageKey, "true");
                })
                .catch(e => console.warn("View increment error:", e));
        }
        // ------------------------------------

        const blogSnap = await getDoc(blogRef);
        if (!blogSnap.exists()) setError('Blog post not found');
        else setBlog({ id: blogSnap.id, ...blogSnap.data() } as Blog);
        setLoading(false);
      } catch (err) { setError('Failed to load blog post'); setLoading(false); }
    };
    if (id) fetchBlogPost();
  }, [id]);

  // --- Likes Listener ---
  useEffect(() => {
    if (!id) return;
    const likesRef = collection(db, 'blogs', id as string, 'likes');
    const unsubscribeLikes = onSnapshot(likesRef, (snapshot) => {
      setLikeCount(snapshot.size);
      if (user) setLikedByUser(snapshot.docs.some(doc => doc.id === user.uid));
    });
    return () => unsubscribeLikes();
  }, [id, user]);

  // --- Handlers ---
  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return toast.error('Login to comment');
    if (!commentText.trim()) return;

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'blogs', id as string, 'comments'), {
        text: commentText,
        authorName: user.displayName || user.email.split('@')[0],
        authorPhoto: user.photoURL || '/default-avatar.png',
        authorUID: user.uid,
        timestamp: serverTimestamp(),
      });
      toast.success('Comment posted!');
      setCommentText('');
      if (scrollRef.current) scrollRef.current.scrollTop = 0;
    } catch (error) { toast.error('Failed to post comment.'); }
    finally { setSubmitting(false); }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!confirm('Delete this comment?')) return;
    try {
      await deleteDoc(doc(db, 'blogs', id as string, 'comments', commentId));
      toast.success('Deleted');
    } catch (error) { toast.error('Failed to delete.'); }
  };

  const handleLike = async () => {
    if (!user) return toast.error('Login to like');
    const likeRef = doc(db, 'blogs', id as string, 'likes', user.uid);
    try {
      if (likedByUser) await deleteDoc(likeRef);
      else await setDoc(likeRef, { timestamp: serverTimestamp() });
    } catch (error) { toast.error('Action failed'); }
  };

  const handleShare = () => {
    const url = window.location.href;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url);
      toast.success('Link copied!');
    }
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA]"><Loader2 className="h-8 w-8 animate-spin text-indigo-500" /></div>;
  if (error || !blog) return <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA]">Post not found</div>;

  return (
    <div className="min-h-screen pt-12 pb-12 px-4 sm:px-6 bg-[#F5F7FA]">

      {/* Background Ambience */}
      <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
        <div className="absolute top-[10%] left-[20%] w-[400px] h-[400px] rounded-full bg-blue-200/20 blur-[120px]" />
        <div className="absolute bottom-[20%] right-[10%] w-[500px] h-[500px] rounded-full bg-indigo-200/20 blur-[120px]" />
      </div>

      <div className="max-w-[1280px] mx-auto">

        {/* Navigation */}
        <div className="mb-6">
          <button
            onClick={() => router.push('/blogs')}
            className="inline-flex items-center gap-2 text-slate-500 hover:text-slate-900 font-bold transition-colors group"
          >
            <div className="p-2 bg-white rounded-full shadow-sm group-hover:scale-110 transition-transform"><ArrowLeft className="h-4 w-4" /></div>
            Back to Blogs
          </button>
        </div>

        {/* --- Responsive Grid Layout --- */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

          {/* --- LEFT COLUMN: Main Blog Content (8 cols) --- */}
          <div className="lg:col-span-8 space-y-6">
            <GlassCard className="!p-6 sm:!p-8 min-h-[300px]">

              {/* Header Info */}
              <div className="flex justify-between items-start mb-6 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold border border-white shadow-sm">
                    {blog.author.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">{blog.author}</h3>
                    <div className="flex items-center gap-3 text-xs font-medium text-slate-400">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {blog.timestamp ? new Date(blog.timestamp.seconds * 1000).toLocaleDateString() : 'N/A'}
                        </span>
                        {/* View Count Display (Only if > 0) */}
                        {(blog.views || 0) > 0 && (
                            <span className="flex items-center gap-1">
                                <Eye className="h-3 w-3" /> {blog.views} views
                            </span>
                        )}
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleShare}
                  className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-full transition-colors"
                  title="Share"
                >
                  <Share2 className="h-5 w-5" />
                </button>
              </div>

              {/* Title & Content */}
              <div className="space-y-6">
                <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 leading-tight">
                  {blog.title}
                </h1>

                {blog.tags && blog.tags.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {blog.tags.map((tag, i) => (
                      <span key={i} className="px-2.5 py-1 bg-slate-100 text-slate-600 text-xs font-bold uppercase tracking-wider rounded-lg">
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                {/* Cover Image - No Stretch */}
                {blog.imageUrl && (
                  <div className="w-full mt-4 flex justify-center bg-slate-50/50 rounded-2xl overflow-hidden border border-slate-100">
                    <img
                      src={blog.imageUrl}
                      alt={blog.title}
                      className="w-auto h-auto max-w-full max-h-[600px] object-contain rounded-lg"
                    />
                  </div>
                )}

                <div
                  className="prose prose-slate max-w-none text-slate-700 leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: blog.content }}
                />
              </div>

              {/* Interaction Bar */}
              <div className="flex items-center gap-3 mt-8 pt-4 border-t border-slate-100">
                <button
                  onClick={handleLike}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all transform active:scale-95 ${likedByUser
                    ? "bg-rose-50 text-rose-500 shadow-rose-100 shadow-md"
                    : "bg-slate-50 text-slate-500 hover:bg-slate-100 hover:scale-105"
                    }`}
                >
                  <Heart className={`h-4 w-4 ${likedByUser ? "fill-rose-500" : ""}`} />
                  <span>{likeCount} Likes</span>
                </button>
              </div>
            </GlassCard>
          </div>

          {/* --- RIGHT COLUMN: Sticky Sidebar (4 cols) --- */}
          <div className="lg:col-span-4 lg:sticky lg:top-24 h-full flex flex-col gap-5">

            {/* 1. Comment Input */}
            <GlassCard className="!p-5 shadow-lg border-indigo-100 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 to-purple-500" />
              <h3 className="font-bold text-slate-800 mb-3 flex items-center gap-2 text-sm">
                <MessageCircle className="h-4 w-4 text-indigo-500" />
                Join the conversation
              </h3>

              {user ? (
                <form onSubmit={handleCommentSubmit}>
                  <textarea
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none text-slate-700 resize-none text-sm min-h-[80px]"
                    placeholder="Share your thoughts..."
                  />
                  <div className="flex justify-end mt-3">
                    <button
                      disabled={submitting || !commentText.trim()}
                      className="px-4 py-2 bg-indigo-600 text-white text-xs font-bold rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2 shadow-md shadow-indigo-200"
                    >
                      {submitting ? <Loader2 className="h-3 w-3 animate-spin" /> : <>Post <Send className="h-3 w-3" /></>}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="text-center py-4 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <p className="text-xs text-slate-500 font-medium mb-2">Please login to comment</p>
                  <Link href="/auth" className="text-xs font-bold text-indigo-600 hover:underline">Sign In Here</Link>
                </div>
              )}
            </GlassCard>

            {/* 2. Scrollable Comment List */}
            <CommentList
              blogId={id as string}
              user={user}
              isAdmin={isAdmin}
              onDeleteComment={handleDeleteComment}
              scrollRef={scrollRef}
            />
          </div>

        </div>
      </div>

      {/* Prose Override Styles */}
      <style jsx global>{`
        .prose strong { color: #1e293b; }
        .prose h1, .prose h2, .prose h3 { color: #0f172a; margin-top: 1.5em; margin-bottom: 0.5em; }
        .prose blockquote { border-left-color: #6366f1; background: #f8fafc; padding: 1rem; border-radius: 0 0.5rem 0.5rem 0; font-style: italic; }
        .prose img { margin: 2rem auto; border-radius: 1rem; }
      `}</style>
    </div>
  );
};

export default BlogPostPage;