-- Franchise of the Month lists season versions ("2009 Kobe Bryant"): each lot
-- records which season it is, so a version listed once this month never comes back
-- (another season of the same player can).
--
-- Run before the deploy. (If it runs after, the board keeps working: new lots are
-- listed without their season until it's there, and show the player at his best.)

begin;

alter table public.franchise_lots add column if not exists season integer;

commit;
