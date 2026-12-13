import { expect, type Locator, type Page } from "@playwright/test";

type Rgba = { alpha: number; blue: number; green: number; red: number };

export type ContrastIssue = {
  background: string;
  color: string;
  fontSize: string;
  ratio: number;
  tag: string;
  text: string;
};

function parseRgba(value: string): Rgba | null {
  const match = /^rgba?\((\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})(?:,\s*([\d.]+))?\)$/.exec(value);

  if (!match) return null;

  const [, red, green, blue, alpha] = match;

  return {
    alpha: alpha === undefined ? 1 : Number(alpha),
    blue: Number(blue),
    green: Number(green),
    red: Number(red),
  };
}

function compositeOver(foreground: Rgba, background: Rgba): Rgba {
  const a = foreground.alpha;

  return {
    alpha: 1,
    blue: Math.round(foreground.blue * a + background.blue * (1 - a)),
    green: Math.round(foreground.green * a + background.green * (1 - a)),
    red: Math.round(foreground.red * a + background.red * (1 - a)),
  };
}

function linearChannel(channel: number): number {
  const normalized = channel / 255;

  return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(color: Rgba): number {
  return (
    0.2126 * linearChannel(color.red) +
    0.7152 * linearChannel(color.green) +
    0.0722 * linearChannel(color.blue)
  );
}

function contrastRatio(foreground: Rgba, background: Rgba): number {
  const fgLum = relativeLuminance(foreground);
  const bgLum = relativeLuminance(background);

  return (Math.max(fgLum, bgLum) + 0.05) / (Math.min(fgLum, bgLum) + 0.05);
}

export async function collectContrastIssues(page: Page): Promise<ContrastIssue[]> {
  const samples = await page.evaluate(() => {
    function findBackground(element: Element): string {
      let ancestor: Element | null = element;

      while (ancestor) {
        const bg = getComputedStyle(ancestor).backgroundColor;

        if (bg && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent") return bg;

        ancestor = ancestor.parentElement;
      }

      return "rgb(255, 255, 255)";
    }

    function isVisibleElement(element: Element): boolean {
      if (element.closest('[aria-hidden="true"]')) return false;

      const rect = element.getBoundingClientRect();

      if (rect.width <= 1 || rect.height <= 1) return false;

      const style = getComputedStyle(element);

      return style.visibility !== "hidden" && style.display !== "none" && style.opacity !== "0";
    }

    const collected: Array<{
      background: string;
      color: string;
      fontSize: string;
      tag: string;
      text: string;
    }> = [];

    const seen = new Set<Element>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let currentNode: Node | null;

    while ((currentNode = walker.nextNode())) {
      const text = currentNode.textContent?.trim();
      const element = currentNode.parentElement;

      if (!text || !element || seen.has(element)) continue;

      seen.add(element);

      if (!isVisibleElement(element)) continue;

      const style = getComputedStyle(element);

      collected.push({
        background: findBackground(element),
        color: style.color,
        fontSize: style.fontSize,
        tag: element.tagName.toLowerCase(),
        text: text.slice(0, 48),
      });
    }

    function collectPlaceholders(): void {
      const inputs = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
        "input:placeholder-shown, textarea:placeholder-shown",
      );

      for (const element of inputs) {
        if (!isVisibleElement(element) || !element.placeholder.trim()) continue;

        const style = getComputedStyle(element, "::placeholder");

        collected.push({
          background: findBackground(element),
          color: style.color,
          fontSize: style.fontSize,
          tag: element.tagName.toLowerCase(),
          text: element.placeholder.slice(0, 48),
        });
      }
    }

    collectPlaceholders();

    return collected;
  });

  const issues: ContrastIssue[] = [];

  for (const sample of samples) {
    const fg = parseRgba(sample.color);
    const bg = parseRgba(sample.background);

    if (!fg || !bg) continue;

    const compositedFg = fg.alpha < 1 ? compositeOver(fg, bg) : fg;
    const ratio = contrastRatio(compositedFg, bg);
    const minimum = Number.parseFloat(sample.fontSize) >= 24 ? 3.0 : 4.5;

    if (ratio < minimum) {
      issues.push({ ...sample, ratio });
    }
  }

  return issues;
}

export async function expectVisibleKeyboardOutline(locator: Locator, label: string): Promise<void> {
  await expect(locator, `${label} should be focused`).toBeFocused();

  const outline = await locator.evaluate((element) => {
    const style = getComputedStyle(element);

    return {
      outlineStyle: style.outlineStyle,
      outlineWidth: Number.parseFloat(style.outlineWidth),
    };
  });

  expect(outline.outlineStyle, `${label} outlineStyle`).not.toBe("none");
  expect(outline.outlineWidth, `${label} outlineWidth`).toBeGreaterThanOrEqual(2);
}
