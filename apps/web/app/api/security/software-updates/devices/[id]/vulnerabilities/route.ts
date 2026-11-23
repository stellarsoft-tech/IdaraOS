/**
 * Device vulnerabilities
 * GET /api/security/software-updates/devices/<id>/vulnerabilities
 *   - the device's findings (open + fixed in the last 90 days), OS build and software inventory
 */

import { NextResponse } from "next/server"
import { and, eq } from "drizzle-orm"
import { db } from "@/lib/db"
import { softwareUpdateDevices } from "@/lib/db/schema"
import { requirePermission, handleApiError } from "@/lib/api/context"
import { P } from "@/lib/rbac/resources"
import { getDeviceVulnerabilities } from "@/lib/security/vulnerability-server"

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission(...P.security.vulnerabilities.view())
    const { id } = await context.params

    const [device] = await db
      .select()
      .from(softwareUpdateDevices)
      .where(and(eq(softwareUpdateDevices.id, id), eq(softwareUpdateDevices.orgId, session.orgId)))
      .limit(1)
    if (!device) {
      return NextResponse.json({ error: "Device not found" }, { status: 404 })
    }

    return NextResponse.json(await getDeviceVulnerabilities(session.orgId, device))
  } catch (error) {
    const apiError = handleApiError(error)
    if (apiError) return apiError
    console.error("Error fetching device vulnerabilities:", error)
    return NextResponse.json({ error: "Failed to fetch device vulnerabilities" }, { status: 500 })
  }
}
