import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  /**
   * For our own server (Dokploy): the build also makes .next/standalone, the
   * server and only the files it needs, which the Dockerfile copies into a
   * small image. Traced from the repo's root, so the workspace packages come
   * too. Vercel ignores it.
   */
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname, '../..'),

  /**
   * The workspace packages ship as TypeScript source rather than a build, so
   * Next compiles them itself. This is what lets `@snt/ui` use CSS Modules —
   * they are processed as part of this app's build.
   */
  transpilePackages: ['@snt/ui', '@snt/core', '@snt/assets', '@snt/api'],

  eslint: {
    // No lint config yet; `pnpm typecheck` is the gate for now.
    ignoreDuringBuilds: true,
  },

  /**
   * Shops are called stores: their pages moved from /shop to /store. Old
   * links, shared or saved, still land on the right page.
   */
  async redirects() {
    return [
      { source: '/shop/:slug', destination: '/store/:slug', permanent: true },
      { source: '/console/shop', destination: '/console/store', permanent: true },
      { source: '/admin/verify', destination: '/staff/verify', permanent: true },
      // The Wanted page is gone: Wanted is a filter on the feed.
      { source: '/wanted', destination: '/?type=wanted', permanent: true },
    ];
  },

  devIndicators: {
    // Default is bottom-left, directly on top of the Browse tab.
    position: 'bottom-right',
  },
};

export default nextConfig;
