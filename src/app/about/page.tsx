'use client';

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { 
  ArrowLeft, 
  Bot, 
  Users, 
  Globe, 
  ShieldCheck, 
  Zap, 
  Target,
  ArrowRight,
  Database,
  Cpu,
  Layers,
  Sparkles 
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

// --- REUSABLE GLASS CARD ---
const GlassCard = ({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string, delay?: number }) => (
  <motion.div
    initial={{ opacity: 0, y: 30 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: "-50px" }}
    transition={{ duration: 0.6, delay: delay, ease: "easeOut" }}
    className={`
      relative overflow-hidden
      bg-white/60 backdrop-blur-2xl 
      border border-white/50 shadow-[0_8px_30px_rgb(0,0,0,0.04)]
      rounded-[2rem] p-8 md:p-10
      ${className}
    `}
  >
    {children}
  </motion.div>
);

const AboutPage: React.FC = () => {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 800);
    return () => clearTimeout(timer);
  }, []);

  const stats = [
    { label: "Verified Resources", value: "10,000+", icon: Database },
    { label: "Active Students", value: "50k+", icon: Users },
    { label: "Universities Covered", value: "120+", icon: Globe },
    { label: "AI Plans Generated", value: "25k+", icon: Cpu },
  ];

  const coreValues = [
    {
      title: "Democratizing Access",
      desc: "We believe quality education shouldn't be gated behind paywalls. Every question paper, every note, and every resource on this platform is free for everyone, forever.",
      icon: <Globe className="text-blue-600" size={24} />,
      bg: "bg-blue-50 border-blue-100"
    },
    {
      title: "Verified Integrity",
      desc: "In an era of misinformation, we prioritize accuracy. Every document uploaded goes through a rigorous community and admin verification process before it goes live.",
      icon: <ShieldCheck className="text-emerald-600" size={24} />,
      bg: "bg-emerald-50 border-emerald-100"
    },
    {
      title: "AI-First Approach",
      desc: "We don't just store data; we make it intelligent. Our custom AI models analyze curriculum patterns to generate smart notes and exam strategies tailored to you.",
      icon: <Bot className="text-purple-600" size={24} />,
      bg: "bg-purple-100 border-purple-100"
    }
  ];

  return (
    <>
      <AnimatePresence>
        {loading && (
          <motion.div
            key="loader"
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#F5F7FA]"
          >
            <div className="flex flex-col items-center gap-4">
              <div className="relative w-16 h-16">
                <div className="absolute inset-0 border-4 border-slate-200 rounded-full"></div>
                <div className="absolute inset-0 border-4 border-indigo-600 rounded-full border-t-transparent animate-spin"></div>
              </div>
              <p className="text-slate-500 font-medium tracking-widest text-sm uppercase">Initializing Platform...</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="fixed inset-0 -z-10 bg-[#F5F7FA] overflow-hidden">
        <div className="absolute top-[-20%] left-[-10%] w-[70%] h-[70%] rounded-full bg-blue-200/20 blur-[120px] mix-blend-multiply" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] rounded-full bg-indigo-200/20 blur-[120px] mix-blend-multiply" />
        <div className="absolute top-[40%] left-[30%] w-[40%] h-[40%] rounded-full bg-purple-200/20 blur-[100px] mix-blend-multiply" />
        {/* FIXED: Replaced grid.svg with CSS class */}
        <div className="absolute inset-0 bg-grid-slate opacity-40" />
      </div>

      <div className="min-h-screen pt-12 pb-24 px-4 md:px-8 font-sans text-slate-800">
        <div className="max-w-6xl mx-auto">
          <motion.div 
            initial={{ opacity: 0, x: -20 }} 
            animate={{ opacity: 1, x: 0 }}
            className="mb-12"
          >
            <Link href="/" className="inline-flex items-center gap-2 text-slate-500 hover:text-indigo-600 transition-colors group">
              <div className="p-2.5 rounded-full bg-white border border-slate-200 shadow-sm group-hover:shadow-md transition-all">
                <ArrowLeft size={18} />
              </div>
              <span className="font-medium text-sm tracking-wide">Return Home</span>
            </Link>
          </motion.div>

          <div className="text-center mb-24 max-w-4xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <div className="inline-flex items-center gap-2 py-1 px-3 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-600 text-xs font-bold uppercase tracking-widest mb-6">
                <Sparkles size={14} /> Our Mission
              </div>
              <h1 className="text-4xl md:text-7xl font-black text-slate-900 mb-8 tracking-tight leading-tight">
                Redefining How Students <br className="hidden md:block" />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 via-purple-600 to-blue-600">Prepare for Exams.</span>
              </h1>
              <p className="text-lg md:text-xl text-slate-500 leading-relaxed max-w-2xl mx-auto">
                We are building the world's most intelligent academic resource hub. 
                Moving beyond static libraries to create a dynamic, AI-powered ecosystem that adapts to your learning needs.
              </p>
            </motion.div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-24">
            <div className="lg:col-span-7">
              <GlassCard className="h-full">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-3 rounded-2xl bg-rose-50 text-rose-600">
                    <Target size={24} />
                  </div>
                  <h2 className="text-2xl font-bold text-slate-900">The Problem</h2>
                </div>
                <div className="space-y-6 text-slate-600 text-lg leading-relaxed">
                  <p>
                    The modern academic landscape is fragmented. Students waste countless hours scouring the internet for verified previous year questions (PYQs), relying on low-quality scans, broken links, and unverified blogs.
                  </p>
                  <p>
                    Existing platforms are either outdated archives or expensive subscription services that gatekeep education. There was a desperate need for a platform that wasn't just a "storage locker" for PDFs, but an active partner in the study process.
                  </p>
                </div>
              </GlassCard>
            </div>

            <div className="lg:col-span-5">
              <GlassCard className="h-full bg-gradient-to-br from-indigo-900 to-slate-900 text-white border-none">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-3 rounded-2xl bg-white/10 text-indigo-300">
                    <Zap size={24} />
                  </div>
                  <h2 className="text-2xl font-bold">Our Solution</h2>
                </div>
                <p className="text-indigo-100 text-lg leading-relaxed mb-6">
                  <strong className="text-white">TheQuestionPapers.in</strong> is not just a website; it's an intelligent engine.
                </p>
                <ul className="space-y-4">
                  <li className="flex items-start gap-3">
                    <div className="mt-1.5 w-1.5 h-1.5 rounded-full bg-indigo-400" />
                    <span className="text-indigo-100/80 text-sm md:text-base">Centralized, verified repository of academic resources.</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="mt-1.5 w-1.5 h-1.5 rounded-full bg-indigo-400" />
                    <span className="text-indigo-100/80 text-sm md:text-base">AI analysis that identifies repeating question patterns.</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="mt-1.5 w-1.5 h-1.5 rounded-full bg-indigo-400" />
                    <span className="text-indigo-100/80 text-sm md:text-base">Personalized roadmaps for "Last Minute" preparation.</span>
                  </li>
                </ul>
              </GlassCard>
            </div>
          </div>

          <div className="mb-24">
            <div className="text-center mb-12">
              <h2 className="text-3xl md:text-4xl font-bold text-slate-900">Powered by Intelligence</h2>
              <p className="text-slate-500 mt-4">We leverage cutting-edge technology to simplify complex curriculums.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {coreValues.map((item, i) => (
                <GlassCard key={i} delay={i * 0.1} className="hover:-translate-y-2 transition-transform duration-300">
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-6 border ${item.bg}`}>
                    {item.icon}
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 mb-3">{item.title}</h3>
                  <p className="text-slate-500 leading-relaxed text-sm">{item.desc}</p>
                </GlassCard>
              ))}
            </div>
          </div>

          <GlassCard className="mb-24 bg-white/40 border-white/60">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-4 divide-x-0 md:divide-x divide-slate-200/60">
              {stats.map((stat, idx) => {
                const Icon = stat.icon;
                return (
                  <div key={idx} className="flex flex-col items-center text-center p-2">
                    <div className="mb-3 text-slate-400">
                      <Icon size={28} />
                    </div>
                    <span className="text-3xl md:text-4xl font-black text-slate-900 mb-1 tracking-tight">
                      {stat.value}
                    </span>
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                      {stat.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </GlassCard>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center mb-24">
             <div className="space-y-6">
                <h2 className="text-3xl md:text-4xl font-bold text-slate-900">Built by the Community</h2>
                <p className="text-slate-600 text-lg leading-relaxed">
                  While founded by technology enthusiasts, this platform thrives on its community. 
                  Every note you upload, every paper you share, helps a junior somewhere ace their exam.
                </p>
                <div className="flex gap-4">
                   <div className="pl-4 border-l-4 border-indigo-500">
                      <p className="font-bold text-slate-900">Open Contribution</p>
                      <p className="text-sm text-slate-500">Earn rewards for uploading resources.</p>
                   </div>
                   <div className="pl-4 border-l-4 border-purple-500">
                      <p className="font-bold text-slate-900">Peer Review</p>
                      <p className="text-sm text-slate-500">Quality maintained by student moderators.</p>
                   </div>
                </div>
             </div>
             
             <div className="relative h-64 md:h-80 w-full rounded-[2rem] overflow-hidden bg-slate-900 shadow-2xl flex items-center justify-center">
                {/* FIXED: Replaced grid.svg with CSS class */}
                <div className="absolute inset-0 bg-grid-white opacity-20" />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 bg-indigo-500 rounded-full blur-[80px] animate-pulse" />
                
                <div className="relative z-10 text-center p-8">
                   <Layers className="text-white w-16 h-16 mx-auto mb-4" />
                   <h3 className="text-2xl font-bold text-white">Join the Movement</h3>
                   <p className="text-indigo-200 mt-2">Be part of the academic revolution.</p>
                </div>
             </div>
          </div>

          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="relative rounded-[3rem] overflow-hidden bg-gradient-to-r from-slate-900 via-indigo-900 to-slate-900 text-center px-6 py-20 md:px-20 shadow-2xl"
          >
            <div className="absolute top-0 right-0 w-96 h-96 bg-white/5 rounded-full blur-[100px] -mr-20 -mt-20 pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-500/20 rounded-full blur-[80px] -ml-10 -mb-10 pointer-events-none" />

            <div className="relative z-10 max-w-3xl mx-auto">
              <h2 className="text-3xl md:text-5xl font-bold text-white mb-6 tracking-tight">
                Ready to Upgrade Your Grades?
              </h2>
              <p className="text-lg text-slate-300 mb-10 leading-relaxed">
                Join thousands of students who have already switched to a smarter, faster, and more effective way of studying.
              </p>
              
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link href="/dashboard">
                  <button className="px-8 py-4 bg-white text-indigo-900 font-bold text-lg rounded-2xl shadow-lg hover:shadow-xl hover:bg-slate-50 transition-all transform hover:-translate-y-1 active:scale-95 flex items-center justify-center gap-2 min-w-[200px]">
                    Get Started <ArrowRight size={20} />
                  </button>
                </Link>
              </div>
            </div>
          </motion.div>

          <footer className="mt-24 text-center border-t border-slate-200 pt-10">
            <div className="flex justify-center gap-6 mb-6">
                <Link href="/contact" className="text-slate-500 hover:text-indigo-600 text-sm font-medium transition-colors">Contact Support</Link>
                <Link href="/privacy-policy" className="text-slate-500 hover:text-indigo-600 text-sm font-medium transition-colors">Privacy Policy</Link>
                <Link href="/terms-and-conditions" className="text-slate-500 hover:text-indigo-600 text-sm font-medium transition-colors">Terms of Service</Link>
            </div>
            <p className="text-slate-400 text-sm">
              &copy; {new Date().getFullYear()} TheQuestionPapers.in. Empowering Students Everywhere.
            </p>
          </footer>
        </div>
      </div>
    </>
  );
};

export default AboutPage;