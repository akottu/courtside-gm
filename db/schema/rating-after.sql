-- Each finished rated game remembers the rating it left you at, so its
-- results can show "Blacktop rating 1015 → 1000 (−15)" later on too.
alter table public.matches add column if not exists host_rating_after integer;
alter table public.matches add column if not exists guest_rating_after integer;
alter table public.group_members add column if not exists rating_after integer;
