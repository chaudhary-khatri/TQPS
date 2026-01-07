import { Metadata } from 'next';
import ForumClient from './ForumClient';
import { db as adminDb } from '@/lib/firebaseAdmin';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ id: string }>
};

// ✅ Define interface to fix type errors
interface ForumPostData {
  id: string;
  title?: string;
  content?: string;
  author?: {
    name?: string;
    [key: string]: any;
  };
  likes?: string[];
  timestamp?: number;
  [key: string]: any; // Allow loose typing
}

// 1. GENERATE SEO TAGS
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  
  try {
    const docRef = await adminDb.collection('forumPosts').doc(id).get();
    
    if (!docRef.exists) {
      return { title: 'Post Not Found | Community Forum' };
    }

    const data = docRef.data();
    const excerpt = data?.content ? data.content.substring(0, 160) : 'Join the discussion on TheQuestionPapers Forum.';

    return {
      title: `${data?.title} | Community Forum`,
      description: excerpt,
      openGraph: {
        title: data?.title,
        description: excerpt,
        url: `https://www.thequestionpapers.in/forum/${id}`,
        type: 'article',
        publishedTime: data?.timestamp ? new Date(data.timestamp.toMillis ? data.timestamp.toMillis() : data.timestamp).toISOString() : undefined,
        authors: [data?.author?.name || 'Anonymous'],
      }
    };
  } catch (error) {
    return { title: 'Forum Post | TheQuestionPapers' };
  }
}

// 2. SERVER PAGE COMPONENT
export default async function Page({ params }: Props) {
  const { id } = await params;
  
  // ✅ Explicitly type the variable
  let initialData: ForumPostData | null = null;

  try {
    const docRef = await adminDb.collection('forumPosts').doc(id).get();
    if (docRef.exists) {
      const data = docRef.data();
      // SERIALIZE: Timestamps don't pass from Server to Client component
      // ✅ Cast object to ForumPostData
      initialData = {
        id: docRef.id,
        ...data,
        timestamp: data?.timestamp?.toMillis ? data.timestamp.toMillis() : (data?.timestamp || Date.now()),
      } as ForumPostData;
    }
  } catch (error) {
    console.error("Error fetching post:", error);
  }

  // --- JSON-LD: DiscussionForumPosting ---
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "DiscussionForumPosting",
    "headline": initialData?.title || "Forum Post", // ✅ Error fixed here
    "text": initialData?.content,
    "author": {
      "@type": "Person",
      "name": initialData?.author?.name || "User"
    },
    "datePublished": initialData?.timestamp ? new Date(initialData.timestamp).toISOString() : new Date().toISOString(),
    "interactionStatistic": {
      "@type": "InteractionCounter",
      "interactionType": "https://schema.org/LikeAction",
      "userInteractionCount": initialData?.likes?.length || 0
    }
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* ✅ FIX: Pass as any to ensure compatibility with Client Component */}
      <ForumClient id={id} initialData={initialData as any} />
    </>
  );
}