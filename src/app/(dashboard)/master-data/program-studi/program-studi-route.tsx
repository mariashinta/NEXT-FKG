"use client";

import { useRouter } from "next/navigation";
import {
  createProgramAction,
  getProgramAction,
  getProgramListPageAction,
  removeProgramAction,
  updateProgramAction,
} from "@/app/actions/program-studi";
import type { ProgramStudiScreenActions, ProgramStudiScreenProps } from "./program-studi-screen";
import { ProgramStudiScreen } from "./program-studi-screen";
import { programListNavigationHref } from "./program-studi-list-utils";

type ProgramStudiRouteProps = Omit<ProgramStudiScreenProps, "actions">;

export function ProgramStudiRoute(props: ProgramStudiRouteProps): React.JSX.Element {
  const router = useRouter();

  const actions: ProgramStudiScreenActions = {
    get: getProgramAction,
    async save(program, input) {
      const result = program
        ? await updateProgramAction(program.id, input)
        : await createProgramAction(input);

      if (result.ok && !program) {
        const page = await getProgramListPageAction(result.data.id);

        const href = programListNavigationHref(
          {
            page: props.initialPage ?? 1,
            search: props.initialSearch ?? "",
            level: props.initialLevel ?? "",
          },
          page.ok
            ? { page: page.data, search: "", level: "" }
            : { page: 1, search: result.data.code, level: "" },
        );

        if (href) router.replace(href, { scroll: false });
      }

      return result;
    },
    remove: removeProgramAction,
  };

  return <ProgramStudiScreen {...props} actions={actions} />;
}
