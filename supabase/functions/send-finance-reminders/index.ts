import { createClient } from "@supabase/supabase-js"
import webpush from "web-push"

type Settings = {
  user_id: string
  daily_reminder_enabled: boolean
  daily_reminder_time: string | null
  bill_reminder_enabled: boolean
  overdue_bill_alert_enabled: boolean
  timezone: string
}

type Subscription = {
  id: string
  user_id: string
  endpoint: string
  p256dh: string
  auth: string
}

type Bill = {
  id: string
  user_id: string
  name: string
  due_date: string
  reminder_days: number
}

type Reminder = {
  kind: "daily_reminder" | "bill_reminder" | "overdue_bill"
  referenceId: string
  title: string
  body: string
  path: string
}

function required(name: string) {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`Missing ${name}`)
  return value
}

function secretKey() {
  const current = Deno.env.get("SUPABASE_SECRET_KEYS")
  if (current) return JSON.parse(current).default as string
  return required("SUPABASE_SERVICE_ROLE_KEY")
}

function localClock(timezone: string, now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now)
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return {
    date: `${value.year}-${value.month}-${value.day}`,
    minutes: Number(value.hour) * 60 + Number(value.minute),
  }
}

function dateDifference(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

// A reminder stays due for this long after its target time, so a failed or
// skipped cron run is retried by later runs. notification_deliveries has
// unique indexes, so it is still sent at most once.
const CATCH_UP_MINUTES = 60
const BILL_CHECK_MINUTES = 9 * 60

function withinWindow(currentMinutes: number, targetMinutes: number) {
  return currentMinutes >= targetMinutes && currentMinutes < targetMinutes + CATCH_UP_MINUTES
}

function dailyIsDue(currentMinutes: number, configuredTime: string | null) {
  if (!configuredTime) return false
  const [hour, minute] = configuredTime.split(":").map(Number)
  return withinWindow(currentMinutes, hour * 60 + minute)
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

// PGRST303 "JWT issued at future": the gateway mints a JWT from the secret key
// on each request and PostgREST's clock can lag slightly behind. Retrying
// after a short wait succeeds.
async function withRetry<T extends { error: unknown }>(run: () => PromiseLike<T>, attempts = 4): Promise<T> {
  let result = await run()
  for (let attempt = 1; attempt < attempts && (result.error as { code?: string } | null)?.code === "PGRST303"; attempt += 1) {
    await sleep(attempt * 1000)
    result = await run()
  }
  return result
}

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message
  const message = (error as { message?: unknown } | null)?.message
  return typeof message === "string" ? message : "Unknown error"
}

Deno.serve(async (request) => {
  try {
    const cronSecret = required("CRON_SECRET")
    if (request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
      return Response.json({ error: "Unauthorized" }, { status: 401 })
    }

    const supabase = createClient(required("SUPABASE_URL"), secretKey(), {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    webpush.setVapidDetails(
      required("VAPID_SUBJECT"),
      required("VAPID_PUBLIC_KEY"),
      required("VAPID_PRIVATE_KEY"),
    )

    const [settingsResult, subscriptionsResult, billsResult, sentBillsResult] = await Promise.all([
      withRetry(() => supabase.from("notification_settings").select("user_id, daily_reminder_enabled, daily_reminder_time, bill_reminder_enabled, overdue_bill_alert_enabled, timezone")),
      withRetry(() => supabase.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth")),
      withRetry(() => supabase.from("bills").select("id, user_id, name, due_date, reminder_days").eq("status", "pending")),
      withRetry(() => supabase.from("notification_deliveries").select("kind, reference_id").in("kind", ["bill_reminder", "overdue_bill"])),
    ])
    const queryError = settingsResult.error ?? subscriptionsResult.error ?? billsResult.error ?? sentBillsResult.error
    if (queryError) throw queryError

    const settings = (settingsResult.data ?? []) as Settings[]
    const subscriptions = (subscriptionsResult.data ?? []) as Subscription[]
    const bills = (billsResult.data ?? []) as Bill[]
    // Bill alerts are sent once per bill, so remember which were already sent.
    const alreadySent = new Set(
      ((sentBillsResult.data ?? []) as { kind: string; reference_id: string }[])
        .map((row) => `${row.kind}:${row.reference_id}`),
    )
    const now = new Date()
    let sent = 0
    let skipped = 0

    for (const preference of settings) {
      const userSubscriptions = subscriptions.filter((item) => item.user_id === preference.user_id)
      if (userSubscriptions.length === 0) continue

      let clock: ReturnType<typeof localClock>
      try {
        clock = localClock(preference.timezone, now)
      } catch {
        console.error(`Invalid timezone for user ${preference.user_id}`)
        continue
      }

      const reminders: Reminder[] = []
      if (preference.daily_reminder_enabled && dailyIsDue(clock.minutes, preference.daily_reminder_time)) {
        reminders.push({
          kind: "daily_reminder",
          referenceId: "daily",
          title: "A quick money check-in",
          body: "Take a moment to record today’s income and spending.",
          path: "/transactions",
        })
      }

      const userBills = bills.filter((bill) => bill.user_id === preference.user_id)
      // Bills are often created only a day before they are due, so the reminder
      // fires on the first check once a bill is inside its reminder window
      // (0..reminder_days days left), not only on the exact day.
      const billChecksDue = clock.minutes >= BILL_CHECK_MINUTES
      if (preference.bill_reminder_enabled && billChecksDue) {
        for (const bill of userBills) {
          const daysLeft = dateDifference(clock.date, bill.due_date)
          if (daysLeft >= 0 && daysLeft <= bill.reminder_days && !alreadySent.has(`bill_reminder:${bill.id}`)) {
            reminders.push({
              kind: "bill_reminder",
              referenceId: bill.id,
              title: `${bill.name} is coming up`,
              body: daysLeft === 0 ? "Due today." : `Due in ${daysLeft} ${daysLeft === 1 ? "day" : "days"}.`,
              path: "/bills",
            })
          }
        }
      }

      if (preference.overdue_bill_alert_enabled && billChecksDue) {
        for (const bill of userBills) {
          if (bill.due_date < clock.date && !alreadySent.has(`overdue_bill:${bill.id}`)) {
            reminders.push({
              kind: "overdue_bill",
              referenceId: bill.id,
              title: `${bill.name} is overdue`,
              body: "Open DuoDuoQian to review or mark this bill as paid.",
              path: "/bills",
            })
          }
        }
      }

      for (const reminder of reminders) {
        const { error: reserveError } = await withRetry(() => supabase.from("notification_deliveries").insert({
          user_id: preference.user_id,
          kind: reminder.kind,
          reference_id: reminder.referenceId,
          delivery_date: clock.date,
        }))
        if (reserveError) {
          if (reserveError.code === "23505") skipped += 1
          else console.error("Unable to reserve notification", reserveError)
          continue
        }

        const payload = JSON.stringify({
          title: reminder.title,
          body: reminder.body,
          path: reminder.path,
          tag: `${reminder.kind}-${reminder.referenceId}`,
          web_push: 8030,
          notification: {
            title: reminder.title,
            body: reminder.body,
            navigate: reminder.path,
            tag: `${reminder.kind}-${reminder.referenceId}`,
          },
        })
        let delivered = false

        for (const subscription of userSubscriptions) {
          try {
            await webpush.sendNotification({
              endpoint: subscription.endpoint,
              keys: { p256dh: subscription.p256dh, auth: subscription.auth },
            }, payload)
            delivered = true
            sent += 1
          } catch (error) {
            const statusCode = (error as { statusCode?: number }).statusCode
            if (statusCode === 404 || statusCode === 410) {
              await withRetry(() => supabase.from("push_subscriptions").delete().eq("id", subscription.id))
            } else console.error("Push delivery failed", error)
          }
        }

        if (!delivered) {
          await withRetry(() => supabase.from("notification_deliveries")
            .delete()
            .eq("user_id", preference.user_id)
            .eq("kind", reminder.kind)
            .eq("reference_id", reminder.referenceId)
            .eq("delivery_date", clock.date))
        }
      }
    }

    return Response.json({ ok: true, sent, skipped })
  } catch (error) {
    console.error(error)
    return Response.json({ error: errorMessage(error) }, { status: 500 })
  }
})
