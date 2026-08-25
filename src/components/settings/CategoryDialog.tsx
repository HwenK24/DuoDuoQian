import { useState } from "react"

import { supabase } from "@/lib/supabase"
import type { Category, TransactionType } from "@/types/database"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  category: Category | null
  used: boolean
  onSaved: () => void
}

export default function CategoryDialog({ open, onOpenChange, category, used, onSaved }: Props) {
  const [type, setType] = useState<TransactionType>(category?.type ?? "expense")
  const [name, setName] = useState(category?.name ?? "")
  const [icon, setIcon] = useState(category?.icon ?? "")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!name.trim()) return setError("Please enter a category name.")
    setSaving(true)
    setError("")
    const values = { name: name.trim(), type, icon: icon.trim() || null }
    try {
      if (category) {
        const { error: updateError } = await supabase.from("categories").update(values).eq("id", category.id)
        if (updateError) throw updateError
      } else {
        const { data: { user }, error: userError } = await supabase.auth.getUser()
        if (userError || !user) throw new Error("Unable to identify the signed-in user.")
        const { error: insertError } = await supabase.from("categories").insert({ ...values, user_id: user.id, is_active: true, is_default: false })
        if (insertError) throw insertError
      }
      onOpenChange(false)
      onSaved()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save category.")
    } finally {
      setSaving(false)
    }
  }

  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent><DialogHeader><DialogTitle className="text-xl font-semibold">{category ? "Edit Category" : "Add Category"}</DialogTitle><DialogDescription>Categories organize income and expense transactions.</DialogDescription></DialogHeader><form className="space-y-5" onSubmit={submit}>
    <div className="space-y-2"><Label>Category type</Label><div className="grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1"><Button type="button" variant={type === "expense" ? "default" : "ghost"} className="rounded-xl" disabled={used} onClick={() => setType("expense")}>Expense</Button><Button type="button" variant={type === "income" ? "default" : "ghost"} className="rounded-xl" disabled={used} onClick={() => setType("income")}>Income</Button></div>{used && <p className="text-xs text-muted-foreground">The type cannot change because this category has transaction history.</p>}</div>
    <div className="space-y-2"><Label htmlFor="category-name">Category name</Label><Input id="category-name" placeholder="e.g. Pet care" value={name} onChange={(event) => setName(event.target.value)} required /></div>
    <div className="space-y-2"><Label htmlFor="category-icon">Icon <span className="font-normal text-muted-foreground">(optional)</span></Label><Input id="category-icon" placeholder="e.g. 🐾" value={icon} onChange={(event) => setIcon(event.target.value)} maxLength={8} /><p className="text-xs text-muted-foreground">Use a short symbol or emoji.</p></div>
    {error && <p className="text-sm text-destructive">{error}</p>}<Button type="submit" className="w-full rounded-2xl" disabled={saving}>{saving ? "Saving..." : category ? "Save Changes" : "Add Category"}</Button>
  </form></DialogContent></Dialog>
}
