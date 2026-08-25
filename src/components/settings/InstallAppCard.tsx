import { useEffect, useState } from "react"
import { Download, Share } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

export default function InstallAppCard() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(isStandalone)
  const isiOS = /iphone|ipad|ipod/i.test(navigator.userAgent)

  useEffect(() => {
    function handlePrompt(event: Event) {
      event.preventDefault()
      setPromptEvent(event as InstallPromptEvent)
    }
    function handleInstalled() {
      setInstalled(true)
      setPromptEvent(null)
    }
    window.addEventListener("beforeinstallprompt", handlePrompt)
    window.addEventListener("appinstalled", handleInstalled)
    return () => {
      window.removeEventListener("beforeinstallprompt", handlePrompt)
      window.removeEventListener("appinstalled", handleInstalled)
    }
  }, [])

  async function install() {
    if (!promptEvent) return
    await promptEvent.prompt()
    const choice = await promptEvent.userChoice
    if (choice.outcome === "accepted") setPromptEvent(null)
  }

  return <Card className="rounded-3xl"><CardContent className="p-5"><div className="flex items-start gap-4"><div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground"><Download className="size-5" /></div><div className="min-w-0 flex-1"><p className="font-medium">Install DuoDuoQian</p>{installed ? <p className="mt-1 text-sm text-income">Installed on this device.</p> : promptEvent ? <><p className="mt-1 text-sm text-muted-foreground">Use DuoDuoQian like an app with its own Home Screen icon.</p><Button className="mt-4 rounded-2xl" onClick={() => { void install() }}><Download className="mr-2 size-4" />Install App</Button></> : isiOS ? <div className="mt-2 rounded-2xl bg-muted p-3 text-sm text-muted-foreground"><p className="flex items-center gap-2 font-medium text-foreground"><Share className="size-4" />Install on iPhone or iPad</p><p className="mt-1">Open this page in Safari, tap Share, then choose Add to Home Screen.</p></div> : <p className="mt-1 text-sm text-muted-foreground">Open your browser menu and choose Install App or Add to Home Screen.</p>}</div></div></CardContent></Card>
}
