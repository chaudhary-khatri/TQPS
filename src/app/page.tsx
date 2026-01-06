"use client";

import React, { useState, useEffect, useRef } from "react";
import Head from "next/head";
import { onAuthStateChanged } from "firebase/auth";
import { 
  collection, 
  getCountFromServer, 
  doc, 
  setDoc, 
  increment 
} from "firebase/firestore";
import { auth, db } from "@/lib/firebaseConfig";

// 1. Import the unified page component
import LandingPage from "@/components/landing/page";

interface Stats {
  questionPapers: number;
  studyNotes: number;
}

export default function Home() {
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [stats, setStats] = useState<Stats>({
    questionPapers: 0,
    studyNotes: 0,
  });
  
  // Ref to prevent double counting in React Strict Mode or fast re-mounts
  const hasTracked = useRef(false);

  // Check auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setIsLoggedIn(!!user);
    });
    return () => unsubscribe();
  }, []);

  // Fetch counts from Firebase
  useEffect(() => {
    const fetchCounts = async () => {
      try {
        const qpColl = collection(db, "questionPapers");
        const notesColl = collection(db, "notes");

        const [qpSnapshot, notesSnapshot] = await Promise.all([
          getCountFromServer(qpColl),
          getCountFromServer(notesColl),
        ]);

        setStats({
          questionPapers: qpSnapshot.data().count,
          studyNotes: notesSnapshot.data().count,
        });
      } catch (error) {
        console.error("Error fetching document counts:", error);
      }
    };

    fetchCounts();
  }, []);

  // Track Page Views & Unique Visitors
  useEffect(() => {
    if (hasTracked.current) return; // Prevent double execution
    hasTracked.current = true;

    const trackMetrics = async () => {
      try {
        const statsRef = doc(db, "site_stats", "homepage");
        const isReturningVisitor = localStorage.getItem("is_unique_visitor");

        const updates: any = {
          totalViews: increment(1) // Always increment total views
        };

        if (!isReturningVisitor) {
          // It's a new unique user
          updates.uniqueVisitors = increment(1);
          localStorage.setItem("is_unique_visitor", "true");
        }

        // Atomically update both counters
        await setDoc(statsRef, updates, { merge: true });
        
      } catch (error) {
        console.error("Error tracking site metrics:", error);
      }
    };

    trackMetrics();
  }, []);

  // Prepare stats object to pass to the Unified Landing Page
  const displayCounts = {
    students: 10000,
    papers: stats.questionPapers,
    notes: stats.studyNotes,
  };

  return (
    <>
      <Head>
        <title>The Question Papers - Your Academic Resource Hub</title>
        <meta
          name="description"
          content="Access thousands of question papers, AI-generated notes, and mock tests. Join a community of students striving for academic excellence."
        />
        <meta
          name="keywords"
          content="question papers, AI notes, mock tests, student forum, study portal, university papers"
        />
        <link rel="canonical" href="https://thequestionpapers.in" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <main className="min-h-screen bg-slate-50 selection:bg-indigo-100 selection:text-indigo-900">
        {/* Render the Unified Landing Page with props */}
        <LandingPage isLoggedIn={isLoggedIn} stats={displayCounts} />
      </main>
    </>
  );
}