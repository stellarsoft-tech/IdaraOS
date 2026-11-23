/**
 * Sync vulnerability feeds now
 * POST /api/security/vulnerabilities/sync - Start a feed refresh (MSRC, NVD, CISA KEV) and re-match
 * every device. Returns 202 immediately; progress shows in the feed status on the overview.
 */

import { after, NextResponse } from "next/server"
import { requirePermission, handleApiError, getAuditLogger } from "@/lib/api/context"
import { P } from "@/lib/rbac/resources"
import { runVulnerabilitySync } from "@/lib/security/vulnerability-server"

export async function POST() {
  try {
    await requirePermission(...P.security.vulnerabilities.edit())

    const audit = await getAuditLogger()
    if (audit) {
      await audit.log({
        module: "security.vulnerabilities",
        action: "sync",
        entityType: "vulnerability_feed",
        description: "Started a vulnerability feed sync",
      })
    }

    after(async () => {
      try {
        await runVulnerabilitySync()
      } catch (error) {
        console.error("[Vulnerabilities] Manual sync failed:", error)
      }
    })
    return NextResponse.json({ data: { started: true } }, { status: 202 })
  } catch (error) {
    const apiError = handleApiError(error)
    if (apiError) return apiError
    console.error("Error starting vulnerability sync:", error)
    return NextResponse.json({ error: "Failed to start the sync" }, { status: 500 })
  }
}
