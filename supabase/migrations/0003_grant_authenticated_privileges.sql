-- ============================================================================
-- Migration 0003: Grant Table, Sequence, View & Function Privileges
-- Di Postgres/Supabase, RLS membatasi BARIS, tetapi role `authenticated`
-- tetap membutuhkan hak akses dasar (GRANT) pada schema, tabel, view, & fungsi.
-- Role `anon` sengaja tidak diberi akses agar tetap zero-trust.
-- ============================================================================

grant usage on schema public to authenticated;

grant select, insert, update, delete on all tables in schema public to authenticated;

grant usage, select on all sequences in schema public to authenticated;

grant execute on function public.has_workspace_role(uuid, public.workspace_role[]) to authenticated;
grant execute on function public.monthly_summary(uuid, date) to authenticated;

-- Pastikan tabel/sequence baru di masa depan juga otomatis mendapat privilege untuk authenticated
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;

alter default privileges in schema public
  grant usage, select on sequences to authenticated;
