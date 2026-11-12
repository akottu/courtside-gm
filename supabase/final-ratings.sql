-- Store post-chemistry team ratings (what the simulation actually used).
-- Null on older rows saved before this column existed.
ALTER TABLE public.games ADD COLUMN IF NOT EXISTS user_final_rating numeric(5, 2);
ALTER TABLE public.games ADD COLUMN IF NOT EXISTS cpu_final_rating numeric(5, 2);
