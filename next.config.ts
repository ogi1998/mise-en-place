import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The default corner (bottom left) covers the menu's expand button.
  devIndicators: { position: 'bottom-right' },
  // Don't generate AGENTS.md on `next dev`; instructions for AI tools live in CLAUDE.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // The PDFs read these from the disk, which the build can't see by itself (src/lib/documents/fonts.ts).
  outputFileTracingIncludes: Object.fromEntries(['/v/*/*', '/api/widget/vouchers', '/api/manager/vouchers', '/api/manager/vouchers/**'].map((route) => [route, ['./assets/fonts/*.ttf']])),
};

export default nextConfig;
