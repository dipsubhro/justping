import { cn } from "@/lib/utils"

/** The name, with a drawn "j" whose red dot is the ping. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-block whitespace-nowrap text-xl font-extrabold tracking-tight", className)}>
      <span className="sr-only">JustPing</span>
      <span aria-hidden="true" className="inline-flex items-baseline gap-[0.06em]">
        <svg viewBox="10 1 14 30.25" className="h-[0.95em] w-auto shrink-0">
          <path d="M19.5 13v10a5 5 0 0 1-5 5H10" fill="none" stroke="currentColor" strokeWidth="6.5" />
          <circle cx="19.5" cy="5.5" r="4.5" fill="#ff3b30" />
        </svg>
        ustPing
      </span>
    </span>
  )
}
