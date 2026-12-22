-- Migration: Grant PostgreSQL table-level privileges while preserving all RLS policies.
-- Cause: RLS policies filter rows only after PostgreSQL table-level GRANT checks pass.
-- Run this in the Supabase SQL Editor.

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Publicly readable catalog & problem tables (writes still restricted to admins by RLS)
GRANT SELECT ON TABLE public.skills, public.domains, public.problems TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.skills, public.domains, public.problems TO authenticated;

-- Student-owned tables (row access restricted to auth.uid() by RLS)
GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.profile_skills TO authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.bookmarks TO authenticated;

-- Role table (students can read own role; only admins can modify roles via RLS)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_roles TO authenticated;

-- Helper function used in RLS policies
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;
