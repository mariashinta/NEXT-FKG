"use client";

import { useState } from "react";
import type { LecturerAttendanceEntry, LecturerAttendanceRow } from "@/modules/attendance";
import { attendanceRoleText } from "@/modules/attendance/client";
import {
  classCard,
  classPrimaryButton,
  classTableHeadCell,
  classTableRow,
  classTableCell,
} from "../../class-patterns";
import type { AttendanceTotalsHandler } from "./attendance-types";

type TotalsState = Record<string, string>;

function initialTotals(rows: LecturerAttendanceRow[]): TotalsState {
  return Object.fromEntries(
    rows.map((row) => [row.lecturerId, row.total === null ? "" : String(row.total)]),
  );
}

export function AttendanceTotalsCard({
  rows,
  loadError,
  onSaveTotals,
}: {
  rows: LecturerAttendanceRow[];
  loadError?: string;
  onSaveTotals: AttendanceTotalsHandler;
}): React.JSX.Element {
  const [values, setValues] = useState<TotalsState>(() => initialTotals(rows));
  const [editedIds, setEditedIds] = useState<Set<string>>(() => new Set());
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function update(lecturerId: string, value: string): void {
    setError(null);
    setMessage(null);
    setValues((current) => ({ ...current, [lecturerId]: value }));
    setEditedIds((current) => new Set(current).add(lecturerId));
  }

  function parseEntries(): LecturerAttendanceEntry[] | null {
    const entries: LecturerAttendanceEntry[] = [];

    for (const row of rows) {
      if (!editedIds.has(row.lecturerId)) continue;

      const raw = (values[row.lecturerId] ?? "").trim();

      if (raw === "") {
        entries.push({ lecturerId: row.lecturerId, total: null });

        continue;
      }

      if (!/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw))) return null;

      entries.push({ lecturerId: row.lecturerId, total: Number(raw) });
    }

    return entries;
  }

  async function save(): Promise<void> {
    if (isSaving || editedIds.size === 0) return;

    const entries = parseEntries();

    setMessage(null);

    if (!entries) {
      setError("Masukkan bilangan bulat mulai dari 0.");

      return;
    }

    setError(null);
    setIsSaving(true);

    try {
      const result = await onSaveTotals(entries);

      if (!result.ok) {
        setError(result.error.message);

        return;
      }

      setEditedIds(new Set());
      setMessage("Jumlah hadir tersimpan.");
    } catch {
      setError("Jumlah hadir belum dapat disimpan. Coba lagi.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section aria-labelledby="attendance-totals-heading" className={`${classCard} p-[18px]`}>
      <header>
        <h3
          className="font-heading text-[14px] font-bold tracking-[-0.2px] text-ink"
          id="attendance-totals-heading"
        >
          Jumlah kehadiran dosen
        </h3>
        <p className="mt-1 text-[10px] text-muted">
          Isi akumulasi dari daftar hadir. Scan dapat diunggah setelah jumlah disimpan.
        </p>
      </header>

      {loadError ? (
        <p
          className="mt-3 rounded-[9px] border border-danger/25 bg-danger-soft px-[13px] py-[11px] text-[10px] text-danger"
          role="alert"
        >
          Rekap kehadiran belum dapat dimuat. {loadError}
        </p>
      ) : null}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-left">
          <caption className="sr-only">Jumlah kehadiran dosen per kelas</caption>
          <thead>
            <tr>
              <th className={classTableHeadCell} scope="col">
                Nama dosen
              </th>
              <th className={classTableHeadCell} scope="col">
                NIP
              </th>
              <th className={classTableHeadCell} scope="col">
                Peran
              </th>
              <th className={classTableHeadCell} scope="col">
                Jumlah hadir
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr className={classTableRow} key={row.lecturerId}>
                <td className={`${classTableCell} whitespace-normal font-semibold`}>{row.name}</td>
                <td className={`${classTableCell} tabular-nums`}>{row.nip}</td>
                <td className={`${classTableCell} whitespace-nowrap`}>
                  {attendanceRoleText(row.roles)}
                </td>
                <td className={classTableCell}>
                  <input
                    aria-label={`Jumlah hadir ${row.name}`}
                    className="min-h-9 w-24 rounded-lg border border-[#dce4eb] bg-white px-2 text-base text-ink outline-none transition focus:border-blue focus:ring-4 focus:ring-blue-pale disabled:cursor-wait disabled:opacity-60"
                    disabled={isSaving}
                    inputMode="numeric"
                    min="0"
                    onChange={(event) => update(row.lecturerId, event.currentTarget.value)}
                    step="1"
                    type="number"
                    value={values[row.lecturerId] ?? ""}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {rows.length === 0 ? (
        <p className="mt-3 text-[10px] text-muted">Belum ada dosen pada kelas ini.</p>
      ) : null}

      {error ? (
        <p
          className="mt-3 rounded-[9px] border border-danger/25 bg-danger-soft px-[13px] py-[11px] text-[10px] font-medium text-danger"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      {message ? (
        <p
          className="mt-3 rounded-[9px] border border-[#cde8d9] bg-[#f1faf4] px-[13px] py-[11px] text-[10px] font-medium text-[#28734f]"
          role="status"
        >
          {message}
        </p>
      ) : null}

      <div className="mt-4 flex justify-end">
        <button
          className={classPrimaryButton}
          disabled={isSaving}
          onClick={() => void save()}
          type="button"
        >
          {isSaving ? "Menyimpan jumlah hadir..." : "Simpan jumlah hadir"}
        </button>
      </div>
    </section>
  );
}
