import { readFileSync, rmSync } from "node:fs";

const root = new URL("../../", import.meta.url);

function running(command) {
  try {
    const lock = new URL(`.astro/${command}.json`, root);
    const { pid } = JSON.parse(readFileSync(lock, "utf8"));
    if (!Number.isSafeInteger(pid) || pid <= 0) throw Error(`Invalid Astro ${command} lock`);
    process.kill(pid, 0); // Check liveness without sending a signal.
    return true;
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ESRCH") return false;
    if (error.code === "EPERM") return true;
    throw error;
  }
}

if (running("preview")) {
  console.log("Keeping dist/ and .astro/ while Astro preview is running.");
} else {
  const dev = running("dev");
  rmSync(new URL("dist", root), { recursive: true, force: true });
  if (dev) console.log("Keeping .astro/ while Astro dev is running.");
  else rmSync(new URL(".astro", root), { recursive: true, force: true });
}
