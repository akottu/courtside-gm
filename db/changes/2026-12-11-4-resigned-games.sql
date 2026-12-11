-- Resigning a game against the CPU (2026-12-11): the game is saved as a loss
-- with whatever was drafted, marked resigned. It's rated as a loss and pays no
-- coins (src/server/rewards.ts), so resigning can't farm loss coins.
-- Run BEFORE the deploy: the browser starts sending resigned = true.
alter table public.games add column if not exists resigned boolean not null default false;
