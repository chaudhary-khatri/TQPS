'use client';

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, Variants } from "framer-motion"; // Added Variants type import
import { 
  FileText, BookOpen, Laptop, LayoutDashboard, 
  Users, IndianRupee, ChevronRight, 
  ShieldCheck, ArrowRight, HelpCircle, Phone, 
  Info, Lock, FileSignature, Sparkles, Bot, Library, Rss 
} from "lucide-react";
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Pagination, EffectFade } from 'swiper/modules';

import 'swiper/css';
import 'swiper/css/pagination';
import 'swiper/css/effect-fade';

// --- CONFIGURATION ---

const CORE_SERVICES = [
  { id: "prep", title: "Exam Rescue", icon: <Sparkles className="w-5 h-5 md:w-6 md:h-6 text-rose-600" />, bg: "bg-rose-50", href: "/last-minute-prep", isNew: true },
  { id: "ai-notes", title: "AI Notes", icon: <Bot className="w-5 h-5 md:w-6 md:h-6 text-purple-600" />, bg: "bg-purple-50", href: "/ai-notes", isNew: true },
  { id: "notes", title: "Notes", icon: <Library className="w-5 h-5 md:w-6 md:h-6 text-indigo-600" />, bg: "bg-indigo-50", href: "/notes", isNew: false },
  { id: "tests", title: "AI Mock Test", icon: <Laptop className="w-5 h-5 md:w-6 md:h-6 text-amber-600" />, bg: "bg-amber-50", href: "/mock-test", isNew: false },
  { id: "papers", title: "Papers", icon: <FileText className="w-5 h-5 md:w-6 md:h-6 text-blue-600" />, bg: "bg-blue-50", href: "/question-papers", isNew: false },
  { id: "forum", title: "Community", icon: <Users className="w-5 h-5 md:w-6 md:h-6 text-teal-600" />, bg: "bg-teal-50", href: "/forum", isNew: false },
];

const HELP_LINKS = [
  { title: "About Us", href: "/about", icon: <Info size={18} />, color: "text-blue-600", bg: "bg-blue-50" },
  { title: "Contact", href: "/contact", icon: <Phone size={18} />, color: "text-emerald-600", bg: "bg-emerald-50" },
  { title: "FAQ", href: "/faq", icon: <HelpCircle size={18} />, color: "text-amber-600", bg: "bg-amber-50" },
  { title: "Privacy", href: "/privacy-policy", icon: <Lock size={18} />, color: "text-purple-600", bg: "bg-purple-50" },
  { title: "Terms", href: "/terms-and-conditions", icon: <FileSignature size={18} />, color: "text-slate-600", bg: "bg-slate-100" },
];

// --- ANIMATION VARIANTS ---
// FIXED: Explicitly typed as Variants to satisfy TypeScript strict mode
const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.2
    }
  }
};

const itemVariants: Variants = {
  hidden: { y: 20, opacity: 0 },
  visible: {
    y: 0,
    opacity: 1,
    transition: { type: "spring", stiffness: 100 }
  }
};

// --- SUB-COMPONENTS ---

const HeroCarousel = () => {
  const [banners, setBanners] = useState<{id: string, alt: string, imageUrl: string}[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBanners = async () => {
      try {
        const res = await fetch('/api/banners');
        if (res.ok) {
            setBanners(await res.json());
        } else {
            setBanners([
                { id: '1', alt: 'Ace Your Exams', imageUrl: 'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&q=80&w=1000' },
                { id: '2', alt: 'Study Smarter', imageUrl: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&q=80&w=1000' }
            ]);
        }
      } catch (e) { console.error(e); } finally { setLoading(false); }
    };
    fetchBanners();
  }, []);

  if (loading) return <div className="w-full h-full bg-slate-800/50 animate-pulse rounded-2xl" />;

  return (
    <Swiper
      modules={[Autoplay, Pagination, EffectFade]}
      className="w-full h-full rounded-3xl shadow-2xl border border-white/10"
      spaceBetween={0} slidesPerView={1} loop={true} effect="fade"
      autoplay={{ delay: 4000, disableOnInteraction: false }}
      pagination={{ clickable: true }}
    >
      {banners.map((banner) => (
        <SwiperSlide key={banner.id}>
          <div className="relative w-full h-full">
            <Image src={banner.imageUrl} alt={banner.alt} fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" priority />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
            <div className="absolute bottom-8 left-8 right-8">
                <p className="text-white font-bold text-lg md:text-xl line-clamp-2 leading-snug">{banner.alt}</p>
            </div>
          </div>
        </SwiperSlide>
      ))}
    </Swiper>
  );
};

const ServiceWidget = ({ item }: { item: typeof CORE_SERVICES[0] }) => (
  <Link 
    href={item.href}
    className="group flex flex-col items-center justify-center p-3 md:p-5 rounded-2xl transition-all duration-300 hover:bg-white hover:shadow-[0_8px_30px_rgb(0,0,0,0.06)] hover:-translate-y-1 relative border border-transparent hover:border-white/60"
  >
    <div className={`w-12 h-12 md:w-16 md:h-16 rounded-2xl flex items-center justify-center mb-2 md:mb-3 transition-transform duration-300 group-hover:scale-110 shadow-sm ${item.bg}`}>
      {item.icon}
    </div>
    <span className="text-[10px] md:text-sm font-bold text-slate-600 text-center leading-tight group-hover:text-slate-900 transition-colors">
      {item.title}
    </span>
    
    {item.isNew && (
      <span className="absolute -top-1 -right-1 md:top-1 md:right-1 px-1.5 py-0.5 bg-rose-500 text-white text-[8px] md:text-[10px] font-bold rounded-full uppercase tracking-wider shadow-sm animate-pulse border border-white">
        New
      </span>
    )}
  </Link>
);

const StatItem = ({ value, label }: { value: string, label: string }) => (
  <div className="text-center px-2 md:px-4 py-2">
    <p className="text-xl md:text-3xl font-extrabold text-white tracking-tight">{value}</p>
    <p className="text-[10px] md:text-xs text-blue-200 uppercase tracking-wide font-medium mt-1">{label}</p>
  </div>
);

// --- SECTIONS ---

const HeroSection = ({ isLoggedIn, stats }: { isLoggedIn: boolean, stats: any }) => (
  <section className="relative bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-950 pb-24 md:pb-32 pt-20 md:pt-32 overflow-hidden rounded-b-[2.5rem] md:rounded-b-[4rem] shadow-2xl z-10">
    {/* Ambient Background Effects */}
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
       <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-blue-500/20 rounded-full blur-[120px] mix-blend-screen animate-pulse" />
       <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-purple-500/20 rounded-full blur-[120px] mix-blend-screen animate-pulse delay-1000" />
       <div className="absolute inset-0 bg-slate-200/5 opacity-[0.04]" />
    </div>

    <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="grid lg:grid-cols-12 gap-8 md:gap-16 items-center">
        <div className="lg:col-span-7 text-center lg:text-left space-y-6 md:space-y-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-800/40 border border-blue-500/30 text-blue-100 text-[10px] md:text-xs font-semibold mb-6 shadow-lg shadow-blue-900/20 backdrop-blur-md">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-sky-500"></span>
              </span>
              AI-Powered Learning Ecosystem
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-7xl font-extrabold text-white leading-tight mb-6 tracking-tight">
              Master Your <br className="hidden lg:block" />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-300 via-indigo-300 to-purple-300">Academic Journey</span>
            </h1>
            <p className="text-base md:text-xl text-slate-300 max-w-2xl mx-auto lg:mx-0 leading-relaxed px-2 md:px-0 font-light">
              Verified papers, premium notes, and intelligent AI tools designed to help you study smarter, not harder.
            </p>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.2 }} className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
            <Link href={isLoggedIn ? "/dashboard" : "/auth"} className="px-8 py-4 bg-white text-blue-900 font-bold rounded-2xl shadow-[0_0_40px_-10px_rgba(255,255,255,0.3)] hover:bg-blue-50 transition-all hover:-translate-y-1 active:scale-95 flex items-center justify-center gap-2">
              {isLoggedIn ? "Go to Dashboard" : "Get Started Free"} <ChevronRight size={20} />
            </Link>
            <div className="hidden sm:flex items-center gap-2 px-6 py-4 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md text-white/90 shadow-lg">
              <ShieldCheck size={20} className="text-emerald-400" /> <span className="text-sm font-medium">Trusted by 10k+ Students</span>
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.4 }} className="pt-8 border-t border-white/10 flex justify-center lg:justify-start gap-8 md:gap-16">
             <StatItem value={stats.students} label="Active Students" />
             <div className="w-px h-12 bg-gradient-to-b from-transparent via-white/20 to-transparent" />
             <StatItem value={stats.papers} label="Papers" />
             <div className="w-px h-12 bg-gradient-to-b from-transparent via-white/20 to-transparent" />
             <StatItem value={stats.notes} label="Notes" />
          </motion.div>
        </div>

        <div className="lg:col-span-5 relative hidden lg:block">
           <motion.div initial={{ opacity: 0, scale: 0.8, rotate: 6 }} animate={{ opacity: 1, scale: 1, rotate: 6 }} transition={{ duration: 0.8 }} className="relative z-10 w-full aspect-[4/5] max-w-md mx-auto">
              <div className="absolute inset-0 bg-indigo-600 rounded-[2rem] transform translate-x-6 translate-y-6 opacity-30 blur-2xl" />
              <HeroCarousel />
           </motion.div>
        </div>
      </div>
    </div>
  </section>
);

const QuickActionsSection = () => (
  <section className="relative z-20 -mt-20 md:-mt-28 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto mb-12">
    <motion.div 
      initial={{ opacity: 0, y: 40 }} 
      animate={{ opacity: 1, y: 0 }} 
      transition={{ duration: 0.6, delay: 0.3 }} 
      className="bg-white/70 backdrop-blur-xl border border-white/60 shadow-[0_30px_60px_-15px_rgba(0,0,0,0.1)] rounded-[2.5rem] p-6 md:p-10"
    >
      <div className="flex items-center justify-between mb-8 px-2">
         <h2 className="text-xl md:text-2xl font-bold text-slate-800 flex items-center gap-3">
           <div className="p-2 bg-indigo-100 rounded-xl text-indigo-600"><LayoutDashboard size={24} /></div>
           Quick Actions
         </h2>
      </div>
      <div className="grid grid-cols-3 md:grid-cols-6 gap-4 md:gap-6">
         {CORE_SERVICES.map((service) => <ServiceWidget key={service.id} item={service} />)}
      </div>
    </motion.div>
  </section>
);

const DetailedFeaturesSection = () => (
  <section className="py-8 md:py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
     <div className="text-center mb-10 md:mb-16">
        <span className="text-indigo-600 font-bold text-xs md:text-sm uppercase tracking-widest mb-2 block">Powerful Tools</span>
        <h2 className="text-3xl md:text-5xl font-bold text-slate-900 mb-4 tracking-tight">Everything You Need to Excel</h2>
        <p className="text-slate-500 text-sm md:text-lg max-w-2xl mx-auto leading-relaxed">
          Explore our complete ecosystem designed to simplify your study routine.
        </p>
     </div>

     {/* MOBILE: Horizontal Scroll Snap Carousel | DESKTOP: Bento Grid */}
     <motion.div 
       variants={containerVariants}
       initial="hidden"
       whileInView="visible"
       viewport={{ once: true, margin: "-100px" }}
       className="flex overflow-x-auto pb-8 -mx-4 px-4 snap-x snap-mandatory md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-8 md:overflow-visible md:pb-0 md:mx-0 md:px-0 scrollbar-hide"
     >
        {/* 1. Exam Rescue (Featured) */}
        <motion.div variants={itemVariants} className="min-w-[85vw] md:min-w-0 snap-center md:col-span-2 lg:col-span-2 group relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-rose-500 to-orange-600 text-white shadow-xl hover:shadow-2xl transition-all duration-300">
           <div className="absolute inset-0 bg-white/10 opacity-10" />
           <div className="absolute -right-20 -bottom-20 w-80 h-80 bg-white/10 rounded-full blur-3xl group-hover:scale-110 transition-transform duration-700" />
           
           <Link href="/last-minute-prep" className="relative z-10 flex flex-col md:flex-row items-start md:items-center h-full p-8 md:p-10 gap-6">
              <div className="flex-1">
                 <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-xs font-bold mb-4 border border-white/10">
                    <Sparkles size={12} /> AI POWERED
                 </div>
                 <h3 className="text-2xl md:text-3xl font-bold mb-3">Last Minute Prep</h3>
                 <p className="text-rose-50 text-sm md:text-lg mb-6 leading-relaxed max-w-lg">
                    Exams tomorrow? Don't panic. Our AI analyzes past year patterns to generate a prioritized emergency study roadmap just for you.
                 </p>
                 <span className="inline-flex items-center px-6 py-3 bg-white text-rose-600 font-bold rounded-xl hover:bg-rose-50 transition-colors text-sm md:text-base">
                    Generate Roadmap <ArrowRight className="ml-2 w-4 h-4" />
                 </span>
              </div>
              <div className="w-full md:w-1/3 flex justify-center mt-4 md:mt-0">
                 <div className="w-24 h-24 md:w-40 md:h-40 bg-white/10 backdrop-blur-xl rounded-3xl border border-white/20 flex items-center justify-center shadow-2xl transform rotate-6 group-hover:rotate-12 transition-transform duration-500">
                    <Sparkles className="w-12 h-12 md:w-16 md:h-16 text-white" />
                 </div>
              </div>
           </Link>
        </motion.div>

        {/* 2. AI Notes */}
        <motion.div variants={itemVariants} className="min-w-[85vw] md:min-w-0 snap-center group relative overflow-hidden rounded-[2.5rem] bg-white border border-slate-100 shadow-lg hover:shadow-xl transition-all duration-300">
           <Link href="/ai-notes" className="flex flex-col h-full p-8">
              <div className="w-14 h-14 rounded-2xl bg-purple-50 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                 <Bot className="w-8 h-8 text-purple-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-800 mb-3 group-hover:text-purple-600 transition-colors">AI Smart Notes</h3>
              <p className="text-slate-500 text-sm leading-relaxed mb-6 flex-1">
                 Generate concise, curriculum-aligned summaries instantly. Turn any topic into easy-to-read bullet points.
              </p>
              <span className="flex items-center text-purple-600 font-bold text-sm group-hover:translate-x-2 transition-transform">
                 Try Now <ArrowRight className="ml-2 w-4 h-4" />
              </span>
           </Link>
        </motion.div>

        {/* 3. AI Mock Tests */}
        <motion.div variants={itemVariants} className="min-w-[85vw] md:min-w-0 snap-center group relative overflow-hidden rounded-[2.5rem] bg-white border border-slate-100 shadow-lg hover:shadow-xl transition-all duration-300">
           <Link href="/mock-test" className="flex flex-col h-full p-8">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                 <Laptop className="w-8 h-8 text-amber-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-800 mb-3 group-hover:text-amber-600 transition-colors">AI Mock Tests</h3>
              <p className="text-slate-500 text-sm leading-relaxed mb-6 flex-1">
                 Practice with adaptive tests that mimic real exam conditions. Get instant grading and performance analysis.
              </p>
              <span className="flex items-center text-amber-600 font-bold text-sm group-hover:translate-x-2 transition-transform">
                 Start Test <ArrowRight className="ml-2 w-4 h-4" />
              </span>
           </Link>
        </motion.div>

        {/* 4. Question Papers */}
        <motion.div variants={itemVariants} className="min-w-[85vw] md:min-w-0 snap-center group relative overflow-hidden rounded-[2.5rem] bg-white border border-slate-100 shadow-lg hover:shadow-xl transition-all duration-300">
           <Link href="/question-papers" className="flex flex-col h-full p-8">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                 <FileText className="w-8 h-8 text-blue-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-800 mb-3 group-hover:text-blue-600 transition-colors">Papers Archive</h3>
              <p className="text-slate-500 text-sm leading-relaxed mb-6 flex-1">
                 The largest collection of verified past question papers to help you understand exam patterns.
              </p>
              <span className="flex items-center text-blue-600 font-bold text-sm group-hover:translate-x-2 transition-transform">
                 Browse Papers <ArrowRight className="ml-2 w-4 h-4" />
              </span>
           </Link>
        </motion.div>

        {/* 5. Student Blog (Re-added) */}
        <motion.div variants={itemVariants} className="min-w-[85vw] md:min-w-0 snap-center group relative overflow-hidden rounded-[2.5rem] bg-white border border-slate-100 shadow-lg hover:shadow-xl transition-all duration-300">
           <Link href="/blogs" className="flex flex-col h-full p-8">
              <div className="w-14 h-14 rounded-2xl bg-teal-50 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                 <Rss className="w-8 h-8 text-teal-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-800 mb-3 group-hover:text-teal-600 transition-colors">Student Blog</h3>
              <p className="text-slate-500 text-sm leading-relaxed mb-6 flex-1">
                 Study tips, exam strategies, and career guidance tailored for students. Stay updated with the latest trends.
              </p>
              <span className="flex items-center text-teal-600 font-bold text-sm group-hover:translate-x-2 transition-transform">
                 Read Articles <ArrowRight className="ml-2 w-4 h-4" />
              </span>
           </Link>
        </motion.div>

        {/* 6. Earn Rewards */}
        <motion.div variants={itemVariants} className="min-w-[85vw] md:min-w-0 snap-center md:col-span-2 lg:col-span-1 group relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-emerald-600 to-teal-800 text-white shadow-xl hover:shadow-2xl transition-all duration-300">
           <div className="absolute -top-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-2xl" />
           <Link href="/ResourceSubmissionPortal" className="flex flex-col h-full p-8 relative z-10">
              <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center mb-6 border border-white/10">
                 <IndianRupee className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-bold mb-3">Earn Rewards</h3>
              <p className="text-emerald-100 text-sm leading-relaxed mb-6 flex-1">
                 Contribute to the community by uploading your notes and papers. Earn money for every approved submission.
              </p>
              <span className="flex items-center text-white font-bold text-sm group-hover:translate-x-2 transition-transform">
                 Start Earning <ArrowRight className="ml-2 w-4 h-4" />
              </span>
           </Link>
        </motion.div>

     </motion.div>
  </section>
);

const HelpSection = () => (
  <section className="border-t border-slate-200 py-16 bg-white/50 backdrop-blur-sm">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h3 className="text-xl font-bold text-slate-900 mb-8 text-center">Help & Resources</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
           {HELP_LINKS.map((link) => (
              <Link 
                key={link.title} 
                href={link.href}
                className="flex flex-col items-center justify-center p-6 rounded-2xl bg-white border border-slate-100 shadow-sm hover:shadow-md hover:border-indigo-100 transition-all group hover:-translate-y-1"
              >
                 <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-3 ${link.bg} ${link.color} group-hover:scale-110 transition-transform`}>
                    {link.icon}
                 </div>
                 <span className="text-xs font-bold text-slate-600 group-hover:text-slate-900">{link.title}</span>
              </Link>
           ))}
        </div>
    </div>
  </section>
);

// --- PROPS INTERFACE ---
interface LandingPageProps {
  isLoggedIn?: boolean;
  stats?: {
    students: number;
    papers: number;
    notes: number;
  };
}

// --- MAIN PAGE ---
// Updated to accept props to satisfy IntrinsicAttributes error in src/app/page.tsx
export default function HomePage({ isLoggedIn = false, stats }: LandingPageProps) {
  // Use passed stats or default if missing
  const displayStats = {
    students: "10k+",
    papers: stats?.papers ? `${stats.papers.toLocaleString()}+` : "Loading...",
    notes: stats?.notes ? `${stats.notes.toLocaleString()}+` : "Loading...",
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] font-sans selection:bg-indigo-500/30">
      <HeroSection isLoggedIn={isLoggedIn} stats={displayStats} />
      <QuickActionsSection />
      <DetailedFeaturesSection />
      <HelpSection />
    </div>
  );
}