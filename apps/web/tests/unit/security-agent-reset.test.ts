import { describe, expect, it, vi } from "vitest"

// agent-server imports the DB client; these tests only exercise the pure late-failure rule
vi.mock("@/lib/db", () => ({ db: {} }))

import { isLateResetFailure } from "../../lib/security/agent-server"

const now = new Date("2026-12-02T13:00:00Z")
const startedReset = {
  type: "action" as const,
  status: "succeeded" as const,
  payload: { actionKey: "reset-windows", name: "Reset Windows (remove everything)" },
  finishedAt: new Date("2026-12-02T12:59:00Z"),
}

describe("isLateResetFailure", () => {
  it("accepts a failure report for a reset that already reported started", () => {
    expect(isLateResetFailure(startedReset as never, { exitCode: 1 }, now)).toBe(true)
  })

  it("ignores success reports and missing exit codes (the duplicate 'initiated' report)", () => {
    expect(isLateResetFailure(startedReset as never, { exitCode: 0 }, now)).toBe(false)
    expect(isLateResetFailure(startedReset as never, { exitCode: null }, now)).toBe(false)
  })

  it("only applies to reset-windows action jobs that finished as succeeded", () => {
    const otherAction = { ...startedReset, payload: { actionKey: "collect-diagnostics" } }
    expect(isLateResetFailure(otherAction as never, { exitCode: 1 }, now)).toBe(false)
    expect(isLateResetFailure({ ...startedReset, type: "install" } as never, { exitCode: 1 }, now)).toBe(false)
    expect(isLateResetFailure({ ...startedReset, status: "failed" } as never, { exitCode: 1 }, now)).toBe(false)
    expect(isLateResetFailure({ ...startedReset, status: "sent" } as never, { exitCode: 1 }, now)).toBe(false)
  })

  it("stops accepting late failures after an hour", () => {
    const old = { ...startedReset, finishedAt: new Date("2026-12-02T11:59:00Z") }
    expect(isLateResetFailure(old as never, { exitCode: 1 }, now)).toBe(false)
  })
})
