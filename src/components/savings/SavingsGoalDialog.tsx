import { useState } from "react"

import { supabase } from "@/lib/supabase"
import type { SavingsGoal } from "@/types/database"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  goal: SavingsGoal | null
  onSaved: () => void
}

export default function SavingsGoalDialog({ open, onOpenChange, goal, onSaved }: Props) {
  const [name, setName] = useState(goal?.name ?? "")
  const [targetAmount, setTargetAmount] = useState(goal ? String(goal.target_amount) : "")
  const [targetDate, setTargetDate] = useState(goal?.target_date ?? "")
  const [scheduledAmount, setScheduledAmount] = useState(goal?.scheduled_amount ? String(goal.scheduled_amount) : "")
  const [scheduledDay, setScheduledDay] = useState(goal?.scheduled_day_of_month ? String(goal.scheduled_day_of_month) : "1")
  const [automatedActive, setAutomatedActive] = useState(goal?.automated_active ?? false)
  const [goalActive, setGoalActive] = useState(goal?.is_active ?? true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const target = Number(targetAmount)
    const scheduled = scheduledAmount ? Number(scheduledAmount) : null
    const day = scheduled ? Number(scheduledDay) : null
    if (!name.trim()) return setError("Please enter a goal name.")
    if (!Number.isFinite(target) || target <= 0) return setError("Please enter a valid target amount.")
    if (scheduled !== null && (!Number.isFinite(scheduled) || scheduled <= 0)) return setError("Please enter a valid scheduled contribution.")
    if (day !== null && (!Number.isInteger(day) || day < 1 || day > 31)) return setError("Contribution day must be between 1 and 31.")
    if (automatedActive && scheduled === null) return setError("Enter a scheduled contribution before enabling automation.")

    setSaving(true)
    setError("")
    const values = {
      name: name.trim(),
      target_amount: target,
      target_date: targetDate || null,
      scheduled_amount: scheduled,
      scheduled_day_of_month: day,
      frequency: scheduled ? "monthly" as const : null,
      automated_active: scheduled ? automatedActive : false,
      is_active: goalActive,
    }
    try {
      if (goal) {
        const { error: updateError } = await supabase.from("savings_goals").update(values).eq("id", goal.id)
        if (updateError) throw updateError
      } else {
        const { data: { user }, error: userError } = await supabase.auth.getUser()
        if (userError || !user) throw new Error("Unable to identify the signed-in user.")
        const { error: insertError } = await supabase.from("savings_goals").insert({ ...values, user_id: user.id })
        if (insertError) throw insertError
      }
      onOpenChange(false)
      onSaved()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save savings goal.")
    } finally {
      setSaving(false)
    }
  }

  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg"><DialogHeader><DialogTitle className="text-xl font-semibold">{goal ? "Edit Savings Goal" : "Create Savings Goal"}</DialogTitle><DialogDescription>Track money set aside separately from normal transactions.</DialogDescription></DialogHeader><form className="space-y-5" onSubmit={submit}>
    <div className="space-y-2"><Label htmlFor="goal-name">Goal name</Label><Input id="goal-name" placeholder="e.g. Japan Trip" value={name} onChange={(event) => setName(event.target.value)} required /></div>
    <div className="space-y-2"><Label htmlFor="goal-target">Target amount</Label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">RM</span><Input id="goal-target" type="number" min="0.01" step="0.01" className="pl-11" value={targetAmount} onChange={(event) => setTargetAmount(event.target.value)} required /></div></div>
    <div className="space-y-2"><Label htmlFor="goal-date">Target date <span className="font-normal text-muted-foreground">(optional)</span></Label><Input id="goal-date" type="date" value={targetDate} onChange={(event) => setTargetDate(event.target.value)} /></div>
    <div className="rounded-3xl border bg-muted/40 p-4"><h3 className="font-medium">Automated contributions</h3><p className="mt-1 text-xs text-muted-foreground">Automatically add a contribution to this goal each month.</p><div className="mt-4 grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="goal-scheduled">Contribution amount <span className="font-normal text-muted-foreground">(optional)</span></Label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">RM</span><Input id="goal-scheduled" type="number" min="0.01" step="0.01" className="pl-11" value={scheduledAmount} onChange={(event) => setScheduledAmount(event.target.value)} /></div></div><div className="space-y-2"><Label htmlFor="goal-day">Day of month</Label><Input id="goal-day" type="number" min="1" max="31" step="1" value={scheduledDay} onChange={(event) => setScheduledDay(event.target.value)} disabled={!scheduledAmount} /></div></div><div className="mt-4 flex items-center justify-between rounded-2xl bg-white px-4 py-3"><div><p className="text-sm font-medium">Automation active</p><p className="mt-0.5 text-xs text-muted-foreground">Continues after reaching 100% until disabled.</p></div><Switch aria-label="Automated contributions active" checked={automatedActive} disabled={!scheduledAmount} onCheckedChange={setAutomatedActive} /></div></div>
    {goal && <div className="flex items-center justify-between rounded-2xl border px-4 py-3"><div><p className="text-sm font-medium">Goal active</p><p className="mt-0.5 text-xs text-muted-foreground">Inactive goals keep their activity history.</p></div><Switch aria-label="Goal active" checked={goalActive} onCheckedChange={setGoalActive} /></div>}
    {error && <p className="text-sm text-destructive">{error}</p>}<Button type="submit" className="w-full rounded-2xl" disabled={saving}>{saving ? "Saving..." : goal ? "Save Changes" : "Create Goal"}</Button>
  </form></DialogContent></Dialog>
}
