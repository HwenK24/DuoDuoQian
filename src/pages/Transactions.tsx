import { useEffect, useMemo, useState } from "react"
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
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

type TypeFilter = "all" | "expense" | "income"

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

  const filteredTransactions = useMemo(() => {
    const query = search.trim().toLowerCase()

    return transactions.filter((transaction) => {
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
    transactions,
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
    return transactions
      .filter(
        (transaction) =>
          transaction.transaction_type === "income"
      )
      .reduce(
        (sum, transaction) =>
          sum + Number(transaction.amount),
        0
      )
  }, [transactions])

  const expenses = useMemo(() => {
    return transactions
      .filter(
        (transaction) =>
          transaction.transaction_type === "expense"
      )
      .reduce(
        (sum, transaction) =>
          sum + Number(transaction.amount),
        0
      )
  }, [transactions])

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

  const categoryFilterActive =
    selectedCategoryIds.length > 0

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
