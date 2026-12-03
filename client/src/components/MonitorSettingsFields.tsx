import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import type { MonitorSettings } from "@/api/monitors"

const FREQUENCIES: MonitorSettings["frequency"][] = [
  { value: 5, unit: "minutes" },
  { value: 15, unit: "minutes" },
  { value: 1, unit: "hours" },
  { value: 6, unit: "hours" },
  { value: 24, unit: "hours" },
]

const keyOf = (f: MonitorSettings["frequency"]) => `${f.value}-${f.unit}`
const labelOf = (f: MonitorSettings["frequency"]) =>
  `Every ${f.value === 1 ? f.unit.replace(/s$/, "") : `${f.value} ${f.unit}`}`

function today() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

type Props = {
  value: MonitorSettings
  onChange: (value: MonitorSettings) => void
}

/** The settings shared by creating and editing a monitor. */
export function MonitorSettingsFields({ value, onChange }: Props) {
  // Keep an interval that isn't one of the presets selectable.
  const frequencies = FREQUENCIES.some((f) => keyOf(f) === keyOf(value.frequency))
    ? FREQUENCIES
    : [value.frequency, ...FREQUENCIES]

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="monitor-frequency">Check this page</Label>
        <Select
          value={keyOf(value.frequency)}
          onValueChange={(key) => {
            const frequency = frequencies.find((f) => keyOf(f) === key)
            if (frequency) onChange({ ...value, frequency })
          }}
        >
          <SelectTrigger id="monitor-frequency">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {frequencies.map((f) => (
              <SelectItem key={keyOf(f)} value={keyOf(f)}>
                {labelOf(f)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="monitor-duration">Keep watching</Label>
        <Select
          value={value.duration.type}
          onValueChange={(type) =>
            onChange({ ...value, duration: { ...value.duration, type: type as MonitorSettings["duration"]["type"] } })
          }
        >
          <SelectTrigger id="monitor-duration">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="forever">Until I stop it</SelectItem>
            <SelectItem value="first_change">Until the first change</SelectItem>
            <SelectItem value="until_date">Until a date</SelectItem>
          </SelectContent>
        </Select>
        {value.duration.type === "until_date" && (
          <Input
            type="date"
            aria-label="End date"
            required
            min={today()}
            value={value.duration.endDate ?? ""}
            onChange={(e) => onChange({ ...value, duration: { type: "until_date", endDate: e.target.value } })}
          />
        )}
      </div>

      <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
        <div className="space-y-0.5">
          <Label htmlFor="monitor-alerts">Save changes to Alerts</Label>
          <p className="text-xs text-muted-foreground">
            Keeps before and after screenshots of each change. Alerts appear inside JustPing.
          </p>
        </div>
        <Switch
          id="monitor-alerts"
          checked={value.alertsEnabled}
          onCheckedChange={(alertsEnabled) => onChange({ ...value, alertsEnabled })}
        />
      </div>
    </>
  )
}
