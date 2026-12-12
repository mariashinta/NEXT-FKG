"use client";

import { MasterDataNotice, masterDataPrimaryButton } from "../master-data-patterns";

type DosenErrorProps = {
  error: Error & { digest?: string };
  retry: () => void;
};

export default function DosenError({ retry }: DosenErrorProps): React.JSX.Element {
  return (
    <main className="space-y-4">
      <MasterDataNotice role="alert" tone="danger">
        Data dosen belum dapat dimuat.
      </MasterDataNotice>
      <button className={masterDataPrimaryButton} onClick={retry} type="button">
        Coba lagi
      </button>
    </main>
  );
}
