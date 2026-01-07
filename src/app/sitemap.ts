import { MetadataRoute } from 'next';
import { db as adminDb } from '@/lib/firebaseAdmin'; // Ensure this matches your export

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://www.thequestionpapers.in';

  // 1. Define your Static Routes (High Priority)
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: '', priority: 1.0, changeFrequency: 'daily' }, // Homepage
    { url: '/question-papers', priority: 0.9, changeFrequency: 'daily' },
    { url: '/notes', priority: 0.9, changeFrequency: 'daily' },
    { url: '/mock-test', priority: 0.9, changeFrequency: 'weekly' },
    { url: '/last-minute-prep', priority: 0.8, changeFrequency: 'weekly' },
    { url: '/ai-notes', priority: 0.8, changeFrequency: 'weekly' },
    { url: '/forum', priority: 0.8, changeFrequency: 'daily' },
    { url: '/blogs', priority: 0.8, changeFrequency: 'weekly' },
    { url: '/collections', priority: 0.7, changeFrequency: 'weekly' },
    { url: '/about', priority: 0.6, changeFrequency: 'monthly' },
    { url: '/contact', priority: 0.6, changeFrequency: 'monthly' },
    { url: '/ResourceSubmissionPortal', priority: 0.6, changeFrequency: 'monthly' },
    { url: '/legal/privacy-policy', priority: 0.5, changeFrequency: 'yearly' },
    { url: '/legal/terms', priority: 0.5, changeFrequency: 'yearly' },
    { url: '/legal/cookie-policy', priority: 0.5, changeFrequency: 'yearly' },
  ].map((route) => ({
    url: `${baseUrl}${route.url}`,
    lastModified: new Date(),
    changeFrequency: route.changeFrequency as 'daily' | 'weekly' | 'monthly' | 'yearly',
    priority: route.priority,
  }));

  // 2. Helper to fetch dynamic IDs from Firestore
  // UPDATED: Now accepts 'dateField' because your collections use different names (uploadedAt vs timestamp)
  const fetchDynamicRoutes = async (collectionName: string, routeBase: string, priority: number, dateField: string) => {
    try {
      // Limit to 5000 to prevent timeouts
      const snapshot = await adminDb
        .collection(collectionName)
        .select(dateField) // Only fetch the date field to save bandwidth
        .orderBy(dateField, 'desc')
        .limit(5000)
        .get();

      return snapshot.docs.map((doc) => {
        const data = doc.data();
        
        // Handle Firestore Timestamp conversion safely
        let lastModified = new Date();
        if (data[dateField]) {
            // Check if it's a Firestore Timestamp (has .toDate()) or a JS Date/Number
            lastModified = typeof data[dateField].toDate === 'function' 
                ? data[dateField].toDate() 
                : new Date(data[dateField]);
        }
        
        return {
          url: `${baseUrl}/${routeBase}/${doc.id}`,
          lastModified: lastModified,
          changeFrequency: 'weekly' as const,
          priority: priority,
        };
      });
    } catch (error) {
      console.error(`Error generating sitemap for ${collectionName}:`, error);
      return [];
    }
  };

  // 3. Fetch all dynamic data in parallel
  // UPDATED: Added forumPosts and specified the correct date field for each collection
  const [questionPapers, notes, blogs, forumPosts] = await Promise.all([
    fetchDynamicRoutes('questionPapers', 'question-papers', 0.8, 'uploadedAt'),
    fetchDynamicRoutes('notes', 'notes', 0.8, 'uploadedAt'),
    fetchDynamicRoutes('blogs', 'blogs', 0.7, 'timestamp'),
    fetchDynamicRoutes('forumPosts', 'forum', 0.7, 'timestamp'),
  ]);

  // 4. Merge and Return
  return [...staticRoutes, ...questionPapers, ...notes, ...blogs, ...forumPosts];
}