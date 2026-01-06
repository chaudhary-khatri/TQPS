'use client';

import Link from "next/link";
import React, { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import { useRouter, usePathname } from "next/navigation";
import { 
  Info, Phone, LogIn, Home, BookOpen, 
  HelpCircle, User, FileText, Menu, X,
  Rss, Code, Users, 
  Settings, LogOut, ChevronDown, LayoutDashboard,
  Bot, Lock, Sparkles, Laptop 
} from "lucide-react";
import { auth } from "@/lib/firebaseConfig";
import { onAuthStateChanged, signOut, User as FirebaseUser } from "firebase/auth";
import { motion, AnimatePresence } from "framer-motion";

interface NavItem {
  href: string;
  icon: React.ReactNode;
  text: string;
  type?: "profile";
  exact?: boolean;
}

const Navbar: React.FC = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  
  const router = useRouter();
  const pathname = usePathname();
  const profileRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const webAppName = "The Question Papers";
  const shortName = "The Question Papers";

  // --- CONFIGURATION ---

  // Desktop Sidebar Items & Mobile Side Menu Items
  const navItems: NavItem[] = [
    { href: "/", icon: <Home size={18} />, text: "Home", exact: true },
    { href: "/about", icon: <Info size={18} />, text: "About" },
    { href: "/contact", icon: <Phone size={18} />, text: "Contact" },
    { href: "/blogs", icon: <Rss size={18} />, text: "Blog" },
    { href: "/faq", icon: <HelpCircle size={18} />, text: "FAQ" },
  ];

  // Updated Quick Access Items (Added Exam Rescue & AI Notes)
  const quickAccessItems: NavItem[] = [
    { href: "/last-minute-prep", icon: <Sparkles size={18} className="text-rose-400" />, text: "Exam Rescue" },
    { href: "/ai-notes", icon: <Bot size={18} className="text-purple-400" />, text: "AI Notes" },
    { href: "/question-papers", icon: <FileText size={18} />, text: "Papers" },
    { href: "/mock-test", icon: <Laptop size={18} className="text-amber-400" />, text: "AI Mock Test" },
    { href: "/notes", icon: <BookOpen size={18} />, text: "Std Notes" },
    { href: "/forum", icon: <Users size={18} />, text: "Community" },
  ];

  // Mobile Bottom Nav Items (The "Slice" bar)
  // Prioritized most important actions for mobile users
  const mobileNavItems = [
    { 
      label: "Home", 
      href: "/", 
      icon: Home,
      requiresAuth: false 
    },
    { 
      label: "Rescue", 
      href: "/last-minute-prep", 
      icon: Sparkles,
      requiresAuth: true 
    },
    { 
      label: "Notes", 
      href: "/ai-notes", 
      icon: Bot,
      requiresAuth: true 
    },
    { 
      label: "Papers", 
      href: "/question-papers", 
      icon: FileText,
      requiresAuth: true 
    },
    { 
      label: "Profile", 
      href: "/dashboard", 
      icon: User,
      requiresAuth: true 
    },
  ];

  // --- LOGIC ---

  const toggleMenu = useCallback(() => setMenuOpen((prev) => !prev), []);
  const toggleProfileDropdown = useCallback(() => setProfileDropdownOpen((prev) => !prev), []);

  const handleMobileNavClick = (item: typeof mobileNavItems[0]) => {
    if (item.requiresAuth && !currentUser) {
      router.push("/auth");
      return;
    }
    router.push(item.href);
  };

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Click outside handlers
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileDropdownOpen(false);
      }
      if (menuRef.current && menuOpen && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

  // Auth state handler
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });
    return () => unsubscribe();
  }, []);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      router.push("/auth");
      setProfileDropdownOpen(false);
      setMenuOpen(false);
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  const isActive = useCallback((href: string, exact: boolean = false) => {
    if (exact) return pathname === href;
    return pathname.startsWith(href);
  }, [pathname]);

  const ProfileImage: React.FC<{ photoURL: string }> = ({ photoURL }) => (
    <div className="h-8 w-8 rounded-full overflow-hidden border-2 border-white/30 shadow-md flex-shrink-0">
      <Image
        src={photoURL}
        alt="Profile"
        width={32}
        height={32}
        className="object-cover h-full w-full"
        priority
      />
    </div>
  );

  return (
    <>
      {/* Spacer for Fixed Header on Mobile */}
      <div className="h-[72px] md:hidden" /> 

      {/* --- MOBILE TOP NAVIGATION --- */}
      <nav
        className={`md:hidden fixed top-0 left-0 right-0 z-40 transition-all duration-300 h-[72px] flex items-center justify-between px-4 text-white
          ${isScrolled 
            ? "bg-gradient-to-r from-blue-700/95 to-blue-800/95 backdrop-blur-md shadow-lg border-b border-white/10" 
            : "bg-gradient-to-r from-blue-900 to-blue-800"
          }`}
      >
        {/* Left: Logo */}
        <Link 
          href="/" 
          className="flex items-center gap-3 flex-1 min-w-0"
          onClick={() => setMenuOpen(false)}
        >
          <div className="relative w-8 h-8 rounded-lg overflow-hidden shadow-md flex items-center justify-center">
              <Image
                src="/Thequestionpaperslogo2.svg"
                alt={`${webAppName} Logo`}
                fill
                className="object-cover"
                priority
              />
          </div>
          <span className="text-lg font-bold text-blue-300 truncate tracking-tight">{shortName}</span>
        </Link>

        {/* Right: Profile & Hamburger */}
        <div className="flex items-center gap-3">
          
          {/* Profile Trigger */}
          <div className="relative" ref={profileRef}>
            <button
              onClick={toggleProfileDropdown}
              className="focus:outline-none transition-transform active:scale-95 flex items-center"
              aria-label={currentUser ? "Profile menu" : "Login"}
            >
              {currentUser?.photoURL ? (
                <ProfileImage photoURL={currentUser.photoURL} />
              ) : (
                <div className="h-8 w-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white border border-white/20 transition-colors">
                  <User size={16} />
                </div>
              )}
            </button>
            
            {/* Profile Dropdown */}
            <AnimatePresence>
              {profileDropdownOpen && (
                <motion.div 
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  transition={{ duration: 0.1 }}
                  className="absolute right-0 mt-3 w-64 bg-blue-800 rounded-xl shadow-2xl border border-white/10 z-50 overflow-hidden origin-top-right text-white"
                >
                  {currentUser ? (
                    <>
                      <div className="px-4 py-3 border-b border-white/10 bg-black/10">
                        <p className="font-bold text-sm text-white truncate">{currentUser.displayName || "User"}</p>
                        <p className="text-xs text-blue-200 truncate">{currentUser.email}</p>
                      </div>
                      <div className="p-1.5 space-y-1">
                        <Link href="/dashboard" className="flex items-center gap-2 px-3 py-2 text-sm text-blue-100 hover:bg-white/10 hover:text-white rounded-lg transition-colors" onClick={() => setProfileDropdownOpen(false)}>
                          <LayoutDashboard size={16} /> <span>Dashboard</span>
                        </Link>
                        <Link href="/profile/manage" className="flex items-center gap-2 px-3 py-2 text-sm text-blue-100 hover:bg-white/10 hover:text-white rounded-lg transition-colors" onClick={() => setProfileDropdownOpen(false)}>
                          <Settings size={16} /> <span>Settings</span>
                        </Link>
                        <button onClick={handleLogout} className="flex w-full items-center gap-2 px-3 py-2 text-sm text-rose-300 hover:bg-rose-500/10 hover:text-rose-200 rounded-lg transition-colors text-left">
                          <LogOut size={16} /> <span>Logout</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="p-1.5">
                      <Link href="/auth" className="flex items-center gap-2 px-3 py-2 text-sm text-blue-100 hover:bg-white/10 hover:text-white rounded-lg transition-colors" onClick={() => setProfileDropdownOpen(false)}>
                        <LogIn size={16} /> <span>Login / Sign Up</span>
                      </Link>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Hamburger Menu Trigger */}
          <button
            onClick={toggleMenu}
            className="p-2 text-blue-100 hover:bg-white/10 rounded-lg transition-colors focus:outline-none"
            aria-label="Toggle menu"
          >
            {menuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </nav>

      {/* --- MOBILE SIDE MENU OVERLAY --- */}
      <AnimatePresence>
        {menuOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] md:hidden"
              onClick={() => setMenuOpen(false)}
            />
            {/* Drawer */}
            <motion.div
              ref={menuRef}
              initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="fixed inset-y-0 right-0 w-[85%] max-w-sm bg-gradient-to-b from-blue-800 to-blue-900 text-white shadow-2xl z-[70] md:hidden flex flex-col"
            >
              {/* Menu Header */}
              <div className="p-5 border-b border-white/10 flex items-center justify-between bg-black/10">
                <span className="font-bold text-lg tracking-tight">Menu</span>
                <button onClick={() => setMenuOpen(false)} className="p-2 hover:bg-white/10 rounded-full text-blue-200 hover:text-white transition-colors">
                  <X size={22} />
                </button>
              </div>

              {/* Menu Items */}
              <div className="flex-1 overflow-y-auto p-4 space-y-8">
                <div>
                  <h3 className="text-xs font-bold text-blue-300/80 uppercase tracking-widest mb-3 px-2">Navigation</h3>
                  <div className="space-y-1">
                    {navItems.map((item, index) => (
                      <Link
                        key={index}
                        href={item.href}
                        onClick={() => setMenuOpen(false)}
                        className={`flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium transition-all
                          ${isActive(item.href, item.exact) 
                            ? "bg-white/15 text-white shadow-inner" 
                            : "text-blue-100 hover:bg-white/5 hover:text-white"
                          }`}
                      >
                        <span className={isActive(item.href, item.exact) ? "text-white" : "text-blue-300"}>{item.icon}</span>
                        {item.text}
                      </Link>
                    ))}
                  </div>
                </div>

                {/* Quick Access in Side Menu */}
                <div>
                  <h3 className="text-xs font-bold text-blue-300/80 uppercase tracking-widest mb-3 px-2">AI Tools & Resources</h3>
                  <div className="grid grid-cols-2 gap-3">
                    {quickAccessItems.map((item, index) => (
                      <Link
                        key={index}
                        href={item.href}
                        onClick={() => setMenuOpen(false)}
                        className="flex flex-col items-center justify-center p-3 rounded-xl border border-white/5 bg-blue-800/50 text-blue-100 hover:bg-blue-700 hover:border-white/20 transition-all text-center"
                      >
                        <div className="mb-2 p-2 rounded-full bg-white/5 text-blue-300">
                           {item.icon}
                        </div>
                        <span className="text-xs font-semibold">{item.text}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>

              {/* Menu Footer */}
              <div className="p-4 border-t border-white/10 bg-black/10 text-center">
                <p className="text-xs text-blue-300">© {new Date().getFullYear()} {webAppName}</p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* --- MOBILE BOTTOM NAVIGATION (Slice Style) --- */}
      <div className="fixed bottom-4 left-4 right-4 z-50 md:hidden">
        <nav className="bg-blue-900/90 backdrop-blur-lg border border-white/10 rounded-2xl shadow-2xl shadow-blue-900/40">
          <div className="flex justify-between items-center px-2 py-3">
            {mobileNavItems.map((item) => {
              const isActiveItem = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              const Icon = item.icon;
              
              return (
                <button
                  key={item.label}
                  onClick={() => handleMobileNavClick(item)}
                  className="relative flex flex-col items-center justify-center w-full group transition-all duration-300"
                >
                  {isActiveItem && (
                    <span className="absolute -top-3 w-8 h-1 bg-blue-400 rounded-b-lg shadow-[0_0_10px_rgba(96,165,250,0.6)] animate-in fade-in duration-300" />
                  )}

                  <div 
                    className={`
                      p-2 rounded-xl transition-all duration-300 ease-out
                      ${isActiveItem 
                        ? "bg-white/15 text-blue-100 translate-y-[-2px]" 
                        : "text-blue-300/70 hover:text-white hover:bg-white/5"
                      }
                    `}
                  >
                    <Icon size={20} strokeWidth={isActiveItem ? 2.5 : 2} />
                  </div>

                  <span 
                    className={`
                      text-[10px] font-medium mt-1 transition-colors duration-300
                      ${isActiveItem ? "text-white" : "text-blue-300/60"}
                    `}
                  >
                    {item.label}
                  </span>

                  {item.requiresAuth && !currentUser && !isActiveItem && (
                    <Lock size={8} className="absolute top-2 right-3 text-blue-400/50 opacity-0 group-hover:opacity-100 transition-opacity" />
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* --- DESKTOP SIDEBAR --- */}
      <nav className="hidden md:flex fixed top-0 left-0 h-full w-72 bg-gradient-to-b from-blue-700 to-blue-800 text-white border-r border-blue-900/30 flex-col z-40 shadow-2xl">
        
        {/* Sidebar Header */}
        <div className="h-[80px] flex items-center px-6 border-b border-white/10 bg-black/5">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="relative w-10 h-10 rounded-xl overflow-hidden shadow-lg group-hover:scale-105 transition-transform duration-300">
              <Image src="/Thequestionpaperslogo2.svg" alt="Logo" fill className="object-cover" />
            </div>
            <span className="font-bold text-lg tracking-tight group-hover:text-blue-100 transition-colors text-blue-200">
              {webAppName}
            </span>
          </Link>
        </div>

        {/* Sidebar Content */}
        <div className="flex-1 overflow-y-auto px-4 py-6 space-y-8 custom-scrollbar">
          
          {/* Main Navigation Group */}
          <div>
            <h3 className="text-[11px] font-extrabold text-blue-300/70 uppercase tracking-widest mb-3 px-3">Main Menu</h3>
            <div className="space-y-1">
              {navItems.map((item, index) => (
                <Link
                  key={index}
                  href={item.href}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group
                    ${isActive(item.href, item.exact) 
                      ? "bg-white/15 text-white shadow-inner backdrop-blur-sm" 
                      : "text-blue-100 hover:bg-white/5 hover:text-white"
                    }`}
                >
                  <span className={`transition-colors ${isActive(item.href, item.exact) ? "text-white" : "text-blue-300 group-hover:text-white"}`}>
                    {item.icon}
                  </span>
                  {item.text}
                </Link>
              ))}
            </div>
          </div>

          {/* Quick Access Group */}
          <div>
            <h3 className="text-[11px] font-extrabold text-blue-300/70 uppercase tracking-widest mb-3 px-3">AI Tools & Resources</h3>
            <div className="grid grid-cols-2 gap-3">
              {quickAccessItems.map((item, index) => (
                <Link
                  key={index}
                  href={item.href}
                  className={`flex flex-col items-center justify-center p-3 rounded-xl border transition-all duration-200 group
                    ${isActive(item.href) 
                      ? "bg-blue-600 border-blue-400 shadow-md" 
                      : "bg-white/5 border-white/5 hover:bg-white/10 hover:border-white/20 hover:-translate-y-0.5"
                    }`}
                >
                  <div className={`mb-2 p-2 rounded-lg transition-colors ${isActive(item.href) ? "bg-white/20" : "bg-black/20 group-hover:bg-black/30"}`}>
                    <span className={isActive(item.href) ? "text-white" : "text-blue-200 group-hover:text-white"}>
                      {item.icon}
                    </span>
                  </div>
                  <span className={`text-xs font-bold ${isActive(item.href) ? "text-white" : "text-blue-100 group-hover:text-white"}`}>
                    {item.text}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Sidebar Footer / User Profile */}
        <div className="p-4 border-t border-white/10 bg-black/10">
          <div className="relative" ref={profileRef}>
            <button
              onClick={toggleProfileDropdown}
              className={`flex items-center gap-3 w-full p-2 rounded-xl transition-all duration-200 border 
                ${profileDropdownOpen 
                  ? "bg-white/10 border-white/20 shadow-md" 
                  : "bg-transparent border-transparent hover:bg-white/5 hover:border-white/10"
                }`}
            >
              {currentUser?.photoURL ? (
                <ProfileImage photoURL={currentUser.photoURL} />
              ) : (
                <div className="h-9 w-9 rounded-full bg-white/10 flex items-center justify-center text-blue-200 border border-white/10">
                  <User size={18} />
                </div>
              )}
              
              <div className="flex-1 min-w-0 text-left">
                <p className="text-sm font-bold text-white truncate">
                  {currentUser?.displayName || "Guest User"}
                </p>
                <p className="text-xs text-blue-200 truncate">
                  {currentUser ? "View Profile" : "Login to Access"}
                </p>
              </div>
              
              <ChevronDown size={16} className={`text-blue-300 transition-transform ${profileDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
              {profileDropdownOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className="absolute bottom-full left-0 right-0 mb-3 bg-blue-800 rounded-xl shadow-2xl border border-white/10 overflow-hidden z-50 p-1.5"
                >
                  {currentUser ? (
                    <>
                      <div className="px-3 py-2 mb-1 border-b border-white/5">
                          <p className="text-xs font-medium text-blue-300 uppercase tracking-wider">Account</p>
                      </div>
                      <Link href="/dashboard" className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-blue-100 hover:bg-white/10 hover:text-white rounded-lg transition-colors" onClick={() => setProfileDropdownOpen(false)}>
                        <LayoutDashboard size={16} /> Dashboard
                      </Link>
                      <Link href="/profile/manage" className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-blue-100 hover:bg-white/10 hover:text-white rounded-lg transition-colors" onClick={() => setProfileDropdownOpen(false)}>
                        <Settings size={16} /> Settings
                      </Link>
                      <div className="h-px bg-white/10 my-1" />
                      <button onClick={handleLogout} className="flex w-full items-center gap-2 px-3 py-2 text-sm font-medium text-rose-300 hover:bg-rose-500/10 hover:text-rose-100 rounded-lg transition-colors text-left">
                        <LogOut size={16} /> Logout
                      </button>
                    </>
                  ) : (
                    <Link href="/auth" className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-blue-100 hover:bg-white/10 hover:text-white rounded-lg transition-colors" onClick={() => setProfileDropdownOpen(false)}>
                      <LogIn size={16} /> Login / Register
                    </Link>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </nav>
    </>
  );
};

export default Navbar;