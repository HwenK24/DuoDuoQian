import { useCallback, useEffect, useMemo, useState } from "react"
import { CalendarCheck, CalendarClock, Check, CircleAlert, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react"

import { supabase } from "@/lib/supabase"
import type { Bill, BillTemplate } from "@/types/database"
import BillDialog from "@/components/bills/BillDialog"
import BillTemplateDialog from "@/components/bills/BillTemplateDialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

function localDateString(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-MY", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${value}T00:00:00`))
}

function formatPaidDate(value: string | null) {
  if (!value) return "Paid"
  return `Paid ${new Intl.DateTimeFormat("en-MY", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value))}`
}

function ordinal(day: number) {
  const suffix = day % 10 === 1 && day !== 11 ? "st" : day % 10 === 2 && day !== 12 ? "nd" : day % 10 === 3 && day !== 13 ? "rd" : "th"
  return `${day}${suffix}`
}

function BillRow({ bill, paying, onPay, onDelete }: { bill: Bill; paying: boolean; onPay: (bill: Bill) => void; onDelete: (bill: Bill) => void }) {
  const overdue = bill.status === "pending" && bill.due_date < localDateString()
  return <div className="flex flex-col gap-3 rounded-2xl bg-muted p-4 sm:flex-row sm:items-center">
    <div className={`flex size-10 shrink-0 items-center justify-center rounded-2xl ${bill.status === "paid" ? "bg-income-soft text-income" : overdue ? "bg-destructive/10 text-destructive" : "bg-warning-soft text-warning"}`}>{bill.status === "paid" ? <Check className="size-5" /> : overdue ? <CircleAlert className="size-5" /> : <CalendarClock className="size-5" />}</div>
    <div className="min-w-0 flex-1"><div className="flex items-center gap-2"><p className="truncate font-medium">{bill.name}</p>{bill.bill_template_id && <RefreshCw className="size-3 text-muted-foreground" />}</div><p className={`mt-1 text-xs ${overdue ? "text-destructive" : "text-muted-foreground"}`}>{bill.status === "paid" ? formatPaidDate(bill.paid_at) : overdue ? `Overdue · Due ${formatDate(bill.due_date)}` : `Due ${formatDate(bill.due_date)}`}</p></div>
    <div className="flex gap-2 pl-13 sm:pl-0">{bill.status === "pending" && <Button size="sm" className="rounded-full" disabled={paying} onClick={() => onPay(bill)}><Check className="mr-1.5 size-3.5" />{paying ? "Saving..." : "Mark Paid"}</Button>} {!bill.bill_template_id && <Button aria-label={`Delete ${bill.name}`} size="icon" variant="ghost" className="size-8 rounded-full text-muted-foreground" onClick={() => onDelete(bill)}><Trash2 className="size-4" /></Button>}</div>
  </div>
}

export default function Bills() {
  const [bills, setBills] = useState<Bill[]>([])
  const [templates, setTemplates] = useState<BillTemplate[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [billFormOpen, setBillFormOpen] = useState(false)
  const [templateFormOpen, setTemplateFormOpen] = useState(false)
  const [editingTemplate, setEditingTemplate] = useState<BillTemplate | null>(null)
  const [payingId, setPayingId] = useState<string | null>(null)
  const [confirmingBill, setConfirmingBill] = useState<Bill | null>(null)
  const [updatingTemplateId, setUpdatingTemplateId] = useState<string | null>(null)
  const [deletingBill, setDeletingBill] = useState<Bill | null>(null)
  const [deletingTemplate, setDeletingTemplate] = useState<BillTemplate | null>(null)
  const [deleting, setDeleting] = useState(false)

  const loadData = useCallback(async () => {
    const [{ data: billData, error: billError }, { data: templateData, error: templateError }] = await Promise.all([
      supabase.from("bills").select("*").order("due_date", { ascending: false }),
      supabase.from("bill_templates").select("*").order("is_active", { ascending: false }).order("name"),
    ])
    if (billError || templateError) {
      console.error("Failed to load bills:", billError ?? templateError)
      setError("Bills could not be loaded. Please try again.")
    } else setError("")
    setBills((billData ?? []) as Bill[])
    setTemplates((templateData ?? []) as BillTemplate[])
    setLoading(false)
  }, [])

  useEffect(() => {
    const request = window.setTimeout(() => { void loadData() }, 0)
    return () => window.clearTimeout(request)
  }, [loadData])

  const today = localDateString()
  const weekEndDate = new Date()
  weekEndDate.setDate(weekEndDate.getDate() + 7)
  const weekEnd = localDateString(weekEndDate)
  const currentMonth = today.slice(0, 7)
  const currentMonthEnd = localDateString(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0))

  const groups = useMemo(() => ({
    overdue: bills.filter((bill) => bill.status === "pending" && bill.due_date < today).sort((a, b) => a.due_date.localeCompare(b.due_date)),
    dueSoon: bills.filter((bill) => bill.status === "pending" && bill.due_date >= today && bill.due_date <= weekEnd).sort((a, b) => a.due_date.localeCompare(b.due_date)),
    upcoming: bills.filter((bill) => bill.status === "pending" && bill.due_date > weekEnd && bill.due_date <= currentMonthEnd).sort((a, b) => a.due_date.localeCompare(b.due_date)),
    paidThisMonth: bills.filter((bill) => bill.status === "paid" && bill.due_date.slice(0, 7) === currentMonth),
  }), [bills, currentMonth, currentMonthEnd, today, weekEnd])

  const history = bills.filter((bill) => bill.status === "paid").sort((a, b) => (b.paid_at ?? b.due_date).localeCompare(a.paid_at ?? a.due_date))

  async function markPaid(bill: Bill) {
    setPayingId(bill.id)
    const { error: updateError } = await supabase.from("bills").update({ status: "paid", paid_at: new Date().toISOString() }).eq("id", bill.id)
    if (updateError) {
      console.error("Failed to mark bill paid:", updateError)
      setError("The bill could not be marked as paid.")
    } else await loadData()
    setPayingId(null)
  }

  async function toggleTemplate(template: BillTemplate, active: boolean) {
    setUpdatingTemplateId(template.id)
    const { error: updateError } = await supabase.from("bill_templates").update({ is_active: active }).eq("id", template.id)
    if (updateError) {
      console.error("Failed to update bill template:", updateError)
      setError("The bill template could not be updated.")
    } else await loadData()
    setUpdatingTemplateId(null)
  }

  async function deleteBill() {
    if (!deletingBill) return
    setDeleting(true)
    const { error: deleteError } = await supabase.from("bills").delete().eq("id", deletingBill.id)
    if (deleteError) {
      console.error("Failed to delete bill:", deleteError)
      setError("The bill could not be deleted.")
    } else {
      setDeletingBill(null)
      await loadData()
    }
    setDeleting(false)
  }

  async function deleteTemplate() {
    if (!deletingTemplate) return
    setDeleting(true)
    const { error: deleteError } = await supabase.from("bill_templates").delete().eq("id", deletingTemplate.id)
    if (deleteError) {
      console.error("Failed to delete bill template:", deleteError)
      setError("The bill template could not be deleted.")
    } else {
      setDeletingTemplate(null)
      await loadData()
    }
    setDeleting(false)
  }

  function editTemplate(template: BillTemplate) {
    setEditingTemplate(template)
    setTemplateFormOpen(true)
  }

  function addTemplate() {
    setEditingTemplate(null)
    setTemplateFormOpen(true)
  }

  const currentEmpty = !groups.overdue.length && !groups.dueSoon.length && !groups.upcoming.length && !groups.paidThisMonth.length
  const renderGroup = (title: string, items: Bill[]) => items.length > 0 && <section className="space-y-2"><h3 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</h3><Card className="rounded-3xl shadow-sm"><CardContent className="space-y-2 p-2">{items.map((bill) => <BillRow key={bill.id} bill={bill} paying={payingId === bill.id} onPay={setConfirmingBill} onDelete={setDeletingBill} />)}</CardContent></Card></section>

  return <div className="space-y-6">
    <header className="flex flex-col items-start justify-between gap-4 min-[420px]:flex-row"><div><p className="text-sm text-muted-foreground">Payment reminders</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">Bills</h1></div><Button className="rounded-2xl" onClick={() => setBillFormOpen(true)}><Plus className="mr-2 size-4" />One-off Bill</Button></header>
    {error && <div className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>}

    <Tabs defaultValue="current" className="block">
      <div className="sticky top-0 z-20 -mx-1 bg-background/95 px-1 pb-3 pt-1 backdrop-blur">
        <TabsList className="grid h-11 w-full grid-cols-3">
          <TabsTrigger value="current" className="w-full">Current</TabsTrigger>
          <TabsTrigger value="history" className="w-full">History</TabsTrigger>
          <TabsTrigger value="templates" className="w-full">Templates</TabsTrigger>
        </TabsList>
      </div>
      <div className="min-h-[28rem] pt-2">
      <TabsContent value="current" className="space-y-5">{loading ? <Card className="rounded-3xl"><CardContent className="p-8 text-center text-sm text-muted-foreground">Loading bills...</CardContent></Card> : currentEmpty ? <Card className="rounded-3xl"><CardContent className="p-10 text-center"><div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-income-soft text-income"><CalendarCheck className="size-5" /></div><p className="mt-4 font-medium">You&apos;re all clear</p><p className="mt-1 text-sm text-muted-foreground">There are no bills requiring attention.</p></CardContent></Card> : <>{renderGroup("Overdue", groups.overdue)}{renderGroup("Due this week", groups.dueSoon)}{renderGroup("Upcoming", groups.upcoming)}{renderGroup("Paid this month", groups.paidThisMonth)}</>}</TabsContent>
      <TabsContent value="history">{!loading && history.length === 0 ? <Card className="rounded-3xl"><CardContent className="p-10 text-center text-sm text-muted-foreground">No paid bill history yet.</CardContent></Card> : <div className="space-y-4">{history.map((bill) => <BillRow key={bill.id} bill={bill} paying={false} onPay={setConfirmingBill} onDelete={setDeletingBill} />)}</div>}</TabsContent>
      <TabsContent value="templates" className="space-y-4">
        <div className="flex items-center justify-between gap-4"><div><h2 className="font-semibold">Bill Templates</h2><p className="mt-1 text-xs text-muted-foreground">Monthly reminders generated automatically.</p></div><Button className="rounded-2xl" onClick={addTemplate}><Plus className="mr-2 size-4" />Add</Button></div>
        {!loading && templates.length === 0 ? <Card className="rounded-3xl"><CardContent className="p-10 text-center"><p className="font-medium">No bill templates yet</p><p className="mt-1 text-sm text-muted-foreground">Add recurring reminders for regular bills.</p></CardContent></Card> : <div className="grid gap-3 lg:grid-cols-2">{templates.map((template) => <Card key={template.id} className={`rounded-3xl shadow-sm ${template.is_active ? "" : "opacity-65"}`}><CardContent className="flex flex-wrap items-center gap-4 p-5 sm:flex-nowrap"><div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground"><RefreshCw className="size-5" /></div><div className="min-w-0 flex-1"><p className="truncate font-medium">{template.name}</p><p className="mt-1 text-sm text-muted-foreground">Monthly · Due {ordinal(template.due_day)}</p><p className="mt-0.5 text-xs text-muted-foreground">Reminder {template.reminder_days} {template.reminder_days === 1 ? "day" : "days"} before</p></div><div className="ml-auto flex w-full items-center justify-end gap-1 sm:w-auto"><Switch aria-label={`${template.is_active ? "Deactivate" : "Activate"} ${template.name}`} checked={template.is_active} disabled={updatingTemplateId === template.id} onCheckedChange={(checked) => { void toggleTemplate(template, checked) }} /><Button aria-label={`Edit ${template.name}`} variant="ghost" size="icon" className="rounded-full" onClick={() => editTemplate(template)}><Pencil className="size-4" /></Button><Button aria-label={`Delete ${template.name}`} variant="ghost" size="icon" className="rounded-full text-destructive" onClick={() => setDeletingTemplate(template)}><Trash2 className="size-4" /></Button></div></CardContent></Card>)}</div>}
        <div className="rounded-2xl bg-muted px-4 py-3 text-xs text-muted-foreground">Bills are reminders and do not create expense transactions. Deactivating a template stops future bills while preserving history.</div>
      </TabsContent>
      </div>
    </Tabs>

    {billFormOpen && <BillDialog open={billFormOpen} onOpenChange={setBillFormOpen} onSaved={loadData} />}
    {templateFormOpen && <BillTemplateDialog key={editingTemplate?.id ?? "new"} open={templateFormOpen} onOpenChange={setTemplateFormOpen} template={editingTemplate} onSaved={loadData} />}
    <Dialog open={Boolean(confirmingBill)} onOpenChange={(open) => { if (!open) setConfirmingBill(null) }}><DialogContent className="sm:max-w-sm"><DialogHeader><DialogTitle>Mark bill as paid?</DialogTitle></DialogHeader><p className="text-sm text-muted-foreground">This records the current date and time as the payment time for {confirmingBill?.name}.</p><DialogFooter><Button variant="outline" onClick={() => setConfirmingBill(null)}>Cancel</Button><Button disabled={Boolean(payingId)} onClick={() => { if (confirmingBill) { const bill = confirmingBill; setConfirmingBill(null); void markPaid(bill) } }}><Check className="mr-2 size-4" />Mark as Paid</Button></DialogFooter></DialogContent></Dialog>
    <Dialog open={Boolean(deletingBill)} onOpenChange={(open) => { if (!open) setDeletingBill(null) }}><DialogContent className="sm:max-w-sm"><DialogHeader><DialogTitle>Delete bill?</DialogTitle></DialogHeader><p className="text-sm text-muted-foreground">This permanently removes the one-off bill reminder.</p><DialogFooter><Button variant="outline" onClick={() => setDeletingBill(null)}>Cancel</Button><Button variant="destructive" disabled={deleting} onClick={() => { void deleteBill() }}>{deleting ? "Deleting..." : "Delete"}</Button></DialogFooter></DialogContent></Dialog>
    <Dialog open={Boolean(deletingTemplate)} onOpenChange={(open) => { if (!open) setDeletingTemplate(null) }}><DialogContent className="sm:max-w-sm"><DialogHeader><DialogTitle>Delete bill template?</DialogTitle></DialogHeader>{deletingTemplate && bills.some((bill) => bill.bill_template_id === deletingTemplate.id) ? <><p className="text-sm text-muted-foreground">This template already has generated bill history, so it cannot be permanently deleted. Deactivate it to stop future bills while preserving that history.</p><DialogFooter><Button onClick={() => setDeletingTemplate(null)}>Close</Button></DialogFooter></> : <><p className="text-sm text-muted-foreground">This permanently deletes {deletingTemplate?.name}. This action cannot be undone.</p><DialogFooter><Button variant="outline" onClick={() => setDeletingTemplate(null)}>Cancel</Button><Button variant="destructive" disabled={deleting} onClick={() => { void deleteTemplate() }}>{deleting ? "Deleting..." : "Delete Template"}</Button></DialogFooter></>}</DialogContent></Dialog>
  </div>
}
