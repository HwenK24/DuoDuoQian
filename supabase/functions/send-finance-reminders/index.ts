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

function dailyIsDue(currentMinutes: number, configuredTime: string | null) {
  if (!configuredTime) return false
  const [hour, minute] = configuredTime.split(":").map(Number)
  const target = hour * 60 + minute
  return currentMinutes >= target && currentMinutes < target + 5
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

    const [settingsResult, subscriptionsResult, billsResult] = await Promise.all([
      supabase.from("notification_settings").select("user_id, daily_reminder_enabled, daily_reminder_time, bill_reminder_enabled, overdue_bill_alert_enabled, timezone"),
      supabase.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth"),
      supabase.from("bills").select("id, user_id, name, due_date, reminder_days").eq("status", "pending"),
    ])
    const queryError = settingsResult.error ?? subscriptionsResult.error ?? billsResult.error
    if (queryError) throw queryError

    const settings = (settingsResult.data ?? []) as Settings[]
    const subscriptions = (subscriptionsResult.data ?? []) as Subscription[]
    const bills = (billsResult.data ?? []) as Bill[]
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
      if (preference.bill_reminder_enabled && clock.minutes >= 540 && clock.minutes < 545) {
        for (const bill of userBills) {
          if (dateDifference(clock.date, bill.due_date) === bill.reminder_days) {
            reminders.push({
              kind: "bill_reminder",
              referenceId: bill.id,
              title: `${bill.name} is coming up`,
              body: `Due in ${bill.reminder_days} ${bill.reminder_days === 1 ? "day" : "days"}.`,
              path: "/bills",
            })
          }
        }
      }

      if (preference.overdue_bill_alert_enabled && clock.minutes >= 540 && clock.minutes < 545) {
        for (const bill of userBills) {
          if (bill.due_date < clock.date) {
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
        const { error: reserveError } = await supabase.from("notification_deliveries").insert({
          user_id: preference.user_id,
          kind: reminder.kind,
          reference_id: reminder.referenceId,
          delivery_date: clock.date,
        })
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
              await supabase.from("push_subscriptions").delete().eq("id", subscription.id)
            } else console.error("Push delivery failed", error)
          }
        }

        if (!delivered) {
          await supabase.from("notification_deliveries")
            .delete()
            .eq("user_id", preference.user_id)
            .eq("kind", reminder.kind)
            .eq("reference_id", reminder.referenceId)
            .eq("delivery_date", clock.date)
        }
      }
    }

    return Response.json({ ok: true, sent, skipped })
  } catch (error) {
    console.error(error)
    return Response.json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 })
  }
})
