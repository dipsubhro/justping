import { useState } from "react"
import { monitorApi, type Monitor } from "@/api/monitors"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

type Props = {
  monitor: Monitor
  onClose: () => void
  onDeleted: () => void
}

export function DeleteMonitorDialog({ monitor, onClose, onDeleted }: Props) {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleDelete = async () => {
    setDeleting(true)
    setError(null)
    try {
      await monitorApi.deleteMonitor(monitor._id)
      onDeleted()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't delete. Try again.")
      setDeleting(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete this monitor?</DialogTitle>
          <DialogDescription>
            This removes “{monitor.websiteName}” with all its alerts and screenshots. You can't undo it.
          </DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Keep it
          </Button>
          <Button variant="destructive" className="flex-1" onClick={handleDelete} disabled={deleting}>
            {deleting ? "Deleting…" : "Delete monitor"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
