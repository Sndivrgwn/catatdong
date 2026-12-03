-- ============================================================================
-- Pengujian Keamanan RLS & Integritas Lintas Workspace (Poin 9.1)
-- Aman dijalankan di Supabase SQL Editor: dibungkus BEGIN ... ROLLBACK
-- sehingga TIDAK meninggalkan data uji apa pun di database.
-- ============================================================================

begin;

do $$
declare
  v_user_a uuid := gen_random_uuid();
  v_user_b uuid := gen_random_uuid();
  v_ws_a uuid;
  v_ws_b uuid;
  v_acc_a uuid;
  v_acc_b uuid;
  v_tx_a uuid;
  v_count int;
  v_blocked boolean;
begin
  -- 0. Buat 2 user uji sementara di auth.users (otomatis memicu handle_new_user)
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
  values
    (v_user_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-test-a@example.test', 'x', now(), '{"full_name":"User A"}'::jsonb, now(), now()),
    (v_user_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-test-b@example.test', 'x', now(), '{"full_name":"User B"}'::jsonb, now(), now());

  select id into v_ws_a from public.workspaces where owner_id = v_user_a limit 1;
  select id into v_ws_b from public.workspaces where owner_id = v_user_b limit 1;
  select id into v_acc_a from public.accounts where workspace_id = v_ws_a limit 1;
  select id into v_acc_b from public.accounts where workspace_id = v_ws_b limit 1;

  -- Tambahkan 1 transaksi rahasia milik User A
  insert into public.transactions (workspace_id, created_by, type, account_id, amount, payee, note)
  values (v_ws_a, v_user_a, 'expense', v_acc_a, 150000, 'Rahasia User A', 'Catatan privat A')
  returning id into v_tx_a;

  -- ==========================================================================
  -- TEST 1: User B mencoba membaca data milik User A -> HARUS 0 baris
  -- ==========================================================================
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_user_b::text, 'role', 'authenticated')::text, true);

  select count(*) into v_count from public.transactions where workspace_id = v_ws_a;
  if v_count <> 0 then
    raise exception 'FAIL TEST 1: User B bisa membaca % transaksi milik User A!', v_count;
  end if;

  select count(*) into v_count from public.accounts where workspace_id = v_ws_a;
  if v_count <> 0 then
    raise exception 'FAIL TEST 1: User B bisa membaca % akun milik User A!', v_count;
  end if;

  raise notice 'PASS TEST 1: Isolasi baca lintas user aman (0 baris bocor).';

  -- ==========================================================================
  -- TEST 2: User B menyuntikkan account_id milik User A di workspace User B
  --         -> HARUS ditolak oleh trigger validate_transaction_integrity()
  -- ==========================================================================
  v_blocked := false;
  begin
    insert into public.transactions (workspace_id, created_by, type, account_id, amount)
    values (v_ws_b, v_user_b, 'expense', v_acc_a, 50000);
  exception when others then
    v_blocked := true;
  end;

  if not v_blocked then
    raise exception 'FAIL TEST 2: Injeksi account_id lintas workspace TIDAK ditolak!';
  end if;

  raise notice 'PASS TEST 2: Injeksi account_id lintas workspace berhasil ditolak.';

  -- ==========================================================================
  -- TEST 3: User B sebagai viewer di workspace User A -> boleh BACA, dilarang TULIS/UBAH/HAPUS
  -- ==========================================================================
  perform set_config('role', 'postgres', true);
  insert into public.workspace_members (workspace_id, user_id, role)
  values (v_ws_a, v_user_b, 'viewer');

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_user_b::text, 'role', 'authenticated')::text, true);

  select count(*) into v_count from public.transactions where id = v_tx_a;
  if v_count <> 1 then
    raise exception 'FAIL TEST 3: Viewer seharusnya bisa membaca transaksi workspace (dapat %).', v_count;
  end if;

  -- Viewer coba INSERT -> harus gagal RLS
  v_blocked := false;
  begin
    insert into public.transactions (workspace_id, created_by, type, account_id, amount)
    values (v_ws_a, v_user_b, 'expense', v_acc_a, 10000);
  exception when insufficient_privilege then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'FAIL TEST 3: Viewer berhasil INSERT transaksi!';
  end if;

  -- Viewer coba UPDATE -> harus 0 baris terubah
  update public.transactions set amount = 1 where id = v_tx_a;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL TEST 3: Viewer berhasil UPDATE transaksi!';
  end if;

  -- Viewer coba DELETE -> harus 0 baris terhapus
  delete from public.transactions where id = v_tx_a;
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL TEST 3: Viewer berhasil DELETE transaksi!';
  end if;

  raise notice 'PASS TEST 3: Peran viewer hanya bisa baca dan diblokir untuk tulis/ubah/hapus.';

  -- ==========================================================================
  -- TEST 4: Role anon tanpa login mencoba baca tabel -> HARUS ditolak
  -- ==========================================================================
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{}', true);

  v_blocked := false;
  begin
    perform 1 from public.transactions limit 1;
  exception when insufficient_privilege then
    v_blocked := true;
  end;

  if not v_blocked then
    raise exception 'FAIL TEST 4: Role anon masih memiliki izin akses ke public.transactions!';
  end if;

  raise notice 'PASS TEST 4: Role anon ditolak (zero-trust aktif).';
  raise notice '=== SEMUA PENGUJIAN KEAMANAN RLS LULUS 100%% ===';
end $$;

rollback;
