import { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://www.thequestionpapers.in';

  // These are all the public static pages from your project structure
  const routes = [
    '',
    '/about',
    '/contact',
    '/faq',
    '/blogs',
    '/notes',
    '/ai-notes',
    '/question-papers',
    '/mock-test',
    '/last-minute-prep',
    '/collections',
    '/forum',
    '/ResourceSubmissionPortal',
    '/legal/privacy-policy',
    '/legal/terms',
    '/legal/cookie-policy',
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: 'weekly',
    priority: route === '' ? 1 : 0.8,
  }));
}