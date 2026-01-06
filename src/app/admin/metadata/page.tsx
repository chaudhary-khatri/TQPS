"use client";

import MetadataManager from "../components/MetadataManager";
import { ArrowLeft, Database } from "lucide-react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";

export default function MetadataPage() {
  const router = useRouter();

  return (
    <>
      {/* --- Ambient Background (Matches Repository Pages) --- */}
      <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-blue-300/20 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-purple-300/20 blur-[120px]" />
        <div className="absolute top-[40%] left-[40%] w-[20%] h-[20%] rounded-full bg-indigo-300/10 blur-[100px]" />
      </div>

      <div className="min-h-screen pt-4 pb-12 sm:pt-8 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          
          {/* Back Button */}
          <div className="mb-6">
            <button 
              onClick={() => router.back()} 
              className="group flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-colors pl-2"
            >
                <div className="p-2 rounded-full bg-white/60 border border-slate-200/50 shadow-sm group-hover:shadow-md transition-all backdrop-blur-sm">
                    <ArrowLeft className="h-4 w-4" />
                </div>
                <span className="font-medium text-sm">Back to Dashboard</span>
            </button>
          </div>

          <header className="mb-10">
              <motion.div 
                initial={{ opacity: 0, y: 20 }} 
                animate={{ opacity: 1, y: 0 }} 
                className="flex items-center gap-3 mb-3"
              >
                <div className="p-2 bg-indigo-600 rounded-lg shadow-lg shadow-indigo-500/30">
                    <Database className="h-6 w-6 text-white" />
                </div>
                <h1 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight">
                    Metadata <span className="text-indigo-600">Manager</span>
                </h1>
              </motion.div>
              
              <motion.p 
                initial={{ opacity: 0, y: 20 }} 
                animate={{ opacity: 1, y: 0 }} 
                transition={{ delay: 0.1 }} 
                className="text-slate-500 max-w-2xl text-base md:text-lg"
              >
                 Scan your Firestore collections to populate the filter dropdowns (Universities, Courses, etc.) used on the public repository pages.
              </motion.p>
          </header>
          
          {/* Render the Manager Component */}
          <MetadataManager />
        </div>
      </div>
    </>
  );
}