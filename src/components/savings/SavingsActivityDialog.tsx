import { useState } from "react"

import { supabase } from "@/lib/supabase"
import type { SavingsGoal, SavingsTransaction, SavingsTransactionType } from "@/types/database"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  goal: SavingsGoal
  initialType: SavingsTransactionType
  activity: SavingsTransaction | null
  onSaved: () => void
}

function todayLocal() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}

export default function SavingsActivityDialog({ open, onOpenChange, goal, initialType, activity, onSaved }: Props) {
  const type = activity?.type ?? initialType
  const [amount, setAmount] = useState(activity ? String(activity.amount) : "")
  const [date, setDate] = useState(activity?.transaction_date ?? todayLocal())
  const [description, setDescription] = useState(activity?.description ?? "")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const numericAmount = Number(amount)
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) return setError("Please enter a valid amount.")
    if (!date) return setError("Please choose a date.")
    setSaving(true)
    setError("")
    const values = { type, amount: numericAmount, transaction_date: date, description: description.trim() || null }
    try {
      if (activity) {
        const { error: updateError } = await supabase.from("savings_transactions").update(values).eq("id", activity.id)
        if (updateError) throw updateError
      } else {
        const { data: { user }, error: userError } = await supabase.auth.getUser()
        if (userError || !user) throw new Error("Unable to identify the signed-in user.")
        const { error: insertError } = await supabase.from("savings_transactions").insert({ ...values, user_id: user.id, savings_goal_id: goal.id, recurring_occurrence_date: null })
        if (insertError) throw insertError
      }
      onOpenChange(false)
      onSaved()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save savings activity.")
    } finally {
      setSaving(false)
    }
  }

  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent><DialogHeader><DialogTitle className="text-xl font-semibold">{activity ? `Edit ${type === "contribution" ? "Contribution" : "Spending"}` : `Add ${type === "contribution" ? "Contribution" : "Spending"}`}</DialogTitle><DialogDescription>{type === "contribution" ? "Record money added to this savings goal." : "Record money used from this savings goal."}</DialogDescription></DialogHeader><form className="space-y-5" onSubmit={submit}>
    <div className="space-y-2"><Label>Activity type</Label><div className="flex h-10 items-center rounded-2xl bg-muted px-4 text-sm font-medium">{type === "contribution" ? "Contribution" : "Spending"}</div></div>
    <div className="space-y-2"><Label htmlFor="activity-amount">Amount</Label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">RM</span><Input id="activity-amount" type="number" min="0.01" step="0.01" className="pl-11" value={amount} onChange={(event) => setAmount(event.target.value)} required /></div></div>
    <div className="space-y-2"><Label htmlFor="activity-date">Date</Label><Input id="activity-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} required /></div>
    <div className="space-y-2"><Label htmlFor="activity-description">Description <span className="font-normal text-muted-foreground">(optional)</span></Label><Input id="activity-description" placeholder={type === "spending" ? "e.g. Flight deposit" : "e.g. Monthly top-up"} value={description} onChange={(event) => setDescription(event.target.value)} /></div>
    {activity?.recurring_occurrence_date && <div className="rounded-2xl bg-muted px-4 py-3 text-xs text-muted-foreground">Editing this automated contribution changes only this occurrence, not the goal schedule.</div>}
    {error && <p className="text-sm text-destructive">{error}</p>}<Button type="submit" className="w-full rounded-2xl" disabled={saving}>{saving ? "Saving..." : activity ? "Save Changes" : "Add Activity"}</Button>
  </form></DialogContent></Dialog>
}
