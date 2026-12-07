import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  // (07/12/2026) isomorphic-dompurify charge jsdom au rendu serveur : laissé à
  // Node, pas empaqueté (sinon webpack bute sur le binaire optionnel de canvas).
  serverExternalPackages: ['isomorphic-dompurify', 'jsdom'],
};

export default nextConfig;
