-- The Superstar CPU level is now called All-NBA. Group games store their
-- CPUs' names ("CPU 3 (Superstar)"), so rename the ones already saved.
-- (The level's id stays "superstar"; only the name people see changes.)
update group_members set name = replace(name, '(Superstar)', '(All-NBA)') where name like '%(Superstar)%';
update group_matches set state = replace(state::text, '(Superstar)', '(All-NBA)')::jsonb where state::text like '%(Superstar)%';
update group_matches set results = replace(results::text, '(Superstar)', '(All-NBA)')::jsonb where results::text like '%(Superstar)%';
update group_matches set gauntlet = replace(gauntlet::text, '(Superstar)', '(All-NBA)')::jsonb where gauntlet::text like '%(Superstar)%';
