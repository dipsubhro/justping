import { ArrowUpRight, Clock, Loader2, MoreHorizontal, Pause, Pencil, Play, RefreshCw, Trash2 } from "lucide-react"
import { Link } from "react-router-dom"
import type { Alert } from "@/api/alerts"
import type { Monitor } from "@/api/monitors"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { timeAgo } from "@/lib/time"

const statusStyles: Record<Monitor["status"], { label: string; dot: string }> = {
  active: { label: "Watching", dot: "bg-success" },
  paused: { label: "Paused", dot: "bg-muted-foreground" },
  error: { label: "Failing", dot: "bg-destructive" },
}

function formatFrequency({ value, unit }: Monitor["frequency"]) {
  return value === 1 ? `Every ${unit.replace(/s$/, "")}` : `Every ${value} ${unit}`
}

type Props = {
  monitor: Monitor
  latestAlert?: Alert
  checking: boolean
  error?: string
  onCheck: () => void
  onPause: () => void
  onResume: () => void
  onEdit: () => void
  onDelete: () => void
}

export function MonitorCard({
  monitor,
  latestAlert,
  checking,
  error,
  onCheck,
  onPause,
  onResume,
  onEdit,
  onDelete,
}: Props) {
  const status = statusStyles[monitor.status]
  const isActive = monitor.status === "active"

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <CardTitle className="break-words text-lg leading-tight">{monitor.websiteName}</CardTitle>
            <a
              href={monitor.url}
              target="_blank"
              rel="noreferrer"
              className="mt-1 flex items-center gap-1 font-mono text-xs text-muted-foreground hover:text-foreground"
            >
              <span className="truncate">{monitor.url}</span>
              <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
            </a>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="-mr-2 -mt-2 shrink-0"
                aria-label={`Actions for ${monitor.websiteName}`}
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={onEdit}>
                <Pencil /> Edit
              </DropdownMenuItem>
              {isActive ? (
                <DropdownMenuItem onSelect={onPause}>
                  <Pause /> Pause
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onSelect={onResume}>
                  <Play /> Resume
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={onDelete} className="text-destructive focus:text-destructive">
                <Trash2 /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-end gap-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${status.dot}`} />
            {status.label}
          </span>
          <span className="flex items-center gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {formatFrequency(monitor.frequency)}
          </span>
          <span className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            Checked {timeAgo(monitor.lastChecked)}
          </span>
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between gap-2">
          {latestAlert ? (
            <Badge
              asChild
              variant="outline"
              className={latestAlert.checked ? "text-muted-foreground" : "border-changed/40 bg-changed/10 text-changed"}
            >
              <Link to="/navigate/alerts">Changed {timeAgo(latestAlert.receivedAt)}</Link>
            </Badge>
          ) : (
            <Badge variant="outline" className="text-muted-foreground">
              {monitor.hasChanged ? "Has changed" : "No changes yet"}
            </Badge>
          )}

          <Button variant="outline" size="sm" onClick={isActive ? onCheck : onResume} disabled={checking}>
            {checking ? <Loader2 className="animate-spin" /> : isActive ? <RefreshCw /> : <Play />}
            {checking ? "Checking…" : { active: "Check now", paused: "Resume", error: "Try again" }[monitor.status]}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
