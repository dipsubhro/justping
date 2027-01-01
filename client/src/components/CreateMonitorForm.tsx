import { useState } from "react"
import type { MonitorSettings } from "@/api/monitors"
import { MonitorSettingsFields } from "@/components/MonitorSettingsFields"
import { Button } from "@/components/ui/button"
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

export type MonitorConfig = MonitorSettings & {
  selector: string
  url: string
  websiteName: string
}

type CreateMonitorFormProps = {
  selector: string
  url: string
  websiteName: string
  onSubmit: (config: MonitorConfig) => Promise<void>
  onCancel: () => void
}

export default function CreateMonitorForm({ selector, url, websiteName, onSubmit, onCancel }: CreateMonitorFormProps) {
  const [settings, setSettings] = useState<MonitorSettings>({
    frequency: { value: 1, unit: "hours" },
    duration: { type: "forever" },
    alertsEnabled: true,
  })
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await onSubmit({ selector, url, websiteName, ...settings })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <DialogHeader>
        <DialogTitle>Start watching</DialogTitle>
        <DialogDescription>{websiteName}</DialogDescription>
      </DialogHeader>

      <div className="rounded-lg border bg-muted/50 p-3">
        <p className="text-xs text-muted-foreground">Watching</p>
        {selector ? (
          <code className="mt-1 block break-all font-mono text-xs">{selector}</code>
        ) : (
          <p className="mt-1 text-sm">The whole page</p>
        )}
      </div>

      <MonitorSettingsFields value={settings} onChange={setSettings} />

      <div className="flex gap-3 pt-1">
        <Button type="button" variant="outline" className="flex-1" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" className="flex-1" disabled={saving}>
          {saving ? "Creating…" : "Create monitor"}
        </Button>
      </div>
    </form>
  )
}
