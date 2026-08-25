import { useCallback, useEffect, useMemo, useState } from "react"
import { ArrowDownRight, ArrowLeft, ArrowUpRight, CalendarDays, Pencil, PiggyBank, Plus, RefreshCw, Trash2 } from "lucide-react"

import { supabase } from "@/lib/supabase"
import type { SavingsGoal, SavingsTransaction, SavingsTransactionType } from "@/types/database"
import SavingsActivityDialog from "@/components/savings/SavingsActivityDialog"
import SavingsGoalDialog from "@/components/savings/SavingsGoalDialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"

function formatMoney(value: number) {
  return new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR", minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(value)
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-MY", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${value}T00:00:00`))
}

function goalTotals(goalId: string, activity: SavingsTransaction[]) {
  const items = activity.filter((item) => item.savings_goal_id === goalId)
  const contributions = items.filter((item) => item.type === "contribution").reduce((sum, item) => sum + Number(item.amount), 0)
  const spending = items.filter((item) => item.type === "spending").reduce((sum, item) => sum + Number(item.amount), 0)
  return { contributions, spending, balance: contributions - spending }
}

function Progress({ value, color = "bg-primary" }: { value: number; color?: string }) {
  const displayedValue = Math.min(Math.max(value, 0), 100)
  return <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(displayedValue)} className="h-2 overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full ${color}`} style={{ width: `${displayedValue}%` }} /></div>
}

export default function Savings() {
  const [goals, setGoals] = useState<SavingsGoal[]>([])
  const [activity, setActivity] = useState<SavingsTransaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null)
  const [goalFormOpen, setGoalFormOpen] = useState(false)
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null)
  const [activityFormOpen, setActivityFormOpen] = useState(false)
  const [activityType, setActivityType] = useState<SavingsTransactionType>("contribution")
  const [editingActivity, setEditingActivity] = useState<SavingsTransaction | null>(null)
  const [deletingActivity, setDeletingActivity] = useState<SavingsTransaction | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [updatingSchedule, setUpdatingSchedule] = useState(false)

  const loadData = useCallback(async () => {
    const [{ data: goalData, error: goalError }, { data: activityData, error: activityError }] = await Promise.all([
      supabase.from("savings_goals").select("*").order("is_active", { ascending: false }).order("created_at"),
      supabase.from("savings_transactions").select("*").order("transaction_date", { ascending: false }).order("created_at", { ascending: false }),
    ])
    if (goalError || activityError) {
      console.error("Failed to load savings:", goalError ?? activityError)
      setError("Savings data could not be loaded. Please try again.")
    } else setError("")
    setGoals((goalData ?? []) as SavingsGoal[])
    setActivity((activityData ?? []) as SavingsTransaction[])
    setLoading(false)
  }, [])

  useEffect(() => {
    const request = window.setTimeout(() => { void loadData() }, 0)
    return () => window.clearTimeout(request)
  }, [loadData])

  const selectedGoal = goals.find((goal) => goal.id === selectedGoalId) ?? null
  const activeGoals = goals.filter((goal) => goal.is_active)
  const inactiveGoals = goals.filter((goal) => !goal.is_active)
  const totalSavings = useMemo(() => activeGoals.reduce((sum, goal) => sum + goalTotals(goal.id, activity).balance, 0), [activeGoals, activity])

  function addGoal() {
    setEditingGoal(null)
    setGoalFormOpen(true)
  }

  function editGoal(goal: SavingsGoal) {
    setEditingGoal(goal)
    setGoalFormOpen(true)
  }

  function addActivity(type: SavingsTransactionType) {
    setEditingActivity(null)
    setActivityType(type)
    setActivityFormOpen(true)
  }

  function editActivityItem(item: SavingsTransaction) {
    setEditingActivity(item)
    setActivityType(item.type)
    setActivityFormOpen(true)
  }

  async function toggleAutomation(goal: SavingsGoal, active: boolean) {
    if (!goal.scheduled_amount) return
    setUpdatingSchedule(true)
    const { error: updateError } = await supabase.from("savings_goals").update({ automated_active: active }).eq("id", goal.id)
    if (updateError) {
      console.error("Failed to update savings automation:", updateError)
      setError("The automated contribution could not be updated.")
    } else await loadData()
    setUpdatingSchedule(false)
  }

  async function deleteActivity() {
    if (!deletingActivity) return
    setDeleting(true)
    const { error: deleteError } = await supabase.from("savings_transactions").delete().eq("id", deletingActivity.id)
    if (deleteError) {
      console.error("Failed to delete savings activity:", deleteError)
      setError("The savings activity could not be deleted.")
    } else {
      setDeletingActivity(null)
      await loadData()
    }
    setDeleting(false)
  }

  function GoalCard({ goal }: { goal: SavingsGoal }) {
    const totals = goalTotals(goal.id, activity)
    const savedPercent = totals.balance / Number(goal.target_amount) * 100
    const spentPercent = totals.spending / Number(goal.target_amount) * 100
    return <Card className={`rounded-3xl shadow-sm ${goal.is_active ? "" : "opacity-65"}`}><CardContent className="p-5"><div className="flex items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground"><PiggyBank className="size-5" /></div><div className="min-w-0"><p className="truncate font-semibold">{goal.name}</p><p className="mt-1 text-xs text-muted-foreground">{goal.target_date ? `Target ${formatDate(goal.target_date)}` : "No target date"}</p></div></div><Button aria-label={`Edit ${goal.name}`} variant="ghost" size="icon" className="rounded-full" onClick={() => editGoal(goal)}><Pencil className="size-4" /></Button></div><div className="mt-5 flex items-end justify-between gap-3"><div><p className="text-xs text-muted-foreground">Current savings</p><p className="mt-1 text-2xl font-semibold">{formatMoney(totals.balance)}</p></div><p className="text-sm font-medium text-primary">{Math.round(savedPercent)}% saved</p></div><div className="mt-3"><Progress value={savedPercent} /></div><div className="mt-4"><div className="mb-2 flex justify-between text-xs text-muted-foreground"><span>Spent from goal</span><span>{Math.round(spentPercent)}%</span></div><Progress value={spentPercent} color="bg-warning" /></div><Button variant="outline" className="mt-5 w-full rounded-2xl" onClick={() => setSelectedGoalId(goal.id)}>View details</Button></CardContent></Card>
  }

  if (selectedGoal) {
    const totals = goalTotals(selectedGoal.id, activity)
    const goalActivity = activity.filter((item) => item.savings_goal_id === selectedGoal.id)
    const savedPercent = totals.balance / Number(selectedGoal.target_amount) * 100
    const spentPercent = totals.spending / Number(selectedGoal.target_amount) * 100

    return <div className="space-y-6">
      <header className="flex items-start justify-between gap-3"><div className="flex items-start gap-3"><Button aria-label="Back to savings goals" variant="outline" size="icon" className="mt-0.5 rounded-full" onClick={() => setSelectedGoalId(null)}><ArrowLeft className="size-4" /></Button><div><p className="text-sm text-muted-foreground">Savings goal</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">{selectedGoal.name}</h1></div></div><Button variant="outline" className="rounded-2xl" onClick={() => editGoal(selectedGoal)}><Pencil className="mr-2 size-4" />Edit</Button></header>
      {error && <div className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>}
      <div className="grid gap-4 lg:grid-cols-3"><Card className="rounded-3xl shadow-sm lg:col-span-2"><CardContent className="p-6"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Current Savings</p><p className="mt-3 text-4xl font-semibold">{formatMoney(totals.balance)}</p><p className="mt-1 text-sm text-muted-foreground">of {formatMoney(Number(selectedGoal.target_amount))} target</p><div className="mt-5"><div className="mb-2 flex justify-between text-sm"><span>Saved</span><span>{Math.round(savedPercent)}%</span></div><Progress value={savedPercent} /></div><div className="mt-5"><div className="mb-2 flex justify-between text-sm"><span>Spent · {formatMoney(totals.spending)} of {formatMoney(Number(selectedGoal.target_amount))}</span><span>{Math.round(spentPercent)}%</span></div><Progress value={spentPercent} color="bg-warning" /></div></CardContent></Card><Card className="rounded-3xl shadow-sm"><CardContent className="p-5"><div className="flex items-center justify-between"><div><p className="font-semibold">Automated contribution</p><p className="mt-1 text-xs text-muted-foreground">Monthly schedule</p></div><Switch aria-label={`Automated contributions for ${selectedGoal.name}`} checked={selectedGoal.automated_active} disabled={!selectedGoal.scheduled_amount || updatingSchedule} onCheckedChange={(checked) => { void toggleAutomation(selectedGoal, checked) }} /></div>{selectedGoal.scheduled_amount ? <><p className="mt-5 text-2xl font-semibold">{formatMoney(Number(selectedGoal.scheduled_amount))}</p><p className="mt-1 text-xs text-muted-foreground">Every month on day {selectedGoal.scheduled_day_of_month}</p></> : <p className="mt-5 text-sm text-muted-foreground">No schedule configured.</p>}<div className="mt-5 flex items-center gap-2 text-xs text-muted-foreground"><CalendarDays className="size-4" />{selectedGoal.target_date ? `Target ${formatDate(selectedGoal.target_date)}` : "No target date"}</div></CardContent></Card></div>
      <section><div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><h2 className="text-lg font-semibold">Activity</h2><p className="mt-1 text-sm text-muted-foreground">Contributions and spending for this goal.</p></div><div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2"><Button variant="outline" className="rounded-2xl" onClick={() => addActivity("contribution")}><ArrowUpRight className="mr-2 size-4" />Add Contribution</Button><Button className="rounded-2xl" onClick={() => addActivity("spending")}><ArrowDownRight className="mr-2 size-4" />Add Spending</Button></div></div>{goalActivity.length === 0 ? <Card className="rounded-3xl"><CardContent className="p-10 text-center"><p className="font-medium">No savings activity yet</p><p className="mt-1 text-sm text-muted-foreground">Add a contribution to start this goal.</p></CardContent></Card> : <Card className="rounded-3xl shadow-sm"><CardContent className="divide-y p-2">{goalActivity.map((item) => { const contribution = item.type === "contribution"; return <div key={item.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-4"><div className={`flex size-10 shrink-0 items-center justify-center rounded-2xl ${contribution ? "bg-income-soft text-income" : "bg-warning-soft text-warning"}`}>{contribution ? <ArrowUpRight className="size-5" /> : <ArrowDownRight className="size-5" />}</div><div className="min-w-0"><div className="flex items-center gap-2"><p className="truncate text-sm font-medium">{item.description || (contribution ? "Contribution" : "Spending")}</p>{item.recurring_occurrence_date && <RefreshCw className="size-3 shrink-0 text-muted-foreground" />}</div><p className="mt-1 text-xs text-muted-foreground">{formatDate(item.transaction_date)} · {contribution ? "Contribution" : "Spending"}</p><p className={`mt-1 text-sm font-semibold ${contribution ? "text-income" : "text-foreground"}`}>{contribution ? "+" : "−"}{formatMoney(Number(item.amount))}</p></div><div className="flex items-center"><Button aria-label="Edit savings activity" variant="ghost" size="icon" className="size-8 rounded-full" onClick={() => editActivityItem(item)}><Pencil className="size-4" /></Button><Button aria-label="Delete savings activity" variant="ghost" size="icon" className="size-8 rounded-full text-destructive" onClick={() => setDeletingActivity(item)}><Trash2 className="size-4" /></Button></div></div> })}</CardContent></Card>}</section>
      {goalFormOpen && <SavingsGoalDialog key={editingGoal?.id ?? "new"} open={goalFormOpen} onOpenChange={setGoalFormOpen} goal={editingGoal} onSaved={loadData} />}
      {activityFormOpen && <SavingsActivityDialog key={editingActivity?.id ?? `new-${activityType}`} open={activityFormOpen} onOpenChange={setActivityFormOpen} goal={selectedGoal} initialType={activityType} activity={editingActivity} onSaved={loadData} />}
      <Dialog open={Boolean(deletingActivity)} onOpenChange={(open) => { if (!open) setDeletingActivity(null) }}><DialogContent className="sm:max-w-sm"><DialogHeader><DialogTitle>Delete savings activity?</DialogTitle></DialogHeader><p className="text-sm text-muted-foreground">This permanently removes the selected {deletingActivity?.type}. {deletingActivity?.recurring_occurrence_date ? "The automated contribution schedule will remain active." : ""}</p><DialogFooter><Button variant="outline" onClick={() => setDeletingActivity(null)}>Cancel</Button><Button variant="destructive" disabled={deleting} onClick={() => { void deleteActivity() }}>{deleting ? "Deleting..." : "Delete"}</Button></DialogFooter></DialogContent></Dialog>
    </div>
  }

  return <div className="space-y-6">
    <header className="flex items-start justify-between gap-4"><div><p className="text-sm text-muted-foreground">Money set aside for your goals</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">Savings</h1></div><Button className="rounded-2xl" onClick={addGoal}><Plus className="mr-2 size-4" />New Goal</Button></header>
    {error && <div className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>}
    <Card className="rounded-3xl border-border shadow-sm"><CardContent className="flex items-center justify-between gap-4 p-6"><div><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Total Savings</p><p className="mt-2 text-3xl font-semibold">{loading ? "—" : formatMoney(totalSavings)}</p><p className="mt-1 text-sm text-muted-foreground">Across {activeGoals.length} active {activeGoals.length === 1 ? "goal" : "goals"}</p></div><div className="flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground"><PiggyBank className="size-6" /></div></CardContent></Card>
    {loading ? <Card className="rounded-3xl"><CardContent className="p-8 text-center text-sm text-muted-foreground">Loading savings goals...</CardContent></Card> : goals.length === 0 ? <Card className="rounded-3xl"><CardContent className="p-10 text-center"><div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground"><PiggyBank className="size-5" /></div><p className="mt-4 font-medium">No savings goals yet</p><p className="mt-1 text-sm text-muted-foreground">Create a goal and start setting money aside.</p><Button className="mt-5 rounded-2xl" onClick={addGoal}><Plus className="mr-2 size-4" />Create Goal</Button></CardContent></Card> : <><section><h2 className="mb-3 text-sm font-semibold">Active goals</h2>{activeGoals.length ? <div className="grid gap-4 lg:grid-cols-2">{activeGoals.map((goal) => <GoalCard key={goal.id} goal={goal} />)}</div> : <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">No active savings goals.</p>}</section>{inactiveGoals.length > 0 && <section><h2 className="mb-3 text-sm font-semibold text-muted-foreground">Inactive goals</h2><div className="grid gap-4 lg:grid-cols-2">{inactiveGoals.map((goal) => <GoalCard key={goal.id} goal={goal} />)}</div></section>}</>}
    {goalFormOpen && <SavingsGoalDialog key={editingGoal?.id ?? "new"} open={goalFormOpen} onOpenChange={setGoalFormOpen} goal={editingGoal} onSaved={loadData} />}
  </div>
}
