'use client';

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { 
  collection, query, onSnapshot, addDoc, doc, updateDoc, 
  deleteDoc, serverTimestamp, orderBy 
} from "firebase/firestore";
import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from "firebase/storage";
import { db, storage } from "@/lib/firebaseConfig";
import { toast } from "react-hot-toast";
import dynamic from "next/dynamic";
import Image from "next/image";
import { 
  Edit2, 
  Trash2, 
  UploadCloud, 
  Search, 
  Eye, 
  FileText, 
  Layers, 
  XCircle, 
  CheckCircle,
  Image as ImageIcon,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  Calendar
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
// Import the unified modal
import { DeleteConfirmationModal } from "@/app/admin/components/DeleteModal";

// Lazy load heavy components
const TiptapEditor = dynamic(() => import("@/components/admin/TiptapEditor"), {
  ssr: false,
  loading: () => <div className="h-64 bg-slate-100 animate-pulse rounded-xl border border-slate-200"></div>
});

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

// Interfaces
interface BlogItem {
  id?: string;
  title: string;
  content?: string;
  imageUrl?: string;
  timestamp?: any;
  views?: number;
  category?: string;
  status?: "draft" | "published";
  tags?: string[];
}

const CATEGORIES = [
  "Technology", "Lifestyle", "Business", "Travel", "Health",
  "Science", "Art & Culture", "Food", "Fashion", "Sports",
  "Education", "Finance", "Gaming", "Music", "Photography",
  "Environment", "Politics", "Automotive", "Books", "DIY & Crafts",
  "Parenting", "Real Estate", "Spirituality", "History", "Pets"
];

export default function BlogsPage() {
  const [blogs, setBlogs] = useState<BlogItem[]>([]);
  const [blogFormData, setBlogFormData] = useState<BlogItem>({
    title: "",
    content: "",
    imageUrl: "",
    category: CATEGORIES[0],
    status: "draft",
    tags: [],
  });
  const [blogImageFile, setBlogImageFile] = useState<File | null>(null);
  const [blogUploadProgress, setBlogUploadProgress] = useState<number>(0);
  const [editingBlog, setEditingBlog] = useState<BlogItem | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [sortField, setSortField] = useState<"title" | "timestamp">("timestamp");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [previewBlog, setPreviewBlog] = useState<BlogItem | null>(null);
  const [loading, setLoading] = useState(true);
  
  // --- UPDATED: Delete State for Unified Modal ---
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    id: "",
    title: "",
    imageUrl: "",
    isDeleting: false
  });

  const itemsPerPage = 5;

  // Fetch Blogs
  useEffect(() => {
    setLoading(true);
    const blogsQuery = query(collection(db, "blogs"), orderBy("timestamp", "desc"));
    const unsubscribeBlogs = onSnapshot(blogsQuery, (snapshot) => {
      const blogsData: BlogItem[] = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as BlogItem)
      }));
      setBlogs(blogsData);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching blogs:", error);
      toast.error("Failed to load blog data");
      setLoading(false);
    });
    return () => unsubscribeBlogs();
  }, []);

  // Handle blog submission
  const handleSubmitBlog = useCallback(async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!editingBlog && !blogImageFile) {
      toast.error("Please select an image for the blog post.");
      return;
    }

    try {
      if (blogImageFile) {
        const fileRef = ref(storage, `blogs/${blogImageFile.name}-${Date.now()}`);
        const uploadTask = uploadBytesResumable(fileRef, blogImageFile);

        uploadTask.on(
          "state_changed",
          (snapshot) => {
            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            setBlogUploadProgress(progress);
          },
          (error) => {
            console.error("Upload error: ", error);
            toast.error("Failed to upload image");
          },
          async () => {
            const uploadedImageUrl = await getDownloadURL(uploadTask.snapshot.ref);
            if (editingBlog && editingBlog.id) {
              await updateDoc(doc(db, "blogs", editingBlog.id), {
                ...blogFormData,
                imageUrl: uploadedImageUrl,
                timestamp: serverTimestamp(),
              });
              toast.success("Blog post updated successfully!");
            } else {
              await addDoc(collection(db, "blogs"), {
                ...blogFormData,
                imageUrl: uploadedImageUrl,
                timestamp: serverTimestamp(),
                views: 0,
              });
              toast.success("Blog post created successfully!");
            }
            resetForm();
          }
        );
      } else if (editingBlog && editingBlog.id) {
        await updateDoc(doc(db, "blogs", editingBlog.id), {
          ...blogFormData,
          timestamp: serverTimestamp(),
        });
        toast.success("Blog post updated successfully!");
        resetForm();
      }
    } catch (error) {
      console.error("Error submitting blog: ", error);
      toast.error(`Failed to ${editingBlog ? "update" : "create"} blog post`);
    }
  }, [blogFormData, blogImageFile, editingBlog]);

  // Reset form
  const resetForm = () => {
    setBlogFormData({
      title: "",
      content: "",
      imageUrl: "",
      category: CATEGORIES[0],
      status: "draft",
      tags: [],
    });
    setBlogImageFile(null);
    setBlogUploadProgress(0);
    setEditingBlog(null);
  };

  // Handle blog edit
  const handleEditBlog = useCallback((blog: BlogItem) => {
    setEditingBlog(blog);
    setBlogFormData({
      title: blog.title,
      content: blog.content || "",
      imageUrl: blog.imageUrl || "",
      category: blog.category || CATEGORIES[0],
      status: blog.status || "draft",
      tags: blog.tags || [],
    });
    setBlogImageFile(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // --- UPDATED: Handle Delete Request ---
  const handleDeleteRequest = (id: string, title: string, imageUrl?: string) => {
    setDeleteModal({
      isOpen: true,
      id,
      title,
      imageUrl: imageUrl || "",
      isDeleting: false
    });
  };

  // --- UPDATED: Confirm Delete Logic with Loading State ---
  const confirmDelete = async () => {
    if (!deleteModal.id) return;

    // Set loading state
    setDeleteModal(prev => ({ ...prev, isDeleting: true }));

    try {
      // 1. Delete Firestore Document
      await deleteDoc(doc(db, "blogs", deleteModal.id));

      // 2. Delete Image from Storage if exists
      if (deleteModal.imageUrl) {
        try {
          // Extract ref from URL or just try to delete if you have the path mapped
          // Simple storage ref from URL works for firebase storage URLs
          const imageRef = ref(storage, deleteModal.imageUrl);
          await deleteObject(imageRef).catch((err) => {
             console.warn("Could not delete image file", err);
          });
        } catch (e) {
          console.warn("Image delete skipped or failed");
        }
      }

      toast.success("Blog post deleted successfully");
      setDeleteModal(prev => ({ ...prev, isOpen: false, isDeleting: false }));
    } catch (error) {
      console.error("Delete error:", error);
      toast.error("Failed to delete blog post");
      setDeleteModal(prev => ({ ...prev, isDeleting: false }));
    }
  };

  // Filter and sort blogs
  const filteredBlogs = useMemo(() => {
    return (
      blogs
        .filter(blog =>
          blog.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (blog.category && blog.category.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (blog.tags && blog.tags.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase())))
        )
        .sort((a, b) => {
          const aValue = a[sortField] || "";
          const bValue = b[sortField] || "";

          if (sortField === "timestamp") {
            const aDate = a.timestamp?.toDate?.() || new Date(0);
            const bDate = b.timestamp?.toDate?.() || new Date(0);
            return sortDirection === "asc"
              ? aDate.getTime() - bDate.getTime()
              : bDate.getTime() - aDate.getTime();
          }

          return sortDirection === "asc"
            ? aValue.toString().localeCompare(bValue.toString())
            : bValue.toString().localeCompare(aValue.toString());
        })
    );
  }, [blogs, searchTerm, sortField, sortDirection]);

  // Pagination
  const totalPages = Math.ceil(filteredBlogs.length / itemsPerPage);
  const currentBlogs = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredBlogs.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredBlogs, currentPage, itemsPerPage]);

  return (
    <div className="min-h-screen p-4 sm:p-6 lg:p-8">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
         <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
           Blog Management
         </h1>
      </div>

      {/* Blog Form */}
      <GlassCard className="mb-10 bg-gradient-to-br from-indigo-50/50 to-white/50 border-indigo-100">
        <h2 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
           {editingBlog ? <Edit2 className="h-5 w-5 text-indigo-500" /> : <UploadCloud className="h-5 w-5 text-indigo-500" />}
           {editingBlog ? "Edit Blog Post" : "Create New Blog Post"}
        </h2>

        <form onSubmit={handleSubmitBlog} className="grid grid-cols-1 gap-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5">Title</label>
                <input
                  type="text"
                  className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 outline-none transition-all text-sm font-medium text-slate-800 placeholder:text-slate-400"
                  value={blogFormData.title}
                  onChange={(e) => setBlogFormData({ ...blogFormData, title: e.target.value })}
                  required
                  placeholder="Enter blog title"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5">Category</label>
                <div className="relative">
                    <select
                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 outline-none transition-all text-sm font-medium text-slate-800 appearance-none cursor-pointer"
                    value={blogFormData.category}
                    onChange={(e) => setBlogFormData({ ...blogFormData, category: e.target.value })}
                    >
                    {CATEGORIES.map(category => (
                        <option key={category} value={category}>{category}</option>
                    ))}
                    </select>
                    <Layers className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5">Status</label>
                <div className="flex gap-4">
                  {(["draft", "published"] as const).map(status => (
                    <label key={status} className={`
                        flex items-center gap-2 px-4 py-2 rounded-xl border cursor-pointer transition-all
                        ${blogFormData.status === status 
                            ? "bg-indigo-50 border-indigo-200 text-indigo-700" 
                            : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50"}
                    `}>
                      <input
                        type="radio"
                        className="hidden"
                        checked={blogFormData.status === status}
                        onChange={() => setBlogFormData({ ...blogFormData, status })}
                      />
                      <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${blogFormData.status === status ? "border-indigo-600" : "border-slate-300"}`}>
                          {blogFormData.status === status && <div className="w-2 h-2 rounded-full bg-indigo-600" />}
                      </div>
                      <span className="text-sm font-semibold capitalize">{status}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5">Tags (comma separated)</label>
                <input
                  type="text"
                  className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 outline-none transition-all text-sm font-medium text-slate-800 placeholder:text-slate-400"
                  value={blogFormData.tags ? blogFormData.tags.join(', ') : ''}
                  onChange={(e) => {
                    const newTags = e.target.value.split(',').map(tag => tag.trim());
                    setBlogFormData({ ...blogFormData, tags: newTags });
                  }}
                  placeholder="e.g., tech, coding, news"
                />
                {blogFormData.tags && blogFormData.tags.length > 0 && blogFormData.tags[0] !== "" && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {blogFormData.tags.filter(t => t !== "").map((tag, index) => (
                      <span key={index} className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-100 text-indigo-700 border border-indigo-200">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-5">
                <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5">
                    Featured Image {!editingBlog && <span className="text-red-500">*</span>}
                    </label>
                    
                    <div className={`
                        border-2 border-dashed rounded-2xl p-6 text-center transition-all relative overflow-hidden group
                        ${(blogImageFile || blogFormData.imageUrl) ? "border-indigo-300 bg-indigo-50/30" : "border-slate-300 hover:border-indigo-400 hover:bg-slate-50"}
                    `}>
                        <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => setBlogImageFile(e.target.files?.[0] || null)}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
                            id="blogImage"
                            required={!editingBlog}
                        />
                        
                        {(blogImageFile || blogFormData.imageUrl) ? (
                            <div className="relative h-48 w-full rounded-xl overflow-hidden shadow-sm">
                                <Image
                                    src={blogImageFile ? URL.createObjectURL(blogImageFile) : blogFormData.imageUrl || ""}
                                    alt="Preview"
                                    fill
                                    className="object-cover"
                                />
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center z-10 pointer-events-none">
                                    <p className="text-white font-medium flex items-center gap-2"><Edit2 className="h-4 w-4" /> Change Image</p>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center py-8">
                                <div className="p-4 bg-indigo-50 text-indigo-500 rounded-full mb-3 group-hover:scale-110 transition-transform">
                                    <ImageIcon className="h-8 w-8" />
                                </div>
                                <p className="text-slate-600 font-medium mb-1">Click to upload image</p>
                                <p className="text-slate-400 text-xs">SVG, PNG, JPG or GIF (max. 5MB)</p>
                            </div>
                        )}
                    </div>

                    {blogUploadProgress > 0 && blogUploadProgress < 100 && (
                        <div className="mt-4">
                            <div className="flex justify-between mb-1 text-xs font-bold text-indigo-600">
                                <span>Uploading...</span>
                                <span>{blogUploadProgress.toFixed(0)}%</span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                                <motion.div
                                    className="bg-indigo-600 h-full rounded-full"
                                    initial={{ width: 0 }}
                                    animate={{ width: `${blogUploadProgress}%` }}
                                />
                            </div>
                        </div>
                    )}
                </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5">Content</label>
            <div className="prose-editor-wrapper bg-white border border-slate-200 rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-indigo-100 focus-within:border-indigo-400 transition-all min-h-[300px] p-4 cursor-text [&_.ProseMirror]:min-h-[250px] [&_.ProseMirror]:outline-none">
                <TiptapEditor
                    content={blogFormData.content || ""}
                    onChange={(value) => setBlogFormData({ ...blogFormData, content: value })}
                />
            </div>
          </div>

          <div className="flex flex-wrap gap-3 justify-end pt-4 border-t border-indigo-100">
            {editingBlog && (
                <button
                    type="button"
                    onClick={resetForm}
                    className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-semibold text-sm hover:bg-slate-50 transition-all flex items-center gap-2"
                >
                    <XCircle className="h-4 w-4" /> Cancel
                </button>
            )}
            
            <button
              type="button"
              onClick={() => setPreviewBlog(blogFormData)}
              className="px-5 py-2.5 rounded-xl bg-indigo-50 text-indigo-700 font-semibold text-sm hover:bg-indigo-100 transition-all flex items-center gap-2"
            >
              <Eye className="h-4 w-4" /> Preview
            </button>

            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-slate-900 text-white font-semibold text-sm hover:bg-slate-800 shadow-lg shadow-slate-900/20 transition-all flex items-center gap-2"
            >
              <CheckCircle className="h-4 w-4" /> {editingBlog ? "Update Blog" : "Publish Blog"}
            </button>
          </div>
        </form>
      </GlassCard>

      {/* Blog List Section */}
      <GlassCard className="!p-0 overflow-hidden">
        {/* Search & Filter Header */}
        <div className="px-6 py-5 border-b border-white/40 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white/30 backdrop-blur-sm">
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                All Posts
                <span className="bg-slate-100 text-slate-500 text-xs px-2 py-0.5 rounded-full">{filteredBlogs.length}</span>
            </h3>
            
            <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
                <div className="relative w-full sm:w-64 group">
                    <input
                        type="text"
                        placeholder="Search posts..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 bg-white/50 border border-white/60 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 transition-all outline-none placeholder:text-slate-400"
                    />
                    <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 group-focus-within:text-indigo-500 transition-colors" />
                </div>
                
                <div className="relative min-w-[160px]">
                    <select
                        className="w-full px-4 py-2 bg-white/50 border border-white/60 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 transition-all outline-none appearance-none cursor-pointer font-medium text-slate-700"
                        value={sortField}
                        onChange={(e) => setSortField(e.target.value as "title" | "timestamp")}
                    >
                        <option value="timestamp">Sort by Date</option>
                        <option value="title">Sort by Title</option>
                    </select>
                    <ArrowDown className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                </div>
                
                <button 
                    onClick={() => setSortDirection(sortDirection === "asc" ? "desc" : "asc")}
                    className="p-2 bg-white/50 border border-white/60 rounded-xl hover:bg-white text-slate-600 transition-all"
                    title={sortDirection === "asc" ? "Ascending" : "Descending"}
                >
                    {sortDirection === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
                </button>
            </div>
        </div>

        {loading ? (
          <div className="p-10 flex justify-center">
             <Loader2 className="h-8 w-8 text-indigo-500 animate-spin" />
          </div>
        ) : filteredBlogs.length === 0 ? (
          <div className="p-10 text-center">
             <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
                <FileText className="h-6 w-6 text-slate-300" />
             </div>
             <h4 className="text-slate-800 font-bold mb-1">No blogs found</h4>
             <p className="text-slate-500 text-sm">Try adjusting your search terms.</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-white/40">
                <thead className="bg-slate-50/50">
                    <tr>
                    <th className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wide">Title</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wide">Category</th>
                    <th className="px-6 py-3.5 text-center text-xs font-bold text-slate-500 uppercase tracking-wide">Status</th>
                    <th className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wide">Date</th>
                    <th className="px-6 py-3.5 text-right text-xs font-bold text-slate-500 uppercase tracking-wide">Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-white/40 bg-white/20">
                    {currentBlogs.map((blog) => (
                    <tr key={blog.id} className="hover:bg-indigo-50/30 transition-colors group">
                        <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                                {blog.imageUrl && (
                                    <div className="relative h-10 w-10 rounded-lg overflow-hidden flex-shrink-0 border border-slate-200">
                                        <Image src={blog.imageUrl} alt="" fill className="object-cover" />
                                    </div>
                                )}
                                <div className="font-bold text-sm text-slate-800 line-clamp-1 max-w-[200px]" title={blog.title}>
                                    {blog.title}
                                </div>
                            </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
                                {blog.category}
                            </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-center">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wide border ${
                                blog.status === "published" 
                                ? "bg-emerald-100 text-emerald-700 border-emerald-200" 
                                : "bg-amber-100 text-amber-700 border-amber-200"
                            }`}>
                                {blog.status}
                            </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">
                            <div className="flex items-center gap-1.5">
                                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                {blog.timestamp?.toDate?.().toLocaleDateString() || "N/A"}
                            </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                            <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button 
                                    onClick={() => setPreviewBlog(blog)}
                                    className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-all" 
                                    title="Preview"
                                >
                                    <Eye className="h-4 w-4" />
                                </button>
                                <button 
                                    onClick={() => handleEditBlog(blog)}
                                    className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-all" 
                                    title="Edit"
                                >
                                    <Edit2 className="h-4 w-4" />
                                </button>
                                {/* --- UPDATED: Trigger Delete Modal --- */}
                                <button 
                                    onClick={() => blog.id && handleDeleteRequest(blog.id, blog.title, blog.imageUrl)}
                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-all" 
                                    title="Delete"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                        </td>
                    </tr>
                    ))}
                </tbody>
                </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
                <div className="px-6 py-4 border-t border-white/40 flex items-center justify-between bg-white/30 backdrop-blur-sm">
                    <button
                        onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                        disabled={currentPage === 1}
                        className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                        <ChevronLeft className="h-3.5 w-3.5" /> Previous
                    </button>
                    
                    <div className="text-xs font-medium text-slate-500">
                        Page <span className="text-slate-900 font-bold">{currentPage}</span> of <span className="text-slate-900 font-bold">{totalPages}</span>
                    </div>

                    <button
                        onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                        disabled={currentPage === totalPages}
                        className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                        Next <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                </div>
            )}
          </>
        )}
      </GlassCard>

      {/* Preview Modal */}
      <AnimatePresence>
        {previewBlog && (
            <motion.div 
                initial={{ opacity: 0 }} 
                animate={{ opacity: 1 }} 
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
                onClick={() => setPreviewBlog(null)}
            >
                <motion.div 
                    initial={{ scale: 0.95, opacity: 0 }} 
                    animate={{ scale: 1, opacity: 1 }} 
                    exit={{ scale: 0.95, opacity: 0 }}
                    className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl max-h-[85vh] overflow-hidden flex flex-col"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="relative h-64 bg-slate-100 flex-shrink-0">
                        {previewBlog.imageUrl ? (
                            <Image 
                                src={previewBlog.imageUrl} 
                                alt={previewBlog.title} 
                                fill 
                                className="object-cover" 
                            />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-300">
                                <ImageIcon className="h-16 w-16" />
                            </div>
                        )}
                        <div className="absolute top-4 right-4">
                            <button 
                                onClick={() => setPreviewBlog(null)}
                                className="p-2 bg-white/90 backdrop-blur-md rounded-full text-slate-600 hover:text-slate-900 shadow-sm transition-all"
                            >
                                <XCircle className="h-6 w-6" />
                            </button>
                        </div>
                        <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/70 to-transparent">
                            <div className="flex items-center gap-2 mb-2">
                                <span className="px-2 py-0.5 rounded-md bg-white/20 backdrop-blur-md text-white text-xs font-bold uppercase tracking-wide border border-white/20">
                                    {previewBlog.category}
                                </span>
                                {previewBlog.status && (
                                    <span className={`px-2 py-0.5 rounded-md text-xs font-bold uppercase tracking-wide border ${
                                        previewBlog.status === "published" 
                                        ? "bg-emerald-500/20 border-emerald-400/30 text-emerald-100" 
                                        : "bg-amber-500/20 border-amber-400/30 text-amber-100"
                                    }`}>
                                        {previewBlog.status}
                                    </span>
                                )}
                            </div>
                            <h2 className="text-2xl font-bold text-white leading-tight">{previewBlog.title}</h2>
                        </div>
                    </div>

                    <div className="p-8 overflow-y-auto custom-scrollbar">
                        <div className="flex items-center gap-2 mb-6 text-xs text-slate-500 font-medium">
                            <Calendar className="h-3.5 w-3.5" />
                            {previewBlog.timestamp?.toDate?.().toLocaleDateString() || "Just now"}
                            {previewBlog.tags && previewBlog.tags.length > 0 && (
                                <>
                                    <span className="mx-2">•</span>
                                    <div className="flex flex-wrap gap-1.5">
                                        {previewBlog.tags.filter(t => t !== "").map((tag, i) => (
                                            <span key={i} className="text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">#{tag}</span>
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>
                        
                        <div 
                            className="prose prose-slate max-w-none prose-headings:font-bold prose-a:text-indigo-600"
                            dangerouslySetInnerHTML={{ __html: previewBlog.content || "" }} 
                        />
                    </div>
                </motion.div>
            </motion.div>
        )}
      </AnimatePresence>

      {/* --- UPDATED: Unified Modal Component Usage --- */}
      <DeleteConfirmationModal
        isOpen={deleteModal.isOpen}
        onCancel={() => setDeleteModal(prev => ({ ...prev, isOpen: false }))}
        onConfirm={confirmDelete}
        title={deleteModal.title}
        itemType="Blog Post"
        isDeleting={deleteModal.isDeleting}
      />

    </div>
  );
}