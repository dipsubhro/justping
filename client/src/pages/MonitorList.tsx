import { useCallback, useEffect, useState } from "react"
import { AlertCircle, Loader2, Plus, SquareMousePointer } from "lucide-react"
import { Link } from "react-router-dom"
import { fetchAlerts, type Alert } from "@/api/alerts"
import { monitorApi, type Monitor } from "@/api/monitors"
import { DeleteMonitorDialog } from "@/components/DeleteMonitorDialog"
import { EditMonitorDialog } from "@/components/EditMonitorDialog"
import { MonitorCard } from "@/components/MonitorCard"
import { PageHeader } from "@/components/PageHeader"
import { Button } from "@/components/ui/button"
import { takePendingMonitor } from "@/lib/pending-monitor"
import { timeAgo, timeUntil } from "@/lib/time"

const POLL_MS = 3_000
// Long enough for a slow page to render behind a few other checks.
const CHECK_TIMEOUT_MS = 120_000

const messageOf = (err: unknown) => (err instanceof Error ? err.message : "Something went wrong. Try again.")

/** A check we asked for, and the last check time we saw before asking. */
type PendingCheck = { lastChecked: string; startedAt: number }

function Summary({ monitors, alerts }: { monitors: Monitor[]; alerts: Alert[] }) {
  const active = monitors.filter((m) => m.status === "active")
  const failing = monitors.filter((m) => m.status === "error").length
  const unread = alerts.filter((a) => !a.checked).length
  const nextCheck = active.map((m) => m.nextCheckAt).sort((a, b) => Date.parse(a) - Date.parse(b))[0]

  const stats = [
    { label: "Watching", value: active.length },
    { label: "New changes", value: unread, className: unread > 0 ? "text-changed" : undefined },
    { label: "Failing", value: failing, className: failing > 0 ? "text-destructive" : undefined },
    { label: "Next check", value: nextCheck ? timeUntil(nextCheck) : "None" },
  ]

  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border bg-clip-padding shadow-md md:grid-cols-4">
      {stats.map((stat) => (
        <div key={stat.label} className="bg-card p-4">
          <dt className="text-xs font-medium text-muted-foreground">{stat.label}</dt>
          <dd className={`mt-1 text-2xl font-bold ${stat.className ?? ""}`}>{stat.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function RecentChanges({ alerts }: { alerts: Alert[] }) {
  if (alerts.length === 0) return null

  return (
    <section>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Recent changes</h2>
        <Button variant="ghost" size="sm" asChild>
          <Link to="/navigate/alerts">See all</Link>
        </Button>
      </div>
      <ul className="mt-2 divide-y overflow-hidden rounded-xl border bg-card shadow-md">
        {alerts.slice(0, 3).map((alert) => (
          <li key={alert._id}>
            <Link to="/navigate/alerts" className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-accent">
              <span
                className={`h-3 w-3 shrink-0 rounded-full border ${alert.checked ? "bg-card" : "bg-changed"}`}
              />
              <span className="min-w-0 flex-1 truncate font-medium">{alert.monitorName || alert.url || "Monitor"}</span>
              <span className="shrink-0 text-muted-foreground">{timeAgo(alert.receivedAt)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Notice({ children }: { children: string }) {
  return (
    <p role="status" className="break-words rounded-md border bg-card px-4 py-3 text-sm font-medium shadow">
      {children}
    </p>
  )
}

export default function MonitorList() {
  const [monitors, setMonitors] = useState<Monitor[]>([])
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [checks, setChecks] = useState<Record<string, PendingCheck>>({})
  const [cardErrors, setCardErrors] = useState<Record<string, string>>({})
  const [editing, setEditing] = useState<Monitor | null>(null)
  const [deleting, setDeleting] = useState<Monitor | null>(null)

  const refresh = useCallback(async () => {
    const [nextMonitors, nextAlerts] = await Promise.all([
      monitorApi.getMonitors(),
      // The list is still useful without change history.
      fetchAlerts().catch(() => null),
    ])
    setMonitors(nextMonitors)
    if (nextAlerts) setAlerts(nextAlerts)
    return nextMonitors
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    // Finish what they started on the landing page before signing in.
    const pending = takePendingMonitor()
    if (pending) {
      try {
        await monitorApi.createMonitor(pending)
        setNotice(`JustPing is now watching "${pending.websiteName}".`)
      } catch (err) {
        setNotice(`Couldn't create your monitor for ${pending.url}: ${messageOf(err)}`)
      }
    }
    try {
      await refresh()
    } catch (err) {
      setError(messageOf(err))
    } finally {
      setLoading(false)
    }
  }, [refresh])

  useEffect(() => {
    load()
  }, [load])

  // While a requested check is running, poll until its result lands.
  const isChecking = Object.keys(checks).length > 0
  useEffect(() => {
    if (!isChecking) return
    const timer = setInterval(async () => {
      const latest = await refresh().catch(() => null)
      setChecks((current) =>
        Object.fromEntries(
          Object.entries(current).filter(([id, check]) => {
            if (Date.now() - check.startedAt > CHECK_TIMEOUT_MS) return false
            if (!latest) return true
            const monitor = latest.find((m) => m._id === id)
            return monitor?.status === "active" && monitor.lastChecked === check.lastChecked
          }),
        ),
      )
    }, POLL_MS)
    return () => clearInterval(timer)
  }, [isChecking, refresh])

  const replaceMonitor = (updated: Monitor) =>
    setMonitors((current) => current.map((m) => (m._id === updated._id ? updated : m)))

  const run = async (monitor: Monitor, action: () => Promise<Monitor>, startsCheck: boolean) => {
    setCardErrors((current) => ({ ...current, [monitor._id]: "" }))
    try {
      const updated = await action()
      replaceMonitor(updated)
      if (startsCheck) {
        setChecks((current) => ({
          ...current,
          [monitor._id]: { lastChecked: updated.lastChecked, startedAt: Date.now() },
        }))
      }
    } catch (err) {
      setCardErrors((current) => ({ ...current, [monitor._id]: messageOf(err) }))
    }
  }

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center p-4" role="status" aria-label="Loading monitors">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-4 text-center">
        <AlertCircle className="h-10 w-10 text-destructive" />
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Couldn't load your monitors</h2>
          <p className="mt-2 text-muted-foreground">{error}</p>
        </div>
        <Button onClick={load}>Try again</Button>
      </div>
    )
  }

  if (monitors.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-4 text-center">
        <div className="rounded-xl border bg-primary p-4 shadow-md">
          <SquareMousePointer className="h-8 w-8 text-primary-foreground" />
        </div>
        <div className="max-w-md">
          <h2 className="text-2xl font-semibold tracking-tight">Nothing to watch yet</h2>
          <p className="mt-2 text-muted-foreground">
            Pick a page, click the part you care about, and JustPing will watch it for you.
          </p>
        </div>
        {notice && <Notice>{notice}</Notice>}
        <Button asChild size="lg" className="mt-2">
          <Link to="/navigate/pinning">
            <Plus />
            Create your first monitor
          </Link>
        </Button>
      </div>
    )
  }

  // Alerts arrive newest first, so the first match is the latest change.
  const latestAlertFor = (id: string) => alerts.find((a) => a.monitorId === id)

  return (
    <div className="app-page">
      <PageHeader title="Monitors" description="Everything you're watching, and what changed.">
        <Button asChild>
          <Link to="/navigate/pinning">
            <Plus />
            New monitor
          </Link>
        </Button>
      </PageHeader>

      {notice && <Notice>{notice}</Notice>}

      <Summary monitors={monitors} alerts={alerts} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {monitors.map((monitor) => (
          <MonitorCard
            key={monitor._id}
            monitor={monitor}
            latestAlert={latestAlertFor(monitor._id)}
            checking={monitor._id in checks}
            error={cardErrors[monitor._id]}
            onCheck={() => run(monitor, () => monitorApi.checkMonitor(monitor._id), true)}
            onPause={() => run(monitor, () => monitorApi.updateMonitor(monitor._id, { status: "paused" }), false)}
            onResume={() => run(monitor, () => monitorApi.updateMonitor(monitor._id, { status: "active" }), true)}
            onEdit={() => setEditing(monitor)}
            onDelete={() => setDeleting(monitor)}
          />
        ))}
      </div>

      <RecentChanges alerts={alerts} />

      {editing && (
        <EditMonitorDialog
          monitor={editing}
          onClose={() => setEditing(null)}
          onSaved={(updated) => {
            replaceMonitor(updated)
            setEditing(null)
          }}
        />
      )}
      {deleting && (
        <DeleteMonitorDialog
          monitor={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setMonitors((current) => current.filter((m) => m._id !== deleting._id))
            setAlerts((current) => current.filter((a) => a.monitorId !== deleting._id))
            setDeleting(null)
          }}
        />
      )}
    </div>
  )
}
