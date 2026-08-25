import { useState } from "react"

import { supabase } from "@/lib/supabase"
import type { BillTemplate } from "@/types/database"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  template: BillTemplate | null
  onSaved: () => void
}

export default function BillTemplateDialog({ open, onOpenChange, template, onSaved }: Props) {
  const [name, setName] = useState(template?.name ?? "")
  const [dueDay, setDueDay] = useState(template ? String(template.due_day) : "1")
  const [reminderDays, setReminderDays] = useState(template ? String(template.reminder_days) : "3")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const day = Number(dueDay)
    const reminder = Number(reminderDays)
    if (!name.trim()) return setError("Please enter a bill name.")
    if (!Number.isInteger(day) || day < 1 || day > 31) return setError("Due day must be between 1 and 31.")
    if (!Number.isInteger(reminder) || reminder < 0) return setError("Reminder days must be zero or more.")

    setSaving(true)
    setError("")
    const values = { name: name.trim(), due_day: day, reminder_days: reminder }
    try {
      if (template) {
        const { error: updateError } = await supabase.from("bill_templates").update(values).eq("id", template.id)
        if (updateError) throw updateError
      } else {
        const { data: { user }, error: userError } = await supabase.auth.getUser()
        if (userError || !user) throw new Error("Unable to identify the signed-in user.")
        const { error: insertError } = await supabase.from("bill_templates").insert({ ...values, user_id: user.id, is_active: true })
        if (insertError) throw insertError
      }
      onOpenChange(false)
      onSaved()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save bill template.")
    } finally {
      setSaving(false)
    }
  }

  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent><DialogHeader><DialogTitle className="text-xl font-semibold">{template ? "Edit Bill Template" : "Add Bill Template"}</DialogTitle><DialogDescription>Configure a monthly bill reminder. This does not create an expense.</DialogDescription></DialogHeader><form className="space-y-5" onSubmit={submit}>
    <div className="space-y-2"><Label htmlFor="template-name">Bill name</Label><Input id="template-name" placeholder="e.g. Internet" value={name} onChange={(event) => setName(event.target.value)} required /></div>
    <div className="space-y-2"><Label htmlFor="template-day">Monthly due day</Label><Input id="template-day" type="number" inputMode="numeric" min="1" max="31" value={dueDay} onChange={(event) => setDueDay(event.target.value)} required /><p className="text-xs text-muted-foreground">The 29th–31st use the last valid day in shorter months.</p></div>
    <div className="space-y-2"><Label htmlFor="template-reminder">Remind me before</Label><div className="relative"><Input id="template-reminder" type="number" min="0" step="1" value={reminderDays} onChange={(event) => setReminderDays(event.target.value)} className="pr-14" /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">days</span></div></div>
    {error && <p className="text-sm text-destructive">{error}</p>}<Button type="submit" className="w-full rounded-2xl" disabled={saving}>{saving ? "Saving..." : template ? "Save Changes" : "Add Template"}</Button>
  </form></DialogContent></Dialog>
}
