import type {
  ResetControlReadResult,
  ResetRuntimeEnvironment,
  ResetTargetCheckResult,
  ResetTargetGateway,
} from "./reset-types";

export type MemoryResetGatewayOptions = {
  stackId?: string;
  databaseName?: string;
  controlStateMissing?: boolean;
  databaseMismatch?: boolean;
  authMismatch?: boolean;
  storageMismatch?: boolean;
  unavailableTarget?: "database" | "auth" | "storage";
};

export class MemoryResetGateway implements ResetTargetGateway {
  checksRun = 0;
  private readonly options: MemoryResetGatewayOptions;

  constructor(options: MemoryResetGatewayOptions = {}) {
    this.options = options;
  }

  async readControlState(_config: ResetRuntimeEnvironment): Promise<ResetControlReadResult> {
    this.checksRun += 1;

    if (this.options.unavailableTarget === "database") {
      return { status: "unavailable" };
    }

    if (this.options.controlStateMissing) {
      return { status: "uninitialized" };
    }

    return {
      status: "ok",
      stackId: this.options.stackId ?? "next-fkg-test-local",
      databaseName: this.options.databaseName ?? "postgres",
    };
  }

  async verifyDatabaseTargets(_config: ResetRuntimeEnvironment): Promise<ResetTargetCheckResult> {
    if (this.options.unavailableTarget === "database") return { status: "unavailable" };

    if (this.options.databaseMismatch) return { status: "mismatch" };

    return { status: "ok" };
  }

  async verifyAuthTarget(_config: ResetRuntimeEnvironment): Promise<ResetTargetCheckResult> {
    if (this.options.unavailableTarget === "auth") return { status: "unavailable" };

    if (this.options.authMismatch) return { status: "mismatch" };

    return { status: "ok" };
  }

  async verifyStorageTarget(_config: ResetRuntimeEnvironment): Promise<ResetTargetCheckResult> {
    if (this.options.unavailableTarget === "storage") return { status: "unavailable" };

    if (this.options.storageMismatch) return { status: "mismatch" };

    return { status: "ok" };
  }
}
