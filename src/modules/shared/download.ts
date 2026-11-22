export type Download = {
  contentType: string;
  fileName: string;
  bytes: Uint8Array;
};

export function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);

  return buffer;
}

export function csvDownload(fileName: string, rows: string): Download {
  return {
    contentType: "text/csv; charset=utf-8",
    fileName,
    bytes: new TextEncoder().encode(rows),
  };
}
