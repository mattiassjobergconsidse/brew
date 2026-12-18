// Repository hygiene: the owner's photos of the physical game (docs/images/) are
// copyrighted reference material and must never be committed (PLAN.md §8).
import { execFileSync } from "node:child_process";
import { fail, ROOT } from "./lib.mjs";

let tracked = "";
try {
  tracked = execFileSync("git", ["ls-files", "--", "docs/images"], {
    cwd: ROOT,
    encoding: "utf8",
  }).trim();
} catch {
  console.warn("⚠ git not available; skipping the docs/images check (it always runs in CI)");
  process.exit(0);
}
if (tracked) fail("Copyrighted reference photos are tracked by git", tracked.split("\n"));
console.log("✔ Repo hygiene: nothing under docs/images/ is tracked");
