import { describe, expect, it } from "vitest";
import {
  activeNavigationLabel,
  activeSemesterLabel,
  isNavigationItemActive,
  type ActiveSemester,
} from "./admin-navigation";

function semester(overrides: Partial<ActiveSemester> & Pick<ActiveSemester, "id">): ActiveSemester {
  return {
    endYear: 2027,
    startYear: 2026,
    term: "Ganjil",
    ...overrides,
  };
}

describe("Administrator navigation active state", () => {
  it.each([
    ["/dashboard", "/dashboard"],
    ["/kelas", "/kelas"],
    ["/kelas/00000000-0000-4000-8000-000000000001", "/kelas"],
    ["/kelas/00000000-0000-4000-8000-000000000001/dhk", "/kelas"],
    ["/arsip/verifikasi", "/arsip/verifikasi"],
    ["/master-data/program-studi", "/master-data/program-studi"],
    ["/master-data/tahun-ajaran", "/master-data/tahun-ajaran"],
    ["/master-data/mata-kuliah", "/master-data/mata-kuliah"],
    ["/master-data/mahasiswa", "/master-data/mahasiswa"],
    ["/master-data/mahasiswa/impor", "/master-data/mahasiswa"],
    ["/master-data/dosen", "/master-data/dosen"],
    ["/master-data/dosen/impor", "/master-data/dosen"],
  ])("AC-UI-001.01 marks %s as active for %s", (pathname, href) => {
    expect(isNavigationItemActive(pathname, href)).toBe(true);
  });

  it.each([
    ["/master-data/mahasiswa/impor", "/master-data/program-studi"],
    ["/master-data/dosen", "/master-data/mahasiswa"],
    ["/kelas-arsip", "/kelas"],
    ["/dashboard-other", "/dashboard"],
  ])("AC-UI-001.01 does not mark %s as active for %s", (pathname, href) => {
    expect(isNavigationItemActive(pathname, href)).toBe(false);
  });

  it("AC-UI-001.01 ignores an unavailable pathname", () => {
    expect(isNavigationItemActive(null, "/kelas")).toBe(false);
  });

  it.each([
    ["/dashboard", "Dashboard"],
    ["/kelas/00000000-0000-4000-8000-000000000001/arsip", "Manajemen Kelas"],
    ["/arsip/verifikasi", "Arsip"],
    ["/master-data/dosen/impor", "Dosen"],
    ["/login", null],
    ["/", null],
  ])("AC-UI-001.01 names the active route for %s", (pathname, expected) => {
    expect(activeNavigationLabel(pathname)).toBe(expected);
  });
});

describe("Administrator active semester indicator", () => {
  it("AC-UI-001.01 hides the indicator when no semester is active", () => {
    expect(activeSemesterLabel([])).toBeNull();
  });

  it("AC-UI-001.01 labels the newest active semester", () => {
    const semesters = [
      semester({ id: "older", startYear: 2025, endYear: 2026 }),
      semester({ id: "newest", startYear: 2026, endYear: 2027, term: "Genap" }),
    ];

    expect(activeSemesterLabel(semesters)).toBe("Genap 2026/2027");
    expect(semesters.map(({ id }) => id)).toEqual(["older", "newest"]);
  });

  it("AC-UI-001.01 prefers Ganjil when two active semesters share a year", () => {
    const semesters = [
      semester({ id: "genap", term: "Genap" }),
      semester({ id: "ganjil", term: "Ganjil" }),
    ];

    expect(activeSemesterLabel(semesters)).toBe("Ganjil 2026/2027");
  });
});
