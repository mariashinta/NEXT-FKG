import { Search } from "lucide-react";
import {
  masterDataControl,
  masterDataSearchField,
  masterDataSearchInput,
  masterDataToolbar,
} from "../master-data-patterns";

type ProgramStudiToolbarProps = {
  level: string;
  onLevelChange: (level: string) => void;
  onSearchChange: (search: string) => void;
  search: string;
};

export function ProgramStudiToolbar({
  level,
  onLevelChange,
  onSearchChange,
  search,
}: ProgramStudiToolbarProps): React.JSX.Element {
  return (
    <div className={masterDataToolbar}>
      <label className={masterDataSearchField}>
        <span className="sr-only">Cari kode atau nama program studi</span>
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-[11px] top-1/2 -translate-y-1/2 text-[#9aa7b4]"
          size={15}
        />
        <input
          aria-label="Cari kode atau nama program studi"
          className={masterDataSearchInput}
          onChange={(event) => onSearchChange(event.currentTarget.value)}
          placeholder="Cari kode atau nama program studi"
          type="search"
          value={search}
        />
      </label>
      <select
        aria-label="Filter jenjang"
        className={`${masterDataControl} min-w-[145px]`}
        onChange={(event) => onLevelChange(event.currentTarget.value)}
        value={level}
      >
        <option value="">Semua jenjang</option>
        <option value="PPDGS">PPDGS</option>
        <option value="S2">S2</option>
        <option value="S3">S3</option>
      </select>
    </div>
  );
}
