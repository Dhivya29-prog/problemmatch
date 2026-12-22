"""Import verified problem statements from a CSV file into Supabase.

Supports both the generic template format and the SIH 2026 CSV format
(sih2026_problem_statements.csv.txt).

Usage:
    python import_problems.py --csv ../sih2026_problem_statements.csv.txt --dry-run
    python import_problems.py --csv ../sih2026_problem_statements.csv.txt
"""

import argparse
import csv
import re
from pathlib import Path
from typing import Any, Dict, List

from supabase_client import get_supabase_client

VALID_STATUSES = {"Open", "Closed", "Upcoming", "Not available"}
VALID_BADGES = {"Official", "Suggested", "None"}

SIH_SOURCE_NAME = "Smart India Hackathon 2026"
SIH_SOURCE_LINK = "https://sih.gov.in/sih2026PS"

SKILL_KEYWORDS = [
    ("Python", [r"\bpython\b"]),
    ("Machine Learning", [r"\bmachine learning\b", r"\bml\b", r"\bai[- ]based\b", r"\bartificial intelligence\b"]),
    ("Deep Learning", [r"\bdeep learning\b", r"\bneural network\b"]),
    ("Computer Vision", [r"\bcomputer vision\b", r"\bimage processing\b", r"\bobject detection\b"]),
    ("Natural Language Processing", [r"\bnatural language processing\b", r"\bnlp\b", r"\bllm\b"]),
    ("Data Analysis", [r"\bdata analysis\b", r"\banalytics\b", r"\bpredictive\b"]),
    ("SQL", [r"\bsql\b", r"\bdatabase\b"]),
    ("React", [r"\breact\b", r"\bfrontend\b"]),
    ("FastAPI", [r"\bfastapi\b", r"\brest api\b", r"\bapi\b"]),
    ("GIS / Remote Sensing", [r"\bgis\b", r"\bremote sensing\b", r"\bsatellite\b", r"\bgeospatial\b"]),
    ("IoT", [r"\biot\b", r"\bsensor\b", r"\binternet of things\b"]),
    ("Cloud Computing", [r"\bcloud\b", r"\baws\b", r"\bazure\b"]),
    ("Cybersecurity", [r"\bcyber\s?security\b", r"\bencryption\b", r"\bmalware\b"]),
    ("Blockchain", [r"\bblockchain\b", r"\bsmart contract\b"]),
    ("Mobile App", [r"\bmobile app\b", r"\bandroid\b", r"\bios\b"]),
]


def _clean_text(value: str | None, default: str = "Not available") -> str:
    if value is None:
        return default
    trimmed = value.strip()
    return trimmed if trimmed else default


def _parse_skills(raw: str | None) -> List[str]:
    if not raw or not raw.strip():
        return []
    separator = ";" if ";" in raw else ","
    return [s.strip() for s in raw.split(separator) if s.strip()]


def _extract_suggested_skills(title: str, description: str) -> List[str]:
    text = f"{title}\n{description}".lower()
    matched: List[str] = []
    for skill_name, patterns in SKILL_KEYWORDS:
        if any(re.search(pat, text) for pat in patterns):
            matched.append(f"{skill_name} (Suggested)")
    return matched


def _is_sih_format(fieldnames: List[str] | None) -> bool:
    if not fieldnames:
        return False
    return "Problem Statement Title" in fieldnames and "Organization" in fieldnames


def load_csv_rows(csv_path: Path) -> tuple[List[Dict[str, Any]], int]:
    """Read and validate problem rows from a CSV file. Returns (rows, skipped_invalid)."""
    if not csv_path.exists():
        raise FileNotFoundError(f"CSV file not found: {csv_path}")

    rows: List[Dict[str, Any]] = []
    skipped_invalid = 0
    seen_in_csv: set[tuple[str, str]] = set()

    with csv_path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        sih_mode = _is_sih_format(reader.fieldnames)

        for index, row in enumerate(reader, start=2):
            if sih_mode:
                title = (row.get("Problem Statement Title") or "").strip()
                organization = (row.get("Organization") or "").strip()
                description = (row.get("Description") or "").strip()
            else:
                title = (row.get("title") or "").strip()
                organization = (row.get("organization") or "").strip()
                description = (row.get("description") or "").strip()

            if not title or not organization or not description:
                skipped_invalid += 1
                print(f"Skipping row {index}: missing title, organization, or description.")
                continue

            dedup_key = (title.lower(), organization.lower())
            if dedup_key in seen_in_csv:
                skipped_invalid += 1
                continue
            seen_in_csv.add(dedup_key)

            if sih_mode:
                raw_dataset_link = (row.get("Dataset Link") or "").strip()
                has_dataset_link = raw_dataset_link.lower().startswith(("http://", "https://"))
                dataset_badge = "Official" if has_dataset_link else "None"
                dataset_link = raw_dataset_link if has_dataset_link else "Not available"
                dataset_name = "Official SIH Dataset" if has_dataset_link else "Not available"
                suggested_skills = _extract_suggested_skills(title, description)

                rows.append(
                    {
                        "title": title,
                        "organization": organization,
                        "description": description,
                        "domain": _clean_text(row.get("Theme"), ""),
                        "required_skills": suggested_skills,
                        "source_name": SIH_SOURCE_NAME,
                        "source_link": SIH_SOURCE_LINK,
                        "publication_date": "",
                        "deadline": "",
                        "status": "Closed",
                        "dataset_badge": dataset_badge,
                        "dataset_name": dataset_name,
                        "dataset_link": dataset_link,
                    }
                )
            else:
                status = _clean_text(row.get("status"), "Open")
                if status not in VALID_STATUSES:
                    status = "Not available"

                badge = _clean_text(row.get("dataset_badge"), "None")
                if badge not in VALID_BADGES:
                    badge = "None"

                rows.append(
                    {
                        "title": title,
                        "organization": organization,
                        "description": description,
                        "domain": (row.get("domain") or "").strip(),
                        "required_skills": _parse_skills(row.get("required_skills")),
                        "source_name": _clean_text(row.get("source_name")),
                        "source_link": _clean_text(row.get("source_link")),
                        "publication_date": (row.get("publication_date") or "").strip(),
                        "deadline": (row.get("deadline") or "").strip(),
                        "status": status,
                        "dataset_badge": badge,
                        "dataset_name": _clean_text(row.get("dataset_name")),
                        "dataset_link": _clean_text(row.get("dataset_link")),
                    }
                )

    return rows, skipped_invalid


def import_problems(csv_path: Path, dry_run: bool = False) -> None:
    """Import parsed CSV rows into Supabase public.problems."""
    rows, skipped_invalid = load_csv_rows(csv_path)
    official_count = sum(1 for r in rows if r["dataset_badge"] == "Official")
    with_skills_count = sum(1 for r in rows if r["required_skills"])

    print(
        f"Parsed {len(rows)} valid unique problem row(s) "
        f"(skipped {skipped_invalid} invalid/duplicate-in-CSV) from {csv_path.name}."
    )
    print(f"Official datasets: {official_count} | Rows with Suggested skills: {with_skills_count}")

    if not rows:
        print("Nothing to import.")
        return

    if dry_run:
        sample = rows[0]
        print(
            "[DRY RUN] Sample mapped record:",
            {
                "title": sample["title"],
                "organization": sample["organization"],
                "domain": sample["domain"],
                "status": sample["status"],
                "source_link": sample["source_link"],
                "publication_date": sample["publication_date"],
                "deadline": sample["deadline"],
                "dataset_badge": sample["dataset_badge"],
                "dataset_name": sample["dataset_name"],
                "dataset_link": sample["dataset_link"],
                "required_skills": sample["required_skills"],
            },
        )
        return

    client = get_supabase_client(use_service_role=True)
    if client is None:
        raise RuntimeError(
            "Supabase service-role credentials are not configured in backend/.env."
        )

    existing_domains_res = client.table("domains").select("id, name").execute()
    domain_map = {
        d["name"].strip().lower(): d["id"]
        for d in (existing_domains_res.data or [])
        if d.get("name")
    }

    existing_problems_res = (
        client.table("problems").select("title, organization").execute()
    )
    existing_keys = {
        (p["title"].strip().lower(), p["organization"].strip().lower())
        for p in (existing_problems_res.data or [])
        if p.get("title") and p.get("organization")
    }

    inserted = 0
    skipped_db = 0

    for item in rows:
        key = (item["title"].lower(), item["organization"].lower())
        if key in existing_keys:
            skipped_db += 1
            continue

        domain_id = None
        domain_name = item.pop("domain")
        if domain_name and domain_name.lower() != "not available":
            domain_id = domain_map.get(domain_name.lower())
            if not domain_id:
                created = (
                    client.table("domains")
                    .insert({"name": domain_name})
                    .execute()
                )
                if created.data:
                    domain_id = created.data[0]["id"]
                    domain_map[domain_name.lower()] = domain_id

        item["domain_id"] = domain_id
        client.table("problems").insert(item).execute()
        existing_keys.add(key)
        inserted += 1

    print(f"Import finished: {inserted} inserted, {skipped_db} duplicate(s) skipped.")


def main() -> None:
    default_csv = Path(__file__).resolve().parent.parent / "data" / "problems_template.csv"
    parser = argparse.ArgumentParser(description="Import ProblemMatch CSV into Supabase.")
    parser.add_argument("--csv", type=Path, default=default_csv, help="Path to CSV file.")
    parser.add_argument("--dry-run", action="store_true", help="Validate CSV without writing.")
    args = parser.parse_args()

    import_problems(args.csv, dry_run=args.dry_run)


if __name__ == "__main__":
    main()
