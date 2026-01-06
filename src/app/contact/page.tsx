'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { db } from '@/lib/firebaseConfig';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Mail,
  Linkedin,
  Instagram,
  Twitter,
  Phone,
  MapPin,
  Send,
  Loader2,
  CheckCircle2,
  MessageSquare,
  Lock
} from 'lucide-react';

// --- Design Component: Glass Card ---
const GlassCard = ({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string, delay?: number }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay: delay, ease: "easeOut" }}
    className={`
      relative overflow-hidden
      bg-white/70 backdrop-blur-xl 
      border border-white/40 shadow-[0_8px_30px_rgb(0,0,0,0.04)]
      rounded-3xl p-8
      ${className}
    `}
  >
    {children}
  </motion.div>
);

export default function ContactPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [loading, setLoading] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [user, setUser] = useState<any>(null);

  // --- Auth Check ---
  useEffect(() => {
    const auth = getAuth();
    return onAuthStateChanged(auth, (u) => {
      if (u) {
        setUser(u);
        setForm((s) => ({
          ...s,
          name: u.displayName || '',
          email: u.email || '',
        }));
      }
      setAuthLoading(false);
    });
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast.error('Login required to send a message.');
      return;
    }
    if (!form.name || !form.email || !form.message) {
      toast.error('Please fill all required fields.');
      return;
    }

    setLoading(true);
    try {
      await addDoc(collection(db, 'contacts'), {
        ...form,
        userId: user.uid,
        createdAt: serverTimestamp(),
      });
      toast.success('Message sent successfully!');
      setSubmitted(true);
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (error) {
      console.error('Failed to send message:', error);
      toast.error('Failed to send message. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // --- Auth Loading State ---
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA]">
         <div className="flex flex-col items-center gap-4">
            <Loader2 className="h-8 w-8 text-indigo-600 animate-spin" />
            <p className="text-slate-500 text-sm font-medium">Verifying identity...</p>
         </div>
      </div>
    );
  }

  // --- Login Required State ---
  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F5F7FA] p-6 relative overflow-hidden">
        {/* Ambient Background */}
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-blue-300/20 blur-[120px]" />
        
        <GlassCard className="max-w-md w-full text-center border-indigo-50">
          <div className="bg-indigo-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
            <Lock className="text-indigo-600 h-8 w-8" />
          </div>
          <h2 className="text-2xl font-bold text-slate-800 mb-3">Access Restricted</h2>
          <p className="text-slate-500 mb-8">
            Please log in to your account to access our support team and send messages.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={() => router.push('/login')}
              className="px-8 py-3 bg-slate-900 text-white rounded-xl font-semibold hover:bg-slate-800 transition-all shadow-lg shadow-slate-900/20"
            >
              Login
            </button>
            <button
              onClick={() => router.push('/signup')}
              className="px-8 py-3 bg-white border border-slate-200 text-slate-700 rounded-xl font-semibold hover:bg-slate-50 transition-all"
            >
              Create Account
            </button>
          </div>
        </GlassCard>
      </div>
    );
  }

  // --- Main Render ---
  return (
    <>
      {/* --- Ambient Background --- */}
      <div className="fixed inset-0 -z-10 bg-[#F5F7FA]">
        <div className="absolute top-[5%] right-[10%] w-[40%] h-[40%] rounded-full bg-indigo-300/20 blur-[120px]" />
        <div className="absolute bottom-[5%] left-[10%] w-[40%] h-[40%] rounded-full bg-blue-300/20 blur-[120px]" />
      </div>

      <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 flex items-center justify-center font-sans text-slate-800">
        <div className="max-w-6xl w-full mx-auto">
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-stretch">
            
            {/* --- Left Column: Contact Info (Dark Glass) --- */}
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
              className="relative overflow-hidden bg-slate-900/95 backdrop-blur-xl border border-white/10 rounded-3xl p-8 lg:p-10 shadow-2xl flex flex-col justify-between text-white"
            >
              {/* Decorative blobs inside dark card */}
              <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/30 rounded-full blur-[80px] -mr-16 -mt-16 pointer-events-none"></div>
              
              <div className="relative z-10">
                <button
                  onClick={() => router.back()}
                  className="flex items-center text-slate-400 hover:text-white transition-colors mb-8 text-sm font-medium group"
                >
                  <ArrowLeft className="mr-2 h-4 w-4 group-hover:-translate-x-1 transition-transform" /> Back
                </button>

                <h2 className="text-3xl lg:text-4xl font-bold mb-4 leading-tight">
                  Let's start a <br />
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-blue-400">
                    Conversation
                  </span>
                </h2>
                <p className="text-slate-400 mb-10 text-lg leading-relaxed max-w-sm">
                  Have questions or feedback? We're here to listen. Reach out and we'll respond within 24 hours.
                </p>

                <div className="space-y-8">
                  {/* Address */}
                  <div className="flex items-start gap-5">
                    <div className="p-3 bg-white/10 rounded-xl backdrop-blur-md border border-white/10">
                       <MapPin className="h-6 w-6 text-indigo-300" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg mb-1">Our HQ</h3>
                      <p className="text-slate-400 text-sm leading-relaxed">
                        123 Education Street<br />
                        Learning City, State 12345
                      </p>
                    </div>
                  </div>

                  {/* Email */}
                  <div className="flex items-start gap-5">
                    <div className="p-3 bg-white/10 rounded-xl backdrop-blur-md border border-white/10">
                       <Mail className="h-6 w-6 text-indigo-300" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg mb-1">Email Us</h3>
                      <p className="text-slate-400 text-sm flex flex-col gap-1">
                        <a href="mailto:contact@academiaplus.com" className="hover:text-white transition-colors">contact@academiaplus.com</a>
                        <a href="mailto:support@academiaplus.com" className="hover:text-white transition-colors">support@academiaplus.com</a>
                      </p>
                    </div>
                  </div>

                  {/* Phone */}
                  <div className="flex items-start gap-5">
                    <div className="p-3 bg-white/10 rounded-xl backdrop-blur-md border border-white/10">
                       <Phone className="h-6 w-6 text-indigo-300" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-lg mb-1">Call Us</h3>
                      <p className="text-slate-400 text-sm">
                        <a href="tel:+15551234567" className="hover:text-white transition-colors">+1 (555) 123-4567</a>
                        <br /><span className="text-xs text-slate-500 mt-1 block">Mon-Fri, 9am-5pm EST</span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Social Links */}
              <div className="relative z-10 mt-12 pt-8 border-t border-white/10">
                <div className="flex gap-4">
                  {[
                    { icon: <Linkedin className="h-5 w-5" />, label: 'LinkedIn' },
                    { icon: <Instagram className="h-5 w-5" />, label: 'Instagram' },
                    { icon: <Twitter className="h-5 w-5" />, label: 'Twitter' },
                  ].map((item, i) => (
                    <a
                      key={i}
                      href="#"
                      className="p-3 bg-white/5 hover:bg-white/20 rounded-full text-slate-300 hover:text-white transition-all duration-300 border border-white/5"
                      aria-label={item.label}
                    >
                      {item.icon}
                    </a>
                  ))}
                </div>
              </div>
            </motion.div>

            {/* --- Right Column: Form (Light Glass) --- */}
            <GlassCard delay={0.2} className="flex flex-col justify-center">
              {submitted ? (
                <div className="text-center py-12">
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', duration: 0.5 }}
                    className="inline-flex mb-6 p-4 bg-emerald-50 rounded-full border border-emerald-100"
                  >
                     <CheckCircle2 className="h-12 w-12 text-emerald-500" />
                  </motion.div>
                  <h2 className="text-2xl font-bold text-slate-800 mb-3">Message Sent!</h2>
                  <p className="text-slate-500 mb-8 max-w-sm mx-auto">
                    Thanks for reaching out. We've received your inquiry and will get back to you shortly.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <button
                      onClick={() => setSubmitted(false)}
                      className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 transition shadow-lg shadow-indigo-200"
                    >
                      Send Another
                    </button>
                    <button
                      onClick={() => router.push('/')}
                      className="px-6 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl font-medium hover:bg-slate-50 transition"
                    >
                      Go Home
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="mb-8">
                    <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center mb-4 text-indigo-600">
                        <MessageSquare className="h-6 w-6" />
                    </div>
                    <h2 className="text-2xl font-bold text-slate-900">Send a message</h2>
                    <p className="text-slate-500 mt-1">Fill out the form below to start a conversation.</p>
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div className="space-y-1.5">
                            <label className="text-sm font-semibold text-slate-700 ml-1" htmlFor="name">
                                Full Name <span className="text-indigo-500">*</span>
                            </label>
                            <input
                                type="text"
                                name="name"
                                value={form.name}
                                onChange={handleChange}
                                required
                                className="w-full px-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 outline-none transition-all text-sm font-medium text-slate-800 placeholder:text-slate-400"
                                placeholder="John Doe"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-sm font-semibold text-slate-700 ml-1" htmlFor="email">
                                Email Address <span className="text-indigo-500">*</span>
                            </label>
                            <input
                                type="email"
                                name="email"
                                value={form.email}
                                onChange={handleChange}
                                required
                                className="w-full px-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 outline-none transition-all text-sm font-medium text-slate-800 placeholder:text-slate-400"
                                placeholder="john@example.com"
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-sm font-semibold text-slate-700 ml-1" htmlFor="subject">
                            Subject
                        </label>
                        <input
                            type="text"
                            name="subject"
                            value={form.subject}
                            onChange={handleChange}
                            className="w-full px-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 outline-none transition-all text-sm font-medium text-slate-800 placeholder:text-slate-400"
                            placeholder="How can we help?"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <label className="text-sm font-semibold text-slate-700 ml-1" htmlFor="message">
                            Message <span className="text-indigo-500">*</span>
                        </label>
                        <textarea
                            name="message"
                            rows={4}
                            value={form.message}
                            onChange={handleChange}
                            required
                            className="w-full px-4 py-3 bg-slate-50/50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-100 focus:border-indigo-500 outline-none transition-all resize-y text-sm font-medium text-slate-800 placeholder:text-slate-400"
                            placeholder="Tell us a bit more about your inquiry..."
                        />
                    </div>

                    <div className="pt-2">
                        <motion.button
                            type="submit"
                            whileHover={{ scale: 1.01 }}
                            whileTap={{ scale: 0.99 }}
                            disabled={loading}
                            className={`
                                w-full py-3.5 rounded-xl font-bold text-white text-sm shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2
                                ${loading 
                                    ? 'bg-indigo-400 cursor-not-allowed' 
                                    : 'bg-indigo-600 hover:bg-indigo-700 hover:shadow-xl'}
                            `}
                        >
                            {loading ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Sending...
                            </>
                            ) : (
                            <>
                                <Send className="h-4 w-4" />
                                Send Message
                            </>
                            )}
                        </motion.button>
                    </div>
                  </form>
                </>
              )}
            </GlassCard>
            
          </div>
        </div>
      </div>
    </>
  );
}