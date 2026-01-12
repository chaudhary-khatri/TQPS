'use client';

import { useEffect, useState, useMemo } from 'react';
import {
  CircularProgressbarWithChildren,
  buildStyles,
} from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  CheckCircle, XCircle, TrendingUp, Target, 
  Zap, BookOpen, RotateCcw, LayoutDashboard,
  Award, AlertCircle, Lightbulb, Share2,
  Printer, BarChart3, Filter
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
    if (p >= 80) return { text: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', path: '#047857' };
    if (p >= 60) return { text: 'text-blue-700', bg: 'bg-blue-50', border: 'border-blue-200', path: '#1d4ed8' };
    if (p >= 40) return { text: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', path: '#b45309' };
    return { text: 'text-rose-700', bg: 'bg-rose-50', border: 'border-rose-200', path: '#be123c' };
  };

  if (loading) return (
    <div className="min-h-screen flex flex-col justify-center items-center bg-slate-50 px-4">
        <div className="w-16 h-16 relative">
            <div className="absolute inset-0 border-4 border-slate-200 rounded-full"></div>
            <div className="absolute inset-0 border-4 border-indigo-600 rounded-full border-t-transparent animate-spin"></div>
        </div>
        <h2 className="mt-6 text-base font-semibold text-slate-800 text-center uppercase tracking-widest">Generating Report</h2>
    </div>
  );

  if (error || !data) return (
    <div className="min-h-screen flex flex-col justify-center items-center bg-white p-6 text-center">
        <div className="w-16 h-16 bg-rose-50 rounded-2xl flex items-center justify-center mb-4 border border-rose-100">
            <AlertCircle className="h-8 w-8 text-rose-600" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">Analysis Failed</h2>
        <p className="text-slate-500 mt-2 mb-8 max-w-xs text-sm">{error || "Data retrieval error."}</p>
        <button onClick={() => router.push('/dashboard')} className="bg-slate-900 text-white px-6 py-3 rounded-xl font-medium shadow-lg active:scale-95 transition-transform">
            Return to Dashboard
        </button>
    </div>
  );

  const theme = getGradeTheme(data.percentage);

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-12 print:bg-white print:pb-0 font-sans">
      
      {/* 1. Professional Header */}
      <header className={`relative pt-6 pb-16 md:pt-12 md:pb-32 transition-colors duration-700 print:hidden ${data.passPrediction === 'Pass' ? 'bg-blue-800' : 'bg-blue-900'}`}>
        <div className="absolute inset-0 bg-blue-800 opacity-10"></div>
        
        <div className="relative max-w-6xl mx-auto px-4 md:px-6">
            <div className="flex justify-between items-center mb-6">
                <button onClick={() => router.back()} className="flex items-center gap-2 text-white/70 hover:text-white transition-colors">
                    <div className="bg-white/10 p-2 rounded-lg backdrop-blur-sm">
                         <RotateCcw className="w-4 h-4" /> 
                    </div>
                    <span className="text-sm font-medium hidden sm:inline">Back</span>
                </button>
                <div className="flex gap-2">
                    <button onClick={() => window.print()} className="p-2 bg-white/10 hover:bg-white/20 rounded-lg text-white transition-all"><Printer className="w-4 h-4" /></button>
                    <button onClick={handleShare} className="p-2 bg-white/10 hover:bg-white/20 rounded-lg text-white transition-all"><Share2 className="w-4 h-4" /></button>
                </div>
            </div>

            <div className="space-y-2 md:space-y-4">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-white/10 text-white/90 rounded text-[10px] md:text-xs font-bold uppercase tracking-widest border border-white/10">
                    <BookOpen className="w-3 h-3" /> {data.subject}
                </div>
                <h1 className="text-2xl md:text-4xl font-bold text-white tracking-tight leading-tight">
                    Performance Report
                </h1>
                <p className="text-slate-300 max-w-2xl text-sm md:text-lg leading-relaxed">
                    {data.overallComment}
                </p>
            </div>
        </div>
      </header>

      {/* 2. Main Analytics Content */}
      <main className="max-w-6xl mx-auto px-4 md:px-6 -mt-8 md:-mt-16 relative z-10">
        
        {/* Score Card */}
        <motion.div 
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl md:rounded-3xl shadow-xl shadow-slate-200/50 p-5 md:p-8 mb-6 border border-slate-100 flex flex-col md:flex-row items-center gap-6 md:gap-12"
        >
            <div className="w-32 h-32 md:w-40 md:h-40 flex-shrink-0 relative">
                <CircularProgressbarWithChildren
                    value={data.percentage}
                    styles={buildStyles({
                        pathColor: theme.path,
                        trailColor: '#F1F5F9',
                        strokeLinecap: 'butt',
                        pathTransitionDuration: 1.5,
                    })}
                >
                    <div className="flex flex-col items-center">
                        <span className={`text-3xl md:text-4xl font-bold tracking-tighter ${theme.text}`}>{data.percentage.toFixed(0)}%</span>
                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Accuracy</span>
                    </div>
                </CircularProgressbarWithChildren>
            </div>

            <div className="flex-1 w-full grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
                {[
                    { label: 'Score', value: `${data.score}/${data.total}`, icon: Target },
                    { label: 'Result', value: data.passPrediction, icon: Award },
                    { label: 'Institution', value: data.university || 'General', icon: BookOpen },
                    { label: 'Date', value: formatDate(data.createdAt), icon: BarChart3 }
                ].map((stat, i) => (
                    <div key={i} className="p-3 md:p-5 rounded-xl border border-slate-100 bg-slate-50/50">
                        <div className="flex items-center gap-2 mb-2 text-slate-400">
                             <stat.icon className="w-3 h-3" />
                             <p className="text-[10px] font-bold uppercase tracking-wider">{stat.label}</p>
                        </div>
                        <p className="text-sm md:text-lg font-bold text-slate-800 truncate">{stat.value}</p>
                    </div>
                ))}
            </div>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8">
            
            {/* Sidebar: Insights */}
            <div className="lg:col-span-4 space-y-6">
                <section className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
                    <h3 className="flex items-center gap-2 font-bold text-slate-800 mb-4 text-sm uppercase tracking-wide">
                        <BarChart3 className="w-4 h-4 text-slate-500" /> Topic Mastery
                    </h3>
                    <div className="space-y-4">
                        {topicStats.map((topic, i) => (
                            <div key={i}>
                                <div className="flex justify-between text-xs font-semibold mb-1.5">
                                    <span className="text-slate-700 truncate pr-2">{topic.name}</span>
                                    <span className="text-slate-500">{topic.score}%</span>
                                </div>
                                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                    <motion.div 
                                        initial={{ width: 0 }} animate={{ width: `${topic.score}%` }} transition={{ duration: 1, delay: i * 0.1 }}
                                        className={`h-full rounded-full ${topic.score >= 70 ? 'bg-emerald-500' : topic.score >= 40 ? 'bg-amber-400' : 'bg-rose-500'}`} 
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {data.improvementPlan && (
                    <section className="bg-blue-900 rounded-2xl p-6 text-white relative overflow-hidden">
                        
                        {/* Instructive Visual: Spaced Repetition / Forgetting Curve. */}
                        

                        <h3 className="flex items-center gap-2 font-bold mb-4 relative z-10 text-sm uppercase tracking-wide">
                            <Zap className="w-4 h-4 text-amber-400 fill-amber-300" /> AI Improvement Plan For You :-
                        </h3>
                        <div className="space-y-3 relative z-10">
                            {data.improvementPlan.map((step, i) => (
                                <div key={i} className="flex gap-3 items-start">
                                    <span className="flex-shrink-0 w-5 h-5 rounded bg-white/10 flex items-center justify-center text-[10px] font-bold text-white/70 mt-0.5">
                                        {i + 1}
                                    </span>
                                    <p className="text-xs md:text-sm text-slate-300 leading-relaxed">{step}</p>
                                </div>
                            ))}
                        </div>
                    </section>
                )}
            </div>

            {/* Main: Question Review */}
            <div className="lg:col-span-8 space-y-4">
                <div className="flex items-center justify-between gap-4 bg-white p-2 rounded-xl border border-slate-100 shadow-sm sticky top-2 z-20 md:static">
                    <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2 px-2">
                        <Filter className="w-4 h-4 text-slate-400" /> <span className="hidden sm:inline">Review Questions</span>
                    </h3>
                    <div className="flex gap-1 overflow-x-auto no-scrollbar max-w-full">
                        {(['all', 'correct', 'incorrect'] as const).map((f) => (
                            <button
                                key={f}
                                onClick={() => setFilter(f)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all capitalize whitespace-nowrap ${filter === f ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-50'}`}
                            >
                                {f}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="space-y-3 min-h-[400px]">
                    <AnimatePresence mode="popLayout">
                        {filteredQuestions.length > 0 ? (
                            filteredQuestions.map((item, index) => (
                                <motion.div 
                                    layout
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    key={item.questionId || index} 
                                    className={`bg-white rounded-xl border p-4 ${item.isCorrect ? 'border-emerald-100' : 'border-rose-100'}`}
                                >
                                    <div className="flex justify-between items-start mb-3">
                                        <div className="flex items-center gap-3">
                                            <div className={`w-6 h-6 rounded flex items-center justify-center font-bold text-xs ${item.isCorrect ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                                                {index + 1}
                                            </div>
                                            <div className="flex flex-col">
                                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Question {item.questionId}</span>
                                                {item.topic && <span className="text-xs font-semibold text-slate-700">{item.topic}</span>}
                                            </div>
                                        </div>
                                        {item.isCorrect ? <CheckCircle className="w-5 h-5 text-emerald-500" /> : <XCircle className="w-5 h-5 text-rose-500" />}
                                    </div>
                                    
                                    <div className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                                        <div className="flex items-center gap-2 mb-1">
                                            <Lightbulb className="w-3 h-3 text-amber-500" />
                                            <p className="text-[10px] font-bold text-slate-500 uppercase">Analysis</p>
                                        </div>
                                        <p className="text-slate-700 text-sm leading-relaxed">
                                            {item.explanation || "No detailed explanation available."}
                                        </p>
                                    </div>
                                </motion.div>
                            ))
                        ) : (
                            <div className="flex flex-col items-center justify-center py-16 bg-white rounded-xl border border-dashed border-slate-200">
                                <p className="text-slate-400 font-medium text-sm">No questions found.</p>
                            </div>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </div>

        {/* 3. NEW: Inline Bottom Actions (Replaces Floating Toggle) */}
        <div className="mt-12 mb-8 grid grid-cols-1 sm:grid-cols-2 gap-4 print:hidden">
            <button
                onClick={() => router.push('/mock-test')}
                className="group relative flex items-center justify-center gap-3 px-6 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-2xl font-bold shadow-lg shadow-blue-500/25 active:scale-[0.98] transition-all"
            >
                <RotateCcw className="w-5 h-5 group-hover:-rotate-180 transition-transform duration-500" />
                <span>Retake Test</span>
            </button>

            <button
                onClick={() => router.push('/dashboard')}
                className="group flex items-center justify-center gap-3 px-6 py-4 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-2xl font-bold shadow-sm active:scale-[0.98] transition-all"
            >
                <LayoutDashboard className="w-5 h-5 text-slate-400 group-hover:text-slate-600 transition-colors" />
                <span>Go to Dashboard</span>
            </button>
        </div>

      </main>
    </div>
  );
}