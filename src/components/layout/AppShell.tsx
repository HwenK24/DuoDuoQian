import { Outlet } from "react-router-dom"
import BottomNav from "./BottomNav"
import DesktopSidebar from "./DesktopSidebar"

export default function AppShell() {
  return (
    <div className="min-h-screen bg-muted/20 md:flex">
      <DesktopSidebar />

      <main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-6xl px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-[calc(1.25rem+env(safe-area-inset-top))] md:px-8 md:pb-8 md:pt-8">
          <Outlet />
        </div>
      </main>

      <BottomNav />
    </div>
  )
}
