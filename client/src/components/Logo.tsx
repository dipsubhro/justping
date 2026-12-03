import { Bell } from "lucide-react"
import { cn } from "@/lib/utils"

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-lg font-bold tracking-tight", className)}>
      <Bell className="h-5 w-5 fill-primary text-primary" aria-hidden="true" />
      JustPing
    </span>
  )
}
