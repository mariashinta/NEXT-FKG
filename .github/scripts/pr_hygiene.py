#!/usr/bin/env python3
"""Check commit, branch, and pull request rules from the coding standard."""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path


POLICY_PATH = Path("docs/coding-standard/10-comments-commits-and-docs.md")
DEPENDABOT_AUTHORS = {"app/dependabot", "dependabot[bot]"}


def load_rules() -> dict[str, list[str]]:
    document = POLICY_PATH.read_text(encoding="utf-8")
    match = re.search(r"```pr-hygiene\s*\n([\s\S]*?)\n```", document)
    if match is None:
        return {}

    rules: dict[str, list[str]] = {}
    for line in match.group(1).splitlines():
        key, separator, value = line.partition(":")
        if separator:
            rules.setdefault(key.strip(), []).append(value.strip())
    return rules


def require(condition: bool, message: str) -> None:
    if not condition:
        raise ValueError(message)


def matching_branch(branch: str, rules: dict[str, list[str]]) -> re.Match[str] | None:
    for pattern in rules.get("branch", []):
        match = re.search(pattern, branch)
        if match is not None:
            return match
    return None


def matching_dependabot_branch(branch: str, rules: dict[str, list[str]]) -> bool:
    return any(
        re.fullmatch(pattern, branch) is not None
        for pattern in rules.get("dependabot-branch", [])
    )


def check_commit(path: Path, rules: dict[str, list[str]]) -> None:
    message = path.read_text(encoding="utf-8")
    subject = message.splitlines()[0] if message.splitlines() else ""
    require(message.isascii(), "Pesan commit hanya boleh berisi karakter ASCII.")
    patterns = rules.get("commit-subject", [])
    require(
        not patterns or any(re.search(pattern, subject) for pattern in patterns),
        "Baris subjek commit tidak memenuhi aturan pr-hygiene.",
    )
    for term in rules.get("forbidden", []):
        require(
            term.casefold() not in message.casefold(),
            f"Pesan commit memuat teks yang dilarang: {term}",
        )


def check_pr(args: argparse.Namespace, rules: dict[str, list[str]]) -> None:
    title = Path(args.title).read_text(encoding="utf-8").strip()
    body = Path(args.body).read_text(encoding="utf-8")
    changed = Path(args.changed).read_text(encoding="utf-8").splitlines()
    Path(args.diff).read_text(encoding="utf-8")

    require(bool(title), "Judul PR tidak boleh kosong.")
    if args.author in DEPENDABOT_AUTHORS:
        require(
            matching_dependabot_branch(args.branch, rules),
            f"Nama branch Dependabot tidak valid: {args.branch}",
        )
        return

    require(
        matching_branch(args.branch, rules) is not None,
        f"Nama branch tidak memenuhi aturan pr-hygiene: {args.branch}",
    )
    for term in rules.get("forbidden", []):
        require(
            term.casefold() not in f"{title}\n{body}".casefold(),
            f"Judul atau isi PR memuat teks yang dilarang: {term}",
        )

    required_headings = rules.get("pr-heading", [])
    actual_headings = re.findall(r"(?m)^##\s+.+$", body)
    positions: list[int] = []
    for heading in required_headings:
        require(
            actual_headings.count(heading) == 1,
            f"PR wajib memiliki satu bagian {heading}.",
        )
        positions.append(actual_headings.index(heading))
    require(
        positions == sorted(positions),
        "Bagian PR harus mengikuti urutan pr-heading pada coding standard.",
    )

    card_section = body.split("## Card", maxsplit=1)[-1].split("\n## ", maxsplit=1)[0]
    checklist_section = body.split("## Checklist", maxsplit=1)[-1]
    require("Card ID:" in card_section, "Bagian Card harus mencantumkan Card ID.")
    require(
        "US:" in card_section and "AC:" in card_section,
        "Bagian Card harus mencantumkan US dan AC, atau menyatakan N/A untuk bootstrap.",
    )
    require(
        "docs/code-review-checklist/" in checklist_section,
        "Checklist PR harus merujuk docs/code-review-checklist/.",
    )

    branch_match = matching_branch(args.branch, rules)
    assert branch_match is not None
    kind = branch_match.groupdict().get("kind", "")
    required_kinds = set(" ".join(rules.get("tests-required", [])).split())
    test_patterns = [re.compile(pattern) for pattern in rules.get("test-files", [])]
    changed_code = any(path.startswith("src/") for path in changed)
    changed_tests = any(
        pattern.search(path)
        for path in changed
        for pattern in test_patterns
    )
    if kind in required_kinds and changed_code:
        require(changed_tests, f"Branch {kind} yang mengubah src/ wajib menyertakan tes.")

    ac_patterns = rules.get("ac-id", [])
    if ac_patterns:
        ac_pattern = re.compile(ac_patterns[0])
        for token in re.findall(r"\bAC-[A-Za-z0-9.-]+", card_section):
            require(
                ac_pattern.fullmatch(token) is not None,
                f"Format ID AC tidak valid: {token}",
            )


def main() -> int:
    parser = argparse.ArgumentParser()
    subparsers = parser.add_subparsers(dest="mode", required=True)
    branch_parser = subparsers.add_parser("branch")
    branch_parser.add_argument("branch")
    commit_parser = subparsers.add_parser("commit-msg")
    commit_parser.add_argument("path", type=Path)
    pr_parser = subparsers.add_parser("pr")
    pr_parser.add_argument("--title", required=True)
    pr_parser.add_argument("--body", required=True)
    pr_parser.add_argument("--branch", required=True)
    pr_parser.add_argument("--author", default="")
    pr_parser.add_argument("--changed", required=True)
    pr_parser.add_argument("--diff", required=True)
    args = parser.parse_args()

    try:
        rules = load_rules()
        if args.mode == "branch":
            require(
                matching_branch(args.branch, rules) is not None,
                f"Nama branch tidak memenuhi aturan pr-hygiene: {args.branch}",
            )
        elif args.mode == "commit-msg":
            check_commit(args.path, rules)
        else:
            check_pr(args, rules)
    except (OSError, ValueError, re.error) as error:
        print(error, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
