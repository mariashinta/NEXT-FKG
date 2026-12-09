export const GENERATED_RESET_ROUTE_MARKER: string;

export type BuildPolicy = {
  appEnvironment: "local" | "test" | "production";
  testResetBuild: boolean;
  buildOutputDirectory: string;
  tsConfigPath: string;
};

export function resolveBuildPolicy(environment: Record<string, string | undefined>): BuildPolicy;

export function cleanupGeneratedResetRoute(options: { appRoot?: string; routeFile: string }): void;

export function cleanBuildStaging(options: {
  appRoot?: string;
  routeFile: string;
  buildOutputDirectory: string;
}): void;

export function stageTestResetRoute(options: { routeDirectory: string; routeFile: string }): void;

export function verifyBuildManifests(options: {
  buildOutputDirectory: string;
  testResetBuild: boolean;
}): void;
