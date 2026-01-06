"use client";

import { useState } from "react";
import { collection, getDocs, doc, setDoc, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebaseConfig";
import { toast } from "react-hot-toast";
import { 
  RefreshCw, CheckCircle, FileText, Book, 
  Wrench 
} from "lucide-react";
import { motion } from "framer-motion";

// --- HELPER: Generate Keywords for "Contains" Search ---
const generateKeywords = (title: string): string[] => {
  if (!title) return [];
  const cleanTitle = title.toLowerCase().replace(/[^a-z0-9\s]/g, "");
  const words = cleanTitle.split(/\s+/).filter(w => w.length > 0);
  if (title.toLowerCase().includes("e-commerce")) words.push("ecommerce");
  return Array.from(new Set(words)); 
};

const GlassCard = ({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string, delay?: number }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.4, delay: delay, ease: "easeOut" }}
    className={`relative overflow-hidden bg-white/70 backdrop-blur-xl border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-3xl p-6 ${className}`}
  >
    {children}
  </motion.div>
);

interface ScanStats {
  totalDocs: number;
  universities: number;
  courses: number;
  subjects: number;
}

export default function MetadataManager() {
  const [paperLoading, setPaperLoading] = useState(false);
  const [paperStats, setPaperStats] = useState<ScanStats | null>(null);
  
  const [noteLoading, setNoteLoading] = useState(false);
  const [noteStats, setNoteStats] = useState<ScanStats | null>(null);

  const [repairLoading, setRepairLoading] = useState(false);

  // --- GENERATOR LOGIC ---
  const generateMetadata = async (
    sourceCollection: string, 
    targetDocId: string, 
    setLoading: (l: boolean) => void, 
    setStats: (s: ScanStats) => void
  ) => {
    setLoading(true);
    const toastId = toast.loading(`Scanning ${sourceCollection}...`);

    try {
      const querySnapshot = await getDocs(collection(db, sourceCollection));
      
      const universities = new Set<string>();
      const courses = new Set<string>();
      const subjects = new Set<string>();
      const years = new Set<number>();

      querySnapshot.forEach((doc) => {
        const data = doc.data();
        if (data.university) universities.add(data.university.trim());
        if (data.course) courses.add(data.course.trim());
        if (data.subject) subjects.add(data.subject.trim());
        if (data.year) years.add(Number(data.year));
      });

      const metadata = {
        universities: Array.from(universities).sort(),
        courses: Array.from(courses).sort(),
        subjects: Array.from(subjects).sort(),
        years: Array.from(years).sort((a, b) => b - a),
        lastUpdated: new Date().toISOString(),
        totalCount: querySnapshot.size
      };

      await setDoc(doc(db, "staticData", targetDocId), metadata);

      setStats({
        totalDocs: querySnapshot.size,
        universities: universities.size,
        courses: courses.size,
        subjects: subjects.size
      });

      toast.success(`${sourceCollection} metadata updated!`, { id: toastId });

    } catch (error) {
      console.error(error);
      toast.error("Scan failed.", { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  // --- REPAIR LOGIC (FIXED: BATCHING) ---
  const repairDatabase = async () => {
    setRepairLoading(true);
    const toastId = toast.loading("Generating search keywords (This may take a while)...");
    let updatedCount = 0;

    try {
      const collections = ["questionPapers", "notes"];
      
      for (const colName of collections) {
        const snapshot = await getDocs(collection(db, colName));
        
        // Firestore batch limit is 500. We must loop and commit in chunks.
        let batch = writeBatch(db);
        let batchCount = 0;

        for (const docSnap of snapshot.docs) {
          const data = docSnap.data();
          if (data.title) {
            const keywords = generateKeywords(data.title);
            
            batch.update(doc(db, colName, docSnap.id), {
              titleLower: data.title.toLowerCase(),
              keywords: keywords
            });
            
            batchCount++;
            updatedCount++;

            // If we hit 490 (safety buffer), commit and start new batch
            if (batchCount >= 490) {
                await batch.commit();
                batch = writeBatch(db); // Start new batch
                batchCount = 0;
            }
          }
        }

        // Commit any remaining docs
        if (batchCount > 0) {
          await batch.commit();
        }
      }
      
      toast.success(`Success! Updated ${updatedCount} items.`, { id: toastId });
    } catch (error) {
      console.error(error);
      toast.error("Repair failed. Check console.", { id: toastId });
    } finally {
      setRepairLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Repair Card */}
      <GlassCard className="bg-gradient-to-br from-indigo-50 to-white">
         <div className="flex items-start justify-between">
            <div className="flex items-start gap-4">
                <div className="p-3 bg-indigo-100 text-indigo-600 rounded-xl">
                    <Wrench className="h-6 w-6" />
                </div>
                <div>
                    <h3 className="font-bold text-lg text-slate-800">Fix Search Index</h3>
                    <p className="text-sm text-slate-500 max-w-lg mt-1">
                        Run this to generate keywords for all existing files. <strong>Note:</strong> Close other Admin tabs to prevent connection flooding while this runs.
                    </p>
                </div>
            </div>
            <button
                onClick={repairDatabase}
                disabled={repairLoading}
                className="px-5 py-2.5 bg-indigo-600 text-white rounded-xl font-bold text-sm shadow-lg shadow-indigo-500/30 hover:bg-indigo-700 transition-all disabled:opacity-50 flex items-center gap-2"
            >
                {repairLoading ? <RefreshCw className="h-4 w-4 animate-spin"/> : <Wrench className="h-4 w-4"/>}
                {repairLoading ? "Processing..." : "Generate Keywords"}
            </button>
         </div>
      </GlassCard>

      <div className="grid md:grid-cols-2 gap-6">
        
        {/* Papers Card */}
        <GlassCard delay={0.1} className="flex flex-col h-full">
          <div className="flex justify-between items-start mb-6">
            <div className="flex items-center gap-4">
                <div className="p-3.5 bg-blue-50 border border-blue-100 text-blue-600 rounded-2xl shadow-sm">
                  <FileText className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-bold text-xl text-slate-800">Question Papers</h3>
                  <p className="text-xs font-medium text-slate-400 mt-0.5 uppercase tracking-wide">Target: papers_metadata</p>
                </div>
            </div>
            {paperStats && <CheckCircle className="h-6 w-6 text-emerald-500 animate-pulse" />}
          </div>

          <div className="flex-1 space-y-4 mb-8">
             {paperStats ? (
                 <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100"><p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Total Docs</p><p className="text-xl font-bold text-slate-700">{paperStats.totalDocs}</p></div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100"><p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Universities</p><p className="text-xl font-bold text-slate-700">{paperStats.universities}</p></div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100"><p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Courses</p><p className="text-xl font-bold text-slate-700">{paperStats.courses}</p></div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100"><p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Subjects</p><p className="text-xl font-bold text-slate-700">{paperStats.subjects}</p></div>
                 </div>
             ) : ( 
                <div className="flex flex-col items-center justify-center h-32 border-2 border-dashed border-slate-200 rounded-2xl text-slate-400 text-sm">
                    <span>No scan data available</span>
                </div>
             )}
          </div>

          <button onClick={() => generateMetadata("questionPapers", "papers_metadata", setPaperLoading, setPaperStats)} disabled={paperLoading} className="w-full py-4 px-6 bg-slate-900 text-white rounded-2xl font-bold flex items-center justify-center gap-3 transition-all hover:bg-slate-800 disabled:opacity-50 shadow-lg shadow-slate-900/20">
            {paperLoading ? <RefreshCw className="h-5 w-5 animate-spin"/> : <RefreshCw className="h-5 w-5"/>}
            {paperLoading ? "Scanning..." : "Update Paper Metadata"}
          </button>
        </GlassCard>

        {/* Notes Card */}
        <GlassCard delay={0.2} className="flex flex-col h-full">
          <div className="flex justify-between items-start mb-6">
            <div className="flex items-center gap-4">
                <div className="p-3.5 bg-amber-50 border border-amber-100 text-amber-600 rounded-2xl shadow-sm">
                  <Book className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-bold text-xl text-slate-800">Study Notes</h3>
                  <p className="text-xs font-medium text-slate-400 mt-0.5 uppercase tracking-wide">Target: notes_metadata</p>
                </div>
            </div>
            {noteStats && <CheckCircle className="h-6 w-6 text-emerald-500 animate-pulse" />}
          </div>

          <div className="flex-1 space-y-4 mb-8">
             {noteStats ? (
                 <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100"><p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Total Docs</p><p className="text-xl font-bold text-slate-700">{noteStats.totalDocs}</p></div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100"><p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Universities</p><p className="text-xl font-bold text-slate-700">{noteStats.universities}</p></div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100"><p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Courses</p><p className="text-xl font-bold text-slate-700">{noteStats.courses}</p></div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100"><p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Subjects</p><p className="text-xl font-bold text-slate-700">{noteStats.subjects}</p></div>
                 </div>
             ) : ( 
                <div className="flex flex-col items-center justify-center h-32 border-2 border-dashed border-slate-200 rounded-2xl text-slate-400 text-sm">
                    <span>No scan data available</span>
                </div>
             )}
          </div>

          <button onClick={() => generateMetadata("notes", "notes_metadata", setNoteLoading, setNoteStats)} disabled={noteLoading} className="w-full py-4 px-6 bg-amber-500 text-white rounded-2xl font-bold flex items-center justify-center gap-3 transition-all hover:bg-amber-600 disabled:opacity-50 shadow-lg shadow-amber-500/20">
            {noteLoading ? <RefreshCw className="h-5 w-5 animate-spin"/> : <RefreshCw className="h-5 w-5"/>}
            {noteLoading ? "Scanning..." : "Update Notes Metadata"}
          </button>
        </GlassCard>
      </div>
    </div>
  );
}