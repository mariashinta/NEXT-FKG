import type { Administrator } from "@/modules/identity";
import type { Result } from "@/modules/shared";

type MasterDataActionRunnerDependencies = {
  requireAdministrator: () => Promise<Result<Administrator>>;
  revalidatePath: (path: string) => void;
  pagePath: string;
};

/** Wrap a master-data Server Action with origin/admin checks and path revalidation on success. */
export function createMasterDataActionRunner({
  requireAdministrator,
  revalidatePath,
  pagePath,
}: MasterDataActionRunnerDependencies) {
  return async function withAdministrator<T>(
    operation: (administrator: Administrator) => Promise<Result<T>>,
  ): Promise<Result<T>> {
    const identity = await requireAdministrator();

    if (!identity.ok) return { ok: false, error: identity.error };

    const result = await operation(identity.data);

    if (result.ok) revalidatePath(pagePath);

    return result;
  };
}
