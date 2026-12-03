import { PinFrame } from "@/components/PinFrame"
import { cn } from "@/lib/utils"

function Shot({ label, price, changed }: { label: string; price: string; changed?: boolean }) {
  return (
    <div className="min-w-0 flex-1">
      <p className="mb-1.5 text-xs text-muted-foreground">{label}</p>
      <div
        className={cn(
          "rounded-md border bg-background px-3 py-2.5 text-lg font-bold",
          changed && "border-changed/60 text-changed"
        )}
      >
        {price}
      </div>
    </div>
  )
}

/** Illustration of the product: one pinned element, and the alert it produces. */
export function WatchPreview({ className }: { className?: string }) {
  return (
    <div
      role="img"
      aria-label="Example: the price on a product page is pinned, and JustPing shows it before and after it dropped"
      className={cn("w-full max-w-md", className)}
    >
      <div className="rounded-xl border bg-card">
        <div className="flex items-center gap-2 border-b px-4 py-2.5">
          <span className="h-2 w-2 rounded-full bg-success" />
          <span className="truncate font-mono text-xs text-muted-foreground">shop.example/headphones</span>
        </div>
        <div className="flex gap-5 p-6">
          <div className="h-32 w-28 shrink-0 rounded-lg bg-secondary" />
          <div className="min-w-0 flex-1">
            <div className="h-3 w-4/5 rounded bg-secondary" />
            <div className="mt-2 h-3 w-1/2 rounded bg-secondary" />
            <PinFrame label="span.price" className="ml-2 mt-12 w-fit">
              <span className="block px-1 text-3xl font-extrabold tracking-tight">₹9,999</span>
            </PinFrame>
          </div>
        </div>
      </div>

      <div className="relative -mt-3 ml-auto w-[88%] rounded-xl border bg-popover p-4 shadow-2xl shadow-black/15 dark:shadow-black/60">
        <div className="mb-3 flex items-center justify-between gap-3">
          <span className="text-sm font-semibold">Headphones price changed</span>
          <span className="h-2 w-2 shrink-0 rounded-full bg-changed" />
        </div>
        <div className="flex gap-3">
          <Shot label="Before" price="₹12,499" />
          <Shot label="After" price="₹9,999" changed />
        </div>
      </div>
    </div>
  )
}
