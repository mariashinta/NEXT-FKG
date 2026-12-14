"use client";

import { useRouter } from "next/navigation";
import {
  createProgramAction,
  removeProgramAction,
  updateProgramAction,
} from "@/app/actions/program-studi";
import { ProgramStudiScreen } from "./program-studi-screen";
import type { ProgramStudiScreenProps } from "./program-studi-screen";

type ProgramStudiRouteProps = Omit<ProgramStudiScreenProps, "actions" | "onCommitted">;

export function ProgramStudiRoute(props: ProgramStudiRouteProps): React.JSX.Element {
  const router = useRouter();

  return (
    <ProgramStudiScreen
      {...props}
      actions={{
        create: createProgramAction,
        remove: removeProgramAction,
        update: updateProgramAction,
      }}
      onCommitted={() => router.refresh()}
    />
  );
}
