# ProblemMatch

## Project Objective
Build a student-focused platform that matches genuine real-world problem statements from multiple sources to students based on their skills and interests. Include relevant dataset information.

## Technology Stack
- Frontend: React + Vite
- Styling: Tailwind CSS
- Backend: Python FastAPI
- Database and Authentication: Supabase PostgreSQL + Supabase Auth
- Recommendation Engine: Python scikit-learn using TF-IDF and cosine similarity.

## Features
1. Student registration and login.
2. Student profile with basic details, education, skills and domains of interest.
3. Problem listing with search and filters by domain, skill, organization, status and dataset.
4. Problem detail page with title, organization, description, domain, required skills, source link, publication date, deadline, status, dataset name and dataset link.
5. Dataset badges: Official, Suggested or None.
6. Personalized recommendations with match score, matched skills and missing skills.
7. Student bookmarks.
8. Newly added problems section.
9. Admin-only page to add, edit and delete problems.

## Data Collection Rules
- Collect 40–60 genuine problem statements.
- Sources may include Smart India Hackathon, Kaggle, DrivenData, ISRO and other verified organizations.
- Preserve original problem titles and descriptions.
- Never invent problem statements, dates, source links or dataset links.
- Use Not available when information is missing.
- Create a CSV template and Python import script.
- No scraping in the initial version.
- Keep architecture ready for permitted APIs and RSS feeds later.

## Database
Use Supabase PostgreSQL with profiles, skills, domains, profile_skills, problems, bookmarks and user_roles tables.

Implement Row Level Security and role-based access.

## Recommendation Logic
Use TF-IDF vectorization and cosine similarity to compare student skills and interests against problem requirements. Display a match percentage and matched/missing skills.

## Development Rules
- Build one feature at a time.
- Keep the implementation simple.
- Protect all secrets using environment variables.
- Never expose the Supabase service role key in frontend code.
- Test each feature before proceeding.
- Never delete existing files without approval.

## Deadline
Complete a functional MVP within approximately 4–5 hours.
