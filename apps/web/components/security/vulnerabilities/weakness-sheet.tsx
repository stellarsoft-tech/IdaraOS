"use client"

import Link from "next/link"
import { format, formatDistanceToNow } from "date-fns"
import { ExternalLink, Loader2 } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ExploitedBadge, SeverityBadge } from "@/components/security/vulnerabilities/severity"
import { useVulnerability } from "@/lib/api/security-vulnerabilities"

export function WeaknessSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { data, isLoading } = useVulnerability(id)
  const v = data?.vulnerability
  const open = data?.devices.filter((d) => d.status === "open") ?? []
  const fixed = data?.devices.filter((d) => d.status === "fixed") ?? []

  return (
    <Sheet open={!!id} onOpenChange={(next) => !next && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
        {isLoading || !v ? (
          <div className="flex justify-center py-12">
            {/* Radix requires a title for screen readers even while loading */}
            <SheetTitle className="sr-only">Loading vulnerability</SheetTitle>
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            <SheetHeader>
              <div className="flex flex-wrap items-center gap-2">
                <SeverityBadge severity={v.severity} score={v.cvssScore} />
                {v.knownExploited && <ExploitedBadge />}
              </div>
              <SheetTitle className="font-mono">{v.id}</SheetTitle>
              <SheetDescription>{v.title}</SheetDescription>
            </SheetHeader>

            <div className="mt-6 space-y-6 px-4 pb-6">
              <dl className="grid grid-cols-2 gap-4 text-sm">
                {v.cveId && v.cveId !== v.id && (
                  <div>
                    <dt className="text-xs text-muted-foreground">CVE</dt>
                    <dd className="font-mono">{v.cveId}</dd>
                  </div>
                )}
                {v.publishedAt && (
                  <div>
                    <dt className="text-xs text-muted-foreground">Published</dt>
                    <dd>{format(new Date(v.publishedAt), "d MMM yyyy")}</dd>
                  </div>
                )}
                {v.cvssVector && (
                  <div className="col-span-2">
                    <dt className="text-xs text-muted-foreground">CVSS vector</dt>
                    <dd className="break-all font-mono text-xs">{v.cvssVector}</dd>
                  </div>
                )}
                {v.knownExploited && v.kevDueDate && (
                  <div className="col-span-2">
                    <dt className="text-xs text-muted-foreground">CISA remediation due date</dt>
                    <dd>{v.kevDueDate}</dd>
                  </div>
                )}
              </dl>

              {v.description && <p className="whitespace-pre-line text-sm text-muted-foreground">{v.description}</p>}

              {v.referenceUrl && (
                <a
                  href={v.referenceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                >
                  View advisory <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}

              <section className="space-y-2">
                <h3 className="text-sm font-semibold">Exposed devices ({open.length})</h3>
                {open.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No device is exposed any more.</p>
                ) : (
                  <div className="rounded-lg border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Device</TableHead>
                          <TableHead>Software</TableHead>
                          <TableHead>Fix</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {open.map((d) => (
                          <TableRow key={d.id}>
                            <TableCell>
                              <Link
                                href={`/security/software-updates/devices/${d.deviceId}?tab=vulnerabilities`}
                                className="font-medium hover:underline"
                              >
                                {d.hostname}
                              </Link>
                              <div className="text-xs text-muted-foreground">
                                since {formatDistanceToNow(new Date(d.firstSeenAt), { addSuffix: true })}
                              </div>
                            </TableCell>
                            <TableCell className="text-sm">
                              {d.softwareName} <span className="text-muted-foreground">{d.softwareVersion}</span>
                              {d.location && <div className="truncate text-xs text-muted-foreground" title={d.location}>{d.location}</div>}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">{d.fixedIn ?? "No fix yet"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </section>

              {fixed.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-sm font-semibold">Fixed ({fixed.length})</h3>
                  <div className="flex flex-wrap gap-2">
                    {fixed.map((d) => (
                      <Badge key={d.id} variant="outline" className="border-green-400 text-green-700 dark:text-green-400">
                        {d.hostname}
                        {d.fixedAt && ` · ${formatDistanceToNow(new Date(d.fixedAt), { addSuffix: true })}`}
                      </Badge>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
