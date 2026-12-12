"use client";

import { useEffect, useRef, useState } from "react";
import type { UUID } from "@/modules/classes";
import type { ClassCreationOptions } from "@/modules/master-data";
import type { Result } from "@/modules/shared";

type CourseOptionsState = {
  programId: string;
  status: "ready" | "loading" | "error";
  courses: ClassCreationOptions["courses"];
  error?: string;
};

export type CourseOptionsController = {
  courses: ClassCreationOptions["courses"];
  isLoading: boolean;
  error?: string;
  changeProgram: (programId: string) => void;
  retry: () => void;
};

export function useCourseOptions(
  selectedProgramId: string,
  initialProgramId: string,
  loadOptions: (programId: UUID) => Promise<Result<ClassCreationOptions>>,
  clearCourse: () => void,
): CourseOptionsController {
  const latestRequest = useRef(0);

  const [retryCount, setRetryCount] = useState(0);

  const [state, setState] = useState<CourseOptionsState>(() => ({
    programId: initialProgramId,
    status: initialProgramId ? "loading" : "ready",
    courses: [],
  }));

  useEffect(() => {
    const requestId = ++latestRequest.current;

    if (!selectedProgramId) return;

    void loadOptions(selectedProgramId)
      .then((result) => {
        if (requestId !== latestRequest.current) return;

        setState(
          result.ok
            ? {
                programId: selectedProgramId,
                status: "ready",
                courses: result.data.courses.filter(
                  (course) => course.programId === selectedProgramId,
                ),
              }
            : {
                programId: selectedProgramId,
                status: "error",
                courses: [],
                error: result.error.message,
              },
        );
      })
      .catch(() => {
        if (requestId === latestRequest.current) {
          setState({
            programId: selectedProgramId,
            status: "error",
            courses: [],
            error: "Mata Kuliah belum dapat dimuat. Coba lagi.",
          });
        }
      });

    return () => {
      latestRequest.current += 1;
    };
  }, [loadOptions, retryCount, selectedProgramId]);

  function changeProgram(programId: string): void {
    clearCourse();
    setState({ programId, status: programId ? "loading" : "ready", courses: [] });
  }

  function retry(): void {
    setState({ programId: selectedProgramId, status: "loading", courses: [] });
    setRetryCount((current) => current + 1);
  }

  const current = state.programId === selectedProgramId ? state : null;

  return {
    courses: current?.status === "ready" ? current.courses : [],
    isLoading: Boolean(selectedProgramId) && (current === null || current.status === "loading"),
    error: current?.status === "error" ? current.error : undefined,
    changeProgram,
    retry,
  };
}
