import type { NextConfig } from "next";

const config: NextConfig = {
  output: "export",
  poweredByHeader: false,
  reactStrictMode: true,
  agentRules: false,
  experimental: { globalNotFound: true, agentUpgrade: false },
};

export default config;
