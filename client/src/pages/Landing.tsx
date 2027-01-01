import { useState } from "react"
import { Link } from "react-router-dom"
import {
  ArrowRight,
  BriefcaseBusiness,
  FileDiff,
  Link2,
  MousePointer2,
  PackageCheck,
  SquareMousePointer,
  Tag,
} from "lucide-react"
import { AuthModal } from "@/components/AuthModal"
import type { AuthView } from "@/components/AuthForm"
import ElementSelector from "@/components/ElementSelector"
import { Logo } from "@/components/Logo"
import { ThemeToggle } from "@/components/ThemeToggle"
import { BeforeAfter, WatchPreview } from "@/components/WatchPreview"
import { Button } from "@/components/ui/button"

const uses = [
  { icon: Tag, tile: "bg-sun text-sun-foreground", title: "A price", body: "Buy when it drops.", before: "₹12,499", after: "₹9,999" },
  { icon: PackageCheck, tile: "bg-primary text-primary-foreground", title: "Stock", body: "Get there before it sells out again.", before: "Sold out", after: "In stock" },
  { icon: BriefcaseBusiness, tile: "bg-sky text-sky-foreground", title: "Job openings", body: "Apply while it's still new.", before: "3 open roles", after: "4 open roles" },
  { icon: FileDiff, tile: "bg-changed text-changed-foreground", title: "The fine print", body: "Catch wording that quietly changes.", before: "30-day refunds", after: "14-day refunds" },
]

const steps = [
  {
    title: "Open a page",
    body: "Paste its link. JustPing opens it in a real browser.",
    picture: (
      <div className="flex w-full items-center border bg-card text-card-foreground shadow">
        <span className="flex min-w-0 flex-1 items-center gap-2 px-3 font-mono text-sm">
          <Link2 className="h-4 w-4 shrink-0" />
          <span className="truncate">shop.example</span>
        </span>
        <span className="border-l bg-primary p-3 text-primary-foreground">
          <ArrowRight className="h-5 w-5" />
        </span>
      </div>
    ),
  },
  {
    title: "Click the part you care about",
    body: "Only that part is watched. Ads and banners won't bother you.",
    picture: (
      <div className="w-full space-y-3">
        <div className="h-3 w-3/4 bg-foreground/15" />
        <div className="relative w-fit border-[3px] border-primary bg-primary/20 px-3 py-1 text-2xl font-extrabold">
          ₹12,499
          <MousePointer2 className="absolute -bottom-5 -right-5 h-8 w-8 fill-card" />
        </div>
        <div className="h-3 w-1/2 bg-foreground/15" />
      </div>
    ),
  },
  {
    title: "See what changed",
    body: "JustPing keeps checking and shows you what it was and what it is now.",
    picture: <BeforeAfter before="₹12,499" after="₹9,999" className="w-full shadow" />,
  },
]

export default function Landing() {
  const [authOpen, setAuthOpen] = useState(false)
  const [authView, setAuthView] = useState<AuthView>("login")
  const [authReason, setAuthReason] = useState<string>()

  const openAuth = (view: AuthView, reason?: string) => {
    setAuthReason(reason)
    setAuthView(view)
    setAuthOpen(true)
  }

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-20 border-b bg-background">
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
        <section className="hero-backdrop border-b">
          <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 py-14 sm:px-6 md:py-20 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
            <div>
              <h1 className="text-5xl font-extrabold leading-[1.12] tracking-tight text-primary-foreground dark:text-foreground sm:text-6xl lg:text-7xl">
                Know when a web page{" "}
                <span className="mt-3 inline-block -rotate-1 border-4 bg-changed px-3 text-changed-foreground shadow-lg">changes</span>
              </h1>
              <p className="mt-6 max-w-lg text-lg font-medium leading-relaxed text-primary-foreground dark:text-muted-foreground md:text-xl">
                Click a price, a stock label or any other part of a page. JustPing keeps checking it and shows you what
                changed.
              </p>
              <div className="mt-8 flex flex-wrap gap-4">
                <Button asChild size="lg" className="h-14 bg-sun px-7 text-lg text-sun-foreground">
                  <a href="#try">
                    <SquareMousePointer className="!size-5" />
                    Try it on a page
                  </a>
                </Button>
                <Button size="lg" variant="outline" className="h-14 px-7 text-lg" onClick={() => openAuth("signup")}>
                  Create free account
                </Button>
              </div>
            </div>
            <WatchPreview className="mx-auto lg:mr-0" />
          </div>
        </section>

        <section id="try" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-14 sm:px-6 md:py-20">
          <h2 className="text-3xl font-extrabold tracking-tight md:text-5xl">Try it now</h2>
          <p className="mb-8 mt-3 max-w-xl text-lg text-muted-foreground">
            Open a page and click what you want to watch. You only need an account to save it.
          </p>
          <ElementSelector
            embedded
            onNeedsAccount={() => openAuth("signup", "Your monitor is ready. It starts as soon as you're signed in.")}
          />
        </section>

        <section className="border-y bg-sun text-sun-foreground dark:bg-card dark:text-card-foreground">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
            <h2 className="text-3xl font-extrabold tracking-tight md:text-5xl">How it works</h2>
            <ol className="mt-10 grid gap-8 md:grid-cols-3">
              {steps.map((step) => (
                <li key={step.title} className="flex flex-col border bg-card text-card-foreground shadow-lg">
                  <div className="flex h-44 items-center border-b bg-secondary p-6" aria-hidden="true">
                    {step.picture}
                  </div>
                  <div className="p-6">
                    <h3 className="text-xl font-extrabold">{step.title}</h3>
                    <p className="mt-2 leading-relaxed text-muted-foreground">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 md:py-20">
          <h2 className="text-3xl font-extrabold tracking-tight md:text-5xl">Things worth watching</h2>
          <ul className="mt-10 grid gap-8 md:grid-cols-2">
            {uses.map(({ icon: Icon, tile, title, body, before, after }) => (
              <li key={title} className="border bg-card p-5 shadow-lg sm:p-6">
                <div className="mb-5 flex items-center gap-4">
                  <span className={`flex h-14 w-14 shrink-0 items-center justify-center border ${tile}`}>
                    <Icon className="h-7 w-7" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-xl font-extrabold">{title}</h3>
                    <p className="text-muted-foreground">{body}</p>
                  </div>
                </div>
                <BeforeAfter before={before} after={after} />
              </li>
            ))}
          </ul>
        </section>

        <section className="border-t bg-sky text-sky-foreground dark:bg-background dark:text-foreground">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 px-4 py-14 sm:px-6 md:flex-row md:items-center md:py-20">
            <h2 className="max-w-xl text-4xl font-extrabold tracking-tight md:text-5xl">Stop refreshing. Let JustPing do it.</h2>
            <Button size="lg" className="h-14 px-7 text-lg" onClick={() => openAuth("signup")}>
              Create free account
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t bg-card">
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

      <AuthModal open={authOpen} defaultView={authView} description={authReason} onOpenChange={setAuthOpen} />
    </div>
  )
}
