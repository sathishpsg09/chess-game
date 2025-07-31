import type { NextConfig } from "next";

// const nextConfig: NextConfig = {
//   /* config options here */
// };



/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  webpack: (config: { resolve: { fallback: any; }; module: { rules: { test: RegExp; use: { loader: string; }; }[]; }; }) => {
    // Handle stockfish.js worker files
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      path: false,
    };
    
    // Allow loading of worker files
    config.module.rules.push({
      test: /\.worker\.js$/,
      use: { loader: 'worker-loader' }
    });

    return config;
  },
  // Enable static file serving for stockfish files
  async headers() {
    return [
      {
        source: '/stockfish/:path*',
        headers: [
          {
            key: 'Cross-Origin-Embedder-Policy',
            value: 'require-corp',
          },
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin',
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;

export default nextConfig;