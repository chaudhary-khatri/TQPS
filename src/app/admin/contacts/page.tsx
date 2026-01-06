'use client';

import React, { useState, useEffect, useMemo } from "react";
import { collection, query, onSnapshot, orderBy, doc, deleteDoc, updateDoc, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebaseConfig";
import { toast } from "react-hot-toast";
import { 
  Trash2, 
  ChevronRight, 
  X, 
  Mail, 
  Inbox, 
  CheckCircle, 
  CheckCheck,
  Search,
  Filter,
  Loader2,
  Calendar
} from "lucide-react";
import { format } from 'date-fns';
import { motion, AnimatePresence } from "framer-motion";
import { DeleteConfirmationModal } from "@/app/admin/components/DeleteModal";

//================================================================//
// 1. INTERFACES & TYPES
//================================================================//
export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject?: string;
  message: string;
  createdAt: {
    seconds: number;
    nanoseconds: number;
  };
  read?: boolean;
}

// Added Props Interface to solve the IntrinsicAttributes error
interface ContactsProps {
  contacts: ContactMessage[];
  unreadCount: number;
  markAsRead: (contactId: string) => void;
  markAllAsRead: () => void;
}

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

//================================================================//
// 2. MAIN COMPONENT (Exported as Contacts to match AdminTabs.tsx)
//================================================================//
export default function Contacts({ 
  contacts: initialContacts, 
  unreadCount: initialUnreadCount, 
  markAsRead, 
  markAllAsRead 
}: ContactsProps) {
  const [contacts, setContacts] = useState<ContactMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedContact, setSelectedContact] = useState<ContactMessage | null>(null);
  const [sortOption, setSortOption] = useState('date-desc');
  const [unreadCount, setUnreadCount] = useState(0);
  const [searchTerm, setSearchTerm] = useState("");

  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    id: "",
    title: "", 
    isDeleting: false
  });

  useEffect(() => {
    const contactsQuery = query(collection(db, "contacts"), orderBy("createdAt", "desc"));

    const unsubscribe = onSnapshot(contactsQuery, (snapshot) => {
      const contactsData = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<ContactMessage, 'id'>)
      }));
      setContacts(contactsData);
      setIsLoading(false);
    }, (error) => {
      console.error("Error fetching contacts:", error);
      toast.error("Failed to load contact messages");
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const count = contacts.filter(c => !c.read).length;
    setUnreadCount(count);
  }, [contacts]);
  
  const handleMarkAsRead = async (id: string) => {
    const docRef = doc(db, "contacts", id);
    await toast.promise(
      updateDoc(docRef, { read: true }),
      {
        loading: 'Marking as read...',
        success: 'Message marked as read!',
        error: (err) => `Error: ${err.message}`,
      }
    );
  };

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0) return;
    if (!window.confirm(`Are you sure you want to mark all ${unreadCount} unread messages as read?`)) {
      return;
    }

    const batch = writeBatch(db);
    contacts.forEach(contact => {
      if (!contact.read) {
        const docRef = doc(db, "contacts", contact.id);
        batch.update(docRef, { read: true });
      }
    });

    await toast.promise(
      batch.commit(),
      {
        loading: 'Updating all messages...',
        success: 'All messages marked as read!',
        error: (err) => `Error: ${err.message}`,
      }
    );
  };

  const handleDeleteRequest = (id: string, name: string) => {
    setDeleteModal({
      isOpen: true,
      id,
      title: name,
      isDeleting: false
    });
  };

  const confirmDelete = async () => {
    if (!deleteModal.id) return;
    setDeleteModal(prev => ({ ...prev, isDeleting: true }));
    const docRef = doc(db, "contacts", deleteModal.id);
    
    try {
        await deleteDoc(docRef);
        toast.success("Message deleted successfully!");
        setDeleteModal(prev => ({ ...prev, isOpen: false, isDeleting: false }));
        if (selectedContact?.id === deleteModal.id) {
            setSelectedContact(null);
        }
    } catch (err: any) {
        toast.error(`Error deleting message: ${err.message}`);
        setDeleteModal(prev => ({ ...prev, isDeleting: false }));
    }
  };

  const sortedContacts = useMemo(() => {
    let filteredContacts = [...contacts];
    
    if (searchTerm) {
        const term = searchTerm.toLowerCase();
        filteredContacts = filteredContacts.filter(c => 
            c.name.toLowerCase().includes(term) || 
            c.email.toLowerCase().includes(term) || 
            c.subject?.toLowerCase().includes(term)
        );
    }

    if (sortOption === 'unread') {
        filteredContacts = filteredContacts.filter(c => !c.read);
    }

    switch (sortOption) {
      case 'name-asc':
        return filteredContacts.sort((a, b) => a.name.localeCompare(b.name));
      case 'name-desc':
        return filteredContacts.sort((a, b) => b.name.localeCompare(a.name));
      case 'date-asc':
        return filteredContacts.sort((a, b) => a.createdAt.seconds - b.createdAt.seconds);
      case 'unread':
      case 'date-desc':
      default:
        return filteredContacts.sort((a, b) => b.createdAt.seconds - a.createdAt.seconds);
    }
  }, [contacts, sortOption, searchTerm]);

  if (isLoading) {
    return (
        <div className="min-h-[400px] flex items-center justify-center">
            <Loader2 className="h-8 w-8 text-indigo-500 animate-spin" />
        </div>
    );
  }

  return (
    <>
      <div className="p-4 sm:p-6 lg:p-8 font-sans text-slate-800">
        <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-6">
            <div>
                <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
                    Contact Messages
                    <span className="bg-white/60 backdrop-blur border border-white/60 text-slate-600 text-sm px-3 py-1 rounded-full shadow-sm font-medium">
                        {contacts.length} Total
                    </span>
                </h1>
                <p className="text-slate-500 mt-1">Manage inquiries and support tickets.</p>
            </div>

            <div className="flex gap-3">
                {unreadCount > 0 && (
                    <button 
                        onClick={handleMarkAllAsRead}
                        className="flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-700 rounded-xl text-sm font-semibold hover:bg-indigo-100 transition-colors shadow-sm border border-indigo-100"
                    >
                        <CheckCheck className="h-4 w-4" /> Mark all read
                    </button>
                )}
            </div>
        </div>

        <GlassCard className="mb-8 !p-4">
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="relative w-full sm:w-64 group">
                    <input
                        type="text"
                        placeholder="Search messages..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 transition-all outline-none placeholder:text-slate-400"
                    />
                    <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 group-focus-within:text-indigo-500 transition-colors" />
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto">
                    <div className="relative min-w-[180px] w-full sm:w-auto">
                        <select
                            value={sortOption}
                            onChange={(e) => setSortOption(e.target.value)}
                            className="w-full pl-4 pr-10 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-100 appearance-none cursor-pointer hover:bg-slate-50 transition-colors"
                        >
                            <option value="date-desc">Newest First</option>
                            <option value="date-asc">Oldest First</option>
                            <option value="name-asc">Name (A-Z)</option>
                            <option value="name-desc">Name (Z-A)</option>
                            <option value="unread">Unread Only</option>
                        </select>
                        <Filter className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
                    </div>
                </div>
            </div>
        </GlassCard>

        <GlassCard className="!p-0 overflow-hidden min-h-[400px]">
            {sortedContacts.length > 0 ? (
                <div className="divide-y divide-slate-100/80">
                    <AnimatePresence>
                        {sortedContacts.map((contact) => (
                            <ContactListItem
                                key={contact.id}
                                contact={contact}
                                onView={() => setSelectedContact(contact)}
                                onMarkAsRead={() => handleMarkAsRead(contact.id)}
                                onDelete={() => handleDeleteRequest(contact.id, contact.name)}
                            />
                        ))}
                    </AnimatePresence>
                </div>
            ) : (
                <EmptyState searchTerm={searchTerm} />
            )}
        </GlassCard>
      </div>
      
      <AnimatePresence>
        {selectedContact && (
            <ContactDetailModal 
            contact={selectedContact}
            onClose={() => setSelectedContact(null)}
            />
        )}
      </AnimatePresence>

      <DeleteConfirmationModal
        isOpen={deleteModal.isOpen}
        onCancel={() => setDeleteModal(prev => ({ ...prev, isOpen: false }))}
        onConfirm={confirmDelete}
        title={deleteModal.title}
        itemType="Message"
        message="Are you sure you want to delete this message? This action cannot be undone."
        isDeleting={deleteModal.isDeleting}
      />
    </>
  );
}

//================================================================//
// 3. HELPER COMPONENTS
//================================================================//

const EmptyState = ({ searchTerm }: { searchTerm: string }) => (
  <div className="flex flex-col items-center justify-center py-20 text-center">
    <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4">
      <Inbox className="h-8 w-8 text-slate-300" />
    </div>
    <h3 className="text-lg font-bold text-slate-800 mb-1">No Messages Found</h3>
    <p className="text-slate-500 text-sm">
        {searchTerm ? "Try adjusting your search terms." : "Your inbox is empty."}
    </p>
  </div>
);

const formatDate = (timestamp: ContactMessage['createdAt']) => {
  if (!timestamp || !timestamp.seconds) return 'N/A';
  return format(new Date(timestamp.seconds * 1000), 'MMM d, yyyy');
};

interface ContactListItemProps {
  contact: ContactMessage;
  onView: () => void;
  onMarkAsRead: () => void;
  onDelete: () => void;
}

const ContactListItem = ({ contact, onView, onMarkAsRead, onDelete }: ContactListItemProps) => (
  <motion.div 
    layout
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className={`
        flex flex-col sm:flex-row sm:items-center justify-between p-5 hover:bg-slate-50/50 transition-colors group cursor-pointer gap-4
        ${!contact.read ? 'bg-indigo-50/30' : ''}
    `}
    onClick={onView}
  >
    <div className="flex items-start gap-4 min-w-0">
      <div className="relative flex-shrink-0">
        <div className={`
            h-10 w-10 rounded-full flex items-center justify-center font-bold text-sm
            ${contact.read ? 'bg-slate-100 text-slate-500' : 'bg-indigo-100 text-indigo-600'}
        `}>
          {contact.name.charAt(0).toUpperCase()}
        </div>
        {!contact.read && (
          <span className="absolute -top-1 -right-1 block h-3 w-3 rounded-full bg-indigo-500 ring-2 ring-white" />
        )}
      </div>
      
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
            <p className={`text-sm font-semibold truncate ${contact.read ? 'text-slate-700' : 'text-slate-900'}`}>
                {contact.name}
            </p>
            <span className="text-xs text-slate-400 font-medium">• {formatDate(contact.createdAt)}</span>
        </div>
        <p className={`text-sm truncate ${contact.read ? 'text-slate-500' : 'text-slate-800 font-medium'}`}>
            {contact.subject || 'No Subject'}
        </p>
        <p className="text-xs text-slate-400 truncate mt-0.5 line-clamp-1">
            {contact.message}
        </p>
      </div>
    </div>

    <div className="flex items-center gap-1 sm:opacity-0 group-hover:opacity-100 transition-opacity self-end sm:self-center">
      {!contact.read && (
        <button 
          onClick={(e) => { e.stopPropagation(); onMarkAsRead(); }}
          className="p-2 rounded-lg text-slate-400 hover:bg-emerald-50 hover:text-emerald-600 transition-colors"
          title="Mark as read"
        >
          <CheckCircle className="h-4 w-4" />
        </button>
      )}

      <button 
        onClick={(e) => { e.stopPropagation(); onDelete(); }}
        className="p-2 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
        title="Delete"
      >
        <Trash2 className="h-4 w-4" />
      </button>
      
      <div className="p-2 text-slate-300">
        <ChevronRight className="h-4 w-4" />
      </div>
    </div>
  </motion.div>
);

const formatDateDetailed = (timestamp: ContactMessage['createdAt']) => {
  if (!timestamp || !timestamp.seconds) return 'N/A';
  return format(new Date(timestamp.seconds * 1000), "MMMM d, yyyy 'at' h:mm a");
};

interface ContactDetailModalProps {
  contact: ContactMessage;
  onClose: () => void;
}

const ContactDetailModal = ({ contact, onClose }: ContactDetailModalProps) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm" onClick={onClose}>
    <motion.div 
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-white rounded-3xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden" 
        onClick={e => e.stopPropagation()}
    >
      <div className="flex justify-between items-center p-6 border-b border-slate-100 bg-slate-50/50">
        <h2 className="text-lg font-bold text-slate-900">Message Details</h2>
        <button onClick={onClose} className="p-2 rounded-full text-slate-400 hover:bg-slate-200/50 hover:text-slate-700 transition-colors">
          <X className="h-5 w-5" />
        </button>
      </div>
      
      <div className="p-6 overflow-y-auto">
        <div className="flex items-start gap-4 mb-8">
          <div className="flex-shrink-0 h-14 w-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center text-xl font-bold text-white shadow-lg shadow-indigo-200">
            {contact.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 leading-tight">{contact.name}</h3>
            <a href={`mailto:${contact.email}`} className="text-sm text-indigo-600 hover:text-indigo-700 font-medium flex items-center gap-1.5 mt-1">
              <Mail className="h-3.5 w-3.5"/> {contact.email}
            </a>
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-2 font-medium">
                <Calendar className="h-3 w-3" />
                {formatDateDetailed(contact.createdAt)}
            </div>
          </div>
        </div>

        <div className="space-y-6">
            {contact.subject && (
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-1">Subject</h4>
                    <p className="text-sm font-semibold text-slate-800">{contact.subject}</p>
                </div>
            )}
            
            <div>
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-3 pl-1">Message Content</h4>
                <div className="p-6 rounded-2xl bg-white border border-slate-200 text-slate-700 whitespace-pre-wrap text-sm leading-relaxed shadow-sm">
                    {contact.message}
                </div>
            </div>
        </div>
      </div>
      
      <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end">
        <button
          onClick={onClose}
          className="px-6 py-2.5 rounded-xl bg-white text-sm font-bold text-slate-700 border border-slate-200 hover:bg-slate-50 hover:border-slate-300 transition-all shadow-sm"
        >
          Close
        </button>
      </div>
    </motion.div>
  </div>
);