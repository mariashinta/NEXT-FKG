import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const routeBundle = readFileSync(".next/dev/server/app/(dashboard)/dashboard/page.js", "utf8");

assert.doesNotMatch(routeBundle, /node_modules\/exceljs\//);
