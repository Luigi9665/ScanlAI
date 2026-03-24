import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone", // necessario per il Dockerfile multi-stage
};

export default nextConfig;
