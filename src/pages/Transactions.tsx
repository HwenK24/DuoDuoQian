import { useEffect, useMemo, useState } from "react"
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  CalendarRange,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  SlidersHorizontal,
} from "lucide-react"

import { supabase } from "@/lib/supabase"

import type {
  Category,
  TransactionWithCategory,
} from "@/types/database"

import TransactionFormDialog from "@/components/transactions/TransactionFormDialog"
import TransactionRow from "@/components/transactions/TransactionRow"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type TypeFilter = "all" | "expense" | "income"
type DateFilterMode = "month" | "range"

const MONTH_NAMES = Array.from({ length: 12 }, (_, monthIndex) =>
  new Intl.DateTimeFormat("en-MY", { month: "short" }).format(
    new Date(2020, monthIndex, 1)
  )
)

function localDateString(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-")
}

function currentMonthRange() {
  const today = new Date()

  return {
    start: localDateString(
      new Date(today.getFullYear(), today.getMonth(), 1)
    ),
    end: localDateString(
      new Date(today.getFullYear(), today.getMonth() + 1, 0)
    ),
  }
}

function selectedMonthRange(month: string) {
  const [yearValue, monthValue] = month.split("-")
  const year = Number(yearValue)
  const monthNumber = Number(monthValue)

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(monthNumber) ||
    monthNumber < 1 ||
    monthNumber > 12
  ) {
    return { start: "", end: "" }
  }

  return {
    start: `${yearValue}-${monthValue}-01`,
    end: localDateString(new Date(year, monthNumber, 0)),
  }
}

function formatSelectedMonth(month: string) {
  const range = selectedMonthRange(month)

  if (!range.start) {
    return "Choose month"
  }

  return new Intl.DateTimeFormat("en-MY", {
    month: "long",
    year: "numeric",
  }).format(new Date(`${range.start}T00:00:00`))
}

function formatDateRange(start: string, end: string) {
  if (!start || !end || start > end) {
    return "Choose dates"
  }

  const startDate = new Date(`${start}T00:00:00`)
  const endDate = new Date(`${end}T00:00:00`)
  const sameMonth = start.slice(0, 7) === end.slice(0, 7)

  if (sameMonth) {
    const monthAndYear = new Intl.DateTimeFormat("en-MY", {
      month: "short",
      year: "numeric",
    }).format(startDate)

    return `${startDate.getDate()}–${endDate.getDate()} ${monthAndYear}`
  }

  const formatter = new Intl.DateTimeFormat("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })

  return `${formatter.format(startDate)} – ${formatter.format(endDate)}`
}

function formatDateHeading(date: string) {
  const parsed = new Date(`${date}T00:00:00`)

  const today = new Date()
  const todayString = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-")

  if (date === todayString) {
    return "Today"
  }

  return new Intl.DateTimeFormat("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parsed)
}

export default function Transactions() {
  const [transactions, setTransactions] = useState<
    TransactionWithCategory[]
  >([])

  const [categories, setCategories] = useState<Category[]>([])

  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState("")

  const [dateFilterMode, setDateFilterMode] =
    useState<DateFilterMode>("month")

  const [selectedMonth, setSelectedMonth] = useState(
    () => currentMonthRange().start.slice(0, 7)
  )

  const [startDate, setStartDate] = useState(
    () => currentMonthRange().start
  )

  const [endDate, setEndDate] = useState(
    () => currentMonthRange().end
  )

  const [monthPickerOpen, setMonthPickerOpen] = useState(false)

  const [monthPickerYear, setMonthPickerYear] = useState(
    () => Number(currentMonthRange().start.slice(0, 4))
  )

  const [rangeDialogOpen, setRangeDialogOpen] = useState(false)

  const [draftStartDate, setDraftStartDate] = useState(
    () => currentMonthRange().start
  )

  const [draftEndDate, setDraftEndDate] = useState(
    () => currentMonthRange().end
  )

  const [typeFilter, setTypeFilter] =
    useState<TypeFilter>("all")

  const [selectedCategoryIds, setSelectedCategoryIds] =
    useState<string[]>([])

  const [categoryFilterOpen, setCategoryFilterOpen] =
    useState(false)

  const [formOpen, setFormOpen] = useState(false)

  const [editingTransaction, setEditingTransaction] =
    useState<TransactionWithCategory | null>(null)

  const [deletingTransaction, setDeletingTransaction] =
    useState<TransactionWithCategory | null>(null)

  const [deleting, setDeleting] = useState(false)

  async function loadData() {
    setLoading(true)

    const [
      { data: transactionData, error: transactionError },
      { data: categoryData, error: categoryError },
    ] = await Promise.all([
      supabase
        .from("transactions")
        .select(`
          *,
          category:categories (
            id,
            name,
            icon,
            type
          )
        `)
        .order("transaction_date", {
          ascending: false,
        })
        .order("created_at", {
          ascending: false,
        }),

      supabase
        .from("categories")
        .select("*")
        .order("name"),
    ])

    if (transactionError) {
      console.error(
        "Failed to load transactions:",
        transactionError
      )
    }

    if (categoryError) {
      console.error(
        "Failed to load categories:",
        categoryError
      )
    }

    setTransactions(
      (transactionData ?? []) as TransactionWithCategory[]
    )

    setCategories((categoryData ?? []) as Category[])

    setLoading(false)
  }

  useEffect(() => {
    const request = window.setTimeout(() => {
      void loadData()
    }, 0)

    return () => window.clearTimeout(request)
  }, [])

  const visibleCategories = useMemo(() => {
    if (typeFilter === "all") {
      return categories.filter(
        (category) => category.is_active
      )
    }

    return categories.filter(
      (category) =>
        category.is_active &&
        category.type === typeFilter
    )
  }, [categories, typeFilter])

  const dateRangeValid = Boolean(
    startDate && endDate && startDate <= endDate
  )

  const dateRangeTransactions = useMemo(() => {
    if (!dateRangeValid) {
      return []
    }

    return transactions.filter(
      (transaction) =>
        transaction.transaction_date >= startDate &&
        transaction.transaction_date <= endDate
    )
  }, [dateRangeValid, endDate, startDate, transactions])

  const filteredTransactions = useMemo(() => {
    const query = search.trim().toLowerCase()

    return dateRangeTransactions.filter((transaction) => {
      if (
        typeFilter !== "all" &&
        transaction.transaction_type !== typeFilter
      ) {
        return false
      }

      if (
        selectedCategoryIds.length > 0 &&
        !selectedCategoryIds.includes(
          transaction.category_id
        )
      ) {
        return false
      }

      if (!query) {
        return true
      }

      return (
        transaction.description
          ?.toLowerCase()
          .includes(query) ||
        transaction.category?.name
          .toLowerCase()
          .includes(query) ||
        String(transaction.amount).includes(query)
      )
    })
  }, [
    dateRangeTransactions,
    search,
    typeFilter,
    selectedCategoryIds,
  ])

  const groupedTransactions = useMemo(() => {
    return filteredTransactions.reduce<
      Record<string, TransactionWithCategory[]>
    >((groups, transaction) => {
      const date = transaction.transaction_date

      if (!groups[date]) {
        groups[date] = []
      }

      groups[date].push(transaction)

      return groups
    }, {})
  }, [filteredTransactions])

  const income = useMemo(() => {
    return dateRangeTransactions
      .filter(
        (transaction) =>
          transaction.transaction_type === "income"
      )
      .reduce(
        (sum, transaction) =>
          sum + Number(transaction.amount),
        0
      )
  }, [dateRangeTransactions])

  const expenses = useMemo(() => {
    return dateRangeTransactions
      .filter(
        (transaction) =>
          transaction.transaction_type === "expense"
      )
      .reduce(
        (sum, transaction) =>
          sum + Number(transaction.amount),
        0
      )
  }, [dateRangeTransactions])

  function handleAdd() {
    setEditingTransaction(null)
    setFormOpen(true)
  }

  function handleEdit(
    transaction: TransactionWithCategory
  ) {
    setEditingTransaction(transaction)
    setFormOpen(true)
  }

  async function handleDelete() {
    if (!deletingTransaction) {
      return
    }

    setDeleting(true)

    const { error } = await supabase
      .from("transactions")
      .delete()
      .eq("id", deletingTransaction.id)

    if (error) {
      console.error(
        "Failed to delete transaction:",
        error
      )

      setDeleting(false)
      return
    }

    setDeleting(false)
    setDeletingTransaction(null)

    await loadData()
  }

  function toggleCategory(categoryId: string) {
    setSelectedCategoryIds((current) => {
      if (current.includes(categoryId)) {
        return current.filter(
          (id) => id !== categoryId
        )
      }

      return [...current, categoryId]
    })
  }

  function changeTypeFilter(next: TypeFilter) {
    setTypeFilter(next)
    setSelectedCategoryIds([])
    setCategoryFilterOpen(false)
  }

  function resetToCurrentMonth() {
    const range = currentMonthRange()
    setDateFilterMode("month")
    setSelectedMonth(range.start.slice(0, 7))
    setStartDate(range.start)
    setEndDate(range.end)
  }

  function changeSelectedMonth(month: string) {
    const range = selectedMonthRange(month)
    setDateFilterMode("month")
    setSelectedMonth(month)
    setStartDate(range.start)
    setEndDate(range.end)
    setMonthPickerOpen(false)
  }

  function openMonthPicker() {
    setMonthPickerYear(Number(selectedMonth.slice(0, 4)))
    setMonthPickerOpen(true)
  }

  function openDateRangeDialog() {
    setDraftStartDate(startDate)
    setDraftEndDate(endDate)
    setRangeDialogOpen(true)
  }

  function applyDateRange() {
    if (
      !draftStartDate ||
      !draftEndDate ||
      draftStartDate > draftEndDate
    ) {
      return
    }

    setDateFilterMode("range")
    setStartDate(draftStartDate)
    setEndDate(draftEndDate)
    setRangeDialogOpen(false)
  }

  const categoryFilterActive =
    selectedCategoryIds.length > 0

  const currentRange = currentMonthRange()
  const showingCurrentMonth =
    startDate === currentRange.start && endDate === currentRange.end
  const draftDateRangeValid = Boolean(
    draftStartDate &&
      draftEndDate &&
      draftStartDate <= draftEndDate
  )
  const periodLabel =
    dateFilterMode === "month"
      ? formatSelectedMonth(selectedMonth)
      : formatDateRange(startDate, endDate)

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            Money in and out
          </p>

          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            Transactions
          </h1>
        </div>

        <Button
          className="rounded-2xl"
          onClick={handleAdd}
        >
          <Plus className="mr-2 size-4" />
          Add
        </Button>
      </header>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-3xl border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <ArrowUpRight className="size-4" />

            <span className="text-xs">
              Income
            </span>
          </div>

          <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
            RM{income.toFixed(2)}
          </p>
        </div>

        <div className="rounded-3xl border bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <ArrowDownRight className="size-4" />

            <span className="text-xs">
              Expenses
            </span>
          </div>

          <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
            RM{expenses.toFixed(2)}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

          <Input
            aria-label="Search transactions"
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Search transactions..."
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ["all", "All"],
              ["expense", "Expenses"],
              ["income", "Income"],
            ] as const
          ).map(([value, label]) => (
            <Button
              key={value}
              variant={
                typeFilter === value
                  ? "default"
                  : "outline"
              }
              size="sm"
              className="rounded-full"
              aria-pressed={typeFilter === value}
              onClick={() =>
                changeTypeFilter(value)
              }
            >
              {label}
            </Button>
          ))}

          <div className="relative">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full"
              aria-expanded={categoryFilterOpen}
              aria-haspopup="menu"
              onClick={() =>
                setCategoryFilterOpen(
                  (current) => !current
                )
              }
            >
              <SlidersHorizontal className="mr-2 size-3.5" />

              Categories

              {categoryFilterActive &&
                ` (${selectedCategoryIds.length})`}
            </Button>

            {categoryFilterOpen && (
              <div className="absolute left-0 top-full z-50 mt-2 w-64 rounded-2xl border border-border bg-white p-3 text-foreground shadow-xl">
                <button
                  type="button"
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition hover:bg-muted"
                  onClick={() =>
                    setSelectedCategoryIds([])
                  }
                >
                  <span>All Categories</span>

                  {selectedCategoryIds.length ===
                    0 && (
                    <Check className="size-4 text-primary" />
                  )}
                </button>

                <div className="my-2 border-t border-border" />

                <div className="max-h-72 space-y-1 overflow-y-auto">
                  {visibleCategories.map(
                    (category) => {
                      const selected =
                        selectedCategoryIds.includes(
                          category.id
                        )

                      return (
                        <button
                          key={category.id}
                          type="button"
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition hover:bg-muted"
                          onClick={() =>
                            toggleCategory(
                              category.id
                            )
                          }
                        >
                          <span>
                            {category.name}
                          </span>

                          {selected && (
                            <Check className="size-4 text-primary" />
                          )}
                        </button>
                      )
                    }
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="ml-auto flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full"
              aria-label={`Selected period: ${periodLabel}. Choose month.`}
              onClick={openMonthPicker}
            >
              <CalendarDays className="mr-1 size-3.5" />
              {periodLabel}
              <ChevronDown className="ml-1 size-3.5" />
            </Button>

            <Button
              type="button"
              variant={dateFilterMode === "range" ? "secondary" : "ghost"}
              size="icon-sm"
              className="rounded-full"
              aria-label="Choose a custom date range"
              title="Custom date range"
              onClick={openDateRangeDialog}
            >
              <CalendarRange className="size-4" />
            </Button>
          </div>
        </div>
      </div>

      <section>
        {loading ? (
          <div className="rounded-3xl border bg-card p-8 text-center text-sm text-muted-foreground">
            Loading transactions...
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="rounded-3xl border bg-card p-10 text-center shadow-sm">
            <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
              <Check className="size-5" />
            </div>

            <p className="mt-4 font-medium">
              No transactions found
            </p>

            <p className="mt-1 text-sm text-muted-foreground">
              Add a transaction or adjust your
              filters.
            </p>

            <Button
              className="mt-5 rounded-2xl"
              onClick={handleAdd}
            >
              <Plus className="mr-2 size-4" />
              Add Transaction
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(
              groupedTransactions
            ).map(
              ([date, dateTransactions]) => (
                <div key={date}>
                  <p className="mb-2 px-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    {formatDateHeading(date)}
                  </p>

                  <div className="rounded-3xl border bg-card p-1 shadow-sm">
                    {dateTransactions.map(
                      (transaction) => (
                        <TransactionRow
                          key={transaction.id}
                          transaction={
                            transaction
                          }
                          onEdit={handleEdit}
                          onDelete={
                            setDeletingTransaction
                          }
                        />
                      )
                    )}
                  </div>
                </div>
              )
            )}
          </div>
        )}
      </section>

      <Dialog
        open={monthPickerOpen}
        onOpenChange={setMonthPickerOpen}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Choose month</DialogTitle>
          </DialogHeader>

          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="rounded-full"
              aria-label="Previous year"
              onClick={() =>
                setMonthPickerYear((year) => year - 1)
              }
            >
              <ChevronLeft className="size-4" />
            </Button>

            <p className="font-semibold">{monthPickerYear}</p>

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="rounded-full"
              aria-label="Next year"
              onClick={() =>
                setMonthPickerYear((year) => year + 1)
              }
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {MONTH_NAMES.map((monthName, monthIndex) => {
              const monthValue = `${monthPickerYear}-${String(
                monthIndex + 1
              ).padStart(2, "0")}`
              const selected =
                dateFilterMode === "month" &&
                selectedMonth === monthValue

              return (
                <Button
                  key={monthName}
                  type="button"
                  variant={selected ? "default" : "outline"}
                  className="rounded-xl"
                  aria-pressed={selected}
                  onClick={() => changeSelectedMonth(monthValue)}
                >
                  {monthName}
                </Button>
              )
            })}
          </div>

          <DialogFooter className="sm:justify-between">
            <Button
              type="button"
              variant="outline"
              disabled={
                showingCurrentMonth && dateFilterMode === "month"
              }
              onClick={() => {
                resetToCurrentMonth()
                setMonthPickerOpen(false)
              }}
            >
              Current month
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={rangeDialogOpen}
        onOpenChange={setRangeDialogOpen}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Custom date range</DialogTitle>
            <p className="text-sm text-muted-foreground">
              Show transactions between two dates, inclusive.
            </p>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="transactions-start-date">
                Start date
              </Label>
              <Input
                id="transactions-start-date"
                type="date"
                value={draftStartDate}
                onChange={(event) =>
                  setDraftStartDate(event.target.value)
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="transactions-end-date">
                End date
              </Label>
              <Input
                id="transactions-end-date"
                type="date"
                value={draftEndDate}
                onChange={(event) =>
                  setDraftEndDate(event.target.value)
                }
              />
            </div>
          </div>

          {!draftDateRangeValid && (
            <p className="text-xs text-destructive" role="alert">
              Choose a start date on or before the end date.
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRangeDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!draftDateRangeValid}
              onClick={applyDateRange}
            >
              Apply range
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <TransactionFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        categories={categories}
        transaction={editingTransaction}
        onSaved={loadData}
      />

      <Dialog
        open={Boolean(
          deletingTransaction
        )}
        onOpenChange={(open) => {
          if (!open) {
            setDeletingTransaction(null)
          }
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              Delete transaction?
            </DialogTitle>
          </DialogHeader>

          <p className="text-sm text-muted-foreground">
            This will permanently delete this
            transaction.
          </p>

          {deletingTransaction?.recurring_transaction_id && (
            <div className="rounded-2xl bg-muted px-4 py-3 text-xs text-muted-foreground">
              The recurring rule will remain
              active. Only this occurrence will
              be deleted.
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() =>
                setDeletingTransaction(null)
              }
            >
              Cancel
            </Button>

            <Button
              variant="destructive"
              disabled={deleting}
              onClick={handleDelete}
            >
              {deleting
                ? "Deleting..."
                : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
