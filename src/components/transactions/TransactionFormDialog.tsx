import { useEffect, useMemo, useState } from "react"

import { supabase } from "@/lib/supabase"
import type {
  Category,
  TransactionType,
  TransactionWithCategory,
} from "@/types/database"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface TransactionFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  categories: Category[]
  transaction?: TransactionWithCategory | null
  onSaved: () => void
}

function getTodayLocal() {
  const today = new Date()

  return [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-")
}

export default function TransactionFormDialog({
  open,
  onOpenChange,
  categories,
  transaction,
  onSaved,
}: TransactionFormDialogProps) {
  const isEditing = Boolean(transaction)

  const [type, setType] = useState<TransactionType>("expense")
  const [categoryId, setCategoryId] = useState("")
  const [amount, setAmount] = useState("")
  const [date, setDate] = useState(getTodayLocal())
  const [description, setDescription] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const filteredCategories = useMemo(
    () =>
      categories.filter(
        (category) =>
          category.type === type &&
          (category.is_active || category.id === transaction?.category_id)
      ),
    [categories, type, transaction]
  )

  const categoryItems = useMemo(
    () =>
      filteredCategories.map((category) => ({
        label: category.name,
        value: category.id,
      })),
    [filteredCategories]
  )

  useEffect(() => {
    if (!open) return

    const request = window.setTimeout(() => {
      if (transaction) {
        setType(transaction.transaction_type)
        setCategoryId(transaction.category_id)
        setAmount(String(transaction.amount))
        setDate(transaction.transaction_date)
        setDescription(transaction.description ?? "")
      } else {
        setType("expense")
        setCategoryId("")
        setAmount("")
        setDate(getTodayLocal())
        setDescription("")
      }

      setError("")
    }, 0)

    return () => window.clearTimeout(request)
  }, [open, transaction])

  function handleTypeChange(nextType: TransactionType) {
    setType(nextType)

    if (!transaction || nextType !== transaction.transaction_type) {
      setCategoryId("")
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()

    const numericAmount = Number(amount)

    if (!categoryId) {
      setError("Please choose a category.")
      return
    }

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Please enter a valid amount.")
      return
    }

    if (!date) {
      setError("Please choose a date.")
      return
    }

    setSaving(true)
    setError("")

    try {
      if (transaction) {
        const { error: updateError } = await supabase
          .from("transactions")
          .update({
            transaction_date: date,
            transaction_type: type,
            category_id: categoryId,
            amount: numericAmount,
            description: description.trim() || null,
          })
          .eq("id", transaction.id)

        if (updateError) throw updateError
      } else {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser()

        if (userError || !user) {
          throw new Error("Unable to identify the signed-in user.")
        }

        const { error: insertError } = await supabase
          .from("transactions")
          .insert({
            user_id: user.id,
            transaction_date: date,
            transaction_type: type,
            category_id: categoryId,
            amount: numericAmount,
            description: description.trim() || null,
          })

        if (insertError) throw insertError
      }

      onOpenChange(false)
      onSaved()
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Unable to save transaction."
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">
            {isEditing ? "Edit Transaction" : "Add Transaction"}
          </DialogTitle>
          <DialogDescription>
            Record money received or spent.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
          <Label>Transaction type</Label>
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1">
            <Button
              type="button"
              variant={type === "expense" ? "default" : "ghost"}
              className="rounded-xl"
              onClick={() => handleTypeChange("expense")}
            >
              Expense
            </Button>

            <Button
              type="button"
              variant={type === "income" ? "default" : "ghost"}
              className="rounded-xl"
              onClick={() => handleTypeChange("income")}
            >
              Income
            </Button>
          </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="amount">Amount</Label>

            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                RM
              </span>

              <Input
                id="amount"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className="pl-11"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="transaction-category">Category</Label>

            <Select
              items={categoryItems}
              value={categoryId}
              onValueChange={(value) => setCategoryId(value ?? "")}
            >
              <SelectTrigger id="transaction-category" className="w-full">
                <SelectValue placeholder="Choose category" />
              </SelectTrigger>

              <SelectContent>
                {categoryItems.map((item) => (
                  <SelectItem
                    key={item.value}
                    value={item.value}
                  >
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="date">Date</Label>

            <Input
              id="date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description <span className="font-normal text-muted-foreground">(optional)</span></Label>

            <Input
              id="description"
              placeholder="Description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>

          {transaction?.recurring_transaction_id && (
            <div className="rounded-2xl bg-muted px-4 py-3 text-xs text-muted-foreground">
              This transaction was created automatically. Editing it only
              changes this occurrence, not the recurring rule.
            </div>
          )}

          {error && (
            <p className="text-sm text-destructive">{error}</p>
          )}

          <Button
            type="submit"
            className="w-full rounded-2xl"
            disabled={saving}
          >
            {saving
              ? "Saving..."
              : isEditing
                ? "Save Changes"
                : "Add Transaction"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
