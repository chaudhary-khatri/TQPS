'use client';

import { useState, useEffect } from 'react';
import { 
  TrendingUp, TrendingDown, Minus, RefreshCw, Zap, Target, 
  BrainCircuit, Trophy, Activity, Sparkles, ArrowRight, Calendar,
  Layout, ListTodo
} from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'react-hot-toast';

// --- Types ---
interface MasterySubject {
  subject: string;
  level: string;
  focusNeeded: string;
}

interface ActionPlanItem {
  priority: string;
  task: string;
  reason: string;
}

interface InsightData {
  grade: string;
  scoreTrend: string;
  predictedNextScore: number;
  percentileStanding: string;
  headline: string;
  summary: string;
  masteryMap: MasterySubject[];
  actionPlan: ActionPlanItem[];
  studyPersona: string;
  lastUpdated?: string;
  lastProcessedTestId?: string;
}

// --- Components ---

const ScoreGauge = ({ grade, trend, predicted }: { grade: string, trend: string, predicted: number }) => {
  const getPercent = (g: string) => {
    if (g.includes('A')) return 95;
    if (g.includes('B')) return 80;
    if (g.includes('C')) return 65;
    if (g.includes('D')) return 50;
    return 30;
  };

  const percent = getPercent(grade);
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percent / 100) * circumference;

  const getColor = (g: string) => {
    if (g.includes('A')) return 'text-emerald-500 stroke-emerald-500';
    if (g.includes('B')) return 'text-indigo-500 stroke-indigo-500';
    if (g.includes('C')) return 'text-amber-500 stroke-amber-500';
    return 'text-rose-500 stroke-rose-500';
  };

  const colorClass = getColor(grade);

  return (
    <div className="relative flex flex-col items-center justify-center transform scale-90 sm:scale-100 transition-transform origin-center">
      <div className="relative w-36 h-36 sm:w-44 sm:h-44">
        <svg className="w-full h-full transform -rotate-90">
          <circle cx="50%" cy="50%" r={radius} stroke="currentColor" strokeWidth="10" fill="transparent" className="text-slate-100" />
          <motion.circle
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset }}
            transition={{ duration: 1.5, ease: "easeOut" }}
            cx="50%" cy="50%" r={radius}
            stroke="currentColor" strokeWidth="10" fill="transparent"
            strokeDasharray={circumference} strokeLinecap="round" className={colorClass}
          />
        </svg>
        
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`text-4xl sm:text-5xl font-black tracking-tighter ${colorClass.split(' ')[0]}`}>
            {grade}
          </span>
          <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Standing</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2 mt-2 sm:mt-4 items-center">
        <div className="flex items-center gap-1.5 px-2 py-1 sm:px-3 bg-white border border-slate-100 rounded-full shadow-sm whitespace-nowrap">
            {trend.toLowerCase().includes('up') || trend.toLowerCase().includes('ris') ? (
                <TrendingUp className="w-3 h-3 text-emerald-500" />
            ) : trend.toLowerCase().includes('down') || trend.toLowerCase().includes('fall') ? (
                <TrendingDown className="w-3 h-3 text-rose-500" />
            ) : (
                <Minus className="w-3 h-3 text-slate-400" />
            )}
            <span className="text-[9px] sm:text-[10px] font-bold text-slate-600 uppercase">{trend}</span>
        </div>
        <div className="flex items-center gap-1.5 px-2 py-1 sm:px-3 bg-indigo-600 rounded-full shadow-sm whitespace-nowrap">
            <Zap className="w-3 h-3 text-amber-300 fill-amber-300" />
            <span className="text-[9px] sm:text-[10px] font-bold text-white uppercase">{predicted}% Next</span>
        </div>
      </div>
    </div>
  );
};

export default function AIStudyAdvisor({ userId, lastTestId }: { userId: string, lastTestId?: string }) {
  const [insight, setInsight] = useState<InsightData | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Mobile Tab State
  const [activeTab, setActiveTab] = useState<'mastery' | 'action'>('mastery');

  const fetchInsight = async (forceRefresh = false) => {
    setLoading(true);
    const cacheKey = `academic-report-${userId}`;
    
    if (!forceRefresh) {
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
            try {
                const parsed = JSON.parse(cached);
                if (parsed.lastProcessedTestId === lastTestId) {
                    setInsight(parsed);
                    setLoading(false);
                    return; 
                }
            } catch (e) {
                localStorage.removeItem(cacheKey);
            }
        }
    }

    try {
      const res = await fetch('/api/ai/dashboard-insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, forceRefresh }),
      });

      const contentType = res.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
         throw new Error(`API returned invalid format.`);
      }

      const data = await res.json();
      
      if (data.error) {
         if(forceRefresh) toast.error("Could not refresh analysis");
      } else if (!data.empty) {
        setInsight(data);
        localStorage.setItem(cacheKey, JSON.stringify(data));
        if(forceRefresh) toast.success("AI Insights Updated");
      }
    } catch (e: any) {
      if(forceRefresh) toast.error("Unable to load AI insights.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userId) fetchInsight();
  }, [userId, lastTestId]);

  if (loading) {
    return (
      <div className="w-full h-[300px] bg-white rounded-3xl border border-slate-200 p-4 sm:p-8 flex gap-8 animate-pulse">
         <div className="w-full bg-slate-50 rounded-2xl"></div>
      </div>
    );
  }

  if (!insight) return null;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="bg-white rounded-[2rem] border border-slate-200 shadow-xl shadow-slate-200/40 overflow-hidden mb-6 sm:mb-10"
    >
        {/* --- Header --- */}
        <div className="px-5 py-4 sm:px-8 sm:py-5 border-b border-slate-100 flex justify-between items-center bg-gradient-to-r from-slate-50 to-white sticky top-0 z-20">
            <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-200 shrink-0">
                    <BrainCircuit className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                </div>
                <div>
                    <h2 className="text-xs sm:text-sm font-black text-slate-800 uppercase tracking-wider">TQPs AI Report </h2>
                    <div className="flex items-center gap-2">
                        <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        <p className="text-[10px] sm:text-xs text-slate-500 font-medium">Live Analysis based on your past MockTest</p>
                    </div>
                </div>
            </div>
            
            <div className="flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-indigo-50 border border-indigo-100 rounded-full shadow-sm">
                    <Trophy className="w-3 h-3 text-indigo-600" />
                    <span className="text-[10px] font-bold text-indigo-700 uppercase">{insight.studyPersona}</span>
                </div>
                <button 
                    onClick={() => fetchInsight(true)}
                    className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-indigo-600 transition-all active:scale-95"
                >
                    <RefreshCw className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
            </div>
        </div>

        {/* --- Main Content --- */}
        <div className="p-4 sm:p-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
                
                {/* 1. Score & Stats (Combined for Mobile Horizontal Space) */}
                <div className="lg:col-span-4 flex flex-col gap-4">
                    <div className="bg-slate-50/50 rounded-3xl border border-slate-100 p-4 sm:p-8 flex flex-row lg:flex-col items-center justify-between lg:justify-center relative overflow-hidden group h-full">
                        <div className="absolute -top-10 -left-10 w-32 h-32 bg-indigo-500/5 rounded-full blur-3xl"></div>
                        
                        {/* Gauge */}
                        <div className="flex-1 flex justify-center items-center">
                             <ScoreGauge grade={insight.grade} trend={insight.scoreTrend} predicted={insight.predictedNextScore} />
                        </div>

                        {/* Stats Cards - Side by Side on Mobile, Bottom on Desktop */}
                        <div className="flex flex-col gap-2 w-[45%] lg:w-full lg:mt-8 lg:pt-6 lg:border-t lg:border-slate-200/60 pl-4 lg:pl-0 border-l lg:border-l-0 border-slate-200 justify-center">
                            <div className="flex justify-between items-center px-3 py-2.5 bg-white rounded-xl border border-slate-100 shadow-sm">
                                <div className="flex items-center gap-2">
                                    <Activity className="w-3.5 h-3.5 text-indigo-500" />
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter hidden sm:inline">Percentile</span>
                                </div>
                                <span className="text-xs sm:text-sm font-black text-slate-800">{insight.percentileStanding}</span>
                            </div>
                            <div className="flex justify-between items-center px-3 py-2.5 bg-white rounded-xl border border-slate-100 shadow-sm">
                                <div className="flex items-center gap-2">
                                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter hidden sm:inline">Audit</span>
                                </div>
                                <span className="text-xs sm:text-sm font-black text-slate-800">Today</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* 2. Analysis & Detail Cards */}
                <div className="lg:col-span-8 flex flex-col gap-4 sm:gap-6">
                    
                    {/* Summary Box - Full Text (No Truncation) */}
                    <div className="bg-gradient-to-br from-indigo-900 via-indigo-950 to-blue-950 p-5 sm:p-6 rounded-3xl border border-indigo-400/20 shadow-lg relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>
                        <h3 className="text-[10px] sm:text-xs font-black text-indigo-300 uppercase tracking-widest mb-3 flex items-center gap-2">
                            <Sparkles className="w-3.5 h-3.5 text-indigo-400" /> 
                            {insight.headline || "Verdict"}
                        </h3>
                        {/* Removed line-clamp/truncate to show full text */}
                        <p className="text-indigo-50 text-xs sm:text-sm font-medium leading-relaxed italic">
                            "{insight.summary}"
                        </p>
                    </div>

                    {/* MOBILE TABS: Switch between Mastery and Action Plan to save vertical space */}
                    <div className="lg:hidden flex bg-slate-100 p-1 rounded-xl sticky top-[70px] z-10 shadow-sm">
                        <button 
                            onClick={() => setActiveTab('mastery')}
                            className={`flex-1 py-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all ${activeTab === 'mastery' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            <Layout className="w-3.5 h-3.5" /> Subject Mastery
                        </button>
                        <button 
                            onClick={() => setActiveTab('action')}
                            className={`flex-1 py-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all ${activeTab === 'action' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            <ListTodo className="w-3.5 h-3.5" /> Action Plan
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        
                        {/* Mastery Map - Visible if Desktop OR Mobile Tab is 'mastery' */}
                        <div className={`${activeTab === 'mastery' ? 'block' : 'hidden'} lg:block flex flex-col gap-3`}>
                            <h4 className="text-[10px] sm:text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2 flex items-center gap-2">
                                <Target className="w-3 h-3" /> Subject Mastery
                            </h4>
                            <div className="bg-white rounded-3xl border border-slate-100 p-4 sm:p-5 shadow-sm space-y-3 sm:space-y-4 h-full">
                                {(insight.masteryMap || []).map((m, i) => (
                                    <div key={i} className="group">
                                        <div className="flex flex-wrap justify-between items-start gap-2 mb-1.5">
                                            {/* Allow wrapping for long subject names */}
                                            <span className="text-xs font-bold text-slate-700 break-words max-w-[70%]">{m.subject}</span>
                                            <span className={`text-[8px] sm:text-[9px] font-black uppercase px-1.5 py-0.5 rounded-md whitespace-nowrap ${
                                                m.level.toLowerCase() === 'high' ? 'bg-emerald-50 text-emerald-600' :
                                                m.level.toLowerCase() === 'medium' ? 'bg-indigo-50 text-indigo-600' : 'bg-rose-50 text-rose-600'
                                            }`}>
                                                {m.level}
                                            </span>
                                        </div>
                                        <div className="h-1.5 w-full bg-slate-50 rounded-full overflow-hidden mb-1">
                                            <motion.div 
                                                initial={{ width: 0 }}
                                                animate={{ width: m.level.toLowerCase() === 'high' ? '90%' : m.level.toLowerCase() === 'medium' ? '60%' : '30%' }}
                                                className={`h-full rounded-full ${
                                                    m.level.toLowerCase() === 'high' ? 'bg-emerald-500' :
                                                    m.level.toLowerCase() === 'medium' ? 'bg-indigo-500' : 'bg-rose-500'
                                                }`}
                                            />
                                        </div>
                                        <p className="text-[10px] text-slate-400 italic font-medium">Focus: {m.focusNeeded}</p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Action Plan - Visible if Desktop OR Mobile Tab is 'action' */}
                        <div className={`${activeTab === 'action' ? 'block' : 'hidden'} lg:block flex flex-col gap-3`}>
                            <h4 className="text-[10px] sm:text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2 flex items-center gap-2">
                                <Zap className="w-3 h-3 text-amber-500" /> Priority Actions
                            </h4>
                            <div className="space-y-2 sm:space-y-3 h-full">
                                {(insight.actionPlan || []).map((item, i) => (
                                    <div key={i} className="bg-slate-50 p-3 sm:p-4 rounded-2xl border border-slate-100 relative overflow-hidden">
                                        {item.priority.toLowerCase() === 'high' && (
                                            <div className="absolute top-0 right-0 px-2 py-0.5 bg-rose-500 text-[8px] font-bold text-white uppercase rounded-bl-lg">High</div>
                                        )}
                                        <div className="flex items-start gap-3 mt-1">
                                            <div className="mt-0.5 flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 text-[10px] font-black shrink-0">
                                                {i + 1}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                {/* Removed truncation - full text visible */}
                                                <h5 className="text-xs font-black text-slate-800 break-words leading-snug">{item.task}</h5>
                                                <p className="text-[10px] text-slate-500 mt-1 leading-snug font-medium break-words">
                                                    {item.reason}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                    </div>
                </div>

            </div>
        </div>
    </motion.div>
  );
}