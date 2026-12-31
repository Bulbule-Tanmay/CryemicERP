-- CryemicERP Phase 1: Schema & Table Grants for Supabase Roles
-- RLS policies in 0002_rls_policies.sql enforce row-level access;
-- PostgreSQL GRANTs are still required for authenticated & service_role to access tables.

grant usage on schema public to anon, authenticated, service_role;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

alter default privileges in schema public
  grant all on tables to service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
