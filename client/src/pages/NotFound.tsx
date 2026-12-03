import { Link } from "react-router-dom"
import { PinFrame } from "@/components/PinFrame"
import { Button } from "@/components/ui/button"

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-10 bg-background px-6 text-center">
      <PinFrame label="element not found">
        <p className="px-6 py-2 text-8xl font-extrabold tracking-tight">404</p>
      </PinFrame>
      <div>
        <h1 className="text-xl font-semibold">There's no page at this address</h1>
        <Button asChild className="mt-5">
          <Link to="/">Go to the home page</Link>
        </Button>
      </div>
    </main>
  )
}
