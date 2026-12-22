-- ProblemMatch MVP Database Schema for Supabase PostgreSQL
-- Note: Do not store credentials or secret keys in this file.

-- 1. Domains lookup table
CREATE TABLE IF NOT EXISTS public.domains (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL UNIQUE,
    description text,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Skills lookup table
CREATE TABLE IF NOT EXISTS public.skills (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Student / user profiles (linked 1:1 with Supabase Auth users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name text NOT NULL,
    email text NOT NULL UNIQUE,
    education text,
    institution text,
    domains_of_interest text[] NOT NULL DEFAULT '{}',
    bio text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Junction table connecting profiles and skills
CREATE TABLE IF NOT EXISTS public.profile_skills (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    skill_id uuid NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_profile_skill UNIQUE (profile_id, skill_id)
);

-- 5. Real-world problem statements
CREATE TABLE IF NOT EXISTS public.problems (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    title text NOT NULL,
    organization text NOT NULL,
    description text NOT NULL,
    domain_id uuid REFERENCES public.domains(id) ON DELETE SET NULL,
    required_skills text[] NOT NULL DEFAULT '{}',
    source_name text NOT NULL DEFAULT 'Not available',
    source_link text NOT NULL DEFAULT 'Not available',
    publication_date text NOT NULL DEFAULT 'Not available',
    deadline text NOT NULL DEFAULT 'Not available',
    status text NOT NULL DEFAULT 'Open'
        CHECK (status IN ('Open', 'Closed', 'Upcoming', 'Not available')),
    dataset_badge text NOT NULL DEFAULT 'None'
        CHECK (dataset_badge IN ('Official', 'Suggested', 'None')),
    dataset_name text NOT NULL DEFAULT 'Not available',
    dataset_link text NOT NULL DEFAULT 'Not available',
    created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Student bookmarks
CREATE TABLE IF NOT EXISTS public.bookmarks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    problem_id uuid NOT NULL REFERENCES public.problems(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_profile_problem_bookmark UNIQUE (profile_id, problem_id)
);

-- 7. Role-based access control table
CREATE TABLE IF NOT EXISTS public.user_roles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
    role text NOT NULL DEFAULT 'student'
        CHECK (role IN ('student', 'admin')),
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Helper function to check admin role without RLS recursion
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.user_roles
        WHERE user_id = auth.uid()
          AND role = 'admin'
    );
$$;

-- ============================================================
-- Row Level Security (RLS)
-- ============================================================

ALTER TABLE public.domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.problems ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Domains: readable by everyone; writable only by admins
CREATE POLICY "Domains are viewable by everyone"
    ON public.domains FOR SELECT
    USING (true);

CREATE POLICY "Admins can insert domains"
    ON public.domains FOR INSERT
    WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update domains"
    ON public.domains FOR UPDATE
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete domains"
    ON public.domains FOR DELETE
    USING (public.is_admin());

-- Skills: readable by everyone; writable only by admins
CREATE POLICY "Skills are viewable by everyone"
    ON public.skills FOR SELECT
    USING (true);

CREATE POLICY "Admins can insert skills"
    ON public.skills FOR INSERT
    WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update skills"
    ON public.skills FOR UPDATE
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete skills"
    ON public.skills FOR DELETE
    USING (public.is_admin());

-- Profiles: students access/update only their own; admins can read all
CREATE POLICY "Users can view own profile or admin can view all"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "Users can insert own profile"
    ON public.profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- Profile Skills: students manage only their own skills
CREATE POLICY "Users can view own profile skills"
    ON public.profile_skills FOR SELECT
    USING (auth.uid() = profile_id OR public.is_admin());

CREATE POLICY "Users can add own profile skills"
    ON public.profile_skills FOR INSERT
    WITH CHECK (auth.uid() = profile_id);

CREATE POLICY "Users can remove own profile skills"
    ON public.profile_skills FOR DELETE
    USING (auth.uid() = profile_id);

-- Problems: readable by everyone; insert/update/delete restricted to admins
CREATE POLICY "Problems are viewable by everyone"
    ON public.problems FOR SELECT
    USING (true);

CREATE POLICY "Admins can insert problems"
    ON public.problems FOR INSERT
    WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update problems"
    ON public.problems FOR UPDATE
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete problems"
    ON public.problems FOR DELETE
    USING (public.is_admin());

-- Bookmarks: students manage only their own bookmarks
CREATE POLICY "Users can view own bookmarks"
    ON public.bookmarks FOR SELECT
    USING (auth.uid() = profile_id);

CREATE POLICY "Users can create own bookmarks"
    ON public.bookmarks FOR INSERT
    WITH CHECK (auth.uid() = profile_id);

CREATE POLICY "Users can delete own bookmarks"
    ON public.bookmarks FOR DELETE
    USING (auth.uid() = profile_id);

-- User Roles: users can read own role; only admins can view all or modify roles
CREATE POLICY "Users can view own role or admin can view all"
    ON public.user_roles FOR SELECT
    USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Admins can insert user roles"
    ON public.user_roles FOR INSERT
    WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update user roles"
    ON public.user_roles FOR UPDATE
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete user roles"
    ON public.user_roles FOR DELETE
    USING (public.is_admin());

-- ============================================================
-- Table-level Privileges (RLS still enforces row restrictions)
-- ============================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON TABLE public.skills, public.domains, public.problems TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.skills, public.domains, public.problems TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.profile_skills TO authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.bookmarks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_roles TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

