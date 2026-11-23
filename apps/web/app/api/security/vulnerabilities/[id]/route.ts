/**
 * Vulnerability detail API
 * GET /api/security/vulnerabilities/<id> - One vulnerability (CVE or advisory id) and the org's
 * devices it affects (open and fixed)
 */

import { NextResponse } from "next/server"
import { requirePermission, handleApiError } from "@/lib/api/context"
import { P } from "@/lib/rbac/resources"
import { getWeakness } from "@/lib/security/vulnerability-server"

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission(...P.security.vulnerabilities.view())
    const { id } = await context.params
    const weakness = await getWeakness(session.orgId, decodeURIComponent(id))
    if (!weakness) {
      return NextResponse.json({ error: "Vulnerability not found" }, { status: 404 })
    }
    return NextResponse.json(weakness)
  } catch (error) {
    const apiError = handleApiError(error)
    if (apiError) return apiError
    console.error("Error fetching vulnerability:", error)
    return NextResponse.json({ error: "Failed to fetch vulnerability" }, { status: 500 })
  }
}
