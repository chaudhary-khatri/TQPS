'use client';

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { 
  ArrowLeft, 
  Search, 
  ChevronDown, 
  HelpCircle, 
  MessageCircle,
  FileText,
  ShieldCheck,
  Zap,
  Users,
  Database
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

// --- Design Component: Glass Card ---
const GlassCard = ({ children, className = "", delay = 0, hoverEffect = false }: { children: React.ReactNode; className?: string, delay?: number, hoverEffect?: boolean }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay: delay, ease: "easeOut" }}
    className={`
      relative overflow-hidden
      bg-white/70 backdrop-blur-xl 
      border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)]
      rounded-3xl
      ${hoverEffect ? 'hover:shadow-[0_8px_30px_rgb(0,0,0,0.08)] transition-shadow duration-300' : ''}
      ${className}
    `}
  >
    {children}
  </motion.div>
);

interface FAQItem {
  question: string;
  answer: string;
  category?: string;
  icon?: React.ReactNode;
}

// --- Icons Mapping for Categories ---
const getCategoryIcon = (category: string) => {
  switch (category) {
    case 'features': return <Zap className="h-5 w-5 text-amber-500" />;
    case 'security': return <ShieldCheck className="h-5 w-5 text-emerald-500" />;
    case 'account': return <Users className="h-5 w-5 text-blue-500" />;
    case 'content': return <FileText className="h-5 w-5 text-purple-500" />;
    case 'general': 
    default: return <HelpCircle className="h-5 w-5 text-indigo-500" />;
  }
};

const faqs: FAQItem[] = [
  {
    question: "What is QuestionPapers.ai?",
    answer: "QuestionPapers.ai is an educational platform that provides one‑stop access to past question papers, AI‑generated notes, and AI‑based mock tests to help students excel.",
    category: "general"
  },
  {
    question: "How do I access the AI-generated notes?",
    answer: "Simply subscribe to one of our plans. Once logged in, navigate to the AI‑Generated Notes section in your dashboard to generate and view your notes.",
    category: "features"
  },
  {
    question: "How are AI mock tests generated?",
    answer: "Our AI mock tests are generated based on previous years' question paper patterns—including question types, section-wise distribution, marking schemes, and difficulty levels—ensuring a realistic exam simulation.",
    category: "features"
  },
  {
    question: "How can I upgrade my subscription?",
    answer: "You can upgrade your subscription through your dashboard. Lower-tier plans have limitations, and an upgrade unlocks full access to features such as interactive AI mock tests and extended notes generation.",
    category: "account"
  },
  {
    question: "Is my data secure?",
    answer: "Yes, your data is secure. We use Firebase for authentication, storage, and database management, following industry best practices to protect your information.",
    category: "security"
  },
  {
    question: "Can I download question papers?",
    answer: "Yes, all subscribers can download question papers in PDF format. Higher-tier plans offer unlimited downloads, while basic plans have a monthly download limit.",
    category: "features"
  },
  {
    question: "Do you offer institutional plans?",
    answer: "Yes, we offer special plans for educational institutions. Contact our sales team at institutions@questionpapers.ai for custom pricing and features.",
    category: "account"
  },
  {
    question: "How often is content updated?",
    answer: "We update our question paper database weekly. AI-generated notes are refreshed monthly to incorporate syllabus changes and improvements to our AI models.",
    category: "content"
  }
];

const FAQItemComponent: React.FC<{
  faq: FAQItem;
  isOpen: boolean;
  onToggle: () => void;
  index: number;
}> = ({ faq, isOpen, onToggle, index }) => {
  return (
    <GlassCard className="!p-0 mb-4" delay={index * 0.05} hoverEffect={true}>
      <button
        aria-expanded={isOpen}
        className="w-full text-left p-6 flex justify-between items-center focus:outline-none group"
        onClick={onToggle}
      >
        <div className="flex items-center gap-4">
          <div className={`p-2 rounded-xl bg-slate-50 border border-slate-100 group-hover:bg-white transition-colors`}>
             {getCategoryIcon(faq.category || 'general')}
          </div>
          <span className={`text-base md:text-lg font-bold text-slate-800 transition-colors ${isOpen ? 'text-indigo-600' : ''}`}>
            {faq.question}
          </span>
        </div>
        <motion.div
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.3 }}
          className={`p-2 rounded-full ${isOpen ? 'bg-indigo-50 text-indigo-600' : 'text-slate-400 group-hover:text-slate-600'}`}
        >
          <ChevronDown className="h-5 w-5" />
        </motion.div>
      </button>
      
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ 
              height: "auto", 
              opacity: 1,
              transition: {
                height: { duration: 0.3, ease: "easeOut" },
                opacity: { duration: 0.25, delay: 0.1 }
              }
            }}
            exit={{ 
              height: 0, 
              opacity: 0,
              transition: {
                height: { duration: 0.2, ease: "easeIn" },
                opacity: { duration: 0.1 }
              }
            }}
            className="overflow-hidden"
          >
            <div className="px-6 pb-6 pl-[4.5rem]">
              <p className="text-slate-600 leading-relaxed text-sm md:text-base">
                {faq.answer}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </GlassCard>
  );
};

const FAQPage: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const router = useRouter();
  
  // Extract unique categories
  // FIXED: Filter out undefined categories to ensure type safety (string[])
  const categories = ["all", ...Array.from(new Set(faqs.map(faq => faq.category).filter((c): c is string => !!c)))];
  
  // Filter FAQs
  const filteredFAQs = faqs.filter(faq => {
    const matchesSearch = faq.question.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          faq.answer.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = activeCategory === "all" || faq.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  useEffect(() => {
    setOpenIndex(null);
  }, [searchQuery, activeCategory]);

  const toggleFAQ = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <>
      {/* --- Ambient Background --- */}
      <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
        <div className="absolute top-[-10%] left-[20%] w-[40%] h-[40%] rounded-full bg-blue-300/20 blur-[120px]" />
        <div className="absolute bottom-[10%] right-[-5%] w-[30%] h-[30%] rounded-full bg-purple-300/20 blur-[120px]" />
      </div>

      <div className="min-h-screen py-8 mt-20 md:mt-0 font-sans text-slate-800">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-4xl">
          
          {/* Navigation */}
          <div className="mb-8">
            <button
              onClick={() => router.back()}
              className="group flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-colors"
            >
              <div className="p-2 rounded-full bg-white/60 border border-slate-200 shadow-sm group-hover:shadow-md transition-all backdrop-blur-sm">
                <ArrowLeft className="h-4 w-4" />
              </div>
              <span className="font-medium text-sm">Back to Dashboard</span>
            </button>
          </div>
          
          {/* Header */}
          <div className="text-center mb-10">
            <motion.div 
               initial={{ opacity: 0, scale: 0.9 }}
               animate={{ opacity: 1, scale: 1 }}
               className="inline-flex p-3 bg-white/40 border border-white/60 rounded-2xl shadow-sm backdrop-blur-md mb-4"
            >
                <HelpCircle className="h-8 w-8 text-indigo-500" />
            </motion.div>
            <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 mb-4 tracking-tight">
              How can we help you?
            </h1>
            <p className="text-slate-500 text-lg max-w-xl mx-auto">
              Search our knowledge base for answers to common questions about platform features, pricing, and more.
            </p>
          </div>
          
          {/* Search & Filter Section */}
          <div className="mb-10 space-y-6">
            {/* Search Bar */}
            <GlassCard className="!p-2 !rounded-2xl">
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Search className="h-5 w-5 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                </div>
                <input
                  type="text"
                  placeholder="Search for questions..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="block w-full pl-11 pr-4 py-3 bg-transparent border-none focus:ring-0 text-slate-800 placeholder:text-slate-400 text-base"
                />
              </div>
            </GlassCard>

            {/* Category Pills */}
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="flex flex-wrap justify-center gap-2"
            >
              {categories.map((category) => (
                <button
                  key={category}
                  onClick={() => setActiveCategory(category)}
                  className={`
                    px-4 py-2 rounded-xl text-sm font-semibold capitalize transition-all border
                    ${activeCategory === category
                      ? "bg-slate-900 text-white border-slate-900 shadow-md shadow-slate-900/20"
                      : "bg-white/60 text-slate-600 border-white/60 hover:bg-white hover:border-slate-200 shadow-sm"
                    }
                  `}
                >
                  {category}
                </button>
              ))}
            </motion.div>
          </div>
          
          {/* Results Info */}
          <div className="text-center mb-6">
             <span className="px-3 py-1 bg-slate-100 rounded-full text-xs font-semibold text-slate-500 uppercase tracking-wide">
                {filteredFAQs.length} {filteredFAQs.length === 1 ? 'Result' : 'Results'} Found
             </span>
          </div>
          
          {/* FAQ List */}
          <div className="space-y-4">
            {filteredFAQs.length > 0 ? (
              filteredFAQs.map((faq, index) => (
                <FAQItemComponent
                  key={index}
                  faq={faq}
                  isOpen={openIndex === index}
                  onToggle={() => toggleFAQ(index)}
                  index={index}
                />
              ))
            ) : (
              <GlassCard className="text-center py-16">
                <div className="bg-slate-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 border border-slate-100">
                   <Database className="h-8 w-8 text-slate-300" />
                </div>
                <h3 className="text-lg font-bold text-slate-800 mb-2">
                  No answers found
                </h3>
                <p className="text-slate-500 text-sm">
                  We couldn't find a match for "{searchQuery}". Try a different category or search term.
                </p>
              </GlassCard>
            )}
          </div>
          
          {/* Contact Support CTA */}
          <GlassCard className="mt-12 bg-gradient-to-br from-indigo-600 to-blue-600 border-none text-center !p-10 relative overflow-hidden group">
            {/* Background decoration */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-16 -mt-16 blur-3xl group-hover:bg-white/20 transition-all duration-700" />
            <div className="absolute bottom-0 left-0 w-48 h-48 bg-black/10 rounded-full -ml-10 -mb-10 blur-2xl" />
            
            <div className="relative z-10 flex flex-col items-center">
                <div className="w-12 h-12 bg-white/20 backdrop-blur rounded-2xl flex items-center justify-center mb-4 text-white shadow-lg">
                    <MessageCircle className="h-6 w-6" />
                </div>
                <h3 className="text-2xl font-bold text-white mb-2">Still need help?</h3>
                <p className="text-indigo-100 mb-8 max-w-md mx-auto text-sm leading-relaxed">
                  Can't find the answer you're looking for? Our support team is here to assist you with any questions.
                </p>
                <button
                  onClick={() => router.push("/contact")}
                  className="px-8 py-3 bg-white text-indigo-600 rounded-xl font-bold shadow-lg hover:shadow-xl hover:bg-slate-50 transition-all transform hover:-translate-y-0.5"
                >
                  Contact Support
                </button>
            </div>
          </GlassCard>

        </div>
      </div>
    </>
  );
};

export default FAQPage;