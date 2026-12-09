import { describe, expect, it } from "vitest";
import { formatArchiveStatusLabel, formatArchiveTimestamp } from "@/modules/archive/client";

describe("Archive summary display helpers", () => {
  it("AC-AR-003.01 AC-AR-003.02 formats business statuses as Menunggu or Sudah Unggah", () => {
    expect(formatArchiveStatusLabel("menunggu")).toBe("Menunggu");
    expect(formatArchiveStatusLabel("sudah_unggah")).toBe("Sudah Unggah");
  });

  it("AC-AR-003.04 formats null or invalid timestamps with a dash marker and valid timestamps in Asia/Jakarta", () => {
    expect(formatArchiveTimestamp(null)).toBe("—");
    expect(formatArchiveTimestamp("not-a-timestamp")).toBe("—");
    expect(formatArchiveTimestamp("2026-12-09T04:30:00Z")).toBe("09 Des 2026, 11.30");
  });
});
