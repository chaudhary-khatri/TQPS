import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { AuthProvider } from "@/context/AuthContext";
import { Toaster } from "react-hot-toast";

// --- Centralized CSS imports for libraries ---
import 'swiper/css';
import 'swiper/css/pagination';
import 'swiper/css/effect-fade';

const inter = Inter({ subsets: ["latin"] });

// 1. Viewport settings (Theme color for mobile browsers)
export const viewport: Viewport = {
  themeColor: "#4f46e5", // Matches your Indigo-600 brand color
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

// 2. Comprehensive SEO Metadata
export const metadata: Metadata = {
  metadataBase: new URL('https://www.thequestionpapers.in'),
  
  title: {
    default: "TheQuestionPapers - Your Ultimate Study Companion",
    template: "%s | TheQuestionPapers",
  },
  
  description: "Access thousands of past question papers, AI-powered notes, mock tests, and study resources. The one-stop platform for academic excellence.",
  
  keywords: [
    "question papers", 
    "AI study notes", 
    "mock tests", 
    "exam preparation", 
    "previous year papers", 
    "student resources", 
    "study planner"
  ],
  
  authors: [{ name: "TheQuestionPapers Team" }],
  creator: "TheQuestionPapers",
  publisher: "TheQuestionPapers",
  
  // Control how search engines index your site
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },

  // Social Media Previews (Facebook, LinkedIn, Discord, WhatsApp)
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://www.thequestionpapers.in",
    title: "TheQuestionPapers - Ace Your Exams",
    description: "Free access to past papers, AI notes, and mock tests. Study smarter with our intelligent platform.",
    siteName: "TheQuestionPapers",
    images: [
      {
        // Correct: Points to public/og-image.png
        url: "/og-image.png?v=2", 
        width: 1200,
        height: 630,
        alt: "TheQuestionPapers Platform Preview",
      },
    ],
  },

  // Twitter Card
  twitter: {
    card: "summary_large_image",
    title: "TheQuestionPapers - Your Ultimate Study Companion",
    description: "Get instant access to question papers and AI study tools.",
    // Correct: Points to public/og-image.png
    images: ["/og-image.png?v=2"], 
  },

  // explicit path configuration for icons in /public
  // UPDATED: Now points to the 'favicon_io' folder
  icons: {
    icon: [
      { url: '/favicon_io/favicon.ico?v=2' },
      { url: '/favicon_io/favicon-32x32.png?v=2', sizes: '32x32', type: 'image/png' },
      { url: '/favicon_io/favicon-16x16.png?v=2', sizes: '16x16', type: 'image/png' },
    ],
    apple: [
      { url: '/favicon_io/apple-touch-icon.png?v=2', sizes: '180x180', type: 'image/png' },
    ],
    other: [
      {
        rel: 'apple-touch-icon-precomposed',
        url: '/favicon_io/apple-touch-icon-precomposed.png?v=2',
      },
      // Optional: Add Android icons if they exist in that folder
      {
        rel: 'icon',
        url: '/favicon_io/android-chrome-192x192.png?v=2',
        sizes: '192x192',
        type: 'image/png',
      },
    ],
  },
  
  // Assuming the manifest is also inside the favicon_io folder
  manifest: '/favicon_io/site.webmanifest',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.className}>
      <body className="bg-gradient-to-r from-[#e2f4fe] to-[#c9d6ff] min-h-screen">
        <AuthProvider>
          <Toaster position="top-center" />
          
          <div className="flex flex-col min-h-screen">
            <Navbar />
            
            {/* The main tag wraps children directly to ensure 404 injection works correctly */}
            <main className="flex-grow md:ml-72 transition-[margin] duration-300 pb-24 md:pb-0">
              {children}
            </main>

            <Footer />
          </div>
          
        </AuthProvider>
      </body>
    </html>
  );
}