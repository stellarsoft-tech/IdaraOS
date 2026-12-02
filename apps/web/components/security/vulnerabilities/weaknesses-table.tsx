"use client"

import { useMemo } from "react"
import { formatDistanceToNow } from "date-fns"
import { ShieldCheck } from "lucide-react"

import { DataTable, type ColumnDef } from "@/components/primitives/data-table"
import { ExploitedBadge, SeverityBadge, SeverityFilter } from "@/components/security/vulnerabilities/severity"
import type { Weakness } from "@/lib/api/security-vulnerabilities"
import type { VulnerabilitySeverity } from "@/lib/db/schema/security-vulnerabilities"

const SOURCE_LABELS: Record<Weakness["source"], string> = {
  msrc: "Windows",
  nvd: "App",
  osv: "npm",
}

export function WeaknessesTable({
  weaknesses,
  totals,
  loading,
  severities,
  onSeveritiesChange,
  onSelect,
}: {
  weaknesses: Weakness[]
  /** Org-wide open weaknesses per severity (the list itself is capped to the most severe) */
  totals: Record<VulnerabilitySeverity, number>
  loading: boolean
  severities: VulnerabilitySeverity[]
  onSeveritiesChange: (next: VulnerabilitySeverity[]) => void
  onSelect: (id: string) => void
}) {
  // The server caps each severity's list; say so when the selected severities are cut short
  const selected = severities.length === 0 ? (Object.keys(totals) as VulnerabilitySeverity[]) : severities
  const total = selected.reduce((sum, s) => sum + (totals[s] ?? 0), 0)
  const shown = weaknesses.filter((w) => selected.includes(w.severity)).length
  const capped = shown < total

  const rows = useMemo(
    () =>
      (severities.length === 0 ? weaknesses : weaknesses.filter((w) => severities.includes(w.severity))).map((w) => ({
        ...w,
        // Searchable text: id, CVE alias, title, affected software, device names
        search: [w.id, w.cveId, w.title, ...w.software, ...(w.devices ?? [])].filter(Boolean).join(" "),
      })),
    [weaknesses, severities]
  )

  const columns = useMemo<ColumnDef<(typeof rows)[number]>[]>(
    () => [
      {
        accessorKey: "severity",
        header: "Severity",
        cell: ({ row }) => <SeverityBadge severity={row.original.severity} score={row.original.cvssScore} />,
        sortingFn: (a, b) => {
          const rank = { critical: 4, high: 3, medium: 2, low: 1, none: 0 }
          return rank[a.original.severity] - rank[b.original.severity] || (a.original.cvssScore ?? 0) - (b.original.cvssScore ?? 0)
        },
      },
      {
        accessorKey: "id",
        header: "Vulnerability",
        cell: ({ row }) => (
          <div className="min-w-[220px] max-w-[480px]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-medium">{row.original.id}</span>
              {row.original.cveId && row.original.cveId !== row.original.id && (
                <span className="font-mono text-xs text-muted-foreground">{row.original.cveId}</span>
              )}
              {row.original.knownExploited && <ExploitedBadge />}
            </div>
            <div className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{row.original.title}</div>
          </div>
        ),
      },
      {
        accessorKey: "source",
        header: "Type",
        cell: ({ row }) => <span className="text-sm">{SOURCE_LABELS[row.original.source]}</span>,
      },
      {
        accessorKey: "software",
        header: "Affected software",
        cell: ({ row }) => (
          <span className="line-clamp-2 max-w-[260px] text-sm">
            {row.original.software.slice(0, 3).join(", ")}
            {row.original.software.length > 3 && ` +${row.original.software.length - 3}`}
          </span>
        ),
      },
      {
        id: "deviceNames",
        accessorFn: (row) => (row.devices ?? []).join(", "),
        header: "Device name",
        cell: ({ row }) => {
          const devices = row.original.devices ?? []
          return (
            <span className="line-clamp-2 max-w-[220px] text-sm" title={devices.join(", ")}>
              {devices.slice(0, 2).join(", ")}
              {devices.length > 2 && <span className="text-muted-foreground">{` +${devices.length - 2} more`}</span>}
            </span>
          )
        },
      },
      {
        accessorKey: "deviceCount",
        header: "Devices",
        cell: ({ row }) => <span className="tabular-nums">{row.original.deviceCount}</span>,
      },
      {
        accessorKey: "fixedIn",
        header: "Fix",
        cell: ({ row }) => <span className="text-sm text-muted-foreground">{row.original.fixedIn ?? "No fix yet"}</span>,
      },
      {
        accessorKey: "firstSeenAt",
        header: "First seen",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-sm text-muted-foreground">
            {formatDistanceToNow(new Date(row.original.firstSeenAt), { addSuffix: true })}
          </span>
        ),
      },
      // Hidden search column (DataTable's searchKey filters on it)
      { accessorKey: "search", header: "", enableHiding: false, cell: () => null, size: 0 },
    ],
    []
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SeverityFilter value={severities} onChange={onSeveritiesChange} counts={totals} />
        {capped && (
          <p className="text-xs text-muted-foreground">
            Showing the {shown.toLocaleString()} highest-scoring of {total.toLocaleString()} - export or narrow by searching
          </p>
        )}
      </div>
    <DataTable
      columns={columns}
      data={rows}
      loading={loading}
      getRowId={(row) => row.id}
      onRowClick={(row) => onSelect(row.id)}
      searchKey="search"
      searchPlaceholder="Search CVE, title, software or device..."
      state={{ columnVisibility: { search: false } }}
      enableSorting
      enableExport
      emptyState={
        <div className="py-12 text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-green-600/60" />
          <h3 className="mt-3 font-semibold">No open vulnerabilities</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {severities.length > 0 ? "Nothing at this severity." : "Devices report their inventory on agent 1.12.0+, matched after each feed sync."}
          </p>
        </div>
      }
    />
    </div>
  )
}
