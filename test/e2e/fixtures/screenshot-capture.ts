import { mkdir } from "node:fs/promises";
import { expect, type Page } from "@playwright/test";

export async function captureScreenshot(page: Page, name: string): Promise<void> {
  const directory = process.env.PLAYWRIGHT_CAPTURE_DIR;

  if (!directory) return;

  await mkdir(directory, { recursive: true });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `${directory}/${name}.png`, fullPage: true });
}

export async function expectNoPageOverflow(page: Page): Promise<void> {
  const width = await page.evaluate(() => ({
    client: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));

  expect(width.scroll).toBeLessThanOrEqual(width.client + 1);
}
