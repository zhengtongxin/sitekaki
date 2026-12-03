import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets tenant subdomains such as tembusu.localhost load dev assets.
  allowedDevOrigins: ["*.localhost"],
};

export default nextConfig;
