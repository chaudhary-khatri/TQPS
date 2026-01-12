'use client';

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, Variants } from "framer-motion";
import { 
  FileText, Laptop, LayoutDashboard, 
  Users, IndianRupee, ChevronRight, 
  ShieldCheck, ArrowRight, HelpCircle, Phone, 
  Info, Lock, FileSignature, Sparkles, Bot, Library, Rss,
  Zap, MoveRight, Star
} from "lucide-react";
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Pagination, EffectFade } from 'swiper/modules';

import 'swiper/css';
import 'swiper/css/pagination';
import 'swiper/css/effect-fade';

// --- CONFIGURATION ---

const CORE_SERVICES = [
  // Added 'recommended: true' to guide first-time users
  { id: "prep", title: "Exam Rescue", icon: <Sparkles className="w-6 h-6 md:w-7 md:h-7" />, color: "text-rose-600", bgHover: "group-hover:bg-rose-50/80", href: "/last-minute-prep", isNew: true, recommended: true },
  { id: "ai-notes", title: "AI Notes", icon: <Bot className="w-6 h-6 md:w-7 md:h-7" />, color: "text-purple-600", bgHover: "group-hover:bg-purple-50/80", href: "/ai-notes", isNew: true },
  { id: "notes", title: "Study Notes", icon: <Library className="w-6 h-6 md:w-7 md:h-7" />, color: "text-indigo-600", bgHover: "group-hover:bg-indigo-50/80", href: "/notes", isNew: false },
  { id: "tests", title: "AI Mock Test", icon: <Laptop className="w-6 h-6 md:w-7 md:h-7" />, color: "text-amber-600", bgHover: "group-hover:bg-amber-50/80", href: "/mock-test", isNew: false },
  { id: "papers", title: "PYQ Papers", icon: <FileText className="w-6 h-6 md:w-7 md:h-7" />, color: "text-blue-600", bgHover: "group-hover:bg-blue-50/80", href: "/question-papers", isNew: false },
  { id: "forum", title: "Forum", icon: <Users className="w-6 h-6 md:w-7 md:h-7" />, color: "text-teal-600", bgHover: "group-hover:bg-teal-50/80", href: "/forum", isNew: false },
];

const HELP_LINKS = [
  { title: "What's New", href: "/whats-new", icon: <Zap size={18} />, color: "text-rose-600", bg: "bg-rose-50" },
  { title: "About Us", href: "/about", icon: <Info size={18} />, color: "text-blue-600", bg: "bg-blue-50" },
  { title: "Contact", href: "/contact", icon: <Phone size={18} />, color: "text-emerald-600", bg: "bg-emerald-50" },
  { title: "FAQ", href: "/faq", icon: <HelpCircle size={18} />, color: "text-amber-600", bg: "bg-amber-50" },
  { title: "Privacy", href: "/legal/privacy-policy", icon: <Lock size={18} />, color: "text-purple-600", bg: "bg-purple-50" },
  { title: "Terms", href: "/legal/terms", icon: <FileSignature size={18} />, color: "text-slate-600", bg: "bg-slate-100" },
];

const FEATURE_CARDS = [
  {
    id: "prep",
    title: "Last Minute Prep",
    desc: "Exams tomorrow? Don't panic. Our AI analyzes patterns to generate a prioritized roadmap.",
    href: "/last-minute-prep",
    icon: <Sparkles className="w-8 h-8 md:w-10 md:h-10 text-white" />,
    gradient: "from-rose-500 to-orange-600",
    cta: "Generate Roadmap",
    colSpan: "md:col-span-2 lg:col-span-2",
    badge: "AI Powered"
  },
  {
    id: "ai-notes",
    title: "AI Smart Notes",
    desc: "Generate concise summaries instantly. Turn any topic into easy bullet points.",
    href: "/ai-notes",
    icon: <Bot className="w-8 h-8 md:w-10 md:h-10 text-white" />,
    gradient: "from-purple-600 to-indigo-600",
    cta: "Try Now",
    colSpan: "md:col-span-1",
  },
  {
    id: "mock-test",
    title: "AI Mock Tests",
    desc: "Adaptive tests that mimic real exam conditions with instant grading.",
    href: "/mock-test",
    icon: <Laptop className="w-8 h-8 md:w-10 md:h-10 text-white" />,
    gradient: "from-amber-500 to-orange-500",
    cta: "Start Test",
    colSpan: "md:col-span-1",
  },
  {
    id: "papers",
    title: "Papers Archive",
    desc: "The largest collection of verified past question papers.",
    href: "/question-papers",
    icon: <FileText className="w-8 h-8 md:w-10 md:h-10 text-white" />,
    gradient: "from-blue-500 to-cyan-500",
    cta: "Browse Papers",
    colSpan: "md:col-span-1",
  },
  {
    id: "blog",
    title: "Student Blog",
    desc: "Study tips, exam strategies, and career guidance tailored for you.",
    href: "/blogs",
    icon: <Rss className="w-8 h-8 md:w-10 md:h-10 text-white" />,
    gradient: "from-teal-500 to-emerald-500",
    cta: "Read Articles",
    colSpan: "md:col-span-1",
  },
  {
    id: "rewards",
    title: "Earn Rewards",
    desc: "Upload notes and papers. Earn money for every approved submission.",
    href: "/ResourceSubmissionPortal",
    icon: <IndianRupee className="w-8 h-8 md:w-10 md:h-10 text-white" />,
    gradient: "from-emerald-600 to-teal-800",
    cta: "Start Earning",
    colSpan: "md:col-span-1 md:col-span-2 lg:col-span-1",
  }
];

// --- ANIMATION VARIANTS ---
const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.2 }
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

// --- ENHANCED SERVICE WIDGET (With Recommendation Glow) ---
const ServiceWidget = ({ item }: { item: any }) => (
  <Link href={item.href} className="relative group block h-full w-full">
    <div className="flex flex-col items-center justify-center h-full">
      <div className={`
        relative w-[72px] h-[72px] md:w-20 md:h-20 
        rounded-[26px]
        flex items-center justify-center 
        
        bg-gradient-to-br from-white/70 via-white/40 to-white/30
        backdrop-blur-xl saturate-200
        
        border 
        ${item.recommended ? 'border-rose-200 ring-2 ring-rose-100 ring-offset-2 ring-offset-white/50' : 'border-white/60'}
        
        shadow-[inset_0_1px_0_0_rgba(255,255,255,0.6),0_8px_20px_-4px_rgba(0,0,0,0.1)]
        
        transition-all duration-300 ease-out
        group-hover:scale-105 group-hover:-translate-y-1
        group-active:scale-95 group-active:brightness-95
        
        ${item.bgHover}
      `}>
         {/* Icon */}
         <div className={`
           relative z-10 transition-transform duration-300 
           group-hover:scale-110 group-hover:-rotate-3
           ${item.color}
         `}>
           {item.icon}
         </div>

         {/* Badges */}
         {item.isNew && !item.recommended && (
           <span className="absolute -top-1 -right-1 flex h-4 w-4">
             <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
             <span className="relative inline-flex rounded-full h-4 w-4 bg-rose-500 border-2 border-white shadow-sm"></span>
           </span>
         )}

         {/* Recommendation Badge (Star) */}
         {item.recommended && (
            <div className="absolute -top-2 -right-2 bg-gradient-to-r from-rose-500 to-orange-500 text-white p-1 rounded-full border-2 border-white shadow-md z-20 animate-bounce">
                <Star size={10} fill="currentColor" />
            </div>
         )}
      </div>
      
      <span className={`
        mt-3 text-[11px] md:text-[13px] font-semibold text-center tracking-wide transition-colors
        ${item.recommended ? 'text-rose-600 font-bold' : 'text-slate-600 group-hover:text-slate-900'}
      `}>
        {item.title}
      </span>
    </div>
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
              AI-generated notes, mock tests, and smart roadmaps to help you ace every exam.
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
      className="
        bg-white/60 backdrop-blur-3xl saturate-150 
        border border-white/50 
        shadow-[0_20px_40px_-10px_rgba(0,0,0,0.08)] 
        rounded-[32px] overflow-hidden
      "
    >
      {/* Header */}
      <div className="px-6 py-5 md:px-10 md:py-6 flex items-center justify-between">
         <h2 className="text-lg md:text-xl font-bold text-slate-800 flex items-center gap-3 tracking-tight">
           <LayoutDashboard className="w-5 h-5 text-indigo-500" />
           Quick Actions
         </h2>
      </div>

      {/* Separator */}
      <div className="w-full h-px bg-slate-200/60" />

      {/* Grid Area */}
      <div className="p-6 md:p-10">
        <div className="grid grid-cols-3 md:grid-cols-6 relative gap-y-6 md:gap-y-0">
          
          {/* Vertical Dividers */}
          <div className="hidden md:block absolute inset-y-0 left-[16.66%] w-px bg-slate-100" />
          <div className="hidden md:block absolute inset-y-0 left-[33.33%] w-px bg-slate-100" />
          <div className="hidden md:block absolute inset-y-0 left-[50%] w-px bg-slate-100" />
          <div className="hidden md:block absolute inset-y-0 left-[66.66%] w-px bg-slate-100" />
          <div className="hidden md:block absolute inset-y-0 left-[83.33%] w-px bg-slate-100" />

          {CORE_SERVICES.map((service, index) => (
             <div key={service.id} className="relative p-1 md:p-4 flex justify-center">
                <ServiceWidget item={service} />
             </div>
          ))}
        </div>
      </div>
    </motion.div>
  </section>
);

const DetailedFeaturesSection = () => (
  <section className="py-8 md:py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
     <div className="text-center mb-10 md:mb-16">
       <span className="text-indigo-600 font-bold text-xs md:text-sm uppercase tracking-widest mb-2 block"> AI Powered</span>
       <h2 className="text-2xl md:text-5xl font-bold text-slate-900 mb-4 tracking-tight">Explore Powerful Tools</h2>
     </div>

     {/* Mobile Scroll Hint */}
     <div className="md:hidden flex items-center justify-end px-2 mb-3 text-indigo-500 text-xs font-semibold animate-pulse">
       <span>Swipe to explore</span>
       <MoveRight className="w-3 h-3 ml-1" />
     </div>

     {/* Added padding-right to container to show peeking card */}
     <motion.div 
       variants={containerVariants}
       initial="hidden"
       whileInView="visible"
       viewport={{ once: true, margin: "-100px" }}
       className="flex overflow-x-auto gap-4 pb-8 -mx-4 px-4 snap-x snap-mandatory md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-8 md:overflow-visible md:pb-0 md:mx-0 md:px-0 scrollbar-hide pr-12 md:pr-0"
     >
       {FEATURE_CARDS.map((feature) => (
         <motion.div 
           key={feature.id}
           variants={itemVariants} 
           className={`min-w-[85vw] md:min-w-0 snap-center group relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br ${feature.gradient} text-white shadow-xl hover:shadow-2xl transition-all duration-300 ${feature.colSpan}`}
         >
            <div className="absolute inset-0 bg-white/10 opacity-10" />
            <div className="absolute -right-20 -bottom-20 w-64 h-64 bg-white/10 rounded-full blur-3xl group-hover:scale-110 transition-transform duration-700" />
            
            <Link href={feature.href} className="relative z-10 flex flex-col md:flex-row items-start md:items-center h-full p-8 md:p-10 gap-6">
              <div className="flex-1">
                 {feature.badge && (
                    <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-xs font-bold mb-4 border border-white/10">
                       <Sparkles size={12} /> {feature.badge}
                    </div>
                 )}
                 
                 {!feature.badge && (
                     <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center mb-6 border border-white/10 group-hover:scale-110 transition-transform duration-300">
                        {feature.icon}
                     </div>
                 )}

                 <h3 className="text-2xl font-bold mb-3">{feature.title}</h3>
                 <p className="text-white/90 text-sm md:text-base mb-6 leading-relaxed max-w-lg">
                   {feature.desc}
                 </p>
                 
                 <span className="inline-flex items-center px-5 py-2.5 bg-white/10 hover:bg-white text-white hover:text-slate-900 border border-white/20 font-bold rounded-xl transition-all duration-300 text-sm">
                   {feature.cta} <ArrowRight className="ml-2 w-4 h-4" />
                 </span>
              </div>
              
              {feature.colSpan.includes('lg:col-span-2') && (
                 <div className="w-full md:w-1/3 flex justify-center mt-4 md:mt-0 hidden md:flex">
                    <div className="w-24 h-24 md:w-40 md:h-40 bg-white/10 backdrop-blur-xl rounded-3xl border border-white/20 flex items-center justify-center shadow-2xl transform rotate-6 group-hover:rotate-12 transition-transform duration-500">
                       {feature.icon}
                    </div>
                 </div>
              )}
            </Link>
         </motion.div>
       ))}
     </motion.div>
  </section>
);

const HelpSection = () => (
  <section className="border-t border-slate-200 py-16 bg-white/50 backdrop-blur-sm">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h3 className="text-xl font-bold text-slate-900 mb-8 text-center">Help & Resources</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
           {HELP_LINKS.map((link) => (
              <Link 
                key={link.title} 
                href={link.href}
                className="flex flex-col items-center justify-center p-6 rounded-2xl bg-white border border-slate-100 shadow-sm hover:shadow-md hover:border-indigo-100 transition-all group hover:-translate-y-1"
              >
                 <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-3 ${link.bg} ${link.color} group-hover:scale-110 transition-transform`}>
                    {link.icon}
                 </div>
                 <span className="text-xs font-bold text-slate-600 group-hover:text-slate-900 text-center">{link.title}</span>
              </Link>
           ))}
        </div>
    </div>
  </section>
);

interface LandingPageProps {
  isLoggedIn?: boolean;
  stats?: {
    students: number;
    papers: number;
    notes: number;
  };
}

export default function HomePage({ isLoggedIn = false, stats }: LandingPageProps) {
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