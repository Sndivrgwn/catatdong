-- ============================================================================
-- Migration 0004: Fungsi Transaksi Berulang & Jadwal pg_cron (Poin 8.1)
-- Catatan: Pastikan ekstensi `pg_cron` sudah diaktifkan di Supabase Dashboard
--          (Database -> Extensions -> pg_cron) sebelum menjalankan baris cron.
-- ============================================================================

create or replace function public.run_recurring_rules() returns void
language plpgsql security definer set search_path = public as $$
declare
  r record;
begin
  for r in
    select * from public.recurring_rules
    where is_active
      and next_run_date <= current_date
      and (end_date is null or next_run_date <= end_date)
    for update skip locked
  loop
    while r.next_run_date <= current_date
      and (r.end_date is null or r.next_run_date <= r.end_date)
    loop
      insert into public.transactions (
        workspace_id,
        created_by,
        type,
        account_id,
        category_id,
        amount,
        transaction_date,
        note,
        recurring_rule_id
      )
      values (
        r.workspace_id,
        r.created_by,
        r.type,
        r.account_id,
        r.category_id,
        r.amount,
        r.next_run_date,
        r.note,
        r.id
      );

      r.next_run_date := (case r.frequency
        when 'daily'   then r.next_run_date + (r.interval_count || ' day')::interval
        when 'weekly'  then r.next_run_date + (r.interval_count * 7 || ' day')::interval
        when 'monthly' then r.next_run_date + (r.interval_count || ' month')::interval
        when 'yearly'  then r.next_run_date + (r.interval_count || ' year')::interval
      end)::date;
    end loop;

    update public.recurring_rules
    set next_run_date = r.next_run_date
    where id = r.id;
  end loop;
end $$;

-- Jadwalkan eksekusi harian pukul 17:10 UTC (00:10 WIB) jika pg_cron tersedia
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('recurring-daily')
    where exists (select 1 from cron.job where jobname = 'recurring-daily');

    perform cron.schedule(
      'recurring-daily',
      '10 17 * * *',
      $cron$select public.run_recurring_rules()$cron$
    );
  end if;
end $$;
