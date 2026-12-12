"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ClassChanges, ClassContext, ClassInput, ClassRecord, UUID } from "@/modules/classes";
import type { ClassCreationOptions } from "@/modules/master-data";
import type { Result } from "@/modules/shared";
import { ClassForm } from "./class-form";
import { classSecondaryButton } from "./class-patterns";

export type ClassInfoEditConfig = {
  loadOptions: (programId: UUID) => Promise<Result<ClassCreationOptions>>;
  options: ClassCreationOptions;
  update: (classId: UUID, changes: ClassChanges) => Promise<Result<ClassRecord>>;
};

export function ClassInfoEditButton({
  classItem,
  config,
}: {
  classItem: ClassContext;
  config: ClassInfoEditConfig;
}): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false);
  const router = useRouter();

  async function saveClass(input: ClassInput): Promise<Result<ClassRecord>> {
    const result = await config.update(classItem.id, {
      programId: input.programId,
      courseId: input.courseId,
      cohortYear: input.cohortYear,
    });

    if (result.ok) {
      setIsOpen(false);
      router.refresh();
    }

    return result;
  }

  return (
    <>
      <button className={classSecondaryButton} onClick={() => setIsOpen(true)} type="button">
        Ubah informasi
      </button>
      {isOpen ? (
        <ClassForm
          classItem={classItem}
          loadOptions={config.loadOptions}
          onCancel={() => setIsOpen(false)}
          onSave={saveClass}
          options={config.options}
        />
      ) : null}
    </>
  );
}
