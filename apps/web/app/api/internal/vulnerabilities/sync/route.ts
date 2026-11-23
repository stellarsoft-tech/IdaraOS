/**
 * Vulnerability feed sync (scheduled job)
 * POST /api/internal/vulnerabilities/sync - Refresh MSRC / NVD / CISA KEV, then re-match all devices
 *
 * Call daily (e.g. 02:00) with header `x-internal-secret: $INTERNAL_CRON_SECRET`. Responds 202 at once
 * and runs in the background: NVD's first sync takes several minutes without NVD_API_KEY.
 * Excluded from session auth in middleware.ts (/api/internal).
 */

import { timingSafeEqual } from "crypto"
import { after, NextRequest, NextResponse } from "next/server"
import { runVulnerabilitySync } from "@/lib/security/vulnerability-server"

function isAuthorized(provided: string | null, expected: string): boolean {
  if (!provided) return false
  const a = Buffer.from(provided)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function POST(request: NextRequest) {
  const secret = process.env.INTERNAL_CRON_SECRET
  if (!secret) {
    return NextResponse.json({ error: "INTERNAL_CRON_SECRET is not configured" }, { status: 503 })
  }
  if (!isAuthorized(request.headers.get("x-internal-secret"), secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  after(async () => {
    try {
      const result = await runVulnerabilitySync()
      console.log(`[Vulnerabilities] Scheduled sync done - re-matched ${result.devices} devices`)
    } catch (error) {
      console.error("[Vulnerabilities] Scheduled sync failed:", error)
    }
  })
  return NextResponse.json({ data: { started: true } }, { status: 202 })
}
