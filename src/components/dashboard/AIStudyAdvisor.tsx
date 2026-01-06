'use client';

import { useState, useEffect } from 'react';
import { 
  TrendingUp, 
  TrendingDown, 
  Minus,
  RefreshCw,
  Zap,
  Target,
  BrainCircuit,
  Trophy,
  Activity,
  Sparkles,
  ArrowRight,
  Calendar
} from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'react-hot-toast';

// --- Updated Types to match new API Schema ---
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
  lastProcessedTestId?: string; // Added for cache validation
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
    <div className="relative flex flex-col items-center justify-center">
      <div className="relative w-44 h-44">
        <svg className="w-full h-full transform -rotate-90">
          <circle
            cx="88"
            cy="88"
            r={radius}
            stroke="currentColor"
            strokeWidth="10"
            fill="transparent"
            className="text-slate-100"
          />
          <motion.circle
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset }}
            transition={{ duration: 1.5, ease: "easeOut" }}
            cx="88"
            cy="88"
            r={radius}
            stroke="currentColor"
            strokeWidth="10"
            fill="transparent"
            strokeDasharray={circumference}
            strokeLinecap="round"
            className={colorClass}
          />
        </svg>
        
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`text-5xl font-black tracking-tighter ${colorClass.split(' ')[0]}`}>
            {grade}
          </span>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Current Standing</p>
        </div>
      </div>

      <div className="flex gap-2 mt-4">
        <div className="flex items-center gap-1.5 px-3 py-1 bg-white border border-slate-100 rounded-full shadow-sm">
            {trend.toLowerCase().includes('up') || trend.toLowerCase().includes('ris') ? (
                <TrendingUp className="w-3 h-3 text-emerald-500" />
            ) : trend.toLowerCase().includes('down') || trend.toLowerCase().includes('fall') ? (
                <TrendingDown className="w-3 h-3 text-rose-500" />
            ) : (
                <Minus className="w-3 h-3 text-slate-400" />
            )}
            <span className="text-[10px] font-bold text-slate-600 uppercase">{trend}</span>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1 bg-indigo-600 rounded-full shadow-sm">
            <Zap className="w-3 h-3 text-amber-300 fill-amber-300" />
            <span className="text-[10px] font-bold text-white uppercase">Predicting {predicted}%</span>
        </div>
      </div>
    </div>
  );
};

export default function AIStudyAdvisor({ userId, lastTestId }: { userId: string, lastTestId?: string }) {
  const [insight, setInsight] = useState<InsightData | null>(null);
  const [loading, setLoading] = useState(true);

  // --- REPLACED FETCH FUNCTION (Fixes Crash) ---
  const fetchInsight = async (forceRefresh = false) => {
    setLoading(true);
    const cacheKey = `academic-report-${userId}`;
    
    // 1. Check Cache
    if (!forceRefresh) {
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
            try {
                const parsed = JSON.parse(cached);
                // Check if this report is still fresh enough (based on test ID)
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

      // 2. SAFETY CHECK: Ensure response is JSON before parsing
      const contentType = res.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
         const errorText = await res.text();
         console.error("API Error (HTML/Text Response):", errorText.slice(0, 500)); 
         throw new Error(`API returned invalid format (Status: ${res.status}). Check server logs.`);
      }

      const data = await res.json();
      
      if (data.error) {
         if(forceRefresh) toast.error("Could not refresh analysis");
         console.error("API Returned Error:", data.error);
      } else if (!data.empty) {
        setInsight(data);
        localStorage.setItem(cacheKey, JSON.stringify(data));
        if(forceRefresh) toast.success("AI Insights Updated");
      }
    } catch (e: any) {
      console.error("Fetch Logic Error:", e);
      // Only show toast on user-initiated refresh to avoid spamming on load
      if(forceRefresh) toast.error("Unable to load AI insights. Check console.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userId) fetchInsight();
  }, [userId, lastTestId]);

  if (loading) {
    return (
      <div className="w-full h-[400px] bg-white rounded-3xl border border-slate-200 p-8 flex gap-8 animate-pulse">
         <div className="w-1/3 bg-slate-50 rounded-2xl"></div>
         <div className="w-2/3 flex flex-col gap-6">
            <div className="h-12 bg-slate-50 rounded-xl w-3/4"></div>
            <div className="h-24 bg-slate-50 rounded-xl"></div>
            <div className="flex-1 bg-slate-50 rounded-xl"></div>
         </div>
      </div>
    );
  }

  if (!insight) return null;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="bg-white rounded-3xl border border-slate-200 shadow-xl shadow-slate-200/40 overflow-hidden mb-10"
    >
        {/* --- Header --- */}
        <div className="px-8 py-5 border-b border-slate-100 flex justify-between items-center bg-gradient-to-r from-slate-50 to-white">
            <div className="flex items-center gap-4">
                <div className="p-2.5 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-200">
                    <BrainCircuit className="w-5 h-5 text-white" />
                </div>
                <div>
                    <h2 className="text-sm font-black text-slate-800 uppercase tracking-wider">TQPs Intelligence report</h2>
                    <div className="flex items-center gap-2">
                        <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                        <p className="text-xs text-slate-500 font-medium">Real-time AI performance analysis</p>
                    </div>
                </div>
            </div>
            
            <div className="flex items-center gap-3">
                <div className="hidden md:flex items-center gap-2 px-4 py-2 bg-indigo-50 border border-indigo-100 rounded-full shadow-sm">
                    <Trophy className="w-3.5 h-3.5 text-indigo-600" />
                    <span className="text-[11px] font-bold text-indigo-700 uppercase">{insight.studyPersona}</span>
                </div>
                <button 
                    onClick={() => fetchInsight(true)}
                    className="p-2.5 hover:bg-slate-100 rounded-xl text-slate-400 hover:text-indigo-600 transition-all border border-transparent hover:border-slate-200 active:scale-95"
                    title="Regenerate Insights"
                >
                    <RefreshCw className="w-5 h-5" />
                </button>
            </div>
        </div>

        {/* --- Main Content --- */}
        <div className="p-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                
                {/* 1. Score & Standing (Left) */}
                <div className="lg:col-span-4 flex flex-col justify-between space-y-6">
                    <div className="bg-slate-50/50 rounded-3xl border border-slate-100 p-8 flex flex-col items-center justify-center text-center h-full relative overflow-hidden group">
                        <div className="absolute -top-10 -left-10 w-32 h-32 bg-indigo-500/5 rounded-full blur-3xl group-hover:bg-indigo-500/10 transition-colors"></div>
                        <ScoreGauge 
                          grade={insight.grade} 
                          trend={insight.scoreTrend} 
                          predicted={insight.predictedNextScore} 
                        />
                        
                        <div className="mt-8 w-full pt-6 border-t border-slate-200/60">
                            <div className="flex flex-col gap-3">
                                <div className="flex justify-between items-center px-4 py-3 bg-white rounded-2xl border border-slate-100 shadow-sm">
                                    <div className="flex items-center gap-2">
                                        <Activity className="w-4 h-4 text-indigo-500" />
                                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-tighter">Percentile</span>
                                    </div>
                                    <span className="text-sm font-black text-slate-800">{insight.percentileStanding}</span>
                                </div>
                                <div className="flex justify-between items-center px-4 py-3 bg-white rounded-2xl border border-slate-100 shadow-sm">
                                    <div className="flex items-center gap-2">
                                        <Calendar className="w-4 h-4 text-slate-400" />
                                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-tighter">Last Audit</span>
                                    </div>
                                    <span className="text-sm font-black text-slate-800">{new Date().toLocaleDateString()}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* 2. Analysis & Mastery (Right) */}
                <div className="lg:col-span-8 flex flex-col gap-8">
                    
                    {/* Summary Box */}
                    <div className="bg-gradient-to-br from-indigo-900 via-indigo-950 to-blue-950 p-6 rounded-3xl border border-indigo-400/20 relative shadow-2xl shadow-indigo-900/20 overflow-hidden">
                        <div className="absolute top-0 right-0 w-48 h-48 bg-white/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
                        <h3 className="text-xs font-black text-indigo-300 uppercase tracking-widest mb-3 flex items-center gap-2">
                            <Sparkles className="w-4 h-4 fill-indigo-400 text-indigo-400" /> 
                            {insight.headline || "Academic Verdict"}
                        </h3>
                        <p className="text-indigo-50 text-sm font-medium leading-relaxed italic">
                            "{insight.summary}"
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        
                        {/* Mastery Map Column */}
                        <div className="flex flex-col gap-4">
                            <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2 flex items-center gap-2">
                                <Target className="w-3.5 h-3.5" /> Subject Mastery Map
                            </h4>
                            <div className="bg-white rounded-3xl border border-slate-100 p-5 shadow-sm space-y-4">
                                {(insight.masteryMap || []).map((m, i) => (
                                    <div key={i} className="group cursor-default">
                                        <div className="flex justify-between items-center mb-1.5">
                                            <span className="text-xs font-bold text-slate-700">{m.subject}</span>
                                            <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md ${
                                                m.level.toLowerCase() === 'high' ? 'bg-emerald-50 text-emerald-600' :
                                                m.level.toLowerCase() === 'medium' ? 'bg-indigo-50 text-indigo-600' :
                                                'bg-rose-50 text-rose-600'
                                            }`}>
                                                {m.level} Proficiency
                                            </span>
                                        </div>
                                        <div className="h-1.5 w-full bg-slate-50 rounded-full overflow-hidden mb-1">
                                            <motion.div 
                                                initial={{ width: 0 }}
                                                animate={{ width: m.level.toLowerCase() === 'high' ? '90%' : m.level.toLowerCase() === 'medium' ? '60%' : '30%' }}
                                                className={`h-full rounded-full ${
                                                    m.level.toLowerCase() === 'high' ? 'bg-emerald-500' :
                                                    m.level.toLowerCase() === 'medium' ? 'bg-indigo-500' :
                                                    'bg-rose-500'
                                                }`}
                                            />
                                        </div>
                                        <p className="text-[10px] text-slate-400 italic font-medium group-hover:text-indigo-500 transition-colors">
                                            Focus: {m.focusNeeded}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* High Priority Action Plan */}
                        <div className="flex flex-col gap-4">
                            <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2 flex items-center gap-2">
                                <Zap className="w-3.5 h-3.5 text-amber-500" /> Strategic Action Items
                            </h4>
                            <div className="space-y-3">
                                {(insight.actionPlan || []).map((item, i) => (
                                    <div key={i} className="bg-slate-50 hover:bg-white hover:shadow-md transition-all p-4 rounded-2xl border border-slate-100 group relative overflow-hidden">
                                        {item.priority.toLowerCase() === 'high' && (
                                            <div className="absolute top-0 right-0 px-2 py-0.5 bg-rose-500 text-[8px] font-black text-white uppercase rounded-bl-lg tracking-tighter">
                                                High Priority
                                            </div>
                                        )}
                                        <div className="flex items-start gap-3">
                                            <div className="mt-1 flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 text-[10px] font-black">
                                                {i + 1}
                                            </div>
                                            <div className="flex-1">
                                                <h5 className="text-xs font-black text-slate-800 group-hover:text-indigo-600 transition-colors">
                                                    {item.task}
                                                </h5>
                                                <p className="text-[11px] text-slate-500 mt-1 leading-snug font-medium">
                                                    {item.reason}
                                                </p>
                                            </div>
                                            <ArrowRight className="w-3.5 h-3.5 text-slate-300 opacity-0 group-hover:opacity-100 transition-all -translate-x-2 group-hover:translate-x-0" />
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