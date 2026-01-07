import { Metadata } from 'next';
import BlogClient from './BlogClient';
import { db as adminDb } from '@/lib/firebaseAdmin';

// Force dynamic rendering
export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ id: string }>
};

// Define a flexible interface for server-side data fetching
interface BlogData {
  id: string;
  title?: string;
  content?: string;
  imageUrl?: string;
  author?: string;
  tags?: string[];
  timestamp?: number | null;
  [key: string]: any;
}

// 1. GENERATE SEO TAGS (Server-Side)
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  
  try {
    const docRef = await adminDb.collection('blogs').doc(id).get();
    
    if (!docRef.exists) {
      return { title: 'Blog Not Found | TheQuestionPapers' };
    }

    const data = docRef.data();
    
    // Create excerpt from HTML content
    const excerpt = data?.content 
        ? data.content.replace(/<[^>]+>/g, '').substring(0, 160) + "..." 
        : 'Read this article on TheQuestionPapers.';

    return {
      title: data?.title,
      description: excerpt,
      openGraph: {
        title: data?.title,
        description: excerpt,
        url: `https://www.thequestionpapers.in/blogs/${id}`,
        images: data?.imageUrl ? [data.imageUrl] : ['/og-image.png?v=2'],
        type: 'article',
        publishedTime: data?.timestamp ? new Date(data.timestamp.toMillis()).toISOString() : undefined,
        authors: [data?.author || 'TheQuestionPapers'],
        tags: data?.tags || [],
      },
      twitter: {
        card: 'summary_large_image',
        title: data?.title,
        description: excerpt,
        images: data?.imageUrl ? [data.imageUrl] : ['/og-image.png?v=2'],
      }
    };
  } catch (error) {
    return { title: 'Blog Post | TheQuestionPapers' };
  }
}

// 2. SERVER PAGE COMPONENT
export default async function Page({ params }: Props) {
  const { id } = await params;
  
  let initialData: BlogData | null = null;

  try {
    const docRef = await adminDb.collection('blogs').doc(id).get();
    
    if (docRef.exists) {
      const data = docRef.data();
      initialData = {
        id: docRef.id,
        ...data,
        timestamp: data?.timestamp ? data.timestamp.toMillis() : null,
      } as BlogData;
    }
  } catch (error) {
    console.error("Error fetching blog details:", error);
  }

  // --- JSON-LD STRUCTURED DATA ---
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: initialData?.title,
    image: initialData?.imageUrl ? [initialData.imageUrl] : ['https://www.thequestionpapers.in/og-image.png'],
    datePublished: initialData?.timestamp ? new Date(initialData.timestamp).toISOString() : new Date().toISOString(),
    author: {
      '@type': 'Person',
      name: initialData?.author || 'TheQuestionPapers Team',
    },
    publisher: {
      '@type': 'Organization',
      name: 'TheQuestionPapers',
      logo: {
        '@type': 'ImageObject',
        url: 'https://www.thequestionpapers.in/logo.png'
      }
    },
    description: initialData?.content ? initialData.content.replace(/<[^>]+>/g, '').substring(0, 160) : '',
    mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': `https://www.thequestionpapers.in/blogs/${id}`
    }
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* ✅ FIX: Added 'as any' to bypass strict type mismatch between Server/Client interfaces */}
      <BlogClient id={id} initialData={initialData as any} />
    </>
  );
}