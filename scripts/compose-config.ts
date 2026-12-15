const wslDockerEndpoints = new Set(["tcp://127.0.0.1:2375", "tcp://localhost:2375"]);

export function seaweedfsConfigRoot(
  platform: string,
  dockerHost: string | null,
  windowsConfigRoot: string,
  convertPath: (windowsPath: string) => string,
): string | undefined {
  if (platform !== "win32" || dockerHost === null || !wslDockerEndpoints.has(dockerHost)) {
    return undefined;
  }

  const linuxConfigRoot = convertPath(windowsConfigRoot).trim();

  if (!linuxConfigRoot.startsWith("/")) {
    throw new Error(`WSL returned an invalid SeaweedFS config path: ${linuxConfigRoot}`);
  }

  return linuxConfigRoot;
}
