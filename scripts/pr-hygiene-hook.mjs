import { readFileSync } from "node:fs";

const policyPath = "docs/coding-standard/10-comments-commits-and-docs.md";

const policyDocument = (() => {
  try {
    return readFileSync(policyPath, "utf8");
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return "";
    }

    throw error;
  }
})();

const policyBlock = policyDocument.match(/```pr-hygiene\s*\n([\s\S]*?)\n```/u)?.[1];

if (!policyBlock) {
  process.exit(0);
}

const mode = process.argv[2];
const subjectRules = [];
const branchRules = [];
const dependabotBranchRules = [];
const forbiddenTerms = [];

for (const line of policyBlock.split("\n")) {
  const separator = line.indexOf(":");

  if (separator < 0) {
    continue;
  }

  const key = line.slice(0, separator).trim();
  const value = line.slice(separator + 1).trim();

  if (key === "branch") {
    branchRules.push(value);
  } else if (key === "dependabot-branch") {
    dependabotBranchRules.push(value);
  } else if (key === "commit-subject") {
    subjectRules.push(value);
  } else if (key === "forbidden") {
    forbiddenTerms.push(value);
  }
}

function compilePythonCompatiblePattern(pattern) {
  return new RegExp(pattern.replaceAll("(?P<", "(?<"), "u");
}

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

if (mode === "branch") {
  const branchName = process.argv[3] ?? "";

  if (
    branchRules.length > 0 &&
    ![...branchRules, ...dependabotBranchRules].some((pattern) =>
      compilePythonCompatiblePattern(pattern).test(branchName),
    )
  ) {
    fail(`Nama branch tidak memenuhi aturan pr-hygiene: ${branchName}`);
  }

  process.exit(0);
}

if (mode === "commit-msg") {
  const messagePath = process.argv[3];

  if (!messagePath) {
    fail("Path pesan commit wajib diberikan.");
  }

  const message = readFileSync(messagePath, "utf8");
  const subject = message.split(/\r?\n/u, 1)[0] ?? "";

  if ([...message].some((character) => character.charCodeAt(0) > 127)) {
    fail("Pesan commit hanya boleh berisi karakter ASCII.");
  }

  if (
    subjectRules.length > 0 &&
    !subjectRules.some((pattern) => compilePythonCompatiblePattern(pattern).test(subject))
  ) {
    fail("Baris subjek commit tidak memenuhi aturan pr-hygiene.");
  }

  for (const term of forbiddenTerms) {
    if (message.toLowerCase().includes(term.toLowerCase())) {
      fail(`Pesan commit memuat teks yang dilarang: ${term}`);
    }
  }

  process.exit(0);
}

fail("Mode hook pr-hygiene tidak dikenal.");
