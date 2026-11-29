import { randomUUID } from "node:crypto";
import postgres from "postgres";

export type SemesterPaginationFixture = {
  ids: string[];
  target: { startYear: number; endYear: number; term: "Ganjil" | "Genap" };
};

export type LastSemesterPageFixture = {
  ids: string[];
  target: { startYear: number; endYear: number; term: "Ganjil" };
  page: number;
  previousPage: number;
  remainingCount: number;
};

export async function createSemesterPaginationFixture(
  databaseUrl: string,
  userId: string,
): Promise<SemesterPaginationFixture> {
  const client = postgres(databaseUrl, { max: 1 });

  try {
    return await client.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${userId}, true)`;

      const existing = await transaction`
        SELECT DISTINCT tahun_mulai AS "startYear" FROM academic.tahun_ajaran
      `;

      const occupiedYears = new Set(existing.map((row) => Number(row.startYear)));
      const years: number[] = [];
      let startYear = 2500 + (Number.parseInt(randomUUID().slice(0, 4), 16) % 6500);

      while (years.length < 101) {
        if (startYear > 9997) startYear = 1900;

        if (!occupiedYears.has(startYear)) {
          years.push(startYear);
          occupiedYears.add(startYear);
        }

        startYear += 1;
      }

      const ids: string[] = [];

      for (const [index, year] of years.entries()) {
        const id = randomUUID();
        const term = index % 2 === 0 ? "Ganjil" : "Genap";
        await transaction`
          INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester, is_active)
          VALUES (${id}, ${year}, ${year + 1}, ${term}, false)
        `;
        ids.push(id);
      }

      const [target] = await transaction`
        SELECT tahun_mulai AS "startYear", tahun_selesai AS "endYear", semester AS term
        FROM academic.tahun_ajaran
        ORDER BY tahun_mulai DESC,
          CASE WHEN semester = 'Ganjil' THEN 0 ELSE 1 END,
          id ASC
        LIMIT 1 OFFSET 100
      `;

      if (!target) throw new Error("Could not find the 101st persisted semester.");

      return {
        ids,
        target: {
          startYear: Number(target.startYear),
          endYear: Number(target.endYear),
          term: target.term,
        },
      };
    });
  } finally {
    await client.end({ timeout: 5 });
  }
}

export async function createLastSemesterPageFixture(
  databaseUrl: string,
  userId: string,
): Promise<LastSemesterPageFixture> {
  const client = postgres(databaseUrl, { max: 1 });

  try {
    return await client.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${userId}, true)`;

      const [summary] = await transaction`
        SELECT count(*)::int AS total, min(tahun_mulai)::int AS minimum_year
        FROM academic.tahun_ajaran
      `;

      const total = Number(summary.total);
      const remainingCount = Math.max(25, Math.ceil(total / 25) * 25);
      const countToAdd = remainingCount + 1 - total;

      const rows = await transaction`
        SELECT DISTINCT tahun_mulai AS year FROM academic.tahun_ajaran
      `;

      const occupiedYears = new Set(rows.map((row) => Number(row.year)));
      const years: number[] = [];
      let year = Number(summary.minimum_year ?? 9998) - 1;

      while (years.length < countToAdd && year >= 1900) {
        if (!occupiedYears.has(year)) years.push(year);
        year -= 1;
      }

      if (years.length !== countToAdd) {
        throw new Error("Could not reserve enough low years for the last-page fixture.");
      }

      const ids: string[] = [];

      for (const startYear of years) {
        const id = randomUUID();
        await transaction`
          INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester, is_active)
          VALUES (${id}, ${startYear}, ${startYear + 1}, 'Ganjil', false)
        `;
        ids.push(id);
      }

      const targetYear = years.at(-1);

      if (targetYear === undefined)
        throw new Error("The last-page fixture did not create a target.");

      return {
        ids,
        target: { startYear: targetYear, endYear: targetYear + 1, term: "Ganjil" },
        page: Math.ceil((total + countToAdd) / 25),
        previousPage: remainingCount / 25,
        remainingCount,
      };
    });
  } finally {
    await client.end({ timeout: 5 });
  }
}

export async function cleanupSemesterFixture(
  databaseUrl: string,
  userId: string,
  ids: string[],
): Promise<void> {
  const client = postgres(databaseUrl, { max: 1 });

  try {
    await client.begin(async (transaction) => {
      await transaction`SELECT set_config('app.user_id', ${userId}, true)`;
      await transaction`DELETE FROM academic.tahun_ajaran WHERE id = ANY(${ids}::uuid[])`;
    });
  } finally {
    await client.end({ timeout: 5 });
  }
}
