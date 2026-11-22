import { archiveCompletenessSchema, archiveMutationSchema } from "./schemas";
import type { ArchiveCompleteness, ArchiveMutation } from "./types";

export function mockPendingMutation(requestId: string): ArchiveMutation {
  return archiveMutationSchema.parse({ status: "pending", requestId });
}

export function mockArchiveCompleteness(): ArchiveCompleteness {
  return archiveCompletenessSchema.parse({
    classCount: 0,
    dhkUploaded: 0,
    dhunUploaded: 0,
    completeClassCount: 0,
  });
}
