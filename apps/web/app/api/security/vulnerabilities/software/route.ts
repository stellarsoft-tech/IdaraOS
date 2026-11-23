/**
 * Software inventory API
 * GET /api/security/vulnerabilities/software - Everything agent devices reported as installed,
 * grouped by name + source, with each product's open vulnerabilities
 */

import { NextResponse } from "next/server"
import { requirePermission, handleApiError } from "@/lib/api/context"
import { P } from "@/lib/rbac/resources"
import { listSoftwareInventory } from "@/lib/security/vulnerability-server"

export async function GET() {
  try {
    const session = await requirePermission(...P.security.vulnerabilities.view())
    const software = await listSoftwareInventory(session.orgId)
    return NextResponse.json({ data: software })
  } catch (error) {
    const apiError = handleApiError(error)
    if (apiError) return apiError
    console.error("Error fetching software inventory:", error)
    return NextResponse.json({ error: "Failed to fetch software inventory" }, { status: 500 })
  }
}
