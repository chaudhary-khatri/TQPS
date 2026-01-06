"use client";

import React, { useState } from "react";
import { db, auth, storage } from "@/lib/firebaseConfig";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import { 
  ArrowLeft, Image as ImageIcon, Send, Loader2, X, 
  Tag, AlignLeft, Type, Plus, Check
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";

// --- Constants ---
const PREDEFINED_CATEGORIES = ["General", "Q&A", "Showcase", "News"];

// --- Design Component ---
const GlassPanel = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <motion.div 
    initial={{ opacity: 0, y: 20 }} 
    animate={{ opacity: 1, y: 0 }} 
    transition={{ duration: 0.4, ease: "easeOut" }}
    className={`bg-white/70 backdrop-blur-xl border border-white/50 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-3xl p-6 sm:p-8 ${className}`}
  >
    {children}
  </motion.div>
);

export default function CreatePost() {
  const router = useRouter();
  
  // Form State
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("General");
  
  // Custom Category Logic
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [customCategoryInput, setCustomCategoryInput] = useState("");

  // Media State
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // --- Handlers ---

  const handleCategorySelect = (cat: string) => {
    setIsCustomCategory(false);
    setCategory(cat);
  };

  const toggleCustomCategory = () => {
    setIsCustomCategory(true);
    setCategory(customCategoryInput || ""); // Clear or keep previous input
  };

  const handleCustomCategoryType = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setCustomCategoryInput(val);
    setCategory(val);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      const file = e.target.files[0];
      if (file.size > 5 * 1024 * 1024) return toast.error("Image size should be less than 5MB");
      setImage(file);
      setPreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return toast.error("Please login to post");
    if (!title.trim() || !content.trim()) return toast.error("Title and content are required");
    if (isCustomCategory && !customCategoryInput.trim()) return toast.error("Please enter a custom category name");

    setLoading(true);
    try {
      let imageUrl = "";
      if (image) {
        const storageRef = ref(storage, `forum/${auth.currentUser.uid}/${Date.now()}_${image.name}`);
        const snap = await uploadBytes(storageRef, image);
        imageUrl = await getDownloadURL(snap.ref);
      }

      await addDoc(collection(db, "forumPosts"), {
        title: title.trim(),
        content: content.trim(),
        category: category.trim(), // Use the final state
        author: {
          name: auth.currentUser.displayName || "Anonymous",
          email: auth.currentUser.email,
          photoURL: auth.currentUser.photoURL,
          uid: auth.currentUser.uid
        },
        imageUrl,
        likes: [],
        replies: [],
        timestamp: serverTimestamp(),
      });

      // Save custom category to local preferences if desired, or just toast
      toast.success("Discussion published!");
      router.push("/forum");
    } catch (err) {
      console.error(err);
      toast.error("Failed to publish post.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 flex items-center justify-center relative bg-[#F5F7FA]">
      
      {/* Background Ambience */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] right-[10%] w-[500px] h-[500px] rounded-full bg-purple-200/30 blur-[120px]" />
        <div className="absolute bottom-[-10%] left-[10%] w-[500px] h-[500px] rounded-full bg-blue-200/30 blur-[120px]" />
      </div>

      {/* Main Container - Width increased for Desktop */}
      <div className="w-full max-w-6xl relative z-10">
        
        {/* Navigation */}
        <div className="flex items-center justify-between mb-8 max-w-6xl mx-auto">
          <button 
            type="button"
            onClick={() => router.back()} 
            className="group flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-colors px-4 py-2 rounded-full hover:bg-white/50"
          >
            <ArrowLeft className="h-4 w-4 group-hover:-translate-x-1 transition-transform" /> 
            <span className="font-semibold">Back to Forum</span>
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Grid Layout: Stacks on mobile, Split on Desktop */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            
            {/* --- LEFT COLUMN: CONTENT (Spans 8 cols on desktop) --- */}
            <div className="lg:col-span-8 space-y-6">
              
              <GlassPanel className="min-h-[200px]">
                <div className="mb-6">
                  <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Create Discussion</h1>
                  <p className="text-slate-500 mt-1">Share your thoughts with the community.</p>
                </div>

                <div className="space-y-6">
                  {/* Title */}
                  <div className="space-y-3">
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                      <Type className="h-3 w-3" /> Title
                    </label>
                    <input 
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full p-4 bg-slate-50/50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none font-bold text-lg text-slate-900 placeholder:text-slate-400 transition-all"
                      placeholder="Give your topic a catchy title..."
                    />
                  </div>

                  {/* Category Selection (Manual + Predefined) */}
                  <div className="space-y-3">
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                      <Tag className="h-3 w-3" /> Category
                    </label>
                    <div className="flex flex-wrap gap-3 items-center">
                      {/* Predefined Chips */}
                      {PREDEFINED_CATEGORIES.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => handleCategorySelect(cat)}
                          className={`
                            px-4 py-2 rounded-xl text-sm font-bold transition-all duration-200 border
                            ${!isCustomCategory && category === cat 
                              ? "bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-200" 
                              : "bg-slate-50 text-slate-600 border-slate-200 hover:border-indigo-300 hover:bg-white"}
                          `}
                        >
                          {cat}
                        </button>
                      ))}

                      {/* Manual 'Custom' Toggle */}
                      <button
                        type="button"
                        onClick={toggleCustomCategory}
                        className={`
                          px-4 py-2 rounded-xl text-sm font-bold transition-all duration-200 border flex items-center gap-2
                          ${isCustomCategory
                            ? "bg-white border-indigo-500 text-indigo-600 ring-2 ring-indigo-500/20" 
                            : "bg-slate-50 text-slate-500 border-slate-200 hover:border-indigo-300 hover:bg-white border-dashed"}
                        `}
                      >
                        {isCustomCategory ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                        Custom
                      </button>
                    </div>

                    {/* Custom Input Field (Shows only when Custom is active) */}
                    <AnimatePresence>
                      {isCustomCategory && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden"
                        >
                          <input 
                            type="text"
                            autoFocus
                            value={customCategoryInput}
                            onChange={handleCustomCategoryType}
                            placeholder="Type your custom category name..."
                            className="w-full mt-2 p-3 bg-indigo-50/50 border border-indigo-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none text-indigo-900 placeholder:text-indigo-300 font-medium text-sm transition-all"
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Content */}
                  <div className="space-y-3">
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                      <AlignLeft className="h-3 w-3" /> Content
                    </label>
                    <textarea 
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      rows={8}
                      className="w-full p-4 bg-slate-50/50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none text-slate-700 leading-relaxed resize-none transition-all"
                      placeholder="What would you like to discuss?"
                    />
                  </div>
                </div>
              </GlassPanel>
            </div>

            {/* --- RIGHT COLUMN: MEDIA & ACTIONS (Spans 4 cols on desktop) --- */}
            <div className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
              
              {/* Media Upload Panel */}
              <GlassPanel className="flex flex-col h-full !p-6">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">
                  <ImageIcon className="h-3 w-3" /> Attachment
                </label>

                <div className="flex-1">
                  <AnimatePresence mode="wait">
                    {!preview ? (
                      <motion.label 
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        className="flex flex-col items-center justify-center w-full aspect-square lg:aspect-auto lg:h-[280px] border-2 border-slate-200 border-dashed rounded-2xl cursor-pointer hover:bg-indigo-50/50 hover:border-indigo-300 transition-all group relative overflow-hidden"
                      >
                         <div className="absolute inset-0 bg-slate-50/30 group-hover:bg-indigo-50/10 transition-colors" />
                        <div className="flex flex-col items-center justify-center pt-5 pb-6 z-10 p-4 text-center">
                          <div className="p-4 bg-white shadow-sm rounded-full group-hover:scale-110 transition-transform mb-3">
                            <ImageIcon className="w-8 h-8 text-indigo-500" />
                          </div>
                          <p className="text-sm font-bold text-slate-700">Click to upload</p>
                          <p className="text-xs text-slate-400 mt-1">SVG, PNG, JPG (Max 5MB)</p>
                        </div>
                        <input type="file" className="hidden" accept="image/*" onChange={handleImageChange} />
                      </motion.label>
                    ) : (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                        className="relative w-full aspect-video lg:aspect-auto lg:h-[280px] rounded-2xl overflow-hidden group shadow-md"
                      >
                        <Image src={preview} alt="Preview" fill className="object-cover" />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <button 
                              type="button" 
                              onClick={() => { setImage(null); setPreview(null); }} 
                              className="px-4 py-2 bg-white text-red-600 rounded-xl font-bold text-sm shadow-lg hover:scale-105 transition-all flex items-center gap-2"
                            >
                              <X className="h-4 w-4" /> Remove
                            </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </GlassPanel>

              {/* Action Buttons */}
              <div className="flex flex-col gap-3">
                <button 
                  type="submit" 
                  disabled={loading}
                  className="w-full py-4 bg-slate-900 text-white font-bold rounded-2xl hover:bg-slate-800 shadow-xl shadow-slate-900/10 hover:shadow-2xl hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <><Send className="h-5 w-5" /> Publish Discussion</>}
                </button>
                <button 
                  type="button"
                  onClick={() => router.back()}
                  className="w-full py-3 bg-white/50 text-slate-600 font-bold rounded-2xl hover:bg-white hover:text-red-500 transition-all text-sm"
                >
                  Cancel
                </button>
              </div>

            </div>
          </div>
        </form>
      </div>
    </div>
  );
}