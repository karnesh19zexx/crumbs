import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Crumbs',
    short_name: 'Crumbs',
    description: 'Split group expenses down to the last bit and settle by UPI. No sign-up for friends.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f8f2e8',
    theme_color: '#f8f2e8',
    icons: [
      { src: '/logo-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/logo-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  };
}
