# ProblemMatch

ProblemMatch is a student-focused platform that matches genuine real-world problem statements from verified organizations to students based on their skills and domains of interest, complete with dataset information and personalized TF-IDF recommendations.

## Technology Stack

- **Frontend:** React + Vite + Tailwind CSS v4 + React Router
- **Backend:** Python 3.12 + FastAPI + Uvicorn
- **Database & Authentication:** Supabase PostgreSQL + Supabase Auth (with Row Level Security)
- **Recommendation Engine:** Python `scikit-learn` (TF-IDF vectorization + cosine similarity)

## Project Structure

```text
student-problem-platform/
├── backend/              # FastAPI API & TF-IDF recommendation engine
├── frontend/             # React + Vite + Tailwind CSS v4 application
├── supabase/
│   └── schema.sql        # PostgreSQL tables & Row Level Security policies
├── .env.example          # Environment variable template
├── .gitignore            # Excludes .env, venv, node_modules, and build artifacts
└── PROBLEM.md            # Project specification
```

## Database Setup (Supabase)

1. Create a new project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Open **SQL Editor → New query**, paste the contents of `supabase/schema.sql`, and click **Run**.
3. Ensure **Authentication → Providers → Email** is enabled.
4. To grant admin access to a user, insert a row into `public.user_roles` with their `user_id` and `role = 'admin'`.

## Environment Configuration

Never commit `.env` or `.env.local` files, and never expose `SUPABASE_SERVICE_ROLE_KEY` in frontend code.

### Backend (`backend/.env`)
```env
SUPABASE_URL=your-supabase-project-url
SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
FRONTEND_ORIGIN=http://localhost:5173
```

### Frontend (`frontend/.env.local`)
```env
VITE_SUPABASE_URL=your-supabase-project-url
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_API_URL=http://localhost:8000
```

## Local Setup & Running

### 1. Backend
```bash
cd backend
py -3.12 -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

## Deployment Instructions

### Backend (Render / Railway / Fly.io)
- Root directory: `backend`
- Build command: `pip install -r requirements.txt`
- Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
- Set environment variables: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `FRONTEND_ORIGIN` (your deployed frontend URL).

### Frontend (Vercel / Netlify)
- Root directory: `frontend`
- Build command: `npm run build`
- Output directory: `dist`
- `frontend/vercel.json` is included for SPA client-side routing.
- Set environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_API_URL` (your deployed backend URL).
