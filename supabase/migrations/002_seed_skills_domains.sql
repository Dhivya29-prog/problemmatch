-- Seed initial domains and skills for ProblemMatch (conflict-safe)
-- Run this in the Supabase SQL Editor after 001_grant_table_permissions.sql.

INSERT INTO public.domains (name) VALUES
    ('Artificial Intelligence & Machine Learning'),
    ('Data Science & Analytics'),
    ('Healthcare & Bioinformatics'),
    ('Agriculture & Sustainability'),
    ('Smart Cities & IoT'),
    ('Space & Geospatial'),
    ('Cybersecurity'),
    ('FinTech')
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.skills (name) VALUES
    ('Python'),
    ('SQL'),
    ('Machine Learning'),
    ('Deep Learning'),
    ('Data Analysis'),
    ('Computer Vision'),
    ('Natural Language Processing'),
    ('React'),
    ('FastAPI'),
    ('GIS / Remote Sensing'),
    ('IoT'),
    ('Cloud Computing')
ON CONFLICT (name) DO NOTHING;
