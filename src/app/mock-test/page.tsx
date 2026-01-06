'use client';

import { useState, useEffect, Suspense } from "react";
import { 
  AlertCircle, CheckCircle, BookOpen, 
  Clock, GraduationCap, Sparkles, BrainCircuit, 
  Target, BarChart3, Play, Zap, FileText, Rocket, PenTool
} from "lucide-react";
import TestAttemptForm from "@/components/mockTest/TestAttemptForm";
import { auth, db } from '@/lib/firebaseConfig';
import { doc, getDoc } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";

// --- Types ---
type AppState = 'input' | 'generating' | 'ready' | 'attempting';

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
      rounded-3xl p-6 md:p-8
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
  icon: Icon 
}: { 
  selected: boolean; 
  onClick: () => void; 
  title: string; 
  subtitle?: string; 
  icon: any 
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`
      flex flex-col items-center justify-center p-4 rounded-2xl border-2 transition-all duration-200 w-full
      ${selected 
        ? 'border-blue-500 bg-blue-50/50 text-blue-700 shadow-md transform scale-[1.02]' 
        : 'border-slate-100 bg-white hover:border-blue-200 hover:bg-slate-50 text-slate-600'
      }
    `}
  >
    <Icon className={`w-6 h-6 mb-2 ${selected ? 'text-blue-600' : 'text-slate-400'}`} />
    <span className="font-bold text-sm">{title}</span>
    {subtitle && <span className="text-[10px] opacity-70 mt-1">{subtitle}</span>}
  </button>
);

// --- Custom "Writing" Animation Loader ---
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

  const paperVariants = {
    initial: { scale: 0.9, opacity: 0 },
    animate: { 
      scale: 1, 
      opacity: 1,
      transition: { duration: 0.5 }
    }
  };

  return (
    <div className="relative w-32 h-32 mx-auto">
      {/* Paper Background */}
      <motion.div 
        variants={paperVariants}
        initial="initial"
        animate="animate"
        className="absolute inset-0 bg-white rounded-xl shadow-xl border border-slate-100 flex items-center justify-center overflow-hidden"
      >
        <svg width="80" height="80" viewBox="0 0 100 100" className="opacity-80">
           {/* Header Line (Static) */}
           <rect x="10" y="10" width="30" height="8" rx="2" fill="#E2E8F0" />
           
           {/* Writing Lines */}
           <motion.path 
             d="M 10 30 H 90" 
             stroke="#94A3B8" 
             strokeWidth="4" 
             strokeLinecap="round" 
             fill="transparent"
             variants={lineVariants}
             initial="hidden"
             animate="visible"
             custom={0}
           />
           <motion.path 
             d="M 10 45 H 90" 
             stroke="#94A3B8" 
             strokeWidth="4" 
             strokeLinecap="round" 
             fill="transparent"
             variants={lineVariants}
             initial="hidden"
             animate="visible"
             custom={1}
           />
           <motion.path 
             d="M 10 60 H 70" 
             stroke="#94A3B8" 
             strokeWidth="4" 
             strokeLinecap="round" 
             fill="transparent"
             variants={lineVariants}
             initial="hidden"
             animate="visible"
             custom={2}
           />
           
           {/* Pen tip animation */}
           <motion.circle 
             cx="0" cy="0" r="3" fill="#3B82F6"
             animate={{
               x: [10, 90, 10, 90, 10, 70],
               y: [30, 30, 45, 45, 60, 60],
               opacity: [1, 1, 1, 1, 1, 0]
             }}
             transition={{
                duration: 4.5,
                ease: "easeInOut",
                repeat: Infinity,
                repeatDelay: 0.5
             }}
           />
        </svg>
      </motion.div>
      
      {/* Floating Sparkles */}
      <motion.div 
         animate={{ y: [0, -5, 0], opacity: [0.5, 1, 0.5] }} 
         transition={{ duration: 2, repeat: Infinity }}
         className="absolute -right-2 -top-2 bg-blue-100 p-1.5 rounded-full border border-blue-200"
      >
         <PenTool className="w-4 h-4 text-blue-600" />
      </motion.div>
    </div>
  );
};

function MockTestContent() {
  const searchParams = useSearchParams();
  const [appState, setAppState] = useState<AppState>('input');
  
  // User Context
  const [userProfile, setUserProfile] = useState<any>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);

  // Form State
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState("Medium");
  const [questions, setQuestions] = useState(10);
  const [durationMode, setDurationMode] = useState("auto"); // 'auto' or 'custom'
  const [customDuration, setCustomDuration] = useState(15);

  // Data State
  const [generatedTest, setGeneratedTest] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingText, setLoadingText] = useState("Starting AI...");

  // --- Auto-fill from URL ---
  useEffect(() => {
    const paramSubject = searchParams.get('subject');
    const paramTopic = searchParams.get('topic');

    if (paramSubject) {
        setSubject(paramSubject);
        if (paramTopic) setTopic(paramTopic);
    }
  }, [searchParams]);

  // --- Fetch User Profile ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
        if (user) {
            try {
                const docRef = doc(db, "users", user.uid);
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) {
                    setUserProfile(docSnap.data());
                }
            } catch (err) {
                console.error("Error fetching profile:", err);
            }
        }
        setLoadingProfile(false);
    });
    return () => unsubscribe();
  }, []);

  // --- Loading Text Animation (Simplified Language) ---
  useEffect(() => {
    if (appState === 'generating') {
      const texts = [
        "Checking syllabus...", 
        "Writing questions...", 
        `Adjusting for ${difficulty} level...`,
        "Finishing up your exam..."
      ];
      let i = 0;
      const interval = setInterval(() => {
        setLoadingText(texts[i % texts.length]);
        i++;
      }, 2000); 
      return () => clearInterval(interval);
    }
  }, [appState, difficulty]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if(!subject.trim()) return;

    const user = auth.currentUser;
    if (!user) {
      setError("Please log in to generate a test.");
      return;
    }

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

  // --- View: Taking the Test ---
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

  // --- View: Generator ---
  return (
    <div className="min-h-screen relative font-sans text-slate-800 p-4 flex items-center justify-center">
      
      {/* Background Ambience */}
      <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-blue-300/20 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-purple-300/20 blur-[120px]" />
      </div>

      <div className="w-full max-w-3xl">
        <AnimatePresence mode="wait">
          
          {/* STATE: GENERATING (With Writing Animation) */}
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
              
              <h3 className="text-2xl font-bold text-slate-800 mb-2">Creating Your Exam</h3>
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

          {/* STATE: READY */}
          {appState === 'ready' && (
            <GlassCard key="ready" className="text-center max-w-xl mx-auto">
              <div className="mb-6 inline-flex p-4 rounded-full bg-green-100 ring-4 ring-green-50">
                <CheckCircle className="w-10 h-10 text-green-600" />
              </div>
              
              <h2 className="text-2xl md:text-3xl font-bold text-slate-900 mb-2">Test Ready</h2>
              <p className="text-slate-500 mb-8">Your exam is ready to start.</p>
              
              <div className="bg-gradient-to-br from-slate-50 to-slate-100 rounded-2xl border border-slate-200 p-6 mb-8 relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-3 opacity-10">
                   <FileText className="w-24 h-24 transform rotate-12" />
                </div>
                
                <h3 className="text-lg font-bold text-slate-800 mb-1 relative z-10">{generatedTest?.examTitle || subject}</h3>
                <p className="text-slate-500 text-sm mb-4 relative z-10">{topic || "General Assessment"}</p>
                
                <div className="flex items-center justify-center gap-4 text-sm font-medium relative z-10">
                   <span className="bg-white px-3 py-1 rounded-lg border border-slate-200 shadow-sm flex items-center gap-1.5">
                      <Target className="w-4 h-4 text-blue-500" /> {questions} Qs
                   </span>
                   <span className="bg-white px-3 py-1 rounded-lg border border-slate-200 shadow-sm flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-amber-500" /> {generatedTest?.duration} Min
                   </span>
                   <span className="bg-white px-3 py-1 rounded-lg border border-slate-200 shadow-sm flex items-center gap-1.5">
                      <BarChart3 className="w-4 h-4 text-purple-500" /> {difficulty}
                   </span>
                </div>
              </div>

              <div className="flex gap-3">
                <button 
                  onClick={() => setAppState('input')}
                  className="flex-1 py-3.5 px-4 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={() => setAppState('attempting')}
                  className="flex-[2] py-3.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold hover:shadow-lg hover:shadow-blue-500/30 transition-all flex items-center justify-center gap-2 group"
                >
                  Start Now <Play className="w-4 h-4 fill-current group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            </GlassCard>
          )}

          {/* STATE: INPUT FORM */}
          {appState === 'input' && (
            <GlassCard key="input">
              {/* Header */}
              <div className="flex items-center justify-between mb-8">
                <div>
                   <h1 className="text-2xl md:text-3xl font-bold text-slate-900 flex items-center gap-2">
                     <Sparkles className="w-6 h-6 text-amber-500 fill-current" />
                     AI Mock Test
                   </h1>
                   <p className="text-slate-500 mt-1">Create a practice test in seconds.</p>
                </div>
                <div className="hidden md:block">
                   <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center border border-indigo-100">
                      <BrainCircuit className="w-6 h-6 text-indigo-600" />
                   </div>
                </div>
              </div>

              <form onSubmit={handleGenerate} className="space-y-8">
                
                {/* Personalization Context */}
                <div className="bg-gradient-to-r from-indigo-50 to-blue-50 border border-indigo-100 rounded-2xl p-4 flex items-start gap-4">
                  <div className="bg-white p-2.5 rounded-xl shadow-sm">
                    <GraduationCap className="w-6 h-6 text-indigo-600" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-indigo-900">Personalized Context</h3>
                    {loadingProfile ? (
                        <div className="h-4 w-48 bg-indigo-200/50 rounded animate-pulse mt-1"></div>
                    ) : (
                        <p className="text-xs md:text-sm text-indigo-700 mt-0.5 leading-relaxed">
                            Customized for <strong>{userProfile?.academic?.course || "General"}</strong> students 
                            at <strong>{userProfile?.academic?.university || "Standard Level"}</strong>.
                        </p>
                    )}
                  </div>
                </div>

                {/* Section 1: Subject */}
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-slate-700">Subject</label>
                      <div className="relative group">
                        <BookOpen className="absolute left-3.5 top-3.5 w-5 h-5 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
                        <input 
                          type="text" 
                          value={subject}
                          onChange={(e) => setSubject(e.target.value)}
                          placeholder="e.g. Operating Systems"
                          className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all font-medium"
                          required
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-bold text-slate-700 flex justify-between">
                        Topic <span className="text-slate-400 font-normal text-xs">Optional</span>
                      </label>
                      <input 
                        type="text" 
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        placeholder="e.g. Deadlocks"
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all font-medium"
                      />
                    </div>
                  </div>
                </div>

                <div className="h-px bg-slate-100" />

                {/* Section 2: Configuration */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    
                    {/* Difficulty Selection */}
                    <div className="space-y-3">
                        <label className="text-sm font-bold text-slate-700">Difficulty Level</label>
                        <div className="grid grid-cols-3 gap-2">
                            <SelectionCard 
                                title="Easy" 
                                icon={Zap} 
                                selected={difficulty === "Easy"} 
                                onClick={() => setDifficulty("Easy")} 
                            />
                            <SelectionCard 
                                title="Medium" 
                                icon={Target} 
                                selected={difficulty === "Medium"} 
                                onClick={() => setDifficulty("Medium")} 
                            />
                            <SelectionCard 
                                title="Hard" 
                                icon={BrainCircuit} 
                                selected={difficulty === "Hard"} 
                                onClick={() => setDifficulty("Hard")} 
                            />
                        </div>
                    </div>

                    {/* Question Count Selection */}
                    <div className="space-y-3">
                        <label className="text-sm font-bold text-slate-700">Number of Questions</label>
                        <div className="grid grid-cols-4 gap-2">
                            {[5, 10, 20, 30].map((num) => (
                                <button
                                    key={num}
                                    type="button"
                                    onClick={() => setQuestions(num)}
                                    className={`
                                        py-4 rounded-xl font-bold text-sm transition-all border-2
                                        ${questions === num 
                                            ? 'border-blue-500 bg-blue-50 text-blue-700' 
                                            : 'border-slate-100 bg-white hover:border-blue-200 text-slate-600'
                                        }
                                    `}
                                >
                                    {num}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Section 3: Time Settings */}
                <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100">
                     <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                             <div className="p-2 bg-white rounded-lg shadow-sm text-slate-600">
                                 <Clock className="w-5 h-5" />
                             </div>
                             <div>
                                 <h4 className="font-bold text-slate-800 text-sm">Time Limit</h4>
                                 <p className="text-xs text-slate-500">Duration of the exam</p>
                             </div>
                        </div>
                        <div className="flex bg-white p-1 rounded-xl shadow-sm border border-slate-200">
                             <button 
                                 type="button"
                                 onClick={() => setDurationMode('auto')}
                                 className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all ${durationMode === 'auto' ? 'bg-slate-800 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
                             >
                                 Auto
                             </button>
                             <button 
                                 type="button"
                                 onClick={() => setDurationMode('custom')}
                                 className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all ${durationMode === 'custom' ? 'bg-slate-800 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
                             >
                                 Custom
                             </button>
                        </div>
                     </div>

                     {durationMode === 'auto' ? (
                         <div className="text-center py-2">
                             <span className="text-2xl font-bold text-slate-800">{Math.ceil(questions * 1.5)}</span>
                             <span className="text-sm text-slate-500 font-medium ml-1">minutes</span>
                             <p className="text-[10px] text-slate-400 mt-1 uppercase font-bold tracking-wider">Recommended (1.5 min/question)</p>
                         </div>
                     ) : (
                         <div className="px-2">
                             <div className="flex justify-between text-xs font-bold text-slate-400 mb-2">
                                 <span>5m</span>
                                 <span className="text-blue-600">{customDuration} minutes</span>
                                 <span>120m</span>
                             </div>
                             <input 
                                 type="range" 
                                 min="5" 
                                 max="120" 
                                 step="5"
                                 value={customDuration}
                                 onChange={(e) => setCustomDuration(Number(e.target.value))}
                                 className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                             />
                         </div>
                     )}
                </div>

                {error && (
                  <div className="p-4 bg-rose-50 text-rose-600 text-sm rounded-xl flex items-center gap-3 border border-rose-100 animate-in slide-in-from-top-2">
                    <AlertCircle className="w-5 h-5 flex-shrink-0" />
                    {error}
                  </div>
                )}

                <button 
                  type="submit"
                  className="w-full py-4 bg-slate-900 text-white rounded-2xl font-bold text-lg hover:bg-slate-800 hover:shadow-xl hover:shadow-slate-900/20 transition-all active:scale-[0.99] flex items-center justify-center gap-2 group"
                >
                  <Rocket className="w-5 h-5 group-hover:-translate-y-1 group-hover:translate-x-1 transition-transform" />
                  Generate Exam
                </button>
              </form>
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