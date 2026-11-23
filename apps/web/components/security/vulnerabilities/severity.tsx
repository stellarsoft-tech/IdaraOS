"use client"

import { Flame } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { SEVERITY_LABELS } from "@/lib/security/vulnerabilities"
import type { VulnerabilitySeverity } from "@/lib/db/schema/security-vulnerabilities"

/** Severity colours, shared by badges, cards and filters */
export const SEVERITY_STYLES: Record<VulnerabilitySeverity, { badge: string; dot: string; text: string }> = {
  critical: {
    badge: "border-red-300 bg-red-100 text-red-800 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300",
    dot: "bg-red-600",
    text: "text-red-700 dark:text-red-400",
  },
  high: {
    badge: "border-orange-300 bg-orange-100 text-orange-800 dark:border-orange-800 dark:bg-orange-950/50 dark:text-orange-300",
    dot: "bg-orange-500",
    text: "text-orange-700 dark:text-orange-400",
  },
  medium: {
    badge: "border-amber-300 bg-amber-100 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
    dot: "bg-amber-400",
    text: "text-amber-700 dark:text-amber-400",
  },
  low: {
    badge: "border-sky-300 bg-sky-100 text-sky-800 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-300",
    dot: "bg-sky-500",
    text: "text-sky-700 dark:text-sky-400",
  },
  none: {
    badge: "border-border bg-muted text-muted-foreground",
    dot: "bg-muted-foreground/50",
    text: "text-muted-foreground",
  },
}

export const SEVERITY_FILTERS: VulnerabilitySeverity[] = ["critical", "high", "medium", "low"]

export function SeverityBadge({ severity, score }: { severity: VulnerabilitySeverity; score?: number | null }) {
  return (
    <Badge variant="outline" className={`gap-1 whitespace-nowrap font-medium ${SEVERITY_STYLES[severity].badge}`}>
      {SEVERITY_LABELS[severity]}
      {score != null && <span className="font-normal opacity-80">{score.toFixed(1)}</span>}
    </Badge>
  )
}

export function ExploitedBadge() {
  return (
    <Badge
      variant="outline"
      className="gap-1 whitespace-nowrap border-red-400 text-red-700 dark:text-red-400"
      title="Listed in CISA's Known Exploited Vulnerabilities catalog - attackers are using it"
    >
      <Flame className="h-3 w-3" /> Exploited
    </Badge>
  )
}

/** Toggle buttons to filter a list by severity (empty selection = all) */
export function SeverityFilter({
  value,
  onChange,
  counts,
}: {
  value: VulnerabilitySeverity[]
  onChange: (next: VulnerabilitySeverity[]) => void
  counts?: Partial<Record<VulnerabilitySeverity, number>>
}) {
  const toggle = (s: VulnerabilitySeverity) => onChange(value.includes(s) ? value.filter((v) => v !== s) : [...value, s])
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by severity">
      {SEVERITY_FILTERS.map((s) => {
        const active = value.includes(s)
        return (
          <Button
            key={s}
            type="button"
            size="sm"
            variant={active ? "secondary" : "outline"}
            aria-pressed={active}
            onClick={() => toggle(s)}
            className="h-8 gap-1.5"
          >
            <span className={`h-2 w-2 rounded-full ${SEVERITY_STYLES[s].dot}`} />
            {SEVERITY_LABELS[s]}
            {counts?.[s] != null && <span className="text-muted-foreground">{counts[s]}</span>}
          </Button>
        )
      })}
    </div>
  )
}
