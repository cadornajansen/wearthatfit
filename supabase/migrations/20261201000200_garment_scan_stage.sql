alter table public.ai_jobs
  add column scan_stage text
  check (scan_stage in ('categorizing', 'preparing'));
