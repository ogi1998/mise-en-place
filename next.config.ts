import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The default corner (bottom left) covers the menu's expand button.
  devIndicators: { position: 'bottom-right' },
  // Don't generate AGENTS.md on `next dev`; instructions for AI tools live in CLAUDE.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
