export type TransactionType = "income" | "expense"

export type SavingsTransactionType = "contribution" | "spending"

export type BillStatus = "pending" | "paid"

export interface Category {
  id: string
  user_id: string
  name: string
  type: TransactionType
  icon: string | null
  is_default: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface RecurringTransaction {
  id: string
  user_id: string
  transaction_type: TransactionType
  category_id: string
  amount: number
  description: string | null
  frequency: "monthly"
  day_of_month: number
  next_run_date: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Transaction {
  id: string
  user_id: string
  transaction_date: string
  transaction_type: TransactionType
  category_id: string
  amount: number
  description: string | null
  recurring_transaction_id: string | null
  recurring_occurrence_date: string | null
  created_at: string
  updated_at: string
}

export interface BillTemplate {
  id: string
  user_id: string
  name: string
  due_day: number
  reminder_days: number
  next_run_date: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Bill {
  id: string
  user_id: string
  bill_template_id: string | null
  name: string
  due_date: string
  reminder_days: number
  status: BillStatus
  paid_at: string | null
  recurring_occurrence_date: string | null
  created_at: string
  updated_at: string
}

export interface SavingsGoal {
  id: string
  user_id: string
  name: string
  target_amount: number
  planned_budget: number | null
  target_date: string | null
  scheduled_amount: number | null
  scheduled_day_of_month: number | null
  frequency: "monthly" | null
  next_run_date: string | null
  automated_active: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface SavingsTransaction {
  id: string
  user_id: string
  savings_goal_id: string
  transaction_date: string
  type: SavingsTransactionType
  amount: number
  description: string | null
  recurring_occurrence_date: string | null
  created_at: string
  updated_at: string
}

export interface NotificationSettings {
  id: string
  user_id: string
  daily_reminder_enabled: boolean
  daily_reminder_time: string | null
  bill_reminder_enabled: boolean
  overdue_bill_alert_enabled: boolean
  timezone: string
  created_at: string
  updated_at: string
}

export interface TransactionWithCategory extends Transaction {
  category: Pick<Category, "id" | "name" | "icon" | "type">
}

export interface PushSubscriptionRecord {
  id: string
  user_id: string
  endpoint: string
  p256dh: string
  auth: string
  created_at: string
  updated_at: string
}
