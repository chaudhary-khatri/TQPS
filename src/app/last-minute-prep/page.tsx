'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { 
  Clock, BookOpen, GraduationCap, School, 
  Sparkles, ArrowRight, AlertCircle, Bookmark, 
  Moon, Sun, Calendar, AlertTriangle, PenTool, 
  ChevronLeft, Check
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext'; 
import { db } from '@/lib/firebaseConfig';
import { doc, getDoc } from 'firebase/firestore';

// --- Types ---
type AppState = 'input' | 'generating';
type Step = 0 | 1 | 2; 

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
  colorType?: "brand" | "warning" | "indigo" | "purple"
}) => {
  
  const getStyles = () => {
    if (!selected) return 'border-slate-100 bg-white text-slate-600 hover:border-blue-200 hover:bg-blue-50/50';
    
    switch (colorType) {
      case 'warning': 
        return 'border-rose-500 bg-rose-50 text-rose-700 shadow-md scale-[1.02] ring-1 ring-rose-500';
      case 'indigo':
        return 'border-indigo-600 bg-indigo-50 text-indigo-700 shadow-md scale-[1.02] ring-1 ring-indigo-600';
      case 'purple':
        return 'border-purple-600 bg-purple-50 text-purple-700 shadow-md scale-[1.02] ring-1 ring-purple-600';
      case 'brand':
      default:
        return 'border-blue-700 bg-blue-50 text-blue-800 shadow-md scale-[1.02] ring-1 ring-blue-700';
    }
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`
        flex flex-col items-center justify-center p-4 rounded-2xl border-2 transition-all duration-200 w-full h-full text-center relative overflow-hidden group
        ${getStyles()}
      `}
    >
      {selected && (
        <div className="absolute top-2 right-2 text-current opacity-100 transition-opacity">
           <Check size={14} strokeWidth={3} />
        </div>
      )}
      <Icon className={`w-6 h-6 mb-2 ${selected ? 'text-current' : 'text-slate-400 group-hover:scale-110 transition-transform'}`} />
      <span className="font-bold text-sm leading-tight">{title}</span>
      {subtitle && <span className="text-[11px] opacity-70 mt-1 font-medium">{subtitle}</span>}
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
        className="absolute inset-0 bg-white rounded-2xl shadow-xl border border-slate-100 flex items-center justify-center overflow-hidden"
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
          className="absolute -right-2 -top-2 bg-blue-100 p-2 rounded-full border border-blue-200"
      >
         <PenTool className="w-4 h-4 text-blue-700" />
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
  const [currentStep, setCurrentStep] = useState<Step>(0);
  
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

  const handleSubmit = async () => {
    if (!user) {
        setError("Please login to use this feature.");
        return;
    }
    
    setAppState('generating');
    setError('');

    try {
      const payload = { ...formData, userId: user.uid };
      const response = await fetch('/api/last-minute-prep/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      
      if (!response.ok) {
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
      setAppState('input');
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const nextStep = () => {
      if (currentStep === 0 && (!formData.university || !formData.course)) {
          setError("Please fill in your University and Course.");
          return;
      }
      if (currentStep === 1 && (!formData.subject || !formData.semester)) {
          setError("Please enter Subject and select a Semester.");
          return;
      }
      setError('');
      setCurrentStep(prev => (prev + 1) as Step);
  };

  const prevStep = () => setCurrentStep(prev => (prev - 1) as Step);

  // --- Step Content ---

  const StepOneContent = () => (
      <div className="space-y-5 animate-in slide-in-from-right duration-300">
          <div className="text-center mb-6">
              <div className="w-12 h-12 bg-blue-50 rounded-2xl flex items-center justify-center mx-auto mb-3 text-blue-700 shadow-sm">
                  <School size={24} />
              </div>
              <h2 className="text-xl font-bold text-slate-800">Academic Context</h2>
              <p className="text-sm text-slate-500">Where are you studying?</p>
          </div>
          
          <div className="space-y-4">
              <div className="space-y-1.5">
                  <label className="text-xs font-bold text-blue-900/60 uppercase tracking-wider ml-1">University / Board</label>
                  <div className="relative group">
                    <School className="absolute left-4 top-3.5 w-5 h-5 text-slate-400 group-focus-within:text-blue-700 transition-colors" />
                    <input 
                        name="university"
                        value={formData.university}
                        onChange={handleChange}
                        placeholder="e.g. Mumbai University"
                        className="w-full pl-12 pr-4 py-3.5 bg-slate-50/50 border border-slate-200 rounded-2xl focus:bg-white focus:border-blue-700 focus:ring-4 focus:ring-blue-700/10 outline-none transition-all font-medium text-slate-800"
                    />
                  </div>
              </div>
              <div className="space-y-1.5">
                  <label className="text-xs font-bold text-blue-900/60 uppercase tracking-wider ml-1">Course / Degree</label>
                  <div className="relative group">
                    <GraduationCap className="absolute left-4 top-3.5 w-5 h-5 text-slate-400 group-focus-within:text-blue-700 transition-colors" />
                    <input 
                        name="course"
                        value={formData.course}
                        onChange={handleChange}
                        placeholder="e.g. B.Tech Computer Science"
                        className="w-full pl-12 pr-4 py-3.5 bg-slate-50/50 border border-slate-200 rounded-2xl focus:bg-white focus:border-blue-700 focus:ring-4 focus:ring-blue-700/10 outline-none transition-all font-medium text-slate-800"
                    />
                  </div>
              </div>
          </div>
      </div>
  );

  const StepTwoContent = () => (
    <div className="space-y-5 animate-in slide-in-from-right duration-300">
        <div className="text-center mb-6">
            <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center mx-auto mb-3 text-indigo-700 shadow-sm">
                <BookOpen size={24} />
            </div>
            <h2 className="text-xl font-bold text-slate-800">The Challenge</h2>
            <p className="text-sm text-slate-500">What are we hacking today?</p>
        </div>

        <div className="space-y-5">
            <div className="space-y-1.5">
                <label className="text-xs font-bold text-blue-900/60 uppercase tracking-wider ml-1">Subject Name</label>
                <div className="relative group">
                  <Bookmark className="absolute left-4 top-3.5 w-5 h-5 text-slate-400 group-focus-within:text-blue-700 transition-colors" />
                  <input 
                      name="subject"
                      value={formData.subject}
                      onChange={handleChange}
                      placeholder="e.g. Data Structures"
                      className="w-full pl-12 pr-4 py-3.5 bg-slate-50/50 border border-slate-200 rounded-2xl focus:bg-white focus:border-blue-700 focus:ring-4 focus:ring-blue-700/10 outline-none transition-all font-medium text-slate-800"
                      autoFocus
                  />
                </div>
            </div>

            <div className="space-y-2">
                <label className="text-xs font-bold text-blue-900/60 uppercase tracking-wider ml-1">Select Semester</label>
                <div className="grid grid-cols-4 gap-2">
                    {[1,2,3,4,5,6,7,8].map(sem => (
                        <button
                            key={sem}
                            type="button"
                            onClick={() => setFormData(prev => ({ ...prev, semester: sem.toString() }))}
                            className={`
                                py-3 rounded-xl font-bold text-sm transition-all active:scale-95
                                ${formData.semester === sem.toString() 
                                    ? 'bg-gradient-to-r from-blue-700 to-indigo-600 text-white shadow-lg shadow-blue-700/30 ring-2 ring-offset-2 ring-blue-700' 
                                    : 'bg-slate-50 text-slate-600 hover:bg-blue-50 hover:text-blue-700 border border-slate-100'}
                            `}
                        >
                            {sem}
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
            <h2 className="text-xl font-bold text-slate-800">Time Crunch</h2>
            <p className="text-sm text-slate-500">Be honest, how much time do you have?</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
             <SelectionCard 
                title="Panic Mode" 
                subtitle="< 5 Hours"
                icon={AlertTriangle} 
                colorType="warning" 
                selected={formData.timeAvailable === '4_hours'} 
                onClick={() => setFormData(prev => ({ ...prev, timeAvailable: '4_hours' }))} 
            />
            <SelectionCard 
                title="1 Night" 
                subtitle="Standard"
                icon={Moon} 
                colorType="brand" 
                selected={formData.timeAvailable === '1_night'} 
                onClick={() => setFormData(prev => ({ ...prev, timeAvailable: '1_night' }))} 
            />
            <SelectionCard 
                title="2 Days" 
                subtitle="Balanced"
                icon={Sun} 
                colorType="indigo" 
                selected={formData.timeAvailable === '2_days'} 
                onClick={() => setFormData(prev => ({ ...prev, timeAvailable: '2_days' }))} 
            />
            <SelectionCard 
                title="1 Week" 
                subtitle="Detailed"
                icon={Calendar} 
                colorType="purple" 
                selected={formData.timeAvailable === '1_week'} 
                onClick={() => setFormData(prev => ({ ...prev, timeAvailable: '1_week' }))} 
            />
        </div>
    </div>
  );

  return (
    // UPDATED LAYOUT CONTAINER
    // Mobile: justify-start, pt-4 (Near Top)
    // Desktop: md:justify-center, md:pt-0 (Centered)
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
              <div className="mb-10">
                <WritingLoader />
              </div>
              
              <h3 className="text-2xl font-bold text-slate-800 mb-2">Exam Rescue AI</h3>
              <motion.p 
                  key={loadingText}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-blue-600/80 font-medium min-h-[24px]"
              >
                {loadingText}
              </motion.p>
            </motion.div>
          )}

          {appState === 'input' && (
            <GlassCard key="input" className="min-h-[500px] flex flex-col">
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
                        Next Step <ArrowRight size={20} />
                      </button>
                  ) : (
                      <button 
                        onClick={handleSubmit}
                        className="w-full py-4 bg-gradient-to-r from-blue-800 via-indigo-700 to-purple-700 text-white rounded-2xl font-bold text-lg hover:shadow-lg hover:shadow-indigo-500/25 active:scale-[0.98] transition-all flex items-center justify-center gap-2 group"
                      >
                        <Sparkles className="w-5 h-5 text-amber-200 fill-amber-200 animate-pulse" />
                        Generate Roadmap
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