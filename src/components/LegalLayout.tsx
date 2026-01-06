'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Calendar } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function LegalLayout({ 
  title, 
  lastUpdated, 
  children 
}: { 
  title: string; 
  lastUpdated: string; 
  children: React.ReactNode 
}) {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-[#F5F7FA] py-12 px-4 sm:px-6 relative font-sans text-slate-800 selection:bg-indigo-100 selection:text-indigo-900">
      
      {/* --- Ambient Background (Matches App Theme) --- */}
      <div className="fixed inset-0 -z-10 overflow-hidden pointer-events-none">
         <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] rounded-full bg-blue-300/20 blur-[120px]" />
         <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] rounded-full bg-indigo-300/20 blur-[120px]" />
      </div>

      <div className="max-w-4xl mx-auto">
        {/* Back Button */}
        <button 
          onClick={() => router.back()} 
          className="group flex items-center gap-2 text-slate-500 hover:text-slate-900 mb-8 transition-colors"
        >
          <div className="p-2 bg-white/80 backdrop-blur-sm rounded-full shadow-sm border border-slate-200 group-hover:scale-110 transition-transform">
            <ArrowLeft className="w-4 h-4" />
          </div>
          <span className="font-bold text-sm">Back</span>
        </button>

        {/* Header */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-3xl md:text-5xl font-extrabold text-slate-900 mb-4 tracking-tight leading-tight">{title}</h1>
          <div className="flex items-center gap-2 text-slate-500 text-sm font-medium">
            <div className="p-1.5 bg-white rounded-lg shadow-sm border border-slate-100">
                <Calendar className="w-4 h-4 text-indigo-500" />
            </div>
            <span>Last Updated: {lastUpdated}</span>
          </div>
        </motion.div>

        {/* Content Card (Glassmorphism) */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="
            bg-white/70 backdrop-blur-xl 
            border border-white/50 shadow-[0_8px_30px_rgb(0,0,0,0.04)]
            rounded-3xl p-8 md:p-12
          "
        >
          {/* Manual styling wrapper to match 'prose' but without plugin dependency */}
          <div className="space-y-6 text-base md:text-lg leading-relaxed text-slate-600">
            <style jsx global>{`
              .legal-content h3 { 
                  font-size: 1.5rem; 
                  font-weight: 800; 
                  color: #0f172a; /* slate-900 */
                  margin-top: 3rem; 
                  margin-bottom: 1.25rem; 
                  letter-spacing: -0.025em;
              }
              .legal-content p { 
                  margin-bottom: 1.5rem; 
                  color: #475569; /* slate-600 */
                  line-height: 1.75;
              }
              .legal-content ul { 
                  list-style-type: none; 
                  padding-left: 0; 
                  margin-bottom: 2rem; 
              }
              .legal-content li { 
                  margin-bottom: 0.75rem; 
                  padding-left: 1.5rem;
                  position: relative;
              }
              .legal-content li::before {
                  content: "•";
                  color: #6366f1; /* indigo-500 */
                  font-weight: bold;
                  position: absolute;
                  left: 0;
              }
              .legal-content strong { 
                  color: #1e293b; /* slate-800 */
                  font-weight: 700; 
              }
              .legal-content a { 
                  color: #4f46e5; /* indigo-600 */
                  text-decoration: none; 
                  font-weight: 600; 
                  transition: color 0.2s;
              }
              .legal-content a:hover { 
                  color: #4338ca; /* indigo-700 */
                  text-decoration: underline; 
              }
            `}</style>
            
            <div className="legal-content">
              {children}
            </div>
          </div>
        </motion.div>
        
        {/* Footer */}
        <div className="mt-12 text-center border-t border-slate-200/60 pt-8">
          <p className="text-slate-400 text-xs font-medium uppercase tracking-widest">
            © {new Date().getFullYear()} TheQuestionPapers
          </p>
        </div>
      </div>
    </div>
  );
}