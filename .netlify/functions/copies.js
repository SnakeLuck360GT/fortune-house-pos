import { getStore } from '@netlify/blobs'
import { loadCopies, saveCopies, normaliseCopies } from '../../netlify-lib/copies.js'

const blobStore = () => getStore({
  name: 'print-jobs',
  siteID: process.env.NETLIFY_SITE_ID,
  token:  process.env.NETLIFY_TOKEN,
})

const CORS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json',
}

// Copies per receipt, shared by every device: { takeaway, delivery }
export const handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: CORS, body: '' }
  }

  if (event.httpMethod !== 'GET' && event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: CORS, body: JSON.stringify({ error: 'Method not allowed' }) }
  }

  let body = null
  if (event.httpMethod === 'POST') {
    try {
      body = JSON.parse(event.body || '{}')
    } catch {
      return { statusCode: 400, headers: CORS, body: JSON.stringify({ error: 'Invalid JSON' }) }
    }
  }

  try {
    const store = blobStore()
    let copies = await loadCopies(store)
    if (body) {
      copies = normaliseCopies({ ...copies, ...body })
      await saveCopies(store, copies)
    }
    return { statusCode: 200, headers: CORS, body: JSON.stringify({ copies }) }
  } catch (err) {
    console.error('Blob error:', err)
    return {
      statusCode: 500,
      headers: CORS,
      body: JSON.stringify({ error: 'Storage error', detail: err.message }),
    }
  }
}
