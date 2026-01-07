'use client';

import React, { useEffect, useState, useMemo } from "react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, User } from "firebase/auth";
import {
    doc,
    onSnapshot,
    collection,
    query,
    where,
    orderBy,
    limit
} from "firebase/firestore";
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    CartesianGrid,
    BarChart,
    Bar,
    Cell
} from "recharts";
import {
    ArrowUpRight,
    Award,
    BookOpen,
    ChevronRight,
    File,
    BarChart3,
    Target,
    User as UserIcon,
    TrendingUp,
    Percent,
    Clock,
    ArrowLeft,
    Sparkles,
    Zap,
    GraduationCap,
    Trophy,
    LayoutDashboard,
    FolderOpen,
    Calendar,
    Flame,
    AlertCircle,
    Wallet,
    History,
    Gift,
    ArrowRightCircle,
    Info,
    IndianRupee
} from "lucide-react";
import { auth, db } from "@/lib/firebaseConfig";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import AIStudyAdvisor from "@/components/dashboard/AIStudyAdvisor";
import { toast } from "react-hot-toast";

// --- Types ---
interface UserAcademicData {
    state?: string;
    university?: string;
    college?: string;
    course?: string;
}

interface TestResult {
    id: string;
    score: number;
    maxMarks: number;
    percentage: number;
    subject: string;
    verdict?: string;
    completedAt?: any;
    createdAt?: any;
    weaknesses?: string[];
    strengths?: string[];
    status?: string;
}

interface SavedItem {
    id: string;
    title: string;
    date: any;
}

interface UserData {
    email?: string;
    displayName?: string;
    bio?: string;
    photoURL?: string;
    academic?: UserAcademicData;
    savedPapers?: SavedItem[];
    savedNotes?: SavedItem[];
    lastActive?: any;
    lastTestResultId?: string;
    credits?: number;
    monthlyQuotaUsed?: number;
    lastQuotaResetMonth?: string;
}

// --- Helpers ---
const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good Morning";
    if (hour < 18) return "Good Afternoon";
    return "Good Evening";
};

// --- Premium UI Components ---

const GlassCard = ({ children, className = "", delay = 0, onClick }: { children: React.ReactNode; className?: string, delay?: number, onClick?: () => void }) => (
    <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: delay, ease: "easeOut" }}
        onClick={onClick}
        className={`
      relative overflow-hidden
      bg-white/70 backdrop-blur-xl 
      border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)]
      rounded-3xl p-5 md:p-6
      ${onClick ? 'cursor-pointer hover:shadow-[0_8px_30px_rgb(0,0,0,0.08)] transition-all duration-300' : ''}
      ${className}
    `}
    >
        {children}
    </motion.div>
);

const RadialProgress = ({ value, max, size = 60 }: { value: number, max: number, size?: number }) => {
    const radius = size / 2 - 4;
    const circumference = 2 * Math.PI * radius;
    const percentage = (value / max) * 100;
    const strokeDashoffset = circumference - (percentage / 100) * circumference;

    return (
        <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
            <svg className="transform -rotate-90" width={size} height={size}>
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke="currentColor"
                    strokeWidth="3"
                    fill="transparent"
                    className="text-white/10"
                />
                <motion.circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke="currentColor"
                    strokeWidth="3"
                    fill="transparent"
                    strokeDasharray={circumference}
                    initial={{ strokeDashoffset: circumference }}
                    animate={{ strokeDashoffset }}
                    transition={{ duration: 1, ease: "easeOut" }}
                    className="text-emerald-400"
                />
            </svg>
            <span className="absolute text-[10px] font-black text-white">{value}/{max}</span>
        </div>
    );
};

// Fixed StatCard to use identical design language
const StatCard = ({ icon, title, value, subtext, colorClass, iconBgClass, delay, link, linkText }: { icon: React.ReactNode, title: string, value: string | number, subtext?: string, colorClass: string, iconBgClass: string, delay: number, link?: string, linkText?: string }) => {
    const Content = () => (
        <div className="flex flex-col h-full justify-between">
            <div className="flex justify-between items-start">
                <div>
                    <p className="text-slate-500 font-medium text-xs uppercase tracking-wide">{title}</p>
                    <div className="flex items-baseline gap-1 mt-1">
                        <h4 className="text-2xl md:text-3xl font-bold text-slate-800 tracking-tight">{value}</h4>
                    </div>
                    {subtext && <p className={`text-[10px] font-semibold mt-1 ${colorClass}`}>{subtext}</p>}
                </div>
                <div className={`p-2.5 rounded-xl ${iconBgClass} ${colorClass}`}>
                    {icon}
                </div>
            </div>
            {link && linkText && (
                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-1 text-[10px] font-bold text-slate-400 group-hover:text-indigo-600 transition-colors">
                    {linkText} <ChevronRight className="w-3 h-3" />
                </div>
            )}
        </div>
    );

    return (
        <GlassCard delay={delay} className="flex flex-col justify-center min-h-[120px] group">
            {link ? (
                <Link href={link} className="h-full block">
                    <Content />
                </Link>
            ) : (
                <Content />
            )}
        </GlassCard>
    );
};

const ProfileSection = ({ user, userData, isAdmin, activeDays }: { user: User | null; userData: UserData | null, isAdmin: boolean, activeDays: number }) => {
    const displayName = userData?.displayName || user?.displayName || user?.email?.split('@')[0] || "Student";
    const avatarUrl = userData?.photoURL || user?.photoURL || "";
    const academicCourse = userData?.academic?.course;
    const academicCollege = userData?.academic?.college;

    return (
        <GlassCard className="mb-6 md:mb-8 bg-gradient-to-r from-white/80 to-indigo-50/30">
            <div className="flex flex-col md:flex-row justify-between items-center gap-4 md:gap-6">
                <div className="flex items-center gap-4 w-full md:w-auto">
                    <div className="relative group flex-shrink-0">
                        <div className="absolute -inset-0.5 bg-gradient-to-tr from-sky-400 to-emerald-400 rounded-full opacity-70 blur group-hover:opacity-100 transition duration-300"></div>
                        <div className="relative h-16 w-16 md:h-20 md:w-20 rounded-full overflow-hidden border-2 border-white">
                            <Image
                                src={avatarUrl || 'https://api.dicebear.com/7.x/notionists/svg?seed=Felix'}
                                alt="Avatar"
                                fill
                                className="object-cover"
                            />
                        </div>
                        {activeDays > 0 && (
                            <div className="absolute -bottom-1 -right-1 bg-orange-100 border-2 border-white rounded-full px-2 py-0.5 flex items-center gap-0.5 shadow-sm" title={`${activeDays} Days Active`}>
                                <Flame className="w-3 h-3 text-orange-500 fill-orange-500" />
                                <span className="text-[10px] font-bold text-orange-700">{activeDays}</span>
                            </div>
                        )}
                    </div>

                    <div className="flex-1 min-w-0">
                        <h2 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight truncate">
                            {getGreeting()}, <span className="block md:inline">{displayName}</span>
                        </h2>

                        <p className="text-slate-500 text-xs md:text-sm flex items-center gap-1.5 mt-1 truncate">
                            <GraduationCap className="h-3.5 w-3.5 md:h-4 md:w-4 flex-shrink-0" />
                            <span className="truncate">
                                {academicCourse || "Course not set"}
                                {academicCollege && <span className="mx-1 text-slate-300">•</span>}
                                {academicCollege}
                            </span>
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-3 w-full md:w-auto justify-end mt-2 md:mt-0">
                    {isAdmin && (
                        <Link href="/admin" className="flex-1 md:flex-none justify-center px-4 py-2 bg-gradient-to-r from-rose-500 to-pink-600 text-white rounded-xl text-sm font-medium hover:shadow-lg hover:shadow-rose-500/30 transition-all flex items-center gap-2">
                            <LayoutDashboard className="h-4 w-4" />
                            <span className="hidden sm:inline">Admin</span>
                        </Link>
                    )}

                    <Link href="/profile/manage" className="flex-1 md:flex-none justify-center px-4 py-2 bg-slate-900 text-white rounded-xl text-sm font-medium hover:bg-slate-800 transition shadow-lg shadow-slate-900/20 flex items-center gap-2">
                        <UserIcon className="h-4 w-4" />
                        Profile
                    </Link>
                </div>
            </div>
        </GlassCard>
    );
};

// --- Main Page Component ---
const DashboardPage: React.FC = () => {
    const [user, setUser] = useState<User | null>(null);
    const [userData, setUserData] = useState<UserData | null>(null);
    const [testHistory, setTestHistory] = useState<TestResult[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [isAdmin, setIsAdmin] = useState<boolean>(false);
    const router = useRouter();

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
            if (currentUser) {
                setUser(currentUser);
                try {
                    const tokenResult = await currentUser.getIdTokenResult();
                    setIsAdmin(!!tokenResult.claims.admin);
                } catch (e) {
                    console.error("Error checking admin status:", e);
                }
            } else {
                router.replace("/login");
            }
        });
        return () => unsubscribe();
    }, [router]);

    useEffect(() => {
        if (user) {
            const userDocRef = doc(db, "users", user.uid);
            const unsubscribe = onSnapshot(userDocRef, (docSnap) => {
                if (docSnap.exists()) {
                    const data = docSnap.data() as UserData;
                    setUserData(data);
                } else {
                    router.replace("/profile/manage");
                }
            }, (err) => {
                console.error(err);
                setLoading(false);
            });
            return () => unsubscribe();
        }
    }, [user, router]);

    useEffect(() => {
        if (user) {
            const testsQuery = query(
                collection(db, 'mock_tests'),
                where('userId', '==', user.uid),
                where('status', '==', 'completed'),
                orderBy('completedAt', 'desc'),
                limit(50)
            );

            const unsubscribe = onSnapshot(testsQuery, (snapshot) => {
                const tests: TestResult[] = snapshot.docs.map(doc => {
                    const data = doc.data();
                    return {
                        id: doc.id,
                        ...data,
                        percentage: typeof data.percentage === 'number' ? data.percentage : 0,
                        score: typeof data.score === 'number' ? data.score : 0,
                        maxMarks: typeof data.maxMarks === 'number' ? data.maxMarks : 0,
                    } as TestResult;
                });
                setTestHistory(tests);
                setLoading(false);
            }, (error) => {
                console.error("Error fetching test history:", error);
                setLoading(false);
            });

            return () => unsubscribe();
        }
    }, [user]);

    const processedData = useMemo(() => {
        if (!userData) return {
            testResultsData: [],
            recentTests: [],
            averageScore: "0",
            bestScore: 0,
            savedPapersCount: 0,
            savedNotesCount: 0,
            recentActivities: [],
            subjectData: [],
            topWeaknesses: [],
            activeDays: 0,
            weeklyTests: 0,
            remainingMonthlyFree: 5,
            monthlyUsed: 0
        };

        const now = new Date();
        const currentMonthStr = `${now.getFullYear()}-${now.getMonth() + 1}`;
        const monthlyUsedCount = userData.lastQuotaResetMonth === currentMonthStr ? (userData.monthlyQuotaUsed || 0) : 0;
        const remainingMonthlyFree = Math.max(0, 5 - monthlyUsedCount);

        const savedPapersCount = userData.savedPapers?.length || 0;
        const savedNotesCount = userData.savedNotes?.length || 0;
        const bestScore = testHistory.length > 0 ? Math.max(...testHistory.map(t => t.percentage || 0)) : 0;
        const averageScore = testHistory.length > 0 ? (testHistory.reduce((acc, curr) => acc + (curr.percentage || 0), 0) / testHistory.length).toFixed(1) : "0";

        const testResultsData = testHistory
            .slice(0, 20)
            .reverse()
            .map(result => {
                const timestamp = result.completedAt || result.createdAt;
                const d = timestamp?.toDate ? timestamp.toDate() : new Date(timestamp);
                return {
                    ...result,
                    dateObj: d,
                    dateStr: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
                    name: result.subject || 'General Test',
                    percentage: result.percentage || 0
                };
            });

        const subjectStats = testHistory.reduce((acc, curr) => {
            const subj = curr.subject || 'General';
            if (!acc[subj]) acc[subj] = { total: 0, count: 0 };
            acc[subj].total += (curr.percentage || 0);
            acc[subj].count += 1;
            return acc;
        }, {} as Record<string, { total: number, count: number }>);

        const subjectData = Object.keys(subjectStats).map(subj => ({
            subject: subj,
            avg: Math.round(subjectStats[subj].total / subjectStats[subj].count),
        })).sort((a, b) => b.avg - a.avg).slice(0, 5);

        const allWeaknesses = testHistory.flatMap(t => t.weaknesses || []);
        const weaknessCounts = allWeaknesses.reduce((acc, curr) => {
            acc[curr] = (acc[curr] || 0) + 1;
            return acc;
        }, {} as Record<string, number>);
        const topWeaknesses = Object.entries(weaknessCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([text, count]) => ({ text, count }));

        const oneWeekAgo = new Date();
        oneWeekAgo.setDate(now.getDate() - 7);
        const weeklyTests = testHistory.filter(t => {
            const d = t.completedAt?.toDate ? t.completedAt.toDate() : new Date(t.completedAt);
            return d >= oneWeekAgo;
        }).length;

        const uniqueDays = new Set(testHistory.map(t => {
            const d = t.completedAt?.toDate ? t.completedAt.toDate() : new Date(t.completedAt);
            return d.toLocaleDateString();
        }));
        const activeDays = uniqueDays.size;

        const recentTests = testHistory.slice(0, 5).map(result => {
            const timestamp = result.completedAt || result.createdAt;
            return {
                ...result,
                testId: result.id,
                dateObj: timestamp?.toDate ? timestamp.toDate() : new Date(timestamp),
                dateStr: (timestamp?.toDate ? timestamp.toDate() : new Date(timestamp)).toLocaleDateString(),
                percentage: result.percentage || 0
            };
        });

        const activities = [
            ...(userData.savedPapers || []).map(p => ({ type: 'Paper', title: p.title, date: p.date, icon: File, color: 'text-blue-500' })),
            ...(userData.savedNotes || []).map(n => ({ type: 'Note', title: n.title, date: n.date, icon: BookOpen, color: 'text-purple-500' })),
            ...testHistory.map(t => ({
                type: 'Test',
                title: `${t.subject} (${(t.percentage || 0).toFixed(0)}%)`,
                date: t.completedAt || t.createdAt,
                icon: BarChart3,
                color: 'text-indigo-500'
            }))
        ];

        const recentActivities = activities
            .map(a => ({ ...a, dateObj: a.date?.toDate ? a.date.toDate() : new Date(a.date) }))
            .sort((a, b) => b.dateObj.getTime() - a.dateObj.getTime())
            .slice(0, 5);

        return {
            testResultsData, recentTests, recentActivities, averageScore, bestScore,
            savedPapersCount, savedNotesCount, subjectData, topWeaknesses, activeDays, weeklyTests,
            remainingMonthlyFree, monthlyUsed: monthlyUsedCount
        };
    }, [userData, testHistory]);

    const handleExamPassClick = () => {
        toast.success("₹59 Recharge plan coming soon!", {
            icon: '💳',
            style: {
                borderRadius: '10px',
                background: '#333',
                color: '#fff',
            },
        });
    };

    if (loading) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50">
                <div className="animate-pulse flex flex-col items-center">
                    <div className="h-12 w-12 bg-indigo-200 rounded-full mb-4"></div>
                    <div className="h-4 w-32 bg-slate-200 rounded"></div>
                </div>
            </div>
        );
    }

    return (
        <>
            <Head>
                <title>Student Dashboard</title>
            </Head>

            <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
                <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-emerald-300/20 blur-[120px]" />
                <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-sky-300/20 blur-[120px]" />
                <div className="absolute top-[40%] left-[40%] w-[20%] h-[20%] rounded-full bg-pink-300/20 blur-[100px]" />
            </div>

            <main className="min-h-screen p-4 sm:p-6 lg:p-10 font-sans text-slate-800">
                <div className="max-w-7xl mx-auto">

                    <header className="flex items-center justify-between mb-6 md:mb-8">
                        <button onClick={() => router.back()} className="group flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-colors">
                            <div className="p-2 rounded-full bg-white border border-slate-200 shadow-sm group-hover:shadow-md transition-all">
                                <ArrowLeft className="h-4 w-4" />
                            </div>
                            <span className="font-medium text-sm hidden sm:inline">Back</span>
                        </button>
                        <div className="flex gap-3">
                            <button className="flex items-center gap-2 p-2.5 rounded-full bg-white/60 backdrop-blur-md border border-indigo-300/40 shadow-sm hover:bg-white transition-colors text-slate-600">
                                <LayoutDashboard className="h-5 w-5 text-pink-500 bg-rose-100 rounded-lg" />
                                <span className="text-sm font-medium text-rose-600">Your AI-Powered Smart Dashboard</span>
                            </button>

                        </div>
                    </header>

                    <ProfileSection user={user} userData={userData} isAdmin={isAdmin} activeDays={processedData.activeDays} />

                    {/* AI Advisor */}
                    {user && (
                        <div className="mb-8 w-full animate-in fade-in slide-in-from-bottom-4 duration-700">
                            <AIStudyAdvisor
                                userId={user.uid}
                                lastTestId={userData?.lastTestResultId || ""}
                            />
                        </div>
                    )}

                    {/* Fixed Stats Grid: All 4 cards now use the same high-end layout */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-8">
                        <StatCard
                            delay={0.1}
                            icon={<Target className="h-5 w-5" />}
                            title="Tests Taken"
                            value={processedData.testResultsData.length}
                            subtext={`+${processedData.weeklyTests} this week`}
                            colorClass="text-indigo-600"
                            iconBgClass="bg-indigo-50"
                            link="/history"
                            linkText="View History"
                        />

                        <StatCard
                            delay={0.2}
                            icon={<Percent className="h-5 w-5" />}
                            title="Avg. Score"
                            value={`${processedData.averageScore}%`}
                            subtext="Overall Mastery"
                            colorClass="text-emerald-600"
                            iconBgClass="bg-emerald-50"
                        />

                        <StatCard
                            delay={0.3}
                            icon={<Trophy className="h-5 w-5" />}
                            title="Best Score"
                            value={`${processedData.bestScore.toFixed(0)}%`}
                            subtext="Personal Record"
                            colorClass="text-amber-600"
                            iconBgClass="bg-amber-50"
                        />

                        <Link href="/collections" className="block h-full">
                            <GlassCard delay={0.4} className="flex flex-col justify-center min-h-[120px] h-full group hover:shadow-lg transition-all duration-300 cursor-pointer">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <p className="text-slate-500 font-medium text-xs uppercase tracking-wide">My Library</p>
                                        <div className="flex items-baseline gap-1 mt-1">
                                            <h4 className="text-2xl md:text-3xl font-bold text-slate-800 tracking-tight">{processedData.savedPapersCount + processedData.savedNotesCount}</h4>
                                        </div>
                                    </div>
                                    <div className="p-2.5 bg-blue-50 rounded-xl text-blue-600">
                                        <FolderOpen className="h-5 w-5" />
                                    </div>
                                </div>
                                <div className="mt-3 pt-3 border-t border-slate-100 flex gap-4 text-[10px] font-bold text-slate-400 group-hover:text-blue-600 transition-colors uppercase tracking-tight">
                                    <span>{processedData.savedPapersCount} Papers</span>
                                    <span className="text-slate-200">|</span>
                                    <span>{processedData.savedNotesCount} AI Notes</span>
                                </div>
                            </GlassCard>
                        </Link>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8">
                        <div className="lg:col-span-8 space-y-6 md:space-y-8">

                            <GlassCard className="min-h-[350px]">
                                <div className="flex justify-between items-center mb-6">
                                    <div>
                                        <h3 className="text-base md:text-lg font-bold text-slate-900 flex items-center gap-2">
                                            <TrendingUp className="h-5 w-5 text-indigo-500" />
                                            Score Trajectory
                                        </h3>
                                        <p className="text-slate-400 text-xs md:text-sm">Performance over last 20 tests</p>
                                    </div>
                                </div>
                                <div className="h-64 w-full">
                                    {processedData.testResultsData.length > 0 ? (
                                        <ResponsiveContainer width="100%" height="100%">
                                            <AreaChart data={processedData.testResultsData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                                <defs>
                                                    <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                                                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                                                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                                    </linearGradient>
                                                </defs>
                                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                                                <XAxis dataKey="dateStr" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} tickMargin={10} />
                                                <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                                                <Tooltip
                                                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }}
                                                    cursor={{ stroke: '#6366f1', strokeWidth: 1, strokeDasharray: '3 3' }}
                                                />
                                                <Area
                                                    type="monotone"
                                                    dataKey="percentage"
                                                    stroke="#6366f1"
                                                    strokeWidth={3}
                                                    fill="url(#colorScore)"
                                                    activeDot={{ r: 6, strokeWidth: 0, fill: '#4f46e5' }}
                                                />
                                            </AreaChart>
                                        </ResponsiveContainer>
                                    ) : (
                                        <div className="h-full flex flex-col items-center justify-center text-center opacity-60">
                                            <BarChart3 className="h-10 w-10 text-slate-300 mb-2" />
                                            <p className="text-slate-500 font-medium text-sm">No data available yet</p>
                                        </div>
                                    )}
                                </div>
                            </GlassCard>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <GlassCard>
                                    <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                                        <Target className="h-5 w-5 text-rose-500" /> Subject Mastery
                                    </h3>
                                    <div className="h-48">
                                        {processedData.subjectData.length > 0 ? (
                                            <ResponsiveContainer width="100%" height="100%">
                                                <BarChart data={processedData.subjectData} layout="vertical" margin={{ top: 0, right: 10, left: 0, bottom: 0 }}>
                                                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f1f5f9" />
                                                    <XAxis type="number" domain={[0, 100]} hide />
                                                    <YAxis
                                                        dataKey="subject"
                                                        type="category"
                                                        width={110}
                                                        tick={{ fontSize: 10, fill: '#64748b' }}
                                                        axisLine={false}
                                                        tickLine={false}
                                                        tickFormatter={(value) => value.length > 15 ? `${value.substring(0, 15)}...` : value}
                                                    />
                                                    <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }} />
                                                    <Bar dataKey="avg" radius={[0, 4, 4, 0]} barSize={20}>
                                                        {processedData.subjectData.map((entry, index) => (
                                                            <Cell key={`cell-${index}`} fill={['#6366f1', '#8b5cf6', '#ec4899', '#f43f5e', '#f59e0b'][index % 5]} />
                                                        ))}
                                                    </Bar>
                                                </BarChart>
                                            </ResponsiveContainer>
                                        ) : (
                                            <div className="h-full flex items-center justify-center text-xs text-slate-400">
                                                Takes tests to see subject analysis
                                            </div>
                                        )}
                                    </div>
                                </GlassCard>

                                <GlassCard>
                                    <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                                        <Clock className="h-5 w-5 text-blue-500" /> Recent Activity
                                    </h3>
                                    <div className="space-y-4">
                                        {processedData.recentActivities.length > 0 ? (
                                            processedData.recentActivities.slice(0, 4).map((item, index) => (
                                                <div key={index} className="flex items-center gap-3">
                                                    <div className={`p-2 rounded-lg bg-slate-50 ${item.color}`}>
                                                        <item.icon className="h-4 w-4" />
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="text-xs font-bold text-slate-800 truncate">{item.title}</p>
                                                        <p className="text-[10px] text-slate-500">{item.dateObj.toLocaleDateString()}</p>
                                                    </div>
                                                </div>
                                            ))
                                        ) : (
                                            <p className="text-xs text-slate-400 text-center">No activity yet.</p>
                                        )}
                                    </div>
                                </GlassCard>
                            </div>

                            <GlassCard className="overflow-hidden">
                                <div className="flex justify-between items-center mb-4">
                                    <h3 className="text-base md:text-lg font-bold text-slate-900 flex items-center gap-2">
                                        <Award className="h-5 w-5 text-teal-500" />
                                        Recent Results
                                    </h3>
                                    <Link href="/history" className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1">
                                        View All <ArrowUpRight className="h-3 w-3" />
                                    </Link>
                                </div>

                                <div className="overflow-x-auto -mx-4 md:mx-0 px-4 md:px-0">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="text-xs text-slate-400 font-semibold border-b border-slate-100">
                                                <th className="pb-3 pl-2">Subject / Topic</th>
                                                <th className="pb-3 hidden sm:table-cell">Date</th>
                                                <th className="pb-3">Verdict</th>
                                                <th className="pb-3 pr-2 text-right">Score</th>
                                            </tr>
                                        </thead>
                                        <tbody className="text-sm">
                                            {processedData.recentTests.length > 0 ? (
                                                processedData.recentTests.map((test) => (
                                                    <tr key={test.id}
                                                        onClick={() => router.push(`/test-result/${test.testId}`)}
                                                        className="group hover:bg-indigo-50/50 transition-colors border-b border-slate-50 last:border-0 cursor-pointer"
                                                    >
                                                        <td className="py-3 pl-2 font-medium text-slate-700 rounded-l-lg truncate max-w-[120px] sm:max-w-none">
                                                            {test.subject || "Untitled Test"}
                                                        </td>
                                                        <td className="py-3 text-slate-500 hidden sm:table-cell">{test.dateStr}</td>
                                                        <td className="py-3">
                                                            <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide
                                                ${(test.percentage || 0) >= 80 ? 'bg-emerald-100 text-emerald-700' :
                                                                    (test.percentage || 0) >= 50 ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700'}`}>
                                                                {test.verdict || ((test.percentage || 0) >= 40 ? 'Pass' : 'Fail')}
                                                            </span>
                                                        </td>
                                                        <td className="py-3 pr-2 text-right font-bold text-slate-800 rounded-r-lg">
                                                            {(test.percentage || 0).toFixed(0)}%
                                                        </td>
                                                    </tr>
                                                ))
                                            ) : (
                                                <tr>
                                                    <td colSpan={4} className="py-8 text-center text-slate-500 text-sm">
                                                        No tests taken yet. <Link href="/mock-test" className="text-indigo-600 underline font-semibold">Start one now?</Link>
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </GlassCard>
                        </div>

                        <div className="lg:col-span-4 space-y-6">

                            <GlassCard className="bg-gradient-to-br from-[#0f172a] via-[#1e1b4b] to-[#1e3a8a] text-white border-white/10 shadow-2xl shadow-indigo-500/30 ring-1 ring-white/10">
                                <div className="relative z-10">
                                    <div className="flex justify-between items-start mb-8">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2.5 bg-indigo-500/20 backdrop-blur-md rounded-2xl border border-indigo-400/30">
                                                <Wallet className="h-5 w-5 text-indigo-300" />
                                            </div>
                                            <div>
                                                <h3 className="font-bold text-white text-sm tracking-tight">Your AI Credits</h3>
                                                <p className="text-[10px] text-indigo-300/80 font-bold uppercase tracking-widest">1 Credit = 1 ai-generation</p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-end justify-between mb-8">
                                        <div className="space-y-1">
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Total Available</p>
                                            <div className="flex items-baseline gap-2">
                                                <motion.h3
                                                    key={(userData?.credits || 0) + processedData.remainingMonthlyFree}
                                                    initial={{ scale: 0.8, opacity: 0 }}
                                                    animate={{ scale: 1, opacity: 1 }}
                                                    className="text-5xl font-black text-white tracking-tighter"
                                                >
                                                    {(userData?.credits || 0) + processedData.remainingMonthlyFree}
                                                </motion.h3>
                                                <span className="text-xs font-bold text-indigo-300/60 mb-2 uppercase">AI Credits</span>
                                            </div>
                                        </div>
                                        <RadialProgress value={processedData.remainingMonthlyFree} max={5} size={70} />
                                    </div>

                                    <div className="space-y-3 mb-8">
                                        <div className="bg-white/5 backdrop-blur-md rounded-2xl p-4 border border-white/10 group hover:border-emerald-500/30 transition-all">
                                            <div className="flex justify-between items-center">
                                                <div className="flex items-center gap-3">
                                                    <div className="p-2 bg-emerald-500/10 rounded-lg">
                                                        <Calendar className="h-3.5 w-3.5 text-emerald-400" />
                                                    </div>
                                                    <div>
                                                        <p className="text-[10px] font-black text-slate-300 uppercase">Monthly Free Refill</p>
                                                        <p className="text-[9px] text-slate-500">Auto-resets on Feb 1st</p>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-xs font-black text-emerald-400">{processedData.remainingMonthlyFree}/5</p>
                                                    <p className="text-[8px] text-slate-500 font-bold uppercase tracking-tighter">Available</p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="bg-white/5 backdrop-blur-md rounded-2xl p-4 border border-white/10 group hover:border-amber-500/30 transition-all">
                                            <div className="flex justify-between items-center">
                                                <div className="flex items-center gap-3">
                                                    <div className="p-2 bg-amber-500/10 rounded-lg">
                                                        <Zap className="h-3.5 w-3.5 text-amber-400" />
                                                    </div>
                                                    <div>
                                                        <p className="text-[10px] font-black text-slate-300 uppercase">Reserve Balance</p>
                                                        <p className="text-[9px] text-slate-500">Never expires</p>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-xs font-black text-amber-400">{userData?.credits || 0}</p>
                                                    <p className="text-[8px] text-slate-500 font-bold uppercase tracking-tighter">Secured</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex flex-col gap-3">
                                        <button
                                            onClick={handleExamPassClick}
                                            className="group w-full py-4 bg-gradient-to-r from-green-500 via-green-400 to-green-500 rounded-2xl text-slate-900 font-black text-sm tracking-tight transition-all hover:shadow-[0_0_20px_rgba(245,158,11,0.4)] active:scale-95 flex items-center justify-center gap-3"
                                        >
                                            <IndianRupee className="h-5 w-5 text-slate-900 group-hover:translate-x-1 transition-transform" />
                                            <span>Buy 50 Credits for ₹59</span>
                                        </button>

                                        <div className="grid grid-cols-2 gap-3">
                                            <button
                                                onClick={() => router.push('/profile/manage')}
                                                className="px-4 py-3 bg-white/10 hover:bg-white/20 rounded-2xl text-white font-bold text-[11px] transition-all border border-white/10 flex items-center justify-center gap-2"
                                            >
                                                <Gift className="h-3.5 w-3.5 text-indigo-400" />
                                                <span>Referral Bonus</span>
                                            </button>
                                            <Link
                                                href="/profile/manage"
                                                className="px-4 py-3 bg-white/10 hover:bg-white/10 rounded-2xl text-white font-bold text-[11px] transition-all border border-white/10 flex items-center justify-center gap-2"
                                            >
                                                <Gift className="h-3.5 w-3.5" />
                                                <span>Reedem referral code</span>
                                            </Link>
                                        </div>
                                    </div>
                                </div>
                                <div className="absolute top-[-20%] right-[-20%] w-[300px] h-[300px] bg-indigo-600/20 rounded-full blur-[100px] pointer-events-none animate-pulse" />
                                <div className="absolute bottom-[-10%] left-[-10%] w-[200px] h-[200px] bg-sky-500/10 rounded-full blur-[80px] pointer-events-none" />
                            </GlassCard>

                            <GlassCard>
                                <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2 text-sm md:text-base">
                                    <Zap className="h-4 w-4 text-amber-500" /> Quick Actions
                                </h3>
                                <div className="grid grid-cols-2 gap-3">
                                    <Link href="/question-papers" className="p-4 bg-blue-50/50 hover:bg-blue-50 border border-blue-100 rounded-2xl transition-all text-center group">
                                        <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center mx-auto mb-2 shadow-sm group-hover:scale-110 transition-transform">
                                            <File className="h-5 w-5 text-blue-500" />
                                        </div>
                                        <p className="text-xs font-bold text-slate-700">Find Paper</p>
                                    </Link>
                                    <Link href="/mock-test" className="p-4 bg-purple-50/50 hover:bg-purple-50 border border-purple-100 rounded-2xl transition-all text-center group">
                                        <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center mx-auto mb-2 shadow-sm group-hover:scale-110 transition-transform">
                                            <Clock className="h-5 w-5 text-purple-500" />
                                        </div>
                                        <p className="text-xs font-bold text-slate-700">Mock Test</p>
                                    </Link>
                                    <Link href="/ai-notes" className="p-4 bg-emerald-50/50 hover:bg-emerald-50 border border-emerald-100 rounded-2xl transition-all text-center group col-span-2">
                                        <div className="flex items-center justify-center gap-3">
                                            <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-sm">
                                                <Sparkles className="h-4 w-4 text-emerald-500" />
                                            </div>
                                            <p className="text-xs font-bold text-slate-700">Generate AI Notes</p>
                                        </div>
                                    </Link>
                                </div>
                            </GlassCard>

                            <GlassCard>
                                <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2 text-sm md:text-base">
                                    <AlertCircle className="h-4 w-4 text-rose-500" /> Focus Areas
                                </h3>
                                {processedData.topWeaknesses.length > 0 ? (
                                    <div className="flex flex-wrap gap-2">
                                        {processedData.topWeaknesses.map((w, i) => (
                                            <div key={i} className="px-3 py-1.5 bg-rose-50 border border-rose-100 rounded-lg flex items-center gap-2">
                                                <span className="text-xs font-semibold text-rose-700">{w.text}</span>
                                                <span className="text-[10px] font-bold bg-rose-200 text-rose-800 px-1.5 rounded-full">{w.count}</span>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-center py-6">
                                        <Trophy className="h-10 w-10 text-slate-200 mx-auto mb-2" />
                                        <p className="text-xs text-slate-400">No weaknesses detected yet. Keep it up!</p>
                                    </div>
                                )}
                            </GlassCard>

                            <div className="bg-gradient-to-br from-orange-500 to-pink-500 rounded-3xl p-6 text-white shadow-xl shadow-orange-500/20 relative overflow-hidden">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2"></div>
                                <div className="relative z-10">
                                    <div className="flex items-center gap-2 mb-2 opacity-90">
                                        <Flame className="w-5 h-5 fill-white" />
                                        <span className="text-xs font-bold uppercase tracking-wider">Active Days</span>
                                    </div>
                                    <div className="flex items-end gap-2">
                                        <span className="text-5xl font-black tracking-tighter">{processedData.activeDays}</span>
                                        <span className="text-lg font-bold mb-1 opacity-90">Days</span>
                                    </div>
                                    <p className="text-xs mt-2 opacity-80 font-medium">
                                        Consistency is key! Keep learning every day to build your progress.
                                    </p>
                                </div>
                            </div>

                        </div>
                    </div>
                </div>
            </main>
        </>
    );
};

export default DashboardPage;