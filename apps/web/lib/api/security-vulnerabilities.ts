/**
 * Vulnerability management API client
 * React Query hooks for the Vulnerabilities page and the device Vulnerabilities tab
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import type {
  DeviceSoftwareSource,
  DeviceVulnerabilityStatus,
  VulnerabilityFeed,
  VulnerabilityFeedStatus,
  VulnerabilitySeverity,
  VulnerabilitySource,
} from "@/lib/db/schema/security-vulnerabilities"

// ============================================================================
// TYPES
// ============================================================================

type SeverityCounts = Record<VulnerabilitySeverity, number>

export interface VulnerabilityFeedState {
  feed: VulnerabilityFeed
  status: VulnerabilityFeedStatus
  message: string | null
  itemCount: number
  startedAt: string | null
  lastSuccessAt: string | null
}

export interface VulnerabilitySummary {
  weaknesses: SeverityCounts
  findings: SeverityCounts
  exposedDevices: number
  knownExploited: number
  devicesTotal: number
  devicesReporting: number
  fixedLast30Days: number
  feeds: VulnerabilityFeedState[]
}

export interface Weakness {
  id: string
  cveId: string | null
  source: VulnerabilitySource
  title: string
  severity: VulnerabilitySeverity
  cvssScore: number | null
  knownExploited: boolean
  publishedAt: string | null
  deviceCount: number
  /** Hostnames of the devices with this weakness open, A-Z */
  devices: string[]
  software: string[]
  fixedIn: string | null
  firstSeenAt: string
}

export interface VulnerabilityRecord {
  id: string
  cveId: string | null
  source: VulnerabilitySource
  title: string
  description: string | null
  severity: VulnerabilitySeverity
  cvssScore: number | null
  cvssVector: string | null
  publishedAt: string | null
  knownExploited: boolean
  kevDueDate: string | null
  referenceUrl: string | null
}

export interface WeaknessDetail {
  vulnerability: VulnerabilityRecord
  devices: Array<{
    id: string
    deviceId: string
    hostname: string
    softwareName: string
    softwareVersion: string
    location: string
    fixedIn: string | null
    severity: VulnerabilitySeverity
    status: DeviceVulnerabilityStatus
    firstSeenAt: string
    fixedAt: string | null
  }>
}

export interface SoftwareInventoryRow {
  name: string
  source: DeviceSoftwareSource
  publisher: string | null
  tracked: boolean
  versions: string[]
  deviceCount: number
  openVulnerabilities: number
  worstRank: number
}

export interface DeviceFinding {
  id: string
  vulnerabilityId: string
  title: string
  cvssScore: number | null
  knownExploited: boolean
  source: VulnerabilitySource
  referenceUrl: string | null
  softwareName: string
  softwareVersion: string
  location: string
  fixedIn: string | null
  severity: VulnerabilitySeverity
  status: DeviceVulnerabilityStatus
  firstSeenAt: string
  fixedAt: string | null
}

export interface DeviceVulnerabilityData {
  inventoryAt: string | null
  os: { build: string | null; displayVersion: string | null; arch: string | null; version: string | null }
  findings: DeviceFinding[]
  software: Array<{
    name: string
    version: string
    publisher: string | null
    source: DeviceSoftwareSource
    location: string
    tracked: boolean
  }>
}

// ============================================================================
// HELPERS
// ============================================================================

async function request<T>(url: string, init?: RequestInit, fallbackError = "Request failed"): Promise<T> {
  const res = await fetch(url, {
    ...init,
    cache: "no-store",
    headers: init?.body ? { "Content-Type": "application/json", ...init.headers } : init?.headers,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || fallbackError)
  }
  return res.json()
}

const keys = {
  overview: ["security-vulnerabilities"] as const,
  software: ["security-vulnerabilities-software"] as const,
  detail: (id: string) => ["security-vulnerability", id] as const,
  device: (id: string) => ["device-vulnerabilities", id] as const,
}

// ============================================================================
// HOOKS
// ============================================================================

/** Summary + open weaknesses. Polls faster while a feed sync is running. */
export function useVulnerabilities() {
  return useQuery({
    queryKey: keys.overview,
    queryFn: () =>
      request<{ summary: VulnerabilitySummary; weaknesses: Weakness[] }>(
        "/api/security/vulnerabilities",
        undefined,
        "Failed to fetch vulnerabilities"
      ),
    refetchInterval: (query) =>
      query.state.data?.summary.feeds.some((f) => f.status === "running") ? 5_000 : 60_000,
  })
}

export function useVulnerability(id: string | null) {
  return useQuery({
    queryKey: keys.detail(id ?? ""),
    queryFn: () =>
      request<WeaknessDetail>(`/api/security/vulnerabilities/${encodeURIComponent(id!)}`, undefined, "Failed to fetch the vulnerability"),
    enabled: !!id,
  })
}

export function useSoftwareInventory(enabled = true) {
  return useQuery({
    queryKey: keys.software,
    queryFn: () =>
      request<{ data: SoftwareInventoryRow[] }>("/api/security/vulnerabilities/software", undefined, "Failed to fetch software"),
    enabled,
  })
}

export function useDeviceVulnerabilities(deviceId: string) {
  return useQuery({
    queryKey: keys.device(deviceId),
    queryFn: () =>
      request<DeviceVulnerabilityData>(
        `/api/security/software-updates/devices/${deviceId}/vulnerabilities`,
        undefined,
        "Failed to fetch device vulnerabilities"
      ),
    enabled: !!deviceId,
  })
}

export function useSyncVulnerabilityFeeds() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => request<{ data: { started: boolean } }>("/api/security/vulnerabilities/sync", { method: "POST" }, "Failed to start the sync"),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.overview }),
  })
}
