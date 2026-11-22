#!/usr/bin/env python3
"""Generate the Markdown index from the sprint documents."""

import argparse
import re
from pathlib import Path


SPRINT_FILE = re.compile(r"acceptance-criteria-sprint-(\d+)\.md")
SPRINT_HEADING = re.compile(r"^## Sprint (\d+): (.+)$", re.MULTILINE)
STORY_HEADING = re.compile(r"^## (US-[A-Z0-9-]+: .+|Kriteria Umum \(Lintas Fitur\))$")
AC_HEADING = re.compile(r"^### (AC-([A-Z0-9-]+)\.(\d+): .+)$")


def parse_sections(path):
    sections = {}
    current = None
    for line in path.read_text(encoding="utf-8").splitlines():
        story = STORY_HEADING.match(line)
        if story:
            current = sections.setdefault(story[1], [])
        criterion = AC_HEADING.match(line)
        if criterion:
            if current is None:
                raise ValueError(f"{path}: {criterion[1]} berada di luar bagian cerita")
            current.append(criterion.groups())
    return sections


def gap_notes(criteria):
    prefix = criteria[0][1]
    sequence = sorted(int(number) for _, _, number in criteria)
    return [
        f"> Catatan: Nomor AC-{prefix}.{missing:02d} tidak tercantum pada sumber."
        for previous, following in zip(sequence, sequence[1:])
        for missing in range(previous + 1, following)
    ]


def build(business_dir):
    breakdown = business_dir / "sprint-breakdown.md"
    titles = dict(SPRINT_HEADING.findall(breakdown.read_text(encoding="utf-8")))
    sprint_files = {}
    for path in (business_dir / "acceptance-criteria-breakdown").glob("*.md"):
        match = SPRINT_FILE.fullmatch(path.name)
        if match:
            sprint_files[match[1]] = path
    if not sprint_files or sprint_files.keys() != titles.keys():
        raise ValueError("Daftar sprint dan berkas skenario harus mencakup sprint yang sama.")

    lines = [
        "# Indeks Kriteria Penerimaan",
        "",
        "Buka berkas sprint untuk membaca skenario Given/When/Then.",
        "",
        "> Indeks ini dihasilkan oleh `scripts/build_ac_index.py`.",
        "",
        "## Ringkasan Sprint",
        "",
        "| Sprint | Fokus | Cerita Pengguna | Jumlah AC | Berkas |",
        "| --- | --- | --- | --- | --- |",
    ]
    details = []
    for number in sorted(sprint_files, key=int):
        path = sprint_files[number]
        link = path.relative_to(business_dir).as_posix()
        sections = parse_sections(path)
        story_ids = ", ".join(heading.split(":")[0] for heading in sections if heading.startswith("US-"))
        count = sum(len(criteria) for criteria in sections.values())
        lines.append(f"| {number} | {titles[number]} | {story_ids} | {count} | [Skenario Sprint {number}]({link}) |")
        details.extend(["", f"## Sprint {number}: {titles[number]}", "", f"[Skenario Sprint {number}]({link})"])
        for heading, criteria in sections.items():
            details.extend(["", f"### {heading}", ""])
            details.extend(f"- {text}" for text, _, _ in criteria)
            if criteria:
                notes = gap_notes(criteria)
                if notes:
                    details.extend(["", *notes])

    return "\n".join([*lines, "", "---", *details, ""])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--business-dir", type=Path, default=Path("docs/business"))
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()

    index = build(args.business_dir)
    if args.write:
        (args.business_dir / "acceptance-criteria.md").write_text(index, encoding="utf-8")
    else:
        print(index, end="")


if __name__ == "__main__":
    main()
