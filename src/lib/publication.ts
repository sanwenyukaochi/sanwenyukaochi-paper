// ISO dates without an explicit offset always refer to UTC, including local previews.
export function utcDate(value: string | Date) {
  if (value instanceof Date) {
    if (!Number.isFinite(value.valueOf())) throw Error("Invalid date");
    return new Date(value);
  }
  if (
    !/^\d{4}-\d{2}-\d{2}(?:T(?:[01]\d|2[0-3]):\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.test(
      value,
    )
  )
    throw Error("Expected an ISO 8601 date: " + value);
  const day = value.slice(0, 10);
  if (new Date(day).toISOString().slice(0, 10) !== day) throw Error("Invalid date: " + day);
  const result = new Date(
    value.includes("T") && !/(Z|[+-]\d{2}:?\d{2})$/.test(value) ? value + "Z" : value,
  );
  if (Number.isNaN(+result)) throw Error("Invalid time: " + value);
  return result;
}

export function isPublished(
  entry: { id: string; collection: string; data: { date?: Date; draft?: boolean } },
  now: Date,
) {
  const { id, collection, data } = entry;
  if (collection === "blog" && !id.startsWith("release/")) return false;
  return !id.split("/").includes("draft") && !data.draft && (!data.date || data.date <= now);
}

export function formatDate(date: Date, short = false) {
  return date.toLocaleDateString("en-US", {
    timeZone: "UTC",
    dateStyle: short ? "medium" : "long",
  });
}
