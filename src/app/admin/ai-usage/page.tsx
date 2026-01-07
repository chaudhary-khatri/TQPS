'use client';

import React, { useState, useEffect, useMemo } from "react";
import { 
  collection, query, getDocs, orderBy, limit, 
  doc, updateDoc, getDoc, Timestamp 
} from "firebase/firestore";
import { db } from "@/lib/firebaseConfig";
import { 
  BarChart3, Coins, Zap, Users, Search, 
  FileText, Ban, CheckCircle, Download, 
  X, Activity, BrainCircuit, Layout, File,
  Database, Server, PieChart as PieChartIcon, TrendingUp
} from "lucide-react";
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, 
  ResponsiveContainer, CartesianGrid, Legend, AreaChart, Area, PieChart, Pie, Cell 
} from "recharts";
import { toast } from "react-hot-toast";
import { motion, AnimatePresence } from "framer-motion";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

// --- Types ---
type TimeFilter = '24h' | '7d' | '30d' | 'year' | 'all';

interface UsageLog {
  id: string;
  userId: string;
  feature: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cost: number;
  aiCost: number;    // Added for robustness
  infraCost: number; // Added for robustness
  timestamp: Timestamp;
}

interface UserProfile {
  id: string;
  email?: string;
  displayName?: string;
  isBanned?: boolean;
  savedNotes?: any[];
  savedPapers?: any[];
}

interface AggregatedUserStats {
  userId: string;
  email: string;
  totalCostINR: number;
  totalRequests: number;
  totalTokens: number;
  lastActive: Date;
  profile?: UserProfile;
}

// --- Reusable Components ---
const GlassCard = ({ children, className = "", onClick }: { children: React.ReactNode; className?: string, onClick?: () => void }) => (
  <motion.div 
    initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
    onClick={onClick} 
    className={`bg-white/80 backdrop-blur-xl border border-white/60 shadow-sm rounded-2xl md:rounded-3xl p-4 md:p-6 ${className}`}
  >
    {children}
  </motion.div>
);

const StatBadge = ({ icon: Icon, label, value, subtext, color }: any) => (
  <GlassCard className={`!p-4 border-l-4 ${color}`}>
    <div className="flex items-start justify-between">
      <div>
        <p className="text-[10px] md:text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">{label}</p>
        <p className="text-xl md:text-2xl font-black text-slate-800">{value}</p>
        {subtext && <p className="text-[10px] text-slate-400 mt-1 font-medium">{subtext}</p>}
      </div>
      <div className={`p-2 rounded-xl bg-slate-50 text-slate-600`}>
        <Icon size={18} />
      </div>
    </div>
  </GlassCard>
);

// --- MAIN COMPONENT ---
export default function AIUsageManager() {
  const [logs, setLogs] = useState<UsageLog[]>([]);
  const [users, setUsers] = useState<Record<string, UserProfile>>({});
  const [loading, setLoading] = useState(true);
  const [exchangeRate, setExchangeRate] = useState(87.50);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('30d');
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  // 1. Fetch Exchange Rate & Data
  useEffect(() => {
    const init = async () => {
      setLoading(true);
      // Currency
      try {
        const res = await fetch('https://api.exchangerate-api.com/v4/latest/USD');
        const data = await res.json();
        if (data?.rates?.INR) {
            setExchangeRate(data.rates.INR);
        }
      } catch (e) { console.warn("Using fallback exchange rate"); }

      // Logs
      try {
        const logsRef = collection(db, "usage_logs");
        const q = query(logsRef, orderBy("timestamp", "desc"), limit(2000));
        const snapshot = await getDocs(q);
        
        const fetchedLogs = snapshot.docs.map(doc => {
            const data = doc.data();
            return {
                id: doc.id,
                userId: data.userId || 'unknown',
                feature: data.feature || 'unknown',
                model: data.model || 'unknown',
                inputTokens: Number(data.inputTokens) || 0,
                outputTokens: Number(data.outputTokens) || 0,
                cost: Number(data.cost) || Number(data.totalCost) || 0,
                aiCost: Number(data.aiCost) || Number(data.cost) || 0,
                infraCost: Number(data.infraCost) || 0,
                timestamp: data.timestamp
            } as UsageLog;
        });
        setLogs(fetchedLogs);

        // Users
        const uniqueUserIds = Array.from(new Set(fetchedLogs.map(l => l.userId)));
        const userMap: Record<string, UserProfile> = {};
        await Promise.all(uniqueUserIds.map(async (uid) => {
            if (uid === 'guest' || uid === 'unknown') return;
            try {
                const userDoc = await getDoc(doc(db, "users", uid));
                if (userDoc.exists()) {
                    userMap[uid] = { id: uid, ...userDoc.data() };
                } else {
                    userMap[uid] = { id: uid, email: "Unknown User" };
                }
            } catch (e) { console.error(e); }
        }));
        setUsers(userMap);
      } catch (e) { toast.error("Failed to load data"); } 
      finally { setLoading(false); }
    };
    init();
  }, []);

  // 2. Aggregate Data
  const { stats, userStats, chartData, costBreakdown, firestoreStats, modelData } = useMemo(() => {
    const now = new Date();
    const cutoff = new Date();
    
    if (timeFilter === '24h') cutoff.setHours(now.getHours() - 24);
    if (timeFilter === '7d') cutoff.setDate(now.getDate() - 7);
    if (timeFilter === '30d') cutoff.setDate(now.getDate() - 30);
    if (timeFilter === 'year') cutoff.setFullYear(now.getFullYear() - 1);
    if (timeFilter === 'all') cutoff.setFullYear(2000); 

    const activeLogs = logs.filter(l => l.timestamp?.toDate() >= cutoff);

    let totalAICostUSD = 0;
    let totalInfraCostUSD = 0;
    let totalTokens = 0;
    
    const costOverTime: Record<string, any> = {};
    const modelCounts: Record<string, number> = {};
    const uStats: Record<string, AggregatedUserStats> = {};

    activeLogs.forEach(log => {
      const logAiCost = log.aiCost || 0;
      const logInfraCost = log.infraCost || 0;
      const logTokens = (log.inputTokens || 0) + (log.outputTokens || 0);

      totalAICostUSD += logAiCost;
      totalInfraCostUSD += logInfraCost;
      totalTokens += logTokens;

      const modelName = log.model || 'Unknown';
      modelCounts[modelName] = (modelCounts[modelName] || 0) + 1;

      const dateKey = log.timestamp.toDate().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      if (!costOverTime[dateKey]) costOverTime[dateKey] = { date: dateKey, ai: 0, infra: 0 };
      costOverTime[dateKey].ai += (logAiCost * exchangeRate);
      costOverTime[dateKey].infra += (logInfraCost * exchangeRate);

      const uid = log.userId;
      if (!uStats[uid]) {
        uStats[uid] = {
          userId: uid,
          email: users[uid]?.email || (uid === 'guest' ? 'Guest' : 'Unknown'),
          totalCostINR: 0,
          totalRequests: 0,
          totalTokens: 0,
          lastActive: log.timestamp.toDate(),
          profile: users[uid]
        };
      }
      uStats[uid].totalCostINR += (log.cost * exchangeRate); // Storing cost in INR for sorting
      uStats[uid].totalRequests += 1;
      uStats[uid].totalTokens += logTokens;
    });

    const totalCostINR = (totalAICostUSD + totalInfraCostUSD) * exchangeRate;
    const estReads = activeLogs.length * 2; 
    const estWrites = activeLogs.length;

    return {
      stats: {
        totalCostINR,
        aiCostINR: totalAICostUSD * exchangeRate,
        infraCostINR: totalInfraCostUSD * exchangeRate,
        totalTokens,
        totalRequests: activeLogs.length
      },
      costBreakdown: [
          { name: 'AI Generation', value: totalAICostUSD * exchangeRate },
          { name: 'Firebase DB', value: totalInfraCostUSD * exchangeRate }
      ],
      userStats: Object.values(uStats).sort((a, b) => b.totalCostINR - a.totalCostINR),
      chartData: Object.values(costOverTime).reverse(),
      modelData: Object.entries(modelCounts).map(([name, value]) => ({ name, value })),
      firestoreStats: { estReads, estWrites }
    };
  }, [logs, users, timeFilter, exchangeRate]);

  const displayedUsers = userStats.filter(u => 
    u.email.toLowerCase().includes(searchTerm.toLowerCase()) || 
    u.userId.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const toggleBanUser = async (userId: string, currentStatus: boolean) => {
    try {
        await updateDoc(doc(db, "users", userId), { isBanned: !currentStatus });
        setUsers(prev => ({
            ...prev,
            [userId]: { ...prev[userId], isBanned: !currentStatus }
        }));
        toast.success(currentStatus ? "User Unbanned" : "User Blocked");
    } catch { toast.error("Update failed"); }
  };

  const exportPDF = (userId: string) => {
    const user = userStats.find(u => u.userId === userId);
    if (!user) return;
    const doc = new jsPDF();
    doc.text(`Usage Report: ${user.email}`, 14, 20);
    doc.text(`Total Spend: ₹${user.totalCostINR.toFixed(2)}`, 14, 30);
    const userLogs = logs.filter(l => l.userId === userId).slice(0, 50);
    autoTable(doc, {
        startY: 40,
        head: [['Feature', 'AI Cost', 'DB Cost', 'Date']],
        body: userLogs.map(l => [
            l.feature, 
            `$${(l.aiCost || 0).toFixed(5)}`, 
            `$${(l.infraCost || 0).toFixed(5)}`,
            l.timestamp.toDate().toLocaleDateString()
        ]),
    });
    doc.save(`usage_${user.email}.pdf`);
    toast.success("PDF Downloaded");
  };

  const CHART_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];

  return (
    <div className="space-y-6">
      {/* 1. Header & Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                <BrainCircuit className="text-indigo-600" /> AI Usage & Cost
            </h1>
            <div className="flex items-center gap-2 text-sm text-slate-500">
                <span>1 USD = ₹{exchangeRate.toFixed(2)}</span>
                <span className="w-1 h-1 bg-slate-300 rounded-full"></span>
                <span>Live Rate</span>
            </div>
        </div>
        
        <div className="flex p-1 bg-white border border-slate-200 rounded-xl overflow-x-auto no-scrollbar">
            {[{ id: '24h', label: '24H' }, { id: '7d', label: '7D' }, { id: '30d', label: '30D' }, { id: 'all', label: 'ALL' }].map((t) => (
                <button
                    key={t.id}
                    onClick={() => setTimeFilter(t.id as TimeFilter)}
                    className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all ${timeFilter === t.id ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'}`}
                >
                    {t.label}
                </button>
            ))}
        </div>
      </div>

      {/* 2. Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <StatBadge 
            icon={Coins} label="Total Cost" value={`₹${stats.totalCostINR.toFixed(2)}`} 
            subtext="AI + Infrastructure" color="border-emerald-200 bg-emerald-50/50" 
        />
        <StatBadge 
            icon={Database} label="Firebase Cost" value={`₹${stats.infraCostINR.toFixed(2)}`} 
            subtext="Reads/Writes" color="border-blue-200 bg-blue-50/50" 
        />
        <StatBadge 
            icon={Zap} label="Tokens Used" value={(stats.totalTokens / 1000000).toFixed(2) + 'M'} 
            subtext="Gemini API" color="border-amber-200 bg-amber-50/50" 
        />
        <StatBadge 
            icon={Users} label="Users" value={userStats.length} 
            subtext="Active" color="border-pink-200 bg-pink-50/50" 
        />
      </div>

      {/* 3. Charts Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
         <GlassCard className="lg:col-span-2 min-h-[300px] flex flex-col">
            <h3 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
                <TrendingUp size={16} /> Cost Trend (INR)
            </h3>
            <div className="flex-1 w-full min-h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fontSize: 10}} />
                        <YAxis axisLine={false} tickLine={false} tick={{fontSize: 10}} tickFormatter={(val) => `₹${val}`} />
                        <Tooltip contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)'}} />
                        <Area type="monotone" dataKey="ai" stackId="1" stroke="#6366f1" fill="#6366f1" fillOpacity={0.6} name="AI Cost" />
                        <Area type="monotone" dataKey="infra" stackId="1" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.6} name="DB Cost" />
                        <Legend verticalAlign="top" iconType="circle" />
                    </AreaChart>
                </ResponsiveContainer>
            </div>
         </GlassCard>

         <GlassCard className="min-h-[300px] flex flex-col">
            <h3 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
                <PieChartIcon size={16} /> Cost Distribution
            </h3>
            <div className="flex-1 w-full min-h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                        <Pie
                            data={costBreakdown}
                            cx="50%" cy="50%"
                            innerRadius={60} outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                        >
                            <Cell fill="#6366f1" /> {/* AI */}
                            <Cell fill="#3b82f6" /> {/* DB */}
                        </Pie>
                        {/* ✅ FIX: Changed type to 'any' to satisfy Recharts/TypeScript mismatch */}
                        <Tooltip formatter={(value: any) => `₹${Number(value).toFixed(2)}`} />    
                        <Legend verticalAlign="bottom" height={36} iconType="circle" />      
                    </PieChart>
                </ResponsiveContainer>
            </div>
         </GlassCard>
      </div>

      {/* 4. User Leaderboard */}
      <GlassCard className="!p-0 overflow-hidden">
         <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row justify-between gap-4">
            <div className="flex items-center gap-2">
                <Users className="text-indigo-600" size={20} />
                <h3 className="font-bold text-slate-800">Top Spenders</h3>
            </div>
            <div className={`relative transition-all duration-300 ${isSearchFocused ? 'w-full' : 'w-full md:w-64'} group`}>
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                    type="text" placeholder="Search users..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    onFocus={() => setIsSearchFocused(true)}
                    onBlur={() => setTimeout(() => setIsSearchFocused(false), 200)}
                    className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-100"
                />
            </div>
         </div>

         <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
                <thead className="bg-slate-100/50 text-slate-500 font-bold text-[10px] uppercase tracking-wide">
                    <tr>
                        <th className="px-6 py-4">User</th>
                        <th className="px-6 py-4 text-center">Calls</th>
                        <th className="px-6 py-4 text-center">Cost (INR)</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {displayedUsers.map((user) => (
                        <tr key={user.userId} className={`hover:bg-indigo-50/30 transition-colors ${user.profile?.isBanned ? 'bg-red-50/50' : ''}`}>
                            <td className="px-6 py-4">
                                <div className="flex flex-col">
                                    <span className={`font-bold ${user.profile?.isBanned ? 'text-red-700' : 'text-slate-800'}`}>{user.email}</span>
                                    <span className="text-[10px] text-slate-400 font-mono mt-0.5">{user.userId.slice(0,8)}...</span>
                                </div>
                            </td>
                            <td className="px-6 py-4 text-center"><span className="px-2 py-1 bg-white border rounded-md text-xs">{user.totalRequests}</span></td>
                            <td className="px-6 py-4 text-center font-bold text-indigo-600">₹{user.totalCostINR.toFixed(2)}</td>
                            <td className="px-6 py-4 text-right">
                                <button onClick={() => setSelectedUserId(user.userId)} className="px-3 py-1.5 bg-white border rounded-lg text-xs font-bold hover:bg-slate-50 shadow-sm">Audit</button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
         </div>
      </GlassCard>

      {/* 5. User Audit Modal */}
      <AnimatePresence>
        {selectedUserId && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm" onClick={() => setSelectedUserId(null)}>
                <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} className="bg-white w-full max-w-2xl max-h-[85vh] rounded-3xl shadow-2xl overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
                    <div className="p-6 border-b flex justify-between bg-slate-50/50">
                        <div><h3 className="text-xl font-bold">User Audit</h3><p className="text-sm text-slate-500">{users[selectedUserId]?.email}</p></div>
                        <div className="flex gap-2"><button onClick={() => exportPDF(selectedUserId)} className="p-2 border rounded-xl hover:bg-slate-50"><Download size={18} /></button><button onClick={() => setSelectedUserId(null)} className="p-2 border rounded-xl hover:bg-red-50 text-red-600"><X size={18} /></button></div>
                    </div>
                    <div className="p-6 overflow-y-auto space-y-6">
                        <div className={`p-4 rounded-2xl border flex justify-between items-center ${users[selectedUserId]?.isBanned ? 'bg-red-50 border-red-100' : 'bg-emerald-50 border-emerald-100'}`}>
                            <div className="flex gap-3 items-center"><div className="p-2 bg-white rounded-full">{users[selectedUserId]?.isBanned ? <Ban className="text-red-500" size={20}/> : <CheckCircle className="text-emerald-500" size={20}/>}</div><div><p className="font-bold text-sm">{users[selectedUserId]?.isBanned ? 'Banned' : 'Active'}</p></div></div>
                            <button onClick={() => toggleBanUser(selectedUserId, users[selectedUserId]?.isBanned || false)} className={`px-4 py-2 rounded-xl text-xs font-bold text-white ${users[selectedUserId]?.isBanned ? 'bg-emerald-600' : 'bg-red-600'}`}>{users[selectedUserId]?.isBanned ? 'Unban' : 'Ban'}</button>
                        </div>
                        {/* Recent Generations List */}
                        <div>
                            <h4 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
                                <BrainCircuit size={16} /> Recent Activity
                            </h4>
                            <div className="bg-slate-50 rounded-2xl border border-slate-100 overflow-hidden">
                                {logs.filter(l => l.userId === selectedUserId).slice(0, 8).map((log, i) => (
                                    <div key={log.id} className={`flex items-center justify-between p-3 text-xs ${i !== 0 ? 'border-t border-slate-200' : ''}`}>
                                        <div>
                                            <p className="font-bold text-slate-700">{log.feature}</p>
                                            <p className="text-[10px] text-slate-400">{log.timestamp.toDate().toLocaleString()}</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="font-mono text-indigo-600 font-bold">₹{(log.cost * exchangeRate).toFixed(4)}</p>
                                            <p className="text-[10px] text-slate-400">{log.model}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Collections */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="p-4 bg-white border border-slate-100 rounded-2xl shadow-sm">
                                <p className="text-xs font-bold text-indigo-500 uppercase mb-1">Saved Notes</p>
                                <p className="text-2xl font-black text-slate-800">{users[selectedUserId]?.savedNotes?.length || 0}</p>
                            </div>
                            <div className="p-4 bg-white border border-slate-100 rounded-2xl shadow-sm">
                                <p className="text-xs font-bold text-purple-500 uppercase mb-1">Saved Papers</p>
                                <p className="text-2xl font-black text-slate-800">{users[selectedUserId]?.savedPapers?.length || 0}</p>
                            </div>
                        </div>
                    </div>
                </motion.div>
            </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}