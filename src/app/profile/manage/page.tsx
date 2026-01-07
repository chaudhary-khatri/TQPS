"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebaseConfig";
import { onAuthStateChanged, updateProfile, User as FirebaseUser } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { toast } from "react-hot-toast";
import {
  ArrowLeft, UserCircle, Camera, Loader2, MapPin, School, 
  BookOpen, Sparkles, ShieldCheck, Mail, Save, UploadCloud, 
  Phone, AlertCircle, CheckCircle2, Gift, Copy, ArrowRight,
  Share2, Trophy, GraduationCap, Building, Ticket
} from "lucide-react";
import { useDropzone } from "react-dropzone";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import { useForm, SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";

// --- 1. ZOD VALIDATION SCHEMA ---
const profileSchema = z.object({
  displayName: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email(),
  phoneNumber: z.string().regex(/^\d{10}$/, "Phone number must be exactly 10 digits"),
  academic: z.object({
    // ✅ FIX: Explicitly enforce the enum type to match TypeScript expectations
    institutionType: z.enum(["school", "university"]), 
    institutionName: z.string().min(2, "Institution name is required"),
    gradeOrCourse: z.string().min(2, "Grade/Course is required"),
    state: z.string().min(2, "State is required"),
  }),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

// --- HELPER ---
const generateReferralCode = (name: string) => {
  const cleanName = name.replace(/[^a-zA-Z]/g, '').toUpperCase().substring(0, 4);
  const randomNum = Math.floor(1000 + Math.random() * 9000); 
  return `${cleanName}${randomNum}`;
};

// --- UI COMPONENTS ---

// FIXED: GlassCard now accepts a variant to prevent class conflicts and visibility issues
const GlassCard = ({ 
  children, 
  className = "", 
  variant = "light" 
}: { 
  children: React.ReactNode; 
  className?: string;
  variant?: "light" | "dark";
}) => {
  const baseStyles = "relative overflow-hidden border shadow-[0_8px_30px_rgb(0,0,0,0.06)] rounded-[32px] backdrop-blur-xl transition-all duration-300";
  
  // Explicitly separate styles to avoid "blending" issues
  const variantStyles = variant === "dark" 
    ? "bg-[#0f172a] border-slate-800 text-white" // Solid dark color for better contrast
    : "bg-white/80 border-white/60";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className={`${baseStyles} ${variantStyles} ${className}`}
    >
      {/* Noise Texture for premium feel */}
      <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[url('https://grainy-gradients.vercel.app/noise.svg')]" />
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
};

interface GlassInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  icon?: React.ReactNode;
}

const GlassInput = React.forwardRef<HTMLInputElement, GlassInputProps>(
  ({ label, error, icon, className, ...props }, ref) => (
    <div className="space-y-2 w-full">
      <label className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5 ml-1">
        {icon} {label} {props.required && <span className="text-indigo-500">*</span>}
      </label>
      <div className="relative group">
        <input
          ref={ref}
          {...props}
          className={`
            w-full px-5 py-4 rounded-2xl bg-white/50 border backdrop-blur-sm
            transition-all duration-300 outline-none text-slate-800 text-sm font-semibold placeholder:text-slate-400 placeholder:font-normal
            focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 focus:shadow-xl
            disabled:opacity-60 disabled:cursor-not-allowed
            ${error 
              ? "border-red-300 focus:border-red-500" 
              : "border-slate-200 hover:border-indigo-300"
            }
            ${className}
          `}
        />
        {error && (
          <div className="absolute right-4 top-4 text-red-500 animate-pulse">
            <AlertCircle className="w-4 h-4" />
          </div>
        )}
      </div>
      {error && <p className="text-[11px] text-red-500 font-medium ml-2">{error}</p>}
    </div>
  )
);
GlassInput.displayName = "GlassInput";

const InstitutionTypeSelector = ({ register, currentValue }: { register: any, currentValue?: string }) => (
  <div className="space-y-3">
    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5 ml-1">
      <GraduationCap className="w-3.5 h-3.5" /> I am a
    </label>
    <div className="flex gap-4">
      {[
        { id: "school", label: "School Student", icon: "🎒" },
        { id: "university", label: "University Student", icon: "🏛️" }
      ].map((type) => (
        <label
          key={type.id}
          className={`
            flex-1 px-4 py-4 rounded-2xl border cursor-pointer transition-all duration-300 relative overflow-hidden group
            ${currentValue === type.id 
              ? "bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-500/30" 
              : "bg-white/60 border-slate-200 text-slate-600 hover:bg-white hover:border-indigo-200"
            }
          `}
        >
          <input
            type="radio"
            value={type.id}
            {...register("academic.institutionType")}
            className="hidden"
          />
          <div className="flex flex-col items-center gap-2 relative z-10">
            <span className="text-2xl group-hover:scale-110 transition-transform">{type.icon}</span>
            <span className="text-xs font-bold text-center uppercase tracking-wide">{type.label}</span>
          </div>
        </label>
      ))}
    </div>
  </div>
);

export default function ManageProfile() {
  const router = useRouter();
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [photoURL, setPhotoURL] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  
  // Hydration fix & Tab state
  const [isMounted, setIsMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<"profile" | "referral" | "redeem">("profile");
  
  // Referral State
  const [userProfile, setUserProfile] = useState<any>(null); 
  const [referralCode, setReferralCode] = useState('');
  const [redeemStatus, setRedeemStatus] = useState<{success?: boolean; msg?: string} | null>(null);
  const [redeeming, setRedeeming] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    mode: "onChange",
    defaultValues: {
      academic: { institutionType: "school" } // ✅ Default value matches strict schema
    }
  });

  const institutionType = watch("academic.institutionType");

  // --- AUTH & DATA LOAD ---
  useEffect(() => {
    setIsMounted(true);
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        router.push("/login");
        return;
      }
      
      setUser(currentUser);
      setPhotoURL(currentUser.photoURL || "");

      try {
        const docRef = doc(db, "users", currentUser.uid);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const data = docSnap.data();
          setUserProfile(data);
          
          reset({
            displayName: data.displayName || currentUser.displayName || "",
            email: data.email || currentUser.email || "",
            phoneNumber: data.phoneNumber || "",
            academic: {
              institutionType: data.academic?.institutionType === "college" ? "university" : (data.academic?.institutionType || "school"),
              institutionName: data.academic?.institutionName || data.academic?.college || data.academic?.university || "",
              gradeOrCourse: data.academic?.gradeOrCourse || data.academic?.course || "",
              state: data.academic?.state || "",
            }
          });
          setPhotoURL(data.photoURL || currentUser.photoURL || "");
        } else {
          reset({
            displayName: currentUser.displayName || "",
            email: currentUser.email || "",
            phoneNumber: "",
            academic: { institutionType: "school", institutionName: "", gradeOrCourse: "", state: "" }
          });
        }
      } catch (err) {
        toast.error("Failed to load profile.");
      } finally {
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, [router, reset]);

  // --- SAVE HANDLER ---
  const onSubmit: SubmitHandler<ProfileFormValues> = async (data) => {
    if (!user) return;
    setLoading(true);

    try {
      if (user.displayName !== data.displayName || photoURL !== user.photoURL) {
        await updateProfile(user, {
          displayName: data.displayName,
          photoURL: photoURL || null,
        });
      }

      let myCode = userProfile?.myReferralCode;
      if (!myCode) {
         myCode = generateReferralCode(data.displayName);
      }

      const userDocRef = doc(db, "users", user.uid);
      await setDoc(userDocRef, {
        displayName: data.displayName,
        photoURL: photoURL,
        phoneNumber: data.phoneNumber,
        email: data.email,
        academic: {
          ...data.academic,
          university: data.academic.institutionType === "university" ? data.academic.institutionName : "",
          college: "", 
          course: data.academic.gradeOrCourse,
        },
        myReferralCode: myCode,
        updatedAt: new Date().toISOString(),
      }, { merge: true });

      setUserProfile((prev: any) => ({ ...prev, myReferralCode: myCode }));
      toast.success("Profile updated successfully!");

    } catch (error) {
      console.error(error);
      toast.error("Failed to save profile.");
    } finally {
      setLoading(false);
    }
  };

  // --- FILE UPLOAD ---
  const handleFileUpload = async (file: File) => {
    if (!user) return;
    if (file.size > 5 * 1024 * 1024) return toast.error("Max file size is 5MB");
    if (!file.type.startsWith("image/")) return toast.error("Images only");

    setUploading(true);
    try {
      const storage = getStorage();
      const fileRef = ref(storage, `profilePhotos/${user.uid}/${Date.now()}_${file.name}`);
      await uploadBytes(fileRef, file);
      const url = await getDownloadURL(fileRef);
      setPhotoURL(url);
      toast.success("New photo uploaded!");
    } catch (error) {
      toast.error("Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (acceptedFiles) => acceptedFiles[0] && handleFileUpload(acceptedFiles[0]),
    accept: { "image/*": [".jpeg", ".jpg", ".png", ".gif"] },
    maxFiles: 1,
    disabled: uploading,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- REFERRAL LOGIC ---
  const handleRedeem = async () => {
    if (!referralCode.trim() || !user) return;
    setRedeeming(true);
    setRedeemStatus(null);

    try {
      const res = await fetch('/api/user/redeem-referral', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.uid, referralCode: referralCode.trim() })
      });

      const contentType = res.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        throw new Error("Server communication error.");
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Redemption failed');

      setRedeemStatus({ success: true, msg: "Code redeemed! +5 Credits." });
      setReferralCode('');
      setUserProfile((prev: any) => ({ 
        ...prev, 
        redeemedReferral: true, 
        credits: (prev?.credits || 0) + 5 
      }));
      toast.success("5 Credits Added!");

    } catch (error: any) {
      setRedeemStatus({ success: false, msg: error.message });
      toast.error(error.message);
    } finally {
      setRedeeming(false);
    }
  };

  const copyToClipboard = () => {
    const code = userProfile?.myReferralCode || user?.uid;
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
    toast.success("Code copied!");
  };

  if (!isMounted || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA]">
        <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
      </div>
    );
  }

  return (
    <>
      {/* Background Ambience */}
      <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
        <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-blue-200/30 blur-[120px]" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-indigo-200/30 blur-[120px]" />
      </div>

      <main className="min-h-screen p-4 md:p-6 lg:p-8 flex flex-col gap-6 pb-24">
        
        {/* Top Navigation / Back Button */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 max-w-6xl mx-auto w-full">
           <button 
            onClick={() => router.push("/dashboard")} 
            className="self-start group flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200 shadow-sm transition-all text-slate-600 hover:text-indigo-600"
           >
             <ArrowLeft className="h-4 w-4" />
             <span className="font-bold text-sm">Dashboard</span>
           </button>

           {/* Mobile Tabs */}
           <div className="lg:hidden flex bg-white/60 backdrop-blur-md border border-white/50 rounded-2xl p-1.5 shadow-sm">
             {(["profile", "referral", "redeem"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`
                    flex-1 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wide transition-all
                    ${activeTab === tab ? "bg-indigo-600 text-white shadow-md" : "text-slate-500 hover:bg-white/50"}
                  `}
                >
                  {tab === "referral" ? "Refer" : tab}
                </button>
             ))}
           </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 max-w-6xl mx-auto w-full items-start">
          
          {/* --- LEFT COLUMN: PROFILE (Visible if Profile Tab or Desktop) --- */}
          <div className={`lg:col-span-2 ${activeTab === "profile" ? "block" : "hidden lg:block"}`}>
            <GlassCard variant="light">
              {/* Header Gradient */}
              <div className="h-32 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-slate-100 relative overflow-hidden">
                 <div className="absolute inset-0 bg-[url('/grid-pattern.svg')] opacity-[0.05]" />
              </div>

              <div className="px-6 pb-10 sm:px-10">
                {/* Avatar Section - CENTERED */}
                <div className="relative -mt-16 mb-8 flex flex-col items-center text-center gap-4">
                  <div className="relative group shrink-0">
                    {/* ROUNDED PROFILE IMAGE */}
                    <div className="h-32 w-32 rounded-full border-[6px] border-white bg-white shadow-2xl overflow-hidden relative z-10">
                      {photoURL ? (
                        <Image src={photoURL} alt="Profile" fill className="object-cover" />
                      ) : (
                        <div className="w-full h-full bg-slate-100 flex items-center justify-center">
                          <UserCircle className="text-slate-300 w-16 h-16" />
                        </div>
                      )}
                      
                      {/* Hover Overlay */}
                      <div 
                         onClick={() => fileInputRef.current?.click()}
                         className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer backdrop-blur-[2px]"
                      >
                        <Camera className="text-white w-8 h-8 drop-shadow-md" />
                      </div>
                    </div>

                    {/* Quick Action Button */}
                    <div className="absolute bottom-1 right-1 z-20 bg-indigo-600 text-white p-2.5 rounded-full shadow-lg border-4 border-white cursor-pointer hover:bg-indigo-700 transition-transform hover:scale-110" onClick={() => fileInputRef.current?.click()}>
                       {uploading ? <Loader2 className="w-4 h-4 animate-spin"/> : <Camera className="w-4 h-4" />}
                    </div>
                    <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])} />
                  </div>

                  <div className="w-full">
                    <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{user?.displayName || "Student"}</h1>
                    <div className="flex justify-center mt-2">
                      <span className="px-3 py-1 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-700 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5" /> Verified Account
                      </span>
                    </div>
                  </div>
                </div>

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
                  
                  {/* Personal Details */}
                  <div className="space-y-6">
                    <div className="flex items-center gap-3 pb-2 border-b border-slate-100">
                       <div className="p-2 bg-blue-50 text-blue-600 rounded-lg"><Sparkles className="w-4 h-4" /></div>
                       <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Personal Info</h2>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <GlassInput 
                        label="Full Name"
                        {...register("displayName")}
                        error={errors.displayName?.message}
                        required
                      />
                      <GlassInput 
                        label="Email Address"
                        {...register("email")}
                        disabled={true} 
                        className="bg-slate-100/80 text-slate-500 cursor-not-allowed"
                        icon={<Mail className="w-3.5 h-3.5" />}
                      />
                      <div className="md:col-span-2">
                        <GlassInput 
                          label="Phone Number"
                          {...register("phoneNumber")}
                          error={errors.phoneNumber?.message}
                          required
                          icon={<Phone className="w-3.5 h-3.5" />}
                        />
                         <p className="text-[10px] font-medium text-slate-400 mt-2 ml-2 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" /> WhatsApp preferred for updates
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Academic Details */}
                  <div className="space-y-6">
                    <div className="flex items-center gap-3 pb-2 border-b border-slate-100">
                       <div className="p-2 bg-pink-50 text-pink-600 rounded-lg"><School className="w-4 h-4" /></div>
                       <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Education</h2>
                    </div>

                    <div className="space-y-2">
                      <InstitutionTypeSelector register={register} currentValue={institutionType} />
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <GlassInput 
                          label={institutionType === "school" ? "School Name" : "University Name"}
                          {...register("academic.institutionName")}
                          error={errors.academic?.institutionName?.message}
                          required
                          icon={<Building className="w-3.5 h-3.5" />}
                        />
                        <GlassInput 
                          label={institutionType === "school" ? "Grade/Class" : "Course/Major"}
                          {...register("academic.gradeOrCourse")}
                          error={errors.academic?.gradeOrCourse?.message}
                          required
                          icon={<BookOpen className="w-3.5 h-3.5" />}
                        />
                        <div className="md:col-span-2">
                            <GlassInput 
                              label="State / Region"
                              {...register("academic.state")}
                              error={errors.academic?.state?.message}
                              required
                              icon={<MapPin className="w-3.5 h-3.5" />}
                            />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Save Button */}
                  <div className="sticky bottom-0 z-20 pt-4 pb-2 bg-gradient-to-t from-white via-white to-transparent">
                    <button 
                      type="submit" 
                      disabled={loading}
                      className="w-full py-4 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-xl shadow-indigo-500/30 hover:shadow-indigo-500/40 transform hover:-translate-y-0.5 transition-all flex items-center justify-center gap-2.5 text-base font-bold tracking-wide disabled:opacity-70 disabled:cursor-not-allowed"
                    >
                      {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                      Save Changes
                    </button>
                  </div>
                </form>
              </div>
            </GlassCard>
          </div>

          {/* --- RIGHT COLUMN --- */}
          <div className="lg:col-span-1 space-y-6 lg:sticky lg:top-8">

            {/* 1. REFERRAL CARD (Visible if Referral Tab or Desktop) */}
            <div className={`${activeTab === "referral" ? "block" : "hidden lg:block"}`}>
                <GlassCard variant="dark">
                    <div className="absolute top-0 right-0 w-48 h-48 bg-indigo-600 rounded-full blur-[60px] pointer-events-none" />
                    <div className="absolute bottom-0 left-0 w-48 h-48 bg-blue-800 rounded-full blur-[60px] pointer-events-none" />

                    <div className="p-6 md:p-8 relative z-10">
                        <div className="flex items-center gap-4 mb-6">
                            <div className="p-3 bg-gradient-to-br from-amber-400 to-orange-500 rounded-2xl shadow-lg shadow-orange-500/20 text-white">
                                <Gift className="w-6 h-6" />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold">Refer & Earn</h2>
                                <p className="text-xs text-slate-400 font-medium">Invite friends, get credits</p>
                            </div>
                        </div>

                        <div className="mb-8 p-5 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-between backdrop-blur-md">
                            <div>
                                <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Current Balance</p>
                                <div className="text-3xl font-black text-amber-400 mt-1 flex items-baseline gap-1">
                                    {userProfile?.credits || 0} <span className="text-sm font-normal text-slate-400">credits</span>
                                </div>
                            </div>
                            <div className="p-2 bg-amber-500/10 rounded-full border border-amber-500/20">
                                <Trophy className="w-6 h-6 text-amber-400" />
                            </div>
                        </div>

                        <div className="space-y-4">
                             <div className="flex items-center justify-between">
                                 <label className="text-xs font-bold text-indigo-300 uppercase tracking-wide">Your Code</label>
                                 <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-white/5 text-[10px] text-slate-300 border border-white/5">
                                    <Share2 className="w-3 h-3" /> Share
                                 </div>
                             </div>
                             
                             <div className="flex gap-2 group">
                                <div className="flex-1 bg-black/30 border border-white/10 rounded-xl px-4 py-3.5 font-mono text-lg font-bold text-center tracking-widest text-amber-400 select-all group-hover:border-indigo-500/50 transition-colors">
                                    {userProfile?.myReferralCode || "LOADING"}
                                </div>
                                <button 
                                    onClick={copyToClipboard}
                                    className="px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl transition-all shadow-lg shadow-indigo-900/40 flex items-center justify-center border border-indigo-500 active:scale-95"
                                >
                                    {copySuccess ? <CheckCircle2 className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                                </button>
                             </div>
                             <p className="text-[11px] text-slate-400 leading-relaxed text-center px-2">
                                You get <span className="text-amber-400 font-bold">+5 Credits</span> when a friend uses your code.
                             </p>
                        </div>
                    </div>
                </GlassCard>
            </div>

            {/* 2. REDEEM CARD (Visible if Redeem Tab or Desktop) */}
            <div className={`${activeTab === "redeem" ? "block" : "hidden lg:block"}`}>
                <GlassCard variant="light">
                    <div className="p-6 md:p-8">
                         <div className="flex items-center gap-3 mb-6">
                            <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
                                <Ticket className="w-5 h-5" />
                            </div>
                            <h2 className="text-lg font-bold text-slate-800">Redeem Code</h2>
                         </div>

                        {userProfile?.redeemedReferral ? (
                            <div className="py-6 px-4 bg-emerald-50 border border-emerald-100 rounded-2xl flex flex-col items-center text-center gap-3">
                                <div className="p-2 bg-emerald-100 rounded-full">
                                    <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-emerald-800">Bonus Claimed!</p>
                                    <p className="text-xs text-emerald-600 mt-0.5">You&apos;ve received your welcome gift.</p>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col gap-3">
                                <input
                                    type="text"
                                    value={referralCode}
                                    onChange={(e) => setReferralCode(e.target.value)}
                                    placeholder="Enter friend's code..."
                                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 text-slate-800 rounded-xl focus:bg-white focus:border-indigo-500 outline-none text-sm font-semibold transition-all"
                                />
                                <button 
                                    onClick={handleRedeem}
                                    disabled={redeeming || !referralCode}
                                    className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl shadow-lg shadow-slate-900/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {redeeming ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Claim Bonus <ArrowRight className="w-4 h-4" /></>}
                                </button>
                                {redeemStatus && (
                                    <p className={`text-xs font-bold text-center mt-1 ${redeemStatus.success ? 'text-emerald-500' : 'text-red-500'}`}>
                                        {redeemStatus.msg}
                                    </p>
                                )}
                            </div>
                        )}
                    </div>
                </GlassCard>
            </div>

          </div>
        </div>
      </main>
    </>
  );
}