import type { Content } from "./types.js";

// JSONB preserves data, not object-key insertion order. Ignore key order when comparing drafts.
export const signature = (title: string, content: Content) =>
  JSON.stringify([title, content], (_key, value: unknown) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(
          Object.entries(value).sort(([a], [b]) => a.localeCompare(b)),
        )
      : value,
  );
