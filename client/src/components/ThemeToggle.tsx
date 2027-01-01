import { Moon, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"

// The `dark` class on <html> is the source of truth; index.html restores it
// from the same storage key before first paint.
function toggleTheme() {
  const dark = document.documentElement.classList.toggle("dark")
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#000000" : "#e6fae9")
  try {
    localStorage.setItem("justping-theme", dark ? "dark" : "light")
  } catch {
    // Storage can be blocked; the choice then lasts until the page reloads.
  }
}

export function ThemeToggle({ className }: { className?: string }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={className}
      onClick={toggleTheme}
      aria-label="Switch between light and dark mode"
      title="Switch between light and dark mode"
    >
      <Sun className="hidden dark:block" />
      <Moon className="dark:hidden" />
    </Button>
  )
}
