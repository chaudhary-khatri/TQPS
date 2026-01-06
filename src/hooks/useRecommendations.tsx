'use client';

import { useState, useEffect } from 'react';
import { collection, query, where, limit, getDocs, orderBy } from 'firebase/firestore';
import { db } from '@/lib/firebaseConfig';
import { getRelatedContent, UserProfile } from '@/utils/recommendationAlgo';

export function useRecommendations(
    collectionName: string, 
    currentItem: any | null, 
    userProfile: UserProfile | null,
    isProfileLoading: boolean = false 
) {
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 1. If searching (Search Page) and profile is still loading, wait.
    if (!currentItem && isProfileLoading) return;

    const fetchRecommendations = async () => {
      setLoading(true);
      try {
        const candidates: any[] = [];
        const collectionRef = collection(db, collectionName);

        // =========================================================
        // SCENARIO 1: DETAIL PAGE (Context Aware)
        // Keep this as is, showing related content is standard behavior
        // =========================================================
        if (currentItem?.university) {
            // A. Exact Subject Match (High Priority)
            const subjectQuery = query(
                collectionRef,
                where("university", "==", currentItem.university),
                where("subject", "==", currentItem.subject),
                limit(10)
            );

            // B. Course Match (Fillers)
            const courseQuery = query(
                collectionRef,
                where("university", "==", currentItem.university),
                where("course", "==", currentItem.course),
                limit(20)
            );

            const [subjectSnap, courseSnap] = await Promise.all([
                getDocs(subjectQuery),
                getDocs(courseQuery)
            ]);

            subjectSnap.forEach(doc => candidates.push({ id: doc.id, ...doc.data() }));
            courseSnap.forEach(doc => candidates.push({ id: doc.id, ...doc.data() }));
        } 
        
        // =========================================================
        // SCENARIO 2: SEARCH PAGE (Personalized)
        // STRICT MODE: Only show if University or Course matches
        // =========================================================
        else if (userProfile?.university) {
            // 1. Try Fetching by University
            const uniQuery = query(
                collectionRef,
                where("university", "==", userProfile.university),
                limit(30)
            );
            const uniSnap = await getDocs(uniQuery);
            uniSnap.forEach(doc => candidates.push({ id: doc.id, ...doc.data() }));

            // 2. SOFT FALLBACK: If University has NO papers, try searching by COURSE
            // (Only if uni result is empty)
            if (candidates.length === 0 && userProfile.course) {
                 const courseFallbackQuery = query(
                    collectionRef,
                    where("course", "==", userProfile.course),
                    limit(20)
                 );
                 const courseSnap = await getDocs(courseFallbackQuery);
                 courseSnap.forEach(doc => candidates.push({ id: doc.id, ...doc.data() }));
            }

            // ❌ REMOVED HARD FALLBACK:
            // We do NOT fetch "latest uploads" here anymore. 
            // If candidates is empty, the section will simply hide.
        }
        
        // =========================================================
        // SCENARIO 3: GUEST / NO PROFILE
        // =========================================================
        else {
            // ❌ REMOVED GUEST FALLBACK:
            // If user has no profile (or not logged in), do not show recommendations.
            // Leaving candidates empty will result in an empty list.
        }

        // If we found candidates, rank them. If not, this returns [].
        const finalResults = getRelatedContent(currentItem, candidates, userProfile, 6);
        setRecommendations(finalResults);

      } catch (error) {
        console.error("Recommendation Error:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchRecommendations();
    
  }, [collectionName, currentItem?.id, currentItem?.subject, userProfile?.university, userProfile?.course, isProfileLoading]);

  return { recommendations, loading };
}