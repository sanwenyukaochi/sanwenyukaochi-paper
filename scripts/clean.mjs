import { rmSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
for (const directory of ["dist", ".astro"]) {
  const target = resolve(root, directory);
  if (!target.startsWith(`${root}\\`) && !target.startsWith(`${root}/`)) {
    throw new Error(`Refusing to remove path outside the project: ${target}`);
  }
  rmSync(target, { recursive: true, force: true });
}
