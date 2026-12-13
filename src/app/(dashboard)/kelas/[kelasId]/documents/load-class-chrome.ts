import "server-only";

import { classCreationOptionsAction, updateClassInfoAction } from "@/app/actions/classes";
import type { ClassContext, UUID } from "@/modules/classes";
import type { Administrator } from "@/modules/identity";
import { classesDataService } from "@/server/classes";
import { courseDataService } from "@/server/master-data";
import type { ClassInfoEditConfig } from "../../class-info-edit-button";

export type ClassDocumentChrome = {
  classItem: ClassContext | null;
  edit: ClassInfoEditConfig | null;
};

export async function loadClassDocumentChrome(
  administrator: Administrator,
  classId: UUID,
): Promise<ClassDocumentChrome> {
  const classResult = await classesDataService.getClassContext(administrator, classId);

  if (!classResult.ok) return { classItem: null, edit: null };

  const classItem = classResult.data;

  const optionsResult = await courseDataService.classCreationOptions(administrator, {
    programId: classItem.programId,
  });

  if (!optionsResult.ok) return { classItem, edit: null };

  return {
    classItem,
    edit: {
      loadOptions: classCreationOptionsAction,
      options: optionsResult.data,
      update: updateClassInfoAction,
    },
  };
}
