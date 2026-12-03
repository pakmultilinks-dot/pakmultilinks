// OpenNext Cloudflare config for the Pak Multilinks test copy.
// Uses R2 for the incremental (ISR) cache. The bucket is bound in
// wrangler.jsonc as NEXT_INC_CACHE_R2_BUCKET.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";

export default defineCloudflareConfig({
	incrementalCache: r2IncrementalCache,
});
