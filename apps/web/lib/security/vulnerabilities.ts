/**
 * Vulnerability management - shared, pure helpers (no DB access; safe for client and server)
 *
 * - Severity: one Critical / High / Medium / Low scale across every source
 *     CVSS (NVD, OSV vectors):   9.0-10 Critical, 7.0-8.9 High, 4.0-6.9 Medium, 0.1-3.9 Low
 *     Microsoft (MSRC) ratings:  Critical, Important -> High, Moderate -> Medium, Low
 *     GitHub advisories (OSV):   CRITICAL, HIGH, MODERATE -> Medium, LOW
 * - Version comparison and NVD-style range checks for desktop apps
 * - The curated catalog of desktop apps we match against NVD (VULNERABILITY_PRODUCTS)
 * - Windows build parsing for MSRC matching
 */

import type { VulnerabilitySeverity } from "@/lib/db/schema/security-vulnerabilities"

// ============================================================================
// SEVERITY
// ============================================================================

export const SEVERITY_ORDER: Record<VulnerabilitySeverity, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
  none: 0,
}

export const SEVERITY_LABELS: Record<VulnerabilitySeverity, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
  none: "Unrated",
}

/** CVSS base score -> severity band (CVSS v3/v4 qualitative scale) */
export function severityFromCvss(score: number | null | undefined): VulnerabilitySeverity {
  if (score == null || Number.isNaN(score) || score <= 0) return "none"
  if (score >= 9) return "critical"
  if (score >= 7) return "high"
  if (score >= 4) return "medium"
  return "low"
}

/** Microsoft's MSRC "Max Severity Rating" -> our scale */
export function severityFromMsrc(rating: string | null | undefined): VulnerabilitySeverity {
  switch ((rating ?? "").trim().toLowerCase()) {
    case "critical":
      return "critical"
    case "important":
      return "high"
    case "moderate":
      return "medium"
    case "low":
      return "low"
    default:
      return "none"
  }
}

/** Textual advisory severity (GitHub/OSV database_specific.severity, NVD baseSeverity) -> our scale */
export function severityFromLabel(label: string | null | undefined): VulnerabilitySeverity {
  switch ((label ?? "").trim().toLowerCase()) {
    case "critical":
      return "critical"
    case "high":
    case "important":
      return "high"
    case "medium":
    case "moderate":
      return "medium"
    case "low":
      return "low"
    default:
      return "none"
  }
}

/** The more severe of two ratings */
export function maxSeverity(a: VulnerabilitySeverity, b: VulnerabilitySeverity): VulnerabilitySeverity {
  return SEVERITY_ORDER[a] >= SEVERITY_ORDER[b] ? a : b
}

// ============================================================================
// CVSS 3.x BASE SCORE (for OSV advisories that only carry a vector)
// ============================================================================

const CVSS3_WEIGHTS = {
  AV: { N: 0.85, A: 0.62, L: 0.55, P: 0.2 },
  AC: { L: 0.77, H: 0.44 },
  UI: { N: 0.85, R: 0.62 },
  CIA: { H: 0.56, L: 0.22, N: 0 },
} as const

/** CVSS 3.x "round up to one decimal" as defined by the spec */
function roundUp(value: number): number {
  const int = Math.round(value * 100000)
  return int % 10000 === 0 ? int / 100000 : (Math.floor(int / 10000) + 1) / 10
}

/**
 * Compute the CVSS 3.0/3.1 base score from a vector such as
 * "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H". Returns null for anything else.
 */
export function cvss3BaseScore(vector: string | null | undefined): number | null {
  if (!vector || !/^CVSS:3\.[01]\//.test(vector)) return null
  const metrics = new Map<string, string>()
  for (const part of vector.split("/").slice(1)) {
    const [key, value] = part.split(":")
    if (key && value) metrics.set(key, value)
  }
  const av = CVSS3_WEIGHTS.AV[metrics.get("AV") as keyof typeof CVSS3_WEIGHTS.AV]
  const ac = CVSS3_WEIGHTS.AC[metrics.get("AC") as keyof typeof CVSS3_WEIGHTS.AC]
  const ui = CVSS3_WEIGHTS.UI[metrics.get("UI") as keyof typeof CVSS3_WEIGHTS.UI]
  const scope = metrics.get("S")
  const prRaw = metrics.get("PR")
  const c = CVSS3_WEIGHTS.CIA[metrics.get("C") as keyof typeof CVSS3_WEIGHTS.CIA]
  const i = CVSS3_WEIGHTS.CIA[metrics.get("I") as keyof typeof CVSS3_WEIGHTS.CIA]
  const a = CVSS3_WEIGHTS.CIA[metrics.get("A") as keyof typeof CVSS3_WEIGHTS.CIA]
  if ([av, ac, ui, c, i, a].some((w) => w === undefined) || (scope !== "U" && scope !== "C")) return null
  const changed = scope === "C"
  const pr = prRaw === "N" ? 0.85 : prRaw === "L" ? (changed ? 0.68 : 0.62) : prRaw === "H" ? (changed ? 0.5 : 0.27) : undefined
  if (pr === undefined) return null

  const iss = 1 - (1 - c) * (1 - i) * (1 - a)
  const impact = changed ? 7.52 * (iss - 0.029) - 3.25 * Math.pow(iss - 0.02, 15) : 6.42 * iss
  if (impact <= 0) return 0
  const exploitability = 8.22 * av * ac * pr * ui
  return changed ? roundUp(Math.min(1.08 * (impact + exploitability), 10)) : roundUp(Math.min(impact + exploitability, 10))
}

// ============================================================================
// VERSIONS
// ============================================================================

/** Split a display version into comparable tokens: "ad 9.0.1 (x64)" -> ["9","0","1"] */
function versionTokens(version: string): string[] {
  const cleaned = version
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .trim()
    .replace(/^[^0-9]*/, "")
  return cleaned.split(/[.\-_+\s]+/).filter(Boolean)
}

/**
 * Compare two dotted versions numerically token by token ("10.0.2" > "10.0.10" is false). Missing
 * trailing tokens count as 0, so "0.81" equals "0.81.0.0". Returns -1, 0 or 1.
 */
export function compareVersions(a: string, b: string): number {
  const ta = versionTokens(a)
  const tb = versionTokens(b)
  const len = Math.max(ta.length, tb.length)
  for (let idx = 0; idx < len; idx++) {
    const x = ta[idx] ?? "0"
    const y = tb[idx] ?? "0"
    const xNum = /^\d+$/.test(x)
    const yNum = /^\d+$/.test(y)
    if (xNum && yNum) {
      const diff = Number(x) - Number(y)
      if (diff !== 0) return diff < 0 ? -1 : 1
    } else if (x !== y) {
      // A numeric token sorts after a pre-release label ("1.0.0" > "1.0.0-beta")
      if (xNum !== yNum) return xNum ? 1 : -1
      return x < y ? -1 : 1
    }
  }
  return 0
}

/** True when a version string has at least one numeric token we can compare */
export function isComparableVersion(version: string | null | undefined): boolean {
  return !!version && versionTokens(version).some((t) => /^\d+$/.test(t))
}

export interface VersionRange {
  versionExact?: string | null
  versionStartIncluding?: string | null
  versionStartExcluding?: string | null
  versionEndIncluding?: string | null
  versionEndExcluding?: string | null
}

/** NVD-style range check. A range with no bounds at all never matches (too broad to trust). */
export function isVersionInRange(version: string, range: VersionRange): boolean {
  if (!isComparableVersion(version)) return false
  if (range.versionExact) return compareVersions(version, range.versionExact) === 0
  const hasBound =
    !!range.versionStartIncluding ||
    !!range.versionStartExcluding ||
    !!range.versionEndIncluding ||
    !!range.versionEndExcluding
  if (!hasBound) return false
  if (range.versionStartIncluding && compareVersions(version, range.versionStartIncluding) < 0) return false
  if (range.versionStartExcluding && compareVersions(version, range.versionStartExcluding) <= 0) return false
  if (range.versionEndIncluding && compareVersions(version, range.versionEndIncluding) > 0) return false
  if (range.versionEndExcluding && compareVersions(version, range.versionEndExcluding) >= 0) return false
  return true
}

/** The version that fixes a range, for display ("131.0.6778.86", or "Later than 20.11.1") */
export function fixedVersionOf(range: VersionRange): string | null {
  if (range.versionEndExcluding) return range.versionEndExcluding
  if (range.versionEndIncluding) return `Later than ${range.versionEndIncluding}`
  return null
}

// ============================================================================
// CURATED DESKTOP APPS (matched against NVD)
// ============================================================================

export interface VulnerabilityProduct {
  /** Stable catalog key stored on inventory rows and app ranges */
  key: string
  label: string
  /** NVD CPE vendor:product */
  cpe: string
  /** Matches the installed app's display name */
  match: RegExp
  /** Display names to skip even when `match` hits */
  exclude?: RegExp
  /**
   * Read the version from the display name instead of DisplayVersion (first capture group), for apps
   * whose installer version doesn't line up with NVD - e.g. "Python 3.12.4 (64-bit)" is "3.12.4150.0"
   */
  versionFromName?: RegExp
}

/**
 * Desktop apps whose installed DisplayVersion lines up with NVD's version ranges. Add more here (and
 * they're picked up by the next NVD sync). Kept deliberately small so matches stay trustworthy.
 */
export const VULNERABILITY_PRODUCTS: VulnerabilityProduct[] = [
  { key: "google-chrome", label: "Google Chrome", cpe: "google:chrome", match: /^Google Chrome$/i },
  { key: "microsoft-edge", label: "Microsoft Edge", cpe: "microsoft:edge_chromium", match: /^Microsoft Edge$/i },
  { key: "mozilla-firefox", label: "Mozilla Firefox", cpe: "mozilla:firefox", match: /^Mozilla Firefox\b/i, exclude: /\bESR\b/i },
  { key: "mozilla-firefox-esr", label: "Mozilla Firefox ESR", cpe: "mozilla:firefox_esr", match: /^Mozilla Firefox ESR\b/i },
  { key: "mozilla-thunderbird", label: "Mozilla Thunderbird", cpe: "mozilla:thunderbird", match: /^Mozilla Thunderbird\b/i },
  { key: "7-zip", label: "7-Zip", cpe: "7-zip:7-zip", match: /^7-Zip\b/i },
  { key: "vlc", label: "VLC media player", cpe: "videolan:vlc_media_player", match: /^VLC media player\b/i },
  { key: "winrar", label: "WinRAR", cpe: "rarlab:winrar", match: /^WinRAR\b/i },
  { key: "putty", label: "PuTTY", cpe: "putty:putty", match: /^PuTTY\b/i },
  { key: "winscp", label: "WinSCP", cpe: "winscp:winscp", match: /^WinSCP\b/i },
  { key: "git", label: "Git for Windows", cpe: "git-scm:git", match: /^Git(\s+version\s+[\d.]+)?$/i },
  // "Node.js", and nvm-windows' registry entry "Node.js Jod via nvm-windows"
  { key: "nodejs", label: "Node.js", cpe: "nodejs:node.js", match: /^Node\.js\b/i, exclude: /Tools|Extension/i },
  { key: "vscode", label: "Visual Studio Code", cpe: "microsoft:visual_studio_code", match: /^Microsoft Visual Studio Code\b/i },
  { key: "acrobat-reader", label: "Adobe Acrobat Reader", cpe: "adobe:acrobat_reader_dc", match: /^Adobe Acrobat Reader\b/i },
  { key: "wireshark", label: "Wireshark", cpe: "wireshark:wireshark", match: /^Wireshark\b/i },
  { key: "keepass", label: "KeePass", cpe: "keepass:keepass", match: /^KeePass Password Safe\b/i },
  { key: "filezilla", label: "FileZilla Client", cpe: "filezilla-project:filezilla_client", match: /^FileZilla\b/i, exclude: /Server/i },
  { key: "teamviewer", label: "TeamViewer", cpe: "teamviewer:teamviewer", match: /^TeamViewer\b/i },
  { key: "anydesk", label: "AnyDesk", cpe: "anydesk:anydesk", match: /^AnyDesk\b/i },
  { key: "docker-desktop", label: "Docker Desktop", cpe: "docker:desktop", match: /^Docker Desktop$/i },
  { key: "openvpn", label: "OpenVPN", cpe: "openvpn:openvpn", match: /^OpenVPN \d/i },
  { key: "libreoffice", label: "LibreOffice", cpe: "libreoffice:libreoffice", match: /^LibreOffice \d/i },
  { key: "postgresql", label: "PostgreSQL", cpe: "postgresql:postgresql", match: /^PostgreSQL \d+/i },

  // Communication & remote access
  { key: "zoom-workplace", label: "Zoom Workplace", cpe: "zoom:workplace_desktop", match: /^Zoom Workplace\b/i },
  { key: "zoom", label: "Zoom", cpe: "zoom:meetings", match: /^Zoom(\s*\(\d{2}-bit\))?$/i },
  { key: "telegram", label: "Telegram Desktop", cpe: "telegram:telegram_desktop", match: /^Telegram Desktop\b/i },
  { key: "signal", label: "Signal", cpe: "signal:signal-desktop", match: /^Signal( \d[\d.]*)?$/i },
  { key: "rustdesk", label: "RustDesk", cpe: "rustdesk:rustdesk", match: /^RustDesk\b/i },
  { key: "cisco-secure-client", label: "Cisco Secure Client", cpe: "cisco:secure_client", match: /^Cisco (Secure Client|AnyConnect)\b/i },
  { key: "forticlient", label: "FortiClient", cpe: "fortinet:forticlient", match: /^FortiClient\b/i },
  { key: "globalprotect", label: "GlobalProtect", cpe: "paloaltonetworks:globalprotect", match: /^GlobalProtect$/i },

  // Browsers & documents
  { key: "opera", label: "Opera", cpe: "opera:opera_browser", match: /^Opera (Stable )?\d/i },
  { key: "foxit-reader", label: "Foxit PDF Reader", cpe: "foxit:pdf_reader", match: /^Foxit PDF Reader\b/i },
  { key: "sumatrapdf", label: "SumatraPDF", cpe: "sumatrapdfreader:sumatrapdf", match: /^SumatraPDF\b/i },
  { key: "calibre", label: "calibre", cpe: "calibre-ebook:calibre", match: /^calibre\b/i },
  { key: "itunes", label: "iTunes", cpe: "apple:itunes", match: /^iTunes$/i },

  // Media & graphics
  { key: "gimp", label: "GIMP", cpe: "gimp:gimp", match: /^GIMP \d/i },
  { key: "inkscape", label: "Inkscape", cpe: "inkscape:inkscape", match: /^Inkscape\b/i },
  { key: "audacity", label: "Audacity", cpe: "audacityteam:audacity", match: /^Audacity\b/i },
  { key: "greenshot", label: "Greenshot", cpe: "getgreenshot:greenshot", match: /^Greenshot\b/i },

  // Passwords
  { key: "keepassxc", label: "KeePassXC", cpe: "keepassxc:keepassxc", match: /^KeePassXC\b/i },
  { key: "bitwarden", label: "Bitwarden", cpe: "bitwarden:bitwarden", match: /^Bitwarden\b/i },

  // Developer tools & runtimes
  {
    key: "python",
    label: "Python",
    cpe: "python:python",
    // The bundle entry only ("Python 3.12.4 (64-bit)"), not its sub-components; DisplayVersion is "3.12.4150.0"
    match: /^Python \d+\.\d+\.\d+ \((64|32)-bit\)$/i,
    versionFromName: /^Python (\d+\.\d+\.\d+)/i,
  },
  { key: "ruby", label: "Ruby", cpe: "ruby-lang:ruby", match: /^Ruby \d+\.\d+\.\d+/i, versionFromName: /^Ruby (\d+\.\d+\.\d+)/i },
  { key: "go", label: "Go", cpe: "golang:go", match: /^Go Programming Language\b/i },
  {
    key: "dotnet",
    label: ".NET Runtime",
    cpe: "microsoft:.net",
    match: /^Microsoft (\.NET|Windows Desktop) Runtime - \d/i,
    versionFromName: /Runtime - (\d+\.\d+\.\d+)/i,
  },
  {
    key: "aspnet-core",
    label: "ASP.NET Core",
    cpe: "microsoft:asp.net_core",
    match: /^Microsoft ASP\.NET Core \d+\.\d+\.\d+ - Shared Framework\b/i,
    versionFromName: /ASP\.NET Core (\d+\.\d+\.\d+)/i,
  },
  { key: "powershell", label: "PowerShell 7", cpe: "microsoft:powershell", match: /^PowerShell 7\b/i },
  { key: "visual-studio-2022", label: "Visual Studio 2022", cpe: "microsoft:visual_studio_2022", match: /^Visual Studio (Community|Professional|Enterprise|Build Tools) 2022\b/i },
  { key: "ssms", label: "SQL Server Management Studio", cpe: "microsoft:sql_server_management_studio", match: /^(Microsoft )?SQL Server Management Studio\b/i },
  { key: "mysql-workbench", label: "MySQL Workbench", cpe: "oracle:mysql_workbench", match: /^MySQL Workbench \d/i },
  { key: "tortoisegit", label: "TortoiseGit", cpe: "tortoisegit:tortoisegit", match: /^TortoiseGit\b/i },
  { key: "tortoisesvn", label: "TortoiseSVN", cpe: "tortoisesvn:tortoisesvn", match: /^TortoiseSVN\b/i },
  { key: "xampp", label: "XAMPP", cpe: "apachefriends:xampp", match: /^XAMPP\b/i },
  { key: "tomcat", label: "Apache Tomcat", cpe: "apache:tomcat", match: /^Apache Tomcat\b/i },
  { key: "nmap", label: "Nmap", cpe: "nmap:nmap", match: /^Nmap\b/i },

  // Virtualisation
  { key: "virtualbox", label: "Oracle VirtualBox", cpe: "oracle:vm_virtualbox", match: /^Oracle (VM )?VirtualBox\b/i },
  { key: "vmware-workstation", label: "VMware Workstation", cpe: "vmware:workstation", match: /^VMware Workstation\b/i },
]

const PRODUCTS_BY_KEY = new Map(VULNERABILITY_PRODUCTS.map((p) => [p.key, p]))

/** Our catalog key for an installed app's display name, or null when we don't track it */
export function matchProduct(name: string): string | null {
  const trimmed = name.trim()
  for (const product of VULNERABILITY_PRODUCTS) {
    if (product.match.test(trimmed) && !(product.exclude && product.exclude.test(trimmed))) return product.key
  }
  return null
}

export function getProduct(key: string): VulnerabilityProduct | undefined {
  return PRODUCTS_BY_KEY.get(key)
}

/** The version to compare against NVD for an installed app of this product */
export function productVersion(productKey: string, name: string, version: string): string {
  const product = PRODUCTS_BY_KEY.get(productKey)
  const fromName = product?.versionFromName?.exec(name)?.[1]
  return fromName ?? version
}

/** Platforms (CPE target_sw) that never apply to a Windows desktop */
const NON_WINDOWS_TARGETS = new Set(["android", "iphone_os", "ios", "ipados", "macos", "mac_os_x", "mac_os", "linux"])

export interface CpeParts {
  vendor: string
  product: string
  version: string
  targetSw: string
}

/** Parse a CPE 2.3 formatted string ("cpe:2.3:a:google:chrome:*:*:*:*:*:*:*:*") */
export function parseCpe(cpe: string): CpeParts | null {
  const parts = cpe.split(":")
  if (parts.length < 6 || parts[0] !== "cpe" || parts[1] !== "2.3") return null
  return { vendor: parts[3], product: parts[4], version: parts[5], targetSw: parts[10] ?? "*" }
}

const OTHER_OS = String.raw`(?:Android|iOS|iPadOS|macOS|Mac OS(?: X)?|Mac|Linux|ChromeOS|Chrome OS)`
const NON_WINDOWS_ONLY = [
  // "This bug only affects Firefox for Android", "This vulnerability only affects Linux"
  new RegExp(String.raw`\b(?:only affects?|affects only|only affected)\b[^.]{0,80}\b${OTHER_OS}\b`, "i"),
  // "Android apps can load web pages using the Custom Tabs feature..."
  new RegExp(String.raw`^\s*${OTHER_OS}\b`, "i"),
  // Chrome's platform-specific wording: "... in Google Chrome on Android prior to ..."
  new RegExp(String.raw`\bin Google Chrome on ${OTHER_OS}\b`, "i"),
]

/**
 * True when an NVD description clearly limits the CVE to another OS. NVD often tags such CVEs with a
 * platform-less CPE (e.g. mozilla:firefox), which would otherwise match Windows desktops. Conservative:
 * any mention of Windows keeps the CVE.
 */
export function isNonWindowsOnlyDescription(description: string | null | undefined): boolean {
  if (!description || /\bWindows\b/i.test(description)) return false
  return NON_WINDOWS_ONLY.some((pattern) => pattern.test(description))
}

/** Whether a CPE's target platform could be a Windows desktop */
export function isWindowsApplicable(cpe: CpeParts): boolean {
  return !NON_WINDOWS_TARGETS.has(cpe.targetSw.toLowerCase())
}

// ============================================================================
// WINDOWS (MSRC)
// ============================================================================

/** "10.0.22631.4460" -> { major: 22631, revision: 4460 } */
export function parseWindowsBuild(build: string | null | undefined): { major: number; revision: number } | null {
  const match = /^10\.0\.(\d+)\.(\d+)$/.exec((build ?? "").trim())
  if (!match) return null
  return { major: Number(match[1]), revision: Number(match[2]) }
}

/** Normalise an architecture string ("AMD64", "64-bit", "x64-based", "ARM64") */
export function normalizeArch(arch: string | null | undefined): "x64" | "arm64" | "x86" | null {
  const value = (arch ?? "").toLowerCase()
  if (!value) return null
  if (value.includes("arm64") || value.includes("aarch64")) return "arm64"
  if (value.includes("x64") || value.includes("amd64") || value.includes("64-bit") || value.includes("x86_64")) return "x64"
  if (value.includes("x86") || value.includes("32-bit") || value.includes("i386")) return "x86"
  return null
}

/**
 * Whether an MSRC product name is a Windows client/server OS itself (not an app "on" Windows,
 * e.g. "HEVC Video Extensions ... on Windows 11"). Returns its architecture, or null to skip.
 */
export function msrcOsProductArch(product: string): "x64" | "arm64" | "x86" | null {
  if (!/^Windows (1[01]|Server)\b/.test(product)) return null
  if (/\bon\b/i.test(product)) return null
  if (/ARM64-based/i.test(product)) return "arm64"
  if (/x64-based/i.test(product)) return "x64"
  if (/32-bit/i.test(product)) return "x86"
  // Windows Server entries without an arch suffix are x64
  if (/^Windows Server/.test(product)) return "x64"
  return null
}
