'use client';

import React, { useState, useEffect, useRef } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { collection, query, onSnapshot, orderBy, doc, updateDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebaseConfig";
import {
  Inbox, 
  FileText, 
  AreaChart, 
  Feather, 
  Layers, 
  ChevronDown,
  LogOut, 
  User, 
  Menu, 
  LayoutDashboard, 
  X, 
  ImageIcon,
  ShieldCheck,
  Database,
  Sparkles,
  Users,
  Cpu // Icon for AI Usage
} from "lucide-react";
import toast from "react-hot-toast";
import { motion, AnimatePresence } from "framer-motion";

// Import Components
import Contacts, { ContactMessage } from "@/app/admin/contacts/page";
import BannerManager from "@/app/admin/banners/BannerManager"; 
import MetadataManager from "@/app/admin/components/MetadataManager";
import CommunityManager from "@/app/admin/community/page";
// ✅ Import New AI Usage Manager
import AIUsageManager from "@/app/admin/ai-usage/page";

//================================================================//
// 1. INTERFACES
//================================================================//
interface AdminTabsProps {
  repositoryContent: React.ReactNode;
  dashboardContent: React.ReactNode;
  blogsContent: React.ReactNode;
  submissionsContent: React.ReactNode;
  aiNotesContent: React.ReactNode;
}

// ✅ Added "ai-usage" to TabId type
type TabId = "repository" | "dashboard" | "blogs" | "contacts" | "submissions" | "banners" | "metadata" | "ai-notes" | "community" | "ai-usage";

const GlassCard = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`
    bg-white/70 backdrop-blur-xl 
    border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)]
    rounded-3xl p-8
    ${className}
  `}>
    {children}
  </div>
);

//================================================================//
// 2. MAIN COMPONENT
//================================================================//
const AdminTabs: React.FC<AdminTabsProps> = ({
  repositoryContent,
  dashboardContent,
  blogsContent,
  submissionsContent,
  aiNotesContent,
}) => {
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>("dashboard");
  const [contacts, setContacts] = useState<ContactMessage[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [userEmail, setUserEmail] = useState("");

  const dropdownRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);

  // ✅ Added AI Usage Tab
  const tabs = [
    { id: "dashboard", label: "Dashboard", icon: <AreaChart size={18} /> },
    { id: "ai-usage", label: "AI Usage & Cost", icon: <Cpu size={18} /> }, // New Tab
    { id: "ai-notes", label: "AI Notes", icon: <Sparkles size={18} /> },
    { id: "submissions", label: "Submissions", icon: <Layers size={18} /> },
    { id: "repository", label: "Repository", icon: <FileText size={18} /> },
    { id: "metadata", label: "Metadata", icon: <Database size={18} /> },
    { id: "banners", label: "Banners", icon: <ImageIcon size={18} /> },
    { id: "blogs", label: "Content", icon: <Feather size={18} /> },
    { id: "community", label: "Community", icon: <Users size={18} /> },
    {
      id: "contacts",
      label: "Messages",
      icon: <Inbox size={18} />,
      notification: unreadCount,
    },
  ];

  const activeTabObject = tabs.find(tab => tab.id === activeTab) || tabs[0];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(event.target as Node) &&
        !(event.target as Element).closest('.mobile-menu-button')) {
        setIsMobileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [dropdownRef, mobileMenuRef]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const tokenResult = await user.getIdTokenResult();
          setIsAdmin(!!tokenResult.claims.admin);
          setUserEmail(user.email || "");
        } catch (error) {
          console.error("Admin check error:", error);
          toast.error("Authentication verification failed.");
        }
      } else {
        setIsAdmin(false);
      }
      setCheckingAdmin(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!isAdmin || checkingAdmin) return;

    const contactsQuery = query(collection(db, "contacts"), orderBy("createdAt", "desc"));
    const unsubscribeContacts = onSnapshot(contactsQuery, (snapshot) => {
      const contactsData = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<ContactMessage, 'id'>),
      })) as ContactMessage[];
      
      setContacts(contactsData);
      const unread = contactsData.filter(contact => !contact.read).length;
      setUnreadCount(unread);
    }, (error) => {
      console.error("Error fetching contacts:", error);
      toast.error("Failed to load contact messages.");
    });
    return () => unsubscribeContacts();
  }, [isAdmin, checkingAdmin]);

  const handleFirestoreUpdate = async (updateFn: () => Promise<any>, successMsg: string, errorMsg: string) => {
    try {
      await updateFn();
      toast.success(successMsg);
    } catch (error) {
      console.error("Firestore update error:", error);
      toast.error(errorMsg);
    }
  };

  const markAsRead = (contactId: string) => {
    const contactRef = doc(db, "contacts", contactId);
    handleFirestoreUpdate(() => updateDoc(contactRef, { read: true }), "Marked as read", "Failed to update message");
  };

  const markAllAsRead = () => {
    const unreadContacts = contacts.filter(contact => !contact.read);
    const updatePromises = unreadContacts.map(contact =>
      updateDoc(doc(db, "contacts", contact.id), { read: true })
    );
    handleFirestoreUpdate(() => Promise.all(updatePromises), "All messages marked as read", "Failed to update messages");
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      toast.success("Logged out successfully");
    } catch (error) {
      console.error("Logout error:", error);
      toast.error("Failed to log out");
    }
  };

  if (checkingAdmin) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#F5F7FA]">
      <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      <p className="mt-4 text-sm font-semibold text-slate-500 uppercase tracking-widest">Verifying Access...</p>
    </div>
  );

  if (!isAdmin) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#F5F7FA] p-4 relative overflow-hidden">
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-blue-300/20 blur-[120px]" />
      <GlassCard className="text-center max-w-md w-full border-red-100 relative z-10">
        <div className="bg-red-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
          <ShieldCheck className="h-10 w-10 text-red-500" />
        </div>
        <h3 className="text-2xl font-bold text-slate-900 mb-2">Access Denied</h3>
        <p className="text-slate-500 mb-8 text-sm">You do not have permission to access the administrative portal.</p>
        <button onClick={() => window.location.href = "/"} className="w-full px-5 py-3 bg-slate-900 text-white font-medium rounded-xl shadow-lg hover:bg-slate-800 transition-all transform hover:-translate-y-0.5">Return to Home</button>
      </GlassCard>
    </div>
  );

  return (
    <>
      <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
        <div className="absolute top-[-10%] left-[20%] w-[40%] h-[40%] rounded-full bg-blue-300/20 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-indigo-300/20 blur-[120px]" />
      </div>

      <div className="min-h-screen flex flex-col font-sans text-slate-800">
        <header className="bg-white/80 backdrop-blur-xl border-b border-slate-200/60 sticky top-0 z-40">
          <div className="px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center">
                <button onClick={() => setIsMobileMenuOpen(true)} className="mobile-menu-button md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 mr-2 transition-colors">
                  <Menu size={24} />
                </button>
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-indigo-600 rounded-lg shadow-sm">
                    <LayoutDashboard className="h-5 w-5 text-white" />
                  </div>
                  <span className="text-lg font-bold text-slate-900 hidden sm:block tracking-tight">Admin Portal</span>
                </div>
              </div>
              <div className="flex items-center space-x-3 sm:space-x-4">
                <div className="hidden md:flex items-center text-xs font-medium text-slate-500 bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200">
                  <User size={14} className="mr-1.5 text-slate-400" />{userEmail}
                </div>
                <button onClick={handleLogout} className="flex items-center text-xs font-bold text-slate-600 hover:text-red-600 p-2 rounded-lg hover:bg-red-50 transition-all group" title="Logout">
                  <LogOut size={18} className="group-hover:text-red-500 transition-colors" />
                  <span className="ml-1.5 hidden md:inline">Logout</span>
                </button>
              </div>
            </div>
          </div>
        </header>

        <div className="flex flex-1 max-w-[1920px] mx-auto w-full">
          <aside className="hidden md:block w-72 flex-shrink-0 p-6">
            <div className="sticky top-24 bg-white/70 backdrop-blur-xl rounded-3xl shadow-sm border border-white/60 p-4 space-y-8 h-[calc(100vh-120px)] flex flex-col">
              <nav className="flex-1">
                <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4 px-3">Main Menu</h3>
                <div className="space-y-1">
                  {tabs.map((tab) => (
                    <button key={tab.id} onClick={() => setActiveTab(tab.id as TabId)} className={`w-full text-left p-3 rounded-xl flex items-center gap-3 transition-all duration-200 text-sm font-medium ${activeTab === tab.id ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' : 'text-slate-600 hover:bg-white hover:text-indigo-600 hover:shadow-sm'}`}>
                      <span className={`${activeTab === tab.id ? 'text-indigo-200' : 'text-slate-400 group-hover:text-indigo-500'}`}>{tab.icon}</span>
                      <span>{tab.label}</span>
                      {tab.notification && tab.notification > 0 && <span className="ml-auto bg-rose-500 text-white text-[10px] font-bold rounded-full h-5 w-5 flex items-center justify-center shadow-sm">{tab.notification}</span>}
                    </button>
                  ))}
                </div>
              </nav>
              <div className="mt-auto pt-6 border-t border-slate-200/60">
                <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4 px-3">Quick Stats</h3>
                <div className="space-y-3 px-3">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500 font-medium">Total Messages</span>
                    <span className="font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded-md">{contacts.length}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500 font-medium">Unread</span>
                    <span className="font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md">{unreadCount}</span>
                  </div>
                </div>
              </div>
            </div>
          </aside>

          <div className="flex-1 p-4 md:p-6 min-w-0 overflow-x-hidden">
            <div className="md:hidden mb-6">
              <div className="relative" ref={dropdownRef}>
                <button onClick={() => setIsDropdownOpen(!isDropdownOpen)} className="bg-white/80 backdrop-blur rounded-2xl shadow-sm p-4 flex items-center justify-between w-full text-left border border-white/60">
                  <div className="flex items-center gap-3"><span className="p-2 bg-indigo-50 rounded-lg text-indigo-600">{activeTabObject.icon}</span><span className="font-bold text-slate-800">{activeTabObject.label}</span></div>
                  <ChevronDown className={`text-slate-400 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} size={20} />
                </button>
                <AnimatePresence>
                  {isDropdownOpen && (
                    <motion.div initial={{ opacity: 0, y: -10, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.95 }} transition={{ duration: 0.15, ease: "easeOut" }} className="absolute top-full mt-2 w-full bg-white rounded-2xl shadow-xl border border-slate-100 p-2 z-30 origin-top">
                      {tabs.map((tab) => (
                        <button key={tab.id} onClick={() => { setActiveTab(tab.id as TabId); setIsDropdownOpen(false); }} className={`w-full text-left p-3 rounded-xl flex items-center gap-3 transition-colors text-sm font-medium ${activeTab === tab.id ? 'bg-indigo-50 text-indigo-700' : 'hover:bg-slate-50 text-slate-600'}`}>
                          <span className={`${activeTab === tab.id ? 'text-indigo-600' : 'text-slate-400'}`}>{tab.icon}</span>
                          <span>{tab.label}</span>
                          {tab.notification && tab.notification > 0 && (<span className="ml-auto bg-rose-500 text-white text-[10px] font-bold rounded-full h-5 w-5 flex items-center justify-center">{tab.notification}</span>)}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <AnimatePresence>
              {isMobileMenuOpen && (
                <>
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 md:hidden" onClick={() => setIsMobileMenuOpen(false)} />
                  <motion.div initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "spring", stiffness: 300, damping: 30 }} className="fixed inset-y-0 left-0 w-72 bg-white shadow-2xl z-[60] md:hidden flex flex-col" ref={mobileMenuRef}>
                    <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 bg-indigo-600 rounded-lg shadow-sm">
                          <LayoutDashboard className="h-5 w-5 text-white" />
                        </div>
                        <span className="text-lg font-bold text-slate-900">Admin</span>
                      </div>
                      <button onClick={() => setIsMobileMenuOpen(false)} className="p-2 rounded-lg hover:bg-white hover:shadow-sm text-slate-500 transition-all">
                        <X size={20} />
                      </button>
                    </div>
                    <div className="p-4 flex-1 overflow-y-auto">
                      <nav className="space-y-1">
                        {tabs.map((tab) => (
                          <button key={tab.id} onClick={() => { setActiveTab(tab.id as TabId); setIsMobileMenuOpen(false); }} className={`w-full text-left p-3 rounded-xl flex items-center gap-3 text-sm font-medium transition-all ${activeTab === tab.id ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200' : 'text-slate-600 hover:bg-slate-50'}`}>
                            <span className={`${activeTab === tab.id ? 'text-indigo-200' : 'text-slate-400'}`}>{tab.icon}</span>
                            <span>{tab.label}</span>
                            {tab.notification && tab.notification > 0 && (<span className="ml-auto bg-white text-rose-500 text-[10px] font-bold rounded-full h-5 w-5 flex items-center justify-center shadow-sm">{tab.notification}</span>)}
                          </button>
                        ))}
                      </nav>
                    </div>
                    <div className="p-4 border-t border-slate-100 bg-slate-50">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-400 shadow-sm">
                          <User size={20} />
                        </div>
                        <div className="overflow-hidden">
                          <p className="text-xs font-bold text-slate-900 truncate">Current User</p>
                          <p className="text-xs text-slate-500 truncate">{userEmail}</p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                </>
              )}
            </AnimatePresence>

            <main>
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  {activeTab === "repository" && repositoryContent}
                  {activeTab === "dashboard" && dashboardContent}
                  {activeTab === "submissions" && submissionsContent}
                  {activeTab === "blogs" && blogsContent}
                  {activeTab === "banners" && <BannerManager />} 
                  {activeTab === "metadata" && <MetadataManager />}
                  {activeTab === "ai-notes" && aiNotesContent}
                  {activeTab === "community" && <CommunityManager />}
                  {/* ✅ Render AI Usage Manager */}
                  {activeTab === "ai-usage" && <AIUsageManager />}
                  
                  {activeTab === "contacts" && (
                    <Contacts
                      contacts={contacts}
                      unreadCount={unreadCount}
                      markAsRead={markAsRead}
                      markAllAsRead={markAllAsRead}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </main>
          </div>
        </div>
      </div>
    </>
  );
};

export default AdminTabs;