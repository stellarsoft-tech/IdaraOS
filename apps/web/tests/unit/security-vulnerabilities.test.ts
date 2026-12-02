import { describe, it, expect, vi } from "vitest"

// The feed module imports the DB client; these tests only exercise its pure parsers
vi.mock("@/lib/db", () => ({ db: {} }))

import {
  compareVersions,
  cvss3BaseScore,
  fixedVersionOf,
  isNonWindowsOnlyDescription,
  isVersionInRange,
  matchProduct,
  productVersion,
  maxSeverity,
  msrcOsProductArch,
  normalizeArch,
  parseCpe,
  parseWindowsBuild,
  severityFromCvss,
  severityFromLabel,
  severityFromMsrc,
  VULNERABILITY_PRODUCTS,
} from "../../lib/security/vulnerabilities"
import { fixedRevisionFor, nvdApiKeyFrom, nvdRangesFor, osvFixedVersion, osvSeverity } from "../../lib/security/vulnerability-feeds"

describe("severity scale", () => {
  it("bands CVSS scores into Critical / High / Medium / Low", () => {
    expect(severityFromCvss(10)).toBe("critical")
    expect(severityFromCvss(9.0)).toBe("critical")
    expect(severityFromCvss(8.9)).toBe("high")
    expect(severityFromCvss(7.0)).toBe("high")
    expect(severityFromCvss(6.9)).toBe("medium")
    expect(severityFromCvss(4.0)).toBe("medium")
    expect(severityFromCvss(3.9)).toBe("low")
    expect(severityFromCvss(0.1)).toBe("low")
    expect(severityFromCvss(0)).toBe("none")
    expect(severityFromCvss(null)).toBe("none")
  })

  it("maps Microsoft's ratings (Important = High, Moderate = Medium)", () => {
    expect(severityFromMsrc("Critical")).toBe("critical")
    expect(severityFromMsrc("Important")).toBe("high")
    expect(severityFromMsrc("Moderate")).toBe("medium")
    expect(severityFromMsrc("Low")).toBe("low")
    expect(severityFromMsrc(undefined)).toBe("none")
  })

  it("maps GitHub advisory labels (MODERATE = Medium)", () => {
    expect(severityFromLabel("CRITICAL")).toBe("critical")
    expect(severityFromLabel("HIGH")).toBe("high")
    expect(severityFromLabel("MODERATE")).toBe("medium")
    expect(severityFromLabel("LOW")).toBe("low")
    expect(severityFromLabel("whatever")).toBe("none")
  })

  it("keeps the worse of two severities", () => {
    expect(maxSeverity("medium", "critical")).toBe("critical")
    expect(maxSeverity("high", "low")).toBe("high")
  })
})

describe("cvss3BaseScore", () => {
  it("matches the CVSS 3.1 reference scores", () => {
    expect(cvss3BaseScore("CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H")).toBe(9.8)
    expect(cvss3BaseScore("CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H")).toBe(10)
    expect(cvss3BaseScore("CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N")).toBe(6.1)
    expect(cvss3BaseScore("CVSS:3.1/AV:L/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H")).toBe(7.8)
    expect(cvss3BaseScore("CVSS:3.0/AV:N/AC:H/PR:N/UI:N/S:U/C:L/I:N/A:N")).toBe(3.7)
    expect(cvss3BaseScore("CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:N")).toBe(0)
  })

  it("rejects anything that isn't a complete CVSS 3 vector", () => {
    expect(cvss3BaseScore("CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:H/VI:H/VA:H/SC:N/SI:N/SA:N")).toBeNull()
    expect(cvss3BaseScore("CVSS:3.1/AV:N/AC:L")).toBeNull()
    expect(cvss3BaseScore(null)).toBeNull()
  })
})

describe("versions", () => {
  it("compares dotted versions numerically", () => {
    expect(compareVersions("131.0.6778.86", "131.0.6778.108")).toBe(-1)
    expect(compareVersions("10.0.10", "10.0.2")).toBe(1)
    expect(compareVersions("0.81", "0.81.0.0")).toBe(0)
    expect(compareVersions("24.08", "24.07")).toBe(1)
    expect(compareVersions("ad 9.0.1", "9.0.1")).toBe(0)
    expect(compareVersions("6.2.11 (52389)", "6.2.11")).toBe(0)
    expect(compareVersions("1.0.0-beta", "1.0.0")).toBe(-1)
  })

  it("checks NVD-style ranges", () => {
    const range = { versionStartIncluding: "120.0", versionEndExcluding: "131.0.6778.86" }
    expect(isVersionInRange("130.0.1", range)).toBe(true)
    expect(isVersionInRange("131.0.6778.86", range)).toBe(false)
    expect(isVersionInRange("119.9", range)).toBe(false)
    expect(isVersionInRange("2.3", { versionEndIncluding: "2.3" })).toBe(true)
    expect(isVersionInRange("2.3", { versionStartExcluding: "2.3", versionEndIncluding: "3.0" })).toBe(false)
    expect(isVersionInRange("1.2.3", { versionExact: "1.2.3" })).toBe(true)
    expect(isVersionInRange("1.2.4", { versionExact: "1.2.3" })).toBe(false)
  })

  it("never matches an unbounded range or an unversioned app", () => {
    expect(isVersionInRange("1.0", {})).toBe(false)
    expect(isVersionInRange("", { versionEndExcluding: "2.0" })).toBe(false)
    expect(isVersionInRange("unknown", { versionEndExcluding: "2.0" })).toBe(false)
  })

  it("describes the fix", () => {
    expect(fixedVersionOf({ versionEndExcluding: "2.0" })).toBe("2.0")
    expect(fixedVersionOf({ versionEndIncluding: "1.9" })).toBe("Later than 1.9")
    expect(fixedVersionOf({ versionExact: "1.0" })).toBeNull()
  })
})

describe("product catalog", () => {
  it("recognises installed apps by display name", () => {
    expect(matchProduct("Google Chrome")).toBe("google-chrome")
    expect(matchProduct("Microsoft Edge")).toBe("microsoft-edge")
    expect(matchProduct("Mozilla Firefox (x64 en-US)")).toBe("mozilla-firefox")
    expect(matchProduct("Mozilla Firefox ESR (x64 en-US)")).toBe("mozilla-firefox-esr")
    expect(matchProduct("7-Zip 23.01 (x64)")).toBe("7-zip")
    expect(matchProduct("Node.js")).toBe("nodejs")
    expect(matchProduct("Node.js Jod via nvm-windows")).toBe("nodejs")
    expect(matchProduct("Git")).toBe("git")
    expect(matchProduct("FileZilla Server")).toBeNull()
    expect(matchProduct("Microsoft Edge WebView2 Runtime")).toBeNull()
    expect(matchProduct("Some Internal Tool")).toBeNull()
  })

  it("recognises the extended catalog without catching sub-components", () => {
    expect(matchProduct("Python 3.12.4 (64-bit)")).toBe("python")
    expect(matchProduct("Python 3.12.4 Core Interpreter (64-bit)")).toBeNull()
    expect(matchProduct("Python Launcher")).toBeNull()
    expect(matchProduct("Microsoft .NET Runtime - 8.0.11 (x64)")).toBe("dotnet")
    expect(matchProduct("Microsoft Windows Desktop Runtime - 8.0.11 (x64)")).toBe("dotnet")
    expect(matchProduct("Microsoft .NET SDK 8.0.404 (x64)")).toBeNull()
    expect(matchProduct("Microsoft ASP.NET Core 8.0.11 - Shared Framework (x64)")).toBe("aspnet-core")
    expect(matchProduct("Zoom Workplace (64-bit)")).toBe("zoom-workplace")
    expect(matchProduct("Zoom (64-bit)")).toBe("zoom")
    expect(matchProduct("Visual Studio Professional 2022")).toBe("visual-studio-2022")
    expect(matchProduct("Oracle VirtualBox 7.1.4")).toBe("virtualbox")
    expect(matchProduct("Signal 7.36.0")).toBe("signal")
    expect(matchProduct("Signal Hound Spike")).toBeNull()
  })

  it("reads the version from the name where DisplayVersion doesn't line up with NVD", () => {
    expect(productVersion("python", "Python 3.12.4 (64-bit)", "3.12.4150.0")).toBe("3.12.4")
    expect(productVersion("dotnet", "Microsoft .NET Runtime - 8.0.11 (x64)", "64.44.12345")).toBe("8.0.11")
    expect(productVersion("ruby", "Ruby 3.3.6-1-x64", "3.3.6-1")).toBe("3.3.6")
    // Products without versionFromName keep DisplayVersion
    expect(productVersion("google-chrome", "Google Chrome", "131.0.6778.86")).toBe("131.0.6778.86")
  })

  it("has unique keys and vendor:product CPEs", () => {
    const keys = VULNERABILITY_PRODUCTS.map((p) => p.key)
    expect(new Set(keys).size).toBe(keys.length)
    for (const p of VULNERABILITY_PRODUCTS) expect(p.cpe).toMatch(/^[^:]+:[^:]+$/)
  })

  it("parses CPE 2.3 strings", () => {
    expect(parseCpe("cpe:2.3:a:google:chrome:120.0.1:*:*:*:*:android:*:*")).toEqual({
      vendor: "google",
      product: "chrome",
      version: "120.0.1",
      targetSw: "android",
    })
    expect(parseCpe("not-a-cpe")).toBeNull()
  })
})

describe("non-Windows CVE filter", () => {
  it("drops CVEs whose description limits them to another OS", () => {
    expect(isNonWindowsOnlyDescription("Use after free in Payments in Google Chrome on Android prior to 149.0 allowed ...")).toBe(true)
    expect(isNonWindowsOnlyDescription("Use after free in Ozone in Google Chrome on Linux prior to 149.0 allowed ...")).toBe(true)
    expect(isNonWindowsOnlyDescription("Android apps can load web pages using the Custom Tabs feature.")).toBe(true)
    expect(isNonWindowsOnlyDescription("An attacker could spoof the address bar. *Note: This issue only affected Android operating systems.")).toBe(true)
  })

  it("keeps CVEs that apply to Windows or every platform", () => {
    expect(isNonWindowsOnlyDescription("Use after free in Browser in Google Chrome prior to 150.0 allowed a remote attacker ...")).toBe(false)
    expect(isNonWindowsOnlyDescription("Heap overflow in Google Chrome on Windows prior to 150.0 allowed ...")).toBe(false)
    expect(isNonWindowsOnlyDescription("This bug only affects Firefox on Windows. Other operating systems are unaffected.")).toBe(false)
    expect(isNonWindowsOnlyDescription("This only affects processors that support AVX2 but not ADX extensions")).toBe(false)
    expect(isNonWindowsOnlyDescription(null)).toBe(false)
  })
})

describe("windows builds", () => {
  it("parses build + UBR and normalises architecture", () => {
    expect(parseWindowsBuild("10.0.22631.4460")).toEqual({ major: 22631, revision: 4460 })
    expect(parseWindowsBuild("22631")).toBeNull()
    expect(normalizeArch("AMD64")).toBe("x64")
    expect(normalizeArch("ARM64")).toBe("arm64")
    expect(normalizeArch("x86")).toBe("x86")
    expect(normalizeArch(null)).toBeNull()
  })

  it("only treats Windows OS products as OS fixes", () => {
    expect(msrcOsProductArch("Windows 11 Version 23H2 for x64-based Systems")).toBe("x64")
    expect(msrcOsProductArch("Windows 11 Version 24H2 for ARM64-based Systems")).toBe("arm64")
    expect(msrcOsProductArch("Windows 10 Version 22H2 for 32-bit Systems")).toBe("x86")
    expect(msrcOsProductArch("Windows Server 2022 (Server Core installation)")).toBe("x64")
    expect(msrcOsProductArch("HEVC Video Extensions from Device Manufacturer on Windows 11 Version 23H2 for x64-based Systems")).toBeNull()
    expect(msrcOsProductArch("Microsoft Office LTSC 2024 for 64-bit editions")).toBeNull()
  })

  it("maps a fix to sibling releases that share a servicing branch", () => {
    // MSRC lists 22H2 + 23H2 together with only the 23H2 build - 22H2 shares the revision
    expect(fixedRevisionFor("10.0.22631.7652", 22621)).toEqual({ major: 22621, revision: 7652 })
    expect(fixedRevisionFor("10.0.22631.7652", 22631)).toEqual({ major: 22631, revision: 7652 })
    // Unrelated branch: no guess
    expect(fixedRevisionFor("10.0.22631.7652", 19045)).toBeNull()
    // Several builds listed: the regular (lowest) revision for that build
    expect(fixedRevisionFor("10.0.26100.9974; 10.0.26100.9911", 26100)).toEqual({ major: 26100, revision: 9911 })
    expect(fixedRevisionFor("not a build", 26100)).toBeNull()
  })
})

describe("NVD parsing", () => {
  const chrome = VULNERABILITY_PRODUCTS.find((p) => p.key === "google-chrome")!

  it("keeps vulnerable, Windows-applicable criteria for the product", () => {
    const ranges = nvdRangesFor(
      {
        id: "CVE-2026-0001",
        configurations: [
          {
            nodes: [
              {
                cpeMatch: [
                  { vulnerable: true, criteria: "cpe:2.3:a:google:chrome:*:*:*:*:*:*:*:*", versionEndExcluding: "131.0.6778.86" },
                  { vulnerable: true, criteria: "cpe:2.3:a:google:chrome:120.0.1:*:*:*:*:*:*:*" },
                  // Not vulnerable (platform), other product, Android build, unbounded: all skipped
                  { vulnerable: false, criteria: "cpe:2.3:o:microsoft:windows:-:*:*:*:*:*:*:*" },
                  { vulnerable: true, criteria: "cpe:2.3:a:mozilla:firefox:*:*:*:*:*:*:*:*", versionEndExcluding: "130" },
                  { vulnerable: true, criteria: "cpe:2.3:a:google:chrome:*:*:*:*:*:android:*:*", versionEndExcluding: "131" },
                  { vulnerable: true, criteria: "cpe:2.3:a:google:chrome:*:*:*:*:*:*:*:*" },
                ],
              },
            ],
          },
        ],
      },
      chrome
    )
    expect(ranges).toHaveLength(2)
    expect(ranges[0]).toMatchObject({ productKey: "google-chrome", versionEndExcluding: "131.0.6778.86", versionExact: null })
    expect(ranges[1]).toMatchObject({ versionExact: "120.0.1" })
  })

  it("skips CVEs NVD tagged without a platform but that only affect another OS", () => {
    const ranges = nvdRangesFor(
      {
        id: "CVE-2026-0002",
        descriptions: [{ lang: "en", value: "Use after free in Payments in Google Chrome on Android prior to 149.0 allowed ..." }],
        configurations: [
          { nodes: [{ cpeMatch: [{ vulnerable: true, criteria: "cpe:2.3:a:google:chrome:*:*:*:*:*:*:*:*", versionEndExcluding: "149.0" }] }] },
        ],
      },
      chrome
    )
    expect(ranges).toHaveLength(0)
  })
})

describe("OSV parsing", () => {
  const advisory = {
    id: "GHSA-p6mc-m468-83gw",
    aliases: ["CVE-2020-8203"],
    severity: [{ type: "CVSS_V3", score: "CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:N/I:H/A:H" }],
    database_specific: { severity: "HIGH" },
    affected: [
      {
        package: { name: "lodash", ecosystem: "npm" },
        ranges: [{ type: "SEMVER", events: [{ introduced: "3.7.0" }, { fixed: "4.17.19" }] }],
      },
      {
        package: { name: "lodash-es", ecosystem: "npm" },
        ranges: [{ type: "SEMVER", events: [{ introduced: "0" }, { fixed: "4.17.20" }] }],
      },
    ],
  }

  it("uses GitHub's label, falling back to the computed CVSS score", () => {
    expect(osvSeverity(advisory)).toMatchObject({ severity: "high", score: 7.4 })
    expect(osvSeverity({ ...advisory, database_specific: {} }).severity).toBe("high")
    expect(osvSeverity({ id: "X" })).toEqual({ severity: "none", score: null, vector: null })
  })

  it("finds the fixed version for the matching package only", () => {
    expect(osvFixedVersion(advisory, { ecosystem: "npm", name: "lodash", version: "4.17.15" })).toBe("4.17.19")
    expect(osvFixedVersion(advisory, { ecosystem: "npm", name: "lodash-es", version: "4.17.15" })).toBe("4.17.20")
    expect(osvFixedVersion(advisory, { ecosystem: "npm", name: "other", version: "1.0.0" })).toBeNull()
  })
})

describe("nvdApiKeyFrom", () => {
  it("trims whitespace and quotes pasted around the key", () => {
    expect(nvdApiKeyFrom("  abc-123\n")).toBe("abc-123")
    expect(nvdApiKeyFrom('"abc-123"')).toBe("abc-123")
    expect(nvdApiKeyFrom("'abc-123' ")).toBe("abc-123")
  })
  it("treats empty values as no key", () => {
    expect(nvdApiKeyFrom(undefined)).toBeUndefined()
    expect(nvdApiKeyFrom("")).toBeUndefined()
    expect(nvdApiKeyFrom('  ""  ')).toBeUndefined()
  })
})
