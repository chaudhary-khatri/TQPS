'use client';

import { useEffect, useState, useMemo } from 'react';
import {
  CircularProgressbarWithChildren,
  buildStyles,
} from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  CheckCircle, 
  XCircle, 
  TrendingUp, 
  Target, 
  Zap, 
  BookOpen, 
  RotateCcw, 
  LayoutDashboard,
  Award,
  AlertCircle,
  Lightbulb,
  Share2,
  Printer,
  BarChart3,
  Filter
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';

// --- Interfaces ---
interface AnalysisItem {
  questionId: number;
  isCorrect: boolean;
  explanation: string;
  topic?: string;
  userAnswer?: string;
  correctAnswer?: string;
}

interface ResultData {
  score: number;
  total: number;
  percentage: number;
  strengths?: string[];
  weaknesses?: string[];
  improvementPlan?: string[];
  passPrediction: string;
  overallComment: string;
  detailedAnalysis?: AnalysisItem[];
  subject?: string;
  university?: string;
  createdAt?: any;
}

export default function ResultFeedback({ testId }: { testId: string }) {
  const router = useRouter();
  const [data, setData] = useState<ResultData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | 'correct' | 'incorrect'>('all');

  useEffect(() => {
    if (!testId) return;

    const fetchResults = async () => {
      try {
        setLoading(true);
        const res = await fetch(`/api/mock-test/result?testId=${testId}`);
        if (!res.ok) throw new Error('Failed to load results');
        const json = await res.json();
        setData(json);
      } catch (err) {
        console.error(err);
        setError('Could not load test results. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    fetchResults();
  }, [testId]);

  // --- Topic Analysis Logic ---
  const topicStats = useMemo(() => {
    if (!data?.detailedAnalysis) return [];
    const stats: Record<string, { total: number; correct: number }> = {};
    
    data.detailedAnalysis.forEach(q => {
        const t = q.topic || 'General Knowledge'; 
        if (!stats[t]) stats[t] = { total: 0, correct: 0 };
        stats[t].total++;
        if (q.isCorrect) stats[t].correct++;
    });

    return Object.entries(stats)
        .map(([name, stat]) => ({
            name,
            score: Math.round((stat.correct / stat.total) * 100),
            total: stat.total,
            correct: stat.correct
        }))
        .sort((a, b) => b.score - a.score); 
  }, [data]);

  // --- Filtered Questions ---
  const filteredQuestions = useMemo(() => {
    if (!data?.detailedAnalysis) return [];
    if (filter === 'correct') return data.detailedAnalysis.filter(q => q.isCorrect);
    if (filter === 'incorrect') return data.detailedAnalysis.filter(q => !q.isCorrect);
    return data.detailedAnalysis;
  }, [data, filter]);

  // --- Helpers ---
  const formatDate = (timestamp: any) => {
    if (!timestamp) return new Date().toLocaleDateString();
    if (typeof timestamp === 'object' && (timestamp.seconds || timestamp._seconds)) {
        const sec = timestamp.seconds ?? timestamp._seconds;
        return new Date(sec * 1000).toLocaleDateString();
    }
    const d = new Date(timestamp);
    return isNaN(d.getTime()) ? new Date().toLocaleDateString() : d.toLocaleDateString();
  };

  const handleShare = async () => {
    if (!data) return;
    const shareData = {
        title: `Test Results: ${data.subject}`,
        text: `I scored ${data.percentage.toFixed(0)}% in ${data.subject}!`,
        url: window.location.href,
    };
    if (navigator.share) {
        try { await navigator.share(shareData); } catch (err) { console.log(err); }
    } else {
        navigator.clipboard.writeText(window.location.href);
        toast.success("Link copied to clipboard!");
    }
  };

  const getGradeTheme = (p: number) => {
    if (p >= 80) return { text: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200', path: '#10b981', glow: 'shadow-emerald-200' };
    if (p >= 60) return { text: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-200', path: '#3b82f6', glow: 'shadow-blue-200' };
    if (p >= 40) return { text: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200', path: '#f59e0b', glow: 'shadow-amber-200' };
    return { text: 'text-rose-600', bg: 'bg-rose-50', border: 'border-rose-200', path: '#f43f5e', glow: 'shadow-rose-200' };
  };

  if (loading) return (
    <div className="min-h-screen flex flex-col justify-center items-center bg-slate-50 px-4">
        <div className="w-20 h-20 relative">
            <div className="absolute inset-0 border-4 border-indigo-100 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-indigo-600 rounded-full border-t-transparent animate-spin"></div>
            <div className="absolute inset-0 flex items-center justify-center">
                <Target className="w-8 h-8 text-indigo-600 animate-pulse" />
            </div>
        </div>
        <h2 className="mt-6 text-lg font-bold text-slate-800 text-center">Analyzing Performance...</h2>
        <p className="text-slate-500 text-sm text-center">Identifying your strengths and weaknesses</p>
    </div>
  );

  if (error || !data) return (
    <div className="min-h-screen flex flex-col justify-center items-center bg-white p-6 text-center">
        <div className="w-20 h-20 bg-rose-50 rounded-full flex items-center justify-center mb-4">
            <AlertCircle className="h-10 w-10 text-rose-500" />
        </div>
        <h2 className="text-xl md:text-2xl font-bold text-slate-900">Oops! Analysis Failed</h2>
        <p className="text-slate-500 mt-2 mb-8 max-w-xs text-sm">{error || "We couldn't retrieve your test data."}</p>
        <button onClick={() => router.push('/dashboard')} className="bg-slate-900 text-white px-8 py-3 rounded-2xl font-semibold shadow-lg hover:bg-slate-800 transition-all">
            Return to Dashboard
        </button>
    </div>
  );

  const theme = getGradeTheme(data.percentage);

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-8 print:bg-white print:pb-0 font-sans">
      
      {/* 1. Dynamic Header */}
      <header className={`relative pt-8 md:pt-12 pb-20 md:pb-32 transition-colors duration-700 print:hidden ${data.passPrediction === 'Pass' ? 'bg-blue-700' : 'bg-blue-900'}`}>
        <div className="absolute inset-0 opacity-20 pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize: '32px 32px' }}></div>
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-blue/20"></div>
        
        <div className="relative max-w-6xl mx-auto px-4 md:px-6">
            <div className="flex justify-between items-center mb-6 md:mb-10">
                <button onClick={() => router.back()} className="flex items-center gap-2 text-white/70 hover:text-white transition-colors bg-white/5 px-3 md:px-4 py-2 rounded-xl backdrop-blur-md border border-white/10">
                    <RotateCcw className="w-4 h-4" /> <span className="text-sm font-medium hidden sm:inline">Back to Tests</span>
                </button>
                <div className="flex gap-2 md:gap-3">
                    <button onClick={() => window.print()} className="p-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-white transition-all"><Printer className="w-5 h-5" /></button>
                    <button onClick={handleShare} className="p-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-white transition-all"><Share2 className="w-5 h-5" /></button>
                </div>
            </div>

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 md:gap-8">
                <div className="space-y-3 md:space-y-4">
                    <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-500/20 text-indigo-200 rounded-lg text-xs font-bold uppercase tracking-widest border border-indigo-400/20">
                        <BookOpen className="w-4 h-4" /> {data.subject}
                    </div>
                    <h1 className="text-3xl md:text-5xl font-extrabold text-white tracking-tight">
                        {data.passPrediction === 'Pass' ? 'Excellent Work! 🎉' : 'Keep Pushing! 💪'}
                    </h1>
                    <p className="text-indigo-100/70 max-w-2xl text-base md:text-lg font-medium leading-relaxed">
                        {data.overallComment}
                    </p>
                </div>
                
                <div className="flex flex-col items-start md:items-end gap-3">
                    <div className="bg-white/5 backdrop-blur-xl border border-white/10 p-4 rounded-2xl flex gap-4 md:gap-6">
                        <div className="text-center">
                            <p className="text-[10px] text-white/40 font-bold uppercase mb-1">Date</p>
                            <p className="text-sm text-white font-semibold">{formatDate(data.createdAt)}</p>
                        </div>
                        <div className="w-px bg-white/10"></div>
                        <div className="text-center">
                            <p className="text-[10px] text-white/40 font-bold uppercase mb-1">Status</p>
                            <p className={`text-sm font-bold ${data.passPrediction === 'Pass' ? 'text-emerald-400' : 'text-rose-400'}`}>
                                {data.passPrediction.toUpperCase()}
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
      </header>

      {/* 2. Main Analytics Content */}
      <main className="max-w-6xl mx-auto px-4 md:px-6 -mt-12 md:-mt-20 relative z-10">
        
        {/* Score Card */}
        <motion.div 
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-3xl md:rounded-[2.5rem] shadow-2xl shadow-slate-200/50 p-6 md:p-10 mb-6 md:mb-10 border border-slate-100 flex flex-col md:flex-row items-center gap-8 md:gap-12"
        >
            <div className="w-36 h-36 md:w-48 md:h-48 flex-shrink-0 relative group">
                <div className={`absolute inset-0 rounded-full blur-2xl opacity-20 group-hover:opacity-40 transition-opacity ${theme.glow}`}></div>
                <CircularProgressbarWithChildren
                    value={data.percentage}
                    styles={buildStyles({
                        pathColor: theme.path,
                        trailColor: '#F1F5F9',
                        strokeLinecap: 'round',
                        pathTransitionDuration: 2,
                    })}
                >
                    <div className="flex flex-col items-center">
                        <span className={`text-4xl md:text-5xl font-black tracking-tighter ${theme.text}`}>{data.percentage.toFixed(0)}%</span>
                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Accuracy</span>
                    </div>
                </CircularProgressbarWithChildren>
                {data.percentage >= 80 && (
                    <div className="absolute -top-2 -right-2 bg-yellow-400 text-yellow-900 p-2.5 rounded-2xl shadow-xl animate-bounce">
                        <Award className="w-5 h-5 md:w-6 md:h-6" />
                    </div>
                )}
            </div>

            <div className="flex-1 w-full grid grid-cols-2 lg:grid-cols-3 gap-3 md:gap-6">
                {[
                    { label: 'Score Breakdown', value: `${data.score} / ${data.total}`, sub: 'Total Marks', icon: Target, color: 'text-indigo-600', bg: 'bg-indigo-50' },
                    { label: 'Performance', value: data.passPrediction, sub: 'Final Verdict', icon: TrendingUp, color: theme.text, bg: theme.bg },
                    { label: 'Institution', value: data.university || 'General', sub: 'Standard Setting', icon: BookOpen, color: 'text-slate-600', bg: 'bg-slate-50' }
                ].map((stat, i) => (
                    <div key={i} className="p-4 md:p-6 rounded-2xl md:rounded-3xl border border-slate-100 bg-white hover:border-indigo-100 transition-colors">
                        <div className={`w-9 h-9 md:w-10 md:h-10 ${stat.bg} ${stat.color} rounded-xl flex items-center justify-center mb-2 md:mb-4`}>
                            <stat.icon className="w-4 h-4 md:w-5 md:h-5" />
                        </div>
                        <p className="text-[10px] md:text-xs text-slate-400 font-bold uppercase mb-1 leading-tight">{stat.label}</p>
                        <p className="text-base md:text-xl font-bold text-slate-800 break-words leading-tight">{stat.value}</p>
                        <p className="text-[10px] md:text-xs text-slate-500 mt-0.5 md:mt-1">{stat.sub}</p>
                    </div>
                ))}
            </div>
        </motion.div>

        {/* Action Buttons - Mobile Only */}
        <div className="md:hidden grid grid-cols-2 gap-3 mb-6">
            <button 
                onClick={() => router.push('/mock-test')}
                className="flex flex-col sm:flex-row items-center justify-center gap-2 px-4 py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl font-bold transition-all shadow-lg shadow-indigo-500/20 active:scale-95"
            >
                <RotateCcw className="w-4 h-4" /> <span className="text-sm">Retake Test</span>
            </button>
            <button 
                onClick={() => router.push('/dashboard')}
                className="flex flex-col sm:flex-row items-center justify-center gap-2 px-4 py-3.5 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl font-bold transition-all shadow-lg active:scale-95"
            >
                <LayoutDashboard className="w-4 h-4" /> <span className="text-sm">Dashboard</span>
            </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-10">
            
            {/* Sidebar: Insights */}
            <div className="lg:col-span-4 space-y-6 md:space-y-8">
                
                {/* Topic Progress */}
                <section className="bg-white rounded-2xl md:rounded-[2rem] border border-slate-100 p-5 md:p-7 shadow-sm">
                    <h3 className="flex items-center gap-2 font-bold text-slate-800 mb-4 md:mb-6 text-base md:text-base">
                        <BarChart3 className="w-5 h-5 text-indigo-500" /> Topic Mastery
                    </h3>
                    <div className="space-y-4 md:space-y-5">
                        {topicStats.map((topic, i) => (
                            <div key={i} className="group">
                                <div className="flex justify-between text-xs font-bold mb-2">
                                    <span className="text-slate-600 group-hover:text-indigo-600 transition-colors truncate pr-2">{topic.name}</span>
                                    <span className="text-slate-400 flex-shrink-0">{topic.score}%</span>
                                </div>
                                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                                    <motion.div 
                                        initial={{ width: 0 }} animate={{ width: `${topic.score}%` }} transition={{ duration: 1, delay: i * 0.1 }}
                                        className={`h-full rounded-full ${topic.score >= 70 ? 'bg-emerald-500' : topic.score >= 40 ? 'bg-amber-400' : 'bg-rose-500'}`} 
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* AI Improvement Card */}
                {data.improvementPlan && (
                    <section className="bg-slate-900 rounded-2xl md:rounded-[2rem] p-5 md:p-7 text-white shadow-xl shadow-indigo-200 relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/20 blur-3xl rounded-full -mr-16 -mt-16"></div>
                        <h3 className="flex items-center gap-2 font-bold mb-4 md:mb-6 relative z-10 text-base md:text-base">
                            <Zap className="w-5 h-5 text-amber-400" /> Growth Plan
                        </h3>
                        <div className="space-y-3 md:space-y-4 relative z-10">
                            {data.improvementPlan.map((step, i) => (
                                <div key={i} className="flex gap-3 md:gap-4 group">
                                    <div className="flex-shrink-0 w-6 h-6 rounded-lg bg-white/10 flex items-center justify-center text-[10px] font-bold border border-white/10 group-hover:bg-indigo-500 transition-colors">
                                        {i + 1}
                                    </div>
                                    <p className="text-sm text-indigo-100/80 leading-relaxed group-hover:text-white transition-colors">{step}</p>
                                </div>
                            ))}
                        </div>
                    </section>
                )}
            </div>

            {/* Main: Question Breakdown */}
            <div className="lg:col-span-8 space-y-4 md:space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 md:gap-4 mb-2 px-1 md:px-2">
                    <h3 className="text-lg md:text-xl font-bold text-slate-800 flex items-center gap-2">
                        <Filter className="w-5 h-5 text-slate-400" /> Review Questions
                    </h3>
                    <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 w-full sm:w-auto">
                        {(['all', 'correct', 'incorrect'] as const).map((f) => (
                            <button
                                key={f}
                                onClick={() => setFilter(f)}
                                className={`flex-1 sm:flex-none px-3 md:px-4 py-1.5 rounded-lg text-xs font-bold transition-all capitalize ${filter === f ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                {f}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="space-y-3 md:space-y-4 min-h-[400px]">
                    <AnimatePresence mode="popLayout">
                        {filteredQuestions.length > 0 ? (
                            filteredQuestions.map((item, index) => (
                                <motion.div 
                                    layout
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.95 }}
                                    key={item.questionId || index} 
                                    className={`group bg-white rounded-2xl md:rounded-3xl border p-4 md:p-6 transition-all hover:shadow-lg hover:shadow-slate-200/50 ${item.isCorrect ? 'border-emerald-100' : 'border-rose-100'}`}
                                >
                                    <div className="flex justify-between items-start mb-4 md:mb-6">
                                        <div className="flex items-center gap-2 md:gap-3 flex-1 min-w-0">
                                            <div className={`w-8 h-8 md:w-10 md:h-10 rounded-xl md:rounded-2xl flex items-center justify-center font-bold text-xs md:text-sm flex-shrink-0 ${item.isCorrect ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                                                {index + 1}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest truncate">Question #{item.questionId}</p>
                                                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                                    <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded whitespace-nowrap ${item.isCorrect ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                                                        {item.isCorrect ? 'Mastered' : 'Review'}
                                                    </span>
                                                    {item.topic && <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded font-bold uppercase truncate max-w-[120px]">{item.topic}</span>}
                                                </div>
                                            </div>
                                        </div>
                                        {item.isCorrect ? <CheckCircle className="w-5 h-5 md:w-6 md:h-6 text-emerald-500 flex-shrink-0" /> : <XCircle className="w-5 h-5 md:w-6 md:h-6 text-rose-500 flex-shrink-0" />}
                                    </div>
                                    
                                    <div className="bg-slate-50 rounded-xl md:rounded-2xl p-4 md:p-5 border border-slate-100">
                                        <div className="flex items-start gap-2 text-slate-400 mb-2">
                                            <Lightbulb className="w-4 h-4 mt-0.5 shrink-0" />
                                            <p className="text-[11px] font-bold uppercase tracking-wider">Analysis & Explanation</p>
                                        </div>
                                        <p className="text-slate-600 text-sm leading-relaxed font-medium">
                                            {item.explanation || "No detailed explanation provided for this question."}
                                        </p>
                                    </div>
                                </motion.div>
                            ))
                        ) : (
                            <div className="flex flex-col items-center justify-center py-16 md:py-20 bg-white rounded-2xl md:rounded-3xl border border-dashed border-slate-200">
                                <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4 text-slate-300">
                                    <Filter className="w-8 h-8" />
                                </div>
                                <p className="text-slate-400 font-medium text-sm">No {filter} questions to display.</p>
                            </div>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </div>
      </main>

      {/* 3. Sticky Action Bar - Desktop Only */}
      <nav className="hidden md:flex fixed bottom-8 left-1/2 -translate-x-1/2 items-center gap-2 bg-slate-900/90 backdrop-blur-xl p-2 rounded-[2rem] shadow-2xl border border-white/10 z-50 print:hidden">
        <button 
            onClick={() => router.push('/mock-test')}
            className="flex items-center gap-2 px-8 py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-[1.5rem] font-bold transition-all shadow-xl shadow-indigo-500/20 active:scale-95"
        >
            <RotateCcw className="w-4 h-4" /> <span>Retake Test</span>
        </button>
        <div className="w-px h-8 bg-white/10 mx-1"></div>
        <button 
            onClick={() => router.push('/dashboard')}
            className="flex items-center gap-2 px-6 py-3.5 text-white/70 hover:text-white hover:bg-white/5 rounded-[1.5rem] font-bold transition-all active:scale-95"
        >
            <LayoutDashboard className="w-4 h-4" /> <span>Dashboard</span>
        </button>
      </nav>
    </div>
  );
}