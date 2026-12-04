import { classContextMock } from "@/modules/classes";
import { ClassFixtureProvider } from "./class-fixture-provider";

export default function ClassesLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClassFixtureProvider initialClasses={[classContextMock]}>{children}</ClassFixtureProvider>
  );
}
