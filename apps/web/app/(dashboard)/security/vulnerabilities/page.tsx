"use client"

import { useState } from "react"
import { Bug } from "lucide-react"

import { PageShell } from "@/components/primitives/page-shell"
import { Protected } from "@/components/primitives/protected"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { VulnerabilityOverview } from "@/components/security/vulnerabilities/vulnerability-overview"
import { WeaknessesTable } from "@/components/security/vulnerabilities/weaknesses-table"
import { WeaknessSheet } from "@/components/security/vulnerabilities/weakness-sheet"
import { SoftwareInventoryTable } from "@/components/security/vulnerabilities/software-inventory-table"
import { useVulnerabilities } from "@/lib/api/security-vulnerabilities"
import { usePermission } from "@/lib/rbac/context"
import type { VulnerabilitySeverity } from "@/lib/db/schema/security-vulnerabilities"

export default function VulnerabilitiesPage() {
  const canEdit = usePermission("security.vulnerabilities", "edit")
  const { data, isLoading, error } = useVulnerabilities()
  const [tab, setTab] = useState("overview")
  const [severities, setSeverities] = useState<VulnerabilitySeverity[]>([])
  const [selected, setSelected] = useState<string | null>(null)

  const openSeverity = (severity: VulnerabilitySeverity) => {
    setSeverities([severity])
    setTab("weaknesses")
  }

  return (
    <Protected module="security.vulnerabilities" action="view" showDenied>
      <PageShell
        title="Vulnerabilities"
        icon={Bug}
        description="CVEs on agent devices: Windows updates, desktop apps and npm packages, rated Critical, High, Medium or Low"
      >
        {error ? (
          <p className="text-sm text-red-600">{error instanceof Error ? error.message : "Failed to load vulnerabilities"}</p>
        ) : isLoading || !data ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-28" />
              ))}
            </div>
            <Skeleton className="h-64 w-full" />
          </div>
        ) : (
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="weaknesses">
                Weaknesses ({Object.values(data.summary.weaknesses).reduce((sum, n) => sum + n, 0).toLocaleString()})
              </TabsTrigger>
              <TabsTrigger value="software">Software inventory</TabsTrigger>
            </TabsList>
            <TabsContent value="overview" className="mt-6">
              <VulnerabilityOverview summary={data.summary} canEdit={canEdit} onSelectSeverity={openSeverity} />
            </TabsContent>
            <TabsContent value="weaknesses" className="mt-6">
              <WeaknessesTable
                weaknesses={data.weaknesses}
                totals={data.summary.weaknesses}
                loading={isLoading}
                severities={severities}
                onSeveritiesChange={setSeverities}
                onSelect={setSelected}
              />
            </TabsContent>
            <TabsContent value="software" className="mt-6">
              {tab === "software" && <SoftwareInventoryTable />}
            </TabsContent>
          </Tabs>
        )}
        <WeaknessSheet id={selected} onClose={() => setSelected(null)} />
      </PageShell>
    </Protected>
  )
}
