'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  BarChart3, Clock, AlertTriangle, 
  ChevronDown, ChevronUp, Share2, ArrowLeft,
  Play, Check, Search, Zap, Target, BookOpen,
  Sparkles, Award
} from 'lucide-react';
import { db } from '@/lib/firebaseConfig';
import { doc, getDoc, updateDoc, increment } from 'firebase/firestore';
import toast from 'react-hot-toast';

// --- Reusable Glass Card (Consistent with Dashboard) ---
const GlassCard = ({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string, delay?: number }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay: delay, ease: "easeOut" }}
    className={`
      relative overflow-hidden
      bg-white/70 backdrop-blur-xl 
      border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)]
      rounded-3xl p-6 md:p-8
      ${className}
    `}
  >
    {children}
  </motion.div>
);

// --- Interfaces ---
interface RoadmapTopic {
  id: string;
  title: string;
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  examPattern: string;
  keyFocusPoints: string[];
  search_query: string;
  estimatedTime: string;
  isMustDo: boolean;
}

interface PrepRoadmap {
  id: string;
  meta: {
    university: string;
    subject: string;
    semester: string;
    timeAvailable: string;
    generatedAt: string;
  };
  content: {
    strategy: string;
    readinessScore: string | number;
    topics: RoadmapTopic[];
    bonusTips: string[];
  };
}

export default function RoadmapResultPage() {
  const params = useParams();
  const router = useRouter();
  const [roadmap, setRoadmap] = useState<PrepRoadmap | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedTopic, setExpandedTopic] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const fetchRoadmap = async () => {
      if (!params.id) {
          setError("No Roadmap ID provided.");
          setLoading(false);
          return;
      }

      try {
        const docRef = doc(db, 'preparation_roadmaps', params.id as string);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const data = docSnap.data();

          if (!data.content || !data.content.topics) {
             setError("Roadmap data is incomplete.");
             setLoading(false);
             return;
          }

          const topics = (data.content.topics || []).map((t: any, index: number) => ({
             ...t,
             id: t.id || `topic-${index}`
          }));

          const fullData: PrepRoadmap = { 
            id: docSnap.id, 
            meta: data.meta || {},
            content: {
                strategy: data.content.strategy || data.content.summary || "Follow this structured path for success.",
                readinessScore: data.content.readinessScore || 0,
                topics: topics,
                bonusTips: data.content.bonusTips || []
            }
          };
          
          setRoadmap(fullData);
          updateDoc(docRef, { "meta.views": increment(1) }).catch(() => {});
          
          if(topics.length > 0) {
            setExpandedTopic(topics[0].id);
          }
        } else {
          setError("Roadmap not found.");
        }
      } catch (err: any) {
        setError("Failed to load roadmap: " + err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchRoadmap();
  }, [params.id]);

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    toast.success("Link copied!");
    setTimeout(() => setCopied(false), 2000);
  };

  const getPriorityColor = (p: string) => {
    const priority = p?.toUpperCase() || 'MEDIUM';
    switch(priority) {
      case 'CRITICAL': return 'bg-rose-100 text-rose-700 border-rose-200';
      case 'HIGH': return 'bg-orange-100 text-orange-700 border-orange-200';
      default: return 'bg-indigo-100 text-indigo-700 border-indigo-200';
    }
  };

  if (loading) return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col items-center justify-center text-slate-800 gap-4">
      {/* Premium Loader */}
      <div className="relative">
        <div className="w-16 h-16 border-4 border-indigo-100 rounded-full" />
        <div className="absolute top-0 w-16 h-16 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
      <p className="animate-pulse text-slate-500 font-black uppercase tracking-widest text-[10px]">Drafting your rescue plan...</p>
    </div>
  );

  if (error) return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col items-center justify-center gap-6 p-4 text-center">
      <div className="p-4 bg-rose-50 rounded-3xl border border-rose-100 shadow-xl shadow-rose-500/10">
        <AlertTriangle className="w-12 h-12 text-rose-500" />
      </div>
      <div>
        <h2 className="text-2xl font-black text-slate-900 tracking-tight">Access Error</h2>
        <p className="text-slate-500 max-w-md mt-2 font-medium">{error}</p>
      </div>
      <button onClick={() => router.push('/last-minute-prep')} className="px-10 py-4 bg-slate-900 text-white rounded-2xl font-bold shadow-xl shadow-slate-900/20 active:scale-95 transition-all">
        Back to Portal
      </button>
    </div>
  );

  if (!roadmap) return null;

  return (
    <>
      {/* Background Ambience (Consistent Blobs) */}
      <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-emerald-300/20 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-sky-300/20 blur-[120px]" />
        <div className="absolute top-[40%] left-[40%] w-[20%] h-[20%] rounded-full bg-pink-300/20 blur-[100px]" />
      </div>

      <div className="min-h-screen p-4 md:p-10 font-sans text-slate-800">
        <div className="max-w-4xl mx-auto">
          
          {/* Header Navigation */}
          <header className="flex items-center justify-between mb-8">
            <button onClick={() => router.push('/last-minute-prep')} className="group flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-colors">
                <div className="p-2 rounded-full bg-white border border-slate-200 shadow-sm group-hover:shadow-md transition-all">
                    <ArrowLeft className="h-4 w-4" />
                </div>
                <span className="font-bold text-sm hidden sm:inline tracking-tight">Rescue Portal</span>
            </button>
            <div className="flex gap-3">
                <button onClick={handleShare} className="p-2.5 rounded-full bg-white/60 backdrop-blur-md border border-white/40 shadow-sm hover:bg-white transition-all active:scale-90">
                    {copied ? <Check size={20} className="text-emerald-500" /> : <Share2 size={20} className="text-slate-600" />}
                </button>
            </div>
          </header>

          {/* Subject Header Card */}
          <div className="mb-10 space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                    <h1 className="text-3xl md:text-5xl font-black capitalize text-slate-900 tracking-tighter leading-tight">
                      {roadmap.meta?.subject}
                    </h1>
                    <div className="flex items-center gap-2 mt-2">
                        <span className="text-[10px] font-black text-indigo-500 uppercase tracking-widest px-2 py-1 bg-indigo-50 rounded-lg border border-indigo-100">
                            {roadmap.meta?.university}
                        </span>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                            Semester {roadmap.meta?.semester}
                        </span>
                    </div>
                </div>
                
                <div className="flex items-center gap-4 bg-white/40 backdrop-blur-md border border-white/60 rounded-[2rem] p-4 shadow-sm">
                    <div className="text-center pr-4 border-r border-slate-200">
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">Prep Time</p>
                        <p className="text-sm font-black text-slate-800 flex items-center gap-1 justify-center mt-1">
                            <Clock size={14} className="text-indigo-500" /> 
                            {roadmap.meta?.timeAvailable?.replace(/_/g, ' ')}
                        </p>
                    </div>
                    <div className="text-center">
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">Readiness</p>
                        <p className="text-2xl font-black text-indigo-600">{roadmap.content.readinessScore}%</p>
                    </div>
                </div>
            </div>
            
            {/* Master Strategy (Premium Dark Card) */}
            <motion.div 
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="group p-8 rounded-[2.5rem] bg-[#0f172a] text-white border-white/10 shadow-2xl shadow-indigo-500/20 relative overflow-hidden"
            >
              <div className="relative z-10 flex flex-col md:flex-row gap-6 items-start">
                <div className="p-4 bg-indigo-500 rounded-2xl shadow-xl shadow-indigo-500/30 group-hover:scale-110 transition-transform">
                    <Zap size={24} className="text-white fill-white" />
                </div>
                <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.3em] text-indigo-400 mb-3">AI Master Strategy</p>
                    <p className="text-lg md:text-xl font-medium leading-relaxed text-slate-100 italic tracking-tight">
                        "{roadmap.content.strategy}"
                    </p>
                </div>
              </div>
              {/* Decorative Mesh Overlay */}
              <div className="absolute top-[-20%] right-[-20%] w-[300px] h-[300px] bg-indigo-600/10 rounded-full blur-[100px] pointer-events-none" />
            </motion.div>
          </div>

          {/* Topics Grid */}
          <div className="space-y-6">
            <h2 className="text-2xl font-black text-slate-900 flex items-center gap-3 ml-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 flex items-center justify-center">
                    <Target className="text-emerald-600 w-5 h-5" />
                </div>
                The Optimized Path
            </h2>
            
            <div className="space-y-4">
                {roadmap.content.topics.map((topic, index) => (
                <motion.div 
                    key={topic.id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.1 }}
                    className={`border-2 rounded-[2rem] overflow-hidden transition-all duration-500 ${expandedTopic === topic.id ? 'border-indigo-200 ring-8 ring-indigo-50/50 bg-white shadow-xl' : 'border-white bg-white/60 hover:bg-white/90 shadow-sm'}`}
                >
                    <div 
                    className="p-6 md:p-8 flex items-center justify-between cursor-pointer select-none" 
                    onClick={() => setExpandedTopic(expandedTopic === topic.id ? null : topic.id)}
                    >
                    <div className="flex items-center gap-6">
                        <div className={`w-14 h-14 rounded-2xl flex items-center justify-center font-black text-xl ${getPriorityColor(topic.priority)} shadow-inner border border-white/40`}>
                        {topic.priority === 'CRITICAL' ? '!' : index + 1}
                        </div>
                        <div>
                        <h3 className="font-bold text-slate-900 text-lg md:text-xl tracking-tight">{topic.title}</h3>
                        <div className="flex items-center gap-3 mt-2">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                <Clock size={12} className="text-indigo-400" /> {topic.estimatedTime}
                            </span>
                            {topic.isMustDo && (
                                <span className="text-[10px] font-black text-rose-500 uppercase tracking-widest flex items-center gap-1.5 px-2.5 py-1 bg-rose-50 rounded-lg border border-rose-100">
                                    <AlertTriangle size={10} /> Must Do
                                </span>
                            )}
                        </div>
                        </div>
                    </div>
                    <div className={`p-2 rounded-full transition-colors ${expandedTopic === topic.id ? 'bg-indigo-50 text-indigo-600' : 'text-slate-300'}`}>
                        {expandedTopic === topic.id ? <ChevronUp size={24} /> : <ChevronDown size={24} />}
                    </div>
                    </div>

                    <AnimatePresence>
                    {expandedTopic === topic.id && (
                        <motion.div 
                        initial={{ height: 0, opacity: 0 }} 
                        animate={{ height: "auto", opacity: 1 }} 
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                        >
                        <div className="px-8 pb-8 pt-2 border-t border-slate-50 space-y-8">
                            {/* Paper Insight */}
                            <div className="bg-indigo-50/40 p-6 rounded-3xl border border-indigo-100/50">
                                <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                                    <Search size={14} /> Exam Pattern Analysis
                                </p>
                                <p className="text-sm text-slate-700 font-bold italic leading-relaxed">"{topic.examPattern}"</p>
                            </div>

                            {/* Focus Points Grid */}
                            <div>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 ml-1">High-Yield Concepts</p>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    {topic.keyFocusPoints.map((point, i) => (
                                        <div key={i} className="flex items-center gap-3 bg-white border border-slate-100 p-4 rounded-2xl text-xs font-bold text-slate-700 shadow-sm hover:border-indigo-100 transition-colors">
                                            <div className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]" />
                                            {point}
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Resource Section */}
                            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                                {/* YouTube Thumbnail Style Link */}
                                <a 
                                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(topic.search_query)}`}
                                target="_blank" rel="noreferrer"
                                className="md:col-span-7 group relative block w-full aspect-video rounded-3xl overflow-hidden border border-slate-200 shadow-xl"
                                >
                                    <div className="absolute inset-0 bg-[#0f172a]">
                                    <div className="absolute inset-0 bg-gradient-to-br from-indigo-600/30 via-transparent to-rose-600/20 group-hover:opacity-60 transition-opacity" />
                                    </div>
                                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4">
                                        <div className="w-16 h-16 bg-white/10 backdrop-blur-xl rounded-full flex items-center justify-center border border-white/20 group-hover:scale-110 group-hover:bg-white/20 transition-all duration-500">
                                            <Play fill="white" className="text-white ml-1" size={28} />
                                        </div>
                                        <div className="text-center px-6">
                                            <p className="font-black text-white text-[11px] uppercase tracking-[0.2em]">Watch Fast-Track Tutorial</p>
                                            <p className="text-[10px] text-slate-300 font-bold mt-1 line-clamp-1">Searching for "{topic.title}"</p>
                                        </div>
                                    </div>
                                </a>

                                <div className="md:col-span-5 flex flex-col gap-4">
                                    <a 
                                    href={`https://www.google.com/search?q=${encodeURIComponent(topic.title + " notes pdf " + roadmap.meta.subject)}`}
                                    target="_blank" rel="noreferrer"
                                    className="flex-1 bg-slate-900 hover:bg-slate-800 text-white p-6 rounded-3xl flex items-center justify-center gap-3 text-sm font-black transition-all shadow-xl active:scale-95 border border-white/10"
                                    >
                                        <BookOpen size={20} className="text-indigo-400" />
                                        <span>PDF Notes</span>
                                    </a>
                                    <div className="p-5 bg-amber-50 rounded-3xl border border-amber-200/50">
                                        <p className="text-[9px] font-black text-amber-600 uppercase tracking-widest mb-1 flex items-center gap-1.5">
                                            <Zap size={10} fill="currentColor" /> Efficiency Tip
                                        </p>
                                        <p className="text-[11px] font-bold text-amber-900/80 leading-snug">
                                            Allocate exactly <span className="text-amber-600 underline underline-offset-2">{topic.estimatedTime}</span> for this unit. Move to next even if partially done.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                        </motion.div>
                    )}
                    </AnimatePresence>
                </motion.div>
                ))}
            </div>
          </div>

          {/* Bonus Tips (Premium Orange Theme) */}
          {roadmap.content.bonusTips && roadmap.content.bonusTips.length > 0 && (
            <motion.div 
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="mt-16 p-8 md:p-12 bg-gradient-to-br from-[#fff7ed] via-[#fff7ed] to-[#ffedd5] rounded-[3rem] border border-orange-200 shadow-2xl shadow-orange-500/10 relative overflow-hidden"
            >
                <div className="relative z-10">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-10">
                        <div>
                            <h3 className="text-orange-900 font-black text-2xl tracking-tight flex items-center gap-3">
                                <Sparkles size={24} className="text-orange-500 fill-orange-500" /> 
                                Mark-Saving Hacks
                            </h3>
                            <p className="text-orange-700/60 font-bold uppercase tracking-widest text-[10px] mt-1 ml-9">Strategic advice for the final hours</p>
                        </div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {roadmap.content.bonusTips.map((tip, i) => (
                            <div key={i} className="flex items-start gap-4 text-orange-950 text-[13px] font-bold leading-relaxed bg-white/70 backdrop-blur-sm p-5 rounded-3xl border border-orange-200/50 shadow-sm group hover:bg-white transition-all duration-300">
                                <div className="mt-0.5 p-2 bg-orange-100 rounded-xl group-hover:bg-orange-200 group-hover:scale-110 transition-all">
                                    <Award className="text-orange-600" size={18} />
                                </div>
                                {tip}
                            </div>
                        ))}
                    </div>
                </div>
                {/* Decorative Element */}
                <div className="absolute -bottom-20 -right-20 w-64 h-64 bg-orange-300/20 rounded-full blur-[100px] pointer-events-none" />
            </motion.div>
          )}
          
          <footer className="mt-20 mb-10 text-center">
            <p className="text-slate-400 font-black uppercase tracking-[0.3em] text-[10px]">End of Rescue Plan</p>
          </footer>
        </div>
      </div>
    </>
  );
}