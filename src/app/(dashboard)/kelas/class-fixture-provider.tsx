"use client";

import { createContext, useContext, useState } from "react";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import type { ClassContext } from "@/modules/classes";

type ClassFixtureContextValue = {
  classes: ClassContext[];
  setClasses: Dispatch<SetStateAction<ClassContext[]>>;
};

const ClassFixtureContext = createContext<ClassFixtureContextValue | null>(null);

export function ClassFixtureProvider({
  children,
  initialClasses,
}: {
  children: ReactNode;
  initialClasses: ClassContext[];
}): React.JSX.Element {
  const [classes, setClasses] = useState(initialClasses);

  return (
    <ClassFixtureContext.Provider value={{ classes, setClasses }}>
      {children}
    </ClassFixtureContext.Provider>
  );
}

export function useClassFixtures(): ClassFixtureContextValue {
  const context = useContext(ClassFixtureContext);

  if (!context) {
    throw new Error("ClassFixtureProvider is required to read class fixtures.");
  }

  return context;
}
