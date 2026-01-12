"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { 
  ArrowLeft, Star, Zap, Layout, 
  GitCommit, Sparkles, 
  Globe, CheckCircle2, Home, Smartphone,
  BrainCircuit
} from "lucide-react";

// --- 1. CONFIGURATION ---

// Color mapping to ensure Tailwind classes purge correctly
const COLOR_THEMES: Record<string, { badge: string, border: string, iconBg: string, iconColor: string, gradient: string }> = {
  violet: {
    badge: "bg-violet-100 text-violet-700 border-violet-200",
    border: "border-violet-100",
    iconBg: "bg-violet-50",
    iconColor: "text-violet-600",
    gradient: "from-violet-500"
  },
  rose: {
    badge: "bg-rose-100 text-rose-700 border-rose-200",
    border: "border-rose-100",
    iconBg: "bg-rose-50",
    iconColor: "text-rose-600",
    gradient: "from-rose-500"
  },
  indigo: {
    badge: "bg-indigo-100 text-indigo-700 border-indigo-200",
    border: "border-indigo-100",
    iconBg: "bg-indigo-50",
    iconColor: "text-indigo-600",
    gradient: "from-indigo-500"
  },
  amber: {
    badge: "bg-amber-100 text-amber-800 border-amber-200",
    border: "border-amber-100",
    iconBg: "bg-amber-50",
    iconColor: "text-amber-600",
    gradient: "from-amber-500"
  },
  emerald: {
    badge: "bg-emerald-100 text-emerald-700 border-emerald-200",
    border: "border-emerald-100",
    iconBg: "bg-emerald-50",
    iconColor: "text-emerald-600",
    gradient: "from-emerald-500"
  }
};

const releases = [
  {
    version: "v1.0.5",
    date: "January 12, 2026",
    title: "AI Knowledge Hub 2.0",
    description: "A massive update to our learning tools. We've redesigned the Notes and Question Paper repositories with a focus on personalization and discovery.",
    icon: <BrainCircuit className="w-5 h-5" />, 
    theme: "violet", 
    features: [
      "New 'Picked for You' widgets based on your University & Course",
      "Redesigned 'Wizard Mode' for creating AI Mock Tests step-by-step",
      "Smart Duplicate Detection to save your AI credits",
      "Premium iOS-style Glassmorphism UI across all repositories",
      "Enhanced Search with live filtering and mobile optimization"
    ]
  },
  {
    version: "v1.0.4",
    date: "January 7, 2026",
    title: "Home Experience Redesign",
    description: "A major visual overhaul bringing iOS-style aesthetics and vibrant tools to your home screen.",
    icon: <Layout className="w-5 h-5" />, 
    theme: "rose", 
    features: [
      "New iOS-style Glassmorphism Quick Actions",
      "Vibrant Gradient Feature Cards for Powerful Tools",
      "Mobile-optimized horizontal scrolling & spacing",
      "Added 'What's New' shortcut to Help & Resources",
      "Enhanced tap & hover animations"
    ]
  },
  {
    version: "v1.0.3",
    date: "January 6, 2026",
    title: "Profile & Referral Overhaul",
    description: "A complete redesign of the user profile experience with a new glassmorphic UI and a rewarding referral system.",
    icon: <Sparkles className="w-5 h-5" />, 
    theme: "indigo",
    features: [
      "New iOS-style Glassmorphism UI for Profile",
      "Integrated 'Refer & Earn' system with credit tracking",
      "Simplified 'School vs University' selection",
      "Mobile-optimized tab navigation",
      "Smart 'Edit/Save' profile logic"
    ]
  },
  {
    version: "v1.0.2",
    date: "December 20, 2025",
    title: "AI Study Advisor & Dashboard",
    description: "Introducing our core AI engine that analyzes your study patterns and suggests personalized roadmaps.",
    icon: <Zap className="w-5 h-5" />,
    theme: "amber",
    features: [
      "AI-powered Study Roadmap Generator",
      "Real-time analytics dashboard",
      "Performance insight charts",
      "Mock Test history tracking"
    ]
  },
  {
    version: "v1.0.1",
    date: "November 15, 2025",
    title: "Resource Portal & Community",
    description: "The community hub is now live. Share notes, discuss topics, and access a vast repository of resources.",
    icon: <Globe className="w-5 h-5" />,
    theme: "emerald",
    features: [
      "Public Resource Submission Portal",
      "Community Forum for Q&A",
      "University-specific content filters",
      "Document preview and download"
    ]
  }
];

// --- COMPONENTS ---

const GlassCard = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`relative overflow-hidden bg-white/80 backdrop-blur-2xl border border-white/60 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-[2rem] ${className}`}>
    <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[url('https://grainy-gradients.vercel.app/noise.svg')]" />
    <div className="absolute inset-0 border border-white/50 rounded-[2rem] pointer-events-none" />
    <div className="relative z-10">{children}</div>
  </div>
);

export default function WhatsNewPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-[#F5F7FA] relative overflow-x-hidden selection:bg-indigo-500/30">
      {/* Background Ambience */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-blue-300/20 rounded-full blur-[120px] mix-blend-multiply" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-indigo-300/20 rounded-full blur-[120px] mix-blend-multiply" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.02]" />
      </div>

      <main className="container mx-auto px-4 pt-12 pb-20 md:pt-32 max-w-5xl">
        
        {/* Hero Header */}
        <div className="flex flex-col items-center text-center mb-20 space-y-6">
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/90 border border-indigo-100 shadow-sm text-indigo-600 text-xs font-bold uppercase tracking-wider backdrop-blur-sm"
          >
            <GitCommit className="w-4 h-4" /> Changelog
          </motion.div>
          
          <motion.h1 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-4xl md:text-6xl font-black text-slate-900 tracking-tight"
          >
            What's <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-violet-600">New</span>
          </motion.h1>
          
          <motion.p 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-slate-500 max-w-lg text-base md:text-lg font-medium leading-relaxed"
          >
            We're constantly improving. Here's a timeline of our latest features, fixes, and improvements.
          </motion.p>
        </div>

        {/* --- TIMELINE PATHWAY --- */}
        <div className="relative">
          
          {/* The Central Line (Pathway) */}
          <div className="absolute left-8 md:left-1/2 top-0 bottom-0 w-[2px] bg-gradient-to-b from-indigo-500 via-purple-400 to-slate-200 md:-translate-x-1/2 rounded-full opacity-30" />

          <div className="space-y-16 md:space-y-32">
            {releases.map((release, index) => (
              <TimelineItem key={index} data={release} index={index} />
            ))}
          </div>

          {/* End of Pathway Node */}
          <div className="relative mt-24 flex justify-center">
             <motion.div 
               initial={{ opacity: 0, scale: 0.8 }}
               whileInView={{ opacity: 1, scale: 1 }}
               viewport={{ once: true }}
               className="relative z-10 flex items-center gap-2 px-8 py-4 rounded-full bg-slate-900 text-white shadow-2xl border border-slate-700"
             >
                <Star className="w-4 h-4 text-amber-400 fill-amber-400 animate-pulse" />
                <span className="text-sm font-bold tracking-wide">More coming soon...</span>
             </motion.div>
             {/* Fade out connector */}
             <div className="absolute top-[-6rem] bottom-1/2 left-8 md:left-1/2 w-[2px] bg-gradient-to-b from-slate-200 to-transparent md:-translate-x-1/2 -z-10" />
          </div>

        </div>
      </main>
    </div>
  );
}

// --- SUB-COMPONENT: TIMELINE ITEM ---

function TimelineItem({ data, index }: { data: any, index: number }) {
  const isEven = index % 2 === 0;
  const theme = COLOR_THEMES[data.theme] || COLOR_THEMES.indigo;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-100px" }}
      transition={{ duration: 0.6, delay: 0.1 }}
      className={`relative flex flex-col md:flex-row items-start md:items-center gap-8 md:gap-0 ${isEven ? 'md:flex-row-reverse' : ''}`}
    >
      
      {/* 1. DATE & VERSION (Desktop: Side / Mobile: Top) */}
      <div className={`flex-1 md:w-1/2 ${isEven ? 'md:text-left md:pl-20' : 'md:text-right md:pr-20'} pl-20 md:pl-0`}>
        <div className="inline-flex flex-col md:items-end gap-2">
          <span className={`inline-block px-3 py-1 rounded-lg text-xs font-black uppercase tracking-widest border shadow-sm ${theme.badge}`}>
            {data.version}
          </span>
          <span className="text-sm font-bold text-slate-400">{data.date}</span>
        </div>
      </div>

      {/* 2. CHECKPOINT NODE (Center) */}
      <div className="absolute left-8 md:left-1/2 -translate-x-1/2 flex items-center justify-center z-10">
        <div className="relative flex items-center justify-center">
            {/* Ping animation for the latest release only */}
            {index === 0 && (
                <div className={`absolute w-full h-full rounded-full bg-${data.theme}-400 opacity-75 animate-ping scale-150`} />
            )}
            <div className={`w-12 h-12 md:w-14 md:h-14 rounded-2xl rotate-45 ${theme.iconBg} border-4 border-white shadow-xl flex items-center justify-center relative z-10 group transition-transform duration-300 hover:scale-110 hover:rotate-90`}>
                <div className={`-rotate-45 group-hover:-rotate-90 transition-transform duration-300 ${theme.iconColor}`}>
                    {data.icon}
                </div>
            </div>
        </div>
      </div>

      {/* 3. CONTENT CARD (Desktop: Side / Mobile: Bottom) */}
      <div className="flex-1 md:w-1/2 w-full pl-12 md:pl-0">
        <div className={`${isEven ? 'md:pr-20' : 'md:pl-20'}`}>
          <GlassCard className="group hover:-translate-y-2 transition-transform duration-500 hover:shadow-[0_20px_40px_rgba(0,0,0,0.06)]">
            <div className="p-6 md:p-8">
              <h3 className="text-xl md:text-2xl font-bold text-slate-900 mb-3 group-hover:text-indigo-600 transition-colors">
                {data.title}
              </h3>
              <p className="text-slate-500 text-sm md:text-base leading-relaxed mb-6 font-medium">
                {data.description}
              </p>

              <div className="space-y-3 bg-white/50 rounded-2xl p-4 border border-white/50">
                {data.features.map((feature: string, i: number) => (
                  <div key={i} className="flex items-start gap-3">
                    <CheckCircle2 className={`w-4 h-4 mt-0.5 shrink-0 ${theme.iconColor}`} />
                    <span className="text-sm font-semibold text-slate-600">{feature}</span>
                  </div>
                ))}
              </div>
            </div>
            
            {/* Gradient Line at bottom */}
            <div className={`h-1.5 w-full bg-gradient-to-r ${theme.gradient} opacity-20 group-hover:opacity-100 transition-opacity duration-300`} />
          </GlassCard>
        </div>
      </div>

    </motion.div>
  );
}