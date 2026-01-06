import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'firebasestorage.googleapis.com', // Firebase Storage
      },
      {
        protocol: 'https',
        hostname: 'storage.googleapis.com',         // Google Cloud Storage (NEW FIX)
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',      // Google Auth Profile Pics
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',            // Unsplash Images
      },
    ],
  },
};

export default nextConfig;