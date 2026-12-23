import { mock } from "node:test";
mock.timers.enable({ apis: ["Date"], now: Date.parse("3000-01-01") });
await import("../../../scripts/validation/check-dist.ts");
