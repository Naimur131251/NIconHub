import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// Read-only static-assets incremental cache: no R2 bucket needed.
// Pages/API routes still work; ISR revalidation simply re-fetches upstream
// (Iconify) instead of persisting a shared cache.
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
