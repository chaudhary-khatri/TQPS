"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { auth, db } from "@/lib/firebaseConfig";
import { onAuthStateChanged, updateProfile, User as FirebaseUser } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { toast } from "react-hot-toast";
import {
  ArrowLeft, UserCircle, Camera, X, Loader2, MapPin, School, 
  BookOpen, Sparkles, ShieldCheck, Mail, Save, UploadCloud, 
  Phone, AlertCircle, CheckCircle2, Gift, Copy, ArrowRight
} from "lucide-react";
import { useDropzone } from "react-dropzone";
import { motion } from "framer-motion";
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
    university: z.string().min(2, "University name is required"),
    college: z.string().min(2, "College name is required"),
    course: z.string().min(2, "Course name is required"),
    state: z.string().min(2, "State is required"),
  }),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

// --- HELPER TO GENERATE REFERRAL CODE ---
const generateReferralCode = (name: string) => {
  // Take first 4 letters of name (or fewer), uppercase, remove spaces/symbols
  const cleanName = name.replace(/[^a-zA-Z]/g, '').toUpperCase().substring(0, 4);
  // Add random 4 digit number
  const randomNum = Math.floor(1000 + Math.random() * 9000); 
  return `${cleanName}${randomNum}`;
};

// --- UI COMPONENTS ---

const GlassCard = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, ease: "easeOut" }}
    className={`relative overflow-hidden bg-white/70 backdrop-blur-xl border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-3xl ${className}`}
  >
    {children}
  </motion.div>
);

interface GlassInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  icon?: React.ReactNode;
}

const GlassInput = React.forwardRef<HTMLInputElement, GlassInputProps>(
  ({ label, error, icon, className, ...props }, ref) => (
    <div className="space-y-1.5 w-full">
      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
        <span className="flex items-center gap-1.5">{icon} {label} {props.required && <span className="text-red-500">*</span>}</span>
      </label>
      <div className="relative">
        <input
          ref={ref}
          {...props}
          className={`
            w-full px-4 py-3 rounded-xl bg-white/50 border 
            transition-all outline-none text-slate-700 text-sm font-medium placeholder:text-slate-400 placeholder:font-normal
            disabled:opacity-60 disabled:cursor-not-allowed
            ${error 
              ? "border-red-300 focus:border-red-500 focus:ring-4 focus:ring-red-500/10" 
              : "border-slate-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
            }
            ${className}
          `}
        />
        {error && (
          <div className="absolute right-3 top-3 text-red-500 animate-pulse">
            <AlertCircle className="w-4 h-4" />
          </div>
        )}
      </div>
      {error && <p className="text-xs text-red-500 font-medium ml-1">{error}</p>}
    </div>
  )
);
GlassInput.displayName = "GlassInput";

export default function ManageProfile() {
  const router = useRouter();
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [photoURL, setPhotoURL] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  
  // Extra state for Referrals
  const [userProfile, setUserProfile] = useState<any>(null); // Stores credits/referral data
  const [referralCode, setReferralCode] = useState('');
  const [redeemStatus, setRedeemStatus] = useState<{success?: boolean; msg?: string} | null>(null);
  const [redeeming, setRedeeming] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);

  // React Hook Form Setup
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    mode: "onChange",
  });

  // --- AUTH & DATA FETCHING ---
  useEffect(() => {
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
          setUserProfile(data); // Store full profile data
          
          reset({
            displayName: data.displayName || currentUser.displayName || "",
            email: data.email || currentUser.email || "",
            phoneNumber: data.phoneNumber || "",
            academic: {
              university: data.academic?.university || "",
              college: data.academic?.college || "",
              course: data.academic?.course || "",
              state: data.academic?.state || "",
            }
          });
          setPhotoURL(data.photoURL || currentUser.photoURL || "");
        } else {
          reset({
            displayName: currentUser.displayName || "",
            email: currentUser.email || "",
            phoneNumber: "",
            academic: { university: "", college: "", course: "", state: "" }
          });
        }
      } catch (err) {
        toast.error("Failed to load profile data.");
      } finally {
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, [router, reset]);

  // --- HANDLERS ---

  const onSubmit: SubmitHandler<ProfileFormValues> = async (data) => {
    if (!user) return;
    setLoading(true);

    try {
      await updateProfile(user, {
        displayName: data.displayName,
        photoURL: photoURL || null,
      });

      const userDocRef = doc(db, "users", user.uid);
      
      // 🌟 CHECK FOR EXISTING SHORT CODE
      let myCode = userProfile?.myReferralCode;
      
      if (!myCode) {
         // Generate new one if it doesn't exist
         myCode = generateReferralCode(data.displayName);
      }

      await setDoc(userDocRef, {
        displayName: data.displayName,
        photoURL: photoURL,
        phoneNumber: data.phoneNumber,
        email: data.email,
        academic: data.academic,
        myReferralCode: myCode, // Save the short code
        updatedAt: new Date().toISOString(),
      }, { merge: true });

      // Update local state so UI shows the new code immediately
      setUserProfile((prev: any) => ({ ...prev, myReferralCode: myCode }));

      toast.success("Profile saved successfully!");
      setIsEditing(false);
      reset(data); 

    } catch (error) {
      console.error(error);
      toast.error("Failed to save profile.");
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (file: File) => {
    if (!user) return;
    if (file.size > 5 * 1024 * 1024) return toast.error("File size must be less than 5MB");
    if (!file.type.startsWith("image/")) return toast.error("Only image files are allowed");

    setUploading(true);
    try {
      const storage = getStorage();
      const fileRef = ref(storage, `profilePhotos/${user.uid}/${Date.now()}_${file.name}`);
      await uploadBytes(fileRef, file);
      const url = await getDownloadURL(fileRef);
      setPhotoURL(url);
      toast.success("Photo uploaded");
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
    disabled: uploading || !isEditing,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- REFERRAL HANDLERS ---
  const handleRedeem = async () => {
    if (!referralCode.trim() || !user) return;
    setRedeeming(true);
    setRedeemStatus(null);

    try {
      const res = await fetch('/api/user/redeem-referral', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.uid,
          referralCode: referralCode.trim()
        })
      });

      // Handle HTML error responses (Safety check)
      const contentType = res.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        throw new Error("Server Error: The API is unreachable. Check server logs.");
      }

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Redemption failed');
      }

      setRedeemStatus({ success: true, msg: "Success! +5 Credits added." });
      setReferralCode('');
      // Update local state immediately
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
    // Prefer short code, fallback to UID
    const codeToCopy = userProfile?.myReferralCode || user?.uid;
    if (!codeToCopy) return;

    navigator.clipboard.writeText(codeToCopy);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
    toast.success("Referral Code Copied!");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA]">
        <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
      </div>
    );
  }

  return (
    <>
      <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-blue-300/20 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-purple-300/20 blur-[120px]" />
      </div>

      <main className="min-h-screen p-4 sm:p-6 lg:p-10 flex flex-col items-center gap-8">
        <div className="w-full max-w-3xl">
          
          <div className="flex items-center justify-between mb-6">
            <button 
                type="button"
                onClick={() => router.push("/dashboard")} 
                className="group flex items-center gap-2 text-slate-500 hover:text-slate-900 transition-colors"
            >
              <div className="p-2 rounded-full bg-white border border-slate-200 shadow-sm group-hover:shadow-md transition-all">
                <ArrowLeft className="h-4 w-4" />
              </div>
              <span className="font-medium text-sm">Back to Dashboard</span>
            </button>
          </div>

          <GlassCard>
            {/* Banner */}
            <div className="h-32 bg-gradient-to-r from-blue-100 to-indigo-100 border-b border-white/50 relative overflow-hidden">
              <div className="absolute inset-0 bg-grid-slate-200/50 [mask-image:linear-gradient(0deg,white,transparent)]" />
            </div>

            <div className="px-6 pb-8 sm:px-8">
              {/* Header */}
              <div className="flex flex-col sm:flex-row justify-between items-end -mt-12 mb-8 relative">
                <div className="flex items-end gap-6">
                  {/* Avatar */}
                  <div className="relative group">
                    <div className="h-24 w-24 sm:h-28 sm:w-28 rounded-full border-[4px] border-white bg-white shadow-xl overflow-hidden relative">
                      {photoURL ? (
                        <Image src={photoURL} alt="Profile" fill className="object-cover transition-transform group-hover:scale-105 duration-500" />
                      ) : (
                        <div className="w-full h-full bg-slate-100 flex items-center justify-center">
                          <UserCircle className="text-slate-300 w-12 h-12" />
                        </div>
                      )}
                      
                      {/* Photo Edit Overlay */}
                      {isEditing && (
                        <button 
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={uploading}
                          className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer z-10"
                        >
                          <Camera className="text-white w-8 h-8" />
                        </button>
                      )}
                    </div>
                    <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])} />
                  </div>

                  <div className="mb-2 hidden sm:block">
                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{user?.displayName || "Student"}</h1>
                    <p className="text-sm text-slate-500 flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-emerald-500" /> Verified Student
                    </p>
                  </div>
                </div>

                {/* Edit Controls */}
                <div className="mt-4 sm:mt-0 flex gap-2">
                  {isEditing ? (
                    <>
                      <button 
                        type="button" 
                        onClick={() => { reset(); setIsEditing(false); }}
                        className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-500 hover:text-red-500 hover:bg-red-50 transition-colors shadow-sm"
                        title="Cancel Changes"
                      >
                        <X className="w-5 h-5" />
                      </button>
                      <button 
                        form="profile-form" 
                        type="submit" 
                        disabled={loading}
                        className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-500/20 transition-all flex items-center gap-2 text-sm font-bold disabled:opacity-70"
                      >
                        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        Save Profile
                      </button>
                    </>
                  ) : (
                    <button 
                      onClick={() => setIsEditing(true)}
                      className="px-5 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50 text-slate-700 font-bold text-sm transition-all shadow-sm flex items-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4 text-indigo-600" /> Edit Profile
                    </button>
                  )}
                </div>
              </div>

              {/* Form */}
              <form id="profile-form" onSubmit={handleSubmit(onSubmit)} className="space-y-8">
                
                {/* --- Personal Info --- */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                    <Sparkles className="w-4 h-4 text-indigo-500" />
                    <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wide">Personal Details</h2>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <GlassInput 
                      label="Full Name"
                      {...register("displayName")}
                      error={errors.displayName?.message}
                      disabled={!isEditing}
                      required
                    />
                    
                    <GlassInput 
                      label="Email Address"
                      {...register("email")}
                      error={errors.email?.message}
                      disabled={true} 
                      className="bg-slate-100/60 text-slate-500 cursor-not-allowed"
                      icon={<Mail className="w-3 h-3" />}
                    />

                    <div className="md:col-span-2">
                        <GlassInput 
                          label="Phone Number (WhatsApp Preferred)"
                          {...register("phoneNumber")}
                          error={errors.phoneNumber?.message}
                          disabled={!isEditing}
                          placeholder="e.g. 9876543210"
                          required
                          icon={<Phone className="w-3 h-3" />}
                        />
                        <p className="text-[10px] text-slate-400 mt-1.5 ml-1">
                          We use this only for important academic updates. No spam.
                        </p>
                    </div>
                  </div>
                </div>

                {/* --- Academic Info --- */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-slate-100 mt-2">
                    <School className="w-4 h-4 text-indigo-500" />
                    <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wide">Academic Profile</h2>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <GlassInput 
                      label="University"
                      {...register("academic.university")}
                      error={errors.academic?.university?.message}
                      disabled={!isEditing}
                      placeholder="e.g. AKTU"
                      required
                    />
                    <GlassInput 
                      label="College / Institute"
                      {...register("academic.college")}
                      error={errors.academic?.college?.message}
                      disabled={!isEditing}
                      placeholder="e.g. KIET Group of Institutions"
                      required
                    />
                    <GlassInput 
                      label="Course / Degree"
                      {...register("academic.course")}
                      error={errors.academic?.course?.message}
                      disabled={!isEditing}
                      placeholder="e.g. B.Tech Computer Science"
                      required
                      icon={<BookOpen className="w-3 h-3" />}
                    />
                    <GlassInput 
                      label="State"
                      {...register("academic.state")}
                      error={errors.academic?.state?.message}
                      disabled={!isEditing}
                      placeholder="e.g. Uttar Pradesh"
                      required
                      icon={<MapPin className="w-3 h-3" />}
                    />
                  </div>
                </div>

                {/* --- Dropzone (Only visible when Editing) --- */}
                {isEditing && (
                  <div className="pt-6 border-t border-slate-100 animate-in fade-in slide-in-from-top-4 duration-500">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3 block">Update Profile Picture</label>
                    <div
                      {...getRootProps()}
                      className={`
                        border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-300
                        ${isDragActive 
                          ? "border-indigo-500 bg-indigo-50/50 scale-[1.01]" 
                          : "border-slate-200 hover:border-indigo-300 hover:bg-slate-50/50"
                        }
                      `}
                    >
                      <input {...getInputProps()} />
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className={`p-3 rounded-full ${isDragActive ? "bg-indigo-100 text-indigo-600" : "bg-slate-100 text-slate-400"}`}>
                          <UploadCloud className="w-6 h-6" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-700">Click to upload or drag and drop</p>
                          <p className="text-xs text-slate-400 mt-1">SVG, PNG, JPG or GIF (max. 5MB)</p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

              </form>
            </div>
          </GlassCard>

          {/* --- 🌟 REFERRAL HUB CARD --- */}
          <GlassCard className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white">
            <div className="relative z-10 p-6 md:p-8">
              {/* Background Glow */}
              <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>

              <div className="flex items-center gap-3 mb-6">
                  <div className="p-2 bg-amber-500/20 rounded-lg border border-amber-500/30">
                      <Gift className="w-5 h-5 text-amber-400" />
                  </div>
                  <div>
                      <h2 className="text-lg font-bold text-white">Refer & Earn</h2>
                      <p className="text-xs text-slate-300">Invite friends to get free test credits!</p>
                  </div>
                  <div className="ml-auto flex flex-col items-end">
                      <span className="text-2xl font-black text-amber-400">{userProfile?.credits || 0}</span>
                      <span className="text-[10px] uppercase font-bold text-slate-400">Your Credits</span>
                  </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  
                  {/* Share Code */}
                  <div className="space-y-3">
                      <label className="text-xs font-bold text-indigo-200 uppercase tracking-wide">Your Referral Code</label>
                      <div className="flex gap-2">
                          <div className="flex-1 bg-white/10 border border-white/10 rounded-xl px-4 py-3 font-mono text-xl font-bold tracking-widest text-center select-all text-amber-400">
                              {userProfile?.myReferralCode || user?.uid?.substring(0,6) || "SAVE PROFILE"}
                          </div>
                          <button 
                              onClick={copyToClipboard}
                              className="p-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl transition-colors flex items-center justify-center border border-indigo-500 shadow-lg shadow-indigo-900/50"
                              title="Copy Code"
                          >
                              {copySuccess ? <CheckCircle2 className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                          </button>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                          Share this code with a friend. When they redeem it, you BOTH get <strong className="text-amber-400">+5 Free Credits</strong> instantly.
                      </p>
                  </div>

                  {/* Redeem Code */}
                  <div className="space-y-3 pt-6 md:pt-0 md:border-l md:border-white/10 md:pl-8">
                      <label className="text-xs font-bold text-indigo-200 uppercase tracking-wide">Have a Friend's Code?</label>
                      
                      {userProfile?.redeemedReferral ? (
                          <div className="h-full flex flex-col items-center justify-center text-center p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                              <CheckCircle2 className="w-8 h-8 text-emerald-400 mb-2" />
                              <p className="text-sm font-bold text-emerald-200">Referral Bonus Claimed!</p>
                              <p className="text-[10px] text-emerald-200/60">You have already redeemed your welcome gift.</p>
                          </div>
                      ) : (
                          <div className="flex flex-col gap-3">
                              <input
                                  type="text"
                                  value={referralCode}
                                  onChange={(e) => setReferralCode(e.target.value)}
                                  placeholder="Paste code here..."
                                  className="w-full px-4 py-3 bg-white text-slate-900 rounded-xl focus:ring-2 focus:ring-amber-400 outline-none text-sm font-medium placeholder:text-slate-400"
                              />
                              <button 
                                  onClick={handleRedeem}
                                  disabled={redeeming || !referralCode}
                                  className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-amber-950 font-bold rounded-xl transition-all shadow-lg shadow-amber-900/20 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                  {redeeming ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Claim 5 Credits <ArrowRight className="w-4 h-4" /></>}
                              </button>
                              {redeemStatus && (
                                  <p className={`text-xs font-bold text-center ${redeemStatus.success ? 'text-emerald-400' : 'text-rose-400'}`}>
                                      {redeemStatus.msg}
                                  </p>
                              )}
                          </div>
                      )}
                  </div>
              </div>
            </div>
          </GlassCard>

        </div>
      </main>
    </>
  );
}