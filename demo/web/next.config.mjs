/** @type {import('next').NextConfig} */
const apiTarget = process.env.DEMO_API_URL || 'http://127.0.0.1:4000';

const nextConfig = {
  allowedDevOrigins: ['*.ngrok-free.dev'],
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${apiTarget}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
