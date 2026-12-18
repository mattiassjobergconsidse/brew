// Enforces the package dependency rule (PLAN.md §4):
//   engine ← content ← bots;  engine ← protocol ← net ← web
// Both package.json dependencies and actual import statements are checked.
import { join } from "node:path";
import { fail, listFiles, ROOT, read, rel, stripComments } from "./lib.mjs";

const ALLOWED = {
  "@brew/engine": [],
  "@brew/content": ["@brew/engine"],
  "@brew/bots": ["@brew/engine", "@brew/content"],
  "@brew/protocol": ["@brew/engine"],
  "@brew/net": ["@brew/engine", "@brew/protocol"],
  "@brew/web": ["@brew/engine", "@brew/content", "@brew/protocol", "@brew/net", "@brew/bots"],
};
// Tests only (*.test.ts, __tests__/), declared as devDependencies: the network runtimes'
// integration tests play real games with the base pack and bots.
const TEST_ALLOWED = {
  "@brew/net": ["@brew/content", "@brew/bots"],
};
const isTestFile = (file) => /\.test\.tsx?$/.test(file) || /[\\/]__tests__[\\/]/.test(file);

const DIRS = {
  "@brew/engine": "packages/engine",
  "@brew/content": "packages/content",
  "@brew/bots": "packages/bots",
  "@brew/protocol": "packages/protocol",
  "@brew/net": "packages/net",
  "@brew/web": "apps/web",
};

const problems = [];
const importRe =
  /(?:import|export)\s[^'"]*?from\s*["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)|import\s*["']([^"']+)["']/g;

for (const [pkg, dir] of Object.entries(DIRS)) {
  const manifest = JSON.parse(read(join(ROOT, dir, "package.json")));
  if (manifest.name !== pkg)
    problems.push(`${dir}/package.json is named ${manifest.name}, expected ${pkg}`);
  const runtime = Object.keys(manifest.dependencies ?? {}).filter((d) => d.startsWith("@brew/"));
  const dev = Object.keys(manifest.devDependencies ?? {}).filter((d) => d.startsWith("@brew/"));
  const declared = [...runtime, ...dev];
  const testOnly = TEST_ALLOWED[pkg] ?? [];
  for (const dep of runtime) {
    if (!ALLOWED[pkg].includes(dep))
      problems.push(`${pkg} must not depend on ${dep} (package.json)`);
  }
  for (const dep of dev) {
    if (!ALLOWED[pkg].includes(dep) && !testOnly.includes(dep))
      problems.push(`${pkg} must not depend on ${dep} (package.json devDependencies)`);
  }
  for (const file of listFiles(join(ROOT, dir, "src"), /\.(ts|tsx)$/)) {
    const src = stripComments(read(file));
    for (const m of src.matchAll(importRe)) {
      const spec = m[1] ?? m[2] ?? m[3] ?? "";
      if (spec.startsWith("@brew/")) {
        const target = spec.split("/").slice(0, 2).join("/");
        if (target === pkg) continue;
        const allowed =
          ALLOWED[pkg].includes(target) || (isTestFile(file) && testOnly.includes(target));
        if (!allowed) problems.push(`${rel(file)} imports ${target}, not allowed for ${pkg}`);
        else if (!declared.includes(target))
          problems.push(`${rel(file)} imports ${target} but ${pkg} does not declare it`);
      }
      if (/^(\.\.\/)+(packages|apps)\//.test(spec) || spec.includes("/packages/")) {
        problems.push(
          `${rel(file)} reaches into another package by path (${spec}); import "@brew/..." instead`,
        );
      }
    }
  }
}
if (problems.length) fail("Package boundary check failed", problems);
console.log("✔ Package boundaries respected");
