'use client';

import React, { useState, useEffect, useCallback } from "react";
import {
  collection,
  query,
  onSnapshot,
  addDoc,
  deleteDoc,
  doc,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";
import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from "firebase/storage";
import { db, storage } from "@/lib/firebaseConfig";
import { toast } from "react-hot-toast";
import Link from "next/link";

import {
  Edit2,
  Trash2,
  UploadCloud,
  Search,
  BookOpen,
  FileText,
  XCircle,
  CheckCircle,
  Loader2,
  Download
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { DeleteConfirmationModal } from "@/app/admin/components/DeleteModal"; 

// --- Internal Hook: useDebounce ---
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(timer);
    };
  }, [value, delay]);

  return debouncedValue;
}

// --- Helper: Generate Search Keywords ---
const generateKeywords = (title: string): string[] => {
  if (!title) return [];
  const cleanTitle = title.toLowerCase().replace(/[^a-z0-9\s]/g, "");
  const words = cleanTitle.split(/\s+/).filter(w => w.length > 0);
  if (title.toLowerCase().includes("e-commerce")) words.push("ecommerce");
  return Array.from(new Set(words)); 
};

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
interface RepositoryItem {
  id?: string;
  title: string;
  university?: string;
  course?: string;
  subject?: string;
  year?: number;
  set?: string;
  fileUrl: string;
  uploadedAt?: any;
  downloads?: number;
  titleLower?: string; 
  keywords?: string[]; 
}

export default function RepositoryPage() {
  const [activeRepo, setActiveRepo] = useState<"papers" | "notes">("papers");
  const [items, setItems] = useState<RepositoryItem[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [filteredItems, setFilteredItems] = useState<RepositoryItem[]>([]);
  
  // Form State
  const [formData, setFormData] = useState<RepositoryItem>({
    title: "",
    university: "",
    course: "",
    subject: "",
    year: new Date().getFullYear(),
    set: "",
    fileUrl: "",
  });
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [editingItem, setEditingItem] = useState<RepositoryItem | null>(null);
  const [loading, setLoading] = useState(true);

  // --- UPDATED: Delete State for Unified Modal ---
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    id: "",
    title: "",
    fileUrl: "",
    isDeleting: false
  });

  const debouncedSearchTerm = useDebounce(searchTerm, 300);

  // Fetch Repository Items
  useEffect(() => {
    setUploadProgress(0);
    setLoading(true);
    const collectionName = activeRepo === "papers" ? "questionPapers" : "notes";
    const itemsQuery = query(collection(db, collectionName));
    const unsubscribeItems = onSnapshot(
      itemsQuery,
      (snapshot) => {
        const itemsData: RepositoryItem[] = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...(docSnap.data() as RepositoryItem),
        }));
        setItems(itemsData);
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching items:", error);
        toast.error(`Failed to load ${activeRepo} data`);
        setLoading(false);
      }
    );
    return () => unsubscribeItems();
  }, [activeRepo]);

  // Search Logic
  useEffect(() => {
    if (debouncedSearchTerm.trim() === "") {
      setFilteredItems(items);
    } else {
      const term = debouncedSearchTerm.toLowerCase();
      const searchWords = term.split(/\s+/).filter(w => w.length > 0);

      setFilteredItems(
        items.filter((item) => {
            const title = item.title.toLowerCase();
            const uni = item.university?.toLowerCase() || "";
            const course = item.course?.toLowerCase() || "";
            const subject = item.subject?.toLowerCase() || "";
            
            return searchWords.every(word => 
                title.includes(word) || uni.includes(word) || course.includes(word) || subject.includes(word)
            );
        })
      );
    }
  }, [debouncedSearchTerm, items]);

  // --- UPDATED: Handle Delete Request ---
  const handleDeleteRequest = (id: string, title: string, fileUrl: string) => {
    setDeleteModal({
      isOpen: true,
      id,
      title,
      fileUrl,
      isDeleting: false
    });
  };

  // --- UPDATED: Confirm Delete Logic with Loading State ---
  const confirmDelete = async () => {
    if (!deleteModal.id) return;
    
    // Set loading state
    setDeleteModal(prev => ({ ...prev, isDeleting: true }));

    const collectionName = activeRepo === "papers" ? "questionPapers" : "notes";
    
    try {
        // 1. Delete Firestore Document
        await deleteDoc(doc(db, collectionName, deleteModal.id));

        // 2. Delete File from Storage
        if (deleteModal.fileUrl) {
            try {
                const storageRef = ref(storage, deleteModal.fileUrl);
                await deleteObject(storageRef).catch((err) => {
                    console.warn("Could not delete file from storage", err);
                });
            } catch (e) {
                console.warn("Storage delete skipped");
            }
        }

        toast.success("Item deleted successfully");
        // Reset and close modal
        setDeleteModal(prev => ({ ...prev, isOpen: false, isDeleting: false }));
    } catch (error) {
        console.error("Delete error:", error);
        toast.error("Failed to delete item");
        // Reset loading state but keep modal open on error (optional, or close it)
        setDeleteModal(prev => ({ ...prev, isDeleting: false }));
    }
  };

  const handleSubmitItem = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!editingItem && !pdfFile) {
        toast.error("Please select a PDF file.");
        return;
      }

      const collectionName = activeRepo === "papers" ? "questionPapers" : "notes";

      try {
        const baseData = {
          ...formData,
          year: Number(formData.year),
          titleLower: formData.title.toLowerCase(),
          keywords: generateKeywords(formData.title),
        };

        if (pdfFile) {
          const fileRef = ref(storage, `${collectionName}/${pdfFile.name}-${Date.now()}`);
          const uploadTask = uploadBytesResumable(fileRef, pdfFile);

          uploadTask.on(
            "state_changed",
            (snapshot) => {
              const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
              setUploadProgress(progress);
            },
            (error) => {
              console.error("Upload error: ", error);
              toast.error("Failed to upload file");
            },
            async () => {
              const uploadedFileUrl = await getDownloadURL(uploadTask.snapshot.ref);
              if (editingItem && editingItem.id) {
                await updateDoc(doc(db, collectionName, editingItem.id), {
                  ...baseData,
                  fileUrl: uploadedFileUrl,
                  uploadedAt: serverTimestamp(),
                });
                toast.success(activeRepo === "papers" ? "Question paper updated!" : "Note updated!");
              } else {
                await addDoc(collection(db, collectionName), {
                  ...baseData,
                  fileUrl: uploadedFileUrl,
                  uploadedAt: serverTimestamp(),
                  downloads: 0,
                });
                toast.success(activeRepo === "papers" ? "Question paper uploaded!" : "Note uploaded!");
              }
              // Reset
              setFormData({ title: "", university: "", course: "", subject: "", year: new Date().getFullYear(), set: "", fileUrl: "" });
              setPdfFile(null);
              setUploadProgress(0);
              setEditingItem(null);
            }
          );
        } else if (editingItem && editingItem.id) {
          await updateDoc(doc(db, collectionName, editingItem.id), {
            ...baseData,
          });
          toast.success(activeRepo === "papers" ? "Question paper updated!" : "Note updated!");
          setFormData({ title: "", university: "", course: "", subject: "", year: new Date().getFullYear(), set: "", fileUrl: "" });
          setEditingItem(null);
        }
      } catch (error) {
        console.error("Error submitting item: ", error);
        toast.error(`Failed to ${editingItem ? "update" : "upload"} item`);
      }
    },
    [activeRepo, editingItem, formData, pdfFile]
  );

  const handleEdit = useCallback((item: RepositoryItem) => {
    setEditingItem(item);
    setFormData({
      title: item.title,
      university: item.university || "",
      course: item.course || "",
      subject: item.subject || "",
      year: item.year || new Date().getFullYear(),
      set: item.set || "",
      fileUrl: item.fileUrl,
    });
    setPdfFile(null);
  }, []);

  return (
    <div className="min-h-screen p-4 sm:p-6 lg:p-8">
      
      {/* Header & Tab Switcher */}
      <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
         <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
           Repository Management
         </h1>
         
         <GlassCard className="!p-1 !rounded-xl flex space-x-1">
            <button
              onClick={() => {
                setActiveRepo("papers");
                setEditingItem(null);
                setFormData({ title: "", university: "", course: "", subject: "", year: new Date().getFullYear(), set: "", fileUrl: "" });
                setPdfFile(null);
                setUploadProgress(0);
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-300
                ${activeRepo === "papers"
                  ? "bg-indigo-600 text-white shadow-md"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                }`}
            >
              <BookOpen className="h-4 w-4" /> Question Papers
            </button>
            <button
              onClick={() => {
                setActiveRepo("notes");
                setEditingItem(null);
                setFormData({ title: "", university: "", course: "", subject: "", year: new Date().getFullYear(), set: "", fileUrl: "" });
                setPdfFile(null);
                setUploadProgress(0);
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-300
                ${activeRepo === "notes"
                  ? "bg-indigo-600 text-white shadow-md"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                }`}
            >
              <FileText className="h-4 w-4" /> Notes
            </button>
         </GlassCard>
      </div>

      {/* Form Section */}
      <GlassCard className="mb-10 bg-gradient-to-br from-indigo-50/50 to-white/50 border-indigo-100">
        <h2 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
           {editingItem ? <Edit2 className="h-5 w-5 text-indigo-500" /> : <UploadCloud className="h-5 w-5 text-indigo-500" />}
           {editingItem
            ? activeRepo === "papers" ? "Edit Question Paper" : "Edit Note"
            : activeRepo === "papers" ? "Upload New Question Paper" : "Upload New Note"}
        </h2>

        <form onSubmit={handleSubmitItem} className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="md:col-span-2">
            <label htmlFor="title" className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5">
              Title
            </label>
            <input
              type="text"
              id="title"
              placeholder="e.g., Data Structures Midterm 2023"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              required
              className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 outline-none transition-all text-sm font-medium text-slate-800 placeholder:text-slate-400"
            />
          </div>

          <div>
            <label htmlFor="university" className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5">
              University
            </label>
            <input
              type="text"
              id="university"
              placeholder="e.g., Delhi University"
              value={formData.university}
              onChange={(e) => setFormData({ ...formData, university: e.target.value })}
              required
              className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 outline-none transition-all text-sm font-medium text-slate-800 placeholder:text-slate-400"
            />
          </div>
          <div>
            <label htmlFor="course" className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5">
              Course
            </label>
            <input
              type="text"
              id="course"
              placeholder="e.g., B.Tech CS"
              value={formData.course}
              onChange={(e) => setFormData({ ...formData, course: e.target.value })}
              required
              className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 outline-none transition-all text-sm font-medium text-slate-800 placeholder:text-slate-400"
            />
          </div>
          <div>
            <label htmlFor="subject" className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5">
              Subject
            </label>
            <input
              type="text"
              id="subject"
              placeholder="e.g., Operating Systems"
              value={formData.subject}
              onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
              required
              className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 outline-none transition-all text-sm font-medium text-slate-800 placeholder:text-slate-400"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
             <div>
                <label htmlFor="year" className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5">
                Year
                </label>
                <input
                type="number"
                id="year"
                placeholder="e.g., 2023"
                value={formData.year}
                onChange={(e) => setFormData({ ...formData, year: Number(e.target.value) })}
                required
                className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 outline-none transition-all text-sm font-medium text-slate-800 placeholder:text-slate-400"
                />
             </div>
             <div>
                <label htmlFor="set" className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5">
                Set (Optional)
                </label>
                <input
                type="text"
                id="set"
                placeholder="e.g., Set A"
                value={formData.set}
                onChange={(e) => setFormData({ ...formData, set: e.target.value })}
                className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 outline-none transition-all text-sm font-medium text-slate-800 placeholder:text-slate-400"
                />
             </div>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="pdfFile" className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5">
              PDF Document {!editingItem && <span className="text-red-500">*</span>}
            </label>
            <div className="relative">
                <input
                type="file"
                id="pdfFile"
                accept="application/pdf"
                onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                required={!editingItem}
                className="block w-full text-sm text-slate-500 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 transition-all cursor-pointer border border-slate-200 rounded-xl bg-white"
                />
            </div>
            
            {uploadProgress > 0 && uploadProgress < 100 && (
              <div className="mt-4">
                <div className="flex justify-between mb-1">
                  <span className="text-xs font-semibold text-indigo-600">Uploading...</span>
                  <span className="text-xs font-semibold text-indigo-600">{uploadProgress.toFixed(0)}%</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2">
                  <div
                    className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  ></div>
                </div>
              </div>
            )}
            {uploadProgress === 100 && (
              <p className="text-emerald-600 font-bold text-xs mt-2 flex items-center gap-1">
                <CheckCircle className="h-3 w-3" /> Upload complete!
              </p>
            )}
          </div>

          <div className="md:col-span-2 flex justify-end space-x-3 pt-2">
            {editingItem && (
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setFormData({ title: "", university: "", course: "", subject: "", year: new Date().getFullYear(), set: "", fileUrl: "" });
                  setPdfFile(null);
                  setUploadProgress(0);
                  toast.dismiss();
                }}
                className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-semibold text-sm hover:bg-slate-50 transition-all flex items-center gap-2"
              >
                <XCircle className="h-4 w-4" /> Cancel
              </button>
            )}
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-slate-900 text-white font-semibold text-sm hover:bg-slate-800 shadow-lg shadow-slate-900/20 transition-all flex items-center gap-2"
            >
              <UploadCloud className="h-4 w-4" /> {editingItem ? "Update Item" : "Upload Item"}
            </button>
          </div>
        </form>
      </GlassCard>

      {/* Table Section */}
      <GlassCard className="!p-0 overflow-hidden">
         {/* Search Header */}
         <div className="px-6 py-5 border-b border-white/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white/30 backdrop-blur-sm">
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                {activeRepo === "papers" ? "Question Papers" : "Notes Library"}
                <span className="bg-slate-100 text-slate-500 text-xs px-2 py-0.5 rounded-full">{filteredItems.length}</span>
            </h3>
            <div className="relative w-full sm:max-w-xs group">
                <input
                    type="text"
                    placeholder="Search repository..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 bg-white/50 border border-white/60 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 transition-all outline-none placeholder:text-slate-400"
                />
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 group-focus-within:text-indigo-500 transition-colors" />
            </div>
         </div>

        {loading ? (
          <div className="p-10 flex justify-center">
             <Loader2 className="h-8 w-8 text-indigo-500 animate-spin" />
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-10 text-center">
             <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
                <FileText className="h-6 w-6 text-slate-300" />
             </div>
             <h4 className="text-slate-800 font-bold mb-1">No items found</h4>
             <p className="text-slate-500 text-sm">Try adjusting your search terms.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-white/40">
              <thead className="bg-slate-50/50">
                <tr>
                  <th scope="col" className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wide">Title</th>
                  <th scope="col" className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wide">University</th>
                  <th scope="col" className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wide">Course</th>
                  <th scope="col" className="px-6 py-3.5 text-left text-xs font-bold text-slate-500 uppercase tracking-wide">Subject</th>
                  <th scope="col" className="px-6 py-3.5 text-center text-xs font-bold text-slate-500 uppercase tracking-wide">Year</th>
                  <th scope="col" className="px-6 py-3.5 text-right text-xs font-bold text-slate-500 uppercase tracking-wide">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/40 bg-white/20">
                {filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-indigo-50/30 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-bold text-slate-800 truncate max-w-[200px]" title={item.title}>
                          {item.title}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">{item.university}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">{item.course}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">{item.subject}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600 text-center">
                        <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded text-xs font-semibold">{item.year}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end gap-2">
                            <Link href={item.fileUrl} target="_blank" className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-all" title="View PDF">
                                <Download className="h-4 w-4" />
                            </Link>
                            <button
                                onClick={() => handleEdit(item)}
                                className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-all"
                                title="Edit"
                            >
                                <Edit2 className="h-4 w-4" />
                            </button>
                            {/* Updated to trigger new handleRequest */}
                            <button
                                onClick={() => item.id && handleDeleteRequest(item.id, item.title, item.fileUrl)}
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
        )}
      </GlassCard>

      {/* --- UPDATED: Unified Modal Component Usage --- */}
      <DeleteConfirmationModal
        isOpen={deleteModal.isOpen}
        onCancel={() => setDeleteModal(prev => ({ ...prev, isOpen: false }))}
        onConfirm={confirmDelete}
        title={deleteModal.title}
        itemType={activeRepo === "papers" ? "Question Paper" : "Note"}
        isDeleting={deleteModal.isDeleting}
      />
    </div>
  );
}