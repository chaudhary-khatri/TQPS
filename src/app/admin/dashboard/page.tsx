'use client';

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { db } from "@/lib/firebaseConfig"; 
import { collection, query, onSnapshot, orderBy, getDocs, Timestamp, doc } from "firebase/firestore";
import {
  FileText, MessageSquare, Users, BookOpen,
  Search, ChevronDown, ChevronUp, Calendar, AlertCircle, RefreshCw,
  ArrowUpDown, MoreHorizontal, BarChart3, File, ArrowUpRight, ArrowDownRight,
  LayoutDashboard, PieChart as PieChartIcon, 
  History, AlertTriangle, CheckCircle2, GraduationCap, Map,
  Filter, Clock, Check, Sparkles, Eye, UserPlus, X
} from "lucide-react";
import { 
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend 
} from "recharts";
import toast from "react-hot-toast";
import { clsx } from "clsx";
import { motion, AnimatePresence } from "framer-motion";

// --- Design Component: Glass Card ---
interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  style?: React.CSSProperties;
  onClick?: () => void;
}

const GlassCard = ({ children, className = "", delay = 0, style, onClick }: GlassCardProps) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay: delay, ease: "easeOut" }}
    onClick={onClick}
    style={style}
    className={`
      relative overflow-hidden
      bg-white/70 backdrop-blur-xl 
      border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)]
      rounded-2xl md:rounded-3xl p-4 md:p-6
      ${className}
    `}
  >
    {children}
  </motion.div>
);

// --- TYPE DEFINITIONS ---
interface RepositoryItem {
  id: string;
  title: string;
  university?: string;
  subject?: string;
  uploadedAt?: Timestamp;
  timestamp?: Timestamp;
  createdAt?: Timestamp;
  [key: string]: any;
}

interface SubjectStat {
  name: string;
  count: number;
  lastUpload: Date | null;
  daysSince: number;
  status: 'active' | 'outdated' | 'empty';
}

interface UniversityTrackerStat {
  university: string;
  totalItems: number;
  activeCount: number;
  outdatedCount: number;
  freshnessScore: number;
  subjects: SubjectStat[];
}

interface UniversityData {
  name: string;
  value: number;
  [key: string]: any; 
}

type SortConfig = {
  key: string;
  direction: 'ascending' | 'descending';
} | null;

type TabType = "overview" | "tracker" | "papers" | "notes" | "blogs" | "community" | "ai-notes";

// --- HOOK: useFirestoreCollection ---
const useFirestoreCollection = <T extends { id: string }>(collectionName: string) => {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchData = useCallback(() => {
    if (!db) {
      setError(new Error("Firebase is not initialized."));
      setLoading(false);
      return () => {};
    }
      
    setLoading(true);
    setError(null);
    
    try {
      const collRef = collection(db, collectionName);
      const orderField = ['blogs', 'forumPosts'].includes(collectionName) ? 'timestamp' : (collectionName === 'ai_notes' ? 'createdAt' : 'uploadedAt');
      const q = query(collRef, orderBy(orderField, 'desc'));

      const unsubscribe = onSnapshot(q,
        async (snapshot) => {
          if (collectionName === 'blogs') {
             const dataPromises = snapshot.docs.map(async (doc) => {
              const itemData = { id: doc.id, ...doc.data() } as any;
              const likesQuery = query(collection(db, collectionName, doc.id, 'likes'));
              const likesSnapshot = await getDocs(likesQuery);
              itemData.likes = likesSnapshot.size;
              const commentsQuery = query(collection(db, collectionName, doc.id, 'comments'));
              const commentsSnapshot = await getDocs(commentsQuery);
              itemData.commentsCount = commentsSnapshot.size;
              return itemData as T;
            });
            const fetchedData = await Promise.all(dataPromises);
            setData(fetchedData);
          } 
          else if (collectionName === 'forumPosts') {
              const fetchedData = snapshot.docs.map(doc => {
                  const docData = doc.data();
                  return {
                      id: doc.id,
                      ...docData,
                      likes: docData.likes?.length || 0,
                      comments: docData.replies?.length || 0,
                      views: docData.views || 0,
                      authorName: docData.author?.name || docData.author?.email || 'Anonymous'
                  };
              }) as unknown as T[]; 
              setData(fetchedData);
          }
          else {
            const fetchedData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as unknown as T[];
            setData(fetchedData);
          }
          setLoading(false);
        },
        (err) => {
          console.error(`Firestore error fetching ${collectionName}:`, err);
          toast.error(`Failed to load ${collectionName}.`);
          setError(err as Error);
          setLoading(false);
        }
      );
      return unsubscribe;
    } catch (err) {
      console.error(`Error setting up listener for ${collectionName}:`, err);
      setError(err as Error);
      setLoading(false);
      return () => {};
    }
  }, [collectionName]);

  useEffect(() => {
    const unsubscribe = fetchData();
    return () => unsubscribe();
  }, [fetchData]);

  const retry = useCallback(() => {
    fetchData();
  }, [fetchData]);

  return { data, loading, error, retry };
};

// --- COMPONENT: StatsCard (Optimized for 2x2 Grid) ---
const StatsCard = ({
  title,
  value,
  icon,
  change,
  changeType,
  loading = false,
  colorClass = "bg-blue-50 text-blue-600"
}: {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  change?: string;
  changeType?: "increase" | "decrease";
  loading?: boolean;
  colorClass?: string;
}) => {
  if (loading) {
    return <div className="h-[120px] md:h-[140px] w-full animate-pulse rounded-2xl md:rounded-3xl bg-white/50 border border-white/40"></div>;
  }

  return (
    <GlassCard className="flex flex-col justify-between group hover:shadow-md transition-all duration-300 !p-4 md:!p-6 h-full">
      <div className="flex justify-between items-start mb-3 md:mb-4">
        <div className={`p-2 md:p-3 rounded-xl md:rounded-2xl ${colorClass}`}>
          {/* Clone icon to adjust size on mobile - FIX: Cast to ReactElement<any> */}
          {React.cloneElement(icon as React.ReactElement<any>, { size: 18, className: "md:w-6 md:h-6" })}
        </div>
        {change && changeType && (
            <span
              className={clsx("flex items-center text-[10px] md:text-xs font-bold px-1.5 py-0.5 md:px-2 md:py-1 rounded-full", {
                "bg-emerald-100 text-emerald-700": changeType === "increase",
                "bg-rose-100 text-rose-700": changeType === "decrease",
              })}
            >
              {changeType === "increase" ? <ArrowUpRight size={10} className="mr-0.5 md:mr-1" /> : <ArrowDownRight size={10} className="mr-0.5 md:mr-1" />}
              {change}
            </span>
        )}
      </div>
      <div>
        <h4 className="text-slate-500 font-medium text-xs md:text-sm mb-0.5 md:mb-1 truncate">{title}</h4>
        <h3 className="text-xl md:text-3xl font-bold text-slate-800 tracking-tight">{value}</h3>
      </div>
    </GlassCard>
  );
};

// --- COMPONENT: UniversityChart ---
const UniversityChart = ({ title, data, colors }: { title: string, data: UniversityData[], colors: string[] }) => {
  return (
    <GlassCard className="flex flex-col h-full min-h-[300px] md:min-h-[350px]">
      <div className="mb-4 md:mb-6 flex items-center justify-between">
        <h3 className="text-base md:text-lg font-bold text-slate-900 flex items-center gap-2">
          <PieChartIcon className="h-4 w-4 md:h-5 md:w-5 text-indigo-500" />
          {title}
        </h3>
      </div>
      <div className="flex-grow w-full h-56 md:h-64">
        {data.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={70}
                paddingAngle={5}
                dataKey="value"
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={colors[index % colors.length]} strokeWidth={0} />
                ))}
              </Pie>
              <Tooltip 
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                itemStyle={{ color: '#1e293b', fontWeight: 600, fontSize: '12px' }}
              />
              <Legend 
                verticalAlign="bottom" 
                height={36} 
                iconType="circle"
                iconSize={8}
                formatter={(value) => <span className="text-[10px] md:text-xs text-slate-500 font-medium ml-1">{value}</span>}
              />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full flex items-center justify-center text-slate-400 text-sm">
            No university data available
          </div>
        )}
      </div>
    </GlassCard>
  );
};

// --- HELPER: Tracker Specific Stat Card (Optimized) ---
const TrackerStatCard = ({ title, count, subtitle, type, onClick }: { title: string, count: number, subtitle: string, type: 'critical' | 'warning' | 'good', onClick?: () => void }) => (
  <div 
    onClick={onClick}
    className={`p-3 md:p-4 rounded-2xl border transition-all cursor-pointer hover:scale-[1.02] active:scale-95 h-full flex flex-col justify-between ${
      type === 'critical' ? 'bg-red-50 border-red-100 text-red-900' :
      type === 'warning' ? 'bg-amber-50 border-amber-100 text-amber-900' :
      'bg-emerald-50 border-emerald-100 text-emerald-900'
    }`}
  >
    <div className="flex justify-between items-start mb-2">
      <h4 className={`text-[10px] md:text-xs font-bold uppercase tracking-wider ${
        type === 'critical' ? 'text-red-700' : type === 'warning' ? 'text-amber-700' : 'text-emerald-700'
      }`}>{title}</h4>
      {type === 'critical' ? <AlertCircle size={14} className="text-red-500" /> :
       type === 'warning' ? <Clock size={14} className="text-amber-500" /> :
       <CheckCircle2 size={14} className="text-emerald-500" />}
    </div>
    <div>
        <p className="text-2xl md:text-3xl font-black">{count}</p>
        <p className="text-[10px] md:text-xs opacity-80 mt-0.5 font-medium truncate">{subtitle}</p>
    </div>
  </div>
);

// --- COMPONENT: Content Tracker ---
const ContentTracker = ({ papers, notes }: { papers: RepositoryItem[], notes: RepositoryItem[] }) => {
  const [expandedUni, setExpandedUni] = useState<string | null>(null);
  const [trackerType, setTrackerType] = useState<'papers' | 'notes'>('papers');
  const [filterMode, setFilterMode] = useState<'all' | 'attention'>('all');

  const { stats, globalStats } = useMemo(() => {
    const sourceData = trackerType === 'papers' ? papers : notes;
    const uniMap: Record<string, { subjects: Record<string, SubjectStat> }> = {};

    sourceData.forEach(item => {
      const uni = item.university || 'Unknown University';
      const sub = item.subject || 'General';
      const date = item.uploadedAt?.toDate() || item.timestamp?.toDate() || null;

      if (!uniMap[uni]) uniMap[uni] = { subjects: {} };
      if (!uniMap[uni].subjects[sub]) {
        uniMap[uni].subjects[sub] = { 
          name: sub, count: 0, lastUpload: null, daysSince: -1, status: 'empty' 
        };
      }

      const sData = uniMap[uni].subjects[sub];
      sData.count++;
      if (date && (!sData.lastUpload || date > sData.lastUpload)) {
        sData.lastUpload = date;
      }
    });

    let emptySubjects = 0;
    let outdatedSubjects = 0;
    let activeSubjects = 0;

    const result: UniversityTrackerStat[] = Object.entries(uniMap).map(([uniName, data]) => {
      const subjects = Object.values(data.subjects);
      const totalItems = subjects.reduce((acc, s) => acc + s.count, 0);
      
      let uniActive = 0;
      let uniOutdated = 0;

      subjects.forEach(s => {
        if (!s.lastUpload) {
            s.daysSince = -1; s.status = 'empty'; emptySubjects++;
        } else {
            const now = new Date();
            const diffTime = Math.abs(now.getTime() - s.lastUpload.getTime());
            s.daysSince = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            if (s.daysSince > 365) { s.status = 'outdated'; uniOutdated++; outdatedSubjects++; } 
            else { s.status = 'active'; uniActive++; activeSubjects++; }
        }
      });

      subjects.sort((a, b) => {
        const priority = { empty: 0, outdated: 1, active: 2 };
        if (priority[a.status] !== priority[b.status]) return priority[a.status] - priority[b.status];
        return a.name.localeCompare(b.name);
      });

      const totalSubjects = subjects.length;
      const freshnessScore = totalSubjects > 0 ? Math.round((uniActive / totalSubjects) * 100) : 0;

      return { university: uniName, totalItems, activeCount: uniActive, outdatedCount: uniOutdated, freshnessScore, subjects };
    });

    return { stats: result.sort((a, b) => a.freshnessScore - b.freshnessScore), globalStats: { emptySubjects, outdatedSubjects, activeSubjects } };
  }, [papers, notes, trackerType]);

  const filteredStats = filterMode === 'all' ? stats : stats.filter(u => u.freshnessScore < 100);

  const getStatusBadge = (status: string, days: number) => {
    if (status === 'empty') return <div className="flex items-center gap-1.5 px-2 py-0.5 bg-red-100 text-red-700 rounded-lg w-fit ml-auto border border-red-200"><AlertCircle size={10} /><span className="text-[9px] font-extrabold uppercase">Missing</span></div>;
    if (status === 'outdated') return <div className="flex items-center gap-1.5 px-2 py-0.5 bg-amber-50 text-amber-700 rounded-lg w-fit ml-auto border border-amber-200"><Clock size={10} /><div className="flex flex-col text-right leading-none"><span className="text-[9px] font-extrabold uppercase">Old</span><span className="text-[8px] opacity-80">{days}d</span></div></div>;
    return <div className="flex items-center gap-1.5 px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-lg w-fit ml-auto border border-emerald-200"><CheckCircle2 size={10} /><span className="text-[9px] font-bold uppercase">Active</span></div>;
  };

  return (
    <div className="space-y-6 md:space-y-8">
      {/* Tracker Grid: 2x2 on mobile, 4 cols on desktop */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
         <div className="col-span-2 md:col-span-4 mb-1 md:mb-2">
            <h2 className="text-lg md:text-xl font-bold text-slate-900 flex items-center gap-2">
                <Map className="h-5 w-5 md:h-6 md:w-6 text-indigo-600" /> 
                {trackerType === 'papers' ? 'Question Paper' : 'Notes'} Tracker
            </h2>
            <p className="text-xs md:text-sm text-slate-500">Overview of content gaps and update requirements.</p>
         </div>

         <TrackerStatCard title="Critical Gaps" count={globalStats.emptySubjects} subtitle="Empty subjects" type="critical" onClick={() => setFilterMode('attention')} />
         <TrackerStatCard title="Needs Refresh" count={globalStats.outdatedSubjects} subtitle=">1 year old" type="warning" onClick={() => setFilterMode('attention')} />
         <TrackerStatCard title="Active Subjects" count={globalStats.activeSubjects} subtitle="Up to date" type="good" />
         
         <GlassCard className="flex flex-col justify-center gap-2 md:gap-3 !p-3 md:!p-4 bg-white/50 col-span-2 md:col-span-1">
            <div className="flex bg-slate-100 p-1 rounded-lg">
                <button onClick={() => setTrackerType('papers')} className={`flex-1 py-1.5 text-[10px] md:text-xs font-bold rounded-md transition-all ${trackerType === 'papers' ? 'bg-white shadow text-indigo-600' : 'text-slate-500'}`}>Papers</button>
                <button onClick={() => setTrackerType('notes')} className={`flex-1 py-1.5 text-[10px] md:text-xs font-bold rounded-md transition-all ${trackerType === 'notes' ? 'bg-white shadow text-indigo-600' : 'text-slate-500'}`}>Notes</button>
            </div>
            <button 
                onClick={() => setFilterMode(filterMode === 'all' ? 'attention' : 'all')}
                className={`w-full py-1.5 md:py-2 text-[10px] md:text-xs font-bold rounded-lg border flex items-center justify-center gap-2 transition-all ${filterMode === 'attention' ? 'bg-slate-800 text-white border-slate-800' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'}`}
            >
                <Filter size={12} /> {filterMode === 'all' ? 'Show All' : 'Show Priority'}
            </button>
         </GlassCard>
      </div>

      <div className="space-y-3 md:space-y-4">
        {filteredStats.length === 0 ? (
           <div className="text-center py-12 bg-white/40 rounded-3xl border border-white/60">
             <div className="w-12 h-12 md:w-16 md:h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-3 md:mb-4">
                <Sparkles size={24} />
             </div>
             <h3 className="text-base md:text-lg font-bold text-slate-800">Everything looks good!</h3>
             <p className="text-slate-500 text-xs md:text-sm">No items match your current filter criteria.</p>
             {filterMode === 'attention' && (<button onClick={() => setFilterMode('all')} className="mt-3 text-indigo-600 font-bold text-xs hover:underline">View All Universities</button>)}
           </div>
        ) : (
          filteredStats.map((uni) => (
            <GlassCard key={uni.university} className="!p-0 overflow-hidden transition-all duration-300 hover:shadow-md group border-l-4" style={{ borderLeftColor: uni.freshnessScore < 50 ? '#f43f5e' : uni.freshnessScore < 80 ? '#f59e0b' : '#10b981' }}>
              <div 
                onClick={() => setExpandedUni(expandedUni === uni.university ? null : uni.university)}
                className="p-4 md:p-5 flex flex-col md:flex-row md:items-center gap-4 md:gap-6 cursor-pointer hover:bg-slate-50/80 transition-colors bg-white/40"
              >
                <div className="flex items-start gap-3 md:gap-4 flex-1">
                   <div className="p-2 md:p-3 bg-white border border-slate-100 rounded-lg md:rounded-xl text-slate-700 shadow-sm">
                      <GraduationCap size={18} className="md:w-5 md:h-5" />
                   </div>
                   <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-slate-800 text-sm md:text-base truncate">{uni.university}</h3>
                      <div className="flex items-center gap-2 md:gap-3 mt-1">
                          <span className="text-[10px] md:text-xs text-slate-500 font-medium">{uni.totalItems} Items</span>
                          <div className="flex gap-1">
                              {uni.subjects.some(s => s.status === 'empty') && <span className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-red-500" title="Has empty subjects"></span>}
                              {uni.subjects.some(s => s.status === 'outdated') && <span className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-amber-500" title="Has outdated subjects"></span>}
                          </div>
                      </div>
                   </div>
                   <div className="md:hidden">
                        <ChevronDown size={18} className={`text-slate-400 transition-transform duration-300 ${expandedUni === uni.university ? 'rotate-180 text-indigo-600' : ''}`} />
                   </div>
                </div>

                <div className="flex-1 md:max-w-xs w-full">
                    <div className="flex justify-between text-[9px] md:text-[10px] font-bold uppercase tracking-wide mb-1">
                        <span className="text-slate-400">Content Health</span>
                        <span className={uni.freshnessScore < 50 ? "text-red-600" : "text-emerald-600"}>{uni.freshnessScore}% Healthy</span>
                    </div>
                    <div className="h-1.5 md:h-2.5 w-full bg-slate-100 rounded-full overflow-hidden flex">
                        <div className="h-full bg-emerald-500" style={{ width: `${(uni.activeCount / uni.subjects.length) * 100}%` }} />
                        <div className="h-full bg-amber-400" style={{ width: `${(uni.outdatedCount / uni.subjects.length) * 100}%` }} />
                        <div className="h-full bg-red-500" style={{ width: `${((uni.subjects.length - uni.activeCount - uni.outdatedCount) / uni.subjects.length) * 100}%` }} />
                    </div>
                </div>
                
                <div className="hidden md:flex justify-end md:w-8">
                    <ChevronDown size={20} className={`text-slate-400 transition-transform duration-300 ${expandedUni === uni.university ? 'rotate-180 text-indigo-600' : ''}`} />
                </div>
              </div>

              <AnimatePresence>
                {expandedUni === uni.university && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="border-t border-slate-100 bg-slate-50/50">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs md:text-sm">
                        <thead className="bg-slate-100/50 text-slate-500 font-semibold text-[10px] md:text-[11px] uppercase tracking-wider">
                          <tr>
                            <th className="px-4 md:px-6 py-2 md:py-3 pl-4 md:pl-8">Subject</th>
                            <th className="px-4 md:px-6 py-2 md:py-3 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                           {uni.subjects.map(sub => (
                             <tr key={sub.name} className={`transition-colors ${sub.status === 'empty' ? 'bg-red-50/30' : 'hover:bg-white'}`}>
                               <td className="px-4 md:px-6 py-3 md:py-4 pl-4 md:pl-8 font-medium text-slate-700">
                                   <div className="flex flex-col">
                                        <span>{sub.name}</span>
                                        <span className="text-[10px] text-slate-400 font-normal md:hidden">{sub.count} items • {sub.lastUpload ? 'Updated' : 'Never'}</span>
                                   </div>
                               </td>
                               <td className="px-4 md:px-6 py-3 md:py-4 text-right">
                                    {getStatusBadge(sub.status, sub.daysSince)}
                               </td>
                             </tr>
                           ))}
                        </tbody>
                      </table>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </GlassCard>
          ))
        )}
      </div>
    </div>
  );
};

// --- COMPONENT: DashboardTabs (Scrollable on Mobile) ---
const DashboardTabs = ({ activeTab, setActiveTab, errors }: { activeTab: string; setActiveTab: (tab: TabType) => void; errors: { [key: string]: Error | null }; }) => {
  const tabs = [
    { id: "overview", label: "Overview", icon: <BarChart3 size={16} /> },
    { id: "tracker", label: "Tracker", icon: <Map size={16} /> },
    { id: "papers", label: "Papers", icon: <File size={16} /> },
    { id: "notes", label: "Notes", icon: <BookOpen size={16} /> },
    { id: "ai-notes", label: "AI Notes", icon: <Sparkles size={16} /> }, 
    { id: "blogs", label: "Blogs", icon: <MessageSquare size={16} /> },
    { id: "community", label: "Community", icon: <Users size={16} /> },
  ];

  return (
    <div className="flex space-x-2 overflow-x-auto pb-2 no-scrollbar mb-4 md:mb-6">
        {tabs.map(tab => {
          const hasError = errors[tab.id as keyof typeof errors] !== null && errors[tab.id as keyof typeof errors] !== undefined;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as TabType)}
              className={`
                px-3 py-2 md:px-4 md:py-2.5 rounded-xl text-xs md:text-sm font-semibold flex items-center shrink-0 transition-all
                ${isActive 
                  ? "bg-slate-900 text-white shadow-lg shadow-slate-900/20" 
                  : "bg-white/60 text-slate-500 hover:bg-white hover:text-slate-800 border border-transparent hover:border-slate-200"
                }
              `}
            >
              <span className="mr-2 relative">
                  {/* Clone to resize icon - FIX: Cast to ReactElement<any> */}
                  {React.cloneElement(tab.icon as React.ReactElement<any>, { size: 14, className: "md:w-4 md:h-4" })}
                  {hasError && <span className="absolute -top-1 -right-1 w-1.5 h-1.5 md:w-2 md:h-2 bg-red-500 rounded-full animate-pulse"></span>}
              </span>
              {tab.label}
            </button>
          );
        })}
    </div>
  );
};

// --- COMPONENT: ResponsiveList (Smart Search) ---
const ResponsiveList = ({ title, data, columns, loading = false, onItemClick }: { title: string; data: any[]; columns: { header: string; accessor: string; isNumeric?: boolean }[]; loading?: boolean; onItemClick?: (item: any) => void; }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [sortConfig, setSortConfig] = useState<SortConfig>(null);
    const [isSearchFocused, setIsSearchFocused] = useState(false); // Mobile focus state

    const sortedAndFilteredData = useMemo(() => {
        let sortedData = [...data];
        if (sortConfig !== null) {
        sortedData.sort((a, b) => {
            const aValue = a[sortConfig.key] || '';
            const bValue = b[sortConfig.key] || '';
            if (aValue < bValue) return sortConfig.direction === 'ascending' ? -1 : 1;
            if (aValue > bValue) return sortConfig.direction === 'ascending' ? 1 : -1;
            return 0;
        });
        }
        return sortedData.filter(item =>
        columns.some(col =>
            String(item[col.accessor] || '').toLowerCase().includes(searchTerm.toLowerCase())
        )
        );
    }, [data, searchTerm, sortConfig, columns]);

    const requestSort = (key: string) => {
        let direction: 'ascending' | 'descending' = 'ascending';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'ascending') {
        direction = 'descending';
        }
        setSortConfig({ key, direction });
    };
    
    const getSortIcon = (key: string) => {
        if (!sortConfig || sortConfig.key !== key) return <ArrowUpDown size={14} className="opacity-30" />;
        return sortConfig.direction === 'ascending' ? <ChevronUp size={14} /> : <ChevronDown size={14} />;
    };

    const formatValue = (value: any, isNumeric?: boolean) => {
        if (value === undefined || value === null) return '-';
        if (isNumeric && typeof value === 'number') return value.toLocaleString();
        return String(value);
    };

    return (
        <GlassCard className="!p-0 overflow-hidden">
            <div className="px-4 md:px-6 py-4 md:py-5 border-b border-white/40 flex flex-col md:flex-row md:items-center md:justify-between gap-3 md:gap-4 bg-white/30 backdrop-blur-sm">
                <h3 className="text-base md:text-lg font-bold text-slate-900 shrink-0 flex items-center gap-2">
                    {title} 
                    <span className="px-2 py-0.5 rounded-full bg-slate-200/50 text-slate-600 text-[10px] md:text-xs font-semibold">{sortedAndFilteredData.length}</span>
                </h3>
                
                {/* Smart Expandable Search Input */}
                <div className={`relative w-full md:max-w-xs group transition-all duration-300 ${isSearchFocused ? 'scale-100' : 'scale-100'}`}>
                    <input 
                        type="text" 
                        placeholder="Search..." 
                        value={searchTerm} 
                        onChange={e => setSearchTerm(e.target.value)} 
                        onFocus={() => setIsSearchFocused(true)}
                        onBlur={() => setTimeout(() => setIsSearchFocused(false), 200)}
                        className="w-full pl-9 pr-4 py-2 bg-white/50 border border-white/60 rounded-xl text-sm focus:ring-2 focus:ring-indigo-100 focus:border-indigo-400 transition-all outline-none placeholder:text-slate-400" 
                    />
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                    {searchTerm && <button onClick={() => setSearchTerm('')} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"><X size={14} /></button>}
                </div>
            </div>

            {loading ? ( 
                <div className="p-6 space-y-4">
                    {[...Array(5)].map((_, i) => <div key={i} className="h-12 bg-slate-100 rounded-xl animate-pulse"></div>)}
                </div>
            ) : sortedAndFilteredData.length === 0 ? ( 
                <div className="text-center py-16 px-6">
                    <div className="w-12 h-12 md:w-16 md:h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
                        <FileText size={24} className="text-slate-300" />
                    </div>
                    <h4 className="text-sm md:text-lg font-bold text-slate-800">No Items Found</h4>
                    <p className="mt-1 text-xs md:text-sm text-slate-500">{searchTerm ? 'Try adjusting your search filters.' : 'This collection is currently empty.'}</p>
                </div>
            ) : (
                <>
                {/* Mobile Card List View */}
                <div className="md:hidden p-3 grid grid-cols-1 gap-3">
                    {sortedAndFilteredData.slice(0, 5).map(item => (
                        <div key={item.id} className="p-4 bg-white/40 border border-white/50 rounded-2xl hover:bg-white transition-colors space-y-2 shadow-sm active:scale-[0.98]" onClick={() => onItemClick?.(item)}>
                            <div className="flex justify-between items-start">
                                <p className="text-sm font-bold text-slate-800 truncate pr-2 w-10/12">{item[columns[0].accessor]}</p>
                                <button className="text-slate-400 hover:text-slate-600"><MoreHorizontal size={16} /></button>
                            </div>
                            <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                                {columns.slice(1).map(col => (
                                    <div key={col.accessor}>
                                        <p className="text-[9px] text-slate-400 uppercase font-bold tracking-wide">{col.header}</p>
                                        <p className="text-xs font-medium text-slate-600 truncate">{formatValue(item[col.accessor], col.isNumeric)}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                    {sortedAndFilteredData.length > 5 && (
                        <p className="text-center text-xs text-slate-400 py-2">Showing 5 of {sortedAndFilteredData.length} items. Switch to specific tab for more.</p>
                    )}
                </div>
                
                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                    <table className="min-w-full divide-y divide-white/40">
                        <thead className="bg-slate-50/50">
                            <tr>
                                {columns.map(col => (
                                    <th key={col.accessor} scope="col" className={`px-6 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wide cursor-pointer hover:bg-slate-100/50 transition-colors ${col.isNumeric ? 'text-right' : 'text-left'}`} onClick={() => requestSort(col.accessor)}>
                                        <div className={`flex items-center ${col.isNumeric ? 'justify-end' : ''} gap-1`}>
                                            {col.header} {getSortIcon(col.accessor)}
                                        </div>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/40 bg-white/20">
                            {sortedAndFilteredData.map(item => (
                                <tr key={item.id} className="hover:bg-indigo-50/30 cursor-pointer transition-colors group" onClick={() => onItemClick?.(item)}>
                                    {columns.map(col => (
                                        <td key={col.accessor} className={`px-6 py-4 whitespace-nowrap text-sm ${col.isNumeric ? 'text-right font-bold text-slate-700' : 'text-slate-600 font-medium'}`}>
                                            <div className={col.isNumeric ? '' : 'truncate max-w-sm'} title={String(item[col.accessor])}>
                                                {formatValue(item[col.accessor], col.isNumeric)}
                                            </div>
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                </>
            )}
        </GlassCard>
    );
};

// --- COMPONENT: DateRangeFilter (Collapsible for Mobile) ---
const DateRangeFilter = ({ dateRange, setDateRange }: { dateRange: number; setDateRange: (days: number) => void }) => {
  const [isOpen, setIsOpen] = useState(false);
  const ranges = [ { label: '7 Days', value: 7 }, { label: '30 Days', value: 30 }, { label: '90 Days', value: 90 }, { label: 'All Time', value: 9999 } ];
  
  const selectedLabel = ranges.find(r => r.value === dateRange)?.label || 'Filter';

  return (
    <div className="relative z-20">
        {/* Mobile Toggle Button */}
        <button 
            onClick={() => setIsOpen(!isOpen)}
            className="md:hidden flex items-center gap-2 px-3 py-2 bg-white/60 backdrop-blur border border-white/60 rounded-xl text-xs font-bold text-indigo-600 shadow-sm"
        >
            <Calendar size={14} />
            <span>{selectedLabel}</span>
            <ChevronDown size={12} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>

        {/* Dropdown for Mobile / Inline for Desktop */}
        <div className={`
            absolute top-full right-0 mt-2 min-w-[140px] md:static md:mt-0 md:w-auto
            bg-white md:bg-transparent rounded-2xl shadow-xl md:shadow-none p-2 md:p-0 border border-slate-100 md:border-none
            flex flex-col md:flex-row gap-1 md:gap-2
            transition-all origin-top-right
            ${isOpen ? 'scale-100 opacity-100' : 'scale-95 opacity-0 pointer-events-none md:scale-100 md:opacity-100 md:pointer-events-auto'}
        `}>
             <GlassCard className="hidden md:flex !p-2 !rounded-2xl items-center gap-3">
                <div className="flex items-center text-sm font-semibold text-slate-600 px-3">
                    <Calendar size={16} className="mr-2 text-indigo-500" />
                    Timeline
                </div>
                <div className="flex gap-1 p-1 bg-slate-100/50 rounded-xl">
                    {ranges.map(range => (
                        <button key={range.value} onClick={() => setDateRange(range.value)} className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${dateRange === range.value ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
                            {range.label}
                        </button>
                    ))}
                </div>
             </GlassCard>

             {/* Mobile List Items inside Dropdown */}
             <div className="md:hidden flex flex-col gap-1">
                {ranges.map(range => (
                    <button 
                        key={range.value} 
                        onClick={() => { setDateRange(range.value); setIsOpen(false); }} 
                        className={`px-3 py-2 text-xs font-bold rounded-lg text-left transition-all ${dateRange === range.value ? 'bg-indigo-50 text-indigo-600' : 'text-slate-500 hover:bg-slate-50'}`}
                    >
                        {range.label}
                    </button>
                ))}
             </div>
        </div>
        
        {/* Overlay to close on mobile */}
        {isOpen && <div className="fixed inset-0 z-[-1] md:hidden" onClick={() => setIsOpen(false)} />}
    </div>
  );
};

// --- COMPONENT: ErrorState ---
const ErrorState = ({ message, onRetry }: { message: string; onRetry?: () => void }) => ( 
    <GlassCard className="border-red-100 bg-red-50/50 my-6">
        <div className="flex items-center gap-4">
            <div className="p-3 bg-red-100 rounded-full flex-shrink-0">
                <AlertCircle className="h-6 w-6 text-red-500" />
            </div>
            <div>
                <h3 className="text-lg font-bold text-red-900">Data Fetch Error</h3>
                <p className="text-sm text-red-700 mt-1">{message}</p>
                {onRetry && (
                    <button onClick={onRetry} className="mt-3 inline-flex items-center px-4 py-2 bg-red-600 text-white text-xs font-bold rounded-lg hover:bg-red-700 transition-colors shadow-lg shadow-red-200">
                        <RefreshCw size={14} className="mr-2" /> Try Again
                    </button>
                )}
            </div>
        </div>
    </GlassCard>
);

// --- COMPONENT: SkeletonLoader ---
const SkeletonLoader = () => (
    <div className="min-h-screen bg-[#F5F7FA] p-4 sm:p-6 md:p-8">
        <div className="max-w-7xl mx-auto space-y-8">
            <div className="h-10 bg-slate-200 rounded-xl w-1/3 mb-6 animate-pulse"></div>
            <div className="h-20 bg-slate-200 rounded-2xl w-full mb-6 animate-pulse"></div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
                {[...Array(8)].map((_, i) => <div key={i} className="bg-slate-200 rounded-3xl h-36 animate-pulse"></div>)}
            </div>
            <div className="bg-slate-200 rounded-3xl h-96 w-full animate-pulse"></div>
        </div>
    </div>
);

// --- MAIN DASHBOARD COMPONENT ---
export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState<TabType>("overview");
  const [dateRangeDays, setDateRangeDays] = useState(9999);
  
  const [totalViews, setTotalViews] = useState(0); 
  const [uniqueVisitors, setUniqueVisitors] = useState(0);

  const { data: papers, loading: loadingPapers, error: papersError, retry: retryPapers } = useFirestoreCollection<RepositoryItem>('questionPapers');
  const { data: notes, loading: loadingNotes, error: notesError, retry: retryNotes } = useFirestoreCollection<RepositoryItem>('notes');
  const { data: blogs, loading: loadingBlogs, error: blogsError, retry: retryBlogs } = useFirestoreCollection<RepositoryItem>('blogs');
  const { data: community, loading: loadingCommunity, error: communityError, retry: retryCommunity } = useFirestoreCollection<RepositoryItem>('forumPosts');
  const { data: aiNotes, loading: loadingAiNotes, error: aiNotesError, retry: retryAiNotes } = useFirestoreCollection<RepositoryItem>('ai_notes');

  useEffect(() => {
    if (!db) return;
    const unsub = onSnapshot(doc(db, "site_stats", "homepage"), (doc) => {
      if (doc.exists()) {
        const data = doc.data();
        setTotalViews(data.totalViews || data.views || 0);
        setUniqueVisitors(data.uniqueVisitors || 0);
      }
    });
    return () => unsub();
  }, []);

  const errors = useMemo(() => ({ 
      papers: papersError, notes: notesError, blogs: blogsError, community: communityError, 'ai-notes': aiNotesError, overview: papersError || notesError || blogsError || communityError || aiNotesError 
  }), [papersError, notesError, blogsError, communityError, aiNotesError]);

  const isLoading = loadingPapers || loadingNotes || loadingBlogs || loadingCommunity || loadingAiNotes;

  const { currentMetrics, changePercentages, papersUnivData, notesUnivData } = useMemo(() => {
    const getUniversityDistribution = (items: RepositoryItem[]) => {
        const counts: Record<string, number> = {};
        items.forEach(item => { const uni = item.university || 'Unknown'; counts[uni] = (counts[uni] || 0) + 1; });
        return Object.entries(counts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 5);
    };

    const calculateMetrics = (items: RepositoryItem[], collection: string): any => {
        if (collection === 'papers') return { total: items.length };
        if (collection === 'notes') return { total: items.length };
        if (collection === 'blogs') return { total: items.length };
        if (collection === 'community') return { totalPosts: items.length };
        if (collection === 'ai-notes') return { total: items.length }; 
        return {};
    };

    const allItems = [ 
        ...papers.map(p => ({ ...p, collectionType: 'papers', date: p.uploadedAt || p.timestamp })), 
        ...notes.map(n => ({ ...n, collectionType: 'notes', date: n.uploadedAt || n.timestamp })),
        ...blogs.map(b => ({ ...b, collectionType: 'blogs', date: b.timestamp || b.uploadedAt })), 
        ...community.map(c => ({ ...c, collectionType: 'community', date: c.timestamp || c.uploadedAt })),
        ...aiNotes.map(a => ({ ...a, collectionType: 'ai-notes', date: a.createdAt })) 
    ];
    
    const now = new Date();
    const currentStartDate = dateRangeDays === 9999 ? new Date(0) : new Date(new Date().setDate(now.getDate() - dateRangeDays));
    const previousStartDate = dateRangeDays === 9999 ? new Date(0) : new Date(new Date().setDate(now.getDate() - dateRangeDays * 2));
    const previousEndDate = currentStartDate;

    const filterByDateRange = (itemsToFilter: any[], start: Date, end: Date) => itemsToFilter.filter(item => { const itemDate = item.date?.toDate(); return itemDate ? itemDate >= start && itemDate < end : false; });
    
    const currentPeriodItems = filterByDateRange(allItems, currentStartDate, now);
    const previousPeriodItems = filterByDateRange(allItems, previousStartDate, previousEndDate);
    
    const currentMetrics = {
        papers: calculateMetrics(currentPeriodItems.filter(i => i.collectionType === 'papers'), 'papers'),
        notes: calculateMetrics(currentPeriodItems.filter(i => i.collectionType === 'notes'), 'notes'),
        blogs: calculateMetrics(currentPeriodItems.filter(i => i.collectionType === 'blogs'), 'blogs'),
        community: calculateMetrics(currentPeriodItems.filter(i => i.collectionType === 'community'), 'community'),
        aiNotes: calculateMetrics(currentPeriodItems.filter(i => i.collectionType === 'ai-notes'), 'ai-notes') 
    };
    
    const previousMetrics = {
        papers: calculateMetrics(previousPeriodItems.filter(i => i.collectionType === 'papers'), 'papers'),
        notes: calculateMetrics(previousPeriodItems.filter(i => i.collectionType === 'notes'), 'notes'),
        blogs: calculateMetrics(previousPeriodItems.filter(i => i.collectionType === 'blogs'), 'blogs'),
        community: calculateMetrics(previousPeriodItems.filter(i => i.collectionType === 'community'), 'community'),
        aiNotes: calculateMetrics(previousPeriodItems.filter(i => i.collectionType === 'ai-notes'), 'ai-notes')
    };
    
    const getChange = (current: number = 0, previous: number = 0) => { if (previous === 0) return current > 0 ? { value: '100%', type: 'increase' } : { value: '0%', type: 'increase' }; if (current === previous) return { value: '0%', type: 'increase' }; const percentage = ((current - previous) / previous) * 100; return { value: `${Math.abs(percentage).toFixed(1)}%`, type: percentage > 0 ? 'increase' : 'decrease' }; };
    
    const changePercentages = { 
        papers: { total: getChange(currentMetrics.papers.total, previousMetrics.papers.total) },
        notes: { total: getChange(currentMetrics.notes.total, previousMetrics.notes.total) }, 
        blogs: { total: getChange(currentMetrics.blogs.total, previousMetrics.blogs.total) }, 
        community: { totalPosts: getChange(currentMetrics.community.totalPosts, previousMetrics.community.totalPosts) },
        aiNotes: { total: getChange(currentMetrics.aiNotes.total, previousMetrics.aiNotes.total) }
    };

    const currentPapers = currentPeriodItems.filter(i => i.collectionType === 'papers');
    const currentNotes = currentPeriodItems.filter(i => i.collectionType === 'notes');

    return { currentMetrics, changePercentages, papersUnivData: getUniversityDistribution(currentPapers), notesUnivData: getUniversityDistribution(currentNotes) };
  }, [papers, notes, blogs, community, aiNotes, dateRangeDays]);

  const handleItemClick = (item: RepositoryItem) => { toast.success(`Viewing: ${item.title}`); };
  const handleRefreshAll = () => { retryPapers(); retryNotes(); retryBlogs(); retryCommunity(); retryAiNotes(); toast.success("Refreshed all data sources"); }
  
  const CHART_COLORS = ['#6366f1', '#3b82f6', '#10b981', '#f59e0b', '#f43f5e'];

  const renderTabContent = () => {
    const tabError = errors[activeTab as keyof typeof errors];
    if (tabError) {
        const retryFn = { 
            papers: retryPapers, notes: retryNotes, blogs: retryBlogs, community: retryCommunity, 'ai-notes': retryAiNotes,
            overview: handleRefreshAll, tracker: handleRefreshAll 
        }[activeTab];
        return <ErrorState message={tabError.message} onRetry={retryFn} />;
    }
        
    switch(activeTab) {
        case 'overview':
            return (
                <div className="space-y-6 md:space-y-8">
                    {/* 2x2 Grid for Mobile (col-span-1), 7 cols for Desktop */}
                    <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3 md:gap-4">
                        <StatsCard title="Total Views" value={totalViews.toLocaleString()} icon={<Eye />} loading={false} colorClass="bg-cyan-50 text-cyan-600" />
                        <StatsCard title="Visitors" value={uniqueVisitors.toLocaleString()} icon={<UserPlus />} loading={false} colorClass="bg-teal-50 text-teal-600" />
                        <StatsCard title="Papers" value={currentMetrics.papers.total?.toLocaleString() || 0} icon={<FileText />} change={changePercentages.papers.total.value} changeType={changePercentages.papers.total.type as any} loading={isLoading} colorClass="bg-blue-50 text-blue-600" />
                        <StatsCard title="Notes" value={currentMetrics.notes.total?.toLocaleString() || 0} icon={<BookOpen />} change={changePercentages.notes.total.value} changeType={changePercentages.notes.total.type as any} loading={isLoading} colorClass="bg-amber-50 text-amber-600" />
                        <StatsCard title="AI Notes" value={currentMetrics.aiNotes.total?.toLocaleString() || 0} icon={<Sparkles />} change={changePercentages.aiNotes.total.value} changeType={changePercentages.aiNotes.total.type as any} loading={isLoading} colorClass="bg-violet-50 text-violet-600" />
                        <StatsCard title="Blogs" value={currentMetrics.blogs.total?.toLocaleString() || 0} icon={<MessageSquare />} change={changePercentages.blogs.total.value} changeType={changePercentages.blogs.total.type as any} loading={isLoading} colorClass="bg-purple-50 text-purple-600" />
                        <StatsCard title="Community" value={currentMetrics.community.totalPosts?.toLocaleString() || 0} icon={<Users />} change={changePercentages.community.totalPosts.value} changeType={changePercentages.community.totalPosts.type as any} loading={isLoading} colorClass="bg-emerald-50 text-emerald-600" />
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                        <UniversityChart title="Papers by University" data={papersUnivData} colors={CHART_COLORS} />
                        <UniversityChart title="Notes by University" data={notesUnivData} colors={CHART_COLORS} />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8">
                        <ResponsiveList title="Recent AI Notes" data={aiNotes.slice(0, 5)} columns={[{ header: "Topic", accessor: "title" }, { header: "Subject", accessor: "subject" }]} loading={loadingAiNotes} onItemClick={handleItemClick}/>
                        <ResponsiveList title="Recent Papers" data={papers.slice(0, 5)} columns={[{ header: "Title", accessor: "title" }, { header: "Course", accessor: "course" }, { header: "Downloads", accessor: "downloads", isNumeric: true }]} loading={loadingPapers} onItemClick={handleItemClick}/>
                    </div>
                </div>
            );
        case 'tracker': return <ContentTracker papers={papers} notes={notes} />;
        case 'papers': return <ResponsiveList title="All Papers" data={papers} columns={[{ header: "Title", accessor: "title" }, { header: "University", accessor: "university" }, { header: "Subject", accessor: "subject" }, { header: "Views", accessor: "views", isNumeric: true }]} loading={loadingPapers} onItemClick={handleItemClick} />;
        case 'notes': return <ResponsiveList title="All Notes" data={notes} columns={[{ header: "Title", accessor: "title" }, { header: "University", accessor: "university" }, { header: "Subject", accessor: "subject" }, { header: "Views", accessor: "views", isNumeric: true }]} loading={loadingNotes} onItemClick={handleItemClick} />;
        case 'ai-notes': return <ResponsiveList title="All AI Generated Notes" data={aiNotes} columns={[{ header: "Topic", accessor: "title" }, { header: "Subject", accessor: "subject" }, { header: "Views", accessor: "views", isNumeric: true }, { header: "Likes", accessor: "likes", isNumeric: true }]} loading={loadingAiNotes} onItemClick={handleItemClick}/>;
        case 'blogs': return <ResponsiveList title="All Blogs" data={blogs} columns={[{ header: "Title", accessor: "title" }, { header: "Views", accessor: "views", isNumeric: true }, { header: "Likes", accessor: "likes", isNumeric: true }, { header: "Comments", accessor: "commentsCount", isNumeric: true }]} loading={loadingBlogs} onItemClick={handleItemClick}/>;
        case 'community': return <ResponsiveList title="Community Posts" data={community} columns={[{ header: "Title", accessor: "title" }, { header: "Author", accessor: "authorName" }, { header: "Views", accessor: "views", isNumeric: true }, { header: "Likes", accessor: "likes", isNumeric: true }, { header: "Comments", accessor: "comments", isNumeric: true }]} loading={loadingCommunity} onItemClick={handleItemClick}/>;
        default: return null;
    }
  }

  if (isLoading && !papers.length && !notes.length && !blogs.length && !community.length && !aiNotes.length) {
    return <SkeletonLoader />;
  }
  
  return (
    <>
        <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
            <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-blue-300/20 blur-[120px]" />
            <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-purple-300/20 blur-[120px]" />
            <div className="absolute top-[40%] left-[40%] w-[20%] h-[20%] rounded-full bg-indigo-300/10 blur-[100px]" />
        </div>

        <div className="min-h-screen p-4 sm:p-6 lg:p-8 font-sans text-slate-800">
            <div className="max-w-7xl mx-auto">
                <header className="flex flex-row items-center justify-between mb-6 md:mb-8 gap-4">
                    <div>
                        <div className="flex items-center gap-3 ">
                            <LayoutDashboard className="h-5 w-5 md:h-5 md:w-5 text-indigo-600" />
                            <h1 className="text-lg md:text-3xl font-bold text-slate-900 tracking-tight">Admin Dashboard</h1>
                        </div>
                    </div>
                    
                    <div className="flex items-center gap-2 md:gap-3">
                        {/* Modified: Toggle Expansion Button for Timelines (Mobile) */}
                        <DateRangeFilter dateRange={dateRangeDays} setDateRange={setDateRangeDays} />
                        
                        <button 
                            onClick={handleRefreshAll} 
                            className="p-2 md:p-3 bg-white/60 hover:bg-white text-indigo-600 rounded-xl md:rounded-2xl shadow-sm border border-white/60 hover:shadow-md transition-all flex items-center justify-center"
                            title="Refresh Data"
                            disabled={isLoading}
                        >
                            <RefreshCw size={18} className={`md:w-5 md:h-5 ${isLoading ? 'animate-spin' : ''}`} />
                        </button>
                    </div>
                </header>

                <DashboardTabs activeTab={activeTab} setActiveTab={setActiveTab} errors={errors} />
                
                <main>
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={activeTab}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            transition={{ duration: 0.2 }}
                        >
                            {renderTabContent()}
                        </motion.div>
                    </AnimatePresence>
                </main>
            </div>
        </div>
    </>
  );
}