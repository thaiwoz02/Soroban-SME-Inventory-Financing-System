import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  // Allow images from Stellar ecosystem domains
  images: {
    domains: ['stellar.org', 'soroban.stellar.org'],
  },
  // Expose only NEXT_PUBLIC_ vars to the browser
  env: {
    NEXT_PUBLIC_API_URL: process.env['NEXT_PUBLIC_API_URL'] ?? '',
    NEXT_PUBLIC_STELLAR_NETWORK: process.env['NEXT_PUBLIC_STELLAR_NETWORK'] ?? 'testnet',
    NEXT_PUBLIC_STELLAR_RPC_URL: process.env['NEXT_PUBLIC_STELLAR_RPC_URL'] ?? '',
  },
};

export default nextConfig;
