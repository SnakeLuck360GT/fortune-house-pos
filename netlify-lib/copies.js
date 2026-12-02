// How many copies of each receipt to print.
//
// The Pi prints every job it is handed once, so copies are made here: a job keeps
// a `copiesLeft` counter, /api/jobs?status=pending lists it that many times, and
// each /api/complete takes one off. The order itself stays a single record, so
// the queue and the daily float only ever count it once.
export const MAX_COPIES = 10
export const DEFAULT_COPIES = { takeaway: 3, delivery: 3 }
const SETTINGS_KEY = 'settings:copies'

export function clampCopies(n, fallback) {
  const v = Math.round(Number(n))
  return Number.isFinite(v) && v >= 1 ? Math.min(MAX_COPIES, v) : fallback
}

export const normaliseCopies = raw => ({
  takeaway: clampCopies(raw?.takeaway, DEFAULT_COPIES.takeaway),
  delivery: clampCopies(raw?.delivery, DEFAULT_COPIES.delivery),
})

export async function loadCopies(store) {
  const raw = await store.get(SETTINGS_KEY)
  return normaliseCopies(raw ? JSON.parse(raw) : null)
}

export async function saveCopies(store, copies) {
  await store.set(SETTINGS_KEY, JSON.stringify(copies))
}

// Jobs queued before this existed have no counter: one copy while pending.
export function copiesToPrint(job) {
  if (job.status === 'pending') return Math.max(1, job.copiesLeft ?? 1)
  if (job.status === 'printed') return job.copiesLeft ?? 0   // a reprint
  return 0
}

// One copy came out. The order counts as printed once its last copy has.
export function copyPrinted(job, now = Date.now()) {
  job.copiesLeft = Math.max(0, (job.copiesLeft ?? 1) - 1)
  job.warning = null
  if (job.copiesLeft === 0 && job.status !== 'printed') {
    job.status = 'printed'
    job.error = null
    job.printedAt = now
  }
}

// One copy failed. A reprint that fails leaves the order printed (it is still a
// sale) and drops that copy; a first print keeps its count for Retry.
export function copyFailed(job, error, now = Date.now()) {
  job.warning = null
  if (job.status === 'printed') {
    job.copiesLeft = Math.max(0, (job.copiesLeft ?? 0) - 1)
    job.error = `Reprint failed: ${error}`
  } else {
    job.status = 'failed'
    job.error = error
    job.failedAt = now
  }
}

export function retry(job) {
  job.status = 'pending'
  job.copiesLeft = Math.max(1, job.copiesLeft ?? 1)
  job.error = null
  job.warning = null
  job.printedAt = null
}

export function addReprints(job, copies) {
  job.copiesLeft = Math.min(MAX_COPIES, (job.copiesLeft ?? 0) + copies)
  job.error = null
}
