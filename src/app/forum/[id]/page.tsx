"use client";

import React, { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { db, auth, storage } from "@/lib/firebaseConfig";
import { doc, updateDoc, arrayUnion, arrayRemove, deleteDoc, onSnapshot, increment } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { onAuthStateChanged } from "firebase/auth";
import Link from "next/link";
import { toast } from "react-hot-toast";
import { 
  ArrowLeft, Heart, MessageCircle, 
  Trash2, User, Clock, Image as ImageIcon, Send, X, Loader2, Eye 
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";

// --- Components ---
const GlassPanel = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <motion.div 
    initial={{ opacity: 0, y: 10 }} 
    animate={{ opacity: 1, y: 0 }} 
    className={`bg-white/70 backdrop-blur-xl border border-white/50 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-3xl p-6 ${className}`}
  >
    {children}
  </motion.div>
);

export default function PostDetail() {
  const { id } = useParams();
  const router = useRouter();
  const scrollRef = useRef<HTMLDivElement>(null);
  
  // State
  const [post, setPost] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [replyText, setReplyText] = useState("");
  const [replyImage, setReplyImage] = useState<File | null>(null);
  const [replyPreview, setReplyPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // --- OPTIMIZED VIEW COUNTING LOGIC ---
  const hasIncrementedView = useRef(false);

  useEffect(() => {
    if (!id) return;

    // 1. Check Session Storage: Has the user seen this post in this session?
    const storageKey = `viewed_post_${id}`;
    const sessionView = sessionStorage.getItem(storageKey);

    if (!sessionView && !hasIncrementedView.current) {
        // 2. Mark as handled immediately to prevent double-fire in Strict Mode
        hasIncrementedView.current = true;

        // 3. Increment in Database
        const postRef = doc(db, "forumPosts", id as string);
        updateDoc(postRef, { views: increment(1) })
            .then(() => {
                // 4. Save to Session Storage (Persists until tab is closed)
                sessionStorage.setItem(storageKey, "true");
            })
            .catch(err => console.warn("Failed to increment views", err));
    }
  }, [id]);
  // -------------------------------------

  // Fetch Data (Optimized: Auth and Post)
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, setCurrentUser);
    
    // Note: onSnapshot is efficient for Forum posts as it updates likes/replies in real-time.
    // Ideally, for pure read optimization, you would use getDoc(), but forums need interactivity.
    const unsubPost = onSnapshot(doc(db, "forumPosts", id as string), (docSnapshot) => {
      if (docSnapshot.exists()) {
          setPost({ id: docSnapshot.id, ...docSnapshot.data() });
      }
      setLoading(false);
    });

    return () => { unsubAuth(); unsubPost(); };
  }, [id]);

  // Handlers
  const handleLike = async () => {
    if (!currentUser) return toast.error("Login to like");
    const ref = doc(db, "forumPosts", post.id);
    const isLiked = post.likes.includes(currentUser.uid);
    // Optimistic UI could be added here for faster feedback
    await updateDoc(ref, { likes: isLiked ? arrayRemove(currentUser.uid) : arrayUnion(currentUser.uid) });
  };

  const handleDelete = async () => {
    if (!confirm("Delete this post?")) return;
    try {
      if (post.imageUrl) await deleteObject(ref(storage, post.imageUrl)).catch(() => {});
      await deleteDoc(doc(db, "forumPosts", post.id));
      router.push("/forum"); // Fixed redirect path
      toast.success("Deleted successfully");
    } catch(e) { toast.error("Error deleting"); }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    setSubmitting(true);
    
    try {
      let imageUrl = "";
      if (replyImage) {
        const snap = await uploadBytes(ref(storage, `forumReplies/${Date.now()}_${replyImage.name}`), replyImage);
        imageUrl = await getDownloadURL(snap.ref);
      }

      const newReply = {
        id: Date.now().toString(),
        content: replyText,
        author: {
          name: currentUser.displayName || "Anonymous",
          email: currentUser.email,
          photoURL: currentUser.photoURL,
          uid: currentUser.uid
        },
        timestamp: Date.now(),
        imageUrl,
        likes: []
      };

      await updateDoc(doc(db, "forumPosts", post.id), { replies: arrayUnion(newReply) });
      
      setReplyText("");
      setReplyImage(null);
      setReplyPreview(null);
      toast.success("Reply posted");
      if(scrollRef.current) scrollRef.current.scrollTop = 0;

    } catch(e) { toast.error("Failed to reply"); }
    finally { setSubmitting(false); }
  };

  const handleDeleteReply = async (reply: any) => {
    if (!confirm("Delete reply?")) return;
    const updatedReplies = post.replies.filter((r: any) => r.id !== reply.id);
    await updateDoc(doc(db, "forumPosts", post.id), { replies: updatedReplies });
    if(reply.imageUrl) deleteObject(ref(storage, reply.imageUrl)).catch(()=>{});
    toast.success("Reply deleted");
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA]"><Loader2 className="h-8 w-8 animate-spin text-indigo-500" /></div>;
  if (!post) return <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA]">Post not found</div>;

  const isAuthor = currentUser?.email === post.author.email;
  const isLiked = post.likes?.includes(currentUser?.uid);

  return (
    <div className="min-h-screen pt-12 pb-12 px-4 sm:px-6 bg-[#F5F7FA]">
      
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute top-[10%] left-[5%] w-[400px] h-[400px] rounded-full bg-indigo-200/20 blur-[100px]" />
        <div className="absolute bottom-[10%] right-[5%] w-[400px] h-[400px] rounded-full bg-purple-200/20 blur-[100px]" />
      </div>

      <div className="max-w-[1280px] mx-auto">
        
        {/* Navigation */}
        <div className="mb-6">
            <Link href="/forum" className="inline-flex items-center gap-2 text-slate-500 hover:text-slate-900 font-bold transition-colors group">
            <div className="p-2 bg-white rounded-full shadow-sm group-hover:scale-110 transition-transform"><ArrowLeft className="h-4 w-4" /></div> 
            Back to Feed
          </Link>
        </div>

        {/* --- Responsive Grid Layout --- */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* --- LEFT COLUMN: Main Post (8 cols) --- */}
          <div className="lg:col-span-8 space-y-6">
            <GlassPanel className="min-h-[200px] !p-6 sm:!p-8">
              
              {/* Post Header */}
              <div className="flex justify-between items-start mb-6 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  {post.author.photoURL ? (
                    <Image src={post.author.photoURL} alt="" width={40} height={40} className="rounded-full border-2 border-white shadow-sm" />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center border-2 border-white shadow-sm">
                      <User className="h-5 w-5 text-indigo-500" />
                    </div>
                  )}
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">{post.author.name}</h3>
                    <div className="flex items-center gap-3 text-xs font-medium text-slate-400">
                        <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" /> {post.timestamp ? new Date(post.timestamp.seconds * 1000).toLocaleDateString() : 'Just now'}
                        </span>
                        {(post.views || 0) > 0 && (
                            <span className="flex items-center gap-1">
                                <Eye className="h-3 w-3" /> {post.views} views
                            </span>
                        )}
                    </div>
                  </div>
                </div>
                
                {isAuthor && (
                  <div className="relative group">
                    <button onClick={handleDelete} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-all">
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Post Content */}
              <div className="space-y-6">
                <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 leading-tight">
                  {post.title}
                </h1>
                
                <div className="prose prose-slate max-w-none">
                  <p className="text-slate-700 text-base leading-relaxed whitespace-pre-wrap">
                    {post.content}
                  </p>
                </div>

                {post.imageUrl && (
                  <div className="w-full mt-4 flex justify-center bg-slate-50/50 rounded-2xl overflow-hidden border border-slate-100">
                    <img 
                      src={post.imageUrl} 
                      alt="Post Attachment" 
                      className="w-auto h-auto max-w-full max-h-[600px] object-contain rounded-lg"
                    />
                  </div>
                )}
              </div>

              {/* Interaction Bar */}
              <div className="flex items-center gap-3 mt-8 pt-4 border-t border-slate-100">
                <button 
                  onClick={handleLike}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all transform active:scale-95 ${
                    isLiked 
                      ? "bg-rose-50 text-rose-500 shadow-rose-100 shadow-md" 
                      : "bg-slate-50 text-slate-500 hover:bg-slate-100 hover:scale-105"
                  }`}
                >
                  <Heart className={`h-4 w-4 ${isLiked ? "fill-rose-500" : ""}`} /> 
                  <span>{post.likes?.length || 0} Likes</span>
                </button>
                
                <div className="lg:hidden flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-50 text-indigo-600 font-bold text-sm">
                  <MessageCircle className="h-4 w-4" /> {post.replies?.length || 0} Replies
                </div>
              </div>
            </GlassPanel>
          </div>


          {/* --- RIGHT COLUMN: Replies Sidebar (4 cols) --- */}
          <div className="lg:col-span-4 lg:sticky lg:top-24 h-full flex flex-col gap-5">
            
            {/* 1. Reply Input */}
            <GlassPanel className="!p-5 shadow-lg border-indigo-100 relative overflow-hidden">
               <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 to-purple-500" />
               <h3 className="font-bold text-slate-800 mb-3 flex items-center gap-2 text-sm">
                 <MessageCircle className="h-4 w-4 text-indigo-500" /> 
                 Join the discussion
               </h3>
               
               {currentUser ? (
                  <form onSubmit={handleReply}>
                    <div className="relative">
                      <textarea 
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none text-slate-700 resize-none text-sm min-h-[80px]"
                        placeholder="What are your thoughts?"
                      />
                      
                      {replyPreview && (
                        <div className="absolute bottom-3 left-3 w-10 h-10 rounded-lg overflow-hidden border border-slate-200 shadow-sm group">
                          <Image src={replyPreview} alt="Preview" fill className="object-cover" />
                          <button type="button" onClick={() => { setReplyImage(null); setReplyPreview(null); }} className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <X className="h-3 w-3 text-white" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex justify-between items-center mt-3">
                      <label className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-full cursor-pointer transition-colors" title="Add Image">
                        <ImageIcon className="h-5 w-5" />
                        <input type="file" className="hidden" accept="image/*" onChange={(e) => {
                          if(e.target.files?.[0]) {
                            setReplyImage(e.target.files[0]);
                            setReplyPreview(URL.createObjectURL(e.target.files[0]));
                          }
                        }} />
                      </label>
                      <button 
                        disabled={submitting || !replyText.trim()}
                        className="px-4 py-2 bg-indigo-600 text-white text-xs font-bold rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2 shadow-md shadow-indigo-200"
                      >
                        {submitting ? <Loader2 className="h-3 w-3 animate-spin" /> : <>Post <Send className="h-3 w-3" /></>}
                      </button>
                    </div>
                  </form>
               ) : (
                 <div className="text-center py-4 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                    <p className="text-xs text-slate-500 font-medium">Please login to reply</p>
                 </div>
               )}
            </GlassPanel>

            {/* 2. Replies List */}
            <div className="flex-1 flex flex-col min-h-0">
               <div className="flex items-center justify-between mb-3 px-1">
                 <h3 className="font-bold text-slate-900 text-base">
                   Replies <span className="text-slate-400 text-xs ml-1">({post.replies?.length || 0})</span>
                 </h3>
               </div>
               
               <div 
                 ref={scrollRef}
                 className="space-y-3 lg:overflow-y-auto lg:pr-1 lg:max-h-[calc(100vh-350px)] scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent pb-10"
               >
                 <AnimatePresence mode="popLayout">
                   {[...(post.replies || [])].reverse().map((reply: any) => (
                     <motion.div 
                       key={reply.id} 
                       initial={{ opacity: 0, x: 20 }}
                       animate={{ opacity: 1, x: 0 }}
                       exit={{ opacity: 0, scale: 0.95 }}
                       className="bg-white/80 p-4 rounded-2xl border border-white shadow-sm hover:shadow-md transition-shadow"
                     >
                       <div className="flex gap-3">
                         <div className="flex-shrink-0 mt-1">
                            {reply.author.photoURL ? (
                              <Image src={reply.author.photoURL} alt="" width={28} height={28} className="rounded-full bg-slate-100" />
                            ) : (
                              <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center">
                                <User className="h-3.5 w-3.5 text-slate-400" />
                              </div>
                            )}
                         </div>

                         <div className="flex-1 min-w-0">
                           <div className="flex justify-between items-start">
                             <div>
                               <span className="font-bold text-sm text-slate-900 block">{reply.author.name}</span>
                               <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wide">
                                 {new Date(reply.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                               </span>
                             </div>
                             {currentUser?.email === reply.author.email && (
                               <button onClick={() => handleDeleteReply(reply)} className="text-slate-300 hover:text-red-500 transition-colors p-1">
                                 <Trash2 className="h-3 w-3" />
                               </button>
                             )}
                           </div>
                           
                           <p className="text-slate-600 text-sm mt-1.5 leading-relaxed break-words">
                             {reply.content}
                           </p>

                           {reply.imageUrl && (
                             <div className="w-full mt-3 flex justify-start">
                               <img 
                                 src={reply.imageUrl} 
                                 alt="Reply Attachment" 
                                 className="w-auto h-auto max-w-full max-h-[200px] object-contain rounded-lg border border-slate-100"
                               />
                             </div>
                           )}
                         </div>
                       </div>
                     </motion.div>
                   ))}
                   
                   {(!post.replies || post.replies.length === 0) && (
                     <div className="text-center py-8 text-slate-400 text-sm italic">
                       No replies yet.
                     </div>
                   )}
                 </AnimatePresence>
               </div>
            </div>

          </div>

        </div>
      </div>
    </div>
  );
}