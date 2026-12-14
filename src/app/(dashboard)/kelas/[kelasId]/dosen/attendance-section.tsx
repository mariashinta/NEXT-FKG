"use client";

import { useState } from "react";
import type { AttendanceScan } from "@/modules/attendance";
import { AttendanceScanCard } from "./attendance-scan-card";
import { AttendanceTotalsCard } from "./attendance-totals-card";
import { uploadAttendanceScan } from "./attendance-fetch";
import type { AttendanceSectionProps } from "./attendance-types";

export function AttendanceSection({
  classId,
  data,
  onSaveTotals,
  onUploadScan,
}: AttendanceSectionProps): React.JSX.Element {
  const [scans, setScans] = useState<AttendanceScan[]>(data.scans);

  return (
    <div aria-label="Kehadiran dosen" className="grid gap-[14px]" role="region">
      <AttendanceScanCard
        classId={classId}
        loadError={data.scansError}
        onUpload={onUploadScan ?? ((file) => uploadAttendanceScan(classId, file))}
        onUploaded={(scan) =>
          setScans((current) =>
            [scan, ...current].sort(
              (left, right) =>
                right.createdAt.localeCompare(left.createdAt) || right.id.localeCompare(left.id),
            ),
          )
        }
        scans={scans}
      />
      <AttendanceTotalsCard
        loadError={data.totalsError}
        onSaveTotals={onSaveTotals}
        rows={data.rows}
      />
    </div>
  );
}
