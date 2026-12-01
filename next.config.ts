import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Vinext inspects multipart POSTs before dispatching API routes. Match the
  // document endpoint's 25MB limit plus multipart overhead instead of 1MB.
  experimental: { serverActions: { bodySizeLimit: '26mb' } },
};
export default nextConfig;
