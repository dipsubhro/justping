import { useState } from "react"
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { authClient } from "@/lib/auth-client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export type AuthView = "login" | "signup"

type AuthFormProps = {
  view: AuthView
  description?: string
  onViewChange: (view: AuthView) => void
}

const copy = {
  login: {
    title: "Welcome back",
    description: "Sign in to see what changed.",
    submit: "Sign in",
    pending: "Signing in…",
    switchPrompt: "New to JustPing?",
    switchAction: "Create an account",
  },
  signup: {
    title: "Create your account",
    description: "Pin your first element in about a minute.",
    submit: "Create account",
    pending: "Creating account…",
    switchPrompt: "Already have an account?",
    switchAction: "Sign in",
  },
} as const

// Better Auth's default minimum.
const MIN_PASSWORD = 8

export function AuthForm({ view, description, onViewChange }: AuthFormProps) {
  const navigate = useNavigate()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState<"email" | "google" | null>(null)
  const [error, setError] = useState<string | null>(null)

  const isSignup = view === "signup"
  const text = copy[view]

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    setPending("email")
    try {
      const { error } = isSignup
        ? await authClient.signUp.email({ name, email, password })
        : await authClient.signIn.email({ email, password })
      if (error) {
        setError(error.message || "That didn't work. Please try again.")
        return
      }
      navigate("/navigate")
    } catch {
      setError("Couldn't reach JustPing. Check your connection and try again.")
    } finally {
      setPending(null)
    }
  }

  const handleGoogle = async () => {
    setError(null)
    setPending("google")
    try {
      const { error } = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/navigate",
      })
      // On success the browser is already leaving for Google.
      if (!error) return
      setError(error.message || "Google sign-in isn't available right now.")
    } catch {
      setError("Couldn't reach JustPing. Check your connection and try again.")
    }
    setPending(null)
  }

  const switchView = () => {
    setError(null)
    setPassword("")
    onViewChange(isSignup ? "login" : "signup")
  }

  return (
    <div>
      <h2 className="text-center text-3xl font-extrabold tracking-tight">{text.title}</h2>
      <p className="mt-1.5 text-center text-sm text-muted-foreground">{description ?? text.description}</p>

      <Button
        type="button"
        variant="outline"
        className="mt-7 h-11 w-full"
        onClick={handleGoogle}
        disabled={pending !== null}
      >
        {pending === "google" ? (
          <Loader2 className="animate-spin" />
        ) : (
          <svg aria-hidden="true" viewBox="0 0 48 48">
            <path fill="#4285F4" d="M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h11.84c-.51 2.75-2.06 5.08-4.39 6.64v5.52h7.11c4.16-3.83 6.56-9.47 6.56-16.17z" />
            <path fill="#34A853" d="M24 46c5.94 0 10.92-1.97 14.56-5.33l-7.11-5.52c-1.97 1.32-4.49 2.1-7.45 2.1-5.73 0-10.58-3.87-12.31-9.07H4.34v5.7C7.96 41.07 15.4 46 24 46z" />
            <path fill="#FBBC05" d="M11.69 28.18C11.25 26.86 11 25.45 11 24s.25-2.86.69-4.18v-5.7H4.34C2.85 17.09 2 20.45 2 24s.85 6.91 2.34 9.88l7.35-5.7z" />
            <path fill="#EA4335" d="M24 10.75c3.23 0 6.13 1.11 8.41 3.29l6.31-6.31C34.91 4.18 29.93 2 24 2 15.4 2 7.96 6.93 4.34 14.12l7.35 5.7c1.73-5.2 6.58-9.07 12.31-9.07z" />
          </svg>
        )}
        Continue with Google
      </Button>

      <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-0.5 flex-1 bg-border" />
        or use your email
        <span className="h-0.5 flex-1 bg-border" />
      </div>

      <form onSubmit={handleSubmit} className="grid gap-4">
        {isSignup && (
          <div className="grid gap-2">
            <Label htmlFor="auth-name">Name</Label>
            <Input
              id="auth-name"
              className="h-11"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
        )}

        <div className="grid gap-2">
          <Label htmlFor="auth-email">Email</Label>
          <Input
            id="auth-email"
            type="email"
            className="h-11"
            autoComplete="email"
            placeholder="you@example.com"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="auth-password">Password</Label>
          <div className="relative">
            <Input
              id="auth-password"
              type={showPassword ? "text" : "password"}
              className="h-11 pr-11"
              autoComplete={isSignup ? "new-password" : "current-password"}
              minLength={isSignup ? MIN_PASSWORD : undefined}
              aria-describedby={isSignup ? "auth-password-hint" : undefined}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((shown) => !shown)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {isSignup && (
            <p id="auth-password-hint" className="text-xs text-muted-foreground">
              At least {MIN_PASSWORD} characters.
            </p>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="border bg-destructive px-3 py-2 text-sm font-medium text-destructive-foreground"
          >
            {error}
          </p>
        )}

        <Button type="submit" className="mt-1 h-11 w-full font-semibold" disabled={pending !== null}>
          {pending === "email" && <Loader2 className="animate-spin" />}
          {pending === "email" ? text.pending : text.submit}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {text.switchPrompt}{" "}
        <button
          type="button"
          onClick={switchView}
          className="font-bold text-primary underline decoration-2 underline-offset-4 hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
        >
          {text.switchAction}
        </button>
      </p>
    </div>
  )
}
