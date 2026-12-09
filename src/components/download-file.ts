/** Parse a safe attachment filename from a Content-Disposition header. */
export function parseDownloadFileName(
  contentDisposition: string | null,
  fallbackFileName: string,
): string {
  if (!contentDisposition) return fallbackFileName;

  const encodedMatch = contentDisposition.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);

  if (encodedMatch?.[1]) {
    try {
      const decoded = decodeURIComponent(encodedMatch[1].trim()).replaceAll(/[/\\]/g, "_");

      if (decoded.length > 0) return decoded;
    } catch {
      // Fall back to the ASCII filename parameter if percent-decoding fails.
    }
  }

  const plainMatch = contentDisposition.match(/filename\s*=\s*"?([^";]+)"?/i);
  const plainName = plainMatch?.[1]?.trim().replaceAll(/[/\\]/g, "_");

  return plainName && plainName.length > 0 ? plainName : fallbackFileName;
}

/** Trigger a browser download for a Blob and revoke its object URL shortly after. */
export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = objectUrl;
  anchor.download = fileName;
  anchor.style.display = "none";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL?.(objectUrl), 1000);
}
