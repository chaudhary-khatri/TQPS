'use client';

import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { 
  Calendar, 
  CheckCircle, 
  XCircle, 
  ArrowRight, 
  Award, 
  Clock, 
  BarChart3, 
  ChevronRight,
  Search,
  Filter,
  ArrowUpDown,
  SlidersHorizontal
} from 'lucide-react';

interface TestRecord {
  id: string;
  subject: string;
  createdAt: string; 
  score?: number;         
  totalQuestions?: number;
  percentage?: number;    
  status: string;
  university?: string;
  passPrediction?: string;
}

export default function HistoryList({ tests }: { tests: TestRecord[] }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); // all, completed, pending, passed, failed
  const [sortBy, setSortBy] = useState('date-desc'); // date-desc, date-asc, score-desc, score-asc

  // --- Logic: Filter & Sort ---
  const processedTests = useMemo(() => {
    let result = [...tests];

    // 1. Search
    if (searchTerm) {
      const lowerTerm = searchTerm.toLowerCase();
      result = result.filter(t => 
        t.subject.toLowerCase().includes(lowerTerm) || 
        t.university?.toLowerCase().includes(lowerTerm)
      );
    }

    // 2. Filter
    if (filterStatus !== 'all') {
      result = result.filter(t => {
        const percentage = t.percentage || 0;
        const isPassed = percentage >= 40;
        const isCompleted = t.status === 'completed';

        if (filterStatus === 'completed') return isCompleted;
        if (filterStatus === 'pending') return !isCompleted;
        if (filterStatus === 'passed') return isCompleted && isPassed;
        if (filterStatus === 'failed') return isCompleted && !isPassed;
        return true;
      });
    }

    // 3. Sort
    result.sort((a, b) => {
      // Helper for date parsing (Handling localized strings roughly)
      const dateA = new Date(a.createdAt).getTime();
      const dateB = new Date(b.createdAt).getTime();
      const scoreA = a.percentage || 0;
      const scoreB = b.percentage || 0;

      switch (sortBy) {
        case 'date-asc': return dateA - dateB;
        case 'score-desc': return scoreB - scoreA;
        case 'score-asc': return scoreA - scoreB;
        case 'date-desc': default: return dateB - dateA;
      }
    });

    return result;
  }, [tests, searchTerm, filterStatus, sortBy]);

  // --- Stats Calculation ---
  const stats = useMemo(() => {
    const completed = processedTests.filter(t => t.status === 'completed');
    const avgScore = completed.length > 0 
      ? (completed.reduce((acc, curr) => acc + (curr.percentage || 0), 0) / completed.length).toFixed(0) 
      : 0;
    return { count: processedTests.length, avg: avgScore };
  }, [processedTests]);

  // --- Empty State (No Data at all) ---
  if (tests.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 bg-white/50 backdrop-blur-xl rounded-3xl border border-dashed border-slate-300 text-center px-6">
        <div className="h-20 w-20 bg-slate-100 rounded-full flex items-center justify-center mb-6 shadow-sm">
            <Clock className="h-10 w-10 text-slate-400" />
        </div>
        <h2 className="text-2xl font-bold text-slate-800 mb-2">No tests taken yet</h2>
        <p className="text-slate-500 mb-8 max-w-md">
          Challenge yourself with AI-generated mock tests tailored to your curriculum.
        </p>
        <Link 
          href="/mock-test" 
          className="group flex items-center gap-2 bg-slate-900 text-white px-8 py-3.5 rounded-xl font-bold hover:bg-slate-800 transition-all shadow-xl shadow-slate-200 hover:shadow-2xl hover:-translate-y-0.5"
        >
          Start Your First Test <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      
      {/* --- Controls Toolbar --- */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 flex flex-col md:flex-row gap-4 items-center justify-between">
        
        {/* Search */}
        <div className="relative w-full md:w-auto md:flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input 
            type="text" 
            placeholder="Search subjects..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 outline-none transition-all text-sm font-medium"
          />
        </div>

        {/* Filters & Sort */}
        <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
          
          {/* Status Filter */}
          <div className="relative group">
            <select 
              value={filterStatus} 
              onChange={(e) => setFilterStatus(e.target.value)}
              className="appearance-none pl-9 pr-8 py-2.5 rounded-xl border border-slate-200 bg-white hover:border-indigo-300 focus:ring-2 focus:ring-indigo-100 outline-none text-sm font-bold text-slate-700 cursor-pointer transition-all min-w-[140px]"
            >
              <option value="all">All Status</option>
              <option value="completed">Completed</option>
              <option value="pending">Pending</option>
              <option value="passed">Passed</option>
              <option value="failed">Failed</option>
            </select>
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 group-hover:text-indigo-500 transition-colors pointer-events-none" />
          </div>

          {/* Sort By */}
          <div className="relative group">
            <select 
              value={sortBy} 
              onChange={(e) => setSortBy(e.target.value)}
              className="appearance-none pl-9 pr-8 py-2.5 rounded-xl border border-slate-200 bg-white hover:border-indigo-300 focus:ring-2 focus:ring-indigo-100 outline-none text-sm font-bold text-slate-700 cursor-pointer transition-all min-w-[150px]"
            >
              <option value="date-desc">Newest First</option>
              <option value="date-asc">Oldest First</option>
              <option value="score-desc">Highest Score</option>
              <option value="score-asc">Lowest Score</option>
            </select>
            <ArrowUpDown className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 group-hover:text-indigo-500 transition-colors pointer-events-none" />
          </div>
        </div>
      </div>

      {/* --- Mini Stats Bar --- */}
      <div className="flex items-center gap-6 px-2">
        <div className="text-sm text-slate-500 font-medium">
          Showing <span className="text-slate-900 font-bold">{stats.count}</span> results
        </div>
        {stats.count > 0 && filterStatus !== 'pending' && (
           <div className="text-sm text-slate-500 font-medium flex items-center gap-2">
              <div className="h-4 w-px bg-slate-300"></div>
              Average Score: <span className="text-indigo-600 font-bold">{stats.avg}%</span>
           </div>
        )}
      </div>

      {/* --- List Grid --- */}
      <motion.div layout className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence>
          {processedTests.length > 0 ? (
            processedTests.map((test) => {
              // Safe Data Access
              const percentage = typeof test.percentage === 'number' ? test.percentage : 0;
              const score = typeof test.score === 'number' ? test.score : 0;
              const total = test.totalQuestions || 0;
              const isPassed = percentage >= 40; 
              const isCompleted = test.status === 'completed';

              return (
                  <motion.div
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.2 }}
                    key={test.id}
                    className="group flex flex-col bg-white/80 backdrop-blur-md rounded-2xl p-5 border border-slate-200/60 shadow-sm hover:shadow-xl hover:shadow-indigo-500/5 transition-all duration-300"
                  >
                    {/* Header: Date & Status */}
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 bg-slate-50 px-2.5 py-1 rounded-lg">
                        <Calendar className="h-3.5 w-3.5" />
                        {test.createdAt}
                      </div>
                      
                      {isCompleted ? (
                          <span className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide border ${
                              isPassed 
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-100' 
                              : 'bg-rose-50 text-rose-700 border-rose-100'
                          }`}>
                              {isPassed ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                              {isPassed ? 'Passed' : 'Failed'}
                          </span>
                      ) : (
                          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide bg-amber-50 text-amber-700 border border-amber-100">
                              <Clock className="w-3 h-3" /> Pending
                          </span>
                      )}
                    </div>

                    {/* Body: Title & Context */}
                    <div className="mb-6 flex-grow">
                      <h3 className="font-bold text-lg text-slate-800 mb-1 line-clamp-1 group-hover:text-indigo-600 transition-colors" title={test.subject}>
                        {test.subject || "Untitled Test"}
                      </h3>
                      <p className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
                          <Award className="h-3.5 w-3.5 text-slate-400" />
                          {test.university || 'General Curriculum'}
                      </p>
                    </div>

                    {/* Footer: Stats & Action */}
                    <div className="pt-4 border-t border-slate-100 mt-auto">
                      <div className="flex items-center justify-between mb-4">
                          
                          {/* Score Stat */}
                          <div>
                              <p className="text-[10px] font-bold uppercase text-slate-400 mb-0.5">Score</p>
                              <div className="flex items-baseline gap-1">
                                  <span className="text-xl font-bold text-slate-800">
                                      {isCompleted ? score : '-'}
                                  </span>
                                  <span className="text-xs text-slate-400 font-medium">/ {total}</span>
                              </div>
                          </div>

                          {/* Percentage Stat */}
                          <div className="text-right">
                              <p className="text-[10px] font-bold uppercase text-slate-400 mb-0.5">Result</p>
                              <div className={`flex items-center gap-1 font-bold text-lg ${
                                  !isCompleted ? 'text-slate-300' :
                                  percentage >= 80 ? 'text-emerald-600' : 
                                  percentage >= 50 ? 'text-indigo-600' : 'text-rose-600'
                              }`}>
                                  {isCompleted && <BarChart3 className="w-4 h-4" />}
                                  {isCompleted ? `${percentage.toFixed(0)}%` : '--'}
                              </div>
                          </div>
                      </div>

                      {/* Action Button */}
                      {isCompleted ? (
                          <Link
                            href={`/test-result/${test.id}`}
                            className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-slate-50 text-slate-700 text-xs font-bold border border-slate-200 hover:bg-slate-100 hover:border-slate-300 transition-all active:scale-[0.98]"
                          >
                            View Analysis <ChevronRight className="h-3.5 w-3.5" />
                          </Link>
                      ) : (
                          <Link
                            href={`/test/attempt/${test.id}`} 
                            className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-amber-50 text-amber-700 text-xs font-bold border border-amber-200 hover:bg-amber-100 transition-all active:scale-[0.98]"
                          >
                            Continue Test <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                      )}
                    </div>
                  </motion.div>
              );
            })
          ) : (
            <div className="col-span-full py-12 flex flex-col items-center justify-center text-center bg-white/40 rounded-3xl border border-dashed border-slate-300">
               <SlidersHorizontal className="h-10 w-10 text-slate-300 mb-3" />
               <p className="text-slate-500 font-medium">No tests found matching your filters.</p>
               <button 
                 onClick={() => { setSearchTerm(''); setFilterStatus('all'); }}
                 className="mt-3 text-indigo-600 text-sm font-bold hover:underline"
               >
                 Clear all filters
               </button>
            </div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}