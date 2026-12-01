export function timeAgo(dateStr: string): string {
  const minutes = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000)
  if (minutes < 60) return `${minutes}min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days} day${days > 1 ? "s" : ""} ago`
}

/** Text colour class for a score out of `max`: green from 70%, yellow from 40%, red below. */
export function scoreColor(score: number, max = 100): string {
  const pct = (score / max) * 100
  if (pct >= 70) return "text-green-600"
  if (pct >= 40) return "text-yellow-600"
  return "text-[var(--btn-danger)]"
}
