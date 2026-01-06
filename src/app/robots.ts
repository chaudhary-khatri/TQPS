import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/admin/',          // Admin panel
        '/dashboard/',      // User dashboard
        '/profile/',        // User settings
        '/history/',        // User history
        '/api/',            // Backend API
        '/forum/create',    // Creation pages
        '/test-result/',    // Private results
        '/last-minute-prep/result/',
      ],
    },
    sitemap: 'https://www.thequestionpapers.in/sitemap.xml',
  };
}