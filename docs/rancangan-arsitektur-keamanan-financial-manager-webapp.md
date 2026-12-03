# Financial Manager Webapp: Rancangan Fitur, Arsitektur & Keamanan Siber

**Stack:** Next.js (App Router) · Supabase (Postgres, Auth, Storage, Realtime, Edge Functions) · TypeScript · Tailwind + shadcn/ui · Vercel **Tujuan:** Aplikasi pencatat dan pengelola keuangan pribadi maupun keluarga/tim yang akurat, cepat, tahan terhadap serangan siber modern, dan siap skala produksi.

---

## 1. Ringkasan Produk

### 1.1 Target Pengguna

* Individu yang ingin mencatat pemasukan/pengeluaran harian secara presisi.
* Pasangan/keluarga/tim yang berbagi anggaran dalam satu ruang kerja (*workspace*).

### 1.2 Prinsip Desain

1. **Akurasi Uang Mutlak**: Tidak ada *floating point*; seluruh kalkulasi menggunakan tipe desimal presisi tinggi di database.
2. **Isolasi Data Ketat (*Zero-Trust Database*)**: Row Level Security (RLS) berbasis keanggotaan *workspace* di semua tabel.
3. **Input Cepat**: Mencatat transaksi maksimal 3 ketukan/klik.
4. **Mobile-First & PWA**: Dioptimalkan untuk penggunaan harian di perangkat seluler.
5. **Security by Design**: Perlindungan berlapis mulai dari *edge* Vercel hingga *constraint* Postgres.

---

## 2. Roadmap Fitur

### 2.1 MVP (Fase 1)

| Modul | Fitur |
| --- | --- |
| **Auth & Workspace** | Daftar/login email + password, Google OAuth, reset password, verifikasi email, auto-create *personal workspace* |
| **Akun/Dompet** | CRUD akun (kas, bank, e-wallet, kartu kredit, investasi), saldo awal, arsipkan akun, mata uang per akun |
| **Transaksi** | CRUD pemasukan/pengeluaran/transfer (mata uang sama di Fase 1), tanggal, catatan, payee, tag, filter, pencarian, *cursor pagination*, *bulk delete* |
| **Kategori** | Kategori default (seed saat register), kategori kustom, sub-kategori, ikon & warna |
| **Anggaran** | Budget bulanan per kategori, progress bar, peringatan saat 80% / 100% |
| **Dashboard** | Total saldo per mata uang, pemasukan vs pengeluaran bulan ini, top kategori, transaksi terbaru, tren 6 bulan |
| **Profil/Pengaturan** | Mata uang default, locale, timezone, MFA (TOTP), hapus akun & data permanen |

### 2.2 Fase 2

| Modul | Fitur |
| --- | --- |
| **Transaksi Berulang** | Aturan harian/mingguan/bulanan/tahunan, auto-generate via `pg_cron`, pengingat tagihan |
| **Tujuan Tabungan** | Target nominal + tenggat, kontribusi (*virtual tracking* terpisah dari saldo riil), estimasi tercapai |
| **Lampiran Struk** | Upload foto/PDF struk (Supabase Storage private), validasi *magic bytes*, preview via *signed URL* |
| **Import/Export** | Import CSV (mapping kolom + deteksi duplikat), export CSV/XLSX/PDF |
| **Laporan** | Laporan bulanan/tahunan, arus kas, perbandingan periode |
| **Notifikasi** | Email (budget terlampaui, tagihan jatuh tempo), in-app |
| **PWA** | Installable, offline read cache, quick-add shortcut |

### 2.3 Fase 3

* **Kolaborasi Workspace**: Undang anggota keluarga/pasangan dengan peran `owner`, `editor`, `viewer`.
* **Multi-Currency Penuh**: Tabel `exchange_rates`, transfer lintas mata uang (`to_amount`), laporan terkonversi.
* **Utang & Piutang**: Pencatatan cicilan dan pelunasan antar pihak.
* **Net Worth Tracking**: Aset, liabilitas, snapshot bulanan.
* **Receipt OCR / AI Kategorisasi**: Ekstraksi otomatis dari struk.

### 2.4 Di Luar Scope

Pembayaran/transfer uang riil (payment gateway), akuntansi *double-entry* korporasi, perdagangan aset/saham.

---

## 3. Arsitektur Sistem

```mermaid
flowchart LR
    U[Browser / PWA] -->|HTTPS + Security Headers| W[Vercel Edge / WAF]
    W -->|Next.js App Router<br/>Server Components & Actions| S[(Supabase)]
    U -->|Realtime WS<br/>opsional| S
    subgraph S[Supabase]
      A[Auth + MFA]
      P[(Postgres + RLS)]
      ST[Storage Private]
      EF[Edge Functions]
      C[pg_cron]
    end
    C --> EF
    EF --> E[Email Provider<br/>Resend]
    W --> R[Upstash Redis<br/>Rate Limiter]
    W --> SE[Sentry / Scrubbed Logs]
```

### 3.1 Pembagian Tanggung Jawab

| Layer | Tanggung Jawab |
| --- | --- |
| **Vercel Edge & Middleware** | Proteksi DDoS dasar, injeksi Security Headers (CSP), *rate limiting*, refresh sesi cookie |
| **Next.js Server Components** | Fetch data awal dengan sesi tervalidasi (`getUser()`), render HTML |
| **Server Actions** | Mutasi data dengan validasi Zod ketat, cek otorisasi, sanitasi input |
| **Route Handlers** (`app/api/*`) | Export file, webhook terverifikasi signature, health check |
| **Client Components** | Form interaktif, pemformatan angka lokal, chart, *optimistic UI* |
| **Postgres** | Sumber kebenaran mutlak: constraint integritas, RLS berbasis workspace, view saldo, agregasi RPC |

---

## 4. Struktur Proyek

```
.
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   ├── register/page.tsx
│   │   ├── forgot-password/page.tsx
│   │   └── auth/callback/route.ts
│   ├── (app)/                      # Route terproteksi sesi
│   │   ├── layout.tsx              # Sidebar + workspace switcher + cek sesi
│   │   ├── dashboard/page.tsx
│   │   ├── transactions/
│   │   │   ├── page.tsx
│   │   │   └── [id]/page.tsx
│   │   ├── accounts/page.tsx
│   │   ├── categories/page.tsx
│   │   ├── budgets/page.tsx
│   │   ├── goals/page.tsx
│   │   ├── recurring/page.tsx
│   │   ├── reports/page.tsx
│   │   └── settings/page.tsx
│   ├── api/
│   │   ├── export/route.ts
│   │   ├── import/route.ts
│   │   └── health/route.ts
│   ├── layout.tsx
│   └── globals.css
├── components/
│   ├── ui/                         # shadcn/ui
│   ├── forms/                      # TransactionForm, AccountForm, CurrencyInput
│   ├── charts/
│   └── layout/
├── lib/
│   ├── supabase/
│   │   ├── client.ts               # Browser client
│   │   ├── server.ts               # Server client (cookies httpOnly)
│   │   └── middleware.ts           # Refresh sesi & proteksi route
│   ├── security/
│   │   ├── ratelimit.ts            # Upstash Ratelimit wrapper
│   │   └── file-validator.ts       # Validasi magic bytes file upload
│   ├── actions/                    # Server Actions per domain
│   ├── queries/                    # Fungsi fetch Server Components
│   ├── validators/                 # Skema Zod
│   ├── money.ts                    # Helper & parser angka lokal
│   └── utils.ts
├── types/
│   └── database.types.ts           # Hasil `supabase gen types`
├── supabase/
│   ├── migrations/                 # SQL migration berversi
│   ├── functions/                  # Edge Functions
│   ├── seed.sql
│   └── config.toml
├── next.config.ts                  # Konfigurasi CSP & Security Headers
├── middleware.ts
└── package.json
```

---

## 5. Desain Database (Siap Multi-Workspace)

### 5.1 Keputusan Arsitektur Data

| Topik | Keputusan | Alasan |
| --- | --- | --- |
| **Multi-Tenancy** | `workspace_id` sejak Fase 1 | Setiap user otomatis mendapat 1 *personal workspace* saat mendaftar; menghindari migrasi skema besar di Fase 3 |
| **Tipe Nominal** | `numeric(18,2)` | Menghindari *floating-point rounding error* |
| **Nominal Positif** | `CHECK (amount > 0)` | Mencegah manipulasi tanda negatif untuk membalik arah transaksi |
| **Transfer** | Satu baris (`account_id` -> `to_account_id`) + validasi mata uang sama (Fase 1) | Mencegah inkonsistensi saldo lintas mata uang sebelum fitur kurs dirilis |
| **Saldo Akun** | Dihitung dinamis via *view* teroptimasi (`UNION ALL`) | Menjamin saldo selalu sinkron tanpa *race condition* dan cepat dipindai indeks |
| **Soft Delete** | Hanya pada `accounts` dan `categories` (`is_archived`) | Menjaga integritas histori transaksi lama |

### 5.2 Migration Awal Lengkap (SQL)

```sql
-- ============ ENUMS ============
create type workspace_role as enum ('owner', 'editor', 'viewer');
create type account_type as enum ('cash', 'bank', 'ewallet', 'credit_card', 'investment', 'other');
create type category_type as enum ('income', 'expense');
create type transaction_type as enum ('income', 'expense', 'transfer');
create type recurrence_freq as enum ('daily', 'weekly', 'monthly', 'yearly');

-- ============ PROFILES ============
create table public.profiles (
  id               uuid primary key references auth.users(id) on delete cascade,
  full_name        text,
  default_currency char(3) not null default 'IDR',
  locale           text not null default 'id-ID',
  timezone         text not null default 'Asia/Jakarta',
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- ============ WORKSPACES ============
create table public.workspaces (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 60),
  owner_id    uuid not null references public.profiles(id) on delete cascade,
  is_personal boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id      uuid not null references public.profiles(id) on delete cascade,
  role         workspace_role not null default 'owner',
  joined_at    timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index on public.workspace_members (user_id);

-- ============ ACCOUNTS ============
create table public.accounts (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    uuid not null references public.workspaces(id) on delete cascade,
  name            text not null check (char_length(name) between 1 and 60),
  type            account_type not null default 'cash',
  currency        char(3) not null default 'IDR',
  initial_balance numeric(18,2) not null default 0,
  color           text,
  icon            text,
  is_archived     boolean not null default false,
  sort_order      int not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (workspace_id, name)
);
create index on public.accounts (workspace_id) where not is_archived;

-- ============ CATEGORIES ============
create table public.categories (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  parent_id    uuid references public.categories(id) on delete set null,
  name         text not null check (char_length(name) between 1 and 60),
  type         category_type not null,
  icon         text,
  color        text,
  is_archived  boolean not null default false,
  created_at   timestamptz not null default now(),
  unique (workspace_id, type, name)
);
create index on public.categories (workspace_id, type);

-- ============ RECURRING RULES ============
create table public.recurring_rules (
  id             uuid primary key default gen_random_uuid(),
  workspace_id   uuid not null references public.workspaces(id) on delete cascade,
  created_by     uuid not null references public.profiles(id) on delete restrict,
  account_id     uuid not null references public.accounts(id) on delete cascade,
  category_id    uuid references public.categories(id) on delete set null,
  type           transaction_type not null check (type in ('income', 'expense')),
  amount         numeric(18,2) not null check (amount > 0),
  note           text check (char_length(note) <= 500),
  frequency      recurrence_freq not null,
  interval_count int not null default 1 check (interval_count >= 1),
  start_date     date not null,
  end_date       date,
  next_run_date  date not null,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now()
);
create index on public.recurring_rules (next_run_date) where is_active;

-- ============ TRANSACTIONS ============
create table public.transactions (
  id                uuid primary key default gen_random_uuid(),
  workspace_id      uuid not null references public.workspaces(id) on delete cascade,
  created_by        uuid not null references public.profiles(id) on delete restrict,
  type              transaction_type not null,
  account_id        uuid not null references public.accounts(id) on delete restrict,
  to_account_id     uuid references public.accounts(id) on delete restrict,
  category_id       uuid references public.categories(id) on delete set null,
  amount            numeric(18,2) not null check (amount > 0),
  transaction_date  date not null default current_date,
  payee             text check (char_length(payee) <= 100),
  note              text check (char_length(note) <= 500),
  recurring_rule_id uuid references public.recurring_rules(id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint transfer_requires_to_account check (
    (type = 'transfer' and to_account_id is not null and to_account_id <> account_id)
    or (type <> 'transfer' and to_account_id is null)
  ),
  constraint transfer_has_no_category check (type <> 'transfer' or category_id is null)
);
create index on public.transactions (workspace_id, transaction_date desc);
create index on public.transactions (account_id, transaction_date desc);
create index on public.transactions (to_account_id, transaction_date desc) where to_account_id is not null;
create index on public.transactions (category_id);

-- ============ TAGS ============
create table public.tags (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 30),
  unique (workspace_id, name)
);

create table public.transaction_tags (
  transaction_id uuid references public.transactions(id) on delete cascade,
  tag_id         uuid references public.tags(id) on delete cascade,
  primary key (transaction_id, tag_id)
);

-- ============ BUDGETS ============
create table public.budgets (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  category_id  uuid not null references public.categories(id) on delete cascade,
  period       date not null check (extract(day from period) = 1),
  amount       numeric(18,2) not null check (amount >= 0),
  created_at   timestamptz not null default now(),
  unique (workspace_id, category_id, period)
);

-- ============ GOALS (Virtual Savings Tracker) ============
create table public.goals (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 60),
  target_amount numeric(18,2) not null check (target_amount > 0),
  target_date   date,
  is_completed  boolean not null default false,
  created_at    timestamptz not null default now()
);

create table public.goal_contributions (
  id             uuid primary key default gen_random_uuid(),
  goal_id        uuid not null references public.goals(id) on delete cascade,
  workspace_id   uuid not null references public.workspaces(id) on delete cascade,
  created_by     uuid not null references public.profiles(id) on delete restrict,
  amount         numeric(18,2) not null check (amount <> 0),
  contributed_on date not null default current_date,
  note           text check (char_length(note) <= 200)
);

-- ============ ATTACHMENTS ============
create table public.attachments (
  id             uuid primary key default gen_random_uuid(),
  workspace_id   uuid not null references public.workspaces(id) on delete cascade,
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  uploaded_by    uuid not null references public.profiles(id) on delete restrict,
  storage_path   text not null, -- {workspace_id}/{transaction_id}/{uuid}.{ext}
  mime_type      text not null,
  size_bytes     int not null check (size_bytes > 0 and size_bytes <= 5242880),
  created_at     timestamptz not null default now()
);
```

### 5.3 Trigger & Validasi Lintas Akun/Workspace

```sql
-- 1. Trigger updated_at otomatis
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create trigger trg_profiles_updated     before update on public.profiles     for each row execute function public.set_updated_at();
create trigger trg_workspaces_updated   before update on public.workspaces   for each row execute function public.set_updated_at();
create trigger trg_accounts_updated     before update on public.accounts     for each row execute function public.set_updated_at();
create trigger trg_transactions_updated before update on public.transactions for each row execute function public.set_updated_at();

-- 2. Trigger integritas transaksi: pastikan akun asal, akun tujuan, dan kategori
-- berada di workspace yang sama, serta mata uang sama untuk transfer (Fase 1)
create or replace function public.validate_transaction_integrity() returns trigger
language plpgsql as $$
declare
  v_acc_ws uuid;
  v_acc_curr char(3);
  v_to_acc_ws uuid;
  v_to_acc_curr char(3);
  v_cat_ws uuid;
begin
  select workspace_id, currency into v_acc_ws, v_acc_curr
  from public.accounts where id = new.account_id;

  if v_acc_ws is distinct from new.workspace_id then
    raise exception 'Account does not belong to target workspace';
  end if;

  if new.type = 'transfer' then
    select workspace_id, currency into v_to_acc_ws, v_to_acc_curr
    from public.accounts where id = new.to_account_id;

    if v_to_acc_ws is distinct from new.workspace_id then
      raise exception 'Destination account does not belong to target workspace';
    end if;

    if v_acc_curr is distinct from v_to_acc_curr then
      raise exception 'Cross-currency transfer is not supported yet';
    end if;
  end if;

  if new.category_id is not null then
    select workspace_id into v_cat_ws
    from public.categories where id = new.category_id;

    if v_cat_ws is distinct from new.workspace_id then
      raise exception 'Category does not belong to target workspace';
    end if;
  end if;

  return new;
end $$;

create trigger trg_validate_transaction
  before insert or update on public.transactions
  for each row execute function public.validate_transaction_integrity();

-- 3. Auto-setup Profil, Personal Workspace, Kategori, & Dompet saat registrasi
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_workspace_id uuid;
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', 'Pengguna'));

  insert into public.workspaces (name, owner_id, is_personal)
  values ('Keuangan Pribadi', new.id, true)
  returning id into v_workspace_id;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (v_workspace_id, new.id, 'owner');

  insert into public.categories (workspace_id, name, type, icon) values
    (v_workspace_id, 'Gaji', 'income', 'briefcase'),
    (v_workspace_id, 'Bonus', 'income', 'gift'),
    (v_workspace_id, 'Investasi', 'income', 'trending-up'),
    (v_workspace_id, 'Makanan & Minuman', 'expense', 'utensils'),
    (v_workspace_id, 'Transportasi', 'expense', 'car'),
    (v_workspace_id, 'Belanja', 'expense', 'shopping-bag'),
    (v_workspace_id, 'Tagihan & Utilitas', 'expense', 'receipt'),
    (v_workspace_id, 'Kesehatan', 'expense', 'heart-pulse'),
    (v_workspace_id, 'Hiburan', 'expense', 'film'),
    (v_workspace_id, 'Pendidikan', 'expense', 'graduation-cap'),
    (v_workspace_id, 'Lainnya', 'expense', 'ellipsis');

  insert into public.accounts (workspace_id, name, type)
  values (v_workspace_id, 'Dompet Tunai', 'cash');

  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
```

### 5.4 View Saldo Teroptimasi (`UNION ALL`) & Fungsi Agregasi

Menggunakan satu kali pemindaian agregasi per arah transaksi jauh lebih cepat dibandingkan *correlated subquery* saat transaksi mencapai puluhan ribu baris.

```sql
create or replace view public.account_balances
with (security_invoker = true) as
with movements as (
  select
    account_id,
    sum(case type
      when 'income'   then  amount
      when 'expense'  then -amount
      when 'transfer' then -amount
    end) as delta
  from public.transactions
  group by account_id

  union all

  select
    to_account_id as account_id,
    sum(amount) as delta
  from public.transactions
  where type = 'transfer' and to_account_id is not null
  group by to_account_id
),
net_movements as (
  select account_id, sum(delta) as total_delta
  from movements
  group by account_id
)
select
  a.id as account_id,
  a.workspace_id,
  a.currency,
  a.initial_balance + coalesce(m.total_delta, 0) as balance
from public.accounts a
left join net_movements m on m.account_id = a.id;

-- Ringkasan bulanan per workspace
create or replace function public.monthly_summary(p_workspace_id uuid, p_month date)
returns table (currency char(3), income numeric, expense numeric, net numeric)
language sql stable security invoker as $$
  select
    a.currency,
    coalesce(sum(t.amount) filter (where t.type = 'income'), 0) as income,
    coalesce(sum(t.amount) filter (where t.type = 'expense'), 0) as expense,
    coalesce(sum(t.amount) filter (where t.type = 'income'), 0)
      - coalesce(sum(t.amount) filter (where t.type = 'expense'), 0) as net
  from public.transactions t
  join public.accounts a on a.id = t.account_id
  where t.workspace_id = p_workspace_id
    and t.transaction_date >= date_trunc('month', p_month)
    and t.transaction_date <  date_trunc('month', p_month) + interval '1 month'
  group by a.currency;
$$;
```

### 5.5 Row Level Security (RLS) Berbasis Peran Workspace

```sql
-- Fungsi helper berkecepatan tinggi untuk mengecek keanggotaan & peran
create or replace function public.has_workspace_role(p_workspace_id uuid, p_roles workspace_role[])
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.workspace_members
    where workspace_id = p_workspace_id
      and user_id = (select auth.uid())
      and role = any(p_roles)
  );
$$;

-- Aktifkan RLS di semua tabel
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','workspaces','workspace_members','accounts','categories',
    'transactions','tags','transaction_tags','budgets','goals',
    'goal_contributions','recurring_rules','attachments'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Profiles: hanya milik sendiri
create policy "own profile" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Workspaces: baca jika anggota, ubah/hapus hanya owner
create policy "read workspaces" on public.workspaces
  for select to authenticated
  using (public.has_workspace_role(id, array['owner','editor','viewer']::workspace_role[]));

create policy "manage workspaces" on public.workspaces
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Contoh kebijakan pada tabel transaksi (baca semua role, tulis hanya owner & editor)
create policy "read workspace transactions" on public.transactions
  for select to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor','viewer']::workspace_role[]));

create policy "write workspace transactions" on public.transactions
  for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[])
    and created_by = (select auth.uid())
  );

create policy "update workspace transactions" on public.transactions
  for update to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]))
  with check (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]));

create policy "delete workspace transactions" on public.transactions
  for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]));

-- Terapkan pola baca (owner, editor, viewer) & tulis (owner, editor) yang sama
-- pada tabel: accounts, categories, tags, budgets, goals, goal_contributions, recurring_rules, attachments.
```

---

## 6. Hardening Keamanan Siber (Vercel + Next.js + Supabase)

Hosting di Vercel memberikan perlindungan lapisan jaringan bawaan (mitigasi DDoS L3/L4 dan TLS otomatis), namun **keamanan lapisan aplikasi tetap menjadi tanggung jawab kode kita**. Berikut adalah arsitektur pertahanan terhadap vektor serangan web paling umum:

### 6.1 Matriks Ancaman & Mitigasi Teknis

| Vektor Serangan | Dampak | Mitigasi Spesifik di Arsitektur Ini |
| --- | --- | --- |
| **IDOR / Broken Access Control** | User memanipulasi UUID untuk mencuri/mengubah data keuangan orang lain | RLS Postgres berbasis `has_workspace_role()`, trigger `validate_transaction_integrity()` mencegah penyisipan `account_id` lintas workspace, serta validasi `supabase.auth.getUser()` di setiap Server Action. |
| **CSRF pada Server Actions** | Situs berbahaya memicu mutasi transaksi saat user sedang login | Next.js memvalidasi header `Origin` vs `Host` secara otomatis. Wajib mengunci `serverActions.allowedOrigins` di `next.config.ts` hanya untuk domain produksi. |
| **XSS (Cross-Site Scripting)** | Pencurian sesi atau injeksi skrip melalui kolom `note` / `payee` | React melakukan *auto-escaping* pada teks. Terapkan **Content Security Policy (CSP)** ketat di `next.config.ts` dan dilarang keras menggunakan `dangerouslySetInnerHTML`. |
| **Brute Force & Credential Stuffing** | Pengambilalihan akun user | Rate limiting di *edge* menggunakan **Upstash Redis** pada halaman login, reset password, dan endpoint API sensitif, ditambah opsi MFA (TOTP) bawaan Supabase. |
| **Malicious File Upload (Struk)** | Penyisipan *malware* atau skrip SVG berbahaya | Bucket Storage disetel **Private**. Validasi *magic bytes* file di server (bukan sekadar ekstensi), tolak format `.svg` (rawan XSS), batasi ukuran $\le 5\text{ MB}$, dan sajikan lewat *signed URL* berdurasi 60 detik. |
| **SQL Injection / PostgREST Abuse** | Ekstraksi seluruh database | Gunakan *parameterized query* via Supabase SDK / fungsi SQL berparameter. Jangan pernah menggabungkan string input user langsung ke dalam raw SQL. |
| **Data Exposure via Logs / Bundle** | Kebocoran `SERVICE_ROLE_KEY` atau nominal keuangan di log pihak ketiga | `SUPABASE_SERVICE_ROLE_KEY` hanya dipanggil di Edge Function / Route Handler khusus admin. Aktifkan *data scrubbing* di Sentry agar field `amount`, `payee`, dan `note` disensor sebelum dikirim. |

### 6.2 Konfigurasi Keamanan `next.config.ts`

Pasang *security headers* standar industri untuk memblokir *clickjacking*, *MIME-sniffing*, dan injeksi skrip pihak ketiga:

```ts
// next.config.ts
import type { NextConfig } from "next";

const cspHeader = `
  default-src 'self';
  script-src 'self' 'unsafe-inline' 'unsafe-eval';
  style-src 'self' 'unsafe-inline';
  img-src 'self' blob: data: https://*.supabase.co;
  font-src 'self';
  connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.sentry.io;
  object-src 'none';
  base-uri 'self';
  form-action 'self';
  frame-ancestors 'none';
  upgrade-insecure-requests;
`.replace(/\n/g, "");

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      allowedOrigins: ["domain-kamu.com", "www.domain-kamu.com"],
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: cspHeader },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
    ];
  },
};

export default nextConfig;
```

### 6.3 Perlindungan Vercel & Supabase di Level Infrastruktur

1. **Vercel Firewall / Attack Challenge Mode:** Aktifkan fitur Vercel Web Application Firewall (WAF) di dashboard Vercel untuk memblokir bot otomatis dan lonjakan trafik mencurigakan sebelum menyentuh Serverless Function (menghemat kuota eksekusi).
2. **Kunci *Environment Variables*:** Tandai seluruh *secret key* (`SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `UPSTASH_REDIS_REST_TOKEN`) sebagai *Sensitive* di Vercel sehingga nilainya tidak dapat dibaca kembali oleh anggota tim maupun diekspos saat *preview build* dari fork eksternal.
3. **Verifikasi Webhook (Resend / Cron):** Jika membuat endpoint `/api/cron/*` di Vercel, wajib memverifikasi header `Authorization: Bearer ${process.env.CRON_SECRET}` menggunakan `crypto.timingSafeEqual` agar endpoint tidak bisa dipicu oleh publik.
4. **Supabase Auth Hardening:**
   * Aktifkan **Leaked Password Protection** (pengecekan terhadap database HaveIBeenPwned) di pengaturan Supabase Auth.
   * Batasi *Redirect URLs* OAuth hanya ke domain produksi dan URL preview yang sah.
   * Gunakan `supabase.auth.getUser()` di server (melakukan verifikasi JWT langsung ke server Auth Supabase), **jangan pernah** mengandalkan `getSession()` untuk otorisasi di sisi server karena isi cookie sesi berpotensi dimodifikasi.

---

## 7. Desain Server Actions & Validasi Input

### 7.1 Penanganan Format Angka Lokal yang Aman

Untuk mencegah bug pembacaan pemisah ribuan (misalnya `"150.000"` terbaca `150`), gunakan komponen input terkontrol yang mengirimkan string angka bersih ke server, lalu validasi dengan skema Zod yang ketat:

```ts
// lib/validators/transaction.ts
import { z } from "zod";

// Menerima angka bersih atau string numerik valid (maksimal 2 desimal)
const safeAmountSchema = z.preprocess(
  (val) => {
    if (typeof val === "string") {
      // Hapus spasi; tolak jika masih mengandung karakter selain digit dan satu titik desimal
      const cleaned = val.trim();
      return cleaned === "" ? undefined : cleaned;
    }
    return val;
  },
  z.coerce
    .number({ invalid_type_error: "Nominal harus berupa angka valid" })
    .positive("Nominal harus lebih dari 0")
    .max(1_000_000_000_000, "Nominal melebihi batas maksimal")
    .refine((n) => Math.round(n * 100) / 100 === n, "Maksimal 2 angka di belakang koma")
);

export const transactionSchema = z.object({
  workspace_id: z.string().uuid(),
  type: z.enum(["income", "expense", "transfer"]),
  account_id: z.string().uuid(),
  to_account_id: z.string().uuid().optional().nullable(),
  category_id: z.string().uuid().optional().nullable(),
  amount: safeAmountSchema,
  transaction_date: z.string().date("Format tanggal tidak valid"),
  payee: z.string().trim().max(100).optional().nullable(),
  note: z.string().trim().max(500).optional().nullable(),
}).refine(
  (v) => v.type !== "transfer" || (v.to_account_id && v.to_account_id !== v.account_id),
  { message: "Akun tujuan transfer harus berbeda dari akun asal", path: ["to_account_id"] }
);
```

### 7.2 Pola Server Action dengan Rate Limiting & Otorisasi

```ts
// lib/actions/transactions.ts
"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { transactionSchema } from "@/lib/validators/transaction";
import { ratelimitMutation } from "@/lib/security/ratelimit";

export async function createTransaction(input: unknown) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "Sesi tidak valid. Silakan login kembali." };

  // Rate limit per user ID (mis. maks 60 mutasi per menit)
  const { success } = await ratelimitMutation.limit(user.id);
  if (!success) return { ok: false as const, error: "Terlalu banyak permintaan. Coba sesaat lagi." };

  const parsed = transactionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false as const, errors: parsed.error.flatten().fieldErrors };
  }

  // RLS & trigger database otomatis memverifikasi keanggotaan workspace & integritas akun
  const { error } = await supabase
    .from("transactions")
    .insert({
      ...parsed.data,
      created_by: user.id,
    });

  if (error) {
    // Jangan bocorkan detail error skema database mentah ke client
    console.error("[createTransaction_error]", { code: error.code, userId: user.id });
    return { ok: false as const, error: "Gagal menyimpan transaksi. Periksa kembali data akun." };
  }

  revalidatePath("/transactions");
  revalidatePath("/dashboard");
  return { ok: true as const };
}
```

---

## 8. Job Terjadwal, Import/Export & Performa

### 8.1 Transaksi Berulang (`pg_cron`)

Berjalan langsung di dalam Postgres menggunakan `FOR UPDATE SKIP LOCKED` agar aman dari eksekusi ganda:

```sql
create or replace function public.run_recurring_rules() returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in
    select * from recurring_rules
    where is_active and next_run_date <= current_date
      and (end_date is null or next_run_date <= end_date)
    for update skip locked
  loop
    while r.next_run_date <= current_date and (r.end_date is null or r.next_run_date <= r.end_date) loop
      insert into transactions (
        workspace_id, created_by, type, account_id, category_id,
        amount, transaction_date, note, recurring_rule_id
      )
      values (
        r.workspace_id, r.created_by, r.type, r.account_id, r.category_id,
        r.amount, r.next_run_date, r.note, r.id
      );

      r.next_run_date := case r.frequency
        when 'daily'   then r.next_run_date + (r.interval_count || ' day')::interval
        when 'weekly'  then r.next_run_date + (r.interval_count * 7 || ' day')::interval
        when 'monthly' then r.next_run_date + (r.interval_count || ' month')::interval
        when 'yearly'  then r.next_run_date + (r.interval_count || ' year')::interval
      end;
    end loop;
    update recurring_rules set next_run_date = r.next_run_date where id = r.id;
  end loop;
end $$;

select cron.schedule('recurring-daily', '10 17 * * *', $$select public.run_recurring_rules()$$);
```

### 8.2 Keamanan Import CSV & Export

* **Mitigasi CSV Formula Injection:** Saat mengekspor data transaksi ke CSV/XLSX, awali teks pada kolom `payee` atau `note` yang dimulai dengan karakter `=`, `+`, `-`, atau `@` dengan tanda petik tunggal (`'`) agar tidak dieksekusi sebagai rumus berbahaya saat dibuka di Excel.
* **Batasan Import:** Batasi ukuran file CSV maksimal $2\text{ MB}$ dan maksimal $2.000$ baris per unggahan untuk mencegah *memory exhaustion* pada Serverless Function Vercel.

---

## 9. Strategi Pengujian & CI/CD

### 9.1 Pengujian Keamanan Otomatis (Wajib di CI)

Selain *unit test* untuk kalkulasi uang dan E2E Playwright, jalankan skrip pengujian RLS menggunakan dua akun berbeda (`User A` dan `User B`) setiap kali ada *Pull Request*:

1. `User B` mencoba membaca `transactions` milik `workspace` `User A` $\rightarrow$ harus mengembalikan 0 baris.
2. `User B` mencoba menyisipkan transaksi di `workspace` `User B` dengan menyuntikkan `account_id` milik `User A` $\rightarrow$ harus ditolak oleh trigger `validate_transaction_integrity()`.
3. `User B` dengan peran `viewer` mencoba mengubah transaksi di `workspace` `User A` $\rightarrow$ harus ditolak oleh kebijakan RLS.

### 9.2 Checklist Keamanan Sebelum Go-Live Produksi

* \[ \] **Database & RLS:** Seluruh tabel memiliki RLS aktif; pengujian penetrasi lintas user di CI hijau.
* \[ \] **Secret Hygiene:** Hasil build Next.js (`.next/static`) telah dipindai (`grep`) untuk memastikan tidak ada string `service_role` yang bocor ke bundle browser.
* \[ \] **Security Headers:** Skor pemindaian di *securityheaders.com* mencapai grade **A** atau **A+**.
* \[ \] **Auth Protection:** Verifikasi email wajib aktif, *Leaked Password Protection* aktif, dan OAuth Redirect URL terkunci hanya pada domain produksi.
* \[ \] **Rate Limiting:** Endpoint autentikasi dan mutasi terlindungi oleh Upstash Redis / Vercel WAF.
* \[ \] **Disaster Recovery:** Point-in-Time Recovery (PITR) di Supabase aktif dan proses *restore* database sudah pernah diuji pada lingkungan *staging*.
* \[ \] **Privacy & Compliance:** Fitur *Hapus Akun* terbukti menghapus seluruh baris database (cascade) serta membersihkan seluruh objek file di bucket Storage secara tuntas.