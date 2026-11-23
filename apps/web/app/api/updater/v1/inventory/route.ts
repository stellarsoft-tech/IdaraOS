/**
 * IdaraOS Agent - Software inventory (vulnerability management, agent 1.12.0+)
 * POST /api/updater/v1/inventory - Replace this device's software inventory, then re-match its
 * vulnerabilities in the background.
 *
 * The agent uploads only when its inventory hash differs from the `inventoryHash` the check-in
 * returned. Auth: `Authorization: Bearer <deviceId>.<deviceSecret>` (excluded from session auth in
 * middleware.ts, like every /api/updater route).
 */

import { after, NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { authenticateDevice } from "@/lib/security/software-updates-server"
import { getDevice, matchDevice, recordInventory } from "@/lib/security/vulnerability-server"
import { deviceSoftwareSourceValues } from "@/lib/db/schema"

const inventorySchema = z.object({
  hash: z.string().trim().regex(/^[A-Fa-f0-9]{64}$/),
  os: z
    .object({
      build: z.string().trim().max(32).optional().nullable(),
      displayVersion: z.string().trim().max(16).optional().nullable(),
      arch: z.string().trim().max(32).optional().nullable(),
      caption: z.string().trim().max(128).optional().nullable(),
    })
    .optional()
    .nullable(),
  software: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(256),
        version: z.string().trim().max(128).optional().nullable(),
        publisher: z.string().trim().max(256).optional().nullable(),
        source: z.enum(deviceSoftwareSourceValues),
      })
    )
    .max(5000),
  packages: z
    .array(
      z.object({
        ecosystem: z.literal("npm"),
        // npm names: optional @scope/, lowercase-ish, max 214 chars
        name: z.string().trim().min(1).max(214),
        version: z.string().trim().min(1).max(64),
        source: z.enum(["npm-global", "npm-project"]),
        location: z.string().trim().max(400).optional().nullable(),
      })
    )
    .max(50000)
    .optional(),
})

export async function POST(request: NextRequest) {
  try {
    const device = await authenticateDevice(request.headers.get("authorization"))
    if (!device) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const parsed = inventorySchema.safeParse(await request.json().catch(() => ({})))
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid inventory" }, { status: 400 })
    }

    const now = new Date()
    await recordInventory(device, parsed.data, now)

    // Matching can take a while (OSV lookups for new npm packages) - do it after responding
    after(async () => {
      try {
        // Reload: recordInventory just updated the device's OS build/arch
        const fresh = await getDevice(device.id)
        if (fresh) await matchDevice(fresh)
      } catch (error) {
        console.error("[Vulnerabilities] Matching after inventory failed:", error)
      }
    })

    return NextResponse.json({ ok: true, hash: parsed.data.hash })
  } catch (error) {
    console.error("[Updater] Inventory upload failed:", error)
    return NextResponse.json({ error: "Inventory upload failed" }, { status: 500 })
  }
}
