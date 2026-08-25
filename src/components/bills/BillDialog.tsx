import { useState } from "react"

import { supabase } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}

function todayLocal() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}

export default function BillDialog({ open, onOpenChange, onSaved }: Props) {
  const [name, setName] = useState("")
  const [dueDate, setDueDate] = useState(todayLocal())
  const [reminderDays, setReminderDays] = useState("3")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const reminder = Number(reminderDays)
    if (!name.trim()) return setError("Please enter a bill name.")
    if (!dueDate) return setError("Please choose a due date.")
    if (!Number.isInteger(reminder) || reminder < 0) return setError("Reminder days must be zero or more.")

    setSaving(true)
    setError("")
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      if (userError || !user) throw new Error("Unable to identify the signed-in user.")
      const { error: insertError } = await supabase.from("bills").insert({
        user_id: user.id,
        name: name.trim(),
        due_date: dueDate,
        reminder_days: reminder,
        status: "pending",
        bill_template_id: null,
        paid_at: null,
        recurring_occurrence_date: null,
      })
      if (insertError) throw insertError
      onOpenChange(false)
      onSaved()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to add bill.")
    } finally {
      setSaving(false)
    }
  }

  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent><DialogHeader><DialogTitle className="text-xl font-semibold">Add One-off Bill</DialogTitle><DialogDescription>Create a single payment reminder with a specific due date.</DialogDescription></DialogHeader><form className="space-y-5" onSubmit={submit}>
    <div className="space-y-2"><Label htmlFor="bill-name">Bill name</Label><Input id="bill-name" placeholder="e.g. Road tax" value={name} onChange={(event) => setName(event.target.value)} required /></div>
    <div className="space-y-2"><Label htmlFor="bill-date">Due date</Label><Input id="bill-date" type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} required /></div>
    <div className="space-y-2"><Label htmlFor="bill-reminder">Remind me before</Label><div className="relative"><Input id="bill-reminder" type="number" min="0" step="1" value={reminderDays} onChange={(event) => setReminderDays(event.target.value)} className="pr-14" /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">days</span></div></div>
    <div className="rounded-2xl bg-muted px-4 py-3 text-xs text-muted-foreground">Bills are reminders only. Adding this will not create an expense transaction.</div>
    {error && <p className="text-sm text-destructive">{error}</p>}<Button type="submit" className="w-full rounded-2xl" disabled={saving}>{saving ? "Adding..." : "Add Bill"}</Button>
  </form></DialogContent></Dialog>
}
