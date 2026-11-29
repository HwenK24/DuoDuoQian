import { useEffect, useState } from "react"
import { Bell, BellOff, Smartphone } from "lucide-react"

import { supabase } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

function applicationServerKey(value: string) {
  const normalized = value.trim().replaceAll(/\s/g, "")
  if (!/^[A-Za-z0-9_-]+$/.test(normalized)) {
    throw new Error("The push public key is invalid. Check the deployment environment variable.")
  }
  const padding = "=".repeat((4 - normalized.length % 4) % 4)
  const base64 = (normalized + padding).replaceAll("-", "+").replaceAll("_", "/")
  const raw = atob(base64)
  return Uint8Array.from(raw, (character) => character.charCodeAt(0))
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

export default function PushNotificationControl() {
  const [supported] = useState(() => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window)
  const [subscribed, setSubscribed] = useState(false)
  const [loading, setLoading] = useState(() => supported && import.meta.env.PROD)
  const [error, setError] = useState("")
  const isiOS = /iphone|ipad|ipod/i.test(navigator.userAgent)
  const needsHomeScreen = isiOS && !isStandalone()
  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

  useEffect(() => {
    if (!supported || !import.meta.env.PROD) {
      return
    }
    navigator.serviceWorker.ready
      .then((registration) => registration.pushManager.getSubscription())
      .then((subscription) => setSubscribed(Boolean(subscription)))
      .catch(() => setError("Unable to check notification status."))
      .finally(() => setLoading(false))
  }, [supported])

  async function enable() {
    if (!vapidPublicKey) return setError("Push notifications are not configured on this deployment.")
    if (needsHomeScreen) return setError("Add DuoDuoQian to your Home Screen, then enable notifications from the installed app.")
    setLoading(true)
    setError("")
    try {
      const permission = await Notification.requestPermission()
      if (permission !== "granted") throw new Error("Notification permission was not granted.")
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey(vapidPublicKey),
      })
      const json = subscription.toJSON()
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      if (userError || !user || !json.endpoint || !json.keys?.p256dh || !json.keys.auth) throw new Error("Unable to save this device subscription.")
      const { error: saveError } = await supabase.from("push_subscriptions").upsert({
        user_id: user.id,
        endpoint: json.endpoint,
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id,endpoint" })
      if (saveError) throw saveError
      setSubscribed(true)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to enable notifications.")
    } finally {
      setLoading(false)
    }
  }

  async function disable() {
    setLoading(true)
    setError("")
    try {
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.getSubscription()
      if (subscription) {
        const { error: deleteError } = await supabase.from("push_subscriptions").delete().eq("endpoint", subscription.endpoint)
        if (deleteError) throw deleteError
        await subscription.unsubscribe()
      }
      setSubscribed(false)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to disable notifications.")
    } finally {
      setLoading(false)
    }
  }

  return <Card className="rounded-3xl"><CardContent className="p-5"><div className="flex items-start gap-4"><div className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${subscribed ? "bg-income-soft text-income" : "bg-accent text-accent-foreground"}`}>{subscribed ? <Bell className="size-5" /> : <BellOff className="size-5" />}</div><div className="min-w-0 flex-1"><p className="font-medium">Push notifications on this device</p>{!supported ? <p className="mt-1 text-sm text-muted-foreground">This browser does not support Web Push.</p> : !import.meta.env.PROD ? <p className="mt-1 text-sm text-muted-foreground">Push subscription is available from the deployed HTTPS app.</p> : needsHomeScreen ? <div className="mt-2 rounded-2xl bg-muted p-3 text-sm text-muted-foreground"><p className="flex items-center gap-2 font-medium text-foreground"><Smartphone className="size-4" />Install first on iPhone</p><p className="mt-1">Use Share → Add to Home Screen, open the installed app, then return here.</p></div> : <><p className="mt-1 text-sm text-muted-foreground">{subscribed ? "This device can receive your enabled reminders." : "Allow this device to receive your enabled reminders."}</p><Button variant={subscribed ? "outline" : "default"} className="mt-4 rounded-2xl" disabled={loading} onClick={() => { void (subscribed ? disable() : enable()) }}>{loading ? "Checking..." : subscribed ? "Disable on this device" : "Enable on this device"}</Button></>}{error && <p className="mt-3 text-sm text-destructive">{error}</p>}</div></div></CardContent></Card>
}
