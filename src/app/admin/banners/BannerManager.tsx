// src/app/admin/banners/BannerManager.tsx
'use client';

import React, { useState, useEffect, FormEvent } from 'react';
import Image from 'next/image';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { 
  UploadCloud, File, Pencil, Trash2, Check, XCircle, 
  Image as ImageIcon, Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
// Import the unified modal
import { DeleteConfirmationModal } from "@/app/admin/components/DeleteModal";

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

interface Banner {
  id: string;
  alt: string;
  imageUrl: string;
}

interface UploadProgress {
  loaded: number;
  total: number;
}

export default function BannerAdminPage() {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [altText, setAltText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [editingBanner, setEditingBanner] = useState<string | null>(null);
  const [editAltText, setEditAltText] = useState('');

  // Delete Modal State
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    id: "",
    title: "",
    isDeleting: false
  });

  const fetchBanners = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/banners');
      if (!res.ok) throw new Error('Failed to fetch banners');
      const data: Banner[] = await res.json();
      setBanners(data);
    } catch (err: any) {
      toast.error(`Error fetching banners: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBanners();
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!file || !altText) {
      toast.warn('Please select a file and provide alt text.');
      return;
    }

    setIsUploading(true);
    setUploadProgress({ loaded: 0, total: 100 });
    const toastId = toast.loading("Uploading banner...");

    const formData = new FormData();
    formData.append('file', file);
    formData.append('alt', altText);

    try {
      const xhr = new XMLHttpRequest();
      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) {
          setUploadProgress({ loaded: event.loaded, total: event.total });
        }
      });

      const uploadPromise = new Promise<string>((resolve, reject) => {
        xhr.addEventListener('load', () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve(xhr.responseText);
          } else {
            reject(new Error(xhr.responseText || 'Upload failed with server error'));
          }
        });
        xhr.addEventListener('error', () => reject(new Error('Network error during upload')));
        xhr.open('POST', '/api/banners');
        xhr.send(formData);
      });

      await uploadPromise;
      
      setFile(null);
      setAltText('');
      const fileInput = document.getElementById('file-upload') as HTMLInputElement;
      if (fileInput) fileInput.value = '';
      setUploadProgress(null);
      
      toast.update(toastId, { render: "Banner uploaded successfully!", type: "success", isLoading: false, autoClose: 4000 });
      await fetchBanners();

    } catch (err: any) {
      toast.update(toastId, { render: `Upload failed: ${err.message}`, type: "error", isLoading: false, autoClose: 4000 });
    } finally {
      setIsUploading(false);
    }
  };

  // Step 1: Request Delete
  const handleDeleteRequest = (id: string, alt: string) => {
    setDeleteModal({
      isOpen: true,
      id,
      title: alt,
      isDeleting: false
    });
  };

  // Step 2: Confirm Delete
  const confirmDelete = async () => {
    setDeleteModal(prev => ({ ...prev, isDeleting: true }));
    const toastId = toast.loading("Deleting banner...");

    try {
      const res = await fetch('/api/banners', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: deleteModal.id }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || 'Failed to delete banner');
      }
      
      toast.update(toastId, { render: "Banner deleted!", type: "success", isLoading: false, autoClose: 4000 });
      setDeleteModal(prev => ({ ...prev, isOpen: false, isDeleting: false }));
      await fetchBanners();
    } catch (err: any) {
      toast.update(toastId, { render: `Delete failed: ${err.message}`, type: "error", isLoading: false, autoClose: 4000 });
      setDeleteModal(prev => ({ ...prev, isDeleting: false }));
    }
  };

  const startEdit = (banner: Banner) => {
    setEditingBanner(banner.id);
    setEditAltText(banner.alt);
  };

  const cancelEdit = () => {
    setEditingBanner(null);
    setEditAltText('');
  };

  const handleEdit = async (id: string) => {
    if (!editAltText.trim()) {
      toast.warn('Alt text cannot be empty');
      return;
    }
    const toastId = toast.loading("Updating banner...");

    try {
      const res = await fetch('/api/banners', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, alt: editAltText }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.message || 'Failed to update banner');
      }

      toast.update(toastId, { render: "Banner updated!", type: "success", isLoading: false, autoClose: 4000 });
      setEditingBanner(null);
      setEditAltText('');
      await fetchBanners();
    } catch (err: any) {
      toast.update(toastId, { render: `Update failed: ${err.message}`, type: "error", isLoading: false, autoClose: 4000 });
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault(); e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault(); e.stopPropagation();
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile && droppedFile.type.startsWith('image/')) {
      setFile(droppedFile);
    } else {
      toast.error('Please drop an image file');
    }
  };

  return (
    <div className="min-h-screen text-slate-900 p-4 sm:p-6 md:p-8">
      <ToastContainer theme="light" position="top-right" autoClose={4000} hideProgressBar={false} newestOnTop />
      
      {/* --- Ambient Background --- */}
      <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
        <div className="absolute top-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-blue-300/20 blur-[120px]" />
        <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-indigo-300/20 blur-[120px]" />
      </div>

      <main className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
           <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
              Hero Banners
           </h1>
        </div>

        {/* ... Upload Form (Same as before) ... */}
        <GlassCard className="mb-10 bg-gradient-to-br from-indigo-50/50 to-white/50 border-indigo-100">
          <h2 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
             <ImageIcon className="h-5 w-5 text-indigo-500" />
             Upload New Banner
          </h2>
          
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="md:col-span-1">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5">
                  Banner Image <span className="text-red-500">*</span>
                </label>
                
                <div 
                  className={`
                    border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all relative overflow-hidden group h-64 flex flex-col items-center justify-center
                    ${file ? "border-indigo-300 bg-indigo-50/30" : "border-slate-300 hover:border-indigo-400 hover:bg-slate-50"}
                  `}
                  onDragOver={handleDragOver}
                  onDrop={handleDrop}
                  onClick={() => document.getElementById('file-upload')?.click()}
                >
                  <input
                    id="file-upload" type="file"
                    onChange={(e) => setFile(e.target.files ? e.target.files[0] : null)}
                    required accept="image/png, image/jpeg, image/webp, image/avif" className="hidden"
                  />
                  
                  {file ? (
                    <div className="flex flex-col items-center w-full h-full justify-center relative z-10">
                      <File className="w-10 h-10 text-indigo-500 mb-2" />
                      <p className="text-sm font-bold text-slate-700 truncate max-w-full px-2">{file.name}</p>
                      <p className="text-xs text-slate-500 mb-3">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                      <button type="button" onClick={(e) => { e.stopPropagation(); setFile(null); }}
                        className="text-xs font-bold text-red-600 bg-red-50 px-3 py-1.5 rounded-full hover:bg-red-100 transition-colors"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="p-4 bg-indigo-50 text-indigo-500 rounded-full mb-3 group-hover:scale-110 transition-transform">
                         <UploadCloud className="h-8 w-8" />
                      </div>
                      <p className="text-slate-600 font-medium mb-1">Click to upload or drag & drop</p>
                      <p className="text-slate-400 text-xs">PNG, JPG, WEBP (max 10MB)</p>
                    </>
                  )}
                </div>
                
                {uploadProgress && (
                  <div className="mt-3">
                    <div className="flex justify-between mb-1 text-xs font-bold text-indigo-600">
                      <span>Uploading...</span>
                      <span>{Math.round((uploadProgress.loaded / uploadProgress.total) * 100)}%</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <motion.div 
                        className="bg-indigo-600 h-full rounded-full" 
                        initial={{ width: 0 }}
                        animate={{ width: `${(uploadProgress.loaded / uploadProgress.total) * 100}%` }}
                      />
                    </div>
                  </div>
                )}
            </div>

            <div className="md:col-span-2 flex flex-col justify-between">
               <div>
                  <label htmlFor="alt-text" className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5">
                    Alt Text (Accessibility) <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    id="alt-text"
                    value={altText}
                    onChange={(e) => setAltText(e.target.value)}
                    placeholder="Describe the image content, e.g., 'Students studying in a modern library'"
                    required
                    rows={4}
                    className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 outline-none transition-all text-sm font-medium text-slate-800 placeholder:text-slate-400 resize-none"
                  />
               </div>
               
               <div className="flex justify-end pt-4">
                  <button
                    type="submit"
                    disabled={isUploading}
                    className="inline-flex items-center justify-center px-8 py-3 bg-slate-900 text-white font-bold rounded-xl shadow-lg hover:shadow-xl hover:bg-slate-800 transition-all duration-300 focus:outline-none disabled:opacity-70 disabled:cursor-not-allowed w-full md:w-auto"
                  >
                    {isUploading ? <Loader2 className="animate-spin mr-2 h-4 w-4" /> : <Check className="mr-2 h-4 w-4" />}
                    {isUploading ? 'Uploading...' : 'Publish Banner'}
                  </button>
               </div>
            </div>
          </form>
        </GlassCard>

        {/* --- BANNER LIST --- */}
        <GlassCard className="!p-0 overflow-hidden">
          <div className="px-6 py-5 border-b border-white/40 bg-white/30 backdrop-blur-sm flex justify-between items-center">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
               Active Banners
               <span className="bg-slate-100 text-slate-500 text-xs px-2 py-0.5 rounded-full">{banners.length}</span>
            </h2>
          </div>
          
          {isLoading ? (
            <div className="flex justify-center items-center h-64">
              <Loader2 className="animate-spin h-8 w-8 text-indigo-500" />
            </div>
          ) : banners.length === 0 ? (
            <div className="p-12 text-center bg-slate-50/50">
              <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm border border-slate-100">
                 <ImageIcon className="h-8 w-8 text-slate-300" />
              </div>
              <h3 className="text-slate-800 font-bold mb-1">No banners yet</h3>
              <p className="text-slate-500 text-sm">Upload your first banner above to get started.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 p-6 bg-slate-50/30">
              <AnimatePresence>
                {banners.map((banner, index) => (
                  <motion.div 
                    key={banner.id}
                    layout
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.2, delay: index * 0.05 }}
                    className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col hover:shadow-md transition-shadow group"
                  >
                    <div className="relative h-48 w-full bg-slate-100 border-b border-slate-100">
                      <Image
                        src={banner.imageUrl} alt={banner.alt} fill
                        className="object-cover transition-transform duration-500 group-hover:scale-105" 
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      />
                      
                      {/* Overlay Actions */}
                      <div className="absolute top-2 right-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                         <button onClick={() => startEdit(banner)} className="p-2 bg-white/90 backdrop-blur text-slate-700 rounded-full hover:text-indigo-600 shadow-sm transition-colors" title="Edit Alt Text">
                            <Pencil className="w-4 h-4" />
                         </button>
                         {/* Update Delete Handler */}
                         <button onClick={() => handleDeleteRequest(banner.id, banner.alt)} className="p-2 bg-white/90 backdrop-blur text-slate-700 rounded-full hover:text-red-600 shadow-sm transition-colors" title="Delete Banner">
                            <Trash2 className="w-4 h-4" />
                         </button>
                      </div>
                    </div>
                    
                    <div className="p-4 flex flex-col flex-grow">
                      {editingBanner === banner.id ? (
                        <div className="space-y-3 flex-grow flex flex-col">
                          <label className="text-xs font-bold text-indigo-600 uppercase tracking-wide">Editing Alt Text</label>
                          <textarea
                            value={editAltText} onChange={(e) => setEditAltText(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 outline-none resize-none"
                            rows={3} autoFocus
                          />
                          <div className="flex gap-2 mt-auto pt-2">
                            <button onClick={() => handleEdit(banner.id)} className="flex-1 py-1.5 text-xs font-bold bg-emerald-100 text-emerald-700 rounded-lg hover:bg-emerald-200 transition-colors flex items-center justify-center gap-1">
                              <Check className="w-3.5 h-3.5" /> Save
                            </button>
                            <button onClick={cancelEdit} className="flex-1 py-1.5 text-xs font-bold bg-slate-100 text-slate-600 rounded-lg hover:bg-slate-200 transition-colors flex items-center justify-center gap-1">
                              <XCircle className="w-3.5 h-3.5" /> Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="mb-2">
                             <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Alt Text</span>
                          </div>
                          <p className="text-sm font-medium text-slate-700 line-clamp-3 leading-relaxed" title={banner.alt}>
                            {banner.alt}
                          </p>
                        </>
                      )}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </GlassCard>

        {/* Delete Modal Component */}
        <DeleteConfirmationModal
          isOpen={deleteModal.isOpen}
          onCancel={() => setDeleteModal(prev => ({ ...prev, isOpen: false }))}
          onConfirm={confirmDelete}
          title={deleteModal.title}
          itemType="Banner"
          isDeleting={deleteModal.isDeleting}
        />
      </main>
    </div>
  );
}