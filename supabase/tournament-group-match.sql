-- Add group_match_id to link resolved tournaments to their group match results page
ALTER TABLE public.daily_tournaments ADD COLUMN IF NOT EXISTS group_match_id uuid REFERENCES public.group_matches(id);

notify pgrst, 'reload schema';
