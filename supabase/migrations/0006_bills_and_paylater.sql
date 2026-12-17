-- ============================================================================
-- Migration 0006: PayLater Account Type & Bills (Tagihan) Table
-- Menambahkan tipe akun `paylater`, metadata kredit (limit, tgl cetak, tgl jatuh
-- tempo) pada tabel `accounts`, serta tabel `bills` beserta RLS & privileges.
-- ============================================================================

-- 1. Tambah nilai 'paylater' ke enum account_type
alter type public.account_type add value if not exists 'paylater';

-- 2. Buat enum bill_status secara idempotent
do $$
begin
  create type public.bill_status as enum ('unpaid', 'paid');
exception
  when duplicate_object then null;
end $$;

-- 3. Tambah kolom opsional limit kredit & siklus tagihan di tabel accounts
alter table public.accounts
  add column if not exists credit_limit numeric(14, 2) null,
  add column if not exists billing_day smallint null,
  add column if not exists due_day smallint null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'accounts_credit_limit_check'
  ) then
    alter table public.accounts
      add constraint accounts_credit_limit_check
      check (credit_limit is null or credit_limit >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'accounts_billing_day_check'
  ) then
    alter table public.accounts
      add constraint accounts_billing_day_check
      check (billing_day is null or (billing_day >= 1 and billing_day <= 31));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'accounts_due_day_check'
  ) then
    alter table public.accounts
      add constraint accounts_due_day_check
      check (due_day is null or (due_day >= 1 and due_day <= 31));
  end if;
end $$;

-- 4. Buat tabel bills (Tagihan PayLater, Kartu Kredit, & Tagihan Manual)
create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  account_id uuid null references public.accounts(id) on delete cascade,
  transaction_id uuid null references public.transactions(id) on delete cascade,
  category_id uuid null references public.categories(id) on delete set null,
  created_by uuid not null references public.profiles(id),
  title text not null,
  amount numeric(14, 2) not null check (amount > 0),
  due_date date not null,
  status public.bill_status not null default 'unpaid',
  installment_number smallint not null default 1 check (installment_number >= 1),
  installment_total smallint not null default 1 check (installment_total >= installment_number),
  note text null,
  paid_at timestamptz null,
  paid_transaction_id uuid null references public.transactions(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Indexes untuk query halaman Tagihan & Dashboard
create index if not exists idx_bills_workspace_status_due
  on public.bills(workspace_id, status, due_date);

create index if not exists idx_bills_account
  on public.bills(account_id)
  where account_id is not null;

create index if not exists idx_bills_transaction
  on public.bills(transaction_id)
  where transaction_id is not null;

-- 6. Aktifkan RLS & Policies untuk tabel bills
alter table public.bills enable row level security;

create policy "read workspace bills" on public.bills
  for select to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor','viewer']::workspace_role[]));

create policy "insert workspace bills" on public.bills
  for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[])
    and created_by = (select auth.uid())
    and (
      account_id is null
      or exists (
        select 1 from public.accounts a
        where a.id = account_id and a.workspace_id = bills.workspace_id
      )
    )
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.workspace_id = bills.workspace_id
      )
    )
    and (
      transaction_id is null
      or exists (
        select 1 from public.transactions t
        where t.id = transaction_id and t.workspace_id = bills.workspace_id
      )
    )
  );

create policy "update workspace bills" on public.bills
  for update to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]))
  with check (
    public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[])
    and (
      account_id is null
      or exists (
        select 1 from public.accounts a
        where a.id = account_id and a.workspace_id = bills.workspace_id
      )
    )
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.workspace_id = bills.workspace_id
      )
    )
    and (
      paid_transaction_id is null
      or exists (
        select 1 from public.transactions t
        where t.id = paid_transaction_id and t.workspace_id = bills.workspace_id
      )
    )
  );

create policy "delete workspace bills" on public.bills
  for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]));

-- 7. Privileges untuk role authenticated
grant select, insert, update, delete on public.bills to authenticated;
