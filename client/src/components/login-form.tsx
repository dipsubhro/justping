import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Link, useNavigate } from "react-router-dom"
import { useState } from "react"
import { authClient } from "@/lib/auth-client"

export function LoginForm({
  className,
  onSignupClick,
  ...props
}: React.ComponentPropsWithoutRef<"div"> & {
  onSignupClick?: () => void
}) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    await authClient.signIn.email({
      email,
      password,
    }, {
      onSuccess: () => {
        setLoading(false)
        navigate("/navigate")
      },
      onError: (ctx) => {
        setLoading(false)
        setError(ctx.error.message)
      }
    })
  }

  return (
    <div className={cn("grid gap-5", className)} {...props}>
      <form onSubmit={handleLogin}>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="m@example.com"
              className="h-10"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <div className="flex items-center gap-3">
              <Label htmlFor="password">Password</Label>
              <a
                href="#"
                className="ml-auto inline-block text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                Forgot your password?
              </a>
            </div>
            <Input 
              id="password" 
              type="password" 
              className="h-10"
              required 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && (
            <div className="text-sm text-red-500">
              {error}
            </div>
          )}
          <Button type="submit" className="h-10 w-full" disabled={loading}>
            {loading ? "Logging in..." : "Login"}
          </Button>
          
          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-2 text-muted-foreground">
                Or continue with
              </span>
            </div>
          </div>

          <Button 
            variant="outline" 
            className="h-10 w-full" 
            type="button"
            onClick={async () => {
              await authClient.signIn.social({
                provider: 'google',
                callbackURL: '/navigate' // or specific callback
              })
            }}
          >
            <svg className="mr-2 h-4 w-4" aria-hidden="true" focusable="false" data-prefix="fab" data-icon="google" role="img" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 488 512">
              <path fill="currentColor" d="M488 261.8C488 403.3 391.1 504 248 504 110.8 504 0 393.2 0 256S110.8 8 248 8c66.8 0 123 24.5 166.3 64.9l-67.5 64.9C258.5 52.6 94.3 116.6 94.3 256c0 86.5 69.1 156.6 153.7 156.6 98.2 0 135-70.4 140.8-106.9H248v-85.3h236.1c2.3 12.7 3.9 24.9 3.9 41.4z"></path>
            </svg>
            Login with Google
          </Button>
        </div>
        <div className="mt-5 text-center text-sm">
          Don&apos;t have an account?{" "}
          {onSignupClick ? (
            <button
              type="button"
              onClick={onSignupClick}
              className="text-primary underline underline-offset-4 hover:underline"
            >
              Sign up
            </button>
          ) : (
            <Link to="/signup" className="underline underline-offset-4 text-primary hover:underline">
              Sign up
            </Link>
          )}
        </div>
      </form>
    </div>
  )
}
