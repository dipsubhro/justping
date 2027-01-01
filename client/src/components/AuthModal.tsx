import { useEffect, useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { AuthForm, type AuthView } from "@/components/AuthForm"

type AuthModalProps = {
  open: boolean
  defaultView?: AuthView
  /** Replaces the line under the title, to say why an account is needed. */
  description?: string
  onOpenChange: (open: boolean) => void
}

export function AuthModal({ open, defaultView = "login", description, onOpenChange }: AuthModalProps) {
  const [view, setView] = useState<AuthView>(defaultView)

  useEffect(() => {
    if (open) setView(defaultView)
  }, [defaultView, open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-[420px] overflow-y-auto rounded-2xl bg-card p-6 sm:rounded-2xl sm:p-8">
        <DialogTitle className="sr-only">
          {view === "login" ? "Sign in to JustPing" : "Create a JustPing account"}
        </DialogTitle>
        <DialogDescription className="sr-only">Use Google or your email address.</DialogDescription>
        <AuthForm view={view} description={description} onViewChange={setView} />
      </DialogContent>
    </Dialog>
  )
}
