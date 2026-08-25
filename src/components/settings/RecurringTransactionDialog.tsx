import { useMemo, useState } from "react"

import { supabase } from "@/lib/supabase"
import type { Category, RecurringTransaction, TransactionType } from "@/types/database"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  categories: Category[]
  rule: RecurringTransaction | null
  onSaved: () => void
}

export default function RecurringTransactionDialog({ open, onOpenChange, categories, rule, onSaved }: Props) {
  const [type, setType] = useState<TransactionType>(rule?.transaction_type ?? "income")
  const [categoryId, setCategoryId] = useState(rule?.category_id ?? "")
  const [amount, setAmount] = useState(rule ? String(rule.amount) : "")
  const [description, setDescription] = useState(rule?.description ?? "")
  const [day, setDay] = useState(rule ? String(rule.day_of_month) : "1")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const categoryItems = useMemo(
    () => categories
      .filter((category) => category.type === type && (category.is_active || category.id === rule?.category_id))
      .map((category) => ({ label: category.name, value: category.id })),
    [categories, rule, type]
  )

  function changeType(nextType: TransactionType) {
    setType(nextType)
    if (nextType !== rule?.transaction_type) setCategoryId("")
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const numericAmount = Number(amount)
    const numericDay = Number(day)
    if (!categoryId) return setError("Please choose a category.")
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) return setError("Please enter a valid amount.")
    if (!Number.isInteger(numericDay) || numericDay < 1 || numericDay > 31) return setError("Day of month must be between 1 and 31.")
    setSaving(true)
    setError("")
    const values = { transaction_type: type, category_id: categoryId, amount: numericAmount, description: description.trim() || null, frequency: "monthly" as const, day_of_month: numericDay }
    try {
      if (rule) {
        const { error: updateError } = await supabase.from("recurring_transactions").update(values).eq("id", rule.id)
        if (updateError) throw updateError
      } else {
        const { data: { user }, error: userError } = await supabase.auth.getUser()
        if (userError || !user) throw new Error("Unable to identify the signed-in user.")
        const { error: insertError } = await supabase.from("recurring_transactions").insert({ ...values, user_id: user.id, is_active: true })
        if (insertError) throw insertError
      }
      onOpenChange(false)
      onSaved()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save recurring transaction.")
    } finally {
      setSaving(false)
    }
  }

  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle className="text-xl font-semibold">{rule ? "Edit Recurring Transaction" : "Add Recurring Transaction"}</DialogTitle><DialogDescription>Set up monthly income or expenses that generate automatically.</DialogDescription></DialogHeader><form className="space-y-5" onSubmit={submit}>
    <div className="space-y-2"><Label>Transaction type</Label><div className="grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1"><Button type="button" variant={type === "income" ? "default" : "ghost"} className="rounded-xl" onClick={() => changeType("income")}>Income</Button><Button type="button" variant={type === "expense" ? "default" : "ghost"} className="rounded-xl" onClick={() => changeType("expense")}>Expense</Button></div></div>
    <div className="space-y-2"><Label htmlFor="recurring-amount">Amount</Label><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">RM</span><Input id="recurring-amount" type="number" inputMode="decimal" min="0.01" step="0.01" className="pl-11" value={amount} onChange={(event) => setAmount(event.target.value)} required /></div></div>
    <div className="space-y-2"><Label htmlFor="recurring-category">Category</Label><Select items={categoryItems} value={categoryId} onValueChange={(value) => setCategoryId(value ?? "")}><SelectTrigger id="recurring-category" className="w-full"><SelectValue placeholder="Choose category" /></SelectTrigger><SelectContent>{categoryItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent></Select></div>
    <div className="space-y-2"><Label htmlFor="recurring-description">Description <span className="font-normal text-muted-foreground">(optional)</span></Label><Input id="recurring-description" placeholder={type === "income" ? "e.g. Salary" : "e.g. Rent"} value={description} onChange={(event) => setDescription(event.target.value)} /></div>
    <div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label>Frequency</Label><div className="flex h-9 items-center rounded-full border border-input bg-white px-3 text-sm">Monthly</div></div><div className="space-y-2"><Label htmlFor="recurring-day">Day of month</Label><Input id="recurring-day" type="number" inputMode="numeric" min="1" max="31" value={day} onChange={(event) => setDay(event.target.value)} required /></div></div><p className="-mt-3 text-xs text-muted-foreground">Dates from the 29th–31st use the last valid day in shorter months.</p>
    {error && <p className="text-sm text-destructive">{error}</p>}<Button type="submit" className="w-full rounded-2xl" disabled={saving}>{saving ? "Saving..." : rule ? "Save Changes" : "Add Recurring Transaction"}</Button>
  </form></DialogContent></Dialog>
}
