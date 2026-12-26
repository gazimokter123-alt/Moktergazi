-- মতামত ও পরামর্শ: সমস্যার মতোই জমা হয়, শুধু ধরন 'idea'। একই গোপনীয়তা, সীমা ও ইমেইল কাজে লাগে।
alter table public.problems drop constraint problems_category_check;
alter table public.problems add constraint problems_category_check
  check (category in ('road','water','electricity','health','education','security','service','other','idea'));
