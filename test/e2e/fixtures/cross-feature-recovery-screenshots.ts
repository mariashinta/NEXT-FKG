import { mkdir } from "node:fs/promises";
import type { Page } from "@playwright/test";

export async function captureRecoveryState(page: Page, name: string): Promise<void> {
  if (process.env.PLAYWRIGHT_CAPTURE_TMP !== "1") return;

  await mkdir("tmp", { recursive: true });
  await page.screenshot({ path: `tmp/FE-S5-03-${name}.png`, fullPage: true });
}
