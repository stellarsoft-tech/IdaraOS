"use client"

import { useMemo, useState } from "react"
import { Package } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DataTable, type ColumnDef } from "@/components/primitives/data-table"
import { SeverityBadge } from "@/components/security/vulnerabilities/severity"
import { useSoftwareInventory, type SoftwareInventoryRow } from "@/lib/api/security-vulnerabilities"
import type { VulnerabilitySeverity } from "@/lib/db/schema/security-vulnerabilities"

const RANK_TO_SEVERITY: VulnerabilitySeverity[] = ["none", "low", "medium", "high", "critical"]

export const SOURCE_LABELS: Record<SoftwareInventoryRow["source"], string> = {
  registry: "Installed app",
  appx: "Store app",
  node: "Node.js runtime",
  "npm-global": "npm (global)",
  "npm-project": "npm (project)",
}

type View = "apps" | "packages" | "vulnerable"

export function SoftwareInventoryTable() {
  const { data, isLoading } = useSoftwareInventory()
  const [view, setView] = useState<View>("apps")

  const rows = useMemo(() => {
    const all = data?.data ?? []
    if (view === "vulnerable") return all.filter((r) => r.openVulnerabilities > 0)
    if (view === "packages") return all.filter((r) => r.source === "npm-global" || r.source === "npm-project")
    return all.filter((r) => r.source !== "npm-global" && r.source !== "npm-project")
  }, [data, view])

  const columns = useMemo<ColumnDef<SoftwareInventoryRow>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Software",
        cell: ({ row }) => (
          <div className="min-w-[200px]">
            <div className="font-medium">{row.original.name}</div>
            {row.original.publisher && <div className="text-xs text-muted-foreground">{row.original.publisher}</div>}
          </div>
        ),
      },
      {
        accessorKey: "source",
        header: "Type",
        cell: ({ row }) => <span className="text-sm">{SOURCE_LABELS[row.original.source]}</span>,
      },
      {
        accessorKey: "versions",
        header: "Versions",
        cell: ({ row }) => {
          const versions = row.original.versions.filter(Boolean)
          return (
            <span className="line-clamp-2 max-w-[240px] font-mono text-xs">
              {versions.slice(0, 4).join(", ") || "-"}
              {versions.length > 4 && ` +${versions.length - 4}`}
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
        accessorKey: "openVulnerabilities",
        header: "Vulnerabilities",
        cell: ({ row }) =>
          row.original.openVulnerabilities > 0 ? (
            <div className="flex items-center gap-2">
              <SeverityBadge severity={RANK_TO_SEVERITY[row.original.worstRank]} />
              <span className="tabular-nums text-sm">{row.original.openVulnerabilities}</span>
            </div>
          ) : row.original.tracked ? (
            <span className="text-sm text-green-700 dark:text-green-400">None known</span>
          ) : (
            <Badge variant="outline" className="text-muted-foreground" title="Not in the tracked product catalog yet">
              Not tracked
            </Badge>
          ),
      },
    ],
    []
  )

  return (
    <div className="space-y-4">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Software view">
          {(
            [
              ["apps", "Apps & runtimes"],
              ["packages", "npm packages"],
              ["vulnerable", "Vulnerable only"],
            ] as Array<[View, string]>
          ).map(([key, label]) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant={view === key ? "secondary" : "outline"}
              aria-pressed={view === key}
              onClick={() => setView(key)}
              className="h-8"
            >
              {label}
            </Button>
          ))}
        </div>
    <DataTable
      columns={columns}
      data={rows}
      loading={isLoading}
      getRowId={(row) => `${row.source}|${row.name}`}
      searchKey="name"
      searchPlaceholder="Search software..."
      enableSorting
      enableExport
      emptyState={
        <div className="py-12 text-center">
          <Package className="mx-auto h-10 w-10 text-muted-foreground/50" />
          <h3 className="mt-3 font-semibold">No software reported</h3>
          <p className="mt-1 text-sm text-muted-foreground">Agent devices (1.12.0+) report their installed software at check-in.</p>
        </div>
      }
    />
    </div>
  )
}
