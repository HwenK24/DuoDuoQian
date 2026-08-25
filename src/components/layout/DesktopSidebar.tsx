import { NavLink } from "react-router-dom"
import {
  Home,
  ReceiptText,
  CalendarDays,
  PiggyBank,
  Settings,
  WalletCards,
} from "lucide-react"

const mainItems = [
  { to: "/", label: "Dashboard", icon: Home },
  { to: "/transactions", label: "Transactions", icon: ReceiptText },
  { to: "/bills", label: "Bills", icon: CalendarDays },
  { to: "/savings", label: "Savings", icon: PiggyBank },
]

export default function DesktopSidebar() {
  return (
    <aside className="hidden w-64 shrink-0 border-r bg-background md:flex md:min-h-screen md:flex-col">
      <div className="flex items-center gap-3 px-6 py-6">
        <div className="flex size-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <WalletCards className="size-5" />
        </div>

        <div>
          <p className="font-semibold">DuoDuoQian</p>
          <p className="text-xs text-muted-foreground">
            Personal finance
          </p>
        </div>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 space-y-1 px-3">
        {mainItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-2xl px-4 py-3 text-sm transition ${
                isActive
                  ? "bg-primary/10 font-medium text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`
            }
          >
            <Icon className="size-5" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t p-3">
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-2xl px-4 py-3 text-sm ${
              isActive
                ? "bg-primary/10 font-medium text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            }`
          }
        >
          <Settings className="size-5" />
          Settings
        </NavLink>
      </div>
    </aside>
  )
}
