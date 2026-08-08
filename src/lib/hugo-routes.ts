export type HugoRouteKind = "blog" | "page" | "training";

export interface HugoRouteRecord {
  kind: HugoRouteKind;
  entryId: string;
  canonicalPath: string;
  routeParams: string;
  aliases: string[];
  draft: boolean;
  sourcePath: string;
}

export type HugoRouteManifest = HugoRouteRecord[];

export function isHugoRouteRecord(value: unknown): value is HugoRouteRecord {
  if (!value || typeof value !== "object") return false;
  const route = value as Partial<HugoRouteRecord>;
  return (
    (route.kind === "blog" || route.kind === "page" || route.kind === "training") &&
    typeof route.entryId === "string" &&
    typeof route.canonicalPath === "string" &&
    typeof route.routeParams === "string" &&
    Array.isArray(route.aliases) &&
    route.aliases.every((alias) => typeof alias === "string") &&
    typeof route.draft === "boolean" &&
    typeof route.sourcePath === "string"
  );
}

/** Validate imported JSON at the boundary so route generation cannot silently drift. */
export function parseHugoRouteManifest(value: unknown): HugoRouteManifest {
  if (!Array.isArray(value) || !value.every(isHugoRouteRecord)) {
    throw new TypeError("Invalid generated Hugo route manifest");
  }
  return value;
}

export function indexHugoRoutes(manifest: HugoRouteManifest): Map<string, HugoRouteRecord> {
  return new Map(manifest.map((route) => [`${route.kind}:${route.entryId}`, route]));
}
