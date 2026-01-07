import { Metadata } from 'next';
import NoteClient from './NoteClient';
import { db as adminDb } from '@/lib/firebaseAdmin';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ id: string }>
};

// ✅ Define Interface to fix type errors
interface NoteData {
  id: string;
  title?: string;
  description?: string;
  subject?: string;
  course?: string;
  university?: string;
  uploadedAt?: number | null;
  [key: string]: any; // Allow other loose properties
}

// 1. GENERATE SEO TAGS (Server-Side)
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  
  try {
    const docRef = await adminDb.collection('notes').doc(id).get();
    
    if (!docRef.exists) {
      return {
        title: 'Note Not Found | TheQuestionPapers',
        description: 'The requested study note could not be found.',
      };
    }

    const data = docRef.data();
    
    // SEO Optimized Title & Description
    const title = `${data?.title} - ${data?.subject} Note | ${data?.university}`;
    const description = data?.description 
      ? data.description.substring(0, 160) 
      : `Download comprehensive ${data?.subject} notes for ${data?.university} ${data?.course}. Includes key topics and exam-focused content.`;

    return {
      title: title,
      description: description,
      openGraph: {
        title: title,
        description: description,
        url: `https://www.thequestionpapers.in/notes/${id}`,
        images: ['/og-image.png?v=2'],
        type: 'article',
        publishedTime: data?.uploadedAt ? new Date(data.uploadedAt.toMillis()).toISOString() : undefined,
      },
      twitter: {
        card: 'summary_large_image',
        title: title,
        description: description,
        images: ['/og-image.png?v=2'],
      }
    };
  } catch (error) {
    console.error("Metadata generation error:", error);
    return {
      title: 'Study Note | TheQuestionPapers',
    };
  }
}

// 2. SERVER PAGE COMPONENT
export default async function Page({ params }: Props) {
  const { id } = await params;
  
  // ✅ Explicitly type the variable
  let initialData: NoteData | null = null;

  try {
    // Fetch data server-side
    const docRef = await adminDb.collection('notes').doc(id).get();
    
    if (docRef.exists) {
      const data = docRef.data();
      
      // SERIALIZE: Convert Timestamps to numbers
      // ✅ Cast to NoteData
      initialData = {
        id: docRef.id,
        ...data,
        uploadedAt: data?.uploadedAt ? data.uploadedAt.toMillis() : null,
      } as NoteData;
    }
  } catch (error) {
    console.error("Error fetching note details:", error);
  }

  // --- 1. JSON-LD for "LearningResource" ---
  const resourceLd = {
    '@context': 'https://schema.org',
    '@type': 'LearningResource',
    name: initialData?.title || 'Study Note', // ✅ Error fixed here
    description: initialData?.description || `Study notes for ${initialData?.subject}`,
    educationalLevel: initialData?.course || 'University',
    author: {
      '@type': 'Organization',
      name: 'TheQuestionPapers',
    },
    url: `https://www.thequestionpapers.in/notes/${id}`,
    datePublished: initialData?.uploadedAt ? new Date(initialData.uploadedAt).toISOString() : new Date().toISOString(),
    inLanguage: 'en',
    isAccessibleForFree: true
  };

  // --- 2. JSON-LD for "BreadcrumbList" (Strategy #2) ---
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [{
      "@type": "ListItem",
      "position": 1,
      "name": "Home",
      "item": "https://www.thequestionpapers.in"
    },{
      "@type": "ListItem",
      "position": 2,
      "name": "Notes",
      "item": "https://www.thequestionpapers.in/notes"
    },{
      "@type": "ListItem",
      "position": 3,
      "name": initialData?.subject || "Note",
      "item": `https://www.thequestionpapers.in/notes/${id}`
    }]
  };

  return (
    <>
      {/* Schema.org Data: Learning Resource */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(resourceLd) }}
      />
      
      {/* Schema.org Data: Breadcrumbs */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      
      {/* ✅ Pass as any to ensure compatibility with Client Component */}
      <NoteClient id={id} initialData={initialData as any} />
    </>
  );
}