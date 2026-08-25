import {
  MoreHorizontal,
  Pencil,
  RefreshCw,
  Trash2,
} from "lucide-react"

import type { TransactionWithCategory } from "@/types/database"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface TransactionRowProps {
  transaction: TransactionWithCategory
  onEdit: (transaction: TransactionWithCategory) => void
  onDelete: (transaction: TransactionWithCategory) => void
}

export default function TransactionRow({
  transaction,
  onEdit,
  onDelete,
}: TransactionRowProps) {
  const isIncome = transaction.transaction_type === "income"

  return (
    <div className="flex items-center gap-3 rounded-2xl px-3 py-3 transition hover:bg-muted/50">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-accent text-sm font-semibold text-accent-foreground">
        {transaction.category?.name?.charAt(0).toUpperCase() ?? "?"}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
            <p className="truncate text-sm font-medium">
            {transaction.description ||
                transaction.category?.name ||
                "Transaction"}
            </p>

            {transaction.recurring_transaction_id && (
            <RefreshCw className="size-3 text-muted-foreground" />
            )}
        </div>

        {transaction.description && (
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {transaction.category?.name ?? "Uncategorized"}
            </p>
        )}
       </div>

      <div className="shrink-0 text-right">
        <p
          className={
            isIncome
              ? "text-sm font-semibold text-income"
              : "text-sm font-semibold text-foreground"
          }
        >
          {isIncome ? "+" : "-"}RM
          {Number(transaction.amount).toFixed(2)}
        </p>
      </div>

      <DropdownMenu>
        <DropdownMenuTrigger
            render={
                <Button
                aria-label={`Actions for ${transaction.description || transaction.category?.name || "transaction"}`}
                variant="ghost"
                size="icon"
                className="size-9 shrink-0 rounded-full"
                />
            }
            >
            <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => onEdit(transaction)}>
            <Pencil className="mr-2 size-4" />
            Edit
          </DropdownMenuItem>

          <DropdownMenuItem
            onClick={() => onDelete(transaction)}
            className="text-destructive focus:text-destructive"
          >
            <Trash2 className="mr-2 size-4" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
