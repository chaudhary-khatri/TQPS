"use client";

import { useState, Suspense, useEffect, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { auth } from "@/lib/firebaseConfig";
import { sendPasswordResetEmail } from "firebase/auth";
import { FcGoogle } from "react-icons/fc";
import { 
  CheckCircle2, Eye, EyeOff, Loader2, Mail, Lock, 
  LogIn, UserPlus, AlertCircle, ShieldCheck, XCircle,
  CheckSquare, Square
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import Image from 'next/image';
import toast from "react-hot-toast";

// --- Design Components ---

const GlassCard = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <motion.div 
    initial={{ opacity: 0, scale: 0.95 }} 
    animate={{ opacity: 1, scale: 1 }} 
    transition={{ duration: 0.4, ease: "easeOut" }}
    className={`bg-white/70 backdrop-blur-xl border border-white/50 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-3xl p-8 sm:p-10 w-full max-w-md ${className}`}
  >
    {children}
  </motion.div>
);

// --- Helper Functions ---

const getFirebaseErrorMessage = (error: any) => {
  const code = error.code || "";
  // Check for the custom error thrown by AuthContext
  if (error.message?.includes("verify your email")) {
    return error.message;
  }
  switch (code) {
    case "auth/invalid-email": return "Please enter a valid email address.";
    case "auth/user-disabled": return "This account has been disabled.";
    case "auth/user-not-found": return "No account found with this email.";
    case "auth/wrong-password": return "Incorrect password. Please try again.";
    case "auth/email-already-in-use": return "An account with this email already exists.";
    case "auth/weak-password": return "Password should be at least 6 characters.";
    case "auth/too-many-requests": return "Too many attempts. Please try again later.";
    case "auth/network-request-failed": return "Network error. Please check your connection.";
    case "auth/popup-closed-by-user": return "Sign-in popup was closed.";
    default: return error.message || "An unexpected error occurred.";
  }
};

// --- Password Strength Component ---

const PasswordStrength = ({ password }: { password: string }) => {
  const criteria = [
    { label: "8+ chars", met: password.length >= 8 },
    { label: "Uppercase", met: /[A-Z]/.test(password) },
    { label: "Number", met: /[0-9]/.test(password) },
    { label: "Special", met: /[^A-Za-z0-9]/.test(password) },
  ];

  const strength = criteria.filter(c => c.met).length;
  const colors = ["bg-slate-200", "bg-red-400", "bg-orange-400", "bg-yellow-400", "bg-green-500"];

  return (
    <div className="mt-2 space-y-2">
      <div className="flex gap-1 h-1">
        {[1, 2, 3, 4].map((level) => (
          <div 
            key={level} 
            className={`flex-1 rounded-full transition-all duration-300 ${strength >= level ? colors[strength] : "bg-slate-200"}`} 
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {criteria.map((c) => (
          <span key={c.label} className={`text-[10px] px-2 py-0.5 rounded-md font-bold transition-colors ${c.met ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-400"}`}>
            {c.met && <CheckCircle2 className="inline w-3 h-3 mr-1" />} {c.label}
          </span>
        ))}
      </div>
    </div>
  );
};

const AuthForm = () => {
  // State
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  
  const [rememberMe, setRememberMe] = useState(true);
  
  // Status State
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [awaitingVerification, setAwaitingVerification] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const { user, login, signup, googleSignIn } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get("redirect") || "/dashboard";

  // Refs for focus management
  const emailRef = useRef<HTMLInputElement>(null);

  // Redirect if already logged in
  useEffect(() => {
    if (user) router.push(redirectUrl);
  }, [user, router, redirectUrl]);

  // Cooldown Timer
  useEffect(() => {
    if (cooldown > 0) {
      const timer = setTimeout(() => setCooldown(c => c - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [cooldown]);

  const handleModeSwitch = (mode: boolean) => {
    setIsLogin(mode);
    setErrorMsg(null);
    setPassword("");
    setConfirmPassword("");
    if (emailRef.current) emailRef.current.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cooldown > 0) return;
    setErrorMsg(null);

    // Client-side Validation
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) return setErrorMsg("Please fill in all fields.");
    
    if (!isLogin) {
      if (password !== confirmPassword) return setErrorMsg("Passwords do not match.");
      if (password.length < 8) return setErrorMsg("Password is too weak.");
    }

    setLoading(true);

    try {
      if (isLogin) {
        await login(cleanEmail, password, rememberMe);
        // Success handled by auth context redirect
      } else {
        const needsVerify = await signup(cleanEmail, password);
        if (needsVerify) {
          setAwaitingVerification(true);
          toast.success("Account created! Verify your email.");
        } else {
           toast.success("Welcome aboard!");
        }
      }
    } catch (err: any) {
      const msg = getFirebaseErrorMessage(err);
      setErrorMsg(msg);
      // If repeated bad attempts (e.g. wrong password), trigger cooldown
      if (msg.includes("too many attempts") || msg.includes("Incorrect password")) {
        setCooldown(10); 
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setLoading(true);
    try {
      await googleSignIn();
    } catch (err: any) {
      setErrorMsg(getFirebaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail) return toast.error("Enter your email address first.");
    
    try {
      setLoading(true);
      await sendPasswordResetEmail(auth, cleanEmail);
      toast.success("Reset link sent to your inbox!");
    } catch (err: any) {
      toast.error(getFirebaseErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // --- Render: Verification Sent ---
  if (awaitingVerification) {
    return (
      <GlassCard className="text-center">
        <div className="w-16 h-16 bg-green-50 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm">
          <Mail className="h-8 w-8" />
        </div>
        <h2 className="text-2xl font-bold text-slate-800 mb-2">Verify Your Email</h2>
        <p className="text-slate-600 mb-6 text-sm leading-relaxed">
          We sent a link to <strong className="text-slate-900">{email}</strong>.<br/>
          Click it to activate your account.
        </p>
        <button 
          onClick={() => setAwaitingVerification(false)}
          className="w-full py-3 bg-slate-100 text-slate-700 font-bold rounded-xl hover:bg-slate-200 transition-colors"
        >
          Back to Login
        </button>
      </GlassCard>
    );
  }

  return (
    <GlassCard>
      {/* Brand Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center gap-3 mb-2">
          <div className="h-10 w-10 relative bg-indigo-900 rounded-xl overflow-hidden shadow-md ring-2 ring-white/50">
             <Image src="/logo.png" alt="Logo" fill className="object-cover" />
          </div>
          <span className="text-xl font-extrabold text-slate-900 tracking-tight">TheQuestionPapers</span>
        </div>
        <p className="text-slate-500 text-sm font-medium">
          {isLogin ? "Welcome back to your dashboard" : "Create an account to get started"}
        </p>
      </div>

      {/* Tabs */}
      <div className="flex p-1 bg-slate-100/80 rounded-xl mb-6 relative">
        <motion.div 
          className="absolute top-1 bottom-1 w-[calc(50%-4px)] bg-white rounded-lg shadow-sm"
          initial={false}
          animate={{ x: isLogin ? 4 : "100%" }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
        />
        <button 
          onClick={() => handleModeSwitch(true)} 
          className={`flex-1 relative z-10 py-2 text-sm font-bold transition-colors ${isLogin ? "text-indigo-600" : "text-slate-500 hover:text-slate-700"}`}
        >
          Login
        </button>
        <button 
          onClick={() => handleModeSwitch(false)} 
          className={`flex-1 relative z-10 py-2 text-sm font-bold transition-colors ${!isLogin ? "text-indigo-600" : "text-slate-500 hover:text-slate-700"}`}
        >
          Sign Up
        </button>
      </div>

      {/* Error Banner */}
      <AnimatePresence>
        {errorMsg && (
          <motion.div 
            initial={{ opacity: 0, height: 0, marginBottom: 0 }} 
            animate={{ opacity: 1, height: "auto", marginBottom: 16 }} 
            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-start gap-3 overflow-hidden"
          >
            <AlertCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
            <p className="text-sm text-red-700 font-medium">{errorMsg}</p>
            <button onClick={() => setErrorMsg(null)} className="ml-auto text-red-400 hover:text-red-600"><XCircle className="h-4 w-4" /></button>
          </motion.div>
        )}
      </AnimatePresence>

      <form onSubmit={handleSubmit} className="space-y-5">
        
        <div className="space-y-1">
          <label className="text-xs font-bold text-slate-500 uppercase ml-1">Email</label>
          <div className="relative group">
            <Mail className="absolute left-4 top-3.5 h-5 w-5 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
            <input 
              ref={emailRef}
              type="email" 
              value={email} 
              onChange={(e) => setEmail(e.target.value)} 
              disabled={loading}
              className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none text-slate-900 font-medium transition-all placeholder:text-slate-400 disabled:opacity-50"
              placeholder="name@example.com"
              required
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-bold text-slate-500 uppercase ml-1">Password</label>
          <div className="relative group">
            <Lock className="absolute left-4 top-3.5 h-5 w-5 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
            <input 
              type={showPassword ? "text" : "password"} 
              value={password} 
              onChange={(e) => setPassword(e.target.value)} 
              disabled={loading}
              className="w-full pl-11 pr-11 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none text-slate-900 font-medium transition-all placeholder:text-slate-400 disabled:opacity-50"
              placeholder="••••••••"
              required
            />
            <button 
              type="button" 
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-0 top-0 h-full px-4 text-slate-400 hover:text-indigo-600 transition-colors focus:outline-none"
            >
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
          {!isLogin && <PasswordStrength password={password} />}
        </div>

        <AnimatePresence>
          {!isLogin && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }} 
              animate={{ height: "auto", opacity: 1 }} 
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden space-y-1"
            >
              <label className="text-xs font-bold text-slate-500 uppercase ml-1">Confirm Password</label>
              <div className="relative group">
                <ShieldCheck className="absolute left-4 top-3.5 h-5 w-5 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                <input 
                  type="password" 
                  value={confirmPassword} 
                  onChange={(e) => setConfirmPassword(e.target.value)} 
                  disabled={loading}
                  className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none text-slate-900 font-medium transition-all placeholder:text-slate-400 disabled:opacity-50"
                  placeholder="Repeat password"
                  required
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {isLogin && (
          <div className="flex items-center justify-between text-sm">
            <button 
               type="button"
               onClick={() => setRememberMe(!rememberMe)}
               className="flex items-center gap-2 cursor-pointer group select-none text-slate-600 hover:text-slate-800 transition-colors focus:outline-none"
            >
              {rememberMe ? (
                <CheckSquare className="h-5 w-5 text-indigo-600" />
              ) : (
                <Square className="h-5 w-5 text-slate-300 group-hover:text-slate-400" />
              )}
              <span>Remember me</span>
            </button>
            
            <button 
              type="button" 
              onClick={handleForgotPassword}
              className="font-bold text-indigo-600 hover:text-indigo-700 hover:underline focus:outline-none"
            >
              Forgot Password?
            </button>
          </div>
        )}

        <button 
          type="submit" 
          disabled={loading || cooldown > 0}
          className="w-full py-3.5 bg-indigo-600 text-white font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-indigo-200 hover:shadow-xl hover:shadow-indigo-300 hover:-translate-y-0.5 active:translate-y-0 transition-all disabled:opacity-70 disabled:cursor-not-allowed disabled:transform-none"
        >
          {loading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : cooldown > 0 ? (
            <span>Wait {cooldown}s</span>
          ) : (
            <>
              {isLogin ? <LogIn className="h-5 w-5" /> : <UserPlus className="h-5 w-5" />}
              {isLogin ? "Sign In" : "Create Account"}
            </>
          )}
        </button>
      </form>

      <div className="relative my-8">
        <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-200"></div></div>
        <div className="relative flex justify-center text-xs uppercase"><span className="bg-white/80 backdrop-blur px-4 text-slate-400 font-bold">Or continue with</span></div>
      </div>

      <button 
        onClick={handleGoogleAuth} 
        disabled={loading}
        className="w-full py-3 bg-white border border-slate-200 rounded-xl flex items-center justify-center gap-3 font-bold text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-all shadow-sm active:bg-slate-100 disabled:opacity-70"
      >
        <FcGoogle className="text-xl" />
        <span>Google Account</span>
      </button>

      <p className="mt-8 text-center text-xs text-slate-400 leading-relaxed px-4">
        By continuing, you agree to the <a href="/terms" className="font-bold text-indigo-500 hover:underline">Terms of Service</a> & <a href="/privacy" className="font-bold text-indigo-500 hover:underline">Privacy Policy</a>.
      </p>
    </GlassCard>
  );
};

export default function AuthPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#F5F7FA]">
      <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
        <div className="absolute top-[10%] left-[20%] w-[400px] h-[400px] rounded-full bg-blue-200/20 blur-[120px]" />
        <div className="absolute bottom-[20%] right-[10%] w-[500px] h-[500px] rounded-full bg-indigo-200/20 blur-[120px]" />
      </div>

      <Suspense fallback={<div className="flex justify-center"><Loader2 className="h-8 w-8 text-indigo-600 animate-spin" /></div>}>
        <AuthForm />
      </Suspense>
    </div>
  );
}