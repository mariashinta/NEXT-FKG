import { spawnSync } from "node:child_process";

const stagedResult = spawnSync(
  "git",
  ["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"],
  { encoding: "utf8" },
);

if (stagedResult.status !== 0) {
  process.stderr.write(stagedResult.stderr);
  process.exit(stagedResult.status ?? 1);
}

const stagedFiles = stagedResult.stdout.split("\0").filter(Boolean);

const codeExtensions = new Set([".js", ".jsx", ".mjs", ".ts", ".tsx"]);
const formatExtensions = new Set([...codeExtensions, ".css"]);
const stagedRoots = ["src/", "test/"];

const lintFilesByName = new Set([
  "next.config.ts",
  "vitest.config.ts",
  "playwright.config.ts",
  "oxlint.config.ts",
  "scripts/compose-config.ts",
  "scripts/compose-up.ts",
  "scripts/check-staged.mjs",
  "scripts/pr-hygiene-hook.mjs",
  "scripts/build-next.mjs",
]);

const formatFilesByName = new Set([
  ...lintFilesByName,
  "postcss.config.mjs",
  "package.json",
  "tsconfig.json",
  "tsconfig.test-build.json",
  ".oxfmtrc.json",
  ".claude/settings.json",
]);

const extensionOf = (filePath) => filePath.slice(filePath.lastIndexOf("."));
const isProjectSource = (filePath) => stagedRoots.some((root) => filePath.startsWith(root));

const formatFiles = stagedFiles.filter(
  (filePath) =>
    formatFilesByName.has(filePath) ||
    (isProjectSource(filePath) && formatExtensions.has(extensionOf(filePath))),
);

const lintFiles = stagedFiles.filter(
  (filePath) =>
    lintFilesByName.has(filePath) ||
    (isProjectSource(filePath) && codeExtensions.has(extensionOf(filePath))),
);

function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit" });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

if (formatFiles.length > 0) {
  run("node_modules/.bin/oxfmt", ["--check", ...formatFiles]);
}

if (lintFiles.length > 0) {
  run("node_modules/.bin/oxlint", lintFiles);
}
