import { startArchiveReconciler } from "@/server/archive";

export function registerNodeInstrumentation(): void {
  startArchiveReconciler();
}
