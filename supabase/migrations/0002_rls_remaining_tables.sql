-- ============================================================================
-- Migration 0002: Complete RLS Policies for Remaining 10 Tables
-- Prasyarat: Migration awal (5.2 - 5.5) sudah dijalankan, termasuk fungsi
--            public.has_workspace_role() dan ENABLE ROW LEVEL SECURITY.
-- ============================================================================

-- ============ WORKSPACE_MEMBERS ============
create policy "read workspace members" on public.workspace_members
  for select to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor','viewer']::workspace_role[]));

create policy "insert workspace members" on public.workspace_members
  for insert to authenticated
  with check (public.has_workspace_role(workspace_id, array['owner']::workspace_role[]));

create policy "update workspace members" on public.workspace_members
  for update to authenticated
  using (public.has_workspace_role(workspace_id, array['owner']::workspace_role[]))
  with check (public.has_workspace_role(workspace_id, array['owner']::workspace_role[]));

-- Owner bisa menghapus anggota; anggota non-owner juga bisa keluar sendiri
create policy "delete workspace members" on public.workspace_members
  for delete to authenticated
  using (
    public.has_workspace_role(workspace_id, array['owner']::workspace_role[])
    or (user_id = (select auth.uid()) and role <> 'owner')
  );

-- ============ ACCOUNTS ============
create policy "read workspace accounts" on public.accounts
  for select to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor','viewer']::workspace_role[]));

create policy "insert workspace accounts" on public.accounts
  for insert to authenticated
  with check (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]));

create policy "update workspace accounts" on public.accounts
  for update to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]))
  with check (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]));

create policy "delete workspace accounts" on public.accounts
  for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]));

-- ============ CATEGORIES ============
create policy "read workspace categories" on public.categories
  for select to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor','viewer']::workspace_role[]));

create policy "insert workspace categories" on public.categories
  for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[])
    and (
      parent_id is null
      or exists (
        select 1 from public.categories p
        where p.id = parent_id and p.workspace_id = categories.workspace_id
      )
    )
  );

create policy "update workspace categories" on public.categories
  for update to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]))
  with check (
    public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[])
    and (
      parent_id is null
      or exists (
        select 1 from public.categories p
        where p.id = parent_id and p.workspace_id = categories.workspace_id
      )
    )
  );

create policy "delete workspace categories" on public.categories
  for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]));

-- ============ TAGS ============
create policy "read workspace tags" on public.tags
  for select to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor','viewer']::workspace_role[]));

create policy "insert workspace tags" on public.tags
  for insert to authenticated
  with check (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]));

create policy "update workspace tags" on public.tags
  for update to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]))
  with check (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]));

create policy "delete workspace tags" on public.tags
  for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]));

-- ============ TRANSACTION_TAGS ============
-- Join table tanpa kolom workspace_id; validasi bahwa transaksi & tag
-- berasal dari workspace yang sama tempat user memiliki akses.
create policy "read workspace transaction_tags" on public.transaction_tags
  for select to authenticated
  using (
    exists (
      select 1 from public.transactions t
      where t.id = transaction_tags.transaction_id
        and public.has_workspace_role(t.workspace_id, array['owner','editor','viewer']::workspace_role[])
    )
  );

create policy "insert workspace transaction_tags" on public.transaction_tags
  for insert to authenticated
  with check (
    exists (
      select 1
      from public.transactions t
      join public.tags tg
        on tg.id = transaction_tags.tag_id
       and tg.workspace_id = t.workspace_id
      where t.id = transaction_tags.transaction_id
        and public.has_workspace_role(t.workspace_id, array['owner','editor']::workspace_role[])
    )
  );

create policy "delete workspace transaction_tags" on public.transaction_tags
  for delete to authenticated
  using (
    exists (
      select 1 from public.transactions t
      where t.id = transaction_tags.transaction_id
        and public.has_workspace_role(t.workspace_id, array['owner','editor']::workspace_role[])
    )
  );

-- ============ BUDGETS ============
create policy "read workspace budgets" on public.budgets
  for select to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor','viewer']::workspace_role[]));

create policy "insert workspace budgets" on public.budgets
  for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[])
    and exists (
      select 1 from public.categories c
      where c.id = category_id and c.workspace_id = budgets.workspace_id
    )
  );

create policy "update workspace budgets" on public.budgets
  for update to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]))
  with check (
    public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[])
    and exists (
      select 1 from public.categories c
      where c.id = category_id and c.workspace_id = budgets.workspace_id
    )
  );

create policy "delete workspace budgets" on public.budgets
  for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]));

-- ============ GOALS ============
create policy "read workspace goals" on public.goals
  for select to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor','viewer']::workspace_role[]));

create policy "insert workspace goals" on public.goals
  for insert to authenticated
  with check (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]));

create policy "update workspace goals" on public.goals
  for update to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]))
  with check (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]));

create policy "delete workspace goals" on public.goals
  for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]));

-- ============ GOAL_CONTRIBUTIONS ============
create policy "read workspace goal_contributions" on public.goal_contributions
  for select to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor','viewer']::workspace_role[]));

create policy "insert workspace goal_contributions" on public.goal_contributions
  for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[])
    and created_by = (select auth.uid())
    and exists (
      select 1 from public.goals g
      where g.id = goal_id and g.workspace_id = goal_contributions.workspace_id
    )
  );

create policy "update workspace goal_contributions" on public.goal_contributions
  for update to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]))
  with check (
    public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[])
    and exists (
      select 1 from public.goals g
      where g.id = goal_id and g.workspace_id = goal_contributions.workspace_id
    )
  );

create policy "delete workspace goal_contributions" on public.goal_contributions
  for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]));

-- ============ RECURRING_RULES ============
create policy "read workspace recurring_rules" on public.recurring_rules
  for select to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor','viewer']::workspace_role[]));

create policy "insert workspace recurring_rules" on public.recurring_rules
  for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[])
    and created_by = (select auth.uid())
    and exists (
      select 1 from public.accounts a
      where a.id = account_id and a.workspace_id = recurring_rules.workspace_id
    )
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.workspace_id = recurring_rules.workspace_id
      )
    )
  );

create policy "update workspace recurring_rules" on public.recurring_rules
  for update to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]))
  with check (
    public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[])
    and exists (
      select 1 from public.accounts a
      where a.id = account_id and a.workspace_id = recurring_rules.workspace_id
    )
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.workspace_id = recurring_rules.workspace_id
      )
    )
  );

create policy "delete workspace recurring_rules" on public.recurring_rules
  for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]));

-- ============ ATTACHMENTS ============
create policy "read workspace attachments" on public.attachments
  for select to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor','viewer']::workspace_role[]));

create policy "insert workspace attachments" on public.attachments
  for insert to authenticated
  with check (
    public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[])
    and uploaded_by = (select auth.uid())
    and exists (
      select 1 from public.transactions t
      where t.id = transaction_id and t.workspace_id = attachments.workspace_id
    )
  );

create policy "update workspace attachments" on public.attachments
  for update to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]))
  with check (
    public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[])
    and exists (
      select 1 from public.transactions t
      where t.id = transaction_id and t.workspace_id = attachments.workspace_id
    )
  );

create policy "delete workspace attachments" on public.attachments
  for delete to authenticated
  using (public.has_workspace_role(workspace_id, array['owner','editor']::workspace_role[]));
