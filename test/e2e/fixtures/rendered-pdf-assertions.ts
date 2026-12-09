import { expect, type Locator } from "@playwright/test";
import { inflateSync } from "node:zlib";

interface PngHeader {
  width: number;
  height: number;
  bytesPerPixel: number;
}

interface DecodedPngImage {
  width: number;
  height: number;
  bytesPerPixel: number;
  pixels: Uint8Array;
}

interface ParsedPngChunks {
  width: number;
  height: number;
  bytesPerPixel: number;
  idatChunks: Buffer[];
}

interface InteriorPixelSummary {
  opaquePixels: number;
  whiteBackgroundPixels: number;
  darkInkPixels: number;
}

interface PixelColor {
  red: number;
  green: number;
  blue: number;
  alpha: number;
}

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

function paethPredictor(left: number, up: number, upLeft: number): number {
  const initial = left + up - upLeft;
  const distLeft = Math.abs(initial - left);
  const distUp = Math.abs(initial - up);
  const distUpLeft = Math.abs(initial - upLeft);

  if (distLeft <= distUp && distLeft <= distUpLeft) return left;

  if (distUp <= distUpLeft) return up;

  return upLeft;
}

function unfilterByte(
  filterType: number,
  rawByte: number,
  left: number,
  up: number,
  upLeft: number,
): number {
  if (filterType === 0) return rawByte;

  if (filterType === 1) return (rawByte + left) & 0xff;

  if (filterType === 2) return (rawByte + up) & 0xff;

  if (filterType === 3) return (rawByte + ((left + up) >> 1)) & 0xff;

  if (filterType === 4) return (rawByte + paethPredictor(left, up, upLeft)) & 0xff;

  throw new Error(`Unsupported PNG scanline filter type: ${filterType}`);
}

function readByteOrZero(buffer: Uint8Array, condition: boolean, index: number): number {
  return condition ? (buffer[index] ?? 0) : 0;
}

function unfilterScanline(
  inflated: Buffer,
  pixels: Uint8Array,
  y: number,
  stride: number,
  bytesPerPixel: number,
): void {
  const scanlineStart = y * (stride + 1);
  const filterType = inflated[scanlineStart] ?? 0;
  const rowStart = y * stride;

  for (let x = 0; x < stride; x += 1) {
    const rawByte = inflated[scanlineStart + 1 + x] ?? 0;
    const hasLeft = x >= bytesPerPixel;
    const hasUp = y > 0;
    const left = readByteOrZero(pixels, hasLeft, rowStart + x - bytesPerPixel);
    const up = readByteOrZero(pixels, hasUp, rowStart - stride + x);
    const upLeft = readByteOrZero(pixels, hasUp && hasLeft, rowStart - stride + x - bytesPerPixel);

    pixels[rowStart + x] = unfilterByte(filterType, rawByte, left, up, upLeft);
  }
}

function unfilterPngRows(
  inflated: Buffer,
  width: number,
  height: number,
  bytesPerPixel: number,
): Uint8Array {
  const stride = width * bytesPerPixel;
  const pixels = new Uint8Array(height * stride);

  for (let y = 0; y < height; y += 1) {
    unfilterScanline(inflated, pixels, y, stride, bytesPerPixel);
  }

  return pixels;
}

function assertPngSignature(pngBytes: Buffer): void {
  for (const [index, expectedByte] of PNG_SIGNATURE.entries()) {
    if (pngBytes[index] !== expectedByte) {
      throw new Error("Expected valid PNG signature in rendered PDF screenshot.");
    }
  }
}

function readIhdrHeader(pngBytes: Buffer, dataStart: number): PngHeader {
  const width = pngBytes.readUInt32BE(dataStart);
  const height = pngBytes.readUInt32BE(dataStart + 4);
  const bitDepth = pngBytes[dataStart + 8] ?? 0;
  const colorType = pngBytes[dataStart + 9] ?? 0;

  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6)) {
    throw new Error(`Unsupported PNG format bitDepth=${bitDepth}, colorType=${colorType}.`);
  }

  return { width, height, bytesPerPixel: colorType === 6 ? 4 : 3 };
}

function parsePngChunks(pngBytes: Buffer): ParsedPngChunks {
  assertPngSignature(pngBytes);

  let offset = PNG_SIGNATURE.length;
  let header = { width: 0, height: 0, bytesPerPixel: 0 };
  const idatChunks: Buffer[] = [];

  while (offset + 8 <= pngBytes.length) {
    const length = pngBytes.readUInt32BE(offset);
    const chunkType = pngBytes.subarray(offset + 4, offset + 8).toString("ascii");
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;

    if (chunkType === "IHDR") {
      header = readIhdrHeader(pngBytes, dataStart);
    } else if (chunkType === "IDAT") {
      idatChunks.push(pngBytes.subarray(dataStart, dataEnd));
    } else if (chunkType === "IEND") {
      break;
    }

    offset = dataEnd + 4;
  }

  return { ...header, idatChunks };
}

function decodePngScreenshot(pngBytes: Buffer): DecodedPngImage {
  const { width, height, bytesPerPixel, idatChunks } = parsePngChunks(pngBytes);

  if (width <= 0 || height <= 0 || bytesPerPixel <= 0 || idatChunks.length === 0) {
    throw new Error("Incomplete PNG image data in rendered PDF screenshot.");
  }

  const inflated = inflateSync(Buffer.concat(idatChunks));
  const pixels = unfilterPngRows(inflated, width, height, bytesPerPixel);

  return { width, height, bytesPerPixel, pixels };
}

function readPixelAt(image: DecodedPngImage, offset: number): PixelColor {
  const red = image.pixels[offset] ?? 0;
  const green = image.pixels[offset + 1] ?? 0;
  const blue = image.pixels[offset + 2] ?? 0;
  const alpha = image.bytesPerPixel === 4 ? (image.pixels[offset + 3] ?? 255) : 255;

  return { red, green, blue, alpha };
}

function classifyPixel(pixel: PixelColor, summary: InteriorPixelSummary): void {
  if (pixel.alpha < 128) return;

  summary.opaquePixels += 1;

  if (pixel.red >= 230 && pixel.green >= 230 && pixel.blue >= 230) {
    summary.whiteBackgroundPixels += 1;
  } else if (pixel.red < 140 && pixel.green < 140 && pixel.blue < 140) {
    summary.darkInkPixels += 1;
  }
}

function summarizeInteriorPixels(image: DecodedPngImage): InteriorPixelSummary {
  const margin = Math.min(6, Math.floor(Math.min(image.width, image.height) / 6));
  const stride = image.width * image.bytesPerPixel;

  const summary: InteriorPixelSummary = {
    opaquePixels: 0,
    whiteBackgroundPixels: 0,
    darkInkPixels: 0,
  };

  for (let y = margin; y < image.height - margin; y += 1) {
    const rowStart = y * stride;

    for (let x = margin; x < image.width - margin; x += 1) {
      classifyPixel(readPixelAt(image, rowStart + x * image.bytesPerPixel), summary);
    }
  }

  return summary;
}

/** Verify an accessible rendered PDF canvas is visibly painted with background and ink pixels. */
export async function verifyRenderedPdfPageCanvas(pageLocator: Locator): Promise<void> {
  await expect(pageLocator).toBeVisible();

  const canvasDimensions = await pageLocator.evaluate((element) => {
    if (!(element instanceof HTMLCanvasElement)) {
      return null;
    }

    return { width: element.width, height: element.height };
  });

  expect(canvasDimensions).not.toBeNull();
  expect(canvasDimensions?.width ?? 0).toBeGreaterThan(100);
  expect(canvasDimensions?.height ?? 0).toBeGreaterThan(50);

  const screenshot = await pageLocator.screenshot();
  const decoded = decodePngScreenshot(screenshot);
  const summary = summarizeInteriorPixels(decoded);

  expect(decoded.width).toBeGreaterThan(120);
  expect(decoded.height).toBeGreaterThan(50);
  expect(summary.opaquePixels).toBeGreaterThan(5_000);
  expect(summary.whiteBackgroundPixels).toBeGreaterThan(summary.opaquePixels * 0.5);
  expect(summary.darkInkPixels).toBeGreaterThan(40);
}
