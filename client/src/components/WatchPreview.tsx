import { Bell, Headphones, MousePointer2 } from "lucide-react"
import { PinFrame } from "@/components/PinFrame"
import { cn } from "@/lib/utils"

/**
 * Illustration of the product: a price is picked, it drops, the alert arrives.
 * Plays once (see .watch-* in index.css) and rests on the final state.
 */
export function WatchPreview({ className }: { className?: string }) {
  return (
    <div
      role="img"
      aria-label="Example: the price on a product page is picked, it drops, and JustPing shows it before and after"
      className={cn("w-full max-w-md", className)}
    >
      <div className="border bg-card text-card-foreground shadow-xl">
        <div className="flex items-center gap-2 border-b bg-muted px-4 py-2.5 text-foreground">
          <span className="h-3 w-3 rounded-full border border-current bg-changed" />
          <span className="h-3 w-3 rounded-full border border-current bg-primary" />
          <span className="ml-1 truncate font-mono text-xs font-medium">shop.example/headphones</span>
        </div>
        <div className="flex gap-6 p-6 pb-10">
          <div className="flex h-36 w-28 shrink-0 items-center justify-center border bg-sky text-sky-foreground sm:w-32">
            <Headphones className="h-16 w-16" strokeWidth={1.75} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold leading-snug">Studio headphones</p>
            <p className="text-xs text-muted-foreground">Free delivery</p>
            <PinFrame label="watching" className="ml-2 mt-12 w-fit">
              <span className="grid px-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
                <span className="watch-old col-start-1 row-start-1">₹12,499</span>
                <span className="watch-new col-start-1 row-start-1">₹9,999</span>
              </span>
              <MousePointer2 className="absolute -bottom-7 -right-5 h-7 w-7 fill-card" />
            </PinFrame>
          </div>
        </div>
      </div>

      <div className="watch-alert relative -mt-4 ml-auto w-[90%] border bg-popover p-4 text-popover-foreground shadow-lg">
        <p className="mb-3 flex items-center gap-2 text-sm font-bold">
          <span className="flex h-7 w-7 items-center justify-center border bg-changed text-changed-foreground">
            <Bell className="h-4 w-4 fill-current" />
          </span>
          The price changed
        </p>
        <BeforeAfter before="₹12,499" after="₹9,999" className="text-lg" />
      </div>
    </div>
  )
}

/** What a part of a page said, and what it says now. */
export function BeforeAfter({ before, after, className }: { before: string; after: string; className?: string }) {
  return (
    <div className={cn("grid grid-cols-2 font-bold", className)}>
      <div className="border border-r-0 bg-card px-3 py-2">
        <p className="text-xs font-medium text-muted-foreground">Before</p>
        <p className="text-muted-foreground line-through decoration-2">{before}</p>
      </div>
      <div className="border bg-changed px-3 py-2 text-changed-foreground">
        <p className="text-xs font-medium">Now</p>
        <p>{after}</p>
      </div>
    </div>
  )
}
