import { describe, expect, it } from "vitest"
import { z } from "zod"

import { partialUpdate } from "@/lib/zod-partial"

const createSchema = z.object({
  name: z.string().min(1),
  status: z.enum(["active", "inactive"]).default("active"),
  tags: z.array(z.string()).optional().default([]),
  notes: z.string().optional(),
})

describe("partialUpdate", () => {
  it("leaves omitted fields undefined instead of filling defaults", () => {
    // A plain .partial() in zod 4 would return { status: "active", tags: [] } here
    expect(partialUpdate(createSchema).parse({ name: "x" })).toEqual({ name: "x" })
    expect(partialUpdate(createSchema).parse({})).toEqual({})
  })

  it("still validates fields that are sent", () => {
    expect(partialUpdate(createSchema).parse({ status: "inactive", tags: ["a"] })).toEqual({ status: "inactive", tags: ["a"] })
    expect(partialUpdate(createSchema).safeParse({ status: "bogus" }).success).toBe(false)
    expect(partialUpdate(createSchema).safeParse({ name: "" }).success).toBe(false)
  })

  it("keeps the create schema's defaults intact", () => {
    expect(createSchema.parse({ name: "x" })).toEqual({ name: "x", status: "active", tags: [] })
  })
})
