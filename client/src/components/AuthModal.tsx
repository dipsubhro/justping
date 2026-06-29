import { useEffect, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { LoginForm } from "@/components/login-form"
import { SignupForm } from "@/components/signup-form"

type AuthView = "login" | "signup"

type AuthModalProps = {
  open: boolean
  defaultView?: AuthView
  onOpenChange: (open: boolean) => void
}

export function AuthModal({
  open,
  defaultView = "login",
  onOpenChange,
}: AuthModalProps) {
  const [view, setView] = useState<AuthView>(defaultView)

  useEffect(() => {
    if (open) {
      setView(defaultView)
    }
  }, [defaultView, open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-2rem)] border-0 bg-transparent p-0 shadow-none sm:max-w-[420px]">
        <DialogTitle className="sr-only">
          {view === "login" ? "Sign in to JustPing" : "Create a JustPing account"}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Sign in or create an account without leaving the landing page.
        </DialogDescription>

        <Card className="max-h-[calc(100vh-2rem)] overflow-y-auto rounded-xl border-white/10 bg-card shadow-2xl">
          <Tabs value={view} onValueChange={(value) => setView(value as AuthView)}>
            <CardHeader className="space-y-3 px-6 pb-4 pt-6 text-center">
              <div className="space-y-2">
                <CardTitle className="text-2xl">
                  {view === "login" ? "Welcome back" : "Create an account"}
                </CardTitle>
                <CardDescription className="mx-auto max-w-[290px] leading-5">
                  {view === "login"
                    ? "Enter your email below to login to your account"
                    : "Enter your details below to get started"}
                </CardDescription>
              </div>
              <TabsList className="mx-auto grid h-9 w-[220px] grid-cols-2 rounded-md bg-muted/70 p-1">
                <TabsTrigger className="h-7 rounded-sm px-3 text-xs" value="login">
                  Login
                </TabsTrigger>
                <TabsTrigger className="h-7 rounded-sm px-3 text-xs" value="signup">
                  Sign up
                </TabsTrigger>
              </TabsList>
            </CardHeader>
            <CardContent className="px-6 pb-6 pt-0">
              <TabsContent value="login" className="mt-0">
                <LoginForm onSignupClick={() => setView("signup")} />
              </TabsContent>
              <TabsContent value="signup" className="mt-0">
                <SignupForm onLoginClick={() => setView("login")} />
              </TabsContent>
            </CardContent>
          </Tabs>
        </Card>
      </DialogContent>
    </Dialog>
  )
}
