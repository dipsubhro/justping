const MINUTE = 60_000

function span(ms: number) {
  const mins = Math.floor(ms / MINUTE)
  if (mins < 60) return `${mins} min${mins === 1 ? "" : "s"}`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"}`
  const days = Math.floor(hours / 24)
  return `${days} day${days === 1 ? "" : "s"}`
}

/** "3 mins ago", or a plain date once it's more than a week old. */
export function timeAgo(date: string) {
  const ms = Date.now() - new Date(date).getTime()
  if (ms < MINUTE) return "just now"
  if (ms >= 7 * 24 * 60 * MINUTE) return new Date(date).toLocaleDateString()
  return `${span(ms)} ago`
}

export function timeUntil(date: string) {
  const ms = new Date(date).getTime() - Date.now()
  return ms < MINUTE ? "in a moment" : `in ${span(ms)}`
}
