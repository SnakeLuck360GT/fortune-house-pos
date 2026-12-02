import { useState } from 'react'
import CopiesStepper from './CopiesStepper.jsx'

// Asks how many copies to reprint. onConfirm(copies) returns a promise.
export default function ReprintModal({ job, onConfirm, onCancel }) {
  const [copies,  setCopies]  = useState(1)
  const [sending, setSending] = useState(false)
  const [failed,  setFailed]  = useState(false)

  async function confirm() {
    setSending(true)
    setFailed(false)
    try {
      await onConfirm(copies)
    } catch (err) {
      console.error('Reprint failed:', err)
      setFailed(true)
      setSending(false)
    }
  }

  return (
    <div className="overlay" onClick={onCancel}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <h2 style={{ margin: '0 0 4px' }}>Reprint 重印 #{job.jobId?.slice(-8)}</h2>
        <p style={{ margin: '0 0 16px', color: 'var(--text-muted)', fontSize: 14 }}>How many copies? 打印几份？</p>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
          <CopiesStepper value={copies} onChange={setCopies} disabled={sending} />
        </div>
        {failed && (
          <div className="settings-status settings-status--error" style={{ marginBottom: 12 }}>
            Could not send the reprint. Try again. 重印失败，请重试
          </div>
        )}
        <div className="modal-btns">
          <button className="modal-btn modal-btn--cancel" onClick={onCancel}>Cancel 取消</button>
          <button className="modal-btn modal-btn--confirm" style={{ background: 'var(--accent-green)' }} onClick={confirm} disabled={sending}>
            {sending ? <span className="spinner" /> : `🖨 Print ${copies}`}
          </button>
        </div>
      </div>
    </div>
  )
}
