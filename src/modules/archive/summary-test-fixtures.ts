export const semester2027Ganjil = {
  id: "10000000-0000-4000-8000-000000000001",
  startYear: 2027,
  endYear: 2028,
  term: "Ganjil" as const,
  active: true,
};

export const semester2027Genap = {
  id: "10000000-0000-4000-8000-000000000002",
  startYear: 2027,
  endYear: 2028,
  term: "Genap" as const,
  active: false,
};

export const semester2026Genap = {
  id: "10000000-0000-4000-8000-000000000003",
  startYear: 2026,
  endYear: 2027,
  term: "Genap" as const,
  active: true,
};

export const programS2 = {
  id: "20000000-0000-4000-8000-000000000001",
  code: "S2-MIKG",
  name: "Magister Ilmu Kedokteran Gigi",
  level: "S2" as const,
};

export const programPpdgs = {
  id: "20000000-0000-4000-8000-000000000002",
  code: "PPDGS-KONS",
  name: "Konservasi Gigi",
  level: "PPDGS" as const,
};

export const courseAlpha = {
  id: "30000000-0000-4000-8000-000000000001",
  code: "IKG601",
  name: "Metodologi Penelitian",
};

export const courseBeta = {
  id: "30000000-0000-4000-8000-000000000002",
  code: "KONS701",
  name: "Endodontik Lanjut",
};
