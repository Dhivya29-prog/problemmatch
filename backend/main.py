from typing import List, Literal, Optional
from fastapi import FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from config import settings
from recommender import compute_recommendations
from supabase_client import get_supabase_client

app = FastAPI(title="ProblemMatch API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        settings.frontend_origin,
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ProblemPayload(BaseModel):
    title: str = Field(..., min_length=1)
    organization: str = Field(..., min_length=1)
    description: str = Field(..., min_length=1)
    domain_id: Optional[str] = None
    required_skills: List[str] = Field(default_factory=list)
    source_name: str = "Not available"
    source_link: str = "Not available"
    publication_date: str = "Not available"
    deadline: str = "Not available"
    status: Literal["Open", "Closed", "Upcoming", "Not available"] = "Open"
    dataset_badge: Literal["Official", "Suggested", "None"] = "None"
    dataset_name: str = "Not available"
    dataset_link: str = "Not available"


def _normalize_text(value: Optional[str], default: str = "Not available") -> str:
    if value is None:
        return default
    trimmed = value.strip()
    return trimmed if trimmed else default


def _extract_bearer_token(authorization: Optional[str]) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Authorization header.",
        )
    token = authorization.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing bearer token.",
        )
    return token


def _get_authenticated_client(authorization: Optional[str]):
    token = _extract_bearer_token(authorization)
    client = get_supabase_client(use_service_role=False)
    if client is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase is not configured on the backend.",
        )

    try:
        user_response = client.auth.get_user(token)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        ) from exc

    user = getattr(user_response, "user", None)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not verify authenticated user.",
        )

    client.postgrest.auth(token)
    return client, user


def _require_admin(authorization: Optional[str]):
    client, user = _get_authenticated_client(authorization)
    role_res = (
        client.table("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .maybe_single()
        .execute()
    )
    role_data = role_res.data or {}
    if role_data.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required.",
        )
    return client, user


@app.get("/")
def read_root():
    """Return a status message confirming the API is running."""
    return {"message": "ProblemMatch API is running"}


@app.get("/health")
def health_check():
    """Return a simple healthy status."""
    return {"status": "healthy"}


@app.get("/api/recommendations")
def get_recommendations(authorization: Optional[str] = Header(default=None)):
    """Return personalized problem recommendations for the authenticated student."""
    client, user = _get_authenticated_client(authorization)

    profile_res = (
        client.table("profiles")
        .select("domains_of_interest, bio")
        .eq("id", user.id)
        .maybe_single()
        .execute()
    )
    profile_data = profile_res.data or {}
    domains_of_interest = profile_data.get("domains_of_interest") or []
    bio = profile_data.get("bio") or ""

    skills_res = (
        client.table("profile_skills")
        .select("skills(name)")
        .eq("profile_id", user.id)
        .execute()
    )
    student_skills = [
        row["skills"]["name"]
        for row in (skills_res.data or [])
        if isinstance(row.get("skills"), dict) and row["skills"].get("name")
    ]

    if not student_skills and not domains_of_interest:
        return {
            "profile_complete": False,
            "recommendations": [],
            "message": "Complete your profile with skills and domains of interest to get personalized recommendations.",
        }

    problems_res = (
        client.table("problems")
        .select(
            "id, title, organization, description, required_skills, status, dataset_badge, domains(name)"
        )
        .execute()
    )
    problems = problems_res.data or []

    if not problems:
        return {
            "profile_complete": True,
            "recommendations": [],
            "message": "No problem statements are available yet.",
        }

    recommendations = compute_recommendations(
        student_skills=student_skills,
        domains_of_interest=domains_of_interest,
        bio=bio,
        problems=problems,
    )

    return {
        "profile_complete": True,
        "student_skills": student_skills,
        "domains_of_interest": domains_of_interest,
        "recommendations": recommendations,
    }


@app.get("/api/admin/me")
def check_admin_status(authorization: Optional[str] = Header(default=None)):
    """Return whether the authenticated user has admin privileges."""
    client, user = _get_authenticated_client(authorization)
    role_res = (
        client.table("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .maybe_single()
        .execute()
    )
    role = (role_res.data or {}).get("role", "student")
    return {"is_admin": role == "admin", "role": role}


@app.post("/api/admin/problems", status_code=status.HTTP_201_CREATED)
def create_problem(
    payload: ProblemPayload,
    authorization: Optional[str] = Header(default=None),
):
    """Create a new problem statement (admin only)."""
    client, user = _require_admin(authorization)
    record = {
        "title": payload.title.strip(),
        "organization": payload.organization.strip(),
        "description": payload.description.strip(),
        "domain_id": payload.domain_id or None,
        "required_skills": [s.strip() for s in payload.required_skills if s.strip()],
        "source_name": _normalize_text(payload.source_name),
        "source_link": _normalize_text(payload.source_link),
        "publication_date": _normalize_text(payload.publication_date),
        "deadline": _normalize_text(payload.deadline),
        "status": payload.status,
        "dataset_badge": payload.dataset_badge,
        "dataset_name": _normalize_text(payload.dataset_name),
        "dataset_link": _normalize_text(payload.dataset_link),
        "created_by": user.id,
    }
    res = client.table("problems").insert(record).execute()
    if not res.data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to create problem statement.",
        )
    return {"problem": res.data[0]}


@app.put("/api/admin/problems/{problem_id}")
def update_problem(
    problem_id: str,
    payload: ProblemPayload,
    authorization: Optional[str] = Header(default=None),
):
    """Update an existing problem statement (admin only)."""
    client, _user = _require_admin(authorization)
    record = {
        "title": payload.title.strip(),
        "organization": payload.organization.strip(),
        "description": payload.description.strip(),
        "domain_id": payload.domain_id or None,
        "required_skills": [s.strip() for s in payload.required_skills if s.strip()],
        "source_name": _normalize_text(payload.source_name),
        "source_link": _normalize_text(payload.source_link),
        "publication_date": _normalize_text(payload.publication_date),
        "deadline": _normalize_text(payload.deadline),
        "status": payload.status,
        "dataset_badge": payload.dataset_badge,
        "dataset_name": _normalize_text(payload.dataset_name),
        "dataset_link": _normalize_text(payload.dataset_link),
    }
    res = (
        client.table("problems")
        .update(record)
        .eq("id", problem_id)
        .execute()
    )
    if not res.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Problem statement not found or not updated.",
        )
    return {"problem": res.data[0]}


@app.delete("/api/admin/problems/{problem_id}")
def delete_problem(
    problem_id: str,
    authorization: Optional[str] = Header(default=None),
):
    """Delete a problem statement (admin only)."""
    client, _user = _require_admin(authorization)
    res = client.table("problems").delete().eq("id", problem_id).execute()
    if not res.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Problem statement not found.",
        )
    return {"deleted": True, "id": problem_id}
