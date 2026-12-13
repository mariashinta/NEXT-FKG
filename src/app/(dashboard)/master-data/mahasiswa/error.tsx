"use client";

import { MasterDataNotice, masterDataPrimaryButton } from "../master-data-patterns";

export default function MahasiswaError({
  retry,
}: {
  error: unknown;
  retry: () => void;
}): React.JSX.Element {
  return (
    <main className="space-y-4">
      <MasterDataNotice role="alert" tone="danger">
        Daftar mahasiswa belum dapat dimuat.
      </MasterDataNotice>
      <button className={masterDataPrimaryButton} onClick={retry} type="button">
        Coba lagi
      </button>
    </main>
  );
}
