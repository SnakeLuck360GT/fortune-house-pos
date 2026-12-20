import { getStore } from '@netlify/blobs'
import { copyPrinted, retry, addReprints, clampCopies } from '../../netlify-lib/copies.js'
import { wakePi } from '../../netlify-lib/wake.js'

const blobStore = () => getStore({
  name: 'print-jobs',
  siteID: process.env.NETLIFY_SITE_ID,
  token:  process.env.NETLIFY_TOKEN,
})

const CORS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json',
}

// Handles: one copy printed, reset to pending (retry), reprint n copies, or delete (clear completed)
export const handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: CORS, body: '' }
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: CORS, body: JSON.stringify({ error: 'Method not allowed' }) }
  }

  let body
  try {
    body = JSON.parse(event.body || '{}')
  } catch {
    return { statusCode: 400, headers: CORS, body: JSON.stringify({ error: 'Invalid JSON' }) }
  }

  const { jobId, resetToPending, reprint, delete: shouldDelete } = body

  if (!jobId) {
    return { statusCode: 400, headers: CORS, body: JSON.stringify({ error: 'jobId required' }) }
  }

  try {
    const store = blobStore()

    if (shouldDelete) {
      // Remove from index and delete the blob
      await store.delete(`job:${jobId}`)
      let index = []
      try {
        const raw = await store.get('index')
        if (raw) index = JSON.parse(raw)
      } catch { /* ok */ }
      const newIndex = index.filter(id => id !== jobId)
      await store.set('index', JSON.stringify(newIndex))
      return { statusCode: 200, headers: CORS, body: JSON.stringify({ success: true }) }
    }

    const raw = await store.get(`job:${jobId}`)
    if (!raw) {
      return { statusCode: 404, headers: CORS, body: JSON.stringify({ error: 'Job not found' }) }
    }

    const job = JSON.parse(raw)
    if (reprint !== undefined) {
      const copies = clampCopies(reprint, 0)
      if (!copies || job.status !== 'printed') {
        return { statusCode: 400, headers: CORS, body: JSON.stringify({ error: 'Only printed jobs can be reprinted' }) }
      }
      addReprints(job, copies)
    } else if (resetToPending) {
      retry(job)
    } else {
      copyPrinted(job)
    }

    await store.set(`job:${jobId}`, JSON.stringify(job))

    // A reprint or retry puts copies back in the Pi's list: tell it now
    if (reprint !== undefined || resetToPending) await wakePi(jobId)

    return {
      statusCode: 200,
      headers: CORS,
      body: JSON.stringify({ success: true }),
    }
  } catch (err) {
    console.error('Blob error:', err)
    return {
      statusCode: 500,
      headers: CORS,
      body: JSON.stringify({ error: 'Storage error', detail: err.message }),
    }
  }
}
