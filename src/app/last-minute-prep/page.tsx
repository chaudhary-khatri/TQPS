'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { 
  Clock, BookOpen, GraduationCap, School, 
  Sparkles, ArrowRight, AlertCircle, Bookmark, 
  Moon, Sun, Calendar, AlertTriangle, PenTool, CheckCircle, BrainCircuit
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext'; 
import { db } from '@/lib/firebaseConfig';
import { doc, getDoc } from 'firebase/firestore';

// --- Types ---
type AppState = 'input' | 'generating';

// --- Components ---

const GlassCard = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -20 }}
    className={`
      relative overflow-hidden
      bg-white/80 backdrop-blur-xl 
      border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)]
      rounded-2xl md:rounded-3xl 
      p-5 md:p-8
      ${className}
    `}
  >
    {children}
  </motion.div>
);

const SelectionCard = ({ 
  selected, 
  onClick, 
  title, 
  subtitle, 
  icon: Icon,
  color = "blue"
}: { 
  selected: boolean; 
  onClick: () => void; 
  title: string; 
  subtitle?: string; 
  icon: any;
  color?: "blue" | "rose" | "indigo" | "amber"
}) => {
  const colorClasses = {
    blue: selected ? 'border-blue-500 bg-blue-50 text-blue-700' : 'hover:border-blue-200',
    rose: selected ? 'border-rose-500 bg-rose-50 text-rose-700' : 'hover:border-rose-200',
    indigo: selected ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'hover:border-indigo-200',
    amber: selected ? 'border-amber-500 bg-amber-50 text-amber-700' : 'hover:border-amber-200',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`
        flex flex-col items-center justify-center p-3 md:p-4 rounded-xl md:rounded-2xl border-2 transition-all duration-200 w-full h-full text-center
        ${selected ? 'shadow-md transform scale-[1.02]' : 'border-slate-100 bg-white hover:bg-slate-50 text-slate-600'}
        ${colorClasses[color]}
      `}
    >
      <Icon className={`w-5 h-5 md:w-6 md:h-6 mb-1.5 md:mb-2 ${selected ? 'text-current' : 'text-slate-400'}`} />
      <span className="font-bold text-xs md:text-sm">{title}</span>
      {subtitle && <span className="text-[10px] opacity-70 mt-0.5 md:mt-1">{subtitle}</span>}
    </button>
  );
};

// --- Custom "Writing" Animation Loader (Matches Mock Test) ---
const WritingLoader = () => {
  const lineVariants = {
    hidden: { pathLength: 0, opacity: 0 },
    visible: (i: number) => ({
      pathLength: 1,
      opacity: 1,
      transition: {
        pathLength: { type: "spring", duration: 1.5, bounce: 0 },
        opacity: { duration: 0.01 },
        delay: i * 0.5, 
        repeat: Infinity,
        repeatDelay: 2, 
        repeatType: "loop" as const
      }
    })
  };

  return (
    <div className="relative w-32 h-32 mx-auto">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="absolute inset-0 bg-white rounded-xl shadow-xl border border-slate-100 flex items-center justify-center overflow-hidden"
      >
        <svg width="80" height="80" viewBox="0 0 100 100" className="opacity-80">
           <rect x="10" y="10" width="30" height="8" rx="2" fill="#E2E8F0" />
           {[0, 1, 2].map(i => (
             <motion.path 
               key={i}
               d={`M 10 ${30 + i * 15} H ${i === 2 ? 70 : 90}`} 
               stroke="#94A3B8" 
               strokeWidth="4" 
               strokeLinecap="round" 
               fill="transparent"
               variants={lineVariants}
               initial="hidden"
               animate="visible"
               custom={i}
             />
           ))}
           <motion.circle 
             cx="0" cy="0" r="3" fill="#6366F1"
             animate={{
               x: [10, 90, 10, 90, 10, 70],
               y: [30, 30, 45, 45, 60, 60],
               opacity: [1, 1, 1, 1, 1, 0]
             }}
             transition={{ duration: 4.5, ease: "easeInOut", repeat: Infinity, repeatDelay: 0.5 }}
           />
        </svg>
      </motion.div>
      <motion.div 
         animate={{ y: [0, -5, 0], opacity: [0.5, 1, 0.5] }} 
         transition={{ duration: 2, repeat: Infinity }}
         className="absolute -right-2 -top-2 bg-indigo-100 p-1.5 rounded-full border border-indigo-200"
      >
         <PenTool className="w-4 h-4 text-indigo-600" />
      </motion.div>
    </div>
  );
};

interface PrepFormData {
  university: string;
  college: string;
  course: string;
  subject: string;
  semester: string;
  timeAvailable: string;
}

export default function LastMinutePrepPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [appState, setAppState] = useState<AppState>('input');
  
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [error, setError] = useState('');
  const [loadingText, setLoadingText] = useState("Analyzing syllabus...");
  
  const [formData, setFormData] = useState<PrepFormData>({
    university: '',
    college: '',
    course: '',
    subject: '',
    semester: '',
    timeAvailable: '1_night'
  });

  // --- Fetch Profile ---
  useEffect(() => {
    const fetchUserProfile = async () => {
      if (!user) return;
      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
          const data = userDoc.data();
          if (data.academic) {
            setFormData(prev => ({
              ...prev,
              university: data.academic.university || '',
              college: data.academic.college || '',
              course: data.academic.course || ''
            }));
          }
        }
      } catch (err) {
        console.error("Profile Error", err);
      } finally {
        setLoadingProfile(false);
      }
    };
    fetchUserProfile();
  }, [user]);

  // --- Loading Text Animation ---
  useEffect(() => {
    if (appState === 'generating') {
      const texts = [
        "Analyzing past trends...", 
        "Finding critical topics...", 
        `Optimizing for ${formData.timeAvailable.replace('_', ' ')}...`,
        "Building your survival guide..."
      ];
      let i = 0;
      const interval = setInterval(() => {
        setLoadingText(texts[i % texts.length]);
        i++;
      }, 2000); 
      return () => clearInterval(interval);
    }
  }, [appState, formData.timeAvailable]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
        setError("Please login to use this feature.");
        return;
    }
    
    setAppState('generating');
    setError('');

    try {
      // ✅ Now sending userId as required by the new Credit System
      const payload = { ...formData, userId: user.uid };
      
      const response = await fetch('/api/last-minute-prep/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      
      if (!response.ok) {
          // If limit reached, show specific error
          if (data.isLimitReached) {
              throw new Error(data.error || "Limit reached");
          }
          throw new Error(data.error || 'Failed to generate');
      }
      
      if (data.id) {
        router.push(`/last-minute-prep/result/${data.id}`);
      }
    } catch (err: any) {
      console.error("Generation error:", err);
      setError(err.message || "Something went wrong.");
      setAppState('input'); // Go back to input on error
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  return (
    // Changed: flex-col and padding adjustments for mobile scrollability
    <div className="min-h-screen relative font-sans text-slate-800 flex flex-col items-center md:justify-center pt-8 pb-10 px-4 md:p-4">
      
      {/* Background Ambience */}
      <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-blue-300/20 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-purple-300/20 blur-[120px]" />
        <div className="absolute top-[40%] left-[40%] w-[20%] h-[20%] rounded-full bg-indigo-300/10 blur-[100px]" />
      </div>

      <div className="w-full max-w-3xl">
        <AnimatePresence mode="wait">
          
          {/* STATE: GENERATING */}
          {appState === 'generating' && (
            <motion.div 
              key="generating"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex flex-col items-center justify-center py-20 text-center"
            >
              <div className="mb-10">
                <WritingLoader />
              </div>
              
              <h3 className="text-2xl font-bold text-slate-800 mb-2">Exam Rescue AI</h3>
              <motion.p 
                  key={loadingText}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-slate-500 font-medium min-h-[24px]"
              >
                {loadingText}
              </motion.p>
            </motion.div>
          )}

          {/* STATE: INPUT FORM */}
          {appState === 'input' && (
            <GlassCard key="input">
              {/* Header */}
              <div className="flex items-center justify-between mb-6 md:mb-8">
                <div>
                   <h1 className="text-xl md:text-3xl font-bold text-slate-900 flex items-center gap-2">
                     <Sparkles className="w-5 h-5 md:w-6 md:h-6 text-indigo-500 fill-current" />
                     Last Minute Prep
                   </h1>
                   <p className="text-sm md:text-base text-slate-500 mt-1">AI-Powered Exam Strategy & Roadmap.</p>
                </div>
                <div className="hidden md:block">
                   <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center border border-indigo-100">
                      <BrainCircuit className="w-6 h-6 text-indigo-600" />
                   </div>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6 md:space-y-8">
                
                {/* Personalization Context */}
                <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-100 rounded-xl md:rounded-2xl p-3 md:p-4 flex items-start gap-3 md:gap-4">
                  <div className="bg-white p-2 rounded-lg md:rounded-xl shadow-sm flex-shrink-0">
                    <GraduationCap className="w-5 h-5 md:w-6 md:h-6 text-indigo-600" />
                  </div>
                  <div>
                    <h3 className="text-xs md:text-sm font-bold text-indigo-900">Student Profile</h3>
                    {loadingProfile ? (
                        <div className="h-4 w-32 md:w-48 bg-indigo-200/50 rounded animate-pulse mt-1"></div>
                    ) : (
                        <p className="text-xs md:text-sm text-indigo-700 mt-0.5 leading-relaxed">
                            Generating strategy for <strong>{formData.course || "General"}</strong> at <strong>{formData.university || "University"}</strong>.
                        </p>
                    )}
                  </div>
                </div>

                {/* Section 1: Academic Details */}
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5 md:space-y-2">
                      <label className="text-sm font-bold text-slate-700">Subject Name</label>
                      <div className="relative group">
                        <BookOpen className="absolute left-3.5 top-3.5 w-5 h-5 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                        <input 
                          name="subject"
                          value={formData.subject}
                          onChange={handleChange}
                          placeholder="e.g. Computer Networks"
                          // text-base used to prevent iOS zoom
                          className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none transition-all font-medium text-base md:text-sm"
                          required
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5 md:space-y-2">
                        <label className="text-sm font-bold text-slate-700">Semester</label>
                        <div className="relative">
                            <select
                                name="semester"
                                value={formData.semester}
                                onChange={handleChange}
                                className="w-full px-4 py-3 pl-4 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none transition-all appearance-none font-medium cursor-pointer text-base md:text-sm"
                                required
                            >
                                <option value="" disabled>Select Semester</option>
                                {[1,2,3,4,5,6,7,8].map(n => (
                                    <option key={n} value={n}>Semester {n}</option>
                                ))}
                            </select>
                            <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                <ArrowRight size={16} className="rotate-90" />
                            </div>
                        </div>
                    </div>
                  </div>
                  
                  {/* Hidden/Auto-filled fields (University/Course) */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5 md:space-y-2">
                         <label className="text-sm font-bold text-slate-700">University or Board</label>
                         <div className="relative group">
                            <School className="absolute left-3.5 top-3.5 w-5 h-5 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                            <input 
                                name="university"
                                value={formData.university}
                                onChange={handleChange}
                                placeholder="e.g. Mumbai University"
                                className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none transition-all font-medium text-base md:text-sm"
                                required
                            />
                         </div>
                      </div>
                      <div className="space-y-1.5 md:space-y-2">
                         <label className="text-sm font-bold text-slate-700">Course or Class</label>
                         <div className="relative group">
                            <Bookmark className="absolute left-3.5 top-3.5 w-5 h-5 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                            <input 
                                name="course"
                                value={formData.course}
                                onChange={handleChange}
                                placeholder="e.g. B.Tech"
                                className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 outline-none transition-all font-medium text-base md:text-sm"
                                required
                            />
                         </div>
                      </div>
                  </div>
                </div>

                <div className="h-px bg-slate-100" />

                {/* Section 2: Time Available Selector */}
                <div className="space-y-3">
                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                        <Clock size={16} className="text-indigo-500" /> Time Remaining
                    </label>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-3">
                        <SelectionCard 
                            title="Panic Mode" 
                            subtitle="< 5 Hours"
                            icon={AlertTriangle} 
                            color="rose"
                            selected={formData.timeAvailable === '4_hours'} 
                            onClick={() => setFormData(prev => ({ ...prev, timeAvailable: '4_hours' }))} 
                        />
                        <SelectionCard 
                            title="1 Night" 
                            subtitle="Standard"
                            icon={Moon} 
                            color="indigo"
                            selected={formData.timeAvailable === '1_night'} 
                            onClick={() => setFormData(prev => ({ ...prev, timeAvailable: '1_night' }))} 
                        />
                        <SelectionCard 
                            title="2 Days" 
                            subtitle="Balanced"
                            icon={Sun} 
                            color="amber"
                            selected={formData.timeAvailable === '2_days'} 
                            onClick={() => setFormData(prev => ({ ...prev, timeAvailable: '2_days' }))} 
                        />
                        <SelectionCard 
                            title="1 Week" 
                            subtitle="Detailed"
                            icon={Calendar} 
                            color="blue"
                            selected={formData.timeAvailable === '1_week'} 
                            onClick={() => setFormData(prev => ({ ...prev, timeAvailable: '1_week' }))} 
                        />
                    </div>
                </div>

                {error && (
                  <div className="p-4 bg-rose-50 text-rose-600 text-sm rounded-xl flex items-center gap-3 border border-rose-100 animate-in slide-in-from-top-2">
                    <AlertCircle className="w-5 h-5 flex-shrink-0" />
                    {error}
                  </div>
                )}

                <button 
                  type="submit"
                  className="w-full py-3.5 md:py-4 bg-blue-900 text-white rounded-xl md:rounded-2xl font-bold text-base md:text-lg hover:bg-slate-800 hover:shadow-xl hover:shadow-slate-900/20 transition-all active:scale-[0.98] flex items-center justify-center gap-2 group"
                >
                  <Sparkles className="w-5 h-5 group-hover:-translate-y-1 transition-transform text-amber-400" />
                  Generate Roadmap
                </button>
              </form>
            </GlassCard>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}