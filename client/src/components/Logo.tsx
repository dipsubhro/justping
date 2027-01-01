import { Bell } from "lucide-react"
import { cn } from "@/lib/utils"

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-lg font-extrabold tracking-tight", className)}>
      <span className="flex h-7 w-7 items-center justify-center border bg-primary text-primary-foreground" aria-hidden="true">
        <Bell className="h-4 w-4 fill-current" />
      </span>
      JustPing
    </span>
  )
}
