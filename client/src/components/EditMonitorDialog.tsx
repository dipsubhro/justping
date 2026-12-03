import { useState } from "react"
import { monitorApi, type Monitor, type MonitorSettings } from "@/api/monitors"
import { MonitorSettingsFields } from "@/components/MonitorSettingsFields"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type Props = {
  monitor: Monitor
  onClose: () => void
  onSaved: (monitor: Monitor) => void
}

export function EditMonitorDialog({ monitor, onClose, onSaved }: Props) {
  const [name, setName] = useState(monitor.websiteName)
  const [settings, setSettings] = useState<MonitorSettings>({
    frequency: monitor.frequency,
    duration: monitor.duration ?? { type: "forever" },
    alertsEnabled: monitor.alertsEnabled,
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      onSaved(await monitorApi.updateMonitor(monitor._id, { websiteName: name.trim(), ...settings }))
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save. Try again.")
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>Edit monitor</DialogTitle>
            <DialogDescription className="truncate">{monitor.url}</DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="monitor-name">Name</Label>
            <Input
              id="monitor-name"
              required
              pattern=".*\S.*"
              title="Enter a name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <MonitorSettingsFields value={settings} onChange={setSettings} />

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="flex gap-3 pt-1">
            <Button type="button" variant="outline" className="flex-1" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
