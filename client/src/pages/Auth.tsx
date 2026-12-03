import { Link, useNavigate } from "react-router-dom"
import { AuthForm, type AuthView } from "@/components/AuthForm"
import { Logo } from "@/components/Logo"
import { ThemeToggle } from "@/components/ThemeToggle"

/** Full-page sign in / sign up, used by /login and /signup. */
export default function Auth({ view }: { view: AuthView }) {
  const navigate = useNavigate()

  return (
    <div className="auth-backdrop flex min-h-dvh flex-col">
      <header className="flex items-center justify-between px-4 py-4 sm:px-8">
        <Link to="/" aria-label="JustPing home">
          <Logo />
        </Link>
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-start justify-center px-4 pb-16 pt-6 sm:items-center sm:pt-0">
        <div className="w-full max-w-[420px] rounded-2xl border bg-card p-6 shadow-xl shadow-black/5 dark:shadow-none sm:p-8">
          <AuthForm view={view} onViewChange={(next) => navigate(next === "login" ? "/login" : "/signup")} />
        </div>
      </main>
    </div>
  )
}
