/** @type {import('next').NextConfig} */
const nextConfig = {
    output: 'standalone',
    async rewrites() {
      const apiUrl = process.env.BACKEND_API_URL || 'http://127.0.0.1:8002';
      console.log(`[Next.js] Proxying API requests to: ${apiUrl}`);
      
      return [
        {
          source: '/api/:path*',
          destination: `${apiUrl}/api/:path*`, 
        },
        {
          source: '/auth/:path*',
          destination: `${apiUrl}/auth/:path*`,
        },
        {
          source: '/content/:path*',
          destination: `${apiUrl}/content/:path*`,
        },
        {
          source: '/agents/:path*',
          destination: `${apiUrl}/agents/:path*`,
        },
        {
          source: '/health',
          destination: `${apiUrl}/health`,
        },
        {
          source: '/uploads/:path*',
          destination: `${apiUrl}/uploads/:path*`,
        },
        {
          source: '/rpa/:path*',
          destination: `${apiUrl}/rpa/:path*`,
        },
        {
          source: '/debug/:path*',
          destination: `${apiUrl}/debug/:path*`,
        },
      ]
    },
  }
  
  module.exports = nextConfig
