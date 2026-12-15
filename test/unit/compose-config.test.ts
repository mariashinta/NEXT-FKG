import { describe, expect, it } from "vitest";
import { seaweedfsConfigRoot } from "../../scripts/compose-config";

describe("seaweedfsConfigRoot", () => {
  it("converts Windows paths for the WSL localhost TCP endpoint", () => {
    let receivedPath: string | undefined;

    const root = seaweedfsConfigRoot(
      "win32",
      "tcp://localhost:2375",
      "C:/repo/.local/seaweedfs",
      (windowsPath) => {
        receivedPath = windowsPath;

        return "/mnt/c/repo/.local/seaweedfs\n";
      },
    );

    expect(receivedPath).toBe("C:/repo/.local/seaweedfs");
    expect(root).toBe("/mnt/c/repo/.local/seaweedfs");
  });

  it("converts Windows paths for the WSL loopback TCP endpoint", () => {
    let receivedPath: string | undefined;

    const root = seaweedfsConfigRoot(
      "win32",
      "tcp://127.0.0.1:2375",
      "C:/repo/.local/seaweedfs",
      (windowsPath) => {
        receivedPath = windowsPath;

        return "/mnt/c/repo/.local/seaweedfs";
      },
    );

    expect(receivedPath).toBe("C:/repo/.local/seaweedfs");
    expect(root).toBe("/mnt/c/repo/.local/seaweedfs");
  });

  it("keeps the default path for other Docker contexts", () => {
    let conversionCalled = false;

    const npipeRoot = seaweedfsConfigRoot(
      "win32",
      "npipe:////./pipe/dockerDesktopLinuxEngine",
      "C:/repo/.local/seaweedfs",
      () => {
        conversionCalled = true;

        return "/mnt/c/repo/.local/seaweedfs";
      },
    );

    const missingHostRoot = seaweedfsConfigRoot("win32", null, "C:/repo/.local/seaweedfs", () => {
      conversionCalled = true;

      return "/mnt/c/repo/.local/seaweedfs";
    });

    expect(conversionCalled).toBe(false);
    expect(npipeRoot).toBeUndefined();
    expect(missingHostRoot).toBeUndefined();
  });

  it("keeps the default path on non-Windows platforms", () => {
    let conversionCalled = false;

    const root = seaweedfsConfigRoot(
      "linux",
      "tcp://localhost:2375",
      "/repo/.local/seaweedfs",
      () => {
        conversionCalled = true;

        return "/mnt/c/repo/.local/seaweedfs";
      },
    );

    expect(conversionCalled).toBe(false);
    expect(root).toBeUndefined();
  });

  it("throws when WSL conversion returns a non-POSIX path", () => {
    expect(() =>
      seaweedfsConfigRoot(
        "win32",
        "tcp://localhost:2375",
        "C:/repo/.local/seaweedfs",
        () => "C:/repo/.local/seaweedfs",
      ),
    ).toThrow("WSL returned an invalid SeaweedFS config path: C:/repo/.local/seaweedfs");
  });
});
