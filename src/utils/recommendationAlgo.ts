export interface UserProfile {
  university?: string;
  course?: string;
  year?: number;
}

interface ContentItem {
  id?: string;
  title: string;
  subject: string;
  university?: string;
  course?: string;
  year?: number;
  views?: number;
  downloads?: number;
  [key: string]: any;
}

export const getRelatedContent = <T extends ContentItem>(
  currentItem: T | null,
  candidates: T[],
  userProfile?: UserProfile | null,
  limitCount: number = 6
): T[] => {
  if (!candidates || candidates.length === 0) return [];

  // Deduplicate
  const uniqueCandidates = Array.from(new Map(candidates.map(item => [item.id, item])).values());

  // Filter out current item
  const pool = currentItem ? uniqueCandidates.filter((item) => item.id !== currentItem.id) : uniqueCandidates;

  const scoredItems = pool.map((item) => {
    let score = 0;

    // --- SCENARIO A: DETAIL PAGE ---
    if (currentItem) {
        if (item.university && currentItem.university && 
            item.university.toLowerCase() === currentItem.university.toLowerCase()) {
            
            score += 1000; 

            if (item.course && currentItem.course &&
                item.course.toLowerCase() === currentItem.course.toLowerCase()) {
                score += 500;

                if (item.subject && currentItem.subject && 
                    item.subject.toLowerCase() === currentItem.subject.toLowerCase()) {
                    score += 1000; 
                }
            }
        }
        // Recency Boost
        if (item.year && item.year > 1900) score += (item.year - 2020) * 10;
    }

    // --- SCENARIO B: SEARCH PAGE (Personalized) ---
    else if (userProfile) {
        // 1. University Match
        if (userProfile.university && item.university && 
            item.university.toLowerCase().includes(userProfile.university.toLowerCase())) {
            score += 500;
        }
        
        // 2. Course Match
        if (userProfile.course && item.course &&
            item.course.toLowerCase().includes(userProfile.course.toLowerCase())) {
            score += 200;
        }

        // 3. Smart Year Logic (Fixes the Question Paper Issue)
        if (item.year) {
            // Case A: It's an Academic Year (e.g., 1, 2, 3, 4) - Likely a Note
            if (item.year < 10 && userProfile.year && item.year === userProfile.year) {
                score += 50; 
            }
            // Case B: It's a Calendar Year (e.g., 2023, 2024) - Likely a Question Paper
            else if (item.year > 1900) {
                // Boost recent papers (2024 gets more points than 2020)
                score += (item.year - 2020) * 5; 
            }
        }
    }

    // --- POPULARITY TIE-BREAKER ---
    const views = item.views || 0;
    const downloads = item.downloads || 0;
    score += Math.log((downloads * 2) + views + 1); 

    return { ...item, _relevanceScore: score };
  });

  // Sort
  scoredItems.sort((a, b) => b._relevanceScore - a._relevanceScore);
  
  return scoredItems.slice(0, limitCount);
};