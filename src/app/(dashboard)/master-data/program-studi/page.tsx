import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdministrator } from "@/server/identity";
import { programFiltersSchema } from "@/modules/master-data/schemas";
import { ProgramStudiScreen } from "./program-studi-screen";
import { programStudiFixtures } from "./program-studi-fixtures";

const queryValueSchema = z.union([z.string(), z.array(z.string())]).optional();

const programSearchParamsSchema = z
  .object({
    page: queryValueSchema.transform((value) => {
      const pageValue = Array.isArray(value) ? value.at(-1) : value;

      return pageValue === undefined ? 1 : Number(pageValue);
    }),
    search: queryValueSchema.transform((value) => (Array.isArray(value) ? value.at(-1) : value)),
    level: queryValueSchema.transform((value) => (Array.isArray(value) ? value.at(-1) : value)),
  })
  .strip();

type ProgramStudiPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ProgramStudiPage({
  searchParams,
}: ProgramStudiPageProps): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  const query = programSearchParamsSchema.safeParse(await searchParams);

  const filters = programFiltersSchema.safeParse({
    page: query.success ? query.data.page : 1,
    limit: 25,
    search: query.success ? query.data.search : undefined,
    level: query.success ? query.data.level : undefined,
  });

  const initialFilters = filters.success ? filters.data : programFiltersSchema.parse({});

  return (
    <ProgramStudiScreen
      initialLevel={initialFilters.level ?? ""}
      initialPage={initialFilters.page}
      initialPrograms={programStudiFixtures}
      initialSearch={initialFilters.search ?? ""}
    />
  );
}
