import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Add any external image domains here if needed
    // e.g., domains: ['example.com'],
  },
  async redirects() {
    return [
      // The products page, Kill Chess and HRDocForensics were removed; send old links home.
      { source: '/products/:path*', destination: '/', permanent: false },
      { source: '/games/killchess/:path*', destination: '/', permanent: false },
      { source: '/downloads/killchess.apk', destination: '/', permanent: false },
    ];
  },
  async headers() {
    return [
      {
        // Private page: tell search engines never to index it
        source: '/leads-management',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }],
      },
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin',
          },
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
