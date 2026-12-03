import { useState } from "react"
import { Link } from "react-router-dom"
import { ArrowRight, Briefcase, PackageCheck, ScrollText, Tag } from "lucide-react"
import { AuthModal } from "@/components/AuthModal"
import type { AuthView } from "@/components/AuthForm"
import { Logo } from "@/components/Logo"
import { ThemeToggle } from "@/components/ThemeToggle"
import { WatchPreview } from "@/components/WatchPreview"
import { Button } from "@/components/ui/button"

const steps = [
  { title: "Paste a link", body: "JustPing opens the page in a real browser, so sites built with JavaScript work too." },
  { title: "Click what matters", body: "Hover to highlight, click to pin. A price, a button, one table row." },
  { title: "See what changed", body: "When it looks different, you get an alert with the before, the after and the difference." },
]

const uses = [
  { icon: Tag, title: "Prices", body: "Know when something you want gets cheaper." },
  { icon: PackageCheck, title: "Stock", body: "Catch the moment “Sold out” disappears." },
  { icon: Briefcase, title: "Job pages", body: "Spot new openings without checking daily." },
  { icon: ScrollText, title: "Terms and docs", body: "Notice when the wording quietly changes." },
]

export default function Landing() {
  const [authOpen, setAuthOpen] = useState(false)
  const [authView, setAuthView] = useState<AuthView>("login")

  const openAuth = (view: AuthView) => {
    setAuthView(view)
    setAuthOpen(true)
  }

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" aria-label="JustPing home">
            <Logo />
          </Link>
          <div className="flex items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <Button variant="ghost" onClick={() => openAuth("login")}>
              Sign in
            </Button>
            <Button onClick={() => openAuth("signup")}>Get started</Button>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-14 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <div>
            <h1 className="text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
              Watch one part of any page.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted-foreground">
              Pin a price, a stock label or a paragraph. JustPing keeps checking it and shows you exactly what changed.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" className="h-12 px-6 text-base font-semibold" onClick={() => openAuth("signup")}>
                Start watching for free
                <ArrowRight />
              </Button>
            </div>
          </div>
          <WatchPreview className="mx-auto lg:mr-0" />
        </section>

        <section className="border-y bg-sidebar">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
            <h2 className="text-3xl font-bold tracking-tight md:text-4xl">How it works</h2>
            <ol className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
              {steps.map((step, i) => (
                <li key={step.title} className="border-t-2 border-primary pt-5">
                  <h3 className="text-lg font-semibold">
                    {i + 1}. {step.title}
                  </h3>
                  <p className="mt-2 leading-relaxed text-muted-foreground">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
          <h2 className="max-w-xl text-3xl font-bold tracking-tight md:text-4xl">What people pin</h2>
          <ul className="mt-8 grid gap-x-12 md:grid-cols-2">
            {uses.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-4 border-b py-5">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 text-muted-foreground">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-6 rounded-xl bg-primary p-8 text-primary-foreground md:flex-row md:items-center md:p-12">
            <h2 className="max-w-lg text-3xl font-extrabold tracking-tight md:text-4xl">
              Stop refreshing. Pin it instead.
            </h2>
            <Button
              size="lg"
              className="h-12 bg-background px-6 text-base font-semibold text-foreground hover:bg-background/85"
              onClick={() => openAuth("signup")}
            >
              Create a free account
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground sm:px-6">
          <Logo className="text-base text-foreground" />
          <nav className="flex gap-6" aria-label="Footer">
            <Link to="/navigate/billing" className="hover:text-foreground">
              Pricing
            </Link>
            <a href="https://github.com/dipsubhro/justping" className="hover:text-foreground">
              GitHub
            </a>
          </nav>
        </div>
      </footer>

      <AuthModal open={authOpen} defaultView={authView} onOpenChange={setAuthOpen} />
    </div>
  )
}
