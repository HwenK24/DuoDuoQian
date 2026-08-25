import { useCallback, useEffect, useState } from "react"
import { ArrowDownRight, ArrowUpRight, Bell, Check, Download, LogOut, Palette, Pencil, Plus, RefreshCw, Tags, Trash2, UserRound } from "lucide-react"

import { supabase } from "@/lib/supabase"
import type { Category, NotificationSettings, RecurringTransaction, Transaction } from "@/types/database"
import CategoryDialog from "@/components/settings/CategoryDialog"
import InstallAppCard from "@/components/settings/InstallAppCard"
import PushNotificationControl from "@/components/settings/PushNotificationControl"
import RecurringTransactionDialog from "@/components/settings/RecurringTransactionDialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

type Section = "categories" | "recurring" | "notifications" | "export" | "appearance" | "account"
const sections: { id: Section; label: string; icon: typeof Tags }[] = [
  { id: "categories", label: "Categories", icon: Tags },
  { id: "recurring", label: "Recurring", icon: RefreshCw },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "export", label: "Export Data", icon: Download },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "account", label: "Account", icon: UserRound },
]

function formatMoney(value: number) {
  return new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR", minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(value)
}

function ordinal(day: number) {
  const suffix = day % 10 === 1 && day !== 11 ? "st" : day % 10 === 2 && day !== 12 ? "nd" : day % 10 === 3 && day !== 13 ? "rd" : "th"
  return `${day}${suffix}`
}

function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}

function csvCell(value: unknown) {
  const text = value === null || value === undefined ? "" : String(value)
  return `"${text.replaceAll('"', '""')}"`
}

export default function Settings() {
  const [section, setSection] = useState<Section>("categories")
  const [rules, setRules] = useState<RecurringTransaction[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [transactions, setTransactions] = useState<Pick<Transaction, "category_id" | "recurring_transaction_id">[]>([])
  const [notification, setNotification] = useState<NotificationSettings | null>(null)
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const [formOpen, setFormOpen] = useState(false)
  const [editingRule, setEditingRule] = useState<RecurringTransaction | null>(null)
  const [deletingRule, setDeletingRule] = useState<RecurringTransaction | null>(null)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [categoryFormOpen, setCategoryFormOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState<Category | null>(null)
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null)
  const [deleting, setDeleting] = useState(false)

  const [dailyEnabled, setDailyEnabled] = useState(false)
  const [dailyTime, setDailyTime] = useState("20:00")
  const [billEnabled, setBillEnabled] = useState(true)
  const [overdueEnabled, setOverdueEnabled] = useState(true)
  const [timezone, setTimezone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone)
  const [savingNotifications, setSavingNotifications] = useState(false)
  const [exportStart, setExportStart] = useState(() => `${new Date().getFullYear()}-01-01`)
  const [exportEnd, setExportEnd] = useState(() => localDate())
  const [exporting, setExporting] = useState(false)
  const [accent, setAccent] = useState(() => localStorage.getItem("duoduoqian-accent") ?? "lavender")

  const loadData = useCallback(async () => {
    const [ruleResult, categoryResult, transactionResult, notificationResult, userResult] = await Promise.all([
      supabase.from("recurring_transactions").select("*").order("is_active", { ascending: false }).order("created_at"),
      supabase.from("categories").select("*").order("type").order("name"),
      supabase.from("transactions").select("category_id, recurring_transaction_id"),
      supabase.from("notification_settings").select("*").maybeSingle(),
      supabase.auth.getUser(),
    ])
    const firstError = ruleResult.error ?? categoryResult.error ?? transactionResult.error ?? notificationResult.error ?? userResult.error
    if (firstError) {
      console.error("Failed to load settings:", firstError)
      setError("Settings could not be loaded.")
    }
    setRules((ruleResult.data ?? []) as RecurringTransaction[])
    setCategories((categoryResult.data ?? []) as Category[])
    setTransactions((transactionResult.data ?? []) as Pick<Transaction, "category_id" | "recurring_transaction_id">[])
    const settings = notificationResult.data as NotificationSettings | null
    setNotification(settings)
    if (settings) {
      setDailyEnabled(settings.daily_reminder_enabled)
      setDailyTime(settings.daily_reminder_time?.slice(0, 5) ?? "20:00")
      setBillEnabled(settings.bill_reminder_enabled)
      setOverdueEnabled(settings.overdue_bill_alert_enabled)
      setTimezone(settings.timezone)
    }
    setEmail(userResult.data.user?.email ?? "")
    setLoading(false)
  }, [])

  useEffect(() => {
    const request = window.setTimeout(() => { void loadData() }, 0)
    return () => window.clearTimeout(request)
  }, [loadData])

  useEffect(() => {
    document.documentElement.dataset.accent = accent
    localStorage.setItem("duoduoqian-accent", accent)
  }, [accent])

  function showSuccess(message: string) {
    setError("")
    setSuccess(message)
    window.setTimeout(() => setSuccess(""), 3000)
  }

  function categoryUsed(category: Category) {
    return transactions.some((item) => item.category_id === category.id) || rules.some((rule) => rule.category_id === category.id)
  }

  function ruleUsed(rule: RecurringTransaction) {
    return transactions.some((item) => item.recurring_transaction_id === rule.id)
  }

  function addRule() { setEditingRule(null); setFormOpen(true) }
  function editRule(rule: RecurringTransaction) { setEditingRule(rule); setFormOpen(true) }
  function addCategory() { setEditingCategory(null); setCategoryFormOpen(true) }
  function editCategory(category: Category) { setEditingCategory(category); setCategoryFormOpen(true) }

  async function toggleRule(rule: RecurringTransaction, active: boolean) {
    setUpdatingId(rule.id)
    const { error: updateError } = await supabase.from("recurring_transactions").update({ is_active: active }).eq("id", rule.id)
    if (updateError) setError("The recurring transaction could not be updated.")
    else await loadData()
    setUpdatingId(null)
  }

  async function toggleCategory(category: Category, active: boolean) {
    setUpdatingId(category.id)
    const { error: updateError } = await supabase.from("categories").update({ is_active: active }).eq("id", category.id)
    if (updateError) setError("The category could not be updated.")
    else await loadData()
    setUpdatingId(null)
  }

  async function deleteCategory() {
    if (!deletingCategory || categoryUsed(deletingCategory)) return
    setDeleting(true)
    const { error: deleteError } = await supabase.from("categories").delete().eq("id", deletingCategory.id)
    if (deleteError) setError("The category could not be deleted.")
    else { setDeletingCategory(null); await loadData() }
    setDeleting(false)
  }

  async function deleteRule() {
    if (!deletingRule || ruleUsed(deletingRule)) return
    setDeleting(true)
    const { error: deleteError } = await supabase.from("recurring_transactions").delete().eq("id", deletingRule.id)
    if (deleteError) setError("The recurring transaction could not be deleted.")
    else { setDeletingRule(null); await loadData() }
    setDeleting(false)
  }

  async function saveNotifications() {
    setSavingNotifications(true)
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) { setError("Unable to identify the signed-in user."); setSavingNotifications(false); return }
    const values = { user_id: user.id, daily_reminder_enabled: dailyEnabled, daily_reminder_time: dailyEnabled ? dailyTime : null, bill_reminder_enabled: billEnabled, overdue_bill_alert_enabled: overdueEnabled, timezone }
    const result = notification
      ? await supabase.from("notification_settings").update(values).eq("id", notification.id)
      : await supabase.from("notification_settings").insert(values)
    if (result.error) setError("Notification preferences could not be saved.")
    else { await loadData(); showSuccess("Notification preferences saved.") }
    setSavingNotifications(false)
  }

  async function exportTransactions() {
    if (!exportStart || !exportEnd || exportStart > exportEnd) { setError("Choose a valid export date range."); return }
    setExporting(true)
    const { data, error: exportError } = await supabase.from("transactions").select("transaction_date, transaction_type, amount, description, recurring_transaction_id, category:categories(name)").gte("transaction_date", exportStart).lte("transaction_date", exportEnd).order("transaction_date")
    if (exportError) setError("Transactions could not be exported.")
    else {
      const rows = (data ?? []).map((item) => {
        const category = Array.isArray(item.category) ? item.category[0]?.name : (item.category as { name?: string } | null)?.name
        return [item.transaction_date, item.transaction_type, category ?? "", item.amount, item.description ?? "", item.recurring_transaction_id ? "yes" : "no"].map(csvCell).join(",")
      })
      const csv = [["Date", "Type", "Category", "Amount", "Description", "Recurring"].map(csvCell).join(","), ...rows].join("\r\n")
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }))
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = `duoduoqian-transactions-${exportStart}-to-${exportEnd}.csv`
      anchor.click()
      URL.revokeObjectURL(url)
      showSuccess(`Exported ${rows.length} transactions.`)
    }
    setExporting(false)
  }

  async function signOut() {
    const { error: signOutError } = await supabase.auth.signOut()
    if (signOutError) setError("Unable to sign out.")
  }

  function CategoriesSection() {
    return <section className="space-y-4"><div className="flex items-end justify-between gap-4"><div><h2 className="text-lg font-semibold">Categories</h2><p className="mt-1 text-sm text-muted-foreground">Organize new and historical transactions.</p></div><Button className="rounded-2xl" onClick={addCategory}><Plus className="mr-2 size-4" />Add</Button></div><div className="grid gap-3 lg:grid-cols-2">{categories.map((category) => <Card key={category.id} className={`rounded-3xl shadow-sm ${category.is_active ? "" : "opacity-65"}`}><CardContent className="flex flex-wrap items-center gap-3 p-4 sm:flex-nowrap"><div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-accent text-sm font-semibold text-accent-foreground">{category.icon || category.name.charAt(0).toUpperCase()}</div><div className="min-w-0 flex-1"><p className="truncate font-medium">{category.name}</p><p className="mt-0.5 text-xs capitalize text-muted-foreground">{category.type}{category.is_default ? " · Default" : " · Custom"}</p></div><div className="ml-auto flex w-full items-center justify-end sm:w-auto"><Switch aria-label={`${category.is_active ? "Deactivate" : "Activate"} ${category.name}`} checked={category.is_active} disabled={updatingId === category.id} onCheckedChange={(checked) => { void toggleCategory(category, checked) }} /><Button aria-label={`Edit ${category.name}`} variant="ghost" size="icon" className="rounded-full" onClick={() => editCategory(category)}><Pencil className="size-4" /></Button><Button aria-label={`Delete ${category.name}`} variant="ghost" size="icon" className="rounded-full text-destructive" onClick={() => setDeletingCategory(category)}><Trash2 className="size-4" /></Button></div></CardContent></Card>)}</div></section>
  }

  function RecurringSection() {
    return <section className="space-y-4"><div className="flex items-end justify-between gap-4"><div><h2 className="text-lg font-semibold">Recurring Transactions</h2><p className="mt-1 text-sm text-muted-foreground">Automate expected income and regular expenses.</p></div><Button className="rounded-2xl" onClick={addRule}><Plus className="mr-2 size-4" />Add</Button></div>{rules.length === 0 ? <Card className="rounded-3xl"><CardContent className="p-10 text-center text-sm text-muted-foreground">No recurring transactions yet.</CardContent></Card> : <div className="grid gap-3 lg:grid-cols-2">{rules.map((rule) => { const category = categories.find((item) => item.id === rule.category_id); const income = rule.transaction_type === "income"; const name = rule.description || category?.name || "recurring transaction"; return <Card key={rule.id} className={`rounded-3xl shadow-sm ${rule.is_active ? "" : "opacity-65"}`}><CardContent className="flex flex-wrap items-center gap-4 p-5 sm:flex-nowrap"><div className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${income ? "bg-income-soft text-income" : "bg-accent text-accent-foreground"}`}>{income ? <ArrowUpRight className="size-5" /> : <ArrowDownRight className="size-5" />}</div><div className="min-w-0 flex-1"><p className="truncate font-medium">{name}</p><p className="mt-1 text-sm text-muted-foreground">{income ? "Income" : "Expense"} · {formatMoney(Number(rule.amount))}</p><p className="mt-0.5 text-xs text-muted-foreground">Monthly · {ordinal(rule.day_of_month)} · {category?.name ?? "Unknown category"}</p></div><div className="ml-auto flex w-full items-center justify-end sm:w-auto"><Switch aria-label={`${rule.is_active ? "Deactivate" : "Activate"} ${name}`} checked={rule.is_active} disabled={updatingId === rule.id} onCheckedChange={(checked) => { void toggleRule(rule, checked) }} /><Button aria-label={`Edit ${name}`} variant="ghost" size="icon" className="rounded-full" onClick={() => editRule(rule)}><Pencil className="size-4" /></Button><Button aria-label={`Delete ${name}`} variant="ghost" size="icon" className="rounded-full text-destructive" onClick={() => setDeletingRule(rule)}><Trash2 className="size-4" /></Button></div></CardContent></Card> })}</div>}<div className="rounded-2xl bg-muted px-4 py-3 text-xs text-muted-foreground">Generated transactions can be edited independently. Deactivating a rule preserves its history.</div></section>
  }

  return <div className="space-y-6"><header><p className="text-sm text-muted-foreground">Manage your finance setup</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">Settings</h1></header>
    {error && <div className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>}{success && <div className="rounded-2xl bg-income-soft px-4 py-3 text-sm text-income"><Check className="mr-2 inline size-4" />{success}</div>}
    <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]"><nav aria-label="Settings sections" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:sticky lg:top-6 lg:block lg:self-start">{sections.map(({ id, label, icon: Icon }) => <Button key={id} aria-pressed={section === id} variant={section === id ? "default" : "ghost"} className="w-full justify-start rounded-2xl lg:mb-1" onClick={() => setSection(id)}><Icon className="mr-2 size-4" />{label}</Button>)}</nav><div className="min-h-[32rem]">{loading ? <Card className="rounded-3xl"><CardContent className="p-8 text-center text-sm text-muted-foreground">Loading settings...</CardContent></Card> : <>
      {section === "categories" && CategoriesSection()}
      {section === "recurring" && RecurringSection()}
      {section === "notifications" && <section className="space-y-4"><div><h2 className="text-lg font-semibold">Notifications</h2><p className="mt-1 text-sm text-muted-foreground">Choose which finance reminders you want to receive.</p></div><PushNotificationControl /><Card className="rounded-3xl"><CardContent className="divide-y p-5"><div className="flex items-center justify-between gap-4 pb-5"><div><p className="font-medium">Daily transaction reminder</p><p className="mt-1 text-xs text-muted-foreground">A daily prompt to record your spending.</p></div><Switch aria-label="Daily transaction reminder" checked={dailyEnabled} onCheckedChange={setDailyEnabled} /></div>{dailyEnabled && <div className="py-5"><Label htmlFor="daily-time">Reminder time</Label><Input id="daily-time" type="time" step="300" className="mt-2 max-w-48" value={dailyTime} onChange={(event) => setDailyTime(event.target.value)} /></div>}<div className="flex items-center justify-between gap-4 py-5"><div><p className="font-medium">Bill reminders</p><p className="mt-1 text-xs text-muted-foreground">Use each bill&apos;s reminder-day setting.</p></div><Switch aria-label="Bill reminders" checked={billEnabled} onCheckedChange={setBillEnabled} /></div><div className="flex items-center justify-between gap-4 pt-5"><div><p className="font-medium">One overdue alert</p><p className="mt-1 text-xs text-muted-foreground">Alert once when a bill becomes overdue.</p></div><Switch aria-label="One overdue alert" checked={overdueEnabled} onCheckedChange={setOverdueEnabled} /></div></CardContent></Card><div className="space-y-2"><Label htmlFor="timezone">Account timezone</Label><Input id="timezone" value={timezone} onChange={(event) => setTimezone(event.target.value)} /><p className="text-xs text-muted-foreground">Used by server-side schedules and date-based reminders.</p></div><Button className="rounded-2xl" disabled={savingNotifications} onClick={() => { void saveNotifications() }}>{savingNotifications ? "Saving..." : "Save Preferences"}</Button></section>}
      {section === "export" && <section className="space-y-4"><div><h2 className="text-lg font-semibold">Export Data</h2><p className="mt-1 text-sm text-muted-foreground">Download transaction history as a CSV backup.</p></div><Card className="rounded-3xl"><CardContent className="space-y-5 p-5"><div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="export-start">Start date</Label><Input id="export-start" type="date" value={exportStart} onChange={(event) => setExportStart(event.target.value)} /></div><div className="space-y-2"><Label htmlFor="export-end">End date</Label><Input id="export-end" type="date" value={exportEnd} onChange={(event) => setExportEnd(event.target.value)} /></div></div><div className="rounded-2xl bg-muted p-4 text-xs text-muted-foreground">The export contains Transactions only. Bills and Savings remain separate.</div><Button className="rounded-2xl" disabled={exporting} onClick={() => { void exportTransactions() }}><Download className="mr-2 size-4" />{exporting ? "Exporting..." : "Download CSV"}</Button></CardContent></Card></section>}
      {section === "appearance" && <section className="space-y-4"><div><h2 className="text-lg font-semibold">Appearance</h2><p className="mt-1 text-sm text-muted-foreground">Choose the soft accent used across DuoDuoQian.</p></div><div className="grid gap-3 sm:grid-cols-3">{[["lavender", "Lavender", "#8f7bb5"], ["sage", "Sage", "#708f7b"], ["rose", "Rose", "#a97882"]].map(([value, label, color]) => <button type="button" key={value} aria-pressed={accent === value} className={`rounded-3xl border bg-card p-5 text-left shadow-sm transition ${accent === value ? "ring-2 ring-primary" : "hover:border-primary/50"}`} onClick={() => setAccent(value)}><span className="block size-9 rounded-full" style={{ backgroundColor: color }} /><span className="mt-4 flex items-center justify-between font-medium">{label}{accent === value && <Check className="size-4 text-primary" />}</span></button>)}</div><p className="text-xs text-muted-foreground">Your preference is saved on this device.</p></section>}
      {section === "account" && <section className="space-y-4"><div><h2 className="text-lg font-semibold">Account</h2><p className="mt-1 text-sm text-muted-foreground">Your authenticated DuoDuoQian account.</p></div><Card className="rounded-3xl"><CardContent className="p-5"><p className="text-xs text-muted-foreground">Signed in as</p><p className="mt-1 font-medium">{email || "Unknown account"}</p></CardContent></Card><InstallAppCard /><Button variant="outline" className="rounded-2xl text-destructive" onClick={() => { void signOut() }}><LogOut className="mr-2 size-4" />Sign Out</Button></section>}
    </>}</div></div>
    {formOpen && <RecurringTransactionDialog key={editingRule?.id ?? "new"} open={formOpen} onOpenChange={setFormOpen} categories={categories} rule={editingRule} onSaved={loadData} />}
    {categoryFormOpen && <CategoryDialog key={editingCategory?.id ?? "new"} open={categoryFormOpen} onOpenChange={setCategoryFormOpen} category={editingCategory} used={editingCategory ? categoryUsed(editingCategory) : false} onSaved={loadData} />}
    <Dialog open={Boolean(deletingRule)} onOpenChange={(open) => { if (!open) setDeletingRule(null) }}><DialogContent className="sm:max-w-sm"><DialogHeader><DialogTitle>Delete recurring transaction?</DialogTitle></DialogHeader>{deletingRule && ruleUsed(deletingRule) ? <><p className="text-sm text-muted-foreground">This rule has generated transaction history and cannot be permanently deleted. Deactivate it to stop future transactions while preserving that history.</p><DialogFooter><Button onClick={() => setDeletingRule(null)}>Close</Button></DialogFooter></> : <><p className="text-sm text-muted-foreground">This permanently deletes {deletingRule?.description || "this recurring rule"}. This action cannot be undone.</p><DialogFooter><Button variant="outline" onClick={() => setDeletingRule(null)}>Cancel</Button><Button variant="destructive" disabled={deleting} onClick={() => { void deleteRule() }}>{deleting ? "Deleting..." : "Delete Recurring Rule"}</Button></DialogFooter></>}</DialogContent></Dialog>
    <Dialog open={Boolean(deletingCategory)} onOpenChange={(open) => { if (!open) setDeletingCategory(null) }}><DialogContent className="sm:max-w-sm"><DialogHeader><DialogTitle>Delete category?</DialogTitle></DialogHeader>{deletingCategory && categoryUsed(deletingCategory) ? <><p className="text-sm text-muted-foreground">This category has transaction or recurring-rule history and cannot be deleted. Deactivate it to hide it from new entries while preserving that history.</p><DialogFooter><Button onClick={() => setDeletingCategory(null)}>Close</Button></DialogFooter></> : <><p className="text-sm text-muted-foreground">This permanently deletes {deletingCategory?.name}. This action cannot be undone.</p><DialogFooter><Button variant="outline" onClick={() => setDeletingCategory(null)}>Cancel</Button><Button variant="destructive" disabled={deleting} onClick={() => { void deleteCategory() }}>{deleting ? "Deleting..." : "Delete Category"}</Button></DialogFooter></>}</DialogContent></Dialog>
  </div>
}
