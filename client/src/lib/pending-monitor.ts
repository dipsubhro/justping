import type { CreateMonitorData } from "@/api/monitors"

// A monitor set up on the landing page before signing in. It waits in this tab
// until the visitor has an account, including across the trip to Google.
const KEY = "justping-pending-monitor"
const MAX_AGE_MS = 60 * 60 * 1000

export function savePendingMonitor(monitor: CreateMonitorData) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ monitor, savedAt: Date.now() }))
  } catch {
    // Storage is blocked: they can still pin the element again after signing in.
  }
}

/** Returns the waiting monitor, if any, and forgets it so it's created only once. */
export function takePendingMonitor(): CreateMonitorData | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    sessionStorage.removeItem(KEY)
    const { monitor, savedAt } = JSON.parse(raw)
    return Date.now() - savedAt < MAX_AGE_MS ? monitor : null
  } catch {
    return null
  }
}
