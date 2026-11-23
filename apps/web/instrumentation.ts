/**
 * Next.js instrumentation - runs once when a server instance starts.
 * Starts background schedulers that must run without an external cron.
 */

export async function register() {
  // Node.js server runtime only (not the edge runtime or the browser)
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const { startVulnerabilityScheduler } = await import("@/lib/security/vulnerability-scheduler")
  startVulnerabilityScheduler()
}
