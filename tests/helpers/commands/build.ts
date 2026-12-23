import { buildSite } from "../../../scripts/build/build.ts";
await buildSite(new Date(process.argv[2]));
