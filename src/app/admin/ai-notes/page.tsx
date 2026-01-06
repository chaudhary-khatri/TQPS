'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { db } from '@/lib/firebaseConfig';
import { collection, query, orderBy, onSnapshot, doc, deleteDoc } from 'firebase/firestore';
import { 
  Sparkles, Search, Trash2, ExternalLink, Calendar,
  FileText, Eye, Star
} from 'lucide-react';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
// Import the unified modal
import { DeleteConfirmationModal } from "@/app/admin/components/DeleteModal";

// Reusing your GlassCard design for consistency
const GlassCard = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`bg-white/70 backdrop-blur-xl border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-3xl p-6 ${className}`}>
    {children}
  </div>
);

export default function AINotesManagementPage() {
  const [notes, setNotes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // --- UPDATED: Delete State for Unified Modal ---
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    id: "",
    title: "",
    isDeleting: false
  });

  // Fetch Notes
  useEffect(() => {
    const q = query(collection(db, 'ai_notes'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setNotes(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    }, (error) => {
      console.error("Error fetching AI notes:", error);
      toast.error("Failed to load notes");
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Filtering
  const filteredNotes = useMemo(() => {
    return notes.filter(note => 
      note.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      note.subject?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [notes, searchTerm]);

  // --- UPDATED: Handle Delete Request ---
  const handleDeleteRequest = (id: string, title: string) => {
    setDeleteModal({
      isOpen: true,
      id,
      title,
      isDeleting: false
    });
  };

  // --- UPDATED: Confirm Delete Logic with Loading State ---
  const confirmDelete = async () => {
    if (!deleteModal.id) return;
    
    // Set loading state
    setDeleteModal(prev => ({ ...prev, isDeleting: true }));

    try {
      await deleteDoc(doc(db, 'ai_notes', deleteModal.id));
      toast.success("Note deleted successfully");
      // Reset and close modal
      setDeleteModal(prev => ({ ...prev, isOpen: false, isDeleting: false }));
    } catch (error) {
      console.error("Delete error:", error);
      toast.error("Failed to delete note");
      // Reset loading state
      setDeleteModal(prev => ({ ...prev, isDeleting: false }));
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <GlassCard>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="h-6 w-6 text-indigo-500" /> AI Notes Management
            </h2>
            <p className="text-sm text-slate-500 mt-1">Manage all AI-generated study content.</p>
          </div>
          <div className="relative w-full md:max-w-xs group">
            <input 
              type="text" 
              placeholder="Search topics or subjects..." 
              value={searchTerm} 
              onChange={e => setSearchTerm(e.target.value)} 
              className="w-full pl-10 pr-4 py-2.5 bg-white/50 border border-white/60 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 transition-all outline-none placeholder:text-slate-400" 
            />
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
          </div>
        </div>

        {filteredNotes.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-3">
              <FileText size={24} className="text-slate-300" />
            </div>
            <p className="text-slate-500 font-medium">No notes found matching your search.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {filteredNotes.map((note) => (
              <motion.div 
                key={note.id}
                layout
                initial={{ opacity: 0 }} 
                animate={{ opacity: 1 }}
                className="bg-white/40 border border-white/60 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:shadow-sm transition-all"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xl">{note.emoji || '📄'}</span>
                    <h3 className="font-bold text-slate-800 truncate">{note.title}</h3>
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-500 text-[10px] font-bold uppercase rounded-md tracking-wide">
                      {note.subject}
                    </span>
                  </div>
                  
                  {/* STATS ROW */}
                  <div className="flex items-center gap-4 text-xs text-slate-400 font-medium mt-2">
                    <span className="flex items-center gap-1.5" title="Created At">
                      <Calendar size={13} />
                      {note.createdAt?.toDate ? note.createdAt.toDate().toLocaleDateString() : 'N/A'}
                    </span>
                    <div className="w-1 h-1 rounded-full bg-slate-300"></div>
                    
                    <span className="flex items-center gap-1.5 text-slate-600" title="Total Views">
                      <Eye size={14} className="text-slate-400" /> 
                      {note.views || 0}
                    </span>
                    <div className="w-1 h-1 rounded-full bg-slate-300"></div>

                    <span className="flex items-center gap-1.5 text-amber-600" title="Average Rating">
                      <Star size={13} className="fill-amber-600" />
                      {note.ratingCount > 0 
                        ? `${(note.ratingSum / note.ratingCount).toFixed(1)} (${note.ratingCount})` 
                        : 'No ratings'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <a 
                    href={`/ai-notes/${note.id}`} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="p-2 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                    title="View Note"
                  >
                    <ExternalLink size={18} />
                  </a>
                  
                  {/* --- UPDATED: Trigger Delete Modal --- */}
                  <button 
                    onClick={() => handleDeleteRequest(note.id, note.title)}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    title="Delete Note"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </GlassCard>

      {/* --- UPDATED: Unified Modal Component Usage --- */}
      <DeleteConfirmationModal
        isOpen={deleteModal.isOpen}
        onCancel={() => setDeleteModal(prev => ({ ...prev, isOpen: false }))}
        onConfirm={confirmDelete}
        title={deleteModal.title}
        itemType="AI Note"
        isDeleting={deleteModal.isDeleting}
      />
    </div>
  );
}