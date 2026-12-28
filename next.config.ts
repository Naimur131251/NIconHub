import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {};

export default nextConfig;

// Cloudflare bindings in `next dev` (no-op in production build)
initOpenNextCloudflareForDev();
