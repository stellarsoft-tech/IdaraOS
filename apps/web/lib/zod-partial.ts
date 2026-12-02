import { z } from "zod"

/**
 * `schema.partial()` for update (PATCH) bodies.
 *
 * zod 4 applies `.default()` values even inside optional fields, so a plain `.partial()` of a
 * create schema would fill every omitted field with its default - and the update would quietly
 * reset those columns. This strips the top-level defaults first, so omitted fields stay
 * `undefined` (the zod 3 behaviour the update handlers rely on).
 */
export function partialUpdate<T extends z.ZodRawShape>(schema: z.ZodObject<T>) {
  const partial = schema.partial()
  const withoutDefaults: Record<string, z.ZodType> = {}
  for (const [key, field] of Object.entries(schema.shape)) {
    if (field instanceof z.ZodDefault) withoutDefaults[key] = (field.unwrap() as z.ZodType).optional()
  }
  return partial.extend(withoutDefaults) as unknown as typeof partial
}
