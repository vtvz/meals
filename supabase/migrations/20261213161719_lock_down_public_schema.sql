-- Equivalent of the dashboard "Data access" checkboxes:
--   [ ] Grant API access to new tables automatically
--   [x] Enable RLS on new tables automatically
--
-- Every new object in `public` starts with no API access and RLS on.
-- Access must be granted explicitly and governed by RLS policies.

-- 1. No automatic grants to API roles for objects created by `postgres`
--    (the role that runs migrations).
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;

alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;

-- Functions are executable by PUBLIC by default, so revoke that too.
alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated;

-- 2. Enable RLS on every table created in `public`.
create or replace function public.rls_auto_enable()
returns event_trigger
language plpgsql
set search_path = ''
as $$
declare
  cmd record;
begin
  for cmd in
    select object_identity
    from pg_event_trigger_ddl_commands()
    where object_type = 'table'
      and schema_name = 'public'
  loop
    execute format('alter table %s enable row level security', cmd.object_identity);
  end loop;
end;
$$;

revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

drop event trigger if exists rls_auto_enable;

create event trigger rls_auto_enable
  on ddl_command_end
  when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  execute function public.rls_auto_enable();
