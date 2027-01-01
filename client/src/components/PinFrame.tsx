import { cn } from "@/lib/utils"

type PinFrameProps = {
  /** Selector-style tag shown on the outline, e.g. "form#sign-in". */
  label?: string
  className?: string
  children: React.ReactNode
}

const corners = [
  "-left-[14px] -top-[14px]",
  "-right-[14px] -top-[14px]",
  "-bottom-[14px] -left-[14px]",
  "-bottom-[14px] -right-[14px]",
]

/** Wraps content in the selection outline used by the element picker. */
export function PinFrame({ label, className, children }: PinFrameProps) {
  return (
    <div className={cn("pin-frame", className)}>
      {children}
      {corners.map((corner) => (
        <span key={corner} aria-hidden="true" className={cn("pin-frame-handle", corner)} />
      ))}
      {label && (
        <span
          aria-hidden="true"
          className="absolute -top-[36px] left-2 whitespace-nowrap border bg-primary px-1.5 py-0.5 font-mono text-[11px] font-medium leading-4 text-primary-foreground"
        >
          {label}
        </span>
      )}
    </div>
  )
}
