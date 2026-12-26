-- খোঁজার ফলাফলে পিতা ও মাতার নাম, আর জন্মসাল
alter table private.voters add column father text, add column mother text;

do $do$
declare
  d text;
  e text;
begin
  d := pg_get_functiondef('public.find_voter_by_name(text, int)'::regprocedure);
  e := replace(replace(d, 'select v.name, v.serial,', 'select v.name, v.father, v.mother, v.serial,'),
    '''born'', born,', '''born'', born, ''father'', father, ''mother'', mother,');
  if length(e) <> length(d) + 56 then raise exception 'find_voter_by_name: % %', length(d), length(e); end if;
  execute e;
  d := pg_get_functiondef('public.find_voter(date, text)'::regprocedure);
  e := replace(d, '''serial'', m.serial,', '''serial'', m.serial, ''father'', m.father, ''mother'', m.mother, ''born'', extract(year from m.dob)::int,');
  if e = d then raise exception 'find_voter'; end if;
  execute e;
end $do$;
