import { useCallback, useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { ArrowDownRight, ArrowUpRight, CalendarDays, Check, ChevronLeft, ChevronRight, Eye, EyeOff, PiggyBank, Plus, SlidersHorizontal, Wallet, X } from "lucide-react"
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

import { supabase } from "@/lib/supabase"
import type { Bill, Category, RecurringTransaction, SavingsGoal, SavingsTransaction, TransactionWithCategory } from "@/types/database"
import TransactionFormDialog from "@/components/transactions/TransactionFormDialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

const CATEGORY_COLORS = ["var(--color-chart-1)", "var(--color-chart-2)", "var(--color-chart-3)", "var(--color-chart-4)", "var(--color-chart-5)", "var(--color-chart-6)"]

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
}

function shiftMonth(date: Date, amount: number) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1)
}

function monthRange(date: Date) {
  return { start: `${monthKey(date)}-01`, end: `${monthKey(shiftMonth(date, 1))}-01` }
}

function formatMoney(value: number) {
  return new Intl.NumberFormat("en-MY", { style: "currency", currency: "MYR", minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(value)
}

function formatCompactMoney(value: number) {
  return new Intl.NumberFormat("en-MY", { notation: "compact", maximumFractionDigits: 1 }).format(value)
}

const HIDE_AMOUNTS_KEY = "duoduoqian:hide-amounts"

function readHideAmounts() {
  try {
    return localStorage.getItem(HIDE_AMOUNTS_KEY) === "1"
  } catch {
    return false
  }
}

export default function Dashboard() {
  const now = new Date()
  const [amountsHidden, setAmountsHidden] = useState(readHideAmounts)
  const [selectedMonth, setSelectedMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1))
  const [transactions, setTransactions] = useState<TransactionWithCategory[]>([])
  const [recurring, setRecurring] = useState<RecurringTransaction[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [bills, setBills] = useState<Bill[]>([])
  const [goals, setGoals] = useState<SavingsGoal[]>([])
  const [savingsActivity, setSavingsActivity] = useState<SavingsTransaction[]>([])
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([])
  const [categoryFilterOpen, setCategoryFilterOpen] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const chartMonths = useMemo(
    () => Array.from({ length: 6 }, (_, index) => shiftMonth(selectedMonth, index - 5)),
    [selectedMonth]
  )

  const loadData = useCallback(async () => {
    const results = await Promise.all([
      supabase.from("transactions").select("*, category:categories(id, name, icon, type)").gte("transaction_date", monthRange(chartMonths[0]).start).lt("transaction_date", monthRange(selectedMonth).end).order("transaction_date"),
      supabase.from("recurring_transactions").select("*"),
      supabase.from("categories").select("*").order("name"),
      supabase.from("bills").select("*").gte("due_date", monthRange(selectedMonth).start).lt("due_date", monthRange(selectedMonth).end).order("due_date"),
      supabase.from("savings_goals").select("*").eq("is_active", true).order("created_at"),
      supabase.from("savings_transactions").select("*").order("transaction_date"),
    ])

    const firstError = results.find((result) => result.error)?.error
    if (firstError) {
      console.error("Failed to load dashboard:", firstError)
      setError("Dashboard data could not be loaded. Please try again.")
    }
    setTransactions((results[0].data ?? []) as TransactionWithCategory[])
    setRecurring((results[1].data ?? []) as RecurringTransaction[])
    setCategories((results[2].data ?? []) as Category[])
    setBills((results[3].data ?? []) as Bill[])
    setGoals((results[4].data ?? []) as SavingsGoal[])
    setSavingsActivity((results[5].data ?? []) as SavingsTransaction[])
    setLoading(false)
  }, [chartMonths, selectedMonth])

  useEffect(() => {
    const request = window.setTimeout(() => { void loadData() }, 0)
    return () => window.clearTimeout(request)
  }, [loadData])

  function resolvedRecurringTotal(month: Date, type: "income" | "expense") {
    const key = monthKey(month)
    const end = monthRange(month).end

    return recurring
      .filter((rule) => rule.transaction_type === type)
      .reduce((sum, rule) => {
        const generatedTransaction = transactions.find(
          (item) => item.recurring_transaction_id === rule.id && item.transaction_date.slice(0, 7) === key
        )

        if (generatedTransaction) {
          return sum + Number(generatedTransaction.amount)
        }

        if (rule.is_active && rule.next_run_date !== null && rule.next_run_date < end) {
          return sum + Number(rule.amount)
        }

        return sum
      }, 0)
  }
  function manualTotal(month: Date, type: "income" | "expense") {
    return transactions
      .filter((item) => item.transaction_type === type && item.recurring_transaction_id === null && item.transaction_date.slice(0, 7) === monthKey(month))
      .reduce((sum, item) => sum + Number(item.amount), 0)
  }

  const expectedIncome = resolvedRecurringTotal(selectedMonth, "income") + manualTotal(selectedMonth, "income")
  const expenses = resolvedRecurringTotal(selectedMonth, "expense") + manualTotal(selectedMonth, "expense")
  const remaining = expectedIncome - expenses
  const expenseCategories = categories.filter((category) => category.type === "expense")
  const visibleCategoryIds = selectedCategoryIds.length ? selectedCategoryIds : expenseCategories.map((category) => category.id)

  const spendingData = chartMonths.map((month) => {
    const row: Record<string, string | number> = { month: new Intl.DateTimeFormat("en-MY", { month: "short" }).format(month) }
    expenseCategories.forEach((category) => {
      row[category.id] = transactions.filter((item) => item.transaction_type === "expense" && item.category_id === category.id && item.transaction_date.slice(0, 7) === monthKey(month)).reduce((sum, item) => sum + Number(item.amount), 0)
    })
    return row
  })

  const remainingData = chartMonths.map((month) => ({
    month: new Intl.DateTimeFormat("en-MY", { month: "short" }).format(month),
    remaining: resolvedRecurringTotal(month, "income") + manualTotal(month, "income") - resolvedRecurringTotal(month, "expense") - manualTotal(month, "expense"),
  }))

  const goalBalances = goals.map((goal) => ({
    goal,
    balance: savingsActivity.filter((item) => item.savings_goal_id === goal.id).reduce((sum, item) => sum + (item.type === "contribution" ? Number(item.amount) : -Number(item.amount)), 0),
  }))
  const totalSavings = goalBalances.reduce((sum, item) => sum + item.balance, 0)
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
  const attentionBills = bills.filter((bill) => bill.status === "pending").slice(0, 3)

  function toggleAmountsHidden() {
    setAmountsHidden((hidden) => {
      try {
        localStorage.setItem(HIDE_AMOUNTS_KEY, hidden ? "0" : "1")
      } catch {
        // Storage can be unavailable (private mode); the toggle still works for this visit.
      }
      return !hidden
    })
  }

  function displayMoney(value: number) {
    if (loading) return "—"
    return amountsHidden ? "RM •••••••" : formatMoney(value)
  }

  function toggleCategory(id: string) {
    setSelectedCategoryIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
  }

  function changeMonth(amount: number) {
    setLoading(true)
    setError("")
    setSelectedMonth((month) => shiftMonth(month, amount))
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm text-muted-foreground">Your monthly picture</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{new Intl.DateTimeFormat("en-MY", { month: "long" }).format(selectedMonth)} overview</h1>
      </header>

      <div className="flex items-center justify-center gap-3">
        <Button aria-label="Previous month" variant="outline" size="icon" className="rounded-full" onClick={() => changeMonth(-1)}><ChevronLeft className="size-4" /></Button>
        <div className="min-w-36 rounded-full bg-muted px-5 py-2 text-center text-sm font-medium">{new Intl.DateTimeFormat("en-MY", { month: "long", year: "numeric" }).format(selectedMonth)}</div>
        <Button aria-label="Next month" variant="outline" size="icon" className="rounded-full" onClick={() => changeMonth(1)}><ChevronRight className="size-4" /></Button>
      </div>

      {error && <div className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>}

      <Card className="rounded-3xl border-border shadow-sm"><CardContent className="p-6">
        <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Monthly Remaining</p><p className="mt-3 text-4xl font-semibold tracking-tight">{displayMoney(remaining)}</p><p className="mt-1 text-sm text-muted-foreground">Expected after this month&apos;s expenses</p></div><div className="flex items-center gap-2"><Button type="button" variant="ghost" size="icon" className="rounded-full text-muted-foreground" aria-label={amountsHidden ? "Show amounts" : "Hide amounts"} aria-pressed={amountsHidden} onClick={toggleAmountsHidden}>{amountsHidden ? <EyeOff className="size-5" /> : <Eye className="size-5" />}</Button><div className="flex size-11 items-center justify-center rounded-2xl bg-accent text-accent-foreground"><Wallet className="size-5" /></div></div></div>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-muted p-4"><div className="flex items-center gap-2 text-muted-foreground"><ArrowUpRight className="size-4" /><span className="text-xs">Expected income</span></div><p className="mt-2 text-lg font-semibold">{displayMoney(expectedIncome)}</p></div>
          <div className="rounded-2xl bg-muted p-4"><div className="flex items-center gap-2 text-muted-foreground"><ArrowDownRight className="size-4" /><span className="text-xs">Expected / recorded expenses</span></div><p className="mt-2 text-lg font-semibold">{displayMoney(expenses)}</p></div>
        </div>
      </CardContent></Card>

      <Button className="w-full rounded-2xl py-6" onClick={() => setFormOpen(true)}><Plus className="mr-2 size-4" />Add Transaction</Button>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="rounded-3xl border-border shadow-sm"><CardContent className="p-5">
          <div className="flex items-start justify-between gap-4"><div><h2 className="font-semibold">Spending Trend</h2><p className="mt-1 text-xs text-muted-foreground">Monthly spending by category</p></div><div className="relative">
            <Button aria-label="Filter spending categories" aria-expanded={categoryFilterOpen} aria-haspopup="menu" variant="outline" size="sm" className="rounded-full" onClick={() => setCategoryFilterOpen((open) => !open)}><SlidersHorizontal className="mr-2 size-4" />Categories{selectedCategoryIds.length > 0 && ` (${selectedCategoryIds.length})`}</Button>
            {categoryFilterOpen && <div className="absolute right-0 top-full z-50 mt-2 w-64 rounded-2xl border bg-white p-3 shadow-xl"><button type="button" className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-muted" onClick={() => setSelectedCategoryIds([])}><span>All Categories</span>{selectedCategoryIds.length === 0 && <Check className="size-4 text-primary" />}</button><div className="my-2 border-t" /><div className="max-h-64 overflow-y-auto">{expenseCategories.map((category) => <button type="button" key={category.id} className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-muted" onClick={() => toggleCategory(category.id)}><span>{category.name}</span>{selectedCategoryIds.includes(category.id) && <Check className="size-4 text-primary" />}</button>)}</div></div>}
          </div></div>
          <div className="mt-4 flex min-h-7 flex-wrap items-center gap-2">
            {selectedCategoryIds.length === 0 ? <span className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">All categories</span> : selectedCategoryIds.map((id) => {
              const category = expenseCategories.find((item) => item.id === id)
              if (!category) return null
              return <button type="button" key={id} className="flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-foreground" onClick={() => toggleCategory(id)}>{category.name}<X className="size-3" /></button>
            })}
          </div>
          <div className="mt-5 h-60"><ResponsiveContainer width="100%" height="100%"><BarChart data={spendingData} margin={{ top: 8, right: 4, left: -16 }}><CartesianGrid vertical={false} stroke="#eee9f0" /><XAxis dataKey="month" axisLine={false} tickLine={false} fontSize={12} /><YAxis axisLine={false} tickLine={false} tickFormatter={formatCompactMoney} fontSize={11} /><Tooltip shared={false} formatter={(value) => formatMoney(Number(value))} contentStyle={{ borderRadius: 16, borderColor: "#ded8e3" }} />{expenseCategories.filter((category) => visibleCategoryIds.includes(category.id)).map((category, index) => <Bar key={category.id} dataKey={category.id} name={category.name} stackId="expenses" fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]} radius={[3, 3, 0, 0]} />)}</BarChart></ResponsiveContainer></div>
        </CardContent></Card>

        <Card className="rounded-3xl border-border shadow-sm"><CardContent className="p-5">
          <h2 className="font-semibold">Monthly Remaining</h2><p className="mt-1 text-xs text-muted-foreground">Independent balance for each month</p>
          <div className="mt-5 h-60"><ResponsiveContainer width="100%" height="100%"><LineChart data={remainingData} margin={{ top: 8, right: 12, left: -12 }}><CartesianGrid vertical={false} stroke="#eee9f0" /><XAxis dataKey="month" axisLine={false} tickLine={false} fontSize={12} /><YAxis axisLine={false} tickLine={false} tickFormatter={formatCompactMoney} fontSize={11} /><Tooltip formatter={(value) => formatMoney(Number(value))} contentStyle={{ borderRadius: 16, borderColor: "#ded8e3" }} /><Line type="monotone" dataKey="remaining" name="Remaining" stroke="var(--color-primary)" strokeWidth={3} dot={{ fill: "var(--color-primary)", r: 4 }} /></LineChart></ResponsiveContainer></div>
        </CardContent></Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="rounded-3xl border-border shadow-sm"><CardContent className="p-5">
          <div className="flex items-center justify-between"><div><h2 className="font-semibold">Bills</h2><p className="mt-1 text-xs text-muted-foreground">Requiring attention this month</p></div><CalendarDays className="size-5 text-muted-foreground" /></div>
          <div className="mt-5 space-y-3">{loading ? <p className="py-5 text-center text-sm text-muted-foreground">Loading bills...</p> : attentionBills.length === 0 ? <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">No pending bills this month.</p> : attentionBills.map((bill) => { const overdue = bill.due_date < today; return <div key={bill.id} className="flex items-center justify-between rounded-2xl bg-muted p-4"><div><p className="font-medium">{bill.name}</p><p className={`mt-1 text-xs ${overdue ? "text-destructive" : "text-muted-foreground"}`}>{overdue ? "Overdue" : `Due ${new Intl.DateTimeFormat("en-MY", { day: "numeric", month: "short" }).format(new Date(`${bill.due_date}T00:00:00`))}`}</p></div><span className={`size-2 rounded-full ${overdue ? "bg-destructive" : "bg-warning"}`} /></div> })}</div>
          <Button render={<Link to="/bills" />} variant="ghost" className="mt-3 w-full rounded-2xl">View all bills</Button>
        </CardContent></Card>

        <Card className="rounded-3xl border-border shadow-sm"><CardContent className="p-5">
          <div className="flex items-center justify-between"><div><h2 className="font-semibold">Savings</h2><p className="mt-1 text-xs text-muted-foreground">Across {goals.length} active {goals.length === 1 ? "goal" : "goals"}</p></div><PiggyBank className="size-5 text-muted-foreground" /></div><p className="mt-4 text-2xl font-semibold">{loading ? "—" : formatMoney(totalSavings)}</p>
          <div className="mt-5 space-y-4">{goalBalances.slice(0, 3).map(({ goal, balance }) => { const progress = Number(goal.target_amount) > 0 ? balance / Number(goal.target_amount) * 100 : 0; return <div key={goal.id}><div className="mb-2 flex justify-between text-sm"><span>{goal.name}</span><span className="text-muted-foreground">{Math.round(progress)}%</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(Math.max(progress, 0), 100)}%` }} /></div></div> })}{!loading && goals.length === 0 && <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">No active savings goals yet.</p>}</div>
          <Button render={<Link to="/savings" />} variant="ghost" className="mt-3 w-full rounded-2xl">View all savings</Button>
        </CardContent></Card>
      </div>

      <TransactionFormDialog open={formOpen} onOpenChange={setFormOpen} categories={categories} onSaved={loadData} />
    </div>
  )
}
