import { Metadata } from 'next';
import PaperClient from './PaperClient';
import { db as adminDb } from '@/lib/firebaseAdmin';

// Force dynamic rendering to ensure fresh data is fetched
export const dynamic = 'force-dynamic';

type Props = {
  // FIXED: In Next.js 15+, params is a Promise
  params: Promise<{ id: string }>
};

// ✅ Define Interface to fix type errors
interface PaperData {
  id: string;
  title?: string;
  subject?: string;
  year?: string | number;
  university?: string;
  course?: string;
  uploadedAt?: number | null;
  [key: string]: any; // Allow other loose properties
}

// 1. GENERATE SEO TAGS (Server-Side)
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  // FIXED: Await params before accessing properties
  const { id } = await params;
  
  try {
    const docRef = await adminDb.collection('questionPapers').doc(id).get();
    
    if (!docRef.exists) {
      return {
        title: 'Paper Not Found | TheQuestionPapers',
        description: 'The requested question paper could not be found.',
      };
    }

    const data = docRef.data();
    
    // SEO Optimized Title & Description
    const title = `${data?.subject} (${data?.year}) Question Paper - ${data?.university}`;
    const description = `Download ${data?.year} ${data?.subject} previous year question paper for ${data?.university} ${data?.course}. Get free access to exam papers, notes, and solutions.`;

    return {
      title: title,
      description: description,
      openGraph: {
        title: title,
        description: description,
        url: `https://www.thequestionpapers.in/question-papers/${id}`,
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
      title: 'Question Paper | TheQuestionPapers',
    };
  }
}

// 2. SERVER PAGE COMPONENT
export default async function Page({ params }: Props) {
  // FIXED: Await params here too
  const { id } = await params;
  
  // ✅ Explicitly type the variable
  let initialData: PaperData | null = null;

  try {
    // Fetch data server-side to pass as "initialData"
    const docRef = await adminDb.collection('questionPapers').doc(id).get();
    
    if (docRef.exists) {
      const data = docRef.data();
      
      // SERIALIZE DATA: Convert Firebase Timestamps to numbers/strings
      // ✅ Cast to PaperData
      initialData = {
        id: docRef.id,
        ...data,
        uploadedAt: data?.uploadedAt ? data.uploadedAt.toMillis() : null,
      } as PaperData;
    }
  } catch (error) {
    console.error("Error fetching paper details:", error);
  }

  // --- 1. JSON-LD for "Article" (Main Entity) ---
  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'Article', // or 'LearningResource'
    headline: initialData?.title || 'Question Paper', // ✅ Error fixed here
    description: `Download ${initialData?.subject || 'Question'} Paper.`,
    datePublished: initialData?.uploadedAt ? new Date(initialData.uploadedAt).toISOString() : new Date().toISOString(),
    author: {
      '@type': 'Organization',
      name: 'TheQuestionPapers',
      url: 'https://www.thequestionpapers.in'
    },
    publisher: {
      '@type': 'Organization',
      name: 'TheQuestionPapers',
      logo: {
        '@type': 'ImageObject',
        url: 'https://www.thequestionpapers.in/og-image.png' 
      }
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `https://www.thequestionpapers.in/question-papers/${id}`
    }
  };

  // --- 2. JSON-LD for "BreadcrumbList" (Navigation) ---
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
      "name": "Question Papers",
      "item": "https://www.thequestionpapers.in/question-papers"
    },{
      "@type": "ListItem",
      "position": 3,
      "name": initialData?.subject || "Paper",
      "item": `https://www.thequestionpapers.in/question-papers/${id}`
    }]
  };

  return (
    <>
      {/* Inject Schema for Google Rich Results */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleLd) }}
      />

      {/* Inject Breadcrumb Schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      
      {/* Pass the ID and the pre-fetched data to the Client Component */}
      {/* ✅ Pass as any to ensure compatibility with Client Component */}
      <PaperClient id={id} initialData={initialData as any} />
    </>
  );
}