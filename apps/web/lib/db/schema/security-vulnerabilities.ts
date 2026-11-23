/**
 * Vulnerability management - Drizzle ORM table definitions
 *
 * Two halves:
 * - A GLOBAL vulnerability catalog synced from public feeds (no org_id - CVEs are the same for every
 *   tenant): Microsoft MSRC (Windows builds/KBs), NVD (version ranges for curated desktop apps), CISA KEV
 *   (known exploited) and OSV.dev (npm packages, cached per name@version).
 * - PER-ORG device data: the software inventory each IdaraOS Agent device reports, and the findings
 *   (device x vulnerability) the matcher derives from it, with open/fixed lifecycle.
 *
 * See lib/security/vulnerability-server.ts and docs in deployment/agent/README.md.
 */

import { pgTable, uuid, text, timestamp, index, integer, jsonb, boolean, real, uniqueIndex } from "drizzle-orm/pg-core"
import { relations } from "drizzle-orm"
import { organizations } from "./organizations"
import { softwareUpdateDevices } from "./security-software"

// ============================================================================
// ENUMS
// ============================================================================

export const vulnerabilitySeverityValues = ["critical", "high", "medium", "low", "none"] as const
export type VulnerabilitySeverity = (typeof vulnerabilitySeverityValues)[number]

export const vulnerabilitySourceValues = ["msrc", "nvd", "osv"] as const
export type VulnerabilitySource = (typeof vulnerabilitySourceValues)[number]

export const vulnerabilityFeedValues = ["msrc", "nvd", "kev", "osv"] as const
export type VulnerabilityFeed = (typeof vulnerabilityFeedValues)[number]

export const vulnerabilityFeedStatusValues = ["idle", "running", "ok", "error"] as const
export type VulnerabilityFeedStatus = (typeof vulnerabilityFeedStatusValues)[number]

/** Where an inventory row came from on the device */
export const deviceSoftwareSourceValues = ["registry", "appx", "node", "npm-global", "npm-project"] as const
export type DeviceSoftwareSource = (typeof deviceSoftwareSourceValues)[number]

export const deviceVulnerabilityStatusValues = ["open", "fixed"] as const
export type DeviceVulnerabilityStatus = (typeof deviceVulnerabilityStatusValues)[number]

// ============================================================================
// GLOBAL CATALOG
// ============================================================================

/**
 * One row per vulnerability: a CVE id (MSRC/NVD) or an OSV/GHSA advisory id (npm)
 */
export const vulnerabilities = pgTable(
  "security_vulnerabilities",
  {
    id: text("id").primaryKey(),
    // The CVE alias when `id` is an advisory id (GHSA-...); equals id for CVEs
    cveId: text("cve_id"),
    source: text("source", { enum: vulnerabilitySourceValues }).notNull(),
    title: text("title").notNull(),
    description: text("description"),
    severity: text("severity", { enum: vulnerabilitySeverityValues }).notNull().default("none"),
    cvssScore: real("cvss_score"),
    cvssVector: text("cvss_vector"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    modifiedAt: timestamp("modified_at", { withTimezone: true }),
    // CISA Known Exploited Vulnerabilities catalog
    knownExploited: boolean("known_exploited").notNull().default(false),
    kevDueDate: text("kev_due_date"),
    referenceUrl: text("reference_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_security_vulnerabilities_cve").on(table.cveId),
    index("idx_security_vulnerabilities_kev").on(table.knownExploited),
  ]
)

/**
 * Windows OS fixes from MSRC: a device on `buildMajor` with a revision (UBR) below `fixedRevision`
 * is missing the update `kb` and so is exposed to the vulnerability.
 */
export const vulnerabilityOsFixes = pgTable(
  "security_vulnerability_os_fixes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    vulnerabilityId: text("vulnerability_id")
      .notNull()
      .references(() => vulnerabilities.id, { onDelete: "cascade" }),
    // MSRC product name, e.g. "Windows 11 Version 23H2 for x64-based Systems"
    product: text("product").notNull(),
    arch: text("arch").notNull(),
    buildMajor: integer("build_major").notNull(),
    fixedRevision: integer("fixed_revision").notNull(),
    kb: text("kb"),
    // Microsoft's own rating for this product, mapped to our scale
    severity: text("severity", { enum: vulnerabilitySeverityValues }).notNull().default("none"),
    cvssScore: real("cvss_score"),
  },
  (table) => [
    uniqueIndex("uq_security_vulnerability_os_fixes").on(table.vulnerabilityId, table.product),
    index("idx_security_vulnerability_os_fixes_build").on(table.buildMajor, table.arch),
  ]
)

/**
 * Affected version ranges for curated desktop apps, from NVD CPE match criteria.
 * `productKey` is our catalog key (lib/security/vulnerabilities.ts VULNERABILITY_PRODUCTS).
 */
export const vulnerabilityAppRanges = pgTable(
  "security_vulnerability_app_ranges",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    vulnerabilityId: text("vulnerability_id")
      .notNull()
      .references(() => vulnerabilities.id, { onDelete: "cascade" }),
    productKey: text("product_key").notNull(),
    versionExact: text("version_exact"),
    versionStartIncluding: text("version_start_including"),
    versionStartExcluding: text("version_start_excluding"),
    versionEndIncluding: text("version_end_including"),
    versionEndExcluding: text("version_end_excluding"),
  },
  (table) => [
    index("idx_security_vulnerability_app_ranges_product").on(table.productKey),
    index("idx_security_vulnerability_app_ranges_vuln").on(table.vulnerabilityId),
  ]
)

/**
 * OSV.dev results cached per package version: which advisories affect ecosystem/name@version and the
 * first fixed version for each. Re-checked when stale.
 */
export const vulnerabilityPackageChecks = pgTable(
  "security_vulnerability_package_checks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ecosystem: text("ecosystem").notNull(),
    name: text("name").notNull(),
    version: text("version").notNull(),
    // [{ id: "GHSA-...", fixed: "4.17.21" | null }]
    advisories: jsonb("advisories").$type<Array<{ id: string; fixed: string | null }>>().notNull().default([]),
    checkedAt: timestamp("checked_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("uq_security_vulnerability_package_checks").on(table.ecosystem, table.name, table.version)]
)

/**
 * Sync bookkeeping per feed
 */
export const vulnerabilityFeeds = pgTable("security_vulnerability_feeds", {
  feed: text("feed", { enum: vulnerabilityFeedValues }).primaryKey(),
  status: text("status", { enum: vulnerabilityFeedStatusValues }).notNull().default("idle"),
  message: text("message"),
  // Feed-specific resume point (MSRC: last month id synced; NVD: last modified timestamp)
  cursor: text("cursor"),
  itemCount: integer("item_count").notNull().default(0),
  startedAt: timestamp("started_at", { withTimezone: true }),
  lastSuccessAt: timestamp("last_success_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

// ============================================================================
// PER-ORG DEVICE DATA
// ============================================================================

/**
 * Software inventory reported by a device. Replaced wholesale on each inventory upload.
 */
export const deviceSoftware = pgTable(
  "security_device_software",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    deviceId: uuid("device_id").notNull().references(() => softwareUpdateDevices.id, { onDelete: "cascade" }),
    source: text("source", { enum: deviceSoftwareSourceValues }).notNull(),
    name: text("name").notNull(),
    version: text("version").notNull().default(""),
    publisher: text("publisher"),
    // Curated product the matcher recognised (null = not tracked for CVEs yet)
    productKey: text("product_key"),
    // Package ecosystem for package sources (npm)
    ecosystem: text("ecosystem"),
    // Project folder the package came from (npm-project), or "" otherwise
    location: text("location").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("idx_security_device_software_device").on(table.deviceId),
    index("idx_security_device_software_org_product").on(table.orgId, table.productKey),
    index("idx_security_device_software_package").on(table.ecosystem, table.name, table.version),
  ]
)

/**
 * A vulnerability found on a device. Stays as history once fixed (status = fixed, fixedAt set) and
 * re-opens if the vulnerable software comes back.
 */
export const deviceVulnerabilities = pgTable(
  "security_device_vulnerabilities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
    deviceId: uuid("device_id").notNull().references(() => softwareUpdateDevices.id, { onDelete: "cascade" }),
    vulnerabilityId: text("vulnerability_id")
      .notNull()
      .references(() => vulnerabilities.id, { onDelete: "cascade" }),
    softwareName: text("software_name").notNull(),
    softwareVersion: text("software_version").notNull().default(""),
    location: text("location").notNull().default(""),
    // Remediation hint: "KB5126653" / "131.0.6778.86" / "4.17.21"
    fixedIn: text("fixed_in"),
    severity: text("severity", { enum: vulnerabilitySeverityValues }).notNull().default("none"),
    status: text("status", { enum: deviceVulnerabilityStatusValues }).notNull().default("open"),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    fixedAt: timestamp("fixed_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("uq_security_device_vulnerabilities").on(
      table.deviceId,
      table.vulnerabilityId,
      table.softwareName,
      table.location
    ),
    index("idx_security_device_vulnerabilities_org_status").on(table.orgId, table.status),
    index("idx_security_device_vulnerabilities_vuln").on(table.vulnerabilityId),
  ]
)

// ============================================================================
// RELATIONS
// ============================================================================

export const deviceSoftwareRelations = relations(deviceSoftware, ({ one }) => ({
  org: one(organizations, { fields: [deviceSoftware.orgId], references: [organizations.id] }),
  device: one(softwareUpdateDevices, { fields: [deviceSoftware.deviceId], references: [softwareUpdateDevices.id] }),
}))

export const deviceVulnerabilitiesRelations = relations(deviceVulnerabilities, ({ one }) => ({
  org: one(organizations, { fields: [deviceVulnerabilities.orgId], references: [organizations.id] }),
  device: one(softwareUpdateDevices, {
    fields: [deviceVulnerabilities.deviceId],
    references: [softwareUpdateDevices.id],
  }),
  vulnerability: one(vulnerabilities, {
    fields: [deviceVulnerabilities.vulnerabilityId],
    references: [vulnerabilities.id],
  }),
}))

// ============================================================================
// TYPES
// ============================================================================

export type Vulnerability = typeof vulnerabilities.$inferSelect
export type NewVulnerability = typeof vulnerabilities.$inferInsert
export type VulnerabilityOsFix = typeof vulnerabilityOsFixes.$inferSelect
export type VulnerabilityAppRange = typeof vulnerabilityAppRanges.$inferSelect
export type DeviceSoftware = typeof deviceSoftware.$inferSelect
export type NewDeviceSoftware = typeof deviceSoftware.$inferInsert
export type DeviceVulnerability = typeof deviceVulnerabilities.$inferSelect
