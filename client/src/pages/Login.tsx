import { LoginForm } from "@/components/login-form"
import { Link } from "react-router-dom"
import { Bell } from "lucide-react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export default function Login() {
  return (
    <div className="landing-page min-h-screen bg-background">
      <div aria-hidden="true" className="landing-page-overlay" />
      <Link
        to="/"
        className="fixed left-1/2 top-5 z-10 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/10 bg-background/50 px-4 py-2 font-bold shadow-lg backdrop-blur-xl"
        aria-label="Back to JustPing home"
      >
        <Bell className="h-5 w-5 text-primary" />
        <span>JustPing</span>
      </Link>

      <main className="flex min-h-screen items-center justify-center px-4 py-16">
        <Card className="mx-auto w-full max-w-[430px]">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Welcome back</CardTitle>
            <CardDescription>
              Enter your email below to login to your account
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LoginForm />
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
