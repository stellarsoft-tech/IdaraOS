"use client"

import { useMemo, useState } from "react"
import { formatDistanceToNow } from "date-fns"
import { CheckCircle2, ExternalLink, Info, Loader2, Package, ShieldCheck } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ExploitedBadge, SeverityBadge, SeverityFilter } from "@/components/security/vulnerabilities/severity"
import { SOURCE_LABELS } from "@/components/security/vulnerabilities/software-inventory-table"
import { useDeviceVulnerabilities } from "@/lib/api/security-vulnerabilities"
import { usePermission } from "@/lib/rbac/context"
import { isAgentVersionOlder } from "@/lib/security/device-policies"
import { SEVERITY_LABELS } from "@/lib/security/vulnerabilities"
import type { UpdaterDevice } from "@/lib/api/security-software"
import type { VulnerabilitySeverity } from "@/lib/db/schema/security-vulnerabilities"

const INVENTORY_AGENT_VERSION = "1.12.0"

export function DeviceVulnerabilitiesTab({ device }: { device: UpdaterDevice }) {
  const canView = usePermission("security.vulnerabilities", "view")
  const { data, isLoading, error } = useDeviceVulnerabilities(canView ? device.id : "")
  const [severities, setSeverities] = useState<VulnerabilitySeverity[]>([])
  const [showSoftware, setShowSoftware] = useState(false)

  const open = useMemo(() => (data?.findings ?? []).filter((f) => f.status === "open"), [data])
  const fixed = useMemo(() => (data?.findings ?? []).filter((f) => f.status === "fixed"), [data])
  const counts = useMemo(() => {
    const c: Partial<Record<VulnerabilitySeverity, number>> = {}
    for (const f of open) c[f.severity] = (c[f.severity] ?? 0) + 1
    return c
  }, [open])
  const shown = severities.length === 0 ? open : open.filter((f) => severities.includes(f.severity))

  if (!canView) {
    return <p className="text-sm text-muted-foreground">You don&apos;t have access to vulnerability data.</p>
  }
  if (isLoading) {
    return (
      <div className="flex justify-center py-10">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    )
  }
  if (error || !data) {
    return <p className="text-sm text-red-600">{error instanceof Error ? error.message : "Failed to load"}</p>
  }

  const needsAgent = isAgentVersionOlder(device.updaterVersion, INVENTORY_AGENT_VERSION)

  return (
    <div className="space-y-6">
      {/* Inventory status */}
      <div className="rounded-lg border p-4">
        <div className="flex flex-wrap gap-6 text-sm">
          <div>
            <div className="text-xs text-muted-foreground">Windows build</div>
            <div className="font-medium">
              {data.os.build ?? "-"}
              {data.os.displayVersion && <span className="text-muted-foreground"> ({data.os.displayVersion}{data.os.arch ? `, ${data.os.arch}` : ""})</span>}
            </div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Inventory reported</div>
            <div className="font-medium">
              {data.inventoryAt ? formatDistanceToNow(new Date(data.inventoryAt), { addSuffix: true }) : "Never"}
            </div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Software items</div>
            <div className="font-medium">{data.software.length}</div>
          </div>
          {(["critical", "high", "medium", "low"] as VulnerabilitySeverity[]).map((s) => (
            <div key={s}>
              <div className="text-xs text-muted-foreground">{SEVERITY_LABELS[s]}</div>
              <div className="font-medium tabular-nums">{counts[s] ?? 0}</div>
            </div>
          ))}
        </div>
        {!data.inventoryAt && (
          <p className="mt-3 flex items-start gap-2 text-sm text-muted-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            {needsAgent
              ? `This device runs agent ${device.updaterVersion ?? "(unknown)"}. Software inventory needs ${INVENTORY_AGENT_VERSION} or later - update the agent from the device list.`
              : "Waiting for the device's first inventory - it's sent at the next check-in."}
          </p>
        )}
      </div>

      {/* Open findings */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Open vulnerabilities ({open.length})</h3>
          <SeverityFilter value={severities} onChange={setSeverities} counts={counts} />
        </div>
        {shown.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg border p-4 text-sm text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-green-600" />
            {open.length === 0 ? "No known vulnerabilities on this device." : "Nothing at this severity."}
          </div>
        ) : (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Severity</TableHead>
                  <TableHead>Vulnerability</TableHead>
                  <TableHead>Software</TableHead>
                  <TableHead>Fix</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell>
                      <SeverityBadge severity={f.severity} score={f.cvssScore} />
                    </TableCell>
                    <TableCell className="max-w-[360px]">
                      <div className="flex flex-wrap items-center gap-2">
                        {f.referenceUrl ? (
                          <a href={f.referenceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-mono text-xs font-medium hover:underline">
                            {f.vulnerabilityId} <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="font-mono text-xs font-medium">{f.vulnerabilityId}</span>
                        )}
                        {f.knownExploited && <ExploitedBadge />}
                      </div>
                      <div className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{f.title}</div>
                    </TableCell>
                    <TableCell className="text-sm">
                      {f.softwareName} <span className="text-muted-foreground">{f.softwareVersion}</span>
                      {f.location && <div className="max-w-[260px] truncate text-xs text-muted-foreground" title={f.location}>{f.location}</div>}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{f.fixedIn ?? "No fix yet"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      {fixed.length > 0 && (
        <section className="space-y-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <CheckCircle2 className="h-4 w-4 text-green-600" /> Fixed in the last 90 days ({fixed.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            {fixed.slice(0, 50).map((f) => (
              <Badge key={f.id} variant="outline" className="font-mono text-xs text-muted-foreground">
                {f.vulnerabilityId} · {f.softwareName}
              </Badge>
            ))}
            {fixed.length > 50 && <span className="text-xs text-muted-foreground">+{fixed.length - 50} more</span>}
          </div>
        </section>
      )}

      {/* Inventory */}
      <section className="space-y-2">
        <button
          type="button"
          onClick={() => setShowSoftware((v) => !v)}
          className="flex items-center gap-2 text-sm font-semibold hover:underline"
          aria-expanded={showSoftware}
        >
          <Package className="h-4 w-4 text-muted-foreground" />
          {showSoftware ? "Hide" : "Show"} installed software ({data.software.length})
        </button>
        {showSoftware && (
          <div className="max-h-[480px] overflow-y-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Version</TableHead>
                  <TableHead>Type</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.software.map((s) => (
                  <TableRow key={`${s.source}|${s.name}|${s.version}|${s.location}`}>
                    <TableCell className="text-sm">
                      {s.name}
                      {s.location && <div className="max-w-[320px] truncate text-xs text-muted-foreground" title={s.location}>{s.location}</div>}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{s.version || "-"}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{SOURCE_LABELS[s.source]}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  )
}
