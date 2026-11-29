# DuoDuoQian Web Push Setup

The browser subscription UI and reminder sender are implemented, but
Web Push requires deployment-specific VAPID keys and a scheduled Edge
Function invocation.

## 1. Apply the database migration

Apply `migrations/202608250001_web_push.sql` through the Supabase CLI or
SQL editor.

## 2. Generate VAPID keys

Generate one VAPID key pair. Keep the private key server-side.

```bash
npx web-push generate-vapid-keys
```

Add the public key to the deployed frontend environment:

```env
VITE_VAPID_PUBLIC_KEY=...
```

Add these Edge Function secrets in Supabase:

```env
VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT=mailto:your-email@example.com
CRON_SECRET=a-long-random-secret
```

Supabase provides `SUPABASE_URL` and its server secret keys to hosted
Edge Functions automatically. Never put a server secret or the VAPID
private key in the frontend environment.

## 3. Deploy the sender

```bash
supabase functions deploy send-finance-reminders
```

The function has gateway JWT verification disabled because it is called
by Cron, but it independently requires `Authorization: Bearer
<CRON_SECRET>`.

## 4. Schedule it every five minutes

Store the project URL and the same cron secret in Supabase Vault, then
schedule the function using Cron and `pg_net`:

```sql
select vault.create_secret(
  'https://YOUR_PROJECT_REF.supabase.co',
  'push_project_url'
);

select vault.create_secret(
  'THE_SAME_VALUE_AS_CRON_SECRET',
  'push_cron_secret'
);

select cron.schedule(
  'finance-notifications-every-five-minutes',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := (
      select decrypted_secret
      from vault.decrypted_secrets
      where name = 'push_project_url'
    ) || '/functions/v1/send-finance-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        select decrypted_secret
        from vault.decrypted_secrets
        where name = 'push_cron_secret'
      )
    ),
    body := '{}'::jsonb
  );
  $$
);
```

Daily reminders fire at the configured time and stay due for 60 minutes,
so later runs retry a missed or failed one. Bill checks start at 09:00 in
each account's configured timezone and stay open for the rest of the day.
A bill reminder is sent once, as soon as the bill is within its reminder
days of the due date (including bills created closer to the due date than
that). An overdue alert is sent once per bill. Delivery records prevent
repeat notifications.

## 5. Test on iPhone

Deploy the frontend over HTTPS, add it to the Home Screen, open the
installed app, then use Settings → Notifications → Enable on this
device. Permission must be requested from that direct user action.
