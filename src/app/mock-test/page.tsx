'use client';

import { useState, useEffect, Suspense } from "react";
import {
  AlertCircle, CheckCircle, BookOpen,
  Clock, GraduationCap, Sparkles, BrainCircuit,
  Target, BarChart3, Play, Zap, FileText, Rocket, PenTool,
  ChevronLeft, Check, Timer, School
} from "lucide-react";
import TestAttemptForm from "@/components/mockTest/TestAttemptForm";
import { auth, db } from '@/lib/firebaseConfig';
import { doc, getDoc } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";

// --- Types ---
type AppState = 'input' | 'generating' | 'ready' | 'attempting';
type Step = 0 | 1 | 2; // 0: Subject, 1: Difficulty/Qs, 2: Time

// --- Components ---

const GlassCard = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <motion.div
    className={`
      relative overflow-hidden
      bg-white/90 backdrop-blur-2xl 
      border border-white/60 shadow-[0_8px_30px_rgb(0,0,0,0.08)]
      rounded-3xl p-6 md:p-8 w-full max-w-lg mx-auto
      ${className}
    `}
  >
    {children}
  </motion.div>
);

const ProgressBar = ({ step, totalSteps }: { step: number; totalSteps: number }) => {
  const progress = ((step + 1) / totalSteps) * 100;
  return (
    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden mb-6">
      <motion.div 
        initial={{ width: 0 }}
        animate={{ width: `${progress}%` }}
        transition={{ duration: 0.5, type: "spring" }}
        className="h-full bg-gradient-to-r from-blue-700 via-indigo-600 to-purple-600 rounded-full"
      />
    </div>
  );
};

// NEW: Personalization Banner Component
interface PersonalizationProps {
  university?: string;
  course?: string;
  isLoading?: boolean;
}

const PersonalizationBanner = ({ 
  university = "General University", 
  course = "Standard Curriculum",
  isLoading = false
}: PersonalizationProps) => {
  
  const [loadingStep, setLoadingStep] = useState(0);
  const loadingTexts = [
    `Analyzing syllabus for ${course}...`,
    "Reviewing past year trends...",
    `Calibrating difficulty for ${university} standards...`,
    "Finalizing question set..."
  ];

  useEffect(() => {
    if (!isLoading) return;
    const interval = setInterval(() => {
      setLoadingStep((prev) => (prev + 1) % loadingTexts.length);
    }, 2500); 
    return () => clearInterval(interval);
  }, [isLoading, course, university]);

  return (
    <div className="w-full max-w-lg mx-auto mb-6">
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-2xl p-[1px] bg-gradient-to-r from-blue-600 via-indigo-500 to-purple-600"
      >
        <div className="bg-white/95 backdrop-blur-xl rounded-2xl p-4 relative overflow-hidden">
          <div className="absolute top-[-50%] left-[-50%] w-[200%] h-[200%] bg-gradient-to-br from-blue-100/30 via-transparent to-purple-100/30 animate-spin-slow pointer-events-none" />

          <div className="relative z-10 flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-100 flex items-center justify-center shrink-0 shadow-sm">
              {isLoading ? <Sparkles className="w-5 h-5 text-blue-600 animate-pulse" /> : <GraduationCap className="w-5 h-5 text-indigo-600" />}
            </div>

            <div className="flex-1 min-w-0">
              {isLoading ? (
                <div className="flex flex-col justify-center h-10">
                   <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider mb-0.5 flex items-center gap-1.5">
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-blue-500"></span>
                    </span>
                    AI Active
                  </span>
                  <AnimatePresence mode="wait">
                    <motion.p
                      key={loadingStep}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -5 }}
                      className="text-xs font-medium text-slate-700 truncate"
                    >
                      {loadingTexts[loadingStep]}
                    </motion.p>
                  </AnimatePresence>
                </div>
              ) : (
                <div>
                   <h3 className="text-xs font-bold text-slate-800 flex items-center gap-2 mb-1">
                     <span className="bg-clip-text text-transparent bg-gradient-to-r from-blue-700 to-purple-700">
                       Personalized Context
                     </span>
                   </h3>
                   <div className="flex items-center gap-3 text-[11px] text-slate-600">
                     <div className="flex items-center gap-1 min-w-0">
                       <School size={12} className="text-blue-500 shrink-0" />
                       <span className="truncate">{university}</span>
                     </div>
                     <div className="flex items-center gap-1 min-w-0">
                       <BookOpen size={12} className="text-purple-500 shrink-0" />
                       <span className="truncate">{course}</span>
                     </div>
                   </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

const SelectionCard = ({
  selected,
  onClick,
  title,
  subtitle,
  icon: Icon,
  colorType = "brand"
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  subtitle?: string;
  icon: any;
  colorType?: "brand" | "success" | "warning" | "danger"
}) => {
  const getStyles = () => {
    if (!selected) return 'border-slate-100 bg-white text-slate-600 hover:border-blue-200 hover:bg-blue-50/50';
    
    switch (colorType) {
      case 'success': return 'border-emerald-600 bg-emerald-50 text-emerald-700 shadow-md ring-1 ring-emerald-600';
      case 'warning': return 'border-amber-500 bg-amber-50 text-amber-700 shadow-md ring-1 ring-amber-500';
      case 'danger': return 'border-rose-500 bg-rose-50 text-rose-700 shadow-md ring-1 ring-rose-500';
      case 'brand': 
      default: return 'border-blue-700 bg-blue-50 text-blue-800 shadow-md ring-1 ring-blue-700';
    }
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`
        flex flex-col items-center justify-center p-3 md:p-4 rounded-2xl border-2 transition-all duration-200 w-full h-full text-center relative overflow-hidden group active:scale-95
        ${getStyles()}
      `}
    >
      {selected && (
        <div className="absolute top-2 right-2 text-current opacity-100 transition-opacity">
           <Check size={14} strokeWidth={3} />
        </div>
      )}
      <Icon className={`w-6 h-6 mb-2 ${selected ? 'text-current' : 'text-slate-400 group-hover:scale-110 transition-transform'}`} />
      <span className="font-bold text-xs md:text-sm">{title}</span>
      {subtitle && <span className="text-[10px] opacity-70 mt-1">{subtitle}</span>}
    </button>
  );
};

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
               stroke="#94A3B8" strokeWidth="4" strokeLinecap="round" fill="transparent"
               variants={lineVariants} initial="hidden" animate="visible" custom={i}
             />
           ))}
          <motion.circle
            cx="0" cy="0" r="3" fill="#4338ca"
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
        className="absolute -right-2 -top-2 bg-blue-100 p-1.5 rounded-full border border-blue-200"
      >
        <PenTool className="w-4 h-4 text-blue-700" />
      </motion.div>
    </div>
  );
};

function MockTestContent() {
  const searchParams = useSearchParams();
  const [appState, setAppState] = useState<AppState>('input');
  const [currentStep, setCurrentStep] = useState<Step>(0);

  // User Context
  const [userProfile, setUserProfile] = useState<any>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);

  // Form State
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState("Medium");
  const [questions, setQuestions] = useState(10);
  const [durationMode, setDurationMode] = useState("auto");
  const [customDuration, setCustomDuration] = useState(15);

  // Data State
  const [generatedTest, setGeneratedTest] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingText, setLoadingText] = useState("Starting AI...");

  useEffect(() => {
    const paramSubject = searchParams.get('subject');
    const paramTopic = searchParams.get('topic');
    if (paramSubject) setSubject(paramSubject);
    if (paramTopic) setTopic(paramTopic);
  }, [searchParams]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const docRef = doc(db, "users", user.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) setUserProfile(docSnap.data());
        } catch (err) { console.error("Error fetching profile:", err); }
      }
      setLoadingProfile(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (appState === 'generating') {
      const texts = [
        "Analyzing syllabus...",
        "Curating questions...",
        `Adjusting for ${difficulty} level...`,
        "Finalizing exam..."
      ];
      let i = 0;
      const interval = setInterval(() => {
        setLoadingText(texts[i % texts.length]);
        i++;
      }, 2000);
      return () => clearInterval(interval);
    }
  }, [appState, difficulty]);

  const handleGenerate = async () => {
    if (!subject.trim()) { setError("Subject is required"); return; }

    const user = auth.currentUser;
    if (!user) { setError("Please log in to generate."); return; }

    setAppState('generating');
    setError(null);

    const finalDuration = durationMode === 'auto' ? Math.ceil(questions * 1.5) : customDuration;

    try {
      const res = await fetch('/api/mock-test/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          topic,
          difficulty,
          questionsCount: questions,
          duration: finalDuration,
          userId: user.uid
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate");

      setGeneratedTest({ ...data, duration: finalDuration });
      setAppState('ready');
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Something went wrong");
      setAppState('input');
    }
  };

  const nextStep = () => {
    if (currentStep === 0 && !subject.trim()) {
        setError("Please enter a subject name.");
        return;
    }
    setError(null);
    setCurrentStep(prev => (prev + 1) as Step);
  };

  const prevStep = () => setCurrentStep(prev => (prev - 1) as Step);

  const StepOneContent = () => (
    <div className="space-y-6 animate-in slide-in-from-right duration-300">
         <div className="text-center mb-6">
            <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center mx-auto mb-3 text-blue-700 shadow-sm">
                <BookOpen size={24} />
            </div>
            <h2 className="text-xl font-bold text-slate-800">What's the Topic?</h2>
            <p className="text-sm text-slate-500">Define the scope of your test.</p>
        </div>

        <div className="space-y-4">
             <div className="space-y-1.5">
                  <label className="text-xs font-bold text-blue-900/60 uppercase tracking-wider ml-1">Subject</label>
                  <div className="relative group">
                    <BookOpen className="absolute left-4 top-3.5 w-5 h-5 text-slate-400 group-focus-within:text-blue-700 transition-colors" />
                    <input 
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder="e.g. Operating Systems"
                        className="w-full pl-12 pr-4 py-3.5 bg-slate-50/50 border border-slate-200 rounded-2xl focus:bg-white focus:border-blue-700 focus:ring-4 focus:ring-blue-700/10 outline-none transition-all font-medium text-slate-800"
                        autoFocus
                    />
                  </div>
              </div>

              <div className="space-y-1.5">
                  <label className="text-xs font-bold text-blue-900/60 uppercase tracking-wider ml-1 flex justify-between">
                     Topic <span className="text-slate-400 font-normal opacity-70">Optional</span>
                  </label>
                  <div className="relative group">
                    <FileText className="absolute left-4 top-3.5 w-5 h-5 text-slate-400 group-focus-within:text-blue-700 transition-colors" />
                    <input 
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        placeholder="e.g. Deadlocks & Semaphores"
                        className="w-full pl-12 pr-4 py-3.5 bg-slate-50/50 border border-slate-200 rounded-2xl focus:bg-white focus:border-blue-700 focus:ring-4 focus:ring-blue-700/10 outline-none transition-all font-medium text-slate-800"
                    />
                  </div>
              </div>
        </div>
    </div>
  );

  const StepTwoContent = () => (
    <div className="space-y-6 animate-in slide-in-from-right duration-300">
        <div className="text-center mb-6">
            <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center mx-auto mb-3 text-indigo-700 shadow-sm">
                <BrainCircuit size={24} />
            </div>
            <h2 className="text-xl font-bold text-slate-800">Test Configuration</h2>
            <p className="text-sm text-slate-500">How tough should this be?</p>
        </div>

        <div className="space-y-6">
            <div className="space-y-2">
                <label className="text-xs font-bold text-blue-900/60 uppercase tracking-wider ml-1">Difficulty</label>
                <div className="grid grid-cols-3 gap-3">
                    <SelectionCard
                        title="Easy"
                        icon={Zap}
                        colorType="success"
                        selected={difficulty === "Easy"}
                        onClick={() => setDifficulty("Easy")}
                    />
                    <SelectionCard
                        title="Medium"
                        icon={Target}
                        colorType="warning"
                        selected={difficulty === "Medium"}
                        onClick={() => setDifficulty("Medium")}
                    />
                    <SelectionCard
                        title="Hard"
                        icon={BrainCircuit}
                        colorType="danger"
                        selected={difficulty === "Hard"}
                        onClick={() => setDifficulty("Hard")}
                    />
                </div>
            </div>

            <div className="space-y-2">
                <label className="text-xs font-bold text-blue-900/60 uppercase tracking-wider ml-1">Total Questions</label>
                <div className="grid grid-cols-4 gap-2">
                      {[5, 10, 20, 30].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setQuestions(num)}
                          className={`
                                py-3 rounded-xl font-bold text-sm transition-all active:scale-95
                                ${questions === num
                                  ? 'bg-gradient-to-r from-blue-700 to-indigo-600 text-white shadow-lg shadow-blue-700/30 ring-2 ring-offset-2 ring-blue-700'
                                  : 'bg-slate-50 text-slate-600 hover:bg-blue-50 hover:text-blue-700 border border-slate-100'
                                }
                            `}
                        >
                          {num}
                        </button>
                      ))}
                </div>
            </div>
        </div>
    </div>
  );

  const StepThreeContent = () => (
    <div className="space-y-6 animate-in slide-in-from-right duration-300">
         <div className="text-center mb-6">
            <div className="w-12 h-12 bg-purple-50 rounded-2xl flex items-center justify-center mx-auto mb-3 text-purple-700 shadow-sm">
                <Clock size={24} />
            </div>
            <h2 className="text-xl font-bold text-slate-800">Time Constraints</h2>
            <p className="text-sm text-slate-500">Set the clock.</p>
        </div>

        <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100">
            <div className="flex bg-white p-1 rounded-xl shadow-sm border border-slate-200 mb-6">
                <button
                type="button"
                onClick={() => setDurationMode('auto')}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${durationMode === 'auto' ? 'bg-slate-800 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
                >
                Auto (Recommended)
                </button>
                <button
                type="button"
                onClick={() => setDurationMode('custom')}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${durationMode === 'custom' ? 'bg-slate-800 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
                >
                Custom Timer
                </button>
            </div>

            {durationMode === 'auto' ? (
                <div className="text-center py-4">
                    <div className="inline-flex items-end justify-center">
                        <span className="text-5xl font-black text-slate-800 tracking-tighter">{Math.ceil(questions * 1.5)}</span>
                        <span className="text-base text-slate-500 font-bold mb-2 ml-1">mins</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-2 font-medium">Based on 1.5 minutes per question</p>
                </div>
            ) : (
                <div className="px-2 py-2">
                     <div className="flex justify-between items-end mb-4">
                        <span className="text-xs font-bold text-slate-400">Short (5m)</span>
                        <span className="text-2xl font-bold text-blue-700">{customDuration} <span className="text-sm text-slate-400 font-normal">mins</span></span>
                        <span className="text-xs font-bold text-slate-400">Long (120m)</span>
                     </div>
                     <input
                        type="range"
                        min="5"
                        max="120"
                        step="5"
                        value={customDuration}
                        onChange={(e) => setCustomDuration(Number(e.target.value))}
                        className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-700"
                      />
                </div>
            )}
        </div>
    </div>
  );

  if (appState === 'attempting' && generatedTest) {
    return (
      <TestAttemptForm
        testId={generatedTest.testId}
        title={generatedTest.examTitle || subject}
        duration={generatedTest.duration}
        questions={generatedTest.questions}
      />
    );
  }

  return (
    <div className="min-h-screen relative font-sans text-slate-800 flex flex-col items-center justify-start md:justify-center px-4 pt-4 md:pt-0 md:p-6 overflow-hidden">

      <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-blue-600/10 blur-[100px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-purple-600/10 blur-[100px]" />
        <div className="absolute top-[40%] left-[40%] w-[20%] h-[20%] rounded-full bg-indigo-500/10 blur-[80px]" />
      </div>

      <div className="w-full max-w-lg">
        <AnimatePresence mode="wait">

          {appState === 'generating' && (
            <motion.div
              key="generating"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex flex-col items-center justify-center py-20 text-center"
            >
              <div className="mb-10 scale-90 md:scale-100">
                <WritingLoader />
              </div>

              {/* REPLACED: Static Text with Personalization Banner in "Loading Mode" */}
               <div className="w-full max-w-sm mx-auto">
                 <PersonalizationBanner 
                    university={userProfile?.academic?.university} 
                    course={userProfile?.academic?.course}
                    isLoading={true} 
                  />
               </div>
            </motion.div>
          )}

          {appState === 'ready' && (
             <GlassCard key="ready" className="text-center">
                <div className="mb-6 inline-flex p-4 rounded-full bg-emerald-50 ring-1 ring-emerald-100 shadow-sm">
                    <CheckCircle className="w-10 h-10 text-emerald-600" />
                </div>

                <h2 className="text-2xl font-bold text-slate-900 mb-2">Exam Generated</h2>
                <p className="text-slate-500 mb-8 text-sm">You are about to start a practice session.</p>

                <div className="bg-slate-50 rounded-2xl border border-slate-200 p-6 mb-8 relative overflow-hidden text-left">
                    <h3 className="text-lg font-bold text-slate-800 mb-1">{generatedTest?.examTitle || subject}</h3>
                    <p className="text-slate-500 text-sm mb-4">{topic || "General Assessment"}</p>

                    <div className="flex flex-wrap gap-2 text-xs font-bold text-slate-600">
                        <span className="bg-white px-3 py-1.5 rounded-lg border border-slate-200 flex items-center gap-1.5">
                            <Target size={14} className="text-blue-600" /> {questions} Qs
                        </span>
                        <span className="bg-white px-3 py-1.5 rounded-lg border border-slate-200 flex items-center gap-1.5">
                            <Timer size={14} className="text-amber-600" /> {generatedTest?.duration} Min
                        </span>
                        <span className="bg-white px-3 py-1.5 rounded-lg border border-slate-200 flex items-center gap-1.5">
                            <BarChart3 size={14} className="text-purple-600" /> {difficulty}
                        </span>
                    </div>
                </div>

                <div className="flex flex-col gap-3">
                    <button
                    onClick={() => setAppState('attempting')}
                    className="w-full py-4 rounded-xl bg-gradient-to-r from-blue-700 via-indigo-600 to-purple-600 text-white font-bold text-lg hover:shadow-lg hover:shadow-indigo-500/25 transition-all flex items-center justify-center gap-2"
                    >
                    Start Exam <Play className="w-5 h-5 fill-current" />
                    </button>
                    <button
                    onClick={() => setAppState('input')}
                    className="w-full py-3 rounded-xl text-slate-500 font-bold hover:bg-slate-50 transition-colors"
                    >
                    Edit Settings
                    </button>
                </div>
            </GlassCard>
          )}

          {appState === 'input' && (
            <GlassCard key="input" className="min-h-[500px] flex flex-col">
              
              {/* Personalization Banner Added Here */}
              {!loadingProfile && userProfile && (
                <PersonalizationBanner 
                  university={userProfile.academic?.university} 
                  course={userProfile.academic?.course}
                  isLoading={false} 
                />
              )}

              <div className="flex items-center justify-between mb-4">
                 {currentStep > 0 ? (
                    <button onClick={prevStep} className="p-2 -ml-2 hover:bg-slate-100 rounded-full text-slate-500 transition-colors">
                        <ChevronLeft size={24} />
                    </button>
                 ) : (
                    <div className="p-2 -ml-2">
                        <Sparkles className="w-6 h-6 text-blue-700 fill-blue-700/20" />
                    </div>
                 )}
                 <div className="bg-slate-100 px-3 py-1 rounded-full text-xs font-bold text-slate-500">
                    Step {currentStep + 1} of 3
                 </div>
              </div>

              <ProgressBar step={currentStep} totalSteps={3} />

              {error && (
                <div className="mb-4 p-3 bg-rose-50 text-rose-600 text-xs font-medium rounded-xl flex items-center gap-2 border border-rose-100 animate-pulse">
                  <AlertCircle size={16} />
                  {error}
                </div>
              )}

              <div className="flex-1">
                 {currentStep === 0 && <StepOneContent />}
                 {currentStep === 1 && <StepTwoContent />}
                 {currentStep === 2 && <StepThreeContent />}
              </div>

              <div className="mt-8 pt-6 border-t border-slate-100">
                  {currentStep < 2 ? (
                      <button 
                        onClick={nextStep}
                        className="w-full py-4 bg-blue-800 text-white rounded-2xl font-bold text-lg hover:bg-blue-800 shadow-xl shadow-blue-900/10 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                      >
                        Next Step <Rocket size={20} />
                      </button>
                  ) : (
                      <button 
                        onClick={handleGenerate}
                        className="w-full py-4 bg-gradient-to-r from-blue-800 via-indigo-700 to-purple-700 text-white rounded-2xl font-bold text-lg hover:shadow-lg hover:shadow-indigo-500/25 active:scale-[0.98] transition-all flex items-center justify-center gap-2 group"
                      >
                        <Sparkles className="w-5 h-5 text-yellow-200 fill-yellow-200 animate-pulse" />
                        Generate Exam
                      </button>
                  )}
              </div>
            </GlassCard>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default function MockTestPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    }>
      <MockTestContent />
    </Suspense>
  );
}