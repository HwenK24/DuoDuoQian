create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

create index if not exists push_subscriptions_user_id_idx
  on public.push_subscriptions(user_id);

alter table public.push_subscriptions enable row level security;

create policy "Users can read their push subscriptions"
  on public.push_subscriptions for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can create their push subscriptions"
  on public.push_subscriptions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their push subscriptions"
  on public.push_subscriptions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their push subscriptions"
  on public.push_subscriptions for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create table if not exists public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('daily_reminder', 'bill_reminder', 'overdue_bill')),
  reference_id text not null,
  delivery_date date not null,
  created_at timestamptz not null default now()
);

create index if not exists notification_deliveries_user_id_idx
  on public.notification_deliveries(user_id);

create unique index if not exists notification_deliveries_scheduled_unique
  on public.notification_deliveries(user_id, kind, reference_id, delivery_date)
  where kind in ('daily_reminder', 'bill_reminder');

create unique index if not exists notification_deliveries_overdue_once_unique
  on public.notification_deliveries(user_id, kind, reference_id)
  where kind = 'overdue_bill';

alter table public.notification_deliveries enable row level security;

comment on table public.push_subscriptions is
  'User-owned Web Push endpoints and encryption keys.';

comment on table public.notification_deliveries is
  'Server-only delivery ledger used to prevent duplicate finance reminders.';
