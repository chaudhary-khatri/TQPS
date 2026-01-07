'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { doc, getDoc, setDoc, deleteDoc, serverTimestamp, increment, updateDoc } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '@/lib/firebaseConfig';
import { 
  ArrowLeft, Sparkles, Share2, Copy, 
  Calendar, BookOpen, ChevronRight,
  Check, Hash, List, 
  Bookmark, BookmarkCheck, Star, ThumbsUp, BrainCircuit,
  Volume2, StopCircle, Printer, Globe, Settings, X, Eye,
  Plus
} from 'lucide-react';
import { motion, useScroll, useSpring, AnimatePresence } from 'framer-motion';
import { toast } from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

// --- COMPONENTS ---

const GlassCard = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`bg-white/80 backdrop-blur-xl border border-white/60 shadow-sm rounded-2xl md:rounded-3xl overflow-hidden print:shadow-none print:border-none print:bg-white print:rounded-none ${className}`}>
    {children}
  </div>
);

const Badge = ({ icon: Icon, label, color = "indigo" }: any) => {
  const colorStyles: any = {
    indigo: "bg-indigo-50 text-indigo-700 border-indigo-100 print:border-slate-300 print:text-slate-700 print:bg-transparent",
    slate: "bg-slate-100 text-slate-600 border-slate-200 print:border-slate-300 print:bg-transparent",
  };
  return (
    <span className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] md:text-xs font-bold border ${colorStyles[color] || colorStyles.slate}`}>
      {Icon && <Icon className="w-3 h-3 md:w-3.5 md:h-3.5" />}
      {label}
    </span>
  );
};

const CopyButton = ({ text }: { text: string }) => {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success("Code copied!");
  };
  return (
    <button onClick={handleCopy} className="absolute top-3 right-3 p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition-all print:hidden">
      {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
    </button>
  );
};

const TocItem = ({ text, level, activeId }: { text: string, level: number, activeId: string }) => {
  const id = text.toLowerCase().replace(/[^\w]+/g, '-');
  return (
    <a 
      href={`#${id}`}
      className={`
        block py-2 text-sm border-l-2 pl-4 transition-all
        ${activeId === id 
          ? 'border-indigo-600 text-indigo-700 font-bold bg-indigo-50/50 rounded-r-lg' 
          : 'border-slate-200 text-slate-500 hover:text-slate-800 hover:border-slate-300'}
        ${level === 3 ? 'ml-4 text-xs' : ''}
      `}
    >
      {text}
    </a>
  );
};

// --- VOICE SETTINGS MODAL ---
const VoiceSettingsModal = ({ isOpen, onClose, voices, currentVoice, onSelect, rate, onRateChange }: any) => {
    if (!isOpen) return null;
    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm print:hidden">
            <motion.div 
                initial={{ opacity: 0, scale: 0.95 }} 
                animate={{ opacity: 1, scale: 1 }}
                className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-white/50"
            >
                <div className="flex justify-between items-center mb-6">
                    <h3 className="font-bold text-lg text-slate-800 flex items-center gap-2">
                        <Volume2 className="w-5 h-5 text-indigo-600" /> Audio Settings
                    </h3>
                    <button onClick={onClose} className="p-1 rounded-full hover:bg-slate-100"><X className="w-5 h-5 text-slate-400" /></button>
                </div>

                <div className="space-y-5">
                    <div>
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">Voice Selection</label>
                        <select 
                            className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500"
                            value={currentVoice?.name || ""}
                            onChange={(e) => {
                                const selected = voices.find((v: any) => v.name === e.target.value);
                                onSelect(selected);
                            }}
                        >
                            {voices.map((v: any) => (
                                <option key={v.name} value={v.name}>
                                    {v.name.replace('Google', '').replace('Microsoft', '').trim()} ({v.lang})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block flex justify-between">
                            <span>Speed</span>
                            <span>{rate}x</span>
                        </label>
                        <input 
                            type="range" min="0.5" max="2" step="0.1" 
                            value={rate}
                            onChange={(e) => onRateChange(parseFloat(e.target.value))}
                            className="w-full accent-indigo-600 h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                        />
                    </div>
                </div>

                <button onClick={onClose} className="w-full mt-6 py-3 bg-indigo-600 text-white rounded-xl font-bold text-sm hover:bg-indigo-700 transition-colors">
                    Done
                </button>
            </motion.div>
        </div>
    );
};

export default function AINoteDetail() {
  const { id } = useParams();
  const router = useRouter();
  
  // Data State
  const [note, setNote] = useState<any>(null);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  // Feature State
  const [isSaved, setIsSaved] = useState(false);
  const [savingAction, setSavingAction] = useState(false);
  
  // Mobile FAB State
  const [isFabOpen, setIsFabOpen] = useState(false);
  
  // SPEECH STATE
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [currentVoice, setCurrentVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [speechRate, setSpeechRate] = useState(1);
  const [showVoiceSettings, setShowVoiceSettings] = useState(false);
  
  // Rating State
  const [averageRating, setAverageRating] = useState(0);
  const [ratingCount, setRatingCount] = useState(0);
  const [userHasRated, setUserHasRated] = useState(false);

  // UI State
  const [headings, setHeadings] = useState<{ text: string, level: number }[]>([]);
  const [activeSection, setActiveSection] = useState('');
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 100, damping: 30, restDelta: 0.001 });

  // View Count Ref
  const hasIncrementedView = useRef(false);

  // --- INIT VOICES ---
  useEffect(() => {
    const loadVoices = () => {
        const available = window.speechSynthesis.getVoices();
        setVoices(available);
        const preferred = available.find(v => v.name.includes("Google US English")) 
                        || available.find(v => v.name.includes("Samantha"))
                        || available.find(v => v.lang === "en-US")
                        || available[0];
        if (preferred) setCurrentVoice(preferred);
    };
    loadVoices();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
        window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, []);

  // --- INIT DATA ---
  useEffect(() => {
    const init = async () => {
      // 1. Auth Listener
      const unsub = onAuthStateChanged(auth, async (currentUser) => {
        setUser(currentUser);
        if (currentUser && id) {
           try {
             const savedRef = doc(db, `users/${currentUser.uid}/savedNotes/${id}`);
             const savedSnap = await getDoc(savedRef);
             setIsSaved(savedSnap.exists());
           } catch(e) {}
        }
      });

      // 2. Fetch Note
      if (id) {
        try {
          const docRef = doc(db, 'ai_notes', id as string);
          
          // --- VIEW COUNT LOGIC ---
          const storageKey = `viewed_ainote_${id}`;
          const sessionView = sessionStorage.getItem(storageKey);

          if (!sessionView && !hasIncrementedView.current) {
              hasIncrementedView.current = true;
              updateDoc(docRef, { views: increment(1) })
                  .then(() => sessionStorage.setItem(storageKey, "true"))
                  .catch(e => console.warn("View increment error:", e));
          }
          // ---------------------------------------------

          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            const data = docSnap.data();
            setNote(data);
            
            const rSum = data.ratingSum || 0;
            const rCount = data.ratingCount || 0;
            setAverageRating(rCount > 0 ? rSum / rCount : 0);
            setRatingCount(rCount);

            const lines = data.content.split('\n');
            const extracted = lines
              .filter((l: string) => l.startsWith('## ') || l.startsWith('### '))
              .map((l: string) => ({
                text: l.replace(/^#+\s/, ''),
                level: l.startsWith('### ') ? 3 : 2
              }));
            setHeadings(extracted);
          }
        } catch (error) { console.error(error); } 
        finally { setLoading(false); }
      }
      return () => unsub();
    };
    init();
    return () => window.speechSynthesis.cancel();
  }, [id]);

  useEffect(() => {
    const handleScroll = () => {
      const sections = document.querySelectorAll('h2, h3');
      let current = '';
      sections.forEach((section) => {
        if (window.scrollY >= (section as HTMLElement).offsetTop - 150) current = section.id;
      });
      setActiveSection(current);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [headings]);

  // --- HANDLERS ---

  const handleSave = async () => {
    if (!user) { toast.error("Login to save"); return; }
    setSavingAction(true);
    try {
      const savedRef = doc(db, `users/${user.uid}/savedNotes/${id}`);
      if (isSaved) {
        await deleteDoc(savedRef);
        setIsSaved(false);
        toast.success("Removed Bookmark");
      } else {
        await setDoc(savedRef, {
          noteId: id,
          title: note.title,
          subject: note.subject,
          summary: note.summary,
          savedAt: serverTimestamp(),
          type: 'ai-note'
        });
        setIsSaved(true);
        toast.success("Saved to Bookmarks");
      }
    } catch (e) { toast.error("Failed to save"); } 
    finally { setSavingAction(false); }
  };

  const handleShare = async () => {
    const shareData = {
        title: note.title,
        text: `Check out these AI notes on ${note.subject}: ${note.summary}`,
        url: window.location.href,
    };

    if (navigator.share) {
        try {
            await navigator.share(shareData);
        } catch (err) { console.log("Share canceled"); }
    } else {
        navigator.clipboard.writeText(window.location.href);
        toast.success("Link copied to clipboard!");
    }
  };

  const handleRate = async (score: number) => {
    if (!user) { toast.error("Login to rate"); return; }
    if (userHasRated) { toast.error("You already rated this session!"); return; }
    
    // Optimistic Update
    const newCount = ratingCount + 1;
    const newSum = (averageRating * ratingCount) + score;
    setAverageRating(newSum / newCount);
    setRatingCount(newCount);
    setUserHasRated(true);
    toast.success(`Rated ${score} Stars!`);

    try {
        const noteRef = doc(db, 'ai_notes', id as string);
        await updateDoc(noteRef, {
            ratingSum: increment(score),
            ratingCount: increment(1)
        });
    } catch(e) { console.error(e); }
  };

  const toggleSpeech = () => {
    if (isSpeaking) {
        window.speechSynthesis.cancel();
        setIsSpeaking(false);
    } else {
        const utterance = new SpeechSynthesisUtterance(note.content.replace(/[#*`]/g, ''));
        if (currentVoice) utterance.voice = currentVoice;
        utterance.rate = speechRate;
        utterance.pitch = 1;
        utterance.onend = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utterance);
        setIsSpeaking(true);
        toast.success("Reading notes aloud...");
    }
  };

  const startQuiz = () => {
     const params = new URLSearchParams({ subject: note.subject, topic: note.title });
     router.push(`/mock-test?${params.toString()}`);
  };

  if (loading) return <div className="min-h-screen bg-[#F5F7FA] flex items-center justify-center"><div className="w-10 h-10 border-4 border-indigo-500 rounded-full animate-spin border-t-transparent"></div></div>;
  if (!note) return <div className="min-h-screen flex items-center justify-center">Note not found</div>;

  return (
    // ADJUSTMENT: Added pt-20 (top) and pb-24 (bottom) to avoid overlap with existing global navs
    <div className="min-h-screen bg-[#F5F7FA] text-slate-800 font-sans pt-20 pb-24 relative selection:bg-indigo-100 selection:text-indigo-900 print:bg-white print:p-0 print:h-auto print:overflow-visible">
       
       <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10 print:hidden">
          <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] bg-purple-200/40 rounded-full blur-[100px]" />
          <div className="absolute top-[20%] left-[-10%] w-[600px] h-[600px] bg-blue-200/40 rounded-full blur-[100px]" />
       </div>

       <motion.div className="fixed top-14 left-0 right-0 h-1.5 bg-indigo-600 origin-left z-[60] print:hidden" style={{ scaleX }} />

       {/* HEADER: Adjusted top position (top-14) to sit BELOW global navtop */}
       <header className="fixed top-14 w-full z-40 bg-[#F5F7FA]/90 backdrop-blur-md border-b border-slate-200 print:hidden transition-all duration-300">
          <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
             <div className="flex items-center gap-3 md:gap-4 overflow-hidden">
               <button onClick={() => router.back()} className="p-2 hover:bg-white rounded-full transition-all text-slate-500 hover:text-slate-900 border border-transparent hover:border-slate-200 flex-shrink-0">
                  <ArrowLeft className="w-5 h-5" />
               </button>
               <span className="text-sm md:text-base font-bold text-slate-800 truncate">{note.title}</span>
             </div>
             
             {/* Only Voice Settings allowed here */}
             <div className="flex items-center gap-2 flex-shrink-0">
                <button 
                   onClick={() => setShowVoiceSettings(true)}
                   className="p-2 rounded-full hover:bg-white/50 text-indigo-600 border border-transparent transition-all"
                   title="Voice Settings"
                >
                   <Settings className="w-5 h-5" />
                </button>
             </div>
          </div>
       </header>

       {/* SPACER not needed due to global pt-20 on container */}
       
       <main className="max-w-7xl mx-auto px-4 pt-4 md:pt-8 print:p-0 print:max-w-none print:w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 print:block">
              
              {/* MAIN CONTENT */}
              <div className="lg:col-span-8 space-y-4 md:space-y-6 print:w-full">
                
                {/* Hero Card */}
                <GlassCard className="p-5 md:p-8 relative overflow-visible print:border-b print:border-slate-300 print:mb-8 print:p-0">
                   <div className="absolute -top-6 -right-6 text-indigo-100 opacity-50 rotate-12 hidden md:block print:hidden">
                      <Sparkles className="w-32 h-32" />
                   </div>

                   <div className="relative z-10">
                       <div className="flex flex-wrap gap-2 mb-3 md:mb-4 print:mb-2">
                           <Badge icon={BookOpen} label={note.subject} color="indigo" />
                           <Badge icon={Calendar} label={new Date(note.createdAt?.seconds * 1000 || Date.now()).toLocaleDateString()} color="slate" />
                           <Badge icon={Eye} label={`${note.views || 0}`} color="slate" />
                       </div>
                       
                       <h1 className="text-2xl md:text-4xl lg:text-5xl font-extrabold text-slate-900 mb-4 md:mb-6 leading-tight print:text-4xl print:text-black">
                          {note.title}
                       </h1>
    
                       <div className="p-4 md:p-5 bg-indigo-50/50 border border-indigo-100 rounded-xl md:rounded-2xl print:bg-white print:border-l-4 print:border-indigo-600 print:border-t-0 print:border-r-0 print:border-b-0 print:rounded-none print:pl-4 print:p-0">
                          <h3 className="text-indigo-900 text-xs font-bold uppercase tracking-widest mb-2 flex items-center gap-2 print:text-black">
                            <Sparkles className="w-4 h-4 text-indigo-500 print:hidden" /> Summary
                          </h3>
                          <p className="text-slate-700 text-sm md:text-base leading-relaxed font-medium print:text-slate-900">
                            {note.summary}
                          </p>
                       </div>

                       {/* Instructive Diagram Tag */}
                       <div className="mt-4 opacity-70">
                          {``}
                       </div>
                   </div>
                </GlassCard>

                <div className="lg:hidden print:hidden">
                    <details className="group bg-white/80 backdrop-blur-xl border border-white/60 shadow-sm rounded-2xl overflow-hidden">
                        <summary className="flex items-center justify-between p-4 cursor-pointer font-bold text-slate-700 text-sm">
                            <span className="flex items-center gap-2"><List className="w-4 h-4 text-indigo-500" /> Table of Contents</span>
                            <ChevronRight className="w-4 h-4 transition-transform group-open:rotate-90 text-slate-400" />
                        </summary>
                        <nav className="flex flex-col px-4 pb-4 max-h-[40vh] overflow-y-auto">
                            {headings.map((heading, i) => (
                                <TocItem key={i} text={heading.text} level={heading.level} activeId={activeSection} />
                            ))}
                        </nav>
                    </details>
                </div>

                <GlassCard className="p-5 md:p-10 print:shadow-none print:border-none print:bg-white print:p-0">
                    <article className="prose prose-slate prose-lg max-w-none 
                          prose-headings:font-bold prose-headings:text-slate-900 prose-headings:text-xl md:prose-headings:text-2xl
                          prose-p:text-slate-600 prose-p:leading-7 md:prose-p:leading-8 prose-p:text-sm md:prose-p:text-base
                          prose-a:text-indigo-600 prose-a:no-underline 
                          prose-code:text-indigo-600 prose-code:bg-indigo-50 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded-md
                          print:prose-p:text-black print:prose-headings:text-black
                          print:prose-code:bg-slate-50 print:prose-code:text-black print:prose-code:border print:prose-code:border-slate-200"
                    >
                       <ReactMarkdown 
                          remarkPlugins={[remarkGfm]}
                          components={{
                            code({node, inline, className, children, ...props}: any) {
                              const match = /language-(\w+)/.exec(className || '');
                              const isBlock = !inline && match;
                              return isBlock ? (
                                <div className="relative group my-6 md:my-8 rounded-xl md:rounded-2xl overflow-hidden shadow-xl bg-[#1e293b] print:shadow-none print:border print:border-slate-300 print:bg-slate-50 print:rounded-lg">
                                  <div className="flex items-center justify-between px-4 py-2 bg-[#0f172a] border-b border-slate-700 print:hidden">
                                    <span className="text-xs text-slate-400 font-mono font-bold uppercase">{match[1]}</span>
                                    <CopyButton text={String(children).replace(/\n$/, '')} />
                                  </div>
                                  <pre className="p-4 md:p-6 overflow-x-auto text-xs md:text-sm font-mono text-slate-300 leading-relaxed bg-[#1e293b] m-0 print:bg-slate-50 print:text-black print:whitespace-pre-wrap">
                                    <code className={className} {...props}>{children}</code>
                                  </pre>
                                </div>
                              ) : (
                                <code className="bg-slate-100 text-indigo-600 px-1 py-0.5 rounded font-mono text-xs md:text-sm print:bg-transparent print:text-black print:font-bold" {...props}>{children}</code>
                              )
                            },
                            h2: ({node, ...props}) => {
                               const id = props.children?.toString().toLowerCase().replace(/[^\w]+/g, '-');
                               return <h2 id={id} className="group flex items-center gap-2 mt-8 md:mt-10 mb-3 md:mb-4 scroll-mt-32 print:text-black" {...props}>
                                  {props.children}
                                  <a href={`#${id}`} className="opacity-0 group-hover:opacity-100 transition-all text-slate-300 hover:text-indigo-500 hidden md:inline-block print:hidden">
                                     <Hash className="w-5 h-5" />
                                  </a>
                               </h2>
                            }
                          }}
                       >
                          {note.content}
                       </ReactMarkdown>
                    </article>

                    {/* RATING */}
                    <div className="mt-8 md:mt-12 pt-6 md:pt-8 border-t border-slate-100 print:hidden">
                        <div className="flex flex-col md:flex-row md:items-center justify-between mb-4 gap-2">
                            <h4 className="font-bold text-slate-800 flex items-center gap-2 text-sm md:text-base">
                                <ThumbsUp className="w-4 h-4 text-indigo-500" /> Rate this note
                            </h4>
                            <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded-md w-fit">
                                {ratingCount > 0 
                                    ? `Community Score: ${averageRating.toFixed(1)} (${ratingCount})`
                                    : "No ratings yet"
                                }
                            </span>
                        </div>
                        <div className="flex gap-2">
                            {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                    key={star}
                                    onClick={() => handleRate(star)}
                                    disabled={userHasRated}
                                    className={`p-1.5 md:p-2 rounded-lg transition-all ${Math.round(averageRating) >= star ? 'text-amber-400 bg-amber-50' : 'text-slate-200 hover:text-amber-300 hover:bg-slate-50'}`}
                                >
                                    <Star className={`w-6 h-6 md:w-8 md:h-8 ${Math.round(averageRating) >= star ? 'fill-amber-400' : 'fill-slate-100'}`} />
                                </button>
                            ))}
                        </div>
                    </div>
                </GlassCard>
             </div>

             {/* SIDEBAR (Desktop - Hidden on Print & Mobile) */}
             <div className="hidden lg:block lg:col-span-4 print:hidden">
                <div className="sticky top-24 space-y-6">
                   <GlassCard className="p-6">
                      <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                        <List className="w-4 h-4 text-indigo-500" /> Contents
                      </h4>
                      <nav className="flex flex-col max-h-[50vh] overflow-y-auto custom-scrollbar pr-2">
                          {headings.map((heading, i) => (
                             <TocItem key={i} text={heading.text} level={heading.level} activeId={activeSection} />
                          ))}
                      </nav>
                   </GlassCard>

                   <div className="p-6 bg-gradient-to-br from-indigo-600 to-purple-700 rounded-3xl text-white shadow-xl shadow-indigo-500/20">
                      <div className="flex items-center gap-3 mb-4">
                          <div className="p-2.5 bg-white/10 backdrop-blur rounded-xl">
                            <Sparkles className="w-6 h-6 text-amber-300" />
                          </div>
                          <div>
                             <h4 className="font-bold text-lg">Practice Mode</h4>
                             <p className="text-indigo-200 text-xs">Test your knowledge</p>
                          </div>
                      </div>
                      <button onClick={startQuiz} className="w-full py-3.5 bg-white text-indigo-700 rounded-xl text-sm font-bold transition-transform active:scale-95 flex items-center justify-center gap-2 hover:bg-indigo-50 shadow-lg">
                          <BrainCircuit className="w-4 h-4" /> Start Practice Quiz
                      </button>
                   </div>
                </div>
             </div>
          </div>
       </main>

       {/* --- WATERMARK (Print Only) --- */}
       <div className="hidden print:flex fixed bottom-0 left-0 w-full justify-between items-center p-8 border-t border-slate-300 text-slate-500 text-xs font-medium bg-white">
           <div className="flex items-center gap-2">
               <Globe className="w-3 h-3" />
               <span>TheQuestionPapers.com</span>
           </div>
           <span>Generated by AI • {new Date().toLocaleDateString()}</span>
       </div>

       {/* --- UNIFIED MOBILE ACTION BUTTON (FAB) --- */}
       {/* Adjusted position: bottom-24 to float ABOVE global bottom nav */}
       <div className="fixed bottom-24 right-6 z-50 lg:hidden print:hidden">
          <AnimatePresence>
            {isFabOpen && (
              <motion.div 
                initial={{ opacity: 0, y: 10, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.9 }}
                className="absolute bottom-16 right-0 flex flex-col items-end gap-3 mb-2"
              >
                  {/* Share */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-600 bg-white/80 backdrop-blur px-2 py-1 rounded-md shadow-sm">Share</span>
                    <button onClick={handleShare} className="w-10 h-10 rounded-full bg-white text-slate-600 shadow-lg flex items-center justify-center">
                       <Share2 className="w-4 h-4" />
                    </button>
                  </div>
                  
                  {/* Save */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-600 bg-white/80 backdrop-blur px-2 py-1 rounded-md shadow-sm">{isSaved ? 'Saved' : 'Save'}</span>
                    <button onClick={handleSave} className={`w-10 h-10 rounded-full shadow-lg flex items-center justify-center ${isSaved ? 'bg-indigo-100 text-indigo-600' : 'bg-white text-slate-600'}`}>
                       {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Read Aloud */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-600 bg-white/80 backdrop-blur px-2 py-1 rounded-md shadow-sm">Read</span>
                    <button onClick={toggleSpeech} className={`w-10 h-10 rounded-full shadow-lg flex items-center justify-center ${isSpeaking ? 'bg-indigo-100 text-indigo-600 animate-pulse' : 'bg-white text-slate-600'}`}>
                       {isSpeaking ? <StopCircle className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                  </div>

                   {/* Quiz */}
                   <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-600 bg-white/80 backdrop-blur px-2 py-1 rounded-md shadow-sm">Quiz</span>
                    <button onClick={startQuiz} className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 shadow-lg flex items-center justify-center border border-indigo-100">
                       <BrainCircuit className="w-4 h-4" />
                    </button>
                  </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Main Toggle Button */}
          <button 
            onClick={() => setIsFabOpen(!isFabOpen)}
            className={`w-14 h-14 rounded-full shadow-2xl flex items-center justify-center text-white transition-all duration-300 ${isFabOpen ? 'bg-slate-800 rotate-45' : 'bg-indigo-600 hover:bg-indigo-700'}`}
          >
             <Plus className="w-7 h-7" />
          </button>
       </div>

       {/* --- VOICE SETTINGS MODAL --- */}
       <VoiceSettingsModal 
         isOpen={showVoiceSettings}
         onClose={() => setShowVoiceSettings(false)}
         voices={voices}
         currentVoice={currentVoice}
         onSelect={setCurrentVoice}
         rate={speechRate}
         onRateChange={setSpeechRate}
       />

    </div>
  );
}