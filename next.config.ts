import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow this LAN/Tailscale host to use dev-server resources (HMR) when
  // testing from another device. Dev-only — has no effect on production.
  allowedDevOrigins: ["100.73.152.77", "192.168.1.56"],
};

export default nextConfig;
