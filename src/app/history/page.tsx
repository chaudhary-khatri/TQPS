'use client';

import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/lib/firebaseConfig'; 
import HistoryList from '@/components/mockTest/HistoryList';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowLeft, Clock } from 'lucide-react';

export default function HistoryPage() {
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          // Fetch data from our unified API
          const res = await fetch(`/api/mock-test/history?userId=${user.uid}`);
          if (res.ok) {
            const data = await res.json();
            setTests(data);
          }
        } catch (error) {
          console.error("Failed to load history", error);
        } finally {
          setLoading(false);
        }
      } else {
        router.push('/login'); 
      }
    });

    return () => unsubscribe();
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen flex justify-center items-center bg-[#F5F7FA]">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="rounded-full h-12 w-12 border-t-4 border-b-4 border-indigo-500"
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] p-4 sm:p-6 lg:p-10 font-sans text-slate-800">
       <div className="fixed inset-0 -z-10">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-blue-300/20 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-purple-300/20 blur-[120px]" />
      </div>

      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* Page Header */}
        <div className="flex flex-col gap-4">
          <button 
            onClick={() => router.back()} 
            className="self-start group flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-colors"
          >
              <div className="p-2 rounded-full bg-white border border-slate-200 shadow-sm group-hover:shadow-md transition-all">
                  <ArrowLeft className="h-4 w-4" />
              </div>
              <span className="font-medium text-sm">Back to Dashboard</span>
          </button>

          <div className="flex items-center gap-3">
            <div className="p-3 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-500/30 text-white">
                <Clock className="h-6 w-6" />
            </div>
            <div>
                <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Test History</h1>
                <p className="text-slate-500 text-sm">Review your past performance and track progress.</p>
            </div>
          </div>
        </div>

        {/* List Component */}
        <HistoryList tests={tests} />
        
      </div>
    </div>
  );
}