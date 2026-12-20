// Server-side wake-up for the Pi, sent alongside the browser's (src/utils/wakePrinter.js).
// The browser's alone could be lost (blocked, offline blip, tab closed), leaving
// the job waiting for the Pi to reconnect to ntfy (~2 min) or its 15-min backup
// poll. The Pi handles duplicate wake-ups fine (one extra fetch at most).
// The topic must match NTFY_TOPIC on the Pi.
const NTFY_URL   = (process.env.NTFY_URL || process.env.VITE_NTFY_URL || 'https://ntfy.sh').replace(/\/$/, '')
const NTFY_TOPIC = process.env.NTFY_TOPIC || process.env.VITE_NTFY_TOPIC || 'fortunehouse-print-VuobJYS9XKBh'

export async function wakePi(jobId = '') {
  try {
    const res = await fetch(`${NTFY_URL}/${NTFY_TOPIC}`, {
      method: 'POST',
      body:   `server:${jobId}`,
      signal: AbortSignal.timeout(3000),
    })
    if (!res.ok) console.warn('Pi wake-up: ntfy returned', res.status)
  } catch (err) {
    console.warn('Pi wake-up failed:', err.message)
  }
}
