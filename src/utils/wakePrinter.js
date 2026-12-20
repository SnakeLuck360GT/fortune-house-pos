// Push a wake-up to the Pi printer bridge via ntfy.sh, so the Pi only calls
// Netlify when there's actually a job instead of polling every few seconds.
// Sent from the browser (not the Netlify function) so ntfy's free per-IP
// limits apply to the restaurant's own connection, not shared Netlify IPs.
// The topic must match NTFY_TOPIC on the Pi (pi-printer/index.js).
export const NTFY_URL   = import.meta.env.VITE_NTFY_URL   || 'https://ntfy.sh'
export const NTFY_TOPIC = import.meta.env.VITE_NTFY_TOPIC || 'fortunehouse-print-VuobJYS9XKBh'

export function wakePrinter(jobId = '', attempt = 1) {
  // Fire-and-forget: the job is already queued, and the Netlify function sends
  // its own wake-up too. One retry after 2s if this one doesn't get through.
  fetch(`${NTFY_URL}/${NTFY_TOPIC}`, { method: 'POST', body: String(jobId), keepalive: true })
    .then(res => { if (!res.ok) throw new Error(`ntfy ${res.status}`) })
    .catch(err => {
      console.warn('Printer wake-up failed:', err.message || err)
      if (attempt < 2) setTimeout(() => wakePrinter(jobId, attempt + 1), 2000)
    })
}
