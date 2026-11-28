-- Store what stat snapshot triggered the current nickname.
-- Only regenerate when the basis has changed.
-- Format: "wins:10|streak:W5|sweeps:3|comebacks:2|heartbreakers:1|fav:modern-day|best:92.4"
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS gm_title_basis text;

notify pgrst, 'reload schema';
