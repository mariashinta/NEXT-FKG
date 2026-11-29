import { redirect } from "next/navigation";
import { z } from "zod";
import { semesterFiltersSchema } from "@/modules/master-data";
import { requireAdministrator } from "@/server/identity";
import {
  createSemesterAction,
  removeSemesterAction,
  setSemesterActiveAction,
  updateSemesterAction,
} from "@/app/actions/semester";
import { semesterDataService } from "@/server/master-data";
import { SemesterScreen } from "./semester-screen";

const queryValueSchema = z.union([z.string(), z.array(z.string())]).optional();

const semesterSearchParamsSchema = z
  .object({
    page: queryValueSchema.transform((value) => {
      const pageValue = Array.isArray(value) ? value.at(-1) : value;

      return pageValue === undefined ? 1 : Number(pageValue);
    }),
  })
  .strip();

type SemesterPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function SemesterPage({
  searchParams,
}: SemesterPageProps): Promise<React.JSX.Element> {
  const identity = await requireAdministrator();

  if (!identity.ok) {
    redirect("/login");
  }

  const query = semesterSearchParamsSchema.safeParse(await searchParams);

  const filters = semesterFiltersSchema.safeParse({
    page: query.success ? query.data.page : 1,
    limit: 25,
  });

  const page = filters.success ? filters.data.page : 1;
  const limit = 25;
  const result = await semesterDataService.list(identity.data, { page, limit });

  if (result.ok) {
    const lastPage = Math.max(1, Math.ceil(result.data.total / result.data.limit));

    if (page > lastPage) redirect(`/master-data/tahun-ajaran?page=${lastPage}`);
  }

  return (
    <SemesterScreen
      actions={{
        create: createSemesterAction,
        remove: removeSemesterAction,
        setActive: setSemesterActiveAction,
        update: updateSemesterAction,
      }}
      initialError={result.ok ? undefined : result.error.message}
      initialPage={
        result.ok
          ? { page: result.data.page, limit: result.data.limit, total: result.data.total }
          : { page, limit, total: 0 }
      }
      initialSemesters={result.ok ? result.data.items : []}
    />
  );
}
