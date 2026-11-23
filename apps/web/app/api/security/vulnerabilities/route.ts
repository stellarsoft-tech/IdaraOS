/**
 * Vulnerabilities API
 * GET /api/security/vulnerabilities - Org summary (by severity), feed status, and open weaknesses
 */

import { NextResponse } from "next/server"
import { requirePermission, handleApiError } from "@/lib/api/context"
import { P } from "@/lib/rbac/resources"
import { getVulnerabilitySummary, listWeaknesses } from "@/lib/security/vulnerability-server"

export async function GET() {
  try {
    const session = await requirePermission(...P.security.vulnerabilities.view())
    const [summary, weaknesses] = await Promise.all([getVulnerabilitySummary(session.orgId), listWeaknesses(session.orgId)])
    return NextResponse.json({ summary, weaknesses })
  } catch (error) {
    const apiError = handleApiError(error)
    if (apiError) return apiError
    console.error("Error fetching vulnerabilities:", error)
    return NextResponse.json({ error: "Failed to fetch vulnerabilities" }, { status: 500 })
  }
}
