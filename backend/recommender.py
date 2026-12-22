from typing import Any, Dict, List
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

SUGGESTED_SUFFIX = " (suggested)"


def _strip_suggested_label(skill: str) -> str:
    clean = skill.strip()
    if clean.lower().endswith(SUGGESTED_SUFFIX):
        return clean[: -len(SUGGESTED_SUFFIX)].strip()
    return clean


def _build_student_document(
    student_skills: List[str],
    domains_of_interest: List[str],
    bio: str = "",
) -> str:
    """Combine student skills, domains of interest, and bio into a single text document."""
    parts = [
        " ".join(student_skills),
        " ".join(domains_of_interest),
        bio or "",
    ]
    return " ".join(part.strip() for part in parts if part and part.strip())


def _build_problem_document(problem: Dict[str, Any]) -> str:
    """Combine problem title, description, domain, and required skills into a document."""
    domain_name = ""
    if isinstance(problem.get("domains"), dict):
        domain_name = problem["domains"].get("name") or ""

    required_skills = [
        _strip_suggested_label(s) for s in (problem.get("required_skills") or []) if s
    ]
    parts = [
        problem.get("title") or "",
        problem.get("description") or "",
        domain_name,
        " ".join(required_skills),
    ]
    return " ".join(part.strip() for part in parts if part and part.strip())


def _split_skills(
    student_skills: List[str],
    required_skills: List[str],
) -> tuple[List[str], List[str]]:
    """Return (matched_skills, missing_skills) ignoring '(Suggested)' suffix."""
    student_set = {
        _strip_suggested_label(s).lower()
        for s in student_skills
        if s and s.strip()
    }
    matched: List[str] = []
    missing: List[str] = []

    for skill in required_skills:
        clean = skill.strip()
        if not clean:
            continue
        base_name = _strip_suggested_label(clean)
        if base_name.lower() in student_set:
            matched.append(clean)
        else:
            missing.append(clean)

    return matched, missing


def _format_status_label(status: str) -> str:
    if status == "Closed":
        return "Closed - practice project"
    return status or "Not available"


def _build_reason(
    matched_skills: List[str],
    domain_name: str,
    domains_of_interest: List[str],
    match_percentage: float,
) -> str:
    reasons: List[str] = []
    if matched_skills:
        clean_matched = [_strip_suggested_label(s) for s in matched_skills[:3]]
        reasons.append(f"Matches your skills ({', '.join(clean_matched)})")

    if domain_name and domain_name != "Not available":
        domain_lower = domain_name.lower()
        if any(
            d.strip().lower() in domain_lower or domain_lower in d.strip().lower()
            for d in domains_of_interest
            if d and d.strip()
        ):
            reasons.append(f"aligns with your interest in {domain_name}")

    if not reasons:
        if match_percentage > 0:
            return "Keywords in the title and description align with your profile interests."
        return "Listed as a relevant project opportunity for skill exploration."

    text = " and ".join(reasons)
    return text[0].upper() + text[1:] + "."


def compute_recommendations(
    student_skills: List[str],
    domains_of_interest: List[str],
    bio: str,
    problems: List[Dict[str, Any]],
    limit: int = 10,
) -> List[Dict[str, Any]]:
    """Rank problems by active status first, then TF-IDF cosine similarity."""
    if not problems:
        return []

    student_doc = _build_student_document(student_skills, domains_of_interest, bio)
    if not student_doc:
        return []

    problem_docs = [_build_problem_document(p) for p in problems]
    corpus = [student_doc, *problem_docs]

    try:
        vectorizer = TfidfVectorizer(stop_words="english")
        tfidf_matrix = vectorizer.fit_transform(corpus)
        similarities = cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:]).flatten()
    except ValueError:
        similarities = [0.0] * len(problems)

    results: List[Dict[str, Any]] = []
    for problem, sim in zip(problems, similarities):
        required_skills = problem.get("required_skills") or []
        matched_skills, missing_skills = _split_skills(
            student_skills, required_skills
        )
        domain_name = "Not available"
        if isinstance(problem.get("domains"), dict) and problem["domains"].get("name"):
            domain_name = problem["domains"]["name"]

        raw_status = problem.get("status") or "Not available"
        match_pct = round(max(0.0, float(sim)) * 100, 1)

        results.append(
            {
                "id": problem["id"],
                "title": problem.get("title") or "Untitled",
                "organization": problem.get("organization") or "Not available",
                "description": problem.get("description") or "Not available",
                "domain": domain_name,
                "status": raw_status,
                "status_label": _format_status_label(raw_status),
                "dataset_badge": problem.get("dataset_badge") or "None",
                "match_percentage": match_pct,
                "matched_skills": matched_skills,
                "missing_skills": missing_skills,
                "reason": _build_reason(
                    matched_skills, domain_name, domains_of_interest, match_pct
                ),
            }
        )

    # Rank Active ('Open') problems first when they exist, then by match_percentage and matched_skills
    results.sort(
        key=lambda item: (
            item["status"] == "Open",
            item["match_percentage"],
            len(item["matched_skills"]),
        ),
        reverse=True,
    )
    return results[:limit]
