/** @type {import('next').NextConfig} */
const nextConfig = {
  // API calls go to platform-api; in production both sit behind Cloudflare.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${process.env.PLATFORM_API_URL ?? 'http://localhost:3000'}/:path*` }];
  },
};
export default nextConfig;
