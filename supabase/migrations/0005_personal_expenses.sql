-- =====================================================================
-- SplitMate :: 0005 personal daily expense, income & wallet tracker
-- Dedicated table for personal daily expenses and income/allowance logged
-- on the Tracker calendar across Cash, GCash, Maya, Bank & Card wallets.
-- =====================================================================

create table if not exists public.personal_expenses (
  id            uuid primary key default gen_random_uuid(),
  entry_type    text not null default 'expense' check (entry_type in ('expense', 'income')),
  wallet        text not null default 'Cash' check (wallet in ('Cash', 'GCash', 'Maya', 'Bank', 'Card')),
  description   text not null check (char_length(btrim(description)) between 1 and 200),
  category      text not null check (
    category in (
      'Breakfast',
      'Lunch',
      'Dinner',
      'Coffee',
      'Snack',
      'Groceries',
      'Transport',
      'Bills',
      'Shopping',
      'Pre-workout',
      'Allowance',
      'Salary',
      'Side Hustle',
      'Gift',
      'Refund',
      'Other'
    )
  ),
  amount        numeric(12,2) not null check (amount > 0),
  expense_date  date not null default current_date,
  notes         text check (notes is null or char_length(notes) <= 500),
  receipt_path  text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- Safe upgrade if an earlier 0005 table was already created
alter table public.personal_expenses
  add column if not exists entry_type text not null default 'expense',
  add column if not exists wallet     text not null default 'Cash';

alter table public.personal_expenses
  drop constraint if exists personal_expenses_category_check;

alter table public.personal_expenses
  add constraint personal_expenses_category_check check (
    category in (
      'Breakfast',
      'Lunch',
      'Dinner',
      'Coffee',
      'Snack',
      'Groceries',
      'Transport',
      'Bills',
      'Shopping',
      'Pre-workout',
      'Allowance',
      'Salary',
      'Side Hustle',
      'Gift',
      'Refund',
      'Other'
    )
  );

create index if not exists personal_expenses_date_idx     on public.personal_expenses (expense_date desc);
create index if not exists personal_expenses_category_idx on public.personal_expenses (category);
create index if not exists personal_expenses_wallet_idx   on public.personal_expenses (wallet);

drop trigger if exists personal_expenses_updated_at on public.personal_expenses;
create trigger personal_expenses_updated_at
  before update on public.personal_expenses
  for each row execute function public.set_updated_at();

alter table public.personal_expenses enable row level security;

drop policy if exists "admin full access" on public.personal_expenses;
create policy "admin full access" on public.personal_expenses
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

revoke all on public.personal_expenses from anon;
